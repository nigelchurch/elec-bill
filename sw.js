// Service worker: a script the browser runs in the background, separate from the
// page. It intercepts every network request the app makes. Here it stores all
// app files in a cache on install, then serves them from that cache, which is
// what makes the app work fully offline.
//
// IMPORTANT: when you change ANY app file, bump CACHE_VERSION. The browser sees
// sw.js has changed, installs the new version, downloads fresh copies of the
// files, and deletes the old cache.

const CACHE_VERSION = 'v42';
const CACHE_NAME = `elecbill-${CACHE_VERSION}`;

// Every file the app needs. Paths are relative to this file (works on GitHub Pages
// where the app lives under /<repo-name>/).
const APP_FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/styles.css',
  'js/app.js',
  'js/db.js',
  'js/csv.js',
  'js/calc.js',
  'js/format.js',
  'js/daily.js',
  'js/history.js',
  'js/bill.js',
  'js/pdf.js',
  'js/files.js',
  'js/nav.js',
  'js/dialog.js',
  'lib/jspdf.umd.min.js',
  'lib/pdf.min.js',
  'lib/pdf.worker.min.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

// 1. Install: download and cache all app files.
// cache: 'reload' fetches every file fresh from the server. Without it the
// browser may hand back its own short-term copy (GitHub Pages lets browsers
// reuse files for 10 minutes), and an old file would be stored under the new
// version until the next update.
// (addAll is all or nothing: if any download fails, nothing is stored.)
const downloadAll = () => caches.open(CACHE_NAME)
  .then((cache) => cache.addAll(APP_FILES.map((f) => new Request(f, { cache: 'reload' }))));

self.addEventListener('install', (event) => {
  event.waitUntil(
    downloadAll()
      .then(() => self.skipWaiting()) // activate immediately, don't wait for old tabs to close
  );
});

// 2. Activate: delete caches from older versions.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('elecbill-') && k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim()) // take control of already-open pages
  );
});

// 3. Fetch: cache first, fall back to the network.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true })
      .then((cached) => cached || fetch(event.request))
  );
});

// 4. Messages from the page. 'refetch' (the Update App button, when there is no
// new version): download every file again, in case one changed without
// CACHE_VERSION being bumped. This has to happen here: downloads made by the
// page itself come through the fetch handler above and get the cached copy.
// Replies 'ok' or the error text on the message's port.
self.addEventListener('message', (event) => {
  if (event.data !== 'refetch') return;
  const reply = (text) => event.ports[0]?.postMessage(text);
  event.waitUntil(downloadAll().then(() => reply('ok'), (err) => reply(String(err))));
});
