// Page de test NEXOPIX ID : ce service worker ne met rien en cache.
// Il existe seulement pour que ce dossier ait son propre service worker : sans lui, celui du jeu publié
// (portée /stack-nova/) répondrait à la place de cette page. Toutes les requêtes vont au réseau.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
