// Keeps the app's stylesheet and script from holding up the boot screen in index.html.
// Vite puts them in <head>, where the stylesheet blocks the first paint: over the
// glasses' 500 Kbps link the screen stays black until ~110 KB of CSS arrives.
//
// On a launch with no service worker the files come over the network, so they start
// at once: they take seconds, and the boot screen paints long before they land. When
// the service worker serves them from disk they would arrive within the first frame
// and the app's start-up work (most of a second on the glasses' CPU) would run before anything is
// on the display, so they wait until the boot screen has been presented.
//
// The script still waits for the stylesheet (it is fetched in parallel through a
// modulepreload), so the app never renders unstyled.

const TAG = {
  script: /<script type="module" crossorigin src="([^"]+)"><\/script>\s*/g,
  preload: /<link rel="modulepreload" crossorigin href="([^"]+)">\s*/g,
  style: /<link rel="stylesheet" crossorigin href="([^"]+)">\s*/g,
};

function take(html, re) {
  const found = [];
  const rest = html.replace(re, (_, url) => {
    found.push(url);
    return '';
  });
  return [rest, found];
}

function loader({script, preload, style}) {
  const urls = JSON.stringify({script, preload, style});
  return `<script>
      (function (a) {
        var started = false;
        function add(rel, href, onDone) {
          var link = document.createElement('link');
          link.rel = rel;
          link.href = href;
          link.crossOrigin = '';
          if (onDone) link.onload = link.onerror = onDone;
          document.head.appendChild(link);
        }
        function start() {
          if (started) return;
          started = true;
          var waiting = a.style.length;
          function run() {
            if (--waiting > 0) return;
            a.script.forEach(function (src) {
              var s = document.createElement('script');
              s.type = 'module';
              s.crossOrigin = '';
              s.src = src;
              document.head.appendChild(s);
            });
          }
          a.script.concat(a.preload).forEach(function (href) { add('modulepreload', href); });
          if (waiting === 0) { waiting = 1; run(); }
          a.style.forEach(function (href) { add('stylesheet', href, run); });
        }
        var sw = navigator.serviceWorker;
        if (!(sw && sw.controller)) return start();
        // Paint entries are reported once the frame is presented. The timer covers
        // browsers without paint timing and hidden tabs, which do not paint.
        try {
          new PerformanceObserver(function (list, observer) {
            observer.disconnect();
            setTimeout(start, 0);
          }).observe({type: 'paint', buffered: true});
        } catch (e) {
          requestAnimationFrame(function () { setTimeout(start, 0); });
        }
        setTimeout(start, 2000);
      })(${urls});
    </script>
`;
}

export function afterPaint() {
  return {
    name: 'pota-after-paint',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        let script, preload, style;
        [html, script] = take(html, TAG.script);
        [html, preload] = take(html, TAG.preload);
        [html, style] = take(html, TAG.style);
        if (script.length === 0) throw new Error('after-paint: no module script found in index.html');
        return html.replace('</body>', `  ${loader({script, preload, style})}  </body>`);
      },
    },
  };
}
