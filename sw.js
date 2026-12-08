/* Service worker: bewaart een kopie van de app op je telefoon, zodat hij
   ook zonder internet opent.

   Werkwijze: eerst proberen de nieuwste versie van internet te halen. Lukt
   dat niet (geen bereik), dan de bewaarde kopie gebruiken. Zo zie je een
   aanpassing aan de app altijd meteen zodra je verbinding hebt. */

const OPSLAG = 'mijn-app-v1';
// Hier legt de app het briefje met je dagmax klaar (zie onderaan bij Meldingen).
const STAND = 'lucash-stand';
const BESTANDEN = [
  './',
  'index.html',
  'style.css',
  'js/01-gegevens.js',
  'js/02-schermen.js',
  'js/03-vensters.js',
  'js/04-geld-en-stage.js',
  'js/05-slot.js',
  'js/06-vandaag-en-meer.js',
  'js/07-onderdelen.js',
  'js/08-inzicht-en-invullen.js',
  'js/09-verzender.js',
  'js/10-start.js',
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
      .then(namen => Promise.all(namen.filter(n => n !== OPSLAG && n !== STAND).map(n => caches.delete(n))))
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
   De verzender stuurt een leeg seintje: elke avond om 19:00 uur, en direct
   na een betaling met Apple Pay. Hier wordt daar de melding van gemaakt. De
   tekst staat dus in de app en niet bij de verzender.

   Om te kunnen zeggen wat je vandaag nog over hebt, legt de app na elke
   wijziging een klein briefje klaar (de "stand"): je dagmax en wat je
   vandaag al hebt uitgegeven. Dat briefje blijft op je telefoon. */

self.addEventListener('push', gebeurtenis => {
  gebeurtenis.waitUntil(maakMelding());
});

async function leesStand() {
  try {
    const opslag = await caches.open(STAND);
    const briefje = await opslag.match('stand.json');
    return briefje ? await briefje.json() : null;
  } catch (fout) {
    return null;
  }
}

// Vraagt de verzender of dit seintje bij een betaling hoort.
async function kijkBijVerzender(stand) {
  if (!stand || !stand.code || !stand.server) return null;
  try {
    const reactie = await fetch(stand.server + '/kijk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: stand.code })
    });
    return reactie.ok ? await reactie.json() : null;
  } catch (fout) {
    return null;
  }
}

function euro(centen) {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(Math.round(centen) / 100);
}

function datumVanNu() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function toon(titel, tekst, tag, naar) {
  return self.registration.showNotification(titel, {
    body: tekst,
    icon: 'icons/icon-180.png',
    badge: 'icons/icon-180.png',
    tag: tag,
    data: { naar: naar }
  });
}

// De tekst van de zondagmelding: de cijfers van deze week, als de app die kent.
function weekTekst(stand) {
  const maandag = new Date();
  maandag.setDate(maandag.getDate() - ((maandag.getDay() + 6) % 7));
  const start = maandag.getFullYear() + '-' + String(maandag.getMonth() + 1).padStart(2, '0') + '-' + String(maandag.getDate()).padStart(2, '0');
  if (!stand || !stand.week || stand.week.start !== start) {
    return 'Bekijk wat je deze week hebt uitgegeven en verdiend, en vul vandaag nog in.';
  }
  const uren = (stand.week.minuten / 60).toLocaleString('nl-NL', { maximumFractionDigits: 1 });
  return 'Deze week ' + euro(stand.week.uit) + ' uitgegeven, ' + uren + ' uur gewerkt en ' + euro(stand.week.verdiend) + ' verdiend.';
}

async function maakMelding() {
  const stand = await leesStand();
  const kijk = await kijkBijVerzender(stand);
  const wachtend = kijk && Array.isArray(kijk.wachtend) ? kijk.wachtend.slice() : [];

  // Het seintje van 19:00 uur is de dagelijkse herinnering. Elk ander seintje
  // waarbij er betalingen klaarstaan, gaat over een betaling.
  const nu = new Date();
  const avondseintje = nu.getHours() === 19 && nu.getMinutes() < 20;
  // Begint er een dienst uit je agenda, dan is het de herinnering om in te klokken.
  if (kijk && kijk.melding && kijk.melding.soort === 'inklok') {
    const begin = new Date(kijk.melding.start);
    const tijd = String(begin.getHours()).padStart(2, '0') + ':' + String(begin.getMinutes()).padStart(2, '0');
    return toon('Vergeet niet in te klokken', (kijk.melding.titel || 'Je dienst') + ' begint om ' + tijd + '.', 'lucash-inklok', '#uren');
  }

  // Een herinnering voor een taak, een verloopdatum of een toets. Wat erin
  // staat, heeft de app eerder op het briefje gezet.
  if (kijk && kijk.melding && kijk.melding.soort === 'herinnering') {
    const info = (stand && stand.herinneringen && stand.herinneringen[kijk.melding.id]) || {};
    return toon(info.titel || 'Herinnering', info.tekst || 'Open LuCash om te zien wat er is.', 'lucash-her-' + kijk.melding.id, info.naar || '#vandaag');
  }

  let betaling = kijk && kijk.melding ? kijk.melding : null;
  if (!betaling && !avondseintje && wachtend.length) betaling = wachtend[wachtend.length - 1];

  if (betaling) {
    // Staat deze betaling nog niet in de lijst, tel hem dan wel mee.
    if (betaling.id && !wachtend.some(b => b.id === betaling.id)) wachtend.push(betaling);

    let tekst = euro(betaling.bedrag) + (betaling.winkel ? ' bij ' + betaling.winkel : '') + '.';
    const vandaag = datumVanNu();
    if (stand && stand.dagmax && stand.start <= vandaag && vandaag <= stand.eind) {
      const alUit = stand.datum === vandaag ? (stand.uitVandaag || 0) : 0;
      const nieuw = wachtend.filter(b => b.datum === vandaag).reduce((som, b) => som + b.bedrag, 0);
      const over = stand.dagmax - alUit - nieuw;
      tekst += over >= 0
        ? ' Nog ' + euro(over) + ' over vandaag.'
        : ' Je bent ' + euro(-over) + ' over je dagmax.';
    }
    return toon('Betaling toegevoegd', tekst, 'lucash-betaling', '');
  }

  const zondag = nu.getDay() === 0;
  return toon(
    zondag ? 'Je weekoverzicht staat klaar' : 'Vul je dag in',
    zondag
      ? weekTekst(stand)
      : 'Zet je uitgaven en uren van vandaag in LuCash.',
    'lucash-dag',
    zondag ? '#week' : '#dag'
  );
}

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
