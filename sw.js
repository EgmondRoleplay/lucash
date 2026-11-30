/* Service worker: bewaart een kopie van de app op je telefoon, zodat hij
   ook zonder internet opent.

   Werkwijze: eerst proberen de nieuwste versie van internet te halen. Lukt
   dat niet (geen bereik), dan de bewaarde kopie gebruiken. Zo zie je een
   aanpassing aan de app altijd meteen zodra je verbinding hebt. */

const OPSLAG = 'mijn-app-v1';
const BESTANDEN = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'manifest.json',
  'icons/icon-180.png',
  'icons/icon-512.png'
];

self.addEventListener('install', gebeurtenis => {
  gebeurtenis.waitUntil(caches.open(OPSLAG).then(opslag => opslag.addAll(BESTANDEN)));
  self.skipWaiting();
});

self.addEventListener('activate', gebeurtenis => {
  gebeurtenis.waitUntil(
    caches.keys()
      .then(namen => Promise.all(namen.filter(n => n !== OPSLAG).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', gebeurtenis => {
  const verzoek = gebeurtenis.request;
  if (verzoek.method !== 'GET' || !verzoek.url.startsWith(self.location.origin)) return;

  gebeurtenis.respondWith(
    fetch(verzoek)
      .then(antwoord => {
        if (antwoord.ok) {
          const kopie = antwoord.clone();
          caches.open(OPSLAG).then(opslag => opslag.put(verzoek, kopie));
        }
        return antwoord;
      })
      .catch(() => caches.match(verzoek, { ignoreSearch: true }).then(kopie => kopie || caches.match('index.html')))
  );
});
