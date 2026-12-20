// Vite plugin: after the build, list every file in dist/ with its content hash
// and write dist/sw.js from sw/sw.js. Unchanged files keep their hash, so a new
// deploy only downloads what changed.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const SKIP = /(^|\/)(sw\.js|404\.html)$|\.map$/;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** @returns {import('vite').Plugin} */
export function serviceWorker() {
  let outDir = 'dist';
  let root = '.';
  return {
    name: 'pota-live-service-worker',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const entries = walk(outDir)
        .map((path) => relative(outDir, path).split(sep).join('/'))
        .filter((url) => !SKIP.test(url))
        .sort()
        .map((url) => {
          const rev = createHash('sha256').update(readFileSync(join(outDir, url))).digest('hex').slice(0, 16);
          // The page and its launch bundle: without them an offline start has nothing to show.
          const shell = url === 'index.html' || /^assets\/index-.*\.(js|css)$/.test(url);
          return shell ? { url, rev, shell } : { url, rev };
        });
      const build = createHash('sha256').update(JSON.stringify(entries)).digest('hex').slice(0, 12);
      const template = readFileSync(resolve(root, 'sw/sw.js'), 'utf8');
      const source = template.replace("'__BUILD__'", JSON.stringify(build)).replace('__PRECACHE__', JSON.stringify(entries, null, 2));
      writeFileSync(join(outDir, 'sw.js'), source);
      this.info?.(`sw.js: ${entries.length} files, build ${build}`);
    },
  };
}
