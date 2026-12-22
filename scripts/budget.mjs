// Launch budget: Meta's guidance for Display web apps is a first load under
// 300 KB. Adds up, gzipped, dist/index.html, the CSS and JS it names and every
// chunk those import statically (dynamic import() chunks load later and are
// not counted). Exits 1 above the limit. Run after `npm run build`.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = Number(process.env.BUDGET_KB || 300);
const dist = 'dist';
if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html is missing: run `npm run build` first.');
  process.exit(2);
}

const gz = (buf) => gzipSync(buf, { level: 9 }).length;
const seen = new Map();
const html = readFileSync(join(dist, 'index.html'));
seen.set('index.html', gz(html));

// Asset paths in the page, whatever base it was built with.
const queue = [...html.toString().matchAll(/assets\/[\w.-]+\.(?:js|css)/g)].map((m) => m[0]);
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  const buf = readFileSync(join(dist, file));
  seen.set(file, gz(buf));
  if (!file.endsWith('.js')) continue;
  // Static imports only: `import{a}from"./x.js"` and `import"./x.js"`, not `import("./x.js")`.
  for (const m of buf.toString().matchAll(/(?:\bfrom\s*|\bimport\s*)["'](\.\/[\w.-]+\.js)["']/g)) {
    queue.push(posix.join(dirname(file), m[1]));
  }
}

const total = [...seen.values()].reduce((a, b) => a + b, 0) / 1000;
for (const [file, size] of [...seen].sort((a, b) => b[1] - a[1])) console.log(`${(size / 1000).toFixed(1).padStart(7)} KB  ${file}`);
const line = `Launch: ${total.toFixed(1)} KB gzip of ${LIMIT_KB} KB (${(LIMIT_KB - total).toFixed(1)} KB left)`;
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import('node:fs');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Launch budget\n\n${line}\n`);
}
if (total > LIMIT_KB) {
  console.error(`::error::${line}`);
  process.exit(1);
}
console.log(line);
