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
    // 'no-cache' vraagt altijd na of er een nieuwere versie is, zodat een
    // aanpassing aan de app niet tot tien minuten op zich laat wachten.
    fetch(verzoek, { cache: 'no-cache' })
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


/* ---------- Meldingen ----------
   De verzender stuurt elke avond een leeg seintje. Hier wordt daar de
   melding van gemaakt. De tekst staat dus in de app en niet bij de verzender. */

self.addEventListener('push', gebeurtenis => {
  const zondag = new Date().getDay() === 0;
  const titel = zondag ? 'Je weekoverzicht staat klaar' : 'Vul je dag in';
  const tekst = zondag
    ? 'Bekijk wat je deze week hebt uitgegeven en verdiend, en vul vandaag nog in.'
    : 'Zet je uitgaven en uren van vandaag in LuCash.';
  gebeurtenis.waitUntil(self.registration.showNotification(titel, {
    body: tekst,
    icon: 'icons/icon-180.png',
    badge: 'icons/icon-180.png',
    tag: 'lucash-dag',
    data: { naar: zondag ? '#week' : '#dag' }
  }));
});

// Tik je op de melding, dan opent de app.
self.addEventListener('notificationclick', gebeurtenis => {
  gebeurtenis.notification.close();
  const naar = (gebeurtenis.notification.data && gebeurtenis.notification.data.naar) || '';
  gebeurtenis.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(vensters => {
      for (const venster of vensters) {
        if ('focus' in venster) {
          venster.postMessage({ naar: naar });
          return venster.focus();
        }
      }
      return self.clients.openWindow('./' + naar);
    })
  );
});
