// Retires the old service worker on the root of the Pages site. Until 29-11 the game itself lived on /GDE-Groningen/ and registered
// sw.js with that scope; since then the game lives under /GDE-Groningen/play/ (its own worker, its own scope) and the root is a static
// choice page. Browsers that still have the old root worker fetch this file on their next visit: it takes over, unregisters itself
// and caches nothing. The caches of the old worker are deleted by the new worker under play/ (it removes every other gde-* cache).
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(self.registration.unregister());
});
// no fetch handler: every request goes straight to the network
