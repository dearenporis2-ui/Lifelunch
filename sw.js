const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/logo/LogoIcon.webp",
  "./assets/brand/axis-digital-engineering.webp",
  "./assets/logo/favicon.webp",
  "./assets/logo/app-white-192.png",
  "./assets/logo/app-white-512.png",
  "./content/index.json",
  "./css/account-reminder.css",
  "./css/account.css",
  "./css/components.css",
  "./css/leaderboard.css",
  "./css/main.css",
  "./css/world-assets.css",
  "./css/world.css",
  "./js/app.js",
  "./js/data/gameData.js",
  "./js/data/subjectVideos.js",
  "./js/firebase-config.js",
  "./js/modules/activities.js",
  "./js/modules/audio.js",
  "./js/modules/avatar.js",
  "./js/modules/calc.js",
  "./js/modules/content.js",
  "./js/modules/economy.js",
  "./js/modules/firebase.js",
  "./js/modules/focus-guard.js",
  "./js/modules/garden.js",
  "./js/modules/hearts.js",
  "./js/modules/i18n.js",
  "./js/modules/icons.js",
  "./js/modules/leaderboard.js",
  "./js/modules/install.js",
  "./js/modules/lesson-ui.js",
  "./js/modules/lessons.js",
  "./js/modules/mascot.js",
  "./js/modules/path.js",
  "./js/modules/profile.js",
  "./js/modules/sim.js",
  "./js/modules/tutorial.js",
  "./js/modules/world-preview.js"
];

const BASE = new URL('./', self.location.href).href;
const CACHE = 'lifelaunch-core-v9-' + BASE;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('lifelaunch-core-') && key.endsWith('-' + BASE) && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(BASE)) return;
  const isPage = request.mode === 'navigate' && [BASE, new URL('index.html', BASE).href].includes(url.href.split(/[?#]/)[0]);
  const isCore = CORE.some(path => new URL(path, BASE).href === url.href);
  const isLesson = /\/content\/lessons\/[^/]+\.json$/.test(url.pathname);
  if (!isPage && !isCore && !isLesson) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(isPage ? new URL('index.html', BASE).href : request, response.clone());
      return response;
    } catch {
      return (await cache.match(isPage ? new URL('index.html', BASE).href : request)) || Response.error();
    }
  })());
});
