/* =========================================================
   Eros Dika · service worker (works offline)
   A small helper the browser runs next to the site. It keeps a copy of the site's files,
   so the main page still opens without internet.
   - Pages (HTML): network first, so visitors always get the newest version when online;
     the saved copy is only used offline.
   - Everything else (CSS, JS, fonts, pictures, the CV): saved copy first, it's faster.
   - The GitHub API and other sites are never touched: they go straight to the network.
   VERSION is set automatically by docs/tools/bump-sw.js (run before every commit).
   ========================================================= */

const VERSION = 'matchday-20261222-1149-d2d0231';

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

// Install: save every file. If one fails, the install fails and is tried again next visit.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(FILES))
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
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true })
          .then((saved) => saved || caches.match('/404.html')))
    );
    return;
  }

  // Files: saved copy first, otherwise the network (and save what came back)
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((saved) => saved || fetch(request).then((response) => {
      if (response.ok && ours) {
        const copy = response.clone();
        caches.open(VERSION).then((cache) => cache.put(request, copy));
      }
      return response;
    }))
  );
});
