/* =========================================================
   Eros Dika · service worker (works offline)
   A small helper the browser runs next to the site. It keeps a copy of the site's files,
   so the main page still opens without internet.
   - Pages and code (HTML, JS, CSS, manifest): network first, so the page never mixes an old
     texts.js or main.js with a new index.html. The saved copy is only used offline.
   - Fonts, pictures, icons and the CV: saved copy first, it's faster (they rarely change).
   - The GitHub API and other sites are never touched: they go straight to the network.
   VERSION is set automatically by docs/tools/bump-sw.js (run before every commit).
   ========================================================= */

const VERSION = 'matchday-20261223-2059-af70a11';

// Saved when the service worker is installed
const FILES = [
  '/',
  '/index.html',
  '/404.html',
  '/privacy.html',
  '/terms.html',
  '/cv.html',
  '/styles.css',
  '/main.js',
  '/page.js',
  '/texts.js',
  '/manifest.webmanifest',
  '/assets/fonts/manrope-latin.woff2',
  '/assets/fonts/jetbrains-mono-latin.woff2',
  '/assets/favicon.svg',
  '/assets/apple-touch-icon.png',
  '/assets/icon-192.png',
  '/assets/Eros-Dika-CV.pdf',
  '/assets/eros-dika.vcf',
  '/assets/seven-summits.jpg',
  '/assets/seven-summits-lg.jpg',
  '/assets/school.jpg',
  '/assets/school-lg.jpg',
  '/assets/taverna-menata.jpg',
  '/assets/taverna-menata-lg.jpg',
  // GSAP (the animations) comes from jsDelivr; saved too, so offline still animates
  'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js',
  'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js'
];
const GSAP_HOST = 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/';
const CODE = /\.(js|css|html|webmanifest)$/;   // this site's code files: always network first

// Install: save every file. If one fails, the install fails and is tried again next visit.
// cache: 'reload' = straight from the server, never an old copy from the browser's own cache.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting())   // use the new version straight away
  );
});

// Activate: delete the copies saved by older versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== VERSION).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const ours = url.origin === self.location.origin;
  // Only this site and GSAP. Anything else (api.github.com, project sites) is left alone.
  if (!ours && !request.url.startsWith(GSAP_HOST)) return;

  // Pages: network first, then the saved copy, then the saved 404 page
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => saveCopy(request, response))
        .catch(() => caches.match(request, { ignoreSearch: true })
          .then((saved) => saved || caches.match('/404.html')))
    );
    return;
  }

  // Code (JS, CSS, manifest): network first too. cache: 'no-cache' asks the server whether the
  // browser's copy is still current (a quick "not modified" answer if it is), so a new
  // index.html is never paired with an old texts.js. Offline: the saved copy.
  if (ours && CODE.test(url.pathname)) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => saveCopy(request, response))
        .catch(() => caches.match(request, { ignoreSearch: true }))
    );
    return;
  }

  // Fonts, pictures, icons, the CV, GSAP (its address has a fixed version): saved copy first
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((saved) => saved || fetch(request).then((response) => (ours ? saveCopy(request, response) : response)))
  );
});

// Keep a copy of a good answer for offline use, and hand the answer back
function saveCopy(request, response) {
  if (response.ok) {
    const copy = response.clone();
    caches.open(VERSION).then((cache) => cache.put(request, copy));
  }
  return response;
}
