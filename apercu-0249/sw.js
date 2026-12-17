// Version test retirée : ce service worker efface uniquement les caches de la version test (apercu0249-*),
// se désinstalle, puis renvoie vers le jeu officiel. Il ne touche ni au jeu officiel ni à ses caches.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('apercu0249-')) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(new URL('../', self.registration.scope).href);
})()));
