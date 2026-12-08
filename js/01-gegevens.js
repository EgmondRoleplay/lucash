'use strict';

/* =========================================================================
   LuCash: uitgaven, uren en meer

   De code staat in tien bestanden in deze map. De browser laadt ze in deze
   volgorde (zie index.html):

   01-gegevens.js            Gegevens laden en bewaren, hulpfuncties voor datums en bedragen, en het rekenwerk voor uitgaven en uren.
   02-schermen.js            De hoofdschermen: periodes, weken en dagen, Uren, Admin en Instellingen.
   03-vensters.js            De invulvensters voor een uitgave, periode, dienst en baan, en de back-up als bestand.
   04-geld-en-stage.js       Stage-uren, budget per categorie, zoeken, tegoed en schuld, loonstrookcheck, urenlijst als pdf, overige inkomsten, contant en het stage-logboek.
   05-slot.js                Het slot met pincode en Face ID.
   06-vandaag-en-meer.js     Het startscherm Vandaag en het menu Meer.
   07-onderdelen.js          Taken, verloopdata, verlanglijst, school, brandweer, klanten, projecturen en de herinneringen.
   08-inzicht-en-invullen.js Notities, categorieën, het scherm Inzicht, snel invullen en inklokken.
   09-verzender.js           Alles wat met de verzender praat: Apple Pay, je code, de agenda, de automatische back-up en de meldingen.
   10-start.js               Wat elke knop doet, en het opstarten van de app. Dit bestand moet als laatste geladen worden.

   Dit is deel 1.
   ========================================================================= */


/* ---------- 1. Gegevens laden en bewaren ---------- */

// Alles staat onder deze naam in het geheugen van de browser op je telefoon.
const SLEUTEL = 'mijn-app-gegevens';

// Bij welk deel van je dagmax je een waarschuwing krijgt (0.8 = 80 procent).
const WAARSCHUW_VANAF = 0.8;

// Waarmee de app begint als er nog niets is opgeslagen.
// Bedragen staan overal in centen (600 = 6 euro), dat voorkomt afrondingsfouten.
// De categorieën waarmee de app begint. Bij elke soort staan woorden waaraan
// de app een uitgave herkent. Je eigen lijst (met je budgetten) pas je aan in
// de app, bij Admin.
const STANDAARD_CATEGORIEEN = [
  { id: 'boodschappen', naam: 'Boodschappen', woorden: ['albert heijn', 'ah', 'jumbo', 'lidl', 'aldi', 'plus', 'dirk', 'coop', 'spar', 'supermarkt', 'boodschappen'] },
  { id: 'eten', naam: 'Eten en drinken', woorden: ['koffie', 'lunch', 'broodje', 'restaurant', 'cafe', 'café', 'mcdonalds', 'snackbar', 'pizza', 'bakker', 'eten', 'drinken', 'ijs'] },
  { id: 'vervoer', naam: 'Vervoer', woorden: ['shell', 'bp', 'esso', 'tango', 'tinq', 'total', 'tanken', 'benzine', 'ns', 'trein', 'bus', 'ov', 'parkeren'] },
  { id: 'uitgaan', naam: 'Uitgaan', woorden: ['bioscoop', 'uitgaan', 'feest', 'festival', 'kroeg', 'bar', 'concert'] },
  { id: 'winkelen', naam: 'Winkelen', woorden: ['bol', 'action', 'hema', 'mediamarkt', 'coolblue', 'amazon'] },
  { id: 'kleding', naam: 'Kleding', woorden: ['kleding', 'schoenen', 'zalando', 'h&m', 'zara', 'jas', 'broek'] },
  { id: 'verzorging', naam: 'Verzorging', woorden: ['kapper', 'kruidvat', 'etos', 'apotheek', 'drogist'] },
  { id: 'sport', naam: 'Sport en hobby', woorden: ['sportschool', 'fitness', 'sport', 'game', 'gamen', 'steam', 'playstation'] },
  { id: 'abonnementen', naam: 'Abonnementen', woorden: ['spotify', 'netflix', 'abonnement', 'telefoon', 'icloud', 'disney'] },
  { id: 'cadeaus', naam: 'Cadeaus', woorden: ['cadeau', 'cadeaus', 'verjaardag'] },
  { id: 'vakantie', naam: 'Vakantie', woorden: ['vakantie', 'hotel', 'vlucht', 'camping'] },
  { id: 'overig', naam: 'Overig', woorden: [] }
];

function standaardCategorieen() {
  return STANDAARD_CATEGORIEEN.map(c => ({ id: c.id, naam: c.naam, budget: 0 }));
}

function beginGegevens() {
  const banen = ['Bootjesverhuur', 'Restaurant', 'Slagerij', 'Schoenenwinkel'];
  return {
    versie: 2,
    periodes: [],  // { id, naam, start, eind, totaal }
    uitgaven: [],  // { id, periodeId, datum, bedrag, omschrijving }
    banen: banen.map((naam, i) => ({ id: 'baan' + (i + 2), naam: naam, uurloon: 600, functie: '', plaats: '', notitie: '' })),
    diensten: [],  // { id, baanId, datum, start, eind, pauze, uurloon }
    klok: null,    // { baanId, start } zolang je bent ingeklokt; bij stage { stage: true, start }
    spaardoelen: [], // { id, naam, doel, gespaard }
    notities: [],   // { id, tekst, tijd }
    stage: [],      // { id, datum, start, eind, pauze, notitie }
    stageDoel: 0,   // hoeveel uur stage je in totaal moet lopen (0 = geen doel)
    categorieen: standaardCategorieen(), // { id, naam, budget } budget per maand in centen, 0 = geen
    tegoed: [],     // { id, naam, bedrag, richting: 'krijg' of 'moet', notitie, klaar }
    uitbetaald: {}, // wat er per maand en baan is uitbetaald: { '2026-12|baan2': 48000 }
    inkomsten: [],  // geld dat je niet met uren verdient: { id, datum, bedrag, omschrijving }
    contantBij: [], // geld dat in je portemonnee kwam (of een correctie): { id, datum, bedrag, omschrijving }
    leerdoelen: [], // voor je stage: { id, tekst, klaar }
    verslagen: [],  // weekverslagen van je stage: { id, week (de maandag), tekst }
    taken: [],      // { id, titel, datum, tijd, herhaal, notitie, klaar, klaarOp }
    verloop: [],    // { id, naam, soort, datum, herinner (dagen), notitie }
    wensen: [],     // { id, naam, prijs, notitie, gekocht, spaardoelId }
    toetsen: [],    // { id, titel, vak, soort, datum, tijd, cijfer, weging }
    brandweer: [],  // { id, soort, datum, start, eind, omschrijving }
    klanten: [],    // { id, naam, contact, notitie }
    opdrachten: [], // { id, titel, klantId, bedrag, status, datum, betaaldOp, notitie }
    projecten: [],  // { id, naam, opdrachtId }
    projecturen: [], // { id, projectId, datum, minuten, notitie }
    projectKlok: null, // { projectId, start } zolang de stopwatch loopt
    verborgen: [],  // onderdelen die je bij Instellingen hebt uitgezet, bijvoorbeeld 'klanten'
    welkomWeg: false // true als je de uitleg voor beginners hebt weggetikt
  };
}

function laad() {
  try {
    const tekst = localStorage.getItem(SLEUTEL);
    if (tekst) return vulAan(JSON.parse(tekst));
  } catch (fout) {
    console.error('Gegevens konden niet worden geladen', fout);
  }
  return beginGegevens();
}

// Zorgt dat alle onderdelen bestaan, ook bij gegevens uit een oudere versie
// van de app of een oude back-up.
function vulAan(gegevens) {
  const basis = beginGegevens();
  for (const naam of ['periodes', 'uitgaven', 'banen', 'diensten', 'spaardoelen', 'notities', 'stage', 'tegoed', 'inkomsten', 'contantBij', 'leerdoelen', 'verslagen',
    'taken', 'verloop', 'wensen', 'toetsen', 'brandweer', 'klanten', 'opdrachten', 'projecten', 'projecturen', 'verborgen']) {
    if (!Array.isArray(gegevens[naam])) gegevens[naam] = basis[naam];
  }

  if ((gegevens.versie || 1) < 2) {
    // De brandweer stond er in de eerste versie standaard bij. Die gaat weg,
    // behalve als er al diensten op zijn ingevoerd.
    gegevens.banen = gegevens.banen.filter(b =>
      !(b.id === 'baan1' && b.naam === 'Brandweer' && !gegevens.diensten.some(d => d.baanId === b.id)));
  }

  // Elke uitgave hoort bij een periode. Oude uitgaven krijgen de periode
  // waar hun datum in valt.
  for (const u of gegevens.uitgaven) {
    if (u.periodeId && gegevens.periodes.some(p => p.id === u.periodeId)) continue;
    const periode = gegevens.periodes.find(p => p.start <= u.datum && u.datum <= p.eind);
    u.periodeId = periode ? periode.id : null;
  }

  // Elke dienst onthoudt het uurloon van dat moment, zodat een latere
  // loonsverhoging je oude maanden niet verandert.
  for (const d of gegevens.diensten) {
    if (typeof d.uurloon !== 'number') {
      const baan = gegevens.banen.find(b => b.id === d.baanId);
      d.uurloon = baan ? baan.uurloon : 0;
    }
  }

  if (!(gegevens.stageDoel > 0)) gegevens.stageDoel = 0;
  if (!gegevens.projectKlok || !gegevens.projectKlok.projectId || !gegevens.projectKlok.start) gegevens.projectKlok = null;
  if (!Array.isArray(gegevens.categorieen) || !gegevens.categorieen.length) gegevens.categorieen = standaardCategorieen();
  if (!gegevens.categorieen.some(c => c.id === 'overig')) gegevens.categorieen.push({ id: 'overig', naam: 'Overig', budget: 0 });
  if (!gegevens.uitbetaald || typeof gegevens.uitbetaald !== 'object') gegevens.uitbetaald = {};

  // De klok loopt alleen als er een baan en een begintijd bij staan.
  if (!gegevens.klok || !gegevens.klok.start || !(gegevens.klok.baanId || gegevens.klok.stage)) gegevens.klok = null;

  gegevens.versie = 2;
  return gegevens;
}

function bewaar() {
  try {
    data.gewijzigd = Date.now(); // wanneer er voor het laatst iets is veranderd
    localStorage.setItem(SLEUTEL, JSON.stringify(data));
    schrijfStand();
    planBackup();
    planHerinneringen();
  } catch (fout) {
    toonMelding('Opslaan is niet gelukt. Maak een back-up via Meer.', 'fout');
  }
}

let data = laad();

// Wat er op dit moment in beeld is.
// periodeId is gevuld als je een periode hebt opengeklikt.
// week is de maandag van de week die je binnen die periode hebt opengeklikt.
// urenSoort is 'werk' of 'stage': wat je op het tabblad Uren bekijkt.
const beeld = { tab: 'vandaag', jaar: '', maand: '', urenSoort: 'werk', inzichtMaand: '', periodeId: null, week: null };


/* ---------- 2. Hulpfuncties ---------- */

function nieuwId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function tweeCijfers(getal) {
  return String(getal).padStart(2, '0');
}

// Datums worden bewaard als tekst: '2026-11-30'. Die sorteren vanzelf goed.
function datumTekst(d) {
  return d.getFullYear() + '-' + tweeCijfers(d.getMonth() + 1) + '-' + tweeCijfers(d.getDate());
}

function vandaag() {
  return datumTekst(new Date());
}

function naarDatum(tekst) {
  const delen = tekst.split('-').map(Number);
  return new Date(delen[0], delen[1] - 1, delen[2]);
}

function plusDagen(tekst, aantal) {
  const d = naarDatum(tekst);
  d.setDate(d.getDate() + aantal);
  return datumTekst(d);
}

// Aantal dagen van a tot en met b.
function dagenTotEnMet(a, b) {
  return Math.round((naarDatum(b) - naarDatum(a)) / 86400000) + 1;
}

function isDatum(tekst) {
  return /^\d{4}-\d{2}-\d{2}$/.test(tekst || '');
}

function datumKort(tekst) {
  return naarDatum(tekst).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
}

function datumLang(tekst) {
  if (tekst === vandaag()) return 'Vandaag';
  if (tekst === plusDagen(vandaag(), -1)) return 'Gisteren';
  return naarDatum(tekst).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
}

const euroOpmaak = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' });

function euro(centen) {
  return euroOpmaak.format(Math.round(centen) / 100);
}

// Voor in een invulveld: 1250 wordt '12,50'.
function bedragVoorVeld(centen) {
  return (centen / 100).toFixed(2).replace('.', ',');
}

// Leest '12,50' of '12.50' en geeft centen terug. Geeft null bij onzin.
function leesBedrag(tekst) {
  const schoon = String(tekst || '').replace(/[€\s]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(schoon)) return null;
  return Math.round(parseFloat(schoon) * 100);
}

function urenTekst(minuten) {
  const uren = minuten / 60;
  return uren.toLocaleString('nl-NL', { maximumFractionDigits: 2 }) + ' uur';
}

// Maakt tekst veilig om in de pagina te zetten.
function veilig(tekst) {
  return String(tekst == null ? '' : tekst)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}


/* ---------- 3. Rekenwerk uitgaven ---------- */

// Wat een uitgave je echt heeft gekost: het bedrag min wat je ervan terugkreeg.
function netto(uitgave) {
  return Math.max(0, uitgave.bedrag - (uitgave.terug || 0));
}

function periodeVan(id) {
  return data.periodes.find(p => p.id === id) || null;
}

function naamVan(periode) {
  return periode.naam || (datumKort(periode.start) + ' tot ' + datumKort(periode.eind));
}

// Wat je per dag mag uitgeven: het totaal gedeeld door het aantal dagen.
function dagmaxVan(periode) {
  return periode.totaal / dagenTotEnMet(periode.start, periode.eind);
}

function uitgavenVan(periode) {
  return data.uitgaven.filter(u => u.periodeId === periode.id);
}

// Telt de uitgaven van een periode per dag op: { '2026-11-30': 1250, ... }
function perDagVan(periode) {
  const perDag = {};
  for (const u of uitgavenVan(periode)) {
    perDag[u.datum] = (perDag[u.datum] || 0) + netto(u);
  }
  return perDag;
}

// Alle cijfers van een periode in een keer.
function standVan(periode) {
  const nu = vandaag();
  const max = dagmaxVan(periode);
  const perDag = perDagVan(periode);
  const uit = Object.values(perDag).reduce((som, bedrag) => som + bedrag, 0);
  const stand = {
    dagmax: max,
    uit: uit,
    over: periode.totaal - uit,
    loopt: periode.start <= nu && nu <= periode.eind,
    voorbij: nu > periode.eind,
    uitVandaag: perDag[nu] || 0,
    spaarpot: 0,
    weekBudget: 0,
    weekUit: 0
  };

  // Spaarpot: voor elke afgelopen dag tel je op wat je van je dagmax overhield.
  // Gaf je te veel uit, dan gaat dat verschil er weer af. Vandaag telt pas mee
  // als de dag voorbij is.
  for (let dag = periode.start; dag <= periode.eind && dag < nu; dag = plusDagen(dag, 1)) {
    stand.spaarpot += max - (perDag[dag] || 0);
  }

  // Deze week: maandag tot en met zondag, voor zover die dagen in de periode vallen.
  const week = dezeWeek();
  for (let dag = week.start; dag <= week.eind; dag = plusDagen(dag, 1)) {
    if (dag < periode.start || dag > periode.eind) continue;
    stand.weekBudget += max;
    stand.weekUit += perDag[dag] || 0;
  }
  // De spaarpot zoals je hem nu ziet: wat je op eerdere dagen overhield, en
  // wat je vandaag al te veel hebt uitgegeven gaat er meteen vanaf. Wat je
  // vandaag overhoudt komt er pas bij als de dag voorbij is.
  stand.teVeelVandaag = stand.loopt ? Math.max(0, stand.uitVandaag - max) : 0;
  stand.potNu = stand.spaarpot - stand.teVeelVandaag;
  return stand;
}

// De maandag van de week waar een datum in valt.
function maandagVan(datum) {
  return plusDagen(datum, -((naarDatum(datum).getDay() + 6) % 7));
}

// Het weeknummer zoals het in een Nederlandse agenda staat.
function weekNummer(datum) {
  const donderdag = naarDatum(plusDagen(maandagVan(datum), 3));
  const eersteDonderdag = naarDatum(plusDagen(maandagVan(donderdag.getFullYear() + '-01-04'), 3));
  return 1 + Math.round((donderdag - eersteDonderdag) / (7 * 86400000));
}

// Knipt een periode op in weken (maandag tot en met zondag). De eerste en
// laatste week kunnen korter zijn, omdat alleen dagen binnen de periode meetellen.
function wekenVan(periode) {
  const max = dagmaxVan(periode);
  const perDag = perDagVan(periode);
  const weken = [];
  for (let dag = periode.start; dag <= periode.eind; dag = plusDagen(dag, 1)) {
    const maandag = maandagVan(dag);
    let week = weken[weken.length - 1];
    if (!week || week.maandag !== maandag) {
      week = { maandag: maandag, nummer: weekNummer(dag), van: dag, tot: dag, budget: 0, uit: 0 };
      weken.push(week);
    }
    week.tot = dag;
    week.budget += max;
    week.uit += perDag[dag] || 0;
  }
  return weken;
}

// Lopende periodes eerst, dan wat nog komt, dan wat voorbij is.
function periodesOpVolgorde() {
  const nu = vandaag();
  const groep = p => (p.start <= nu && nu <= p.eind ? 0 : (p.start > nu ? 1 : 2));
  return data.periodes.slice().sort((a, b) => {
    if (groep(a) !== groep(b)) return groep(a) - groep(b);
    if (groep(a) === 2) return a.eind < b.eind ? 1 : -1;
    return a.start < b.start ? -1 : 1;
  });
}


/* ---------- 4. Rekenwerk uren ---------- */

function minutenVan(tijd) {
  const delen = tijd.split(':').map(Number);
  return delen[0] * 60 + delen[1];
}

// Gewerkte minuten van een dienst. Een eindtijd die voor de begintijd ligt
// betekent dat de dienst over middernacht heen gaat (nachtdienst).
function duurVan(dienst) {
  const start = minutenVan(dienst.start);
  let eind = minutenVan(dienst.eind);
  if (eind <= start) eind += 24 * 60;
  return Math.max(0, eind - start - (dienst.pauze || 0));
}

function baanVan(id) {
  return data.banen.find(b => b.id === id) || null;
}

function verdiendMet(dienst) {
  // Heb je zelf ingevuld wat je voor deze dienst kreeg, dan telt dat bedrag.
  if (typeof dienst.ontvangen === 'number') return dienst.ontvangen;
  return Math.round(duurVan(dienst) / 60 * (dienst.uurloon || 0));
}

function telOp(diensten) {
  return diensten.reduce((som, d) => {
    som.minuten += duurVan(d);
    som.bedrag += verdiendMet(d);
    return som;
  }, { minuten: 0, bedrag: 0 });
}

// Maandag en zondag van de huidige week.
function dezeWeek() {
  const d = new Date();
  const sindsMaandag = (d.getDay() + 6) % 7;
  const maandag = plusDagen(vandaag(), -sindsMaandag);
  return { start: maandag, eind: plusDagen(maandag, 6) };
}
