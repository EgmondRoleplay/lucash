'use strict';

/* =========================================================================
   LuCash: uitgaven en uren

   Opbouw van dit bestand:
   1. Gegevens laden en bewaren
   2. Hulpfuncties (datums, bedragen)
   3. Rekenwerk uitgaven (dagmax, week, spaarpot)
   4. Rekenwerk uren (duur, verdiensten)
   5. Schermen tekenen (periodes, uren, admin, meer)
   6. Invulvensters (uitgave, periode, dienst, baan)
   7. Back-up
   8. Opstarten en klikken afhandelen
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
    projectKlok: null // { projectId, start } zolang de stopwatch loopt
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
    'taken', 'verloop', 'wensen', 'toetsen', 'brandweer', 'klanten', 'opdrachten', 'projecten', 'projecturen']) {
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


/* ---------- 5. Schermen tekenen ---------- */

const scherm = document.getElementById('scherm');
const titel = document.getElementById('titel');
const dialoog = document.getElementById('dialoog');
const melding = document.getElementById('melding');

const TITELS = {
  vandaag: 'Vandaag', uitgaven: 'Uitgaven', uren: 'Uren', inzicht: 'Inzicht', meer: 'Meer', admin: 'Admin', dag: 'Vandaag',
  instellingen: 'Instellingen', taken: 'Taken', verloop: 'Verloopdata', wensen: 'Verlanglijst', school: 'School',
  brandweer: 'Brandweer', klanten: 'Klanten', project: 'Projecturen'
};
// De tabbladen in de balk onderin. Alle andere schermen horen bij Meer.
const HOOFDTABS = ['vandaag', 'uitgaven', 'uren', 'inzicht'];

function teken() {
  const open = beeld.tab === 'uitgaven' ? periodeVan(beeld.periodeId) : null;
  if (!open) beeld.periodeId = null;
  const week = open && beeld.week ? wekenVan(open).find(w => w.maandag === beeld.week) : null;
  if (!week) beeld.week = null;

  titel.textContent = week ? 'Week ' + week.nummer : (open ? naamVan(open) : TITELS[beeld.tab]);
  // Boven de titel staat de datum van vandaag.
  const datumRegel = new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
  document.getElementById('kop-datum').textContent = datumRegel.charAt(0).toUpperCase() + datumRegel.slice(1);
  for (const knop of document.querySelectorAll('.tabs button')) {
    knop.classList.toggle('actief', knop.dataset.tab === (HOOFDTABS.includes(beeld.tab) ? beeld.tab : 'meer'));
  }
  if (beeld.tab === 'uitgaven') scherm.innerHTML = week ? tekenWeek(open, week) : (open ? tekenPeriode(open) : tekenPeriodes());
  if (beeld.tab === 'uren') scherm.innerHTML = tekenUren();
  if (beeld.tab === 'admin') scherm.innerHTML = tekenAdmin();
  if (beeld.tab === 'meer') scherm.innerHTML = tekenMeer();
  if (beeld.tab === 'dag') beeld.tab = 'vandaag';
  const extra = extraSchermen()[beeld.tab];
  if (extra) scherm.innerHTML = extra();
  if (beeld.tab === 'inzicht') scherm.innerHTML = tekenInzicht();
}

// Overzicht: elke periode is een mapje waar je op kunt tikken.
function tekenPeriodes() {
  let html = data.uitgaven.length
    ? `<button class="knop" data-actie="zoek" style="margin-bottom:12px">Zoeken in je uitgaven</button>`
    : '';

  if (!data.periodes.length) {
    html += `
      <section class="kaart">
        <h2>Nog geen periode</h2>
        <p>Maak een periode aan met een begin- en einddatum en het bedrag dat je in die tijd wilt uitgeven. De app rekent uit wat je per dag en per week kunt besteden.</p>
      </section>`;
  }

  for (const periode of periodesOpVolgorde()) {
    const stand = standVan(periode);
    const deel = periode.totaal > 0 ? Math.min(100, Math.round(stand.uit / periode.totaal * 100)) : 100;
    let status = 'Loopt nu';
    if (stand.voorbij) status = 'Afgelopen';
    else if (!stand.loopt) status = 'Begint ' + datumKort(periode.start);

    html += `
      <button class="kaart mapje" data-actie="periode-open" data-id="${periode.id}">
        <span class="mapje-rij"><strong>${veilig(naamVan(periode))}</strong><span class="zacht">${status}</span></span>
        <span class="zacht">${datumKort(periode.start)} tot en met ${datumKort(periode.eind)}, ${euro(stand.dagmax)} per dag</span>
        <span class="balk ${stand.over < 0 ? 'fout' : ''}"><span style="width:${deel}%"></span></span>
        <span class="mapje-rij"><span class="middel ${stand.over < 0 ? 'fout' : ''}">${euro(stand.over)}</span><span class="zacht">over van ${euro(periode.totaal)}</span></span>
      </button>`;
  }

  html += `<button class="knop hoofd" data-actie="periode-nieuw">Periode toevoegen</button>` + contantKaart();

  // Uitgaven uit een eerdere versie die bij geen enkele periode horen.
  const los = data.uitgaven.filter(u => !u.periodeId);
  if (los.length) {
    html += `<section class="kaart" style="margin-top:12px"><h2>Uitgaven zonder periode</h2><ul class="lijst">`;
    for (const u of los) {
      html += `<li><button class="regel" data-actie="uitgave-wijzig" data-id="${u.id}">
        <span class="links"><span class="naam">${veilig(u.omschrijving || 'Uitgave')}</span><span class="zacht">${datumKort(u.datum)}</span></span>
        <span class="rechts">${euro(netto(u))}</span>
      </button></li>`;
    }
    html += `</ul></section>`;
  }
  return html;
}

// Een opengeklikte periode: wat is er vandaag, deze week en in totaal nog over.
function tekenPeriode(periode) {
  const stand = standVan(periode);
  const dagen = dagenTotEnMet(periode.start, periode.eind);
  let html = `<button class="knop-klein" data-actie="periode-sluit">&lsaquo; Alle periodes</button>`;

  if (stand.loopt) {
    const over = stand.dagmax - stand.uitVandaag;
    const deel = stand.dagmax > 0 ? stand.uitVandaag / stand.dagmax : 1;
    const kleur = over < 0 ? 'fout' : (deel >= WAARSCHUW_VANAF ? 'let-op' : '');

    let waarschuwing = '';
    if (over < 0) {
      waarschuwing = `<div class="waarschuwing fout">Je bent over je dagmax heen.</div>`;
    } else if (deel >= WAARSCHUW_VANAF) {
      waarschuwing = `<div class="waarschuwing let-op">Je zit bijna aan je dagmax.</div>`;
    }

    html += `
      <section class="kaart held">
        <h2>Vandaag</h2>
        <div class="groot ${kleur}">${euro(Math.abs(over))}</div>
        <div class="zacht">${over < 0 ? 'te veel uitgegeven' : 'nog te besteden'}</div>
        <div class="balk ${kleur}"><span style="width:${Math.min(100, Math.round(deel * 100))}%"></span></div>
        <div class="zacht">${euro(stand.uitVandaag)} uitgegeven van ${euro(stand.dagmax)} per dag</div>
        ${waarschuwing}
      </section>`;

    const weekOver = stand.weekBudget - stand.weekUit;
    html += `
      <div class="duo">
        <section class="kaart">
          <h2>Deze week</h2>
          <div class="middel ${weekOver < 0 ? 'fout' : ''}">${euro(weekOver)}</div>
          <div class="zacht">over van ${euro(stand.weekBudget)}</div>
        </section>
        <section class="kaart">
          <h2>Totaal</h2>
          <div class="middel ${stand.over < 0 ? 'fout' : ''}">${euro(stand.over)}</div>
          <div class="zacht">over van ${euro(periode.totaal)}</div>
        </section>
      </div>`;
  } else {
    html += `
      <section class="kaart held">
        <h2>${stand.voorbij ? 'Afgelopen' : 'Begint ' + datumKort(periode.start)}</h2>
        <div class="groot ${stand.over < 0 ? 'fout' : ''}">${euro(stand.over)}</div>
        <div class="zacht">over van ${euro(periode.totaal)}</div>
      </section>`;
  }

  const dagenOver = stand.loopt ? dagenTotEnMet(vandaag(), periode.eind) : 0;
  html += `
    <section class="kaart">
      <div class="mapje-rij"><span>Spaarpot</span><strong class="${stand.potNu < 0 ? 'fout' : 'goed'}">${euro(stand.potNu)}</strong></div>
      <div class="mapje-rij"><span>Uitgegeven</span><strong>${euro(stand.uit)}</strong></div>
      <div class="mapje-rij"><span>Per dag</span><strong>${euro(stand.dagmax)}</strong></div>
      <div class="zacht" style="margin-top:8px">${datumKort(periode.start)} tot en met ${datumKort(periode.eind)}, ${dagen} ${dagen === 1 ? 'dag' : 'dagen'}${stand.loopt ? ', nog ' + dagenOver + ' te gaan met vandaag erbij' : ''}</div>
      <button class="knop-klein" data-actie="periode-wijzig" data-id="${periode.id}">Periode aanpassen</button>
    </section>
    <button class="knop hoofd" data-actie="uitgave-nieuw">Uitgave toevoegen</button>`;

  const weken = wekenVan(periode);
  if (weken.length > 1) {
    html += `<h2 class="tussenkop">Weken</h2>`;
    for (const week of weken) {
      const nu = week.van <= vandaag() && vandaag() <= week.tot;
      html += balk('week-open', week.maandag, 'Week ' + week.nummer,
        datumKort(week.van) + ' tot en met ' + datumKort(week.tot) + (nu ? ', deze week' : ''), week.budget, week.uit, nu);
    }
  } else {
    html += `<h2 class="tussenkop">Dagen</h2>` + dagBalken(periode, periode.start, periode.eind);
  }

  return html;
}

// Zet een gesorteerde lijst onder kopjes per datum, met een dagtotaal erbij.
function perDatum(lijst, waarde, opmaak, regel) {
  let html = '';
  let vorige = null;
  for (const item of lijst) {
    if (item.datum !== vorige) {
      if (vorige !== null) html += '</ul>';
      const totaal = lijst.filter(x => x.datum === item.datum).reduce((s, x) => s + waarde(x), 0);
      html += `<div class="dagkop"><span>${veilig(datumLang(item.datum))}</span><span>${opmaak(totaal)}</span></div><ul class="lijst">`;
      vorige = item.datum;
    }
    html += `<li>${regel(item)}</li>`;
  }
  return html + '</ul>';
}

function tekenUren() {
  if (!beeld.maand) beeld.maand = vandaag().slice(0, 7);
  const kiezer = `
    <div class="keuze">
      <button data-actie="soort-werk" class="${beeld.urenSoort === 'stage' ? '' : 'actief'}">Werk</button>
      <button data-actie="soort-stage" class="${beeld.urenSoort === 'stage' ? 'actief' : ''}">Stage</button>
    </div>`;
  if (beeld.urenSoort === 'stage') return kiezer + (data.klok ? klokKaart() : '') + planningKaart(false, 'stage') + tekenStage();
  const maand = beeld.maand;
  const maandNaam = naarDatum(maand + '-01').toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
  const diensten = data.diensten.filter(d => d.datum.slice(0, 7) === maand);
  const totaal = telOp(diensten);
  let html = kiezer + klokKaart() + planningKaart(false, 'werk');

  // Deze week, alleen zichtbaar als je naar de huidige maand kijkt.
  if (maand === vandaag().slice(0, 7)) {
    const week = dezeWeek();
    const weekTotaal = telOp(data.diensten.filter(d => week.start <= d.datum && d.datum <= week.eind));
    html += `
      <div class="duo">
        <section class="kaart">
          <h2>Deze week</h2>
          <div class="middel">${urenTekst(weekTotaal.minuten)}</div>
          <div class="zacht">${euro(weekTotaal.bedrag)}</div>
        </section>
        <section class="kaart">
          <h2>Deze maand</h2>
          <div class="middel">${urenTekst(totaal.minuten)}</div>
          <div class="zacht">${euro(totaal.bedrag)}</div>
        </section>
      </div>`;
  }

  html += `<button class="knop hoofd" data-actie="dienst-nieuw" style="margin-bottom:12px">Dienst toevoegen</button>`;

  // Overzicht per baan: dit leg je naast je loonstrook.
  html += `
    <section class="kaart">
      <div class="maandkiezer">
        <button data-actie="maand-terug" aria-label="Vorige maand">&lsaquo;</button>
        <strong>${veilig(maandNaam)}</strong>
        <button data-actie="maand-verder" aria-label="Volgende maand">&rsaquo;</button>
      </div>`;
  if (!diensten.length) {
    html += `<p class="leeg">Geen diensten in deze maand.</p>`;
  } else {
    html += `<table><thead><tr><th>Baan</th><th>Uren</th><th>Verdiend</th></tr></thead><tbody>`;
    for (const baan of data.banen) {
      const vanBaan = diensten.filter(d => d.baanId === baan.id);
      if (!vanBaan.length) continue;
      const som = telOp(vanBaan);
      html += `<tr><td>${veilig(baan.naam)}</td><td>${urenTekst(som.minuten)}</td><td>${euro(som.bedrag)}</td></tr>`;
    }
    html += `</tbody><tfoot><tr><td>Totaal</td><td>${urenTekst(totaal.minuten)}</td><td>${euro(totaal.bedrag)}</td></tr></tfoot></table>`;
    html += loonstrookDeel(maand, diensten);
  }
  html += `</section>`;

  if (diensten.length) {
    const lijst = diensten.slice().sort((a, b) => {
      if (a.datum !== b.datum) return a.datum < b.datum ? 1 : -1;
      return a.start < b.start ? 1 : -1;
    });
    html += `<section class="kaart"><h2>Diensten</h2>`;
    html += perDatum(lijst, duurVan, urenTekst, d => {
      const baan = baanVan(d.baanId);
      return `
        <button class="regel" data-actie="dienst-wijzig" data-id="${d.id}">
          <span class="links">
            <span class="naam">${veilig(baan ? baan.naam : 'Onbekende baan')}</span>
            <span class="zacht">${veilig(d.start)} tot ${veilig(d.eind)}${d.pauze ? ', ' + d.pauze + ' min pauze' : ''}${typeof d.ontvangen === 'number' ? ', bedrag zelf ingevuld' : ''}</span>
          </span>
          <span class="rechts">${euro(verdiendMet(d))}</span>
        </button>`;
    });
    html += `</section>`;
  }
  return html;
}

// Een balk waar je op kunt tikken: links de naam, rechts wat er over is van het budget.
// Met nu = true krijgt de balk een eigen kleur, voor de week waar je nu in zit.
function balk(actie, id, naam, onderschrift, budget, uit, nu) {
  const over = budget - uit;
  const deel = budget > 0 ? Math.min(100, Math.round(uit / budget * 100)) : 100;
  return `
    <button class="kaart mapje smal ${nu ? 'nu' : ''}" data-actie="${actie}" data-id="${id}">
      <span class="mapje-rij"><strong>${veilig(naam)}</strong><span class="bedragen ${over < 0 ? 'fout' : ''}">${euro(over)} <span class="zacht">van ${euro(budget)}</span></span></span>
      ${onderschrift ? `<span class="zacht">${veilig(onderschrift)}</span>` : ''}
      <span class="balk ${over < 0 ? 'fout' : ''}"><span style="width:${deel}%"></span></span>
    </button>`;
}

// Een kaart per dag: wat er van je dagbedrag over is, met daaronder wat je die
// dag hebt uitgegeven. Tik op een uitgave om hem aan te passen of te verwijderen.
function dagBalken(periode, van, tot) {
  const max = dagmaxVan(periode);
  const uitgaven = uitgavenVan(periode);
  let html = '';
  for (let dag = van; dag <= tot; dag = plusDagen(dag, 1)) {
    const vanDag = uitgaven.filter(u => u.datum === dag);
    const uit = vanDag.reduce((som, u) => som + netto(u), 0);
    const over = max - uit;
    const deel = max > 0 ? Math.min(100, Math.round(uit / max * 100)) : 100;
    const naam = naarDatum(dag).toLocaleDateString('nl-NL', { weekday: 'long' });

    let regels = '';
    if (vanDag.length) {
      regels = `<ul class="lijst">` + vanDag.map(u => `
        <li><button class="regel" data-actie="uitgave-wijzig" data-id="${u.id}">
          <span class="links"><span class="naam">${veilig(u.omschrijving || 'Uitgave')}</span><span class="zacht">${veilig(categorieNaam(categorieVan(u)))}${u.contant ? ', contant' : ''}${u.terug ? ', ' + euro(u.terug) + ' teruggekregen' : ''}</span></span>
          <span class="rechts">${euro(netto(u))}</span>
        </button></li>`).join('') + `</ul>`;
    }

    html += `
      <section class="kaart dag ${dag === vandaag() ? 'nu' : ''}">
        <div class="mapje-rij"><strong>${naam.charAt(0).toUpperCase() + naam.slice(1)}</strong><span class="bedragen ${over < 0 ? 'fout' : ''}">${euro(over)} <span class="zacht">van ${euro(max)}</span></span></div>
        <div class="zacht">${datumKort(dag)}${dag === vandaag() ? ', vandaag' : ''}</div>
        <div class="balk ${over < 0 ? 'fout' : ''}"><span style="width:${deel}%"></span></div>
        ${regels}
        <button class="knop-klein" data-actie="uitgave-op-dag" data-id="${dag}" data-periode="${periode.id}">Uitgave toevoegen</button>
      </section>`;
  }
  return html;
}

// Een opengeklikte week: een balk per dag, met de uitgaven van die week eronder.
function tekenWeek(periode, week) {
  const over = week.budget - week.uit;
  const deel = week.budget > 0 ? Math.min(100, Math.round(week.uit / week.budget * 100)) : 100;
  let html = `
    <button class="knop-klein" data-actie="week-sluit">&lsaquo; ${veilig(naamVan(periode))}</button>
    <section class="kaart held">
      <h2>${datumKort(week.van)} tot en met ${datumKort(week.tot)}</h2>
      <div class="groot ${over < 0 ? 'fout' : ''}">${euro(Math.abs(over))}</div>
      <div class="zacht">${over < 0 ? 'te veel uitgegeven' : 'over'} van ${euro(week.budget)}</div>
      <div class="balk ${over < 0 ? 'fout' : ''}"><span style="width:${deel}%"></span></div>
      <div class="zacht">${euro(week.uit)} uitgegeven deze week</div>
    </section>`;

  return html + dagBalken(periode, week.van, week.tot);
}

// Admin: hier pas je de gegevens over je werk aan.
function tekenAdmin() {
  let html = terugKnop() + `<section class="kaart"><h2>Mijn werk</h2>`;
  if (!data.banen.length) {
    html += `<p class="leeg">Nog geen banen toegevoegd.</p>`;
  } else {
    html += `<ul class="lijst">`;
    for (const baan of data.banen) {
      const extra = [baan.functie, baan.plaats].filter(Boolean).join(', ');
      html += `
        <li><button class="regel" data-actie="baan-wijzig" data-id="${baan.id}">
          <span class="links">
            <span class="naam">${veilig(baan.naam)}</span>
            ${extra ? `<span class="zacht naam">${veilig(extra)}</span>` : ''}
          </span>
          <span class="rechts">${euro(baan.uurloon)} per uur</span>
        </button></li>`;
    }
    html += `</ul>`;
  }
  html += `<button class="knop-klein" data-actie="baan-nieuw">Baan toevoegen</button></section>
    <p class="zacht" style="padding:0 4px">Tik op een baan om het uurloon, je functie, de plaats of een notitie aan te passen.</p>` + categorieenKaart();
  return html;
}

// Weekoverzicht: wat je deze week (maandag tot en met zondag) hebt uitgegeven en verdiend.
function weekKaart() {
  const week = dezeWeek();
  const inWeek = item => week.start <= item.datum && item.datum <= week.eind;
  const uitgegeven = data.uitgaven.filter(inWeek).reduce((som, u) => som + netto(u), 0);
  const gewerkt = telOp(data.diensten.filter(inWeek));
  const stage = data.stage.filter(inWeek).reduce((som, dag) => som + duurVan(dag), 0);
  return `
    <section class="kaart" id="weekoverzicht">
      <h2>Deze week, week ${weekNummer(week.start)}</h2>
      <div class="mapje-rij"><span>Uitgegeven</span><strong>${euro(uitgegeven)}</strong></div>
      <div class="mapje-rij"><span>Gewerkt</span><strong>${urenTekst(gewerkt.minuten)}</strong></div>
      <div class="mapje-rij"><span>Verdiend</span><strong>${euro(gewerkt.bedrag)}</strong></div>
      ${data.stage.length ? `<div class="mapje-rij"><span>Stage</span><strong>${urenTekst(stage)}</strong></div>` : ''}
      <div class="zacht" style="margin-top:8px">${datumKort(week.start)} tot en met ${datumKort(week.eind)}</div>
    </section>`;
}

// Het blokje waarmee je de meldingen op je telefoon aan- en uitzet.
function meldingenKaart() {
  let inhoud;
  if (!MELDINGEN_SERVER || !MELDINGEN_SLEUTEL) {
    inhoud = `<p class="zacht">Meldingen zijn nog niet ingesteld.</p>`;
  } else if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    inhoud = `<p class="zacht">Meldingen werken alleen als je de app opent via het icoon op je beginscherm.</p>`;
  } else if (meldingenAan()) {
    inhoud = `
      <p class="zacht">Meldingen staan aan. Je krijgt elke avond om 19:00 uur een herinnering, en op zondag een seintje dat je weekoverzicht klaarstaat.</p>
      <button class="knop" data-actie="melding-test">Testmelding sturen</button>
      <button class="knop gevaar" data-actie="melding-uit">Meldingen uitzetten</button>`;
  } else {
    inhoud = `
      <p class="zacht">Krijg elke avond om 19:00 uur een herinnering om je uitgaven en uren in te vullen, en op zondag een seintje dat je weekoverzicht klaarstaat.</p>
      <button class="knop hoofd" data-actie="melding-aan">Meldingen aanzetten</button>`;
  }
  return `<section class="kaart"><h2>Meldingen</h2>${inhoud}</section>`;
}

function tekenInstellingen() {
  return terugKnop() + meldingenKaart() + agendaKaart() + applePayKaart() + siriKaart() + backupKaart() + slotKaart() + `
    <section class="kaart">
      <h2>Op je beginscherm zetten</h2>
      <p class="zacht">Open deze pagina in Safari, tik op de deelknop en kies "Zet op beginscherm". Daarna opent de app schermvullend vanaf je beginscherm.</p>
    </section>`;
}

let meldingKlok = null;

function toonMelding(tekst, soort) {
  melding.textContent = tekst;
  melding.className = 'zichtbaar' + (soort ? ' ' + soort : '');
  clearTimeout(meldingKlok);
  meldingKlok = setTimeout(() => { melding.className = ''; }, 4500);
}


/* ---------- 6. Invulvensters ---------- */

// Opent een invulvenster.
// bijOpslaan krijgt de ingevulde velden en geeft een fouttekst terug als er
// iets niet klopt. Geeft het niets terug, dan wordt alles bewaard.
// bijVerwijderen is alleen nodig als er een verwijderknop in het venster zit.
function openVenster(html, bijOpslaan, bijVerwijderen) {
  dialoog.innerHTML = `<form novalidate>${html}<p class="foutmelding"></p>
    <div class="rij-knoppen">
      <button type="button" class="knop" data-venster="sluit">Annuleren</button>
      <button type="submit" class="knop hoofd">Opslaan</button>
    </div>
    ${bijVerwijderen ? '<button type="button" class="knop gevaar" data-venster="verwijder" style="margin-top:8px">Verwijderen</button>' : ''}
  </form>`;
  const formulier = dialoog.querySelector('form');
  const foutVeld = dialoog.querySelector('.foutmelding');

  const klaar = naAfloop => {
    dialoog.close();
    bewaar();
    teken();
    if (typeof naAfloop === 'function') naAfloop();
  };

  formulier.addEventListener('submit', gebeurtenis => {
    gebeurtenis.preventDefault();
    const velden = Object.fromEntries(new FormData(formulier).entries());
    const uitkomst = bijOpslaan(velden);
    if (typeof uitkomst === 'string') {
      foutVeld.textContent = uitkomst;
    } else {
      klaar(uitkomst);
    }
  });

  dialoog.querySelector('[data-venster="sluit"]').addEventListener('click', () => dialoog.close());

  if (bijVerwijderen) {
    dialoog.querySelector('[data-venster="verwijder"]').addEventListener('click', () => {
      const uitkomst = bijVerwijderen();
      if (uitkomst === false) return; // toch niet verwijderen
      if (typeof uitkomst === 'string') {
        foutVeld.textContent = uitkomst;
      } else {
        klaar();
      }
    });
  }

  dialoog.showModal();
  return formulier;
}

// opDatum is de dag die al is ingevuld als je op een dagbalk tikt.
function vensterUitgave(id, opDatum, periodeId) {
  const bestaand = id ? data.uitgaven.find(u => u.id === id) : null;
  // Een nieuwe uitgave komt in de periode die je open hebt staan.
  const periode = periodeVan(bestaand ? bestaand.periodeId : (periodeId || beeld.periodeId));
  if (!bestaand && !periode) return;

  // Staat vandaag in de periode, dan staat vandaag voor. Anders de dichtstbijzijnde dag.
  let datum = opDatum || vandaag();
  if (bestaand) datum = bestaand.datum;
  else if (datum < periode.start) datum = periode.start;
  else if (datum > periode.eind) datum = periode.eind;
  const grenzen = periode ? `min="${periode.start}" max="${periode.eind}"` : '';

  const html = `
    <h2>${bestaand ? 'Uitgave aanpassen' : 'Uitgave toevoegen'}</h2>
    <label>Bedrag in euro
      <input name="bedrag" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${bestaand ? bedragVoorVeld(bestaand.bedrag) : ''}">
    </label>
    <label>Waarvoor
      <input name="omschrijving" autocomplete="off" maxlength="60" placeholder="Bijvoorbeeld boodschappen" value="${bestaand ? veilig(bestaand.omschrijving) : ''}">
    </label>
    <label>Categorie
      <select name="categorie">
        <option value="">Kies vanzelf</option>
        ${data.categorieen.map(c => `<option value="${c.id}" ${bestaand && bestaand.categorie === c.id ? 'selected' : ''}>${veilig(c.naam)}</option>`).join('')}
      </select>
    </label>
    <label>Betaald met
      <select name="contant">
        <option value="nee">Pin of Apple Pay</option>
        <option value="ja" ${bestaand && bestaand.contant ? 'selected' : ''}>Contant</option>
      </select>
    </label>
    ${bestaand ? `
    <label>Teruggekregen in euro
      <input name="terug" inputmode="decimal" autocomplete="off" placeholder="Bijvoorbeeld via een Tikkie" value="${bestaand.terug ? bedragVoorVeld(bestaand.terug) : ''}">
    </label>` : ''}
    <label>Datum
      <input name="datum" type="date" ${grenzen} value="${datum}">
    </label>`;

  const formulier = openVenster(html, velden => {
    const bedrag = leesBedrag(velden.bedrag);
    if (bedrag === null || bedrag <= 0) return 'Vul een bedrag in, bijvoorbeeld 12,50.';
    if (!isDatum(velden.datum)) return 'Kies een datum.';
    if (periode && (velden.datum < periode.start || velden.datum > periode.eind)) {
      return 'Kies een datum binnen de periode: ' + datumKort(periode.start) + ' tot en met ' + datumKort(periode.eind) + '.';
    }

    // Onthoud wat er vandaag al uit was, om daarna te kunnen waarschuwen.
    const voor = periode ? standVan(periode).uitVandaag : 0;

    const terugInvoer = (velden.terug || '').trim();
    const terug = terugInvoer ? leesBedrag(terugInvoer) : 0;
    if (terug === null) return 'Vul in wat je terugkreeg als getal, bijvoorbeeld 7,50.';
    if (terug > bedrag) return 'Je kunt niet meer terugkrijgen dan je hebt uitgegeven.';

    const uitgave = bestaand || { id: nieuwId(), periodeId: periode.id };
    uitgave.bedrag = bedrag;
    if (terug) uitgave.terug = terug; else delete uitgave.terug;
    if (velden.contant === 'ja') uitgave.contant = true; else delete uitgave.contant;
    uitgave.omschrijving = velden.omschrijving.trim();
    // Zelf gekozen, of anders wat de app erbij vindt passen.
    uitgave.categorie = velden.categorie || categorieVoor(uitgave.omschrijving);
    uitgave.datum = velden.datum;
    const soort = categorieVan(uitgave);
    const voorSoort = bestaand ? Infinity : uitInMaand(soort, vandaag().slice(0, 7));
    if (!bestaand) data.uitgaven.push(uitgave);

    return () => {
      waarschuwBijCategorie(soort, voorSoort);
      if (periode) waarschuwBijDagmax(periode, voor);
    };
  }, bestaand ? () => {
    data.uitgaven = data.uitgaven.filter(u => u.id !== bestaand.id);
  } : null);

  if (!bestaand) formulier.elements.bedrag.focus();
}

// Geeft een melding als je door deze uitgave bij of over je dagmax komt.
function waarschuwBijDagmax(periode, voor) {
  const stand = standVan(periode);
  if (!stand.loopt) return;
  const max = stand.dagmax;
  const na = stand.uitVandaag;
  if (na <= voor) return;

  if (na > max) {
    toonMelding('Je bent ' + euro(na - max) + ' over je dagmax heen.', 'fout');
  } else if (na >= max * WAARSCHUW_VANAF && voor < max * WAARSCHUW_VANAF) {
    toonMelding('Bijna aan je dagmax: nog ' + euro(max - na) + ' over voor vandaag.', 'let-op');
  }
}

function vensterPeriode(id) {
  const bestaand = id ? periodeVan(id) : null;
  const html = `
    <h2>${bestaand ? 'Periode aanpassen' : 'Periode toevoegen'}</h2>
    <label>Naam
      <input name="naam" autocomplete="off" maxlength="30" placeholder="Bijvoorbeeld december" value="${bestaand ? veilig(bestaand.naam || '') : ''}">
    </label>
    <div class="velden-duo">
      <label>Begin
        <input name="start" type="date" value="${bestaand ? bestaand.start : vandaag()}">
      </label>
      <label>Einde
        <input name="eind" type="date" value="${bestaand ? bestaand.eind : plusDagen(vandaag(), 29)}">
      </label>
    </div>
    <label>Totaal uit te geven in euro
      <input name="totaal" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${bestaand ? bedragVoorVeld(bestaand.totaal) : ''}">
    </label>
    <p class="hulp" id="per-dag"></p>
    <label>Als de periode afloopt
      <select name="herhaal">
        <option value="nee">Stoppen</option>
        <option value="ja" ${bestaand && bestaand.herhaal ? 'selected' : ''}>Vanzelf een nieuwe periode starten</option>
      </select>
    </label>`;

  const formulier = openVenster(html, velden => {
    const totaal = leesBedrag(velden.totaal);
    if (!isDatum(velden.start) || !isDatum(velden.eind)) return 'Kies een begin- en einddatum.';
    if (velden.eind < velden.start) return 'De einddatum ligt voor de begindatum.';
    if (totaal === null || totaal <= 0) return 'Vul het totale bedrag in, bijvoorbeeld 300.';

    if (bestaand) {
      const buiten = uitgavenVan(bestaand).filter(u => u.datum < velden.start || u.datum > velden.eind).length;
      if (buiten) {
        return 'Er ' + (buiten === 1 ? 'staat 1 uitgave' : 'staan ' + buiten + ' uitgaven') + ' buiten deze datums. Pas die eerst aan.';
      }
    }

    const periode = bestaand || { id: nieuwId() };
    periode.naam = velden.naam.trim();
    periode.start = velden.start;
    periode.eind = velden.eind;
    periode.totaal = totaal;
    periode.herhaal = velden.herhaal === 'ja';
    if (!bestaand) {
      data.periodes.push(periode);
      beeld.periodeId = periode.id; // open het nieuwe mapje meteen
    }
  }, bestaand ? () => {
    const aantal = uitgavenVan(bestaand).length;
    if (aantal && !confirm('In deze periode ' + (aantal === 1 ? 'staat 1 uitgave' : 'staan ' + aantal + ' uitgaven') + '. Die worden ook verwijderd. Doorgaan?')) {
      return false;
    }
    data.uitgaven = data.uitgaven.filter(u => u.periodeId !== bestaand.id);
    data.periodes = data.periodes.filter(p => p.id !== bestaand.id);
    beeld.periodeId = null;
  } : null);

  // Laat tijdens het invullen meteen zien wat het per dag wordt.
  const perDag = dialoog.querySelector('#per-dag');
  const reken = () => {
    const start = formulier.elements.start.value;
    const eind = formulier.elements.eind.value;
    const totaal = leesBedrag(formulier.elements.totaal.value);
    if (isDatum(start) && isDatum(eind) && eind >= start && totaal) {
      const dagen = dagenTotEnMet(start, eind);
      perDag.textContent = 'Dat is ' + euro(totaal / dagen) + ' per dag, over ' + dagen + (dagen === 1 ? ' dag.' : ' dagen.');
    } else {
      perDag.textContent = 'Vul de datums en het bedrag in om je dagmax te zien.';
    }
  };
  formulier.addEventListener('input', reken);
  reken();
}

function vensterDienst(id) {
  if (!data.banen.length) {
    toonMelding('Voeg eerst een baan toe via Admin.', 'let-op');
    return;
  }
  const bestaand = id ? data.diensten.find(d => d.id === id) : null;
  // Bij een nieuwe dienst staat de baan van je laatst ingevoerde dienst voor.
  const laatste = data.diensten[data.diensten.length - 1];
  const gekozen = bestaand ? bestaand.baanId : (laatste ? laatste.baanId : data.banen[0].id);

  const keuzes = data.banen.map(b =>
    `<option value="${b.id}" ${b.id === gekozen ? 'selected' : ''}>${veilig(b.naam)}</option>`).join('');

  const html = `
    <h2>${bestaand ? 'Dienst aanpassen' : 'Dienst toevoegen'}</h2>
    <label>Baan
      <select name="baanId">${keuzes}</select>
    </label>
    <label>Datum
      <input name="datum" type="date" value="${bestaand ? bestaand.datum : vandaag()}">
    </label>
    <div class="velden-duo">
      <label>Begin
        <input name="start" type="time" value="${bestaand ? bestaand.start : '09:00'}">
      </label>
      <label>Einde
        <input name="eind" type="time" value="${bestaand ? bestaand.eind : '17:00'}">
      </label>
    </div>
    <label>Pauze in minuten
      <input name="pauze" inputmode="numeric" autocomplete="off" value="${bestaand ? bestaand.pauze : 0}">
    </label>
    <label>Ontvangen bedrag in euro
      <input name="ontvangen" inputmode="decimal" autocomplete="off" placeholder="Leeg laten: de app rekent het uit" value="${bestaand && typeof bestaand.ontvangen === 'number' ? bedragVoorVeld(bestaand.ontvangen) : ''}">
    </label>
    <p class="hulp">Ligt de eindtijd voor de begintijd, dan telt de dienst door tot de volgende dag.</p>`;

  openVenster(html, velden => {
    const tijd = /^\d{2}:\d{2}$/;
    if (!baanVan(velden.baanId)) return 'Kies een baan.';
    if (!isDatum(velden.datum)) return 'Kies een datum.';
    if (!tijd.test(velden.start) || !tijd.test(velden.eind)) return 'Vul een begin- en eindtijd in.';
    if (!/^\d{1,3}$/.test(velden.pauze.trim() || '0')) return 'Vul de pauze in hele minuten in.';

    const proef = { start: velden.start, eind: velden.eind, pauze: Number(velden.pauze.trim() || 0) };
    if (duurVan(proef) <= 0) return 'De pauze is langer dan de dienst.';

    // Een ingevuld bedrag vervangt de berekening van uren keer uurloon.
    const ingevuld = velden.ontvangen.trim();
    const ontvangen = ingevuld ? leesBedrag(ingevuld) : null;
    if (ingevuld && ontvangen === null) return 'Vul het ontvangen bedrag in als getal, bijvoorbeeld 48,50.';

    const dienst = bestaand || { id: nieuwId() };
    // Het uurloon van nu wordt bij de dienst bewaard. Bij aanpassen blijft het
    // oude uurloon staan, behalve als je een andere baan kiest.
    if (!bestaand || bestaand.baanId !== velden.baanId) dienst.uurloon = baanVan(velden.baanId).uurloon;
    dienst.baanId = velden.baanId;
    dienst.datum = velden.datum;
    dienst.start = proef.start;
    dienst.eind = proef.eind;
    dienst.pauze = proef.pauze;
    if (ontvangen === null) delete dienst.ontvangen; else dienst.ontvangen = ontvangen;
    if (!bestaand) data.diensten.push(dienst);

    // Spring naar de maand van de dienst, zodat je hem meteen ziet staan.
    beeld.maand = dienst.datum.slice(0, 7);
  }, bestaand ? () => {
    data.diensten = data.diensten.filter(d => d.id !== bestaand.id);
  } : null);
}

function vensterBaan(id) {
  const bestaand = id ? baanVan(id) : null;
  const heeftDiensten = bestaand && data.diensten.some(d => d.baanId === bestaand.id);
  const html = `
    <h2>${bestaand ? 'Baan aanpassen' : 'Baan toevoegen'}</h2>
    <label>Naam
      <input name="naam" autocomplete="off" maxlength="40" value="${bestaand ? veilig(bestaand.naam) : ''}">
    </label>
    <label>Uurloon in euro
      <input name="uurloon" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${bestaand ? bedragVoorVeld(bestaand.uurloon) : ''}">
    </label>
    ${heeftDiensten ? `
    <label>Een ander uurloon geldt voor
      <select name="bereik">
        <option value="nieuw">Alleen nieuwe diensten</option>
        <option value="alles">Ook de diensten die er al staan</option>
      </select>
    </label>` : ''}
    <label>Wat je er doet
      <input name="functie" autocomplete="off" maxlength="60" placeholder="Bijvoorbeeld bediening" value="${bestaand ? veilig(bestaand.functie || '') : ''}">
    </label>
    <label>Waar
      <input name="plaats" autocomplete="off" maxlength="60" placeholder="Bijvoorbeeld de plaats of het adres" value="${bestaand ? veilig(bestaand.plaats || '') : ''}">
    </label>
    <label>Notitie
      <input name="notitie" autocomplete="off" maxlength="120" placeholder="Bijvoorbeeld je contactpersoon" value="${bestaand ? veilig(bestaand.notitie || '') : ''}">
    </label>
    <label>Naam in je agenda
      <input name="agenda" autocomplete="off" autocapitalize="off" maxlength="40" placeholder="Bijvoorbeeld heeren" value="${bestaand ? veilig(bestaand.agenda || '') : ''}">
    </label>
    <p class="hulp">Staat dit woord in een afspraak met "werken" erin, dan hoort die dienst bij deze baan.</p>`;

  openVenster(html, velden => {
    const naam = velden.naam.trim();
    const uurloon = leesBedrag(velden.uurloon);
    if (!naam) return 'Vul een naam in.';
    if (uurloon === null) return 'Vul een uurloon in, bijvoorbeeld 6,00.';

    const baan = bestaand || { id: nieuwId() };
    baan.naam = naam;
    baan.uurloon = uurloon;
    baan.functie = velden.functie.trim();
    baan.plaats = velden.plaats.trim();
    baan.notitie = velden.notitie.trim();
    baan.agenda = velden.agenda.trim();
    if (!bestaand) data.banen.push(baan);

    if (velden.bereik === 'alles') {
      for (const d of data.diensten) {
        if (d.baanId === baan.id) d.uurloon = uurloon;
      }
    }
  }, bestaand ? () => {
    if (heeftDiensten) {
      return 'Bij deze baan staan nog diensten. Verwijder die eerst.';
    }
    data.banen = data.banen.filter(b => b.id !== bestaand.id);
  } : null);
}


/* ---------- 7. Back-up ---------- */

async function maakBackup() {
  const naam = 'lucash-backup-' + vandaag() + '.json';
  const bestand = new File([JSON.stringify(data, null, 2)], naam, { type: 'application/json' });

  // Op een iPhone opent dit het deelmenu, zodat je kunt kiezen waar het heen gaat.
  if (navigator.canShare && navigator.canShare({ files: [bestand] })) {
    try {
      await navigator.share({ files: [bestand] });
      return;
    } catch (fout) {
      if (fout.name === 'AbortError') return;
    }
  }
  // Op een computer wordt het bestand gewoon gedownload.
  const link = document.createElement('a');
  link.href = URL.createObjectURL(bestand);
  link.download = naam;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function zetBackupTerug(bestand) {
  try {
    const gelezen = JSON.parse(await bestand.text());
    const klopt = gelezen && ['periodes', 'uitgaven', 'banen', 'diensten'].every(n => Array.isArray(gelezen[n]));
    if (!klopt) throw new Error('Geen back-up van deze app');
    if (!confirm('Hiermee vervang je alles wat nu in de app staat door de back-up. Doorgaan?')) return;
    data = vulAan(gelezen);
    bewaar();
    teken();
    toonMelding('De back-up is teruggezet.');
  } catch (fout) {
    toonMelding('Dit bestand is geen geldige back-up.', 'fout');
  }
}


/* ---------- Stage ----------
   Je stage-uren staan los van je werk: er hoort geen loon bij en ze tellen
   niet mee in wat je verdient. Je vult elke stagedag zelf in. */

function tekenStage() {
  const maand = beeld.maand;
  const maandNaam = naarDatum(maand + '-01').toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
  const minutenVanLijst = lijst => lijst.reduce((som, dag) => som + duurVan(dag), 0);
  const week = dezeWeek();
  const totaal = minutenVanLijst(data.stage);
  const inMaand = data.stage.filter(dag => dag.datum.slice(0, 7) === maand);
  const dagen = new Set(data.stage.map(dag => dag.datum)).size;

  let doel = '';
  if (data.stageDoel > 0) {
    const doelMinuten = data.stageDoel * 60;
    const deel = Math.min(100, Math.round(totaal / doelMinuten * 100));
    doel = `
        <div class="balk"><span style="width:${deel}%"></span></div>
        <div class="zacht">${totaal >= doelMinuten ? 'Je hebt je ' + data.stageDoel + ' uur gehaald' : 'van ' + data.stageDoel + ' uur, nog ' + urenTekst(doelMinuten - totaal) + ' te gaan'}</div>`;
  }

  let html = `
    <section class="kaart held">
      <h2>Stage in totaal</h2>
      <div class="groot">${urenTekst(totaal)}</div>
      <div class="zacht">${dagen === 1 ? '1 dag' : dagen + ' dagen'} stage gelopen</div>
      ${doel}
    </section>
    <div class="duo">
      <section class="kaart">
        <h2>Deze week</h2>
        <div class="middel">${urenTekst(minutenVanLijst(data.stage.filter(dag => week.start <= dag.datum && dag.datum <= week.eind)))}</div>
      </section>
      <section class="kaart">
        <h2>Deze maand</h2>
        <div class="middel">${urenTekst(minutenVanLijst(data.stage.filter(dag => dag.datum.slice(0, 7) === vandaag().slice(0, 7))))}</div>
      </section>
    </div>
    ${data.klok ? '' : '<button class="knop hoofd" data-actie="klok-in-stage">Inklokken voor stage</button>'}
    <button class="knop${data.klok ? ' hoofd' : ''}" data-actie="stage-nieuw">Stagedag met de hand toevoegen</button>
    ${data.stage.length ? '<button class="knop" data-actie="stage-pdf">Urenlijst delen of mailen</button>' : ''}
    <button class="knop-klein" data-actie="stage-doel">${data.stageDoel > 0 ? 'Doel aanpassen' : 'Doel instellen'}</button>
    <section class="kaart">
      <div class="maandkiezer">
        <button data-actie="maand-terug" aria-label="Vorige maand">&lsaquo;</button>
        <strong>${veilig(maandNaam)}</strong>
        <button data-actie="maand-verder" aria-label="Volgende maand">&rsaquo;</button>
      </div>`;

  if (!inMaand.length) {
    html += `<p class="leeg">Geen stagedagen in deze maand.</p>`;
  } else {
    const lijst = inMaand.slice().sort((a, b) => {
      if (a.datum !== b.datum) return a.datum < b.datum ? 1 : -1;
      return a.start < b.start ? 1 : -1;
    });
    html += `<div class="mapje-rij" style="margin-bottom:12px"><span>Totaal deze maand</span><strong>${urenTekst(minutenVanLijst(inMaand))}</strong></div>`;
    html += perDatum(lijst, duurVan, urenTekst, dag => `
      <button class="regel" data-actie="stage-wijzig" data-id="${dag.id}">
        <span class="links">
          <span class="naam">${veilig(dag.notitie || 'Stage')}</span>
          <span class="zacht">${veilig(dag.start)} tot ${veilig(dag.eind)}${dag.pauze ? ', ' + dag.pauze + ' min pauze' : ''}</span>
        </span>
        <span class="rechts">${urenTekst(duurVan(dag))}</span>
      </button>`);
  }
  return html + `</section>` + logboekDeel();
}

function vensterStage(id) {
  const bestaand = id ? data.stage.find(dag => dag.id === id) : null;
  // Bij een nieuwe dag staan de tijden van je vorige stagedag voor.
  const vorige = data.stage[data.stage.length - 1];
  const html = `
    <h2>${bestaand ? 'Stagedag aanpassen' : 'Stagedag toevoegen'}</h2>
    <label>Datum
      <input name="datum" type="date" value="${bestaand ? bestaand.datum : vandaag()}">
    </label>
    <div class="velden-duo">
      <label>Begin
        <input name="start" type="time" value="${bestaand ? bestaand.start : (vorige ? vorige.start : '09:00')}">
      </label>
      <label>Einde
        <input name="eind" type="time" value="${bestaand ? bestaand.eind : (vorige ? vorige.eind : '17:00')}">
      </label>
    </div>
    <label>Pauze in minuten
      <input name="pauze" inputmode="numeric" autocomplete="off" value="${bestaand ? bestaand.pauze : (vorige ? vorige.pauze : 0)}">
    </label>
    <label>Wat heb je gedaan
      <input name="notitie" autocomplete="off" maxlength="80" placeholder="Hoeft niet" value="${bestaand ? veilig(bestaand.notitie || '') : ''}">
    </label>`;

  openVenster(html, velden => {
    const tijd = /^\d{2}:\d{2}$/;
    if (!isDatum(velden.datum)) return 'Kies een datum.';
    if (!tijd.test(velden.start) || !tijd.test(velden.eind)) return 'Vul een begin- en eindtijd in.';
    if (!/^\d{1,3}$/.test(velden.pauze.trim() || '0')) return 'Vul de pauze in hele minuten in.';
    const proef = { start: velden.start, eind: velden.eind, pauze: Number(velden.pauze.trim() || 0) };
    if (duurVan(proef) <= 0) return 'De pauze is langer dan de dag.';

    const dag = bestaand || { id: nieuwId() };
    dag.datum = velden.datum;
    dag.start = proef.start;
    dag.eind = proef.eind;
    dag.pauze = proef.pauze;
    dag.notitie = velden.notitie.trim();
    if (!bestaand) data.stage.push(dag);
    beeld.maand = dag.datum.slice(0, 7);
  }, bestaand ? () => {
    data.stage = data.stage.filter(dag => dag.id !== bestaand.id);
  } : null);
}

function vensterStageDoel() {
  const html = `
    <h2>Doel voor je stage</h2>
    <label>Aantal uren dat je moet lopen
      <input name="uren" inputmode="numeric" autocomplete="off" placeholder="Bijvoorbeeld 400" value="${data.stageDoel > 0 ? data.stageDoel : ''}">
    </label>
    <p class="hulp">Laat het veld leeg als je geen doel wilt.</p>`;
  openVenster(html, velden => {
    const invoer = velden.uren.trim();
    if (invoer && !/^\d{1,5}$/.test(invoer)) return 'Vul een heel aantal uren in, bijvoorbeeld 400.';
    data.stageDoel = invoer ? Number(invoer) : 0;
  });
}


/* ---------- Budget per categorie ---------- */

// Wat je in een maand aan een categorie hebt uitgegeven.
function uitInMaand(categorieId, maand) {
  return data.uitgaven
    .filter(u => u.datum.slice(0, 7) === maand && categorieVan(u) === categorieId)
    .reduce((som, u) => som + netto(u), 0);
}

// Geeft een melding als je door een nieuwe uitgave bij of over het budget van die categorie komt.
function waarschuwBijCategorie(categorieId, voor) {
  const categorie = data.categorieen.find(c => c.id === categorieId);
  if (!categorie || !(categorie.budget > 0)) return;
  const na = uitInMaand(categorieId, vandaag().slice(0, 7));
  if (na <= voor) return;
  if (na > categorie.budget) {
    toonMelding('Je bent ' + euro(na - categorie.budget) + ' over je budget voor ' + categorie.naam + '.', 'fout');
  } else if (na >= categorie.budget * WAARSCHUW_VANAF && voor < categorie.budget * WAARSCHUW_VANAF) {
    toonMelding('Bijna aan je budget voor ' + categorie.naam + ': nog ' + euro(categorie.budget - na) + ' deze maand.', 'let-op');
  }
}

// Op het scherm Inzicht: per categorie met een budget hoeveel er deze maand nog over is.
function budgetDeel(maand) {
  const metBudget = data.categorieen.filter(c => c.budget > 0);
  if (!metBudget.length) {
    return `<p class="zacht" style="padding:0 6px 6px">Wil je een maximum per categorie? Stel het in bij Admin.</p>`;
  }
  let html = `<section class="kaart"><h2>Budget per categorie</h2>`;
  for (const categorie of metBudget) {
    const besteed = uitInMaand(categorie.id, maand);
    const over = categorie.budget - besteed;
    const deel = besteed / categorie.budget;
    const kleur = over < 0 ? 'fout' : (deel >= WAARSCHUW_VANAF ? 'let-op' : '');
    html += `
      <div class="soort">
        <div class="mapje-rij"><span>${veilig(categorie.naam)}</span><span class="bedragen">${euro(Math.abs(over))} <span class="zacht">${over < 0 ? 'te veel' : 'over'}</span></span></div>
        <div class="balk ${kleur}"><span style="width:${Math.min(100, Math.round(deel * 100))}%"></span></div>
        <div class="zacht">${euro(besteed)} uitgegeven van ${euro(categorie.budget)}</div>
      </div>`;
  }
  return html + `</section>`;
}

// Bij Admin: je eigen lijst met categorieën.
function categorieenKaart() {
  let html = `<section class="kaart" style="margin-top:12px"><h2>Categorieën</h2><ul class="lijst">`;
  for (const categorie of data.categorieen) {
    html += `
      <li><button class="regel" data-actie="categorie-wijzig" data-id="${categorie.id}">
        <span class="links"><span class="naam">${veilig(categorie.naam)}</span></span>
        <span class="rechts">${categorie.budget > 0 ? euro(categorie.budget) + ' per maand' : '<span class="zacht">geen budget</span>'}</span>
      </button></li>`;
  }
  return html + `</ul><button class="knop-klein" data-actie="categorie-nieuw">Categorie toevoegen</button></section>
    <p class="zacht" style="padding:0 4px">Tik op een categorie om de naam te wijzigen of een maximum per maand in te stellen.</p>`;
}

function vensterCategorie(id) {
  const bestaand = id ? data.categorieen.find(c => c.id === id) : null;
  const vast = bestaand && bestaand.id === 'overig'; // Overig blijft altijd bestaan
  const html = `
    <h2>${bestaand ? 'Categorie aanpassen' : 'Categorie toevoegen'}</h2>
    <label>Naam
      <input name="naam" autocomplete="off" maxlength="30" value="${bestaand ? veilig(bestaand.naam) : ''}">
    </label>
    <label>Maximum per maand in euro
      <input name="budget" inputmode="decimal" autocomplete="off" placeholder="Leeg laten voor geen maximum" value="${bestaand && bestaand.budget > 0 ? bedragVoorVeld(bestaand.budget) : ''}">
    </label>`;

  openVenster(html, velden => {
    const naam = velden.naam.trim();
    const invoer = velden.budget.trim();
    const budget = invoer ? leesBedrag(invoer) : 0;
    if (!naam) return 'Vul een naam in.';
    if (budget === null) return 'Vul het maximum in als getal, bijvoorbeeld 60.';
    if (data.categorieen.some(c => c !== bestaand && c.naam.toLowerCase() === naam.toLowerCase())) return 'Deze categorie bestaat al.';

    const categorie = bestaand || { id: nieuwId() };
    categorie.naam = naam;
    categorie.budget = budget;
    if (!bestaand) data.categorieen.splice(Math.max(0, data.categorieen.length - 1), 0, categorie); // voor Overig
  }, bestaand && !vast ? () => {
    // De uitgaven uit deze categorie laat de app opnieuw indelen.
    for (const u of data.uitgaven) {
      if (u.categorie === bestaand.id) u.categorie = '';
    }
    data.categorieen = data.categorieen.filter(c => c.id !== bestaand.id);
  } : null);
}


/* ---------- Verwacht inkomen ---------- */

// Wat je nog gaat verdienen volgens de diensten in je agenda (komende twee weken).
function verwachtInkomen() {
  const nu = Date.now();
  let bedrag = 0;
  let aantal = 0;
  for (const dienst of komendeDiensten()) {
    if (isStage(dienst.titel) || dienst.start <= nu || dienst.eind <= dienst.start) continue;
    const baan = baanVoorTitel(dienst.titel);
    if (!baan) continue;
    bedrag += Math.round((dienst.eind - dienst.start) / 3600000 * baan.uurloon);
    aantal += 1;
  }
  return { bedrag: bedrag, aantal: aantal };
}


/* ---------- Periode die zichzelf vernieuwt ---------- */

function laatsteDagVanMaand(datum) {
  const d = naarDatum(datum);
  return datumTekst(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

function maandVan(datum) {
  return naarDatum(datum).toLocaleDateString('nl-NL', { month: 'long' });
}

// Is een periode afgelopen en staat hij op "vanzelf vernieuwen", dan start de
// app een nieuwe met hetzelfde bedrag. Een hele kalendermaand wordt de
// volgende hele maand; anders krijgt de nieuwe periode evenveel dagen.
function vernieuwPeriodes() {
  const nu = vandaag();
  let laatste = null;
  for (let ronde = 0; ronde < 36; ronde++) {
    const oud = data.periodes.find(p => p.herhaal && p.eind < nu);
    if (!oud) break;
    const start = plusDagen(oud.eind, 1);
    const heleMaand = oud.start.slice(8) === '01' && oud.eind === laatsteDagVanMaand(oud.start);
    const eind = heleMaand ? laatsteDagVanMaand(start) : plusDagen(start, dagenTotEnMet(oud.start, oud.eind) - 1);
    let naam = oud.naam || '';
    // Heet de periode naar de maand, dan krijgt de nieuwe de naam van de nieuwe maand.
    if (naam && naam.toLowerCase() === maandVan(oud.start)) {
      naam = maandVan(start);
      naam = naam.charAt(0).toUpperCase() + naam.slice(1);
    }
    laatste = { id: nieuwId(), naam: naam, start: start, eind: eind, totaal: oud.totaal, herhaal: true };
    data.periodes.push(laatste);
    oud.herhaal = false;
  }
  if (laatste) {
    bewaar();
    toonMelding('Nieuwe periode gestart: ' + naamVan(laatste) + '.');
  }
  return Boolean(laatste);
}


/* ---------- Zoeken in je uitgaven ---------- */

function vensterZoek() {
  dialoog.innerHTML = `<form novalidate>
    <h2>Zoeken</h2>
    <label>Zoek op omschrijving of categorie
      <input name="zoek" autocomplete="off" autocapitalize="off" placeholder="Bijvoorbeeld shell">
    </label>
    <div id="zoek-uitkomst"></div>
    <div class="rij-knoppen"><button type="button" class="knop" data-venster="sluit">Sluiten</button></div>
  </form>`;
  const formulier = dialoog.querySelector('form');
  const uitkomst = dialoog.querySelector('#zoek-uitkomst');

  const zoek = () => {
    const vraag = formulier.elements.zoek.value.trim().toLowerCase();
    if (vraag.length < 2) {
      uitkomst.innerHTML = `<p class="hulp">Typ minstens twee letters.</p>`;
      return;
    }
    const gevonden = data.uitgaven
      .filter(u => (u.omschrijving || '').toLowerCase().includes(vraag) || categorieNaam(categorieVan(u)).toLowerCase().includes(vraag))
      .sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
    if (!gevonden.length) {
      uitkomst.innerHTML = `<p class="leeg">Niets gevonden.</p>`;
      return;
    }
    const totaal = gevonden.reduce((som, u) => som + netto(u), 0);
    uitkomst.innerHTML = `
      <div class="mapje-rij" style="margin-bottom:8px"><span>${gevonden.length === 1 ? '1 uitgave' : gevonden.length + ' uitgaven'}</span><strong>${euro(totaal)}</strong></div>
      <ul class="lijst">` + gevonden.slice(0, 50).map(u => `
        <li><button type="button" class="regel" data-zoek-id="${u.id}">
          <span class="links">
            <span class="naam">${veilig(u.omschrijving || 'Uitgave')}</span>
            <span class="zacht">${veilig(naarDatum(u.datum).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }))}, ${veilig(categorieNaam(categorieVan(u)))}</span>
          </span>
          <span class="rechts">${euro(netto(u))}</span>
        </button></li>`).join('') + `</ul>` + (gevonden.length > 50 ? `<p class="hulp">De eerste 50 staan hier. Zoek preciezer om minder te zien.</p>` : '');
  };

  formulier.addEventListener('submit', gebeurtenis => gebeurtenis.preventDefault());
  formulier.addEventListener('input', zoek);
  dialoog.querySelector('[data-venster="sluit"]').addEventListener('click', () => dialoog.close());
  // Tik op een gevonden uitgave om hem aan te passen.
  uitkomst.addEventListener('click', gebeurtenis => {
    const knop = gebeurtenis.target.closest('[data-zoek-id]');
    if (!knop) return;
    dialoog.close();
    vensterUitgave(knop.dataset.zoekId);
  });
  zoek();
  dialoog.showModal();
  formulier.elements.zoek.focus();
}


/* ---------- Tegoed en schuld ----------
   Wie jou nog geld moet, en wie jij nog moet betalen. */

function tegoedDeel() {
  const open = data.tegoed.filter(t => !t.klaar);
  const klaar = data.tegoed.filter(t => t.klaar);
  const som = richting => open.filter(t => t.richting === richting).reduce((s2, t) => s2 + t.bedrag, 0);
  const regel = t => `
    <li><button class="regel" data-actie="tegoed-wijzig" data-id="${t.id}">
      <span class="links">
        <span class="naam">${veilig(t.naam)}</span>
        <span class="zacht">${t.richting === 'krijg' ? 'krijg je nog' : 'moet je nog betalen'}${t.notitie ? ', ' + veilig(t.notitie) : ''}</span>
      </span>
      <span class="rechts">${euro(t.bedrag)}</span>
    </button></li>`;

  let html = `<h2 class="tussenkop">Tegoed en schuld</h2>`;
  if (open.length) {
    html += `
      <div class="duo">
        <section class="kaart"><h2>Je krijgt nog</h2><div class="middel">${euro(som('krijg'))}</div></section>
        <section class="kaart"><h2>Je moet nog</h2><div class="middel">${euro(som('moet'))}</div></section>
      </div>
      <section class="kaart"><ul class="lijst">${open.map(regel).join('')}</ul></section>`;
  }
  if (klaar.length) {
    html += `<details><summary>Afgehandeld (${klaar.length})</summary><section class="kaart"><ul class="lijst">${klaar.map(regel).join('')}</ul></section></details>`;
  }
  return html + `<button class="knop" data-actie="tegoed-nieuw">Tegoed of schuld toevoegen</button>`;
}

function vensterTegoed(id) {
  const bestaand = id ? data.tegoed.find(t => t.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Aanpassen' : 'Tegoed of schuld toevoegen'}</h2>
    <label>Wie
      <input name="naam" autocomplete="off" maxlength="40" placeholder="Bijvoorbeeld Daan" value="${bestaand ? veilig(bestaand.naam) : ''}">
    </label>
    <div class="velden-duo">
      <label>Bedrag in euro
        <input name="bedrag" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${bestaand ? bedragVoorVeld(bestaand.bedrag) : ''}">
      </label>
      <label>Wat
        <select name="richting">
          <option value="krijg">Krijg ik nog</option>
          <option value="moet" ${bestaand && bestaand.richting === 'moet' ? 'selected' : ''}>Moet ik betalen</option>
        </select>
      </label>
    </div>
    <label>Waarvoor
      <input name="notitie" autocomplete="off" maxlength="60" placeholder="Hoeft niet" value="${bestaand ? veilig(bestaand.notitie || '') : ''}">
    </label>
    ${bestaand ? `
    <label>Stand
      <select name="klaar">
        <option value="nee">Staat nog open</option>
        <option value="ja" ${bestaand.klaar ? 'selected' : ''}>Afgehandeld</option>
      </select>
    </label>` : ''}`;

  const formulier = openVenster(html, velden => {
    const naam = velden.naam.trim();
    const bedrag = leesBedrag(velden.bedrag);
    if (!naam) return 'Vul in om wie het gaat.';
    if (bedrag === null || bedrag <= 0) return 'Vul een bedrag in, bijvoorbeeld 12,50.';
    const post = bestaand || { id: nieuwId() };
    post.naam = naam;
    post.bedrag = bedrag;
    post.richting = velden.richting === 'moet' ? 'moet' : 'krijg';
    post.notitie = velden.notitie.trim();
    post.klaar = velden.klaar === 'ja';
    if (!bestaand) data.tegoed.push(post);
  }, bestaand ? () => {
    data.tegoed = data.tegoed.filter(t => t.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.naam.focus();
}


/* ---------- Loonstrookcheck ----------
   Per maand en per baan vul je in wat er is uitbetaald. De app zet dat naast
   wat hij zelf heeft berekend uit je diensten. */

function loonstrookDeel(maand, diensten) {
  let html = `<h2 style="margin-top:20px">Loonstrook</h2><ul class="lijst">`;
  for (const baan of data.banen) {
    const vanBaan = diensten.filter(d => d.baanId === baan.id);
    if (!vanBaan.length) continue;
    const berekend = telOp(vanBaan).bedrag;
    const betaald = data.uitbetaald[maand + '|' + baan.id];
    let stand = '<span class="zacht">Nog niet ingevuld</span>';
    if (typeof betaald === 'number') {
      const verschil = betaald - berekend;
      if (verschil === 0) stand = '<span class="goed">Klopt</span>';
      else if (verschil < 0) stand = `<span class="fout">${euro(-verschil)} minder dan berekend</span>`;
      else stand = `<span class="zacht">${euro(verschil)} meer dan berekend</span>`;
    }
    html += `
      <li><button class="regel" data-actie="loon-wijzig" data-id="${maand}|${baan.id}">
        <span class="links">
          <span class="naam">${veilig(baan.naam)}</span>
          <span class="zacht">${stand}</span>
        </span>
        <span class="rechts">${typeof betaald === 'number' ? euro(betaald) : 'Invullen'}</span>
      </button></li>`;
  }
  return html + `</ul><button class="knop" data-actie="uren-pdf" style="margin-top:12px">Urenlijst delen of mailen</button>`;
}

function vensterLoon(sleutel) {
  const delen = String(sleutel).split('|');
  const baan = baanVan(delen[1]);
  if (!baan) return;
  const berekend = telOp(data.diensten.filter(d => d.baanId === baan.id && d.datum.slice(0, 7) === delen[0])).bedrag;
  const betaald = data.uitbetaald[sleutel];
  const html = `
    <h2>Loonstrook ${veilig(baan.naam)}</h2>
    <p class="hulp">Volgens je diensten in ${veilig(naarDatum(delen[0] + '-01').toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' }))} is dat ${euro(berekend)}.</p>
    <label>Uitbetaald in euro
      <input name="betaald" inputmode="decimal" autocomplete="off" placeholder="Leeg laten als je het nog niet weet" value="${typeof betaald === 'number' ? bedragVoorVeld(betaald) : ''}">
    </label>`;
  openVenster(html, velden => {
    const invoer = velden.betaald.trim();
    if (!invoer) {
      delete data.uitbetaald[sleutel];
      return;
    }
    const bedrag = leesBedrag(invoer);
    if (bedrag === null) return 'Vul het bedrag in als getal, bijvoorbeeld 312,40.';
    data.uitbetaald[sleutel] = bedrag;
  });
}


/* ---------- Urenlijst als bestand ----------
   Maakt een pdf van je uren, om te mailen of te laten tekenen. De app opent
   daarna het deelmenu van je telefoon; kies daar Mail of Gmail. */

// Maakt een eenvoudige pdf. Elke pagina is een lijst met teksten en lijnen.
function maakPdf(paginas) {
  // Alleen gewone westerse tekens; het euroteken krijgt zijn eigen code.
  const schoon = tekst => String(tekst).replace(/€/g, '\x80').replace(/[^\x20-\x7e\x80\xa0-\xff]/g, '?')
    .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const objecten = [];
  const voegToe = inhoud => { objecten.push(inhoud); return objecten.length; };

  voegToe('<< /Type /Catalog /Pages 2 0 R >>');
  voegToe(''); // de lijst met pagina's, hieronder ingevuld
  voegToe('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  voegToe('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const paginaNummers = [];
  for (const pagina of paginas) {
    let stroom = '';
    for (const deel of pagina) {
      if (deel.lijn) {
        stroom += '0.5 w ' + deel.lijn.join(' ').replace(/^(\S+ \S+) (\S+ \S+)$/, '$1 m $2 l S') + '\n';
      } else {
        stroom += 'BT /' + (deel.vet ? 'F2' : 'F1') + ' ' + (deel.grootte || 10) + ' Tf ' + deel.x + ' ' + deel.y + ' Td (' + schoon(deel.tekst) + ') Tj ET\n';
      }
    }
    const inhoud = voegToe('<< /Length ' + stroom.length + ' >>\nstream\n' + stroom + 'endstream');
    paginaNummers.push(voegToe('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ' + inhoud + ' 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>'));
  }
  objecten[1] = '<< /Type /Pages /Kids [' + paginaNummers.map(n => n + ' 0 R').join(' ') + '] /Count ' + paginaNummers.length + ' >>';

  let pdf = '%PDF-1.4\n';
  const plekken = [];
  objecten.forEach((inhoud, i) => {
    plekken.push(pdf.length);
    pdf += (i + 1) + ' 0 obj\n' + inhoud + '\nendobj\n';
  });
  const begin = pdf.length;
  pdf += 'xref\n0 ' + (objecten.length + 1) + '\n0000000000 65535 f \n'
    + plekken.map(plek => String(plek).padStart(10, '0') + ' 00000 n \n').join('')
    + 'trailer\n<< /Size ' + (objecten.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + begin + '\n%%EOF\n';

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}

// Zet een tabel met uren op een of meer pagina's.
// kolommen: [{ naam, x }], rijen: lijst van lijsten met tekst, voet: regels onder de tabel.
function maakUrenlijst(titel, ondertitel, kolommen, rijen, voet, handtekeningen) {
  const paginas = [];
  let pagina = null;
  let y = 0;
  const nieuwePagina = () => {
    pagina = [];
    paginas.push(pagina);
    pagina.push({ tekst: titel, x: 50, y: 790, grootte: 18, vet: true });
    pagina.push({ tekst: ondertitel, x: 50, y: 772, grootte: 10 });
    kolommen.forEach(k => pagina.push({ tekst: k.naam, x: k.x, y: 742, grootte: 10, vet: true }));
    pagina.push({ lijn: [50, 736, 545, 736] });
    y = 720;
  };
  nieuwePagina();
  for (const rij of rijen) {
    if (y < 70) nieuwePagina();
    rij.forEach((tekst, i) => pagina.push({ tekst: tekst, x: kolommen[i].x, y: y, grootte: 10 }));
    y -= 17;
  }
  if (y < 70 + voet.length * 17 + (handtekeningen ? 90 : 0)) nieuwePagina();
  pagina.push({ lijn: [50, y + 8, 545, y + 8] });
  y -= 8;
  for (const regel of voet) {
    pagina.push({ tekst: regel, x: 50, y: y, grootte: 11, vet: true });
    y -= 17;
  }
  if (handtekeningen) {
    y -= 50;
    handtekeningen.forEach((naam, i) => {
      const x = 50 + i * 270;
      pagina.push({ lijn: [x, y, x + 220, y] });
      pagina.push({ tekst: naam, x: x, y: y - 14, grootte: 9 });
    });
  }
  paginas.forEach((p2, i) => p2.push({ tekst: 'Pagina ' + (i + 1) + ' van ' + paginas.length, x: 50, y: 40, grootte: 8 }));
  return maakPdf(paginas);
}

// Opent het deelmenu met het bestand (Mail, Gmail, Bestanden), of downloadt het op een computer.
async function deelBestand(bytes, naam, soort) {
  const bestand = new File([bytes], naam, { type: soort });
  if (navigator.canShare && navigator.canShare({ files: [bestand] })) {
    try {
      await navigator.share({ files: [bestand], title: naam });
      return;
    } catch (fout) {
      if (fout.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(bestand);
  link.download = naam;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function datumVoorLijst(datum) {
  return naarDatum(datum).toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function oplopend(a, b) {
  if (a.datum !== b.datum) return a.datum < b.datum ? -1 : 1;
  return a.start < b.start ? -1 : 1;
}

function stageUrenlijst() {
  const dagen = data.stage.slice().sort(oplopend);
  const totaal = dagen.reduce((som, dag) => som + duurVan(dag), 0);
  const kolommen = [{ naam: 'Datum', x: 50 }, { naam: 'Begin', x: 165 }, { naam: 'Einde', x: 210 }, { naam: 'Pauze', x: 255 }, { naam: 'Uren', x: 305 }, { naam: 'Wat gedaan', x: 350 }];
  const rijen = dagen.map(dag => [datumVoorLijst(dag.datum), dag.start, dag.eind, dag.pauze + ' min', urenTekst(duurVan(dag)).replace(' uur', ''), (dag.notitie || '').slice(0, 38)]);
  const voet = ['Totaal: ' + urenTekst(totaal) + ' in ' + new Set(dagen.map(d => d.datum)).size + ' dagen'];
  if (data.stageDoel > 0) voet.push('Doel: ' + data.stageDoel + ' uur');
  return maakUrenlijst('Urenlijst stage', 'Gemaakt op ' + datumVoorLijst(vandaag()) + ' met LuCash', kolommen, rijen, voet, ['Handtekening stagiair', 'Handtekening begeleider']);
}

function werkUrenlijst(maand) {
  const diensten = data.diensten.filter(d => d.datum.slice(0, 7) === maand).sort(oplopend);
  const totaal = telOp(diensten);
  const maandNaam = naarDatum(maand + '-01').toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
  const kolommen = [{ naam: 'Datum', x: 50 }, { naam: 'Baan', x: 165 }, { naam: 'Begin', x: 300 }, { naam: 'Einde', x: 345 }, { naam: 'Pauze', x: 390 }, { naam: 'Uren', x: 440 }, { naam: 'Bedrag', x: 485 }];
  const rijen = diensten.map(d => {
    const baan = baanVan(d.baanId);
    return [datumVoorLijst(d.datum), (baan ? baan.naam : 'Onbekend').slice(0, 24), d.start, d.eind, (d.pauze || 0) + ' min', urenTekst(duurVan(d)).replace(' uur', ''), euro(verdiendMet(d))];
  });
  return maakUrenlijst('Urenlijst ' + maandNaam, 'Gemaakt op ' + datumVoorLijst(vandaag()) + ' met LuCash', kolommen, rijen,
    ['Totaal: ' + urenTekst(totaal.minuten) + ', ' + euro(totaal.bedrag)], null);
}


/* ---------- Overige inkomsten ----------
   Geld dat je niet met uren verdient, zoals een stagevergoeding, zakgeld of
   iets wat je verkoopt. Het telt mee bij Verdiend op het scherm Inzicht. */

function inkomstenDeel(maand) {
  const lijst = data.inkomsten.filter(i => i.datum.slice(0, 7) === maand)
    .sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
  let html = `<section class="kaart"><h2>Overige inkomsten</h2>`;
  if (lijst.length) {
    html += `<ul class="lijst">` + lijst.map(i => `
      <li><button class="regel" data-actie="inkomst-wijzig" data-id="${i.id}">
        <span class="links"><span class="naam">${veilig(i.omschrijving || 'Inkomst')}</span><span class="zacht">${datumKort(i.datum)}</span></span>
        <span class="rechts">${euro(i.bedrag)}</span>
      </button></li>`).join('') + `</ul>`;
  } else {
    html += `<p class="zacht">Voor geld dat je niet met uren verdient, zoals een stagevergoeding, zakgeld of iets wat je verkoopt.</p>`;
  }
  return html + `<button class="knop-klein" data-actie="inkomst-nieuw">Inkomst toevoegen</button></section>`;
}

function vensterInkomst(id) {
  const bestaand = id ? data.inkomsten.find(i => i.id === id) : null;
  // Een nieuwe inkomst komt in de maand die je bekijkt; is dat deze maand, dan op vandaag.
  const maand = beeld.inzichtMaand || vandaag().slice(0, 7);
  const datum = bestaand ? bestaand.datum : (maand === vandaag().slice(0, 7) ? vandaag() : maand + '-01');
  const html = `
    <h2>${bestaand ? 'Inkomst aanpassen' : 'Inkomst toevoegen'}</h2>
    <label>Bedrag in euro
      <input name="bedrag" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${bestaand ? bedragVoorVeld(bestaand.bedrag) : ''}">
    </label>
    <label>Waarvan
      <input name="omschrijving" autocomplete="off" maxlength="60" placeholder="Bijvoorbeeld stagevergoeding" value="${bestaand ? veilig(bestaand.omschrijving) : ''}">
    </label>
    <label>Datum
      <input name="datum" type="date" value="${datum}">
    </label>`;
  const formulier = openVenster(html, velden => {
    const bedrag = leesBedrag(velden.bedrag);
    if (bedrag === null || bedrag <= 0) return 'Vul een bedrag in, bijvoorbeeld 50.';
    if (!isDatum(velden.datum)) return 'Kies een datum.';
    const inkomst = bestaand || { id: nieuwId() };
    inkomst.bedrag = bedrag;
    inkomst.omschrijving = velden.omschrijving.trim();
    inkomst.datum = velden.datum;
    if (!bestaand) data.inkomsten.push(inkomst);
    beeld.inzichtMaand = inkomst.datum.slice(0, 7);
  }, bestaand ? () => {
    data.inkomsten = data.inkomsten.filter(i => i.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.bedrag.focus();
}


/* ---------- Contant geld ----------
   Het potje in je portemonnee. Er komt geld bij als je pint of iets contant
   krijgt, en er gaat geld af bij elke uitgave die je contant betaalt. */

function contantSaldo() {
  const erbij = data.contantBij.reduce((som, post) => som + post.bedrag, 0);
  const eraf = data.uitgaven.filter(u => u.contant).reduce((som, u) => som + netto(u), 0);
  return erbij - eraf;
}

function contantKaart() {
  const saldo = contantSaldo();
  const gebruikt = data.contantBij.length || data.uitgaven.some(u => u.contant);
  return `
    <section class="kaart" style="margin-top:12px">
      <h2>Contant</h2>
      <div class="mapje-rij"><span>In je portemonnee</span><strong class="${saldo < 0 ? 'fout' : ''}">${euro(saldo)}</strong></div>
      <p class="zacht" style="margin:6px 0 4px">${gebruikt
        ? 'Kies bij een uitgave "Contant" en hij gaat hier vanaf.'
        : 'Zet erin wat je in je portemonnee hebt. Kies daarna bij een uitgave "Contant" en hij gaat hier vanaf.'}</p>
      <button class="knop-klein" data-actie="contant-bij">Geld erbij</button>
      <button class="knop-klein" data-actie="contant-zet" style="margin-left:18px">Saldo aanpassen</button>
    </section>`;
}

function vensterContantBij() {
  const html = `
    <h2>Contant geld erbij</h2>
    <label>Bedrag in euro
      <input name="bedrag" inputmode="decimal" autocomplete="off" placeholder="0,00">
    </label>
    <label>Waarvan
      <input name="omschrijving" autocomplete="off" maxlength="60" placeholder="Bijvoorbeeld gepind">
    </label>`;
  const formulier = openVenster(html, velden => {
    const bedrag = leesBedrag(velden.bedrag);
    if (bedrag === null || bedrag <= 0) return 'Vul een bedrag in, bijvoorbeeld 20.';
    data.contantBij.push({ id: nieuwId(), datum: vandaag(), bedrag: bedrag, omschrijving: velden.omschrijving.trim() });
  });
  formulier.elements.bedrag.focus();
}

// Tel je je portemonnee na en klopt het niet, dan zet je hier het echte bedrag.
function vensterContantZet() {
  const html = `
    <h2>Saldo aanpassen</h2>
    <label>Wat zit er nu in je portemonnee
      <input name="bedrag" inputmode="decimal" autocomplete="off" value="${bedragVoorVeld(Math.max(0, contantSaldo()))}">
    </label>
    <p class="hulp">De app boekt het verschil als correctie.</p>`;
  openVenster(html, velden => {
    const invoer = velden.bedrag.trim();
    const bedrag = invoer ? leesBedrag(invoer) : 0;
    if (bedrag === null) return 'Vul een bedrag in, bijvoorbeeld 12,50.';
    const verschil = bedrag - contantSaldo();
    if (verschil) data.contantBij.push({ id: nieuwId(), datum: vandaag(), bedrag: verschil, omschrijving: 'Saldo aangepast' });
  });
}


/* ---------- Stage-logboek ----------
   Je leerdoelen en een kort verslag per week. */

function logboekDeel() {
  let html = `<h2 class="tussenkop">Leerdoelen</h2><section class="kaart">`;
  if (data.leerdoelen.length) {
    html += `<ul class="lijst">` + data.leerdoelen.map(doel => `
      <li><button class="regel" data-actie="leerdoel-wijzig" data-id="${doel.id}">
        <span class="links"><span class="naam">${veilig(doel.tekst)}</span><span class="zacht">${doel.klaar ? 'Gehaald' : 'Mee bezig'}</span></span>
      </button></li>`).join('') + `</ul>`;
  } else {
    html += `<p class="zacht">Zet hier wat je tijdens je stage wilt leren en vink het af als het gelukt is.</p>`;
  }
  html += `<button class="knop-klein" data-actie="leerdoel-nieuw">Leerdoel toevoegen</button></section>`;

  html += `<h2 class="tussenkop">Weekverslagen</h2>`;
  const verslagen = data.verslagen.slice().sort((a, b) => (a.week < b.week ? 1 : -1));
  if (verslagen.length) {
    html += `<section class="kaart"><ul class="lijst">` + verslagen.map(verslag => `
      <li><button class="regel" data-actie="verslag-wijzig" data-id="${verslag.id}">
        <span class="links">
          <span class="naam">Week ${weekNummer(verslag.week)}, ${datumKort(verslag.week)} tot ${datumKort(plusDagen(verslag.week, 6))}</span>
          <span class="zacht naam">${veilig(verslag.tekst.split('\n')[0])}</span>
        </span>
      </button></li>`).join('') + `</ul></section>`;
  }
  const dezeMaandag = maandagVan(vandaag());
  const bestaat = data.verslagen.some(verslag => verslag.week === dezeMaandag);
  return html + `<button class="knop" data-actie="verslag-nu">${bestaat ? 'Verslag van deze week aanpassen' : 'Verslag van deze week schrijven'}</button>`;
}

function vensterLeerdoel(id) {
  const bestaand = id ? data.leerdoelen.find(doel => doel.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Leerdoel aanpassen' : 'Leerdoel toevoegen'}</h2>
    <label>Wat wil je leren
      <input name="tekst" autocomplete="off" maxlength="120" value="${bestaand ? veilig(bestaand.tekst) : ''}">
    </label>
    ${bestaand ? `
    <label>Stand
      <select name="klaar">
        <option value="nee">Mee bezig</option>
        <option value="ja" ${bestaand.klaar ? 'selected' : ''}>Gehaald</option>
      </select>
    </label>` : ''}`;
  const formulier = openVenster(html, velden => {
    const tekst = velden.tekst.trim();
    if (!tekst) return 'Typ eerst wat je wilt leren.';
    const doel = bestaand || { id: nieuwId() };
    doel.tekst = tekst;
    doel.klaar = velden.klaar === 'ja';
    if (!bestaand) data.leerdoelen.push(doel);
  }, bestaand ? () => {
    data.leerdoelen = data.leerdoelen.filter(doel => doel.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.tekst.focus();
}

// Zonder id opent het verslag van deze week (en maakt het aan als het er nog niet is).
function vensterVerslag(id) {
  const week = maandagVan(vandaag());
  const bestaand = id ? data.verslagen.find(v => v.id === id) : data.verslagen.find(v => v.week === week);
  const vanWeek = bestaand ? bestaand.week : week;
  const html = `
    <h2>Verslag week ${weekNummer(vanWeek)}</h2>
    <label>Wat heb je deze week gedaan en geleerd
      <textarea name="tekst" rows="8" maxlength="4000">${bestaand ? veilig(bestaand.tekst) : ''}</textarea>
    </label>`;
  const formulier = openVenster(html, velden => {
    const tekst = velden.tekst.trim();
    if (!tekst) return 'Typ eerst iets.';
    const verslag = bestaand || { id: nieuwId(), week: vanWeek };
    verslag.tekst = tekst;
    if (!bestaand) data.verslagen.push(verslag);
  }, bestaand ? () => {
    data.verslagen = data.verslagen.filter(v => v.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.tekst.focus();
}


/* ---------- Slot op de app ----------
   Een pincode (en als je wilt Face ID) bij het openen. Het slot is een
   gordijn voor meekijkers: het houdt iemand tegen die je telefoon even
   vasthoudt. De pincode zelf wordt niet bewaard, alleen een afdruk ervan. */

const SLOT_VLAG = 'lucash-slot';
const slotScherm = document.getElementById('slot');
let uitBeeldSinds = 0;

function slotInstelling() {
  try {
    return JSON.parse(localStorage.getItem(SLOT_VLAG) || 'null');
  } catch (fout) {
    return null;
  }
}

async function afdrukVan(pincode, zout) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(zout + ':' + pincode));
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function toonSlot() {
  const instelling = slotInstelling();
  if (!instelling || !slotScherm) return;
  if (dialoog.open) dialoog.close();
  slotScherm.hidden = false;
  slotScherm.querySelector('#slot-fout').textContent = '';
  slotScherm.querySelector('#slot-faceid').hidden = !instelling.faceId;
  const veld = slotScherm.querySelector('#slot-pin');
  veld.value = '';
  veld.focus();
}

function ontgrendel() {
  slotScherm.hidden = true;
  slotScherm.querySelector('#slot-pin').value = '';
}

async function probeerPincode() {
  const instelling = slotInstelling();
  const veld = slotScherm.querySelector('#slot-pin');
  if (!instelling) { ontgrendel(); return; }
  if ((await afdrukVan(veld.value, instelling.zout)) === instelling.afdruk) {
    ontgrendel();
  } else {
    veld.value = '';
    slotScherm.querySelector('#slot-fout').textContent = 'Die pincode klopt niet.';
  }
}

async function probeerFaceId() {
  const instelling = slotInstelling();
  if (!instelling || !instelling.faceId) return;
  try {
    await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: base64NaarBytes(instelling.faceId) }],
      userVerification: 'required',
      timeout: 60000
    } });
    ontgrendel();
  } catch (fout) {
    slotScherm.querySelector('#slot-fout').textContent = 'Face ID is niet gelukt. Gebruik je pincode.';
  }
}

// Pincode vergeten: met je herstelcode haal je het slot eraf.
function pincodeVergeten() {
  const code = koppelcode() + onthouden(GEHEIM_VLAG);
  if (code.length !== 64) {
    slotScherm.querySelector('#slot-fout').textContent = 'Zonder herstelcode kan het slot er niet af.';
    return;
  }
  const invoer = (prompt('Plak hier je herstelcode om het slot te verwijderen.') || '').replace(/\s+/g, '').toLowerCase();
  if (!invoer) return;
  if (invoer === code) {
    localStorage.removeItem(SLOT_VLAG);
    ontgrendel();
    teken();
    toonMelding('Het slot is verwijderd. Stel bij Meer een nieuwe pincode in.');
  } else {
    slotScherm.querySelector('#slot-fout').textContent = 'Die herstelcode klopt niet.';
  }
}

function slotKaart() {
  const instelling = slotInstelling();
  if (!instelling) {
    return `
      <section class="kaart">
        <h2>Slot</h2>
        <p class="zacht">Vraag om een pincode bij het openen van LuCash, zodat niemand zomaar je uitgaven en uren ziet.</p>
        <button class="knop" data-actie="slot-zet">Pincode instellen</button>
      </section>`;
  }
  const kanFaceId = 'PublicKeyCredential' in window;
  return `
    <section class="kaart">
      <h2>Slot</h2>
      <p class="zacht">LuCash vraagt om je pincode bij het openen en als je langer dan een halve minuut weg bent geweest. Vergeet je hem, dan haal je het slot eraf met je herstelcode.</p>
      <button class="knop" data-actie="slot-zet">Pincode wijzigen</button>
      ${kanFaceId ? `<button class="knop" data-actie="slot-faceid">${instelling.faceId ? 'Face ID uitzetten' : 'Face ID aanzetten'}</button>` : ''}
      <button class="knop gevaar" data-actie="slot-weg">Slot verwijderen</button>
    </section>`;
}

function vensterPincode() {
  const html = `
    <h2>Pincode instellen</h2>
    <div class="velden-duo">
      <label>Pincode
        <input name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="4 tot 6 cijfers">
      </label>
      <label>Nog een keer
        <input name="pin2" type="password" inputmode="numeric" autocomplete="off" maxlength="6">
      </label>
    </div>
    <p class="hulp">Bewaar eerst je herstelcode (bij Back-up). Daarmee kom je er weer in als je de pincode vergeet.</p>`;
  const formulier = openVenster(html, velden => {
    if (!/^\d{4,6}$/.test(velden.pin)) return 'Kies een pincode van 4 tot 6 cijfers.';
    if (velden.pin !== velden.pin2) return 'De twee pincodes zijn niet hetzelfde.';
    const pincode = velden.pin;
    return async () => {
      const oud = slotInstelling() || {};
      const zout = willekeurig(8);
      localStorage.setItem(SLOT_VLAG, JSON.stringify({ zout: zout, afdruk: await afdrukVan(pincode, zout), faceId: oud.faceId || '' }));
      teken();
      toonMelding('De pincode is ingesteld.');
    };
  });
  formulier.elements.pin.focus();
}

async function wisselFaceId() {
  const instelling = slotInstelling();
  if (!instelling) return;
  if (instelling.faceId) {
    instelling.faceId = '';
    localStorage.setItem(SLOT_VLAG, JSON.stringify(instelling));
    teken();
    toonMelding('Face ID staat uit.');
    return;
  }
  try {
    const sleutel = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'LuCash' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'LuCash', displayName: 'LuCash' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000
    } });
    instelling.faceId = bytesNaarBase64(new Uint8Array(sleutel.rawId));
    localStorage.setItem(SLOT_VLAG, JSON.stringify(instelling));
    teken();
    toonMelding('Face ID staat aan.');
  } catch (fout) {
    toonMelding('Face ID aanzetten is niet gelukt. Je pincode werkt gewoon.', 'let-op');
  }
}

function verwijderSlot() {
  if (!confirm('Het slot verwijderen? LuCash opent daarna zonder pincode.')) return;
  localStorage.removeItem(SLOT_VLAG);
  teken();
  toonMelding('Het slot is verwijderd.');
}

if (slotScherm) {
  slotScherm.querySelector('form').addEventListener('submit', gebeurtenis => {
    gebeurtenis.preventDefault();
    probeerPincode();
  });
  slotScherm.querySelector('#slot-faceid').addEventListener('click', () => probeerFaceId());
  slotScherm.querySelector('#slot-vergeten').addEventListener('click', () => pincodeVergeten());
  // Ben je langer dan een halve minuut weg geweest, dan gaat het slot er weer op.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      uitBeeldSinds = Date.now();
    } else if (uitBeeldSinds && Date.now() - uitBeeldSinds > 30000) {
      toonSlot();
    }
  });
}


/* =========================================================================
   De onderdelen onder Vandaag en Meer
   ========================================================================= */

/* ---------- Schermen en hulpjes ---------- */

// Van elk scherm buiten de vier hoofdtabbladen: de functie die het tekent.
function extraSchermen() {
  return {
    vandaag: tekenVandaag, instellingen: tekenInstellingen, taken: tekenTaken, verloop: tekenVerloop,
    wensen: tekenWensen, school: tekenSchool, brandweer: tekenBrandweer, klanten: tekenKlanten, project: tekenProjecten
  };
}

function toonScherm(naam) {
  beeld.tab = naam;
  beeld.periodeId = null;
  beeld.week = null;
  teken();
  window.scrollTo(0, 0);
}

function terugKnop() {
  return `<button class="knop-klein" data-actie="scherm" data-id="meer">&lsaquo; Meer</button>`;
}

// Hoeveel dagen het nog duurt tot een datum (0 = vandaag, negatief = voorbij).
function dagenTot(datum) {
  return dagenTotEnMet(vandaag(), datum) - 1;
}

function overTekst(datum) {
  const dagen = dagenTot(datum);
  if (dagen === 0) return 'vandaag';
  if (dagen === 1) return 'morgen';
  if (dagen === -1) return 'gisteren';
  return dagen > 1 ? 'over ' + dagen + ' dagen' : (-dagen) + ' dagen geleden';
}

// Het tijdstip van een datum met een tijd erbij, in milliseconden.
function momentVan(datum, tijd) {
  const d = naarDatum(datum);
  const delen = (tijd || '09:00').split(':').map(Number);
  d.setHours(delen[0], delen[1] || 0, 0, 0);
  return d.getTime();
}

function datumMooi(datum) {
  return naarDatum(datum).toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'long' });
}


/* ---------- Vandaag: het startscherm ---------- */

function tekenVandaag() {
  const nu = vandaag();
  let html = `
    <div class="acties">
      <button data-actie="snel"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/></svg>Uitgave</button>
      <button data-actie="taak-nieuw"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg>Taak</button>
      <button data-actie="notitie-nieuw"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6"/></svg>Notitie</button>
      <button data-actie="scherm" data-id="uren"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Uren</button>
    </div>`;

  // Wat mag je vandaag nog uitgeven
  const periode = lopendePeriodes()[0];
  if (periode) {
    const stand = standVan(periode);
    const over = stand.dagmax - stand.uitVandaag;
    const deel = stand.dagmax > 0 ? stand.uitVandaag / stand.dagmax : 1;
    const kleur = over < 0 ? 'fout' : (deel >= WAARSCHUW_VANAF ? 'let-op' : '');
    html += `
      <button class="kaart held mapje" data-actie="periode-open-vanaf-start" data-id="${periode.id}">
        <span class="kop-klein">Vandaag te besteden</span>
        <span class="groot ${kleur}">${euro(Math.abs(over))}</span>
        <span class="zacht">${over < 0 ? 'te veel uitgegeven' : 'nog over'} van ${euro(stand.dagmax)}, ${veilig(naamVan(periode))}</span>
        <span class="balk ${kleur}"><span style="width:${Math.min(100, Math.round(deel * 100))}%"></span></span>
      </button>`;

    // Vier kerncijfers: je spaarpot, deze week, de hele periode en wat je verdiende.
    const weekOver = stand.weekBudget - stand.weekUit;
    let potUitleg = 'over van eerdere dagen';
    if (stand.teVeelVandaag > 0) potUitleg = euro(stand.teVeelVandaag) + ' eraf door vandaag';
    else if (over > 0) potUitleg = 'vandaag komt er ' + euro(over) + ' bij';
    html += `
      <div class="cijfers">
        <button class="cijfer" data-actie="periode-open-vanaf-start" data-id="${periode.id}">
          <span class="kop-klein">Spaarpot</span>
          <span class="middel ${stand.potNu < 0 ? 'fout' : 'goed'}">${euro(stand.potNu)}</span>
          <span class="zacht">${potUitleg}</span>
        </button>
        <button class="cijfer" data-actie="periode-open-vanaf-start" data-id="${periode.id}">
          <span class="kop-klein">Deze week</span>
          <span class="middel ${weekOver < 0 ? 'fout' : ''}">${euro(Math.abs(weekOver))}</span>
          <span class="zacht">${weekOver < 0 ? 'te veel uitgegeven' : 'nog over'}</span>
        </button>
        <button class="cijfer" data-actie="periode-open-vanaf-start" data-id="${periode.id}">
          <span class="kop-klein">Hele periode</span>
          <span class="middel ${stand.over < 0 ? 'fout' : ''}">${euro(Math.abs(stand.over))}</span>
          <span class="zacht">${stand.over < 0 ? 'te veel uitgegeven' : 'over, nog ' + dagenTotEnMet(nu, periode.eind) + (dagenTotEnMet(nu, periode.eind) === 1 ? ' dag' : ' dagen')}</span>
        </button>
        <button class="cijfer" data-actie="scherm" data-id="inzicht">
          <span class="kop-klein">Verdiend</span>
          <span class="middel">${euro(verdiendInMaand(nu.slice(0, 7)))}</span>
          <span class="zacht">deze maand</span>
        </button>
      </div>`;
  } else {
    html += `
      <section class="kaart">
        <h2>Nog geen budget voor vandaag</h2>
        <p class="zacht">Maak een periode aan en je ziet hier wat je vandaag nog mag uitgeven en wat je overhoudt.</p>
        <button class="knop hoofd" data-actie="periode-nieuw">Periode toevoegen</button>
      </section>`;
  }

  html += volgendeDienstKaart() + takenKort() + schoolKort() + verloopKort();

  // Daaronder: je uitgaven en uren van vandaag, zoals op het oude scherm Jouw dag.
  return html + tekenDag();
}

// Alles wat je in een maand verdiende: diensten, overige inkomsten en betaalde opdrachten.
function verdiendInMaand(maand) {
  return telOp(data.diensten.filter(d => d.datum.slice(0, 7) === maand)).bedrag
    + data.inkomsten.filter(i => i.datum.slice(0, 7) === maand).reduce((som, i) => som + i.bedrag, 0)
    + opdrachtenBetaald(maand);
}

// Op het startscherm: je eerstvolgende dienst of stagedag, als die niet vandaag is.
// De diensten van vandaag staan verderop, met de knop om in te klokken.
function volgendeDienstKaart() {
  const volgende = komendeDiensten().find(d => !isSchool(d.titel) && d.start > Date.now());
  if (!volgende) return '';
  const begin = new Date(volgende.start);
  if (datumTekst(begin) === vandaag()) return '';
  const baan = baanVoorTitel(volgende.titel);
  const naam = isStage(volgende.titel) ? 'Stage' : (baan ? baan.naam : volgende.titel);
  const tijden = tijdTekst(begin) + (volgende.eind > volgende.start ? ' tot ' + tijdTekst(new Date(volgende.eind)) : '');
  return `
    <button class="kaart mapje smal" data-actie="scherm" data-id="uren">
      <span class="kop-klein">Eerstvolgende dienst</span>
      <span class="mapje-rij"><strong>${veilig(naam)}</strong><span class="bedragen">${veilig(overTekst(datumTekst(begin)))}</span></span>
      <span class="zacht">${veilig(datumMooi(datumTekst(begin)))}, ${tijden}</span>
    </button>`;
}

// Op het startscherm: taken die te laat zijn of vandaag moeten.
function takenKort() {
  const nu = vandaag();
  const lijst = openTaken().filter(t => t.datum && t.datum <= nu).slice(0, 5);
  if (!lijst.length) return '';
  return `<section class="kaart"><h2>Te doen</h2><ul class="lijst">${lijst.map(taakRegel).join('')}</ul>
    <button class="knop-klein" data-actie="scherm" data-id="taken">Alle taken</button></section>`;
}

function schoolKort() {
  const lijst = schoolItems().filter(item => dagenTot(item.datum) >= 0 && dagenTot(item.datum) <= 7).slice(0, 4);
  if (!lijst.length) return '';
  return `<section class="kaart"><h2>School deze week</h2><ul class="lijst">${lijst.map(schoolRegel).join('')}</ul>
    <button class="knop-klein" data-actie="scherm" data-id="school">Alles van school</button></section>`;
}

function verloopKort() {
  const lijst = data.verloop.filter(v => dagenTot(v.datum) <= (v.herinner || 30))
    .sort((a, b) => (a.datum < b.datum ? -1 : 1)).slice(0, 4);
  if (!lijst.length) return '';
  return `<section class="kaart"><h2>Verloopt binnenkort</h2><ul class="lijst">${lijst.map(verloopRegel).join('')}</ul></section>`;
}


/* ---------- Meer: het menu ---------- */

function tegel(scherm, naam, onderschrift) {
  return `<button class="tegel" data-actie="scherm" data-id="${scherm}"><strong>${naam}</strong><span class="zacht">${veilig(onderschrift)}</span></button>`;
}

function tekenMeer() {
  const open = openTaken().length;
  const komend = schoolItems().filter(item => dagenTot(item.datum) >= 0).length;
  const bijna = data.verloop.filter(v => dagenTot(v.datum) <= (v.herinner || 30)).length;
  const wensen = data.wensen.filter(w => !w.gekocht).length;
  const dezeJaar = data.brandweer.filter(b => b.datum.slice(0, 4) === vandaag().slice(0, 4)).length;
  const lopend = data.opdrachten.filter(o => o.status !== 'betaald').length;
  const projectMinuten = data.projecturen.reduce((som, u) => som + u.minuten, 0);
  return `
    <div class="tegels">
      ${tegel('taken', 'Taken', open ? open + ' open' : 'Niets open')}
      ${tegel('school', 'School', komend ? komend + ' op de planning' : 'Toetsen en deadlines')}
      ${tegel('verloop', 'Verloopdata', bijna ? bijna + ' binnenkort' : (data.verloop.length ? 'Alles in orde' : 'Pas, certificaat, abonnement'))}
      ${tegel('wensen', 'Verlanglijst', wensen ? wensen + (wensen === 1 ? ' wens' : ' wensen') : 'Wat je nog wilt kopen')}
      ${tegel('brandweer', 'Brandweer', dezeJaar ? dezeJaar + ' keer dit jaar' : 'Oefeningen en uitrukken')}
      ${tegel('klanten', 'Klanten', lopend ? lopend + ' lopend' : 'Opdrachten en betalingen')}
      ${tegel('project', 'Projecturen', projectMinuten ? urenTekst(projectMinuten) : 'Tijd voor je eigen project')}
      ${tegel('admin', 'Admin', 'Banen en categorieën')}
      ${tegel('instellingen', 'Instellingen', 'Meldingen, agenda, back-up, slot')}
    </div>` + notitiesKaart();
}


/* ---------- Taken ---------- */

function openTaken() {
  return data.taken.filter(t => !t.klaar).sort((a, b) => {
    const da = a.datum || '9999', db = b.datum || '9999';
    if (da !== db) return da < db ? -1 : 1;
    return (a.tijd || '99') < (b.tijd || '99') ? -1 : 1;
  });
}

const HERHAAL_NAMEN = { dag: 'elke dag', week: 'elke week', maand: 'elke maand' };

function taakRegel(taak) {
  let wanneer = '';
  if (taak.datum) {
    wanneer = (dagenTot(taak.datum) < 0 && !taak.klaar ? 'Te laat, ' : '') + overTekst(taak.datum) + (taak.tijd ? ' om ' + taak.tijd : '');
    if (taak.herhaal) wanneer += ', ' + HERHAAL_NAMEN[taak.herhaal];
  }
  const teLaat = taak.datum && dagenTot(taak.datum) < 0 && !taak.klaar;
  return `
    <li><div class="regel taak">
      <button class="vink ${taak.klaar ? 'aan' : ''}" data-actie="taak-vink" data-id="${taak.id}" aria-label="${taak.klaar ? 'Weer openzetten' : 'Afvinken'}"></button>
      <button class="taak-tekst" data-actie="taak-wijzig" data-id="${taak.id}">
        <span class="naam">${veilig(taak.titel)}</span>
        ${wanneer ? `<span class="zacht ${teLaat ? 'fout' : ''}">${veilig(wanneer)}</span>` : ''}
      </button>
    </div></li>`;
}

function tekenTaken() {
  const nu = vandaag();
  const open = openTaken();
  const groepen = [
    ['Te laat', open.filter(t => t.datum && t.datum < nu)],
    ['Vandaag', open.filter(t => t.datum === nu)],
    ['Binnenkort', open.filter(t => t.datum && t.datum > nu)],
    ['Zonder datum', open.filter(t => !t.datum)]
  ];
  let html = terugKnop() + `<button class="knop hoofd" data-actie="taak-nieuw" style="margin-bottom:12px">Taak toevoegen</button>`;
  if (!open.length) html += `<section class="kaart"><p class="leeg">Niets te doen. Zet er een taak in met een datum en tijd en je krijgt op dat moment een melding.</p></section>`;
  for (const groep of groepen) {
    if (!groep[1].length) continue;
    html += `<section class="kaart"><h2>${groep[0]}</h2><ul class="lijst">${groep[1].map(taakRegel).join('')}</ul></section>`;
  }
  const klaar = data.taken.filter(t => t.klaar).sort((a, b) => (b.klaarOp || 0) - (a.klaarOp || 0)).slice(0, 30);
  if (klaar.length) {
    html += `<details><summary>Afgerond (${data.taken.filter(t => t.klaar).length})</summary>
      <section class="kaart"><ul class="lijst">${klaar.map(taakRegel).join('')}</ul>
      <button class="knop-klein" data-actie="taken-opruimen">Afgeronde taken verwijderen</button></section></details>`;
  }
  return html;
}

// Afvinken. Een taak die zich herhaalt schuift door naar de volgende keer.
function vinkTaak(id) {
  const taak = data.taken.find(t => t.id === id);
  if (!taak) return;
  if (!taak.klaar && taak.herhaal && taak.datum) {
    // Schuif door tot de eerstvolgende keer die niet in het verleden ligt.
    const d = naarDatum(taak.datum);
    let rondes = 0;
    do {
      if (taak.herhaal === 'dag') d.setDate(d.getDate() + 1);
      if (taak.herhaal === 'week') d.setDate(d.getDate() + 7);
      if (taak.herhaal === 'maand') d.setMonth(d.getMonth() + 1);
      rondes += 1;
    } while (datumTekst(d) < vandaag() && rondes < 400);
    taak.datum = datumTekst(d);
    bewaar();
    teken();
    toonMelding('Gedaan. De volgende keer is ' + overTekst(taak.datum) + '.');
    return;
  }
  taak.klaar = !taak.klaar;
  taak.klaarOp = taak.klaar ? Date.now() : 0;
  bewaar();
  teken();
}

function vensterTaak(id) {
  const bestaand = id ? data.taken.find(t => t.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Taak aanpassen' : 'Taak toevoegen'}</h2>
    <label>Wat moet je doen
      <input name="titel" autocomplete="off" maxlength="80" value="${bestaand ? veilig(bestaand.titel) : ''}">
    </label>
    <div class="velden-duo">
      <label>Datum
        <input name="datum" type="date" value="${bestaand ? (bestaand.datum || '') : vandaag()}">
      </label>
      <label>Tijd
        <input name="tijd" type="time" value="${bestaand ? (bestaand.tijd || '') : ''}">
      </label>
    </div>
    <label>Herhalen
      <select name="herhaal">
        <option value="">Niet</option>
        ${Object.keys(HERHAAL_NAMEN).map(k => `<option value="${k}" ${bestaand && bestaand.herhaal === k ? 'selected' : ''}>${HERHAAL_NAMEN[k].charAt(0).toUpperCase() + HERHAAL_NAMEN[k].slice(1)}</option>`).join('')}
      </select>
    </label>
    <label>Notitie
      <input name="notitie" autocomplete="off" maxlength="120" placeholder="Hoeft niet" value="${bestaand ? veilig(bestaand.notitie || '') : ''}">
    </label>
    <p class="hulp">Met een datum krijg je een melding: op de ingevulde tijd, of om 9:00 uur als je geen tijd kiest. Laat de datum leeg voor een taak zonder moment.</p>`;
  const formulier = openVenster(html, velden => {
    const titel = velden.titel.trim();
    if (!titel) return 'Typ eerst wat je moet doen.';
    if (velden.datum && !isDatum(velden.datum)) return 'Kies een geldige datum.';
    if (velden.tijd && !velden.datum) return 'Kies ook een datum bij de tijd.';
    if (velden.herhaal && !velden.datum) return 'Kies een datum om te kunnen herhalen.';
    const taak = bestaand || { id: nieuwId(), klaar: false };
    taak.titel = titel;
    taak.datum = velden.datum || '';
    taak.tijd = velden.tijd || '';
    taak.herhaal = HERHAAL_NAMEN[velden.herhaal] ? velden.herhaal : '';
    taak.notitie = velden.notitie.trim();
    if (!bestaand) data.taken.push(taak);
  }, bestaand ? () => {
    data.taken = data.taken.filter(t => t.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.titel.focus();
}

function ruimTakenOp() {
  if (!confirm('Alle afgeronde taken verwijderen?')) return;
  data.taken = data.taken.filter(t => !t.klaar);
  bewaar();
  teken();
}


/* ---------- Verloopdata ---------- */

const VERLOOP_SOORTEN = { document: 'Document', certificaat: 'Certificaat', abonnement: 'Abonnement', verzekering: 'Verzekering', overig: 'Overig' };

function verloopRegel(item) {
  const dagen = dagenTot(item.datum);
  const kleur = dagen < 0 ? 'fout' : (dagen <= (item.herinner || 30) ? 'let-op' : '');
  return `
    <li><button class="regel" data-actie="verloop-wijzig" data-id="${item.id}">
      <span class="links">
        <span class="naam">${veilig(item.naam)}</span>
        <span class="zacht">${VERLOOP_SOORTEN[item.soort] || 'Overig'}, ${veilig(datumMooi(item.datum))}</span>
      </span>
      <span class="rechts ${kleur}">${dagen < 0 ? 'Verlopen' : overTekst(item.datum)}</span>
    </button></li>`;
}

function tekenVerloop() {
  const lijst = data.verloop.slice().sort((a, b) => (a.datum < b.datum ? -1 : 1));
  let html = terugKnop() + `<button class="knop hoofd" data-actie="verloop-nieuw" style="margin-bottom:12px">Verloopdatum toevoegen</button>`;
  if (!lijst.length) {
    return html + `<section class="kaart"><p class="leeg">Zet hier alles met een einddatum: je identiteitsbewijs, een certificaat, een verzekering of een proefabonnement. Je krijgt op tijd een melding.</p></section>`;
  }
  return html + `<section class="kaart"><ul class="lijst">${lijst.map(verloopRegel).join('')}</ul></section>`;
}

function vensterVerloop(id, soort) {
  const bestaand = id ? data.verloop.find(v => v.id === id) : null;
  const gekozen = bestaand ? bestaand.soort : (soort || 'document');
  const herinner = bestaand ? (bestaand.herinner || 30) : 30;
  const html = `
    <h2>${bestaand ? 'Verloopdatum aanpassen' : 'Verloopdatum toevoegen'}</h2>
    <label>Wat verloopt er
      <input name="naam" autocomplete="off" maxlength="60" placeholder="Bijvoorbeeld identiteitskaart" value="${bestaand ? veilig(bestaand.naam) : ''}">
    </label>
    <div class="velden-duo">
      <label>Soort
        <select name="soort">${Object.keys(VERLOOP_SOORTEN).map(k => `<option value="${k}" ${k === gekozen ? 'selected' : ''}>${VERLOOP_SOORTEN[k]}</option>`).join('')}</select>
      </label>
      <label>Verloopt op
        <input name="datum" type="date" value="${bestaand ? bestaand.datum : ''}">
      </label>
    </div>
    <label>Waarschuw mij
      <select name="herinner">${[7, 14, 30, 60, 90].map(n => `<option value="${n}" ${n === herinner ? 'selected' : ''}>${n} dagen van tevoren</option>`).join('')}</select>
    </label>
    <label>Notitie
      <input name="notitie" autocomplete="off" maxlength="120" placeholder="Hoeft niet" value="${bestaand ? veilig(bestaand.notitie || '') : ''}">
    </label>`;
  const formulier = openVenster(html, velden => {
    const naam = velden.naam.trim();
    if (!naam) return 'Vul in wat er verloopt.';
    if (!isDatum(velden.datum)) return 'Kies de datum waarop het verloopt.';
    const item = bestaand || { id: nieuwId() };
    item.naam = naam;
    item.soort = VERLOOP_SOORTEN[velden.soort] ? velden.soort : 'overig';
    item.datum = velden.datum;
    item.herinner = Number(velden.herinner) || 30;
    item.notitie = velden.notitie.trim();
    if (!bestaand) data.verloop.push(item);
  }, bestaand ? () => {
    data.verloop = data.verloop.filter(v => v.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.naam.focus();
}


/* ---------- Verlanglijst ---------- */

function tekenWensen() {
  const open = data.wensen.filter(w => !w.gekocht);
  const gekocht = data.wensen.filter(w => w.gekocht);
  const regel = wens => {
    const doel = data.spaardoelen.find(d => d.id === wens.spaardoelId);
    let onder = '';
    if (wens.gekocht) onder = 'Gekocht';
    else if (doel) onder = 'Spaardoel: ' + euro(doel.gespaard) + ' van ' + euro(doel.doel);
    else if (wens.notitie) onder = wens.notitie;
    return `
      <li><div class="regel">
        <button class="taak-tekst" data-actie="wens-wijzig" data-id="${wens.id}">
          <span class="naam">${veilig(wens.naam)}</span>
          ${onder ? `<span class="zacht">${veilig(onder)}</span>` : ''}
        </button>
        <span class="rechts">${euro(wens.prijs)}</span>
        ${!wens.gekocht && !doel ? `<button class="knop-klein" data-actie="wens-doel" data-id="${wens.id}">Sparen</button>` : ''}
      </div></li>`;
  };
  let html = terugKnop() + `<button class="knop hoofd" data-actie="wens-nieuw" style="margin-bottom:12px">Wens toevoegen</button>`;
  if (!data.wensen.length) {
    return html + `<section class="kaart"><p class="leeg">Zet hier wat je nog wilt kopen, met de prijs erbij. Met Sparen maak je er een spaardoel van.</p></section>`;
  }
  if (open.length) {
    html += `<section class="kaart">
      <div class="mapje-rij" style="margin-bottom:8px"><span>Samen</span><strong>${euro(open.reduce((som, w) => som + w.prijs, 0))}</strong></div>
      <ul class="lijst">${open.map(regel).join('')}</ul></section>`;
  }
  if (gekocht.length) {
    html += `<details><summary>Gekocht (${gekocht.length})</summary><section class="kaart"><ul class="lijst">${gekocht.map(regel).join('')}</ul></section></details>`;
  }
  return html;
}

function vensterWens(id) {
  const bestaand = id ? data.wensen.find(w => w.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Wens aanpassen' : 'Wens toevoegen'}</h2>
    <label>Wat wil je kopen
      <input name="naam" autocomplete="off" maxlength="60" value="${bestaand ? veilig(bestaand.naam) : ''}">
    </label>
    <label>Prijs in euro
      <input name="prijs" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${bestaand ? bedragVoorVeld(bestaand.prijs) : ''}">
    </label>
    <label>Notitie of link
      <input name="notitie" autocomplete="off" maxlength="200" placeholder="Hoeft niet" value="${bestaand ? veilig(bestaand.notitie || '') : ''}">
    </label>
    ${bestaand ? `
    <label>Stand
      <select name="gekocht">
        <option value="nee">Wil ik nog</option>
        <option value="ja" ${bestaand.gekocht ? 'selected' : ''}>Gekocht</option>
      </select>
    </label>` : ''}`;
  const formulier = openVenster(html, velden => {
    const naam = velden.naam.trim();
    const prijs = leesBedrag(velden.prijs);
    if (!naam) return 'Vul in wat je wilt kopen.';
    if (prijs === null || prijs <= 0) return 'Vul de prijs in, bijvoorbeeld 49,95.';
    const wens = bestaand || { id: nieuwId() };
    wens.naam = naam;
    wens.prijs = prijs;
    wens.notitie = velden.notitie.trim();
    wens.gekocht = velden.gekocht === 'ja';
    if (!bestaand) data.wensen.push(wens);
  }, bestaand ? () => {
    data.wensen = data.wensen.filter(w => w.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.naam.focus();
}

// Maakt van een wens een spaardoel met hetzelfde bedrag.
function wensNaarSpaardoel(id) {
  const wens = data.wensen.find(w => w.id === id);
  if (!wens) return;
  const doel = { id: nieuwId(), naam: wens.naam, doel: wens.prijs, gespaard: 0 };
  data.spaardoelen.push(doel);
  wens.spaardoelId = doel.id;
  bewaar();
  teken();
  toonMelding('Spaardoel gemaakt. Je vindt het bij Inzicht.');
}


/* ---------- School: toetsen en deadlines ----------
   Wat je zelf invult, plus afspraken uit je agenda met een woord als toets,
   tentamen, examen, deadline, inleveren of presentatie in de naam. */

const SCHOOL_SOORTEN = { toets: 'Toets', deadline: 'Deadline', presentatie: 'Presentatie' };

function isSchool(titel) {
  return /toets|tentamen|examen|deadline|inleveren|presentatie/i.test(String(titel || ''));
}

// Alles van school bij elkaar: je eigen invoer en wat uit je agenda komt.
function schoolItems() {
  const eigen = data.toetsen.map(t => ({ id: t.id, titel: t.titel, vak: t.vak, soort: t.soort, datum: t.datum, tijd: t.tijd, cijfer: t.cijfer, eigen: true }));
  const agenda = (planning() || []).filter(d => isSchool(d.titel)).map(d => {
    const begin = new Date(d.start);
    return { id: 'ag' + d.start, titel: d.titel, vak: '', soort: '', datum: datumTekst(begin), tijd: d.heleDag ? '' : tijdTekst(begin), eigen: false };
  });
  return eigen.concat(agenda).sort((a, b) => {
    if (a.datum !== b.datum) return a.datum < b.datum ? -1 : 1;
    return (a.tijd || '') < (b.tijd || '') ? -1 : 1;
  });
}

function schoolRegel(item) {
  const onder = [SCHOOL_SOORTEN[item.soort] || '', item.vak || '', datumMooi(item.datum) + (item.tijd ? ' om ' + item.tijd : ''), item.eigen ? '' : 'uit je agenda']
    .filter(Boolean).join(', ');
  const voorbij = dagenTot(item.datum) < 0;
  let rechts = overTekst(item.datum);
  if (voorbij) rechts = typeof item.cijfer === 'number' ? String(item.cijfer).replace('.', ',') : (item.eigen ? 'Cijfer?' : '');
  const inhoud = `
      <span class="links"><span class="naam">${veilig(item.titel)}</span><span class="zacht">${veilig(onder)}</span></span>
      <span class="rechts ${!voorbij && dagenTot(item.datum) <= 2 ? 'let-op' : ''}">${veilig(rechts)}</span>`;
  return item.eigen
    ? `<li><button class="regel" data-actie="toets-wijzig" data-id="${item.id}">${inhoud}</button></li>`
    : `<li><div class="regel">${inhoud}</div></li>`;
}

// Het gemiddelde per vak, met de weging van elk cijfer.
function gemiddelden() {
  const perVak = {};
  for (const toets of data.toetsen) {
    if (typeof toets.cijfer !== 'number') continue;
    const vak = toets.vak || 'Zonder vak';
    const stand = perVak[vak] || (perVak[vak] = { som: 0, gewicht: 0, aantal: 0 });
    const weging = toets.weging > 0 ? toets.weging : 1;
    stand.som += toets.cijfer * weging;
    stand.gewicht += weging;
    stand.aantal += 1;
  }
  return Object.keys(perVak).sort().map(vak => ({ vak: vak, gemiddelde: perVak[vak].som / perVak[vak].gewicht, aantal: perVak[vak].aantal }));
}

function tekenSchool() {
  const alles = schoolItems();
  const komend = alles.filter(item => dagenTot(item.datum) >= 0);
  const geweest = alles.filter(item => dagenTot(item.datum) < 0 && item.eigen).reverse();
  let html = terugKnop() + `<button class="knop hoofd" data-actie="toets-nieuw" style="margin-bottom:12px">Toets of deadline toevoegen</button>`;

  html += `<section class="kaart"><h2>Binnenkort</h2>`;
  html += komend.length
    ? `<ul class="lijst">${komend.map(schoolRegel).join('')}</ul>`
    : `<p class="leeg">Niets op de planning. Voeg iets toe, of zet een afspraak met "toets" of "deadline" in de naam in je agenda.</p>`;
  html += `</section>`;

  const cijfers = gemiddelden();
  if (cijfers.length) {
    html += `<section class="kaart"><h2>Gemiddelde per vak</h2>` + cijfers.map(rij => `
      <div class="mapje-rij"><span>${veilig(rij.vak)} <span class="zacht">(${rij.aantal})</span></span><strong class="${rij.gemiddelde < 5.5 ? 'fout' : ''}">${rij.gemiddelde.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong></div>`).join('') + `</section>`;
  }
  if (geweest.length) {
    html += `<section class="kaart"><h2>Geweest</h2><ul class="lijst">${geweest.slice(0, 40).map(schoolRegel).join('')}</ul></section>`;
  }
  return html;
}

function vensterToets(id) {
  const bestaand = id ? data.toetsen.find(t => t.id === id) : null;
  const vakken = Array.from(new Set(data.toetsen.map(t => t.vak).filter(Boolean)));
  const html = `
    <h2>${bestaand ? 'Aanpassen' : 'Toets of deadline toevoegen'}</h2>
    <label>Wat
      <input name="titel" autocomplete="off" maxlength="80" placeholder="Bijvoorbeeld hoofdstuk 4" value="${bestaand ? veilig(bestaand.titel) : ''}">
    </label>
    <div class="velden-duo">
      <label>Vak
        <input name="vak" autocomplete="off" maxlength="30" list="vakken" value="${bestaand ? veilig(bestaand.vak || '') : ''}">
        <datalist id="vakken">${vakken.map(v => `<option value="${veilig(v)}">`).join('')}</datalist>
      </label>
      <label>Soort
        <select name="soort">${Object.keys(SCHOOL_SOORTEN).map(k => `<option value="${k}" ${bestaand && bestaand.soort === k ? 'selected' : ''}>${SCHOOL_SOORTEN[k]}</option>`).join('')}</select>
      </label>
    </div>
    <div class="velden-duo">
      <label>Datum
        <input name="datum" type="date" value="${bestaand ? bestaand.datum : ''}">
      </label>
      <label>Tijd
        <input name="tijd" type="time" value="${bestaand ? (bestaand.tijd || '') : ''}">
      </label>
    </div>
    <div class="velden-duo">
      <label>Cijfer
        <input name="cijfer" inputmode="decimal" autocomplete="off" placeholder="Als je het weet" value="${bestaand && typeof bestaand.cijfer === 'number' ? String(bestaand.cijfer).replace('.', ',') : ''}">
      </label>
      <label>Telt mee
        <input name="weging" inputmode="numeric" autocomplete="off" value="${bestaand && bestaand.weging ? bestaand.weging : 1}">
      </label>
    </div>
    <p class="hulp">Je krijgt de avond ervoor om 18:00 uur een melding. "Telt mee" is de weging: een toets die twee keer telt krijgt een 2.</p>`;
  const formulier = openVenster(html, velden => {
    const titel = velden.titel.trim();
    if (!titel) return 'Vul in wat het is.';
    if (!isDatum(velden.datum)) return 'Kies een datum.';
    let cijfer = null;
    if (velden.cijfer.trim()) {
      cijfer = Number(velden.cijfer.trim().replace(',', '.'));
      if (!(cijfer >= 1 && cijfer <= 10)) return 'Vul een cijfer in van 1 tot 10.';
    }
    const weging = Number(velden.weging.trim() || 1);
    if (!(weging > 0 && weging <= 20)) return 'Vul bij "telt mee" een getal in, bijvoorbeeld 1.';
    const toets = bestaand || { id: nieuwId() };
    toets.titel = titel;
    toets.vak = velden.vak.trim();
    toets.soort = SCHOOL_SOORTEN[velden.soort] ? velden.soort : 'toets';
    toets.datum = velden.datum;
    toets.tijd = velden.tijd || '';
    toets.weging = weging;
    if (cijfer === null) delete toets.cijfer; else toets.cijfer = cijfer;
    if (!bestaand) data.toetsen.push(toets);
  }, bestaand ? () => {
    data.toetsen = data.toetsen.filter(t => t.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.titel.focus();
}


/* ---------- Brandweer ---------- */

const BRANDWEER_SOORTEN = { oefening: 'Oefening', uitruk: 'Uitruk', cursus: 'Cursus', overig: 'Overig' };

function tekenBrandweer() {
  if (!beeld.jaar) beeld.jaar = vandaag().slice(0, 4);
  const lijst = data.brandweer.filter(b => b.datum.slice(0, 4) === beeld.jaar)
    .sort((a, b) => (a.datum === b.datum ? (a.start < b.start ? 1 : -1) : (a.datum < b.datum ? 1 : -1)));
  const minuten = lijst.reduce((som, b) => som + duurVan(b), 0);

  let html = terugKnop() + `
    <div class="maandkiezer">
      <button data-actie="jaar-terug" aria-label="Vorig jaar">&lsaquo;</button>
      <strong>${beeld.jaar}</strong>
      <button data-actie="jaar-verder" aria-label="Volgend jaar">&rsaquo;</button>
    </div>
    <section class="kaart held">
      <h2>Brandweer in ${beeld.jaar}</h2>
      <div class="groot">${urenTekst(minuten)}</div>
      <div class="zacht">${lijst.length === 1 ? '1 keer' : lijst.length + ' keer'} opgekomen</div>
    </section>`;

  if (lijst.length) {
    html += `<section class="kaart"><h2>Per soort</h2>` + Object.keys(BRANDWEER_SOORTEN).map(soort => {
      const vanSoort = lijst.filter(b => b.soort === soort);
      if (!vanSoort.length) return '';
      return `<div class="mapje-rij"><span>${BRANDWEER_SOORTEN[soort]} <span class="zacht">(${vanSoort.length})</span></span><strong>${urenTekst(vanSoort.reduce((som, b) => som + duurVan(b), 0))}</strong></div>`;
    }).join('') + `</section>`;
  }

  html += `<button class="knop hoofd" data-actie="brandweer-nieuw">Oefening of uitruk toevoegen</button>`;

  const certificaten = data.verloop.filter(v => v.soort === 'certificaat').sort((a, b) => (a.datum < b.datum ? -1 : 1));
  html += `<section class="kaart" style="margin-top:12px"><h2>Certificaten</h2>`;
  html += certificaten.length ? `<ul class="lijst">${certificaten.map(verloopRegel).join('')}</ul>` : `<p class="zacht">Zet hier je certificaten met hun verloopdatum; je krijgt op tijd een melding.</p>`;
  html += `<button class="knop-klein" data-actie="certificaat-nieuw">Certificaat toevoegen</button></section>`;

  if (lijst.length) {
    html += `<section class="kaart"><h2>Logboek</h2>` + perDatum(lijst, duurVan, urenTekst, b => `
      <button class="regel" data-actie="brandweer-wijzig" data-id="${b.id}">
        <span class="links">
          <span class="naam">${veilig(b.omschrijving || BRANDWEER_SOORTEN[b.soort] || 'Brandweer')}</span>
          <span class="zacht">${BRANDWEER_SOORTEN[b.soort] || 'Overig'}, ${veilig(b.start)} tot ${veilig(b.eind)}</span>
        </span>
        <span class="rechts">${urenTekst(duurVan(b))}</span>
      </button>`) + `</section>
      <button class="knop" data-actie="brandweer-pdf">Logboek delen of mailen</button>`;
  }
  return html;
}

function vensterBrandweer(id) {
  const bestaand = id ? data.brandweer.find(b => b.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Aanpassen' : 'Oefening of uitruk toevoegen'}</h2>
    <div class="velden-duo">
      <label>Soort
        <select name="soort">${Object.keys(BRANDWEER_SOORTEN).map(k => `<option value="${k}" ${bestaand && bestaand.soort === k ? 'selected' : ''}>${BRANDWEER_SOORTEN[k]}</option>`).join('')}</select>
      </label>
      <label>Datum
        <input name="datum" type="date" value="${bestaand ? bestaand.datum : vandaag()}">
      </label>
    </div>
    <div class="velden-duo">
      <label>Begin
        <input name="start" type="time" value="${bestaand ? bestaand.start : '19:00'}">
      </label>
      <label>Einde
        <input name="eind" type="time" value="${bestaand ? bestaand.eind : '22:00'}">
      </label>
    </div>
    <label>Wat was het
      <input name="omschrijving" autocomplete="off" maxlength="80" placeholder="Bijvoorbeeld oefening pompbediening" value="${bestaand ? veilig(bestaand.omschrijving || '') : ''}">
    </label>`;
  openVenster(html, velden => {
    const tijd = /^\d{2}:\d{2}$/;
    if (!isDatum(velden.datum)) return 'Kies een datum.';
    if (!tijd.test(velden.start) || !tijd.test(velden.eind)) return 'Vul een begin- en eindtijd in.';
    const post = bestaand || { id: nieuwId(), pauze: 0 };
    post.soort = BRANDWEER_SOORTEN[velden.soort] ? velden.soort : 'overig';
    post.datum = velden.datum;
    post.start = velden.start;
    post.eind = velden.eind;
    post.omschrijving = velden.omschrijving.trim();
    if (!bestaand) data.brandweer.push(post);
    beeld.jaar = post.datum.slice(0, 4);
  }, bestaand ? () => {
    data.brandweer = data.brandweer.filter(b => b.id !== bestaand.id);
  } : null);
}

function schuifJaar(stap) {
  beeld.jaar = String(Number(beeld.jaar || vandaag().slice(0, 4)) + stap);
  teken();
}

function brandweerLogboek(jaar) {
  const lijst = data.brandweer.filter(b => b.datum.slice(0, 4) === jaar).sort(oplopend);
  const kolommen = [{ naam: 'Datum', x: 50 }, { naam: 'Soort', x: 165 }, { naam: 'Begin', x: 235 }, { naam: 'Einde', x: 280 }, { naam: 'Uren', x: 325 }, { naam: 'Omschrijving', x: 370 }];
  const rijen = lijst.map(b => [datumVoorLijst(b.datum), BRANDWEER_SOORTEN[b.soort] || 'Overig', b.start, b.eind, urenTekst(duurVan(b)).replace(' uur', ''), (b.omschrijving || '').slice(0, 34)]);
  const voet = ['Totaal: ' + urenTekst(lijst.reduce((som, b) => som + duurVan(b), 0)) + ', ' + lijst.length + ' keer opgekomen'];
  return maakUrenlijst('Logboek brandweer ' + jaar, 'Gemaakt op ' + datumVoorLijst(vandaag()) + ' met LuCash', kolommen, rijen, voet, null);
}


/* ---------- Klanten en opdrachten ---------- */

const OPDRACHT_STANDEN = { offerte: 'Offerte', bezig: 'Bezig', opgeleverd: 'Opgeleverd, nog niet betaald', betaald: 'Betaald' };

// Wat er in een maand aan opdrachten is betaald. Telt mee bij Verdiend op Inzicht.
function opdrachtenBetaald(maand) {
  return data.opdrachten.filter(o => o.status === 'betaald' && (o.betaaldOp || '').slice(0, 7) === maand)
    .reduce((som, o) => som + o.bedrag, 0);
}

function tekenKlanten() {
  const jaar = vandaag().slice(0, 4);
  const som = lijst => lijst.reduce((totaal, o) => totaal + o.bedrag, 0);
  const openstaand = data.opdrachten.filter(o => o.status === 'opgeleverd');
  const lopend = data.opdrachten.filter(o => o.status === 'offerte' || o.status === 'bezig');
  const betaald = data.opdrachten.filter(o => o.status === 'betaald' && (o.betaaldOp || '').slice(0, 4) === jaar);

  let html = terugKnop() + `
    <section class="kaart held">
      <h2>Nog te ontvangen</h2>
      <div class="groot">${euro(som(openstaand))}</div>
      <div class="zacht">${openstaand.length === 1 ? '1 opdracht' : openstaand.length + ' opdrachten'} opgeleverd en nog niet betaald</div>
    </section>
    <div class="duo">
      <section class="kaart"><h2>Betaald in ${jaar}</h2><div class="middel">${euro(som(betaald))}</div></section>
      <section class="kaart"><h2>Loopt nog</h2><div class="middel">${euro(som(lopend))}</div></section>
    </div>
    <button class="knop hoofd" data-actie="opdracht-nieuw">Opdracht toevoegen</button>`;

  for (const stand of Object.keys(OPDRACHT_STANDEN)) {
    const lijst = data.opdrachten.filter(o => o.status === stand).sort((a, b) => ((a.datum || '') < (b.datum || '') ? 1 : -1));
    if (!lijst.length) continue;
    html += `<section class="kaart" style="margin-top:12px"><h2>${OPDRACHT_STANDEN[stand]}</h2><ul class="lijst">` + lijst.map(o => {
      const klant = data.klanten.find(k => k.id === o.klantId);
      return `
        <li><button class="regel" data-actie="opdracht-wijzig" data-id="${o.id}">
          <span class="links"><span class="naam">${veilig(o.titel)}</span><span class="zacht">${veilig(klant ? klant.naam : 'Geen klant')}${o.datum ? ', ' + veilig(datumMooi(o.datum)) : ''}</span></span>
          <span class="rechts">${euro(o.bedrag)}</span>
        </button></li>`;
    }).join('') + `</ul></section>`;
  }

  html += `<section class="kaart" style="margin-top:12px"><h2>Klanten</h2>`;
  html += data.klanten.length
    ? `<ul class="lijst">` + data.klanten.map(k => `
        <li><button class="regel" data-actie="klant-wijzig" data-id="${k.id}">
          <span class="links"><span class="naam">${veilig(k.naam)}</span>${k.contact ? `<span class="zacht naam">${veilig(k.contact)}</span>` : ''}</span>
          <span class="rechts zacht">${data.opdrachten.filter(o => o.klantId === k.id).length}</span>
        </button></li>`).join('') + `</ul>`
    : `<p class="zacht">Voor wie je iets maakt. Bij een opdracht kies je de klant erbij.</p>`;
  return html + `<button class="knop-klein" data-actie="klant-nieuw">Klant toevoegen</button></section>`;
}

function vensterKlant(id) {
  const bestaand = id ? data.klanten.find(k => k.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Klant aanpassen' : 'Klant toevoegen'}</h2>
    <label>Naam
      <input name="naam" autocomplete="off" maxlength="60" value="${bestaand ? veilig(bestaand.naam) : ''}">
    </label>
    <label>Contact
      <input name="contact" autocomplete="off" maxlength="80" placeholder="Telefoon of mailadres" value="${bestaand ? veilig(bestaand.contact || '') : ''}">
    </label>
    <label>Notitie
      <input name="notitie" autocomplete="off" maxlength="160" placeholder="Hoeft niet" value="${bestaand ? veilig(bestaand.notitie || '') : ''}">
    </label>`;
  const formulier = openVenster(html, velden => {
    const naam = velden.naam.trim();
    if (!naam) return 'Vul een naam in.';
    const klant = bestaand || { id: nieuwId() };
    klant.naam = naam;
    klant.contact = velden.contact.trim();
    klant.notitie = velden.notitie.trim();
    if (!bestaand) data.klanten.push(klant);
  }, bestaand ? () => {
    if (data.opdrachten.some(o => o.klantId === bestaand.id)) return 'Bij deze klant staan nog opdrachten. Verwijder die eerst.';
    data.klanten = data.klanten.filter(k => k.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.naam.focus();
}

function vensterOpdracht(id) {
  const bestaand = id ? data.opdrachten.find(o => o.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Opdracht aanpassen' : 'Opdracht toevoegen'}</h2>
    <label>Wat maak je
      <input name="titel" autocomplete="off" maxlength="80" placeholder="Bijvoorbeeld website voor de bakker" value="${bestaand ? veilig(bestaand.titel) : ''}">
    </label>
    <div class="velden-duo">
      <label>Klant
        <select name="klantId">
          <option value="">Geen klant</option>
          ${data.klanten.map(k => `<option value="${k.id}" ${bestaand && bestaand.klantId === k.id ? 'selected' : ''}>${veilig(k.naam)}</option>`).join('')}
        </select>
      </label>
      <label>Bedrag in euro
        <input name="bedrag" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${bestaand ? bedragVoorVeld(bestaand.bedrag) : ''}">
      </label>
    </div>
    <div class="velden-duo">
      <label>Stand
        <select name="status">${Object.keys(OPDRACHT_STANDEN).map(k => `<option value="${k}" ${bestaand && bestaand.status === k ? 'selected' : ''}>${k === 'opgeleverd' ? 'Opgeleverd' : OPDRACHT_STANDEN[k]}</option>`).join('')}</select>
      </label>
      <label>Afgesproken op
        <input name="datum" type="date" value="${bestaand ? (bestaand.datum || '') : vandaag()}">
      </label>
    </div>
    <label>Betaald op
      <input name="betaaldOp" type="date" value="${bestaand ? (bestaand.betaaldOp || '') : ''}">
    </label>
    <label>Notitie
      <input name="notitie" autocomplete="off" maxlength="200" placeholder="Wat je hebt afgesproken" value="${bestaand ? veilig(bestaand.notitie || '') : ''}">
    </label>
    <p class="hulp">Een betaalde opdracht telt mee bij Verdiend op het scherm Inzicht, in de maand waarin hij betaald is.</p>`;
  const formulier = openVenster(html, velden => {
    const titel = velden.titel.trim();
    const bedrag = velden.bedrag.trim() ? leesBedrag(velden.bedrag) : 0;
    if (!titel) return 'Vul in wat je maakt.';
    if (bedrag === null) return 'Vul het bedrag in als getal, bijvoorbeeld 350.';
    const opdracht = bestaand || { id: nieuwId() };
    opdracht.titel = titel;
    opdracht.klantId = velden.klantId;
    opdracht.bedrag = bedrag;
    opdracht.status = OPDRACHT_STANDEN[velden.status] ? velden.status : 'offerte';
    opdracht.datum = isDatum(velden.datum) ? velden.datum : '';
    // Zet je hem op betaald zonder datum, dan geldt vandaag.
    opdracht.betaaldOp = opdracht.status === 'betaald' ? (isDatum(velden.betaaldOp) ? velden.betaaldOp : vandaag()) : '';
    opdracht.notitie = velden.notitie.trim();
    if (!bestaand) data.opdrachten.push(opdracht);
  }, bestaand ? () => {
    for (const project of data.projecten) {
      if (project.opdrachtId === bestaand.id) project.opdrachtId = '';
    }
    data.opdrachten = data.opdrachten.filter(o => o.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.titel.focus();
}


/* ---------- Projecturen ----------
   Hoeveel tijd je in je eigen projecten stopt, met een stopwatch. Koppel je
   een project aan een opdracht, dan zie je wat die je per uur oplevert. */

function minutenVanProject(id) {
  return data.projecturen.filter(u => u.projectId === id).reduce((som, u) => som + u.minuten, 0);
}

function tekenProjecten() {
  let html = terugKnop();

  if (data.projectKlok) {
    const project = data.projecten.find(p2 => p2.id === data.projectKlok.projectId);
    const minuten = Math.max(0, Math.round((Date.now() - new Date(data.projectKlok.start).getTime()) / 60000));
    html += `
      <section class="kaart held">
        <h2>Stopwatch loopt</h2>
        <div class="groot">${urenEnMinuten(minuten)}</div>
        <div class="zacht">${veilig(project ? project.naam : 'Project')}, sinds ${tijdTekst(new Date(data.projectKlok.start))}</div>
        <button class="knop" data-actie="project-stop" style="margin-top:16px">Stoppen en opslaan</button>
        <button class="knop-klein" data-actie="project-weg">Niet opslaan</button>
      </section>`;
  }

  if (!data.projecten.length) {
    html += `<section class="kaart"><p class="leeg">Maak een project aan en houd bij hoeveel tijd je erin stopt, met de stopwatch of met de hand.</p></section>`;
  }
  for (const project of data.projecten) {
    const minuten = minutenVanProject(project.id);
    const opdracht = data.opdrachten.find(o => o.id === project.opdrachtId);
    let onder = '';
    if (opdracht && opdracht.bedrag > 0) {
      onder = minuten > 0
        ? euro(opdracht.bedrag) + ' voor deze opdracht, dat is ' + euro(opdracht.bedrag / (minuten / 60)) + ' per uur'
        : euro(opdracht.bedrag) + ' voor deze opdracht';
    }
    html += `
      <section class="kaart">
        <button class="regel" data-actie="project-wijzig" data-id="${project.id}">
          <span class="links"><span class="naam"><strong>${veilig(project.naam)}</strong></span>${onder ? `<span class="zacht">${veilig(onder)}</span>` : ''}</span>
          <span class="rechts">${urenTekst(minuten)}</span>
        </button>
        ${data.projectKlok ? '' : `<button class="knop-klein" data-actie="project-start" data-id="${project.id}">Stopwatch starten</button>`}
        <button class="knop-klein" data-actie="projecturen-nieuw" data-id="${project.id}" style="margin-left:${data.projectKlok ? 0 : 18}px">Uren toevoegen</button>
      </section>`;
  }
  html += `<button class="knop hoofd" data-actie="project-nieuw">Project toevoegen</button>`;

  const recent = data.projecturen.slice().sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0)).slice(0, 20);
  if (recent.length) {
    html += `<section class="kaart" style="margin-top:12px"><h2>Laatste uren</h2><ul class="lijst">` + recent.map(u => {
      const project = data.projecten.find(p2 => p2.id === u.projectId);
      return `
        <li><button class="regel" data-actie="projecturen-wijzig" data-id="${u.id}">
          <span class="links"><span class="naam">${veilig(u.notitie || (project ? project.naam : 'Project'))}</span><span class="zacht">${veilig(project ? project.naam : 'Verwijderd project')}, ${veilig(datumMooi(u.datum))}</span></span>
          <span class="rechts">${urenTekst(u.minuten)}</span>
        </button></li>`;
    }).join('') + `</ul></section>`;
  }
  return html;
}

function vensterProject(id) {
  const bestaand = id ? data.projecten.find(p2 => p2.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Project aanpassen' : 'Project toevoegen'}</h2>
    <label>Naam
      <input name="naam" autocomplete="off" maxlength="60" value="${bestaand ? veilig(bestaand.naam) : ''}">
    </label>
    <label>Hoort bij opdracht
      <select name="opdrachtId">
        <option value="">Geen opdracht</option>
        ${data.opdrachten.map(o => `<option value="${o.id}" ${bestaand && bestaand.opdrachtId === o.id ? 'selected' : ''}>${veilig(o.titel)}</option>`).join('')}
      </select>
    </label>`;
  const formulier = openVenster(html, velden => {
    const naam = velden.naam.trim();
    if (!naam) return 'Vul een naam in.';
    const project = bestaand || { id: nieuwId() };
    project.naam = naam;
    project.opdrachtId = velden.opdrachtId;
    if (!bestaand) data.projecten.push(project);
  }, bestaand ? () => {
    const aantal = data.projecturen.filter(u => u.projectId === bestaand.id).length;
    if (aantal && !confirm('Bij dit project staan ' + aantal + ' keer uren. Die worden ook verwijderd. Doorgaan?')) return false;
    data.projecturen = data.projecturen.filter(u => u.projectId !== bestaand.id);
    data.projecten = data.projecten.filter(p2 => p2.id !== bestaand.id);
    if (data.projectKlok && data.projectKlok.projectId === bestaand.id) data.projectKlok = null;
  } : null);
  if (!bestaand) formulier.elements.naam.focus();
}

// Met een id pas je bestaande uren aan; anders voeg je uren toe aan een project.
function vensterProjectUren(id, projectId) {
  const bestaand = id ? data.projecturen.find(u => u.id === id) : null;
  const gekozen = bestaand ? bestaand.projectId : projectId;
  const html = `
    <h2>${bestaand ? 'Uren aanpassen' : 'Uren toevoegen'}</h2>
    <label>Project
      <select name="projectId">${data.projecten.map(p2 => `<option value="${p2.id}" ${p2.id === gekozen ? 'selected' : ''}>${veilig(p2.naam)}</option>`).join('')}</select>
    </label>
    <div class="velden-duo">
      <label>Datum
        <input name="datum" type="date" value="${bestaand ? bestaand.datum : vandaag()}">
      </label>
      <label>Uren
        <input name="uren" inputmode="decimal" autocomplete="off" placeholder="Bijvoorbeeld 1,5" value="${bestaand ? String(Math.round(bestaand.minuten / 60 * 100) / 100).replace('.', ',') : ''}">
      </label>
    </div>
    <label>Wat heb je gedaan
      <input name="notitie" autocomplete="off" maxlength="80" placeholder="Hoeft niet" value="${bestaand ? veilig(bestaand.notitie || '') : ''}">
    </label>`;
  const formulier = openVenster(html, velden => {
    const uren = Number(velden.uren.trim().replace(',', '.'));
    if (!data.projecten.some(p2 => p2.id === velden.projectId)) return 'Kies een project.';
    if (!isDatum(velden.datum)) return 'Kies een datum.';
    if (!(uren > 0 && uren <= 24)) return 'Vul het aantal uren in, bijvoorbeeld 1,5.';
    const post = bestaand || { id: nieuwId() };
    post.projectId = velden.projectId;
    post.datum = velden.datum;
    post.minuten = Math.round(uren * 60);
    post.notitie = velden.notitie.trim();
    if (!bestaand) data.projecturen.push(post);
  }, bestaand ? () => {
    data.projecturen = data.projecturen.filter(u => u.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.uren.focus();
}

function startProjectKlok(projectId) {
  data.projectKlok = { projectId: projectId, start: new Date().toISOString() };
  bewaar();
  teken();
}

function stopProjectKlok(opslaan) {
  if (!data.projectKlok) return;
  const start = new Date(data.projectKlok.start);
  const minuten = Math.round((Date.now() - start.getTime()) / 60000);
  const projectId = data.projectKlok.projectId;
  data.projectKlok = null;
  if (opslaan && minuten >= 1 && data.projecten.some(p2 => p2.id === projectId)) {
    data.projecturen.push({ id: nieuwId(), projectId: projectId, datum: datumTekst(start), minuten: Math.min(minuten, 24 * 60), notitie: '' });
    toonMelding('Opgeslagen: ' + urenTekst(Math.min(minuten, 24 * 60)) + '.');
  } else {
    toonMelding(opslaan ? 'Korter dan een minuut: er is niets opgeslagen.' : 'De stopwatch is gestopt, er is niets opgeslagen.');
  }
  bewaar();
  teken();
}


/* ---------- Herinneringen ----------
   Voor taken, verloopdata en toetsen krijg je een melding, ook als de app
   dicht is. De verzender krijgt alleen het tijdstip en een nummer; wat er in
   de melding staat, bewaart de app op je telefoon. */

const HERINNERING_VLAG = 'lucash-herinneringen';

function alleHerinneringen() {
  const nu = Date.now();
  const lijst = [];
  for (const taak of data.taken) {
    if (taak.klaar || !taak.datum) continue;
    lijst.push({ id: 't' + taak.id, tijd: momentVan(taak.datum, taak.tijd || '09:00'), titel: 'Taak', tekst: taak.titel, naar: '#taken' });
  }
  for (const item of data.verloop) {
    const dagen = item.herinner || 30;
    lijst.push({ id: 'va' + item.id, tijd: momentVan(plusDagen(item.datum, -dagen), '09:00'), titel: 'Verloopt over ' + dagen + ' dagen', tekst: item.naam + ' verloopt op ' + datumMooi(item.datum) + '.', naar: '#verloop' });
    lijst.push({ id: 'vb' + item.id, tijd: momentVan(item.datum, '09:00'), titel: 'Verloopt vandaag', tekst: item.naam, naar: '#verloop' });
  }
  for (const item of schoolItems()) {
    lijst.push({ id: 's' + item.id, tijd: momentVan(plusDagen(item.datum, -1), '18:00'), titel: 'Morgen' + (item.tijd ? ' om ' + item.tijd : ''), tekst: item.titel + (item.vak ? ' (' + item.vak + ')' : ''), naar: '#school' });
  }
  return lijst.filter(h => h.tijd > nu && h.tijd < nu + 60 * 86400000)
    .sort((a, b) => a.tijd - b.tijd).slice(0, 40);
}

// Geeft de tijdstippen door aan de verzender, maar alleen als er iets veranderd is.
let herinneringKlok = null;

function planHerinneringen() {
  clearTimeout(herinneringKlok);
  herinneringKlok = setTimeout(stuurHerinneringen, 4000);
}

async function stuurHerinneringen() {
  clearTimeout(herinneringKlok);
  herinneringKlok = null;
  const code = koppelcode();
  if (!code || !MELDINGEN_SERVER) return;
  const lijst = alleHerinneringen().map(h => ({ id: h.id, tijd: h.tijd }));
  const tekst = JSON.stringify(lijst);
  if (tekst === onthouden(HERINNERING_VLAG)) return;
  try {
    await vraagServer('/herinneringen', { code: code, lijst: lijst });
    localStorage.setItem(HERINNERING_VLAG, tekst);
  } catch (fout) {
    // Geen internet: bij de volgende wijziging of start opnieuw.
  }
}


/* ---------- Notities ---------- */

function notitiesKaart() {
  let html = `<section class="kaart"><h2>Notities</h2>`;
  if (data.notities.length) {
    html += `<ul class="lijst">` + data.notities.slice().reverse().map(n => `
      <li><button class="regel" data-actie="notitie-wijzig" data-id="${n.id}">
        <span class="links">
          <span class="naam">${veilig(n.tekst.split('\n')[0])}</span>
          <span class="zacht">${veilig(new Date(n.tijd).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' }))}</span>
        </span>
      </button></li>`).join('') + `</ul>`;
  } else {
    html += `<p class="zacht">Een plek voor losse aantekeningen, bijvoorbeeld iets wat je nog terugkrijgt of moet betalen.</p>`;
  }
  return html + `<button class="knop-klein" data-actie="notitie-nieuw">Notitie toevoegen</button></section>`;
}

function vensterNotitie(id) {
  const bestaand = id ? data.notities.find(n => n.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Notitie aanpassen' : 'Notitie toevoegen'}</h2>
    <label>Notitie
      <textarea name="tekst" rows="6" maxlength="2000">${bestaand ? veilig(bestaand.tekst) : ''}</textarea>
    </label>`;
  const formulier = openVenster(html, velden => {
    const tekst = velden.tekst.trim();
    if (!tekst) return 'Typ eerst iets.';
    const notitie = bestaand || { id: nieuwId() };
    notitie.tekst = tekst;
    notitie.tijd = Date.now();
    if (!bestaand) data.notities.push(notitie);
  }, bestaand ? () => {
    data.notities = data.notities.filter(n => n.id !== bestaand.id);
  } : null);
  if (!bestaand) formulier.elements.tekst.focus();
}


/* ---------- Categorieën ----------
   Elke uitgave hoort bij een soort. De app kiest die zelf: eerst kijkt hij
   wat je eerder bij dezelfde omschrijving koos, daarna naar bekende woorden.
   Je eigen lijst met categorieën en budgetten beheer je bij Admin. De
   woorden waaraan de app een soort herkent staan bovenaan dit bestand. */

function categorieNaam(id) {
  const categorie = data.categorieen.find(c => c.id === id);
  return categorie ? categorie.naam : 'Overig';
}

// Zoekt de categorie die bij een omschrijving past. Geeft '' als de app het niet weet.
function categorieVoor(omschrijving) {
  const tekst = String(omschrijving || '').toLowerCase().trim();
  if (!tekst) return '';
  // Wat je de laatste keer bij deze omschrijving had staan, wint.
  for (let i = data.uitgaven.length - 1; i >= 0; i--) {
    const u = data.uitgaven[i];
    if (u.categorie && (u.omschrijving || '').toLowerCase().trim() === tekst) return u.categorie;
  }
  // Anders: staat er een bekend woord in?
  const woorden = ' ' + tekst.replace(/[^a-z0-9à-ÿ&]+/g, ' ') + ' ';
  for (const categorie of STANDAARD_CATEGORIEEN) {
    if (!data.categorieen.some(c => c.id === categorie.id)) continue; // door jou verwijderd
    if (categorie.woorden.some(w => woorden.includes(' ' + w + ' '))) return categorie.id;
  }
  // Een categorie die je zelf hebt gemaakt: staat de naam in de omschrijving?
  for (const categorie of data.categorieen) {
    if (woorden.includes(' ' + categorie.naam.toLowerCase() + ' ')) return categorie.id;
  }
  return '';
}

// De categorie van een uitgave, ook voor uitgaven van voor de categorieën bestonden.
function categorieVan(uitgave) {
  const bestaat = id => id && data.categorieen.some(c => c.id === id);
  if (bestaat(uitgave.categorie)) return uitgave.categorie;
  const gevonden = categorieVoor(uitgave.omschrijving);
  return bestaat(gevonden) ? gevonden : 'overig';
}


/* ---------- Inzicht ----------
   Per maand: wat je verdiende, wat je uitgaf en waar het heen ging. Daaronder
   je spaardoelen. */

function schuifInzicht(stap) {
  const d = naarDatum(beeld.inzichtMaand + '-01');
  d.setMonth(d.getMonth() + stap);
  beeld.inzichtMaand = datumTekst(d).slice(0, 7);
  teken();
}

function tekenInzicht() {
  if (!beeld.inzichtMaand) beeld.inzichtMaand = vandaag().slice(0, 7);
  const maand = beeld.inzichtMaand;
  const maandNaam = naarDatum(maand + '-01').toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
  const uitgaven = data.uitgaven.filter(u => u.datum.slice(0, 7) === maand);
  const uit = uitgaven.reduce((som, u) => som + netto(u), 0);
  const gewerkt = telOp(data.diensten.filter(d => d.datum.slice(0, 7) === maand));
  const overigeInkomsten = data.inkomsten.filter(i => i.datum.slice(0, 7) === maand).reduce((som, i) => som + i.bedrag, 0)
    + opdrachtenBetaald(maand);
  const verdiend = gewerkt.bedrag + overigeInkomsten;
  const over = verdiend - uit;

  let html = weekKaart() + `
    <div class="maandkiezer">
      <button data-actie="inzicht-terug" aria-label="Vorige maand">&lsaquo;</button>
      <strong>${veilig(maandNaam)}</strong>
      <button data-actie="inzicht-verder" aria-label="Volgende maand">&rsaquo;</button>
    </div>
    <section class="kaart held">
      <h2>${over < 0 ? 'Meer uitgegeven dan verdiend' : 'Over deze maand'}</h2>
      <div class="groot ${over < 0 ? 'fout' : ''}">${euro(Math.abs(over))}</div>
      <div class="zacht">verdiend min uitgegeven</div>
    </section>
    <div class="duo">
      <section class="kaart">
        <h2>Verdiend</h2>
        <div class="middel">${euro(verdiend)}</div>
        <div class="zacht">${urenTekst(gewerkt.minuten)} gewerkt${overigeInkomsten ? ', ' + euro(overigeInkomsten) + ' overig' : ''}</div>
      </section>
      <section class="kaart">
        <h2>Uitgegeven</h2>
        <div class="middel">${euro(uit)}</div>
        <div class="zacht">${uitgaven.length === 1 ? '1 uitgave' : uitgaven.length + ' uitgaven'}</div>
      </section>
    </div>`;

  // Wat je volgens je agenda nog gaat verdienen (alleen bij de huidige maand).
  const verwacht = maand === vandaag().slice(0, 7) ? verwachtInkomen() : { aantal: 0, bedrag: 0 };
  if (verwacht.aantal) {
    html += `
      <section class="kaart">
        <div class="mapje-rij"><span>Nog te verdienen</span><strong>${euro(verwacht.bedrag)}</strong></div>
        <div class="zacht">volgens je agenda: ${verwacht.aantal === 1 ? '1 dienst' : verwacht.aantal + ' diensten'} in de komende twee weken</div>
      </section>`;
  }

  // Per categorie: een balk per soort, de grootste bovenaan.
  html += `<section class="kaart"><h2>Waar het heen ging</h2>`;
  if (!uitgaven.length) {
    html += `<p class="leeg">Geen uitgaven in deze maand.</p>`;
  } else {
    const perSoort = data.categorieen.map(c => ({
      naam: c.naam,
      bedrag: uitgaven.filter(u => categorieVan(u) === c.id).reduce((som, u) => som + netto(u), 0)
    })).filter(r => r.bedrag > 0).sort((a, b) => b.bedrag - a.bedrag);
    const grootste = perSoort[0].bedrag;
    for (const rij of perSoort) {
      html += `
        <div class="soort">
          <div class="mapje-rij"><span>${veilig(rij.naam)}</span><span class="bedragen">${euro(rij.bedrag)} <span class="zacht">${Math.round(rij.bedrag / uit * 100)}%</span></span></div>
          <div class="balk"><span style="width:${Math.max(2, Math.round(rij.bedrag / grootste * 100))}%"></span></div>
        </div>`;
    }
  }
  html += `</section>` + budgetDeel(maand) + inkomstenDeel(maand);

  // Spaardoelen
  const pot = data.periodes.reduce((som, periode) => som + standVan(periode).spaarpot, 0);
  html += `<h2 class="tussenkop">Spaardoelen</h2>`;
  if (data.periodes.length) {
    html += `<p class="zacht" style="padding:0 6px 6px">In de spaarpotten van je periodes staat samen ${euro(pot)}.</p>`;
  }
  for (const doel of data.spaardoelen) {
    const deel = doel.doel > 0 ? Math.min(100, Math.round(doel.gespaard / doel.doel * 100)) : 0;
    html += `
      <button class="kaart mapje smal" data-actie="doel-wijzig" data-id="${doel.id}">
        <span class="mapje-rij"><strong>${veilig(doel.naam)}</strong><span class="bedragen">${euro(doel.gespaard)} <span class="zacht">van ${euro(doel.doel)}</span></span></span>
        <span class="zacht">${deel >= 100 ? 'Doel gehaald' : deel + '% gespaard, nog ' + euro(doel.doel - doel.gespaard) + ' te gaan'}</span>
        <span class="balk"><span style="width:${deel}%"></span></span>
      </button>`;
  }
  html += `<button class="knop" data-actie="doel-nieuw">Spaardoel toevoegen</button>`;
  return html + tegoedDeel();
}

function vensterSpaardoel(id) {
  const bestaand = id ? data.spaardoelen.find(d => d.id === id) : null;
  const html = `
    <h2>${bestaand ? 'Spaardoel aanpassen' : 'Spaardoel toevoegen'}</h2>
    <label>Waarvoor spaar je
      <input name="naam" autocomplete="off" maxlength="40" placeholder="Bijvoorbeeld vakantie" value="${bestaand ? veilig(bestaand.naam) : ''}">
    </label>
    <div class="velden-duo">
      <label>Doel in euro
        <input name="doel" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${bestaand ? bedragVoorVeld(bestaand.doel) : ''}">
      </label>
      <label>Al gespaard
        <input name="gespaard" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${bestaand ? bedragVoorVeld(bestaand.gespaard) : ''}">
      </label>
    </div>
    ${bestaand ? `
    <label>Nu erbij zetten
      <input name="erbij" inputmode="decimal" autocomplete="off" placeholder="0,00">
    </label>` : ''}`;

  // Een leeg veld telt als nul.
  const bedragOfNul = tekst => (String(tekst || '').trim() ? leesBedrag(tekst) : 0);

  openVenster(html, velden => {
    const naam = velden.naam.trim();
    const doelBedrag = leesBedrag(velden.doel);
    const gespaard = bedragOfNul(velden.gespaard);
    const erbij = bedragOfNul(velden.erbij);
    if (!naam) return 'Vul in waarvoor je spaart.';
    if (doelBedrag === null || doelBedrag <= 0) return 'Vul het doelbedrag in, bijvoorbeeld 500.';
    if (gespaard === null || erbij === null) return 'Vul een bedrag in, bijvoorbeeld 25,00.';

    const doel = bestaand || { id: nieuwId() };
    const wasGehaald = bestaand ? bestaand.gespaard >= bestaand.doel : false;
    doel.naam = naam;
    doel.doel = doelBedrag;
    doel.gespaard = gespaard + erbij;
    if (!bestaand) data.spaardoelen.push(doel);

    if (doel.gespaard >= doel.doel && !wasGehaald) {
      return () => toonMelding('Doel gehaald: ' + doel.naam + '.');
    }
  }, bestaand ? () => {
    data.spaardoelen = data.spaardoelen.filter(d => d.id !== bestaand.id);
  } : null);
}


/* ---------- Snel invullen ---------- */

// Periodes die vandaag lopen.
function lopendePeriodes() {
  const nu = vandaag();
  return data.periodes.filter(p => p.start <= nu && nu <= p.eind);
}

// Haalt uit een regel als "4,50 koffie" het bedrag en de omschrijving.
// Staat er een getal met komma in, dan is dat het bedrag ("2 broodjes 7,50").
function leesRegel(tekst) {
  const schoon = String(tekst || '').replace(/€|euro/gi, ' ');
  const gevonden = schoon.match(/\d+[.,]\d{1,2}/) || schoon.match(/\d+/);
  if (!gevonden) return null;
  const bedrag = leesBedrag(gevonden[0]);
  if (!bedrag) return null;
  let rest = (schoon.slice(0, gevonden.index) + ' ' + schoon.slice(gevonden.index + gevonden[0].length))
    .replace(/\s+/g, ' ').trim().slice(0, 60);
  rest = rest.charAt(0).toUpperCase() + rest.slice(1);
  return { bedrag: bedrag, omschrijving: rest };
}

// Je favorieten: wat je het vaakst hebt ingevuld, met het bedrag erbij.
function favorieten() {
  const telling = new Map();
  data.uitgaven.forEach((u, volgnummer) => {
    if (!u.omschrijving) return;
    const sleutel = u.omschrijving.toLowerCase() + '|' + u.bedrag;
    const favoriet = telling.get(sleutel) || { omschrijving: u.omschrijving, bedrag: u.bedrag, aantal: 0, laatst: 0 };
    favoriet.aantal += 1;
    favoriet.laatst = volgnummer;
    telling.set(sleutel, favoriet);
  });
  return Array.from(telling.values())
    .sort((a, b) => b.aantal - a.aantal || b.laatst - a.laatst)
    .slice(0, 6);
}

// Het venster achter de plusknop: een favoriet aantikken of een regel typen.
function vensterSnel() {
  const lopend = lopendePeriodes();
  if (!lopend.length) {
    beeld.tab = 'uitgaven';
    beeld.periodeId = null;
    teken();
    toonMelding('Maak eerst een periode die vandaag loopt.', 'let-op');
    return;
  }
  const standaard = lopend.find(p => p.id === beeld.periodeId) || lopend[0];
  const favs = favorieten();

  let html = `<h2>Snel toevoegen</h2>`;
  if (favs.length) {
    html += `<div class="chips">` + favs.map(f => `
      <button type="button" class="chip" data-regel="${veilig(bedragVoorVeld(f.bedrag) + ' ' + f.omschrijving)}">
        ${veilig(f.omschrijving)} <span>${euro(f.bedrag)}</span>
      </button>`).join('') + `</div>`;
  }
  html += `
    <label>Bedrag en waarvoor
      <input name="regel" autocomplete="off" autocapitalize="off" enterkeyhint="done" placeholder="4,50 koffie">
    </label>`;
  if (lopend.length > 1) {
    html += `<label>Periode<select name="periode">` + lopend.map(p =>
      `<option value="${p.id}" ${p.id === standaard.id ? 'selected' : ''}>${veilig(naamVan(p))}</option>`).join('') + `</select></label>`;
  }
  html += `<p class="hulp">De uitgave komt op vandaag te staan. Typ er contant bij als je contant betaalde${favs.length ? '. Tik op een favoriet om hem meteen toe te voegen' : ''}.</p>`;

  const formulier = openVenster(html, velden => {
    // Staat het woord contant in de regel, dan gaat het van je portemonnee af.
    const contant = /\bcontant\b/i.test(velden.regel);
    const regel = leesRegel(velden.regel.replace(/\bcontant\b/ig, ' '));
    if (!regel) return 'Typ een bedrag, bijvoorbeeld 4,50 koffie.';
    const periode = periodeVan(velden.periode) || standaard;
    const voor = standVan(periode).uitVandaag;
    const nieuw = { id: nieuwId(), periodeId: periode.id, datum: vandaag(), bedrag: regel.bedrag, omschrijving: regel.omschrijving, categorie: categorieVoor(regel.omschrijving) };
    if (contant) nieuw.contant = true;
    const soort = categorieVan(nieuw);
    const voorSoort = uitInMaand(soort, vandaag().slice(0, 7));
    data.uitgaven.push(nieuw);
    return () => {
      toonMelding('Toegevoegd: ' + euro(regel.bedrag) + (regel.omschrijving ? ' ' + regel.omschrijving : ''));
      waarschuwBijCategorie(soort, voorSoort);
      waarschuwBijDagmax(periode, voor);
    };
  });

  for (const chip of dialoog.querySelectorAll('.chip')) {
    chip.addEventListener('click', () => {
      formulier.elements.regel.value = chip.dataset.regel;
      formulier.requestSubmit();
    });
  }
  formulier.elements.regel.focus();
}


/* ---------- Inklokken en uitklokken ---------- */

function tijdTekst(moment) {
  return tweeCijfers(moment.getHours()) + ':' + tweeCijfers(moment.getMinutes());
}

function urenEnMinuten(minuten) {
  return Math.floor(minuten / 60) + ' u ' + tweeCijfers(minuten % 60) + ' min';
}

// De kaart met de klok. Ben je ingeklokt, dan zie je hoe lang je bezig bent.
function klokKaart() {
  if (!data.banen.length) return '';

  if (data.klok) {
    const baan = baanVan(data.klok.baanId);
    const sinds = new Date(data.klok.start);
    const minuten = Math.max(0, Math.round((Date.now() - sinds.getTime()) / 60000));
    return `
      <section class="kaart held">
        <h2>Ingeklokt</h2>
        <div class="groot">${urenEnMinuten(minuten)}</div>
        <div class="zacht">${veilig(data.klok.stage ? 'Stage' : (baan ? baan.naam : 'Onbekende baan'))}, sinds ${tijdTekst(sinds)}${datumTekst(sinds) !== vandaag() ? ' op ' + datumKort(datumTekst(sinds)) : ''}</div>
        <button class="knop" data-actie="klok-uit" style="margin-top:16px">Uitklokken</button>
        <button class="knop-klein" data-actie="klok-stop">Toch niet gewerkt</button>
      </section>`;
  }

  const laatste = data.diensten[data.diensten.length - 1];
  const gekozen = laatste && baanVan(laatste.baanId) ? laatste.baanId : data.banen[0].id;
  const keuzes = data.banen.map(b =>
    `<option value="${b.id}" ${b.id === gekozen ? 'selected' : ''}>${veilig(b.naam)}</option>`).join('');
  return `
    <section class="kaart">
      <h2>Klok</h2>
      <label>Baan<select id="klok-baan">${keuzes}</select></label>
      <button class="knop hoofd" data-actie="klok-in">Inklokken</button>
    </section>`;
}

function klokIn() {
  const keuze = document.getElementById('klok-baan');
  const baan = baanVan(keuze ? keuze.value : '');
  if (!baan) return;
  data.klok = { baanId: baan.id, start: new Date().toISOString() };
  bewaar();
  teken();
  toonMelding('Ingeklokt bij ' + baan.naam + '.');
}

// Uitklokken maakt van de gelopen tijd een dienst.
function klokUit() {
  if (!data.klok) return;
  const start = new Date(data.klok.start);
  const nu = new Date();
  const minuten = Math.round((nu.getTime() - start.getTime()) / 60000);
  if (data.klok.stage) {
    klokUitStage(start, nu, minuten);
    return;
  }
  const baan = baanVan(data.klok.baanId);
  data.klok = null;

  if (!baan || minuten < 1) {
    bewaar();
    teken();
    toonMelding('Korter dan een minuut: er is niets opgeslagen.', 'let-op');
    return;
  }

  const dienst = {
    id: nieuwId(),
    baanId: baan.id,
    datum: datumTekst(start),
    start: tijdTekst(start),
    eind: tijdTekst(nu),
    pauze: 0,
    uurloon: baan.uurloon
  };
  data.diensten.push(dienst);
  beeld.maand = dienst.datum.slice(0, 7);
  bewaar();
  teken();

  if (minuten > 16 * 60) {
    // Zo lang werk je niet: waarschijnlijk vergeten uit te klokken.
    toonMelding('Je was lang ingeklokt. Controleer de eindtijd.', 'let-op');
    vensterDienst(dienst.id);
  } else {
    toonMelding('Dienst opgeslagen: ' + urenTekst(duurVan(dienst)) + ' bij ' + baan.naam + '.');
  }
}

function isStage(titel) {
  return /stage/i.test(String(titel || ''));
}

function klokInStage() {
  data.klok = { stage: true, start: new Date().toISOString() };
  bewaar();
  teken();
  toonMelding('Ingeklokt voor stage.');
}

function klokUitStage(start, nu, minuten) {
  data.klok = null;
  if (minuten < 1) {
    bewaar();
    teken();
    toonMelding('Korter dan een minuut: er is niets opgeslagen.', 'let-op');
    return;
  }
  const dag = { id: nieuwId(), datum: datumTekst(start), start: tijdTekst(start), eind: tijdTekst(nu), pauze: 0, notitie: '' };
  data.stage.push(dag);
  beeld.urenSoort = 'stage';
  beeld.maand = dag.datum.slice(0, 7);
  bewaar();
  teken();
  if (minuten > 16 * 60) {
    toonMelding('Je was lang ingeklokt. Controleer de eindtijd.', 'let-op');
    vensterStage(dag.id);
  } else {
    toonMelding('Stagedag opgeslagen: ' + urenTekst(duurVan(dag)) + '. Tik erop om je pauze in te vullen.');
  }
}

function klokStop() {
  data.klok = null;
  bewaar();
  teken();
  toonMelding('De klok is gestopt, er is niets opgeslagen.');
}


/* ---------- Jouw dag ---------- */

// Het scherm dat opent vanuit de avondmelding: alles van vandaag bij elkaar.
function tekenDag() {
  const nu = vandaag();
  const lopend = lopendePeriodes();
  let html = `<h2 class="tussenkop" style="margin-top:6px">Uitgaven van vandaag</h2>`;

  if (!lopend.length) {
    html += `
      <section class="kaart">
        <p>Er loopt vandaag geen periode. Maak er een aan om je uitgaven bij te houden.</p>
        <button class="knop" data-actie="periode-nieuw">Periode toevoegen</button>
      </section>`;
  } else {
    for (const periode of lopend) {
      if (lopend.length > 1) html += `<p class="zacht" style="padding:0 6px">${veilig(naamVan(periode))}</p>`;
      html += dagBalken(periode, nu, nu);
    }
    html += `<button class="knop hoofd" data-actie="snel">Snel een uitgave toevoegen</button>`;
  }

  html += `<h2 class="tussenkop">Uren van vandaag</h2>` + klokKaart() + planningKaart(true);
  const diensten = data.diensten.filter(d => d.datum === nu);
  if (diensten.length) {
    html += `<section class="kaart"><ul class="lijst">` + diensten.map(d => {
      const baan = baanVan(d.baanId);
      return `
        <li><button class="regel" data-actie="dienst-wijzig" data-id="${d.id}">
          <span class="links">
            <span class="naam">${veilig(baan ? baan.naam : 'Onbekende baan')}</span>
            <span class="zacht">${veilig(d.start)} tot ${veilig(d.eind)}</span>
          </span>
          <span class="rechts">${urenTekst(duurVan(d))}</span>
        </button></li>`;
    }).join('') + `</ul></section>`;
  }
  html += `<button class="knop" data-actie="dienst-nieuw">Dienst met de hand toevoegen</button>`;
  return html;
}

function openDag() {
  beeld.tab = 'vandaag';
  beeld.periodeId = null;
  beeld.week = null;
  teken();
  window.scrollTo(0, 0);
}


/* ---------- Apple Pay ----------
   Betaal je met Apple Pay, dan kan de app Opdrachten op je iPhone het bedrag
   en de winkel doorsturen naar de verzender. LuCash haalt ze daar op zodra je
   de app opent en zet ze bij je uitgaven. De koppelcode is je persoonlijke
   sleutel: alleen wie die code kent, kan betalingen insturen of ophalen. */

const KOPPEL_VLAG = 'lucash-koppelcode';

// Legt een klein briefje klaar voor de meldingen: je dagmax en wat je vandaag
// al hebt uitgegeven. Daarmee kan de melding na een betaling zeggen wat je nog
// over hebt, ook als de app dicht is. Het briefje blijft op je telefoon.
function schrijfStand() {
  if (!('caches' in window)) return;
  const stand = { code: koppelcode(), server: MELDINGEN_SERVER, datum: vandaag() };
  const periode = lopendePeriodes()[0];
  if (periode) {
    stand.start = periode.start;
    stand.eind = periode.eind;
    stand.dagmax = dagmaxVan(periode);
    stand.uitVandaag = standVan(periode).uitVandaag;
  }
  // Voor de melding op zondag: wat je deze week hebt uitgegeven en gewerkt.
  const week = dezeWeek();
  const inWeek = item => week.start <= item.datum && item.datum <= week.eind;
  const gewerkt = telOp(data.diensten.filter(inWeek));
  stand.herinneringen = {};
  for (const h of alleHerinneringen()) stand.herinneringen[h.id] = { titel: h.titel, tekst: h.tekst, naar: h.naar };
  stand.week = {
    start: week.start,
    uit: data.uitgaven.filter(inWeek).reduce((som, u) => som + netto(u), 0),
    minuten: gewerkt.minuten,
    verdiend: gewerkt.bedrag
  };
  caches.open('lucash-stand')
    .then(opslag => opslag.put('stand.json', new Response(JSON.stringify(stand), { headers: { 'Content-Type': 'application/json' } })))
    .catch(() => {});
}

// Vertelt de verzender naar welke telefoon het seintje na een betaling moet.
// Zonder meldingen gaat er geen adres mee en komt er dus ook geen seintje.
function meldKoppelingAan(code) {
  let adres = '';
  try {
    adres = localStorage.getItem(MELDINGEN_VLAG) || '';
  } catch (fout) {
    adres = '';
  }
  return vraagServer('/koppel', adres ? { code: code, endpoint: adres } : { code: code });
}

function koppelcode() {
  try {
    return localStorage.getItem(KOPPEL_VLAG) || '';
  } catch (fout) {
    return '';
  }
}

async function vraagServer(pad, inhoud) {
  const reactie = await fetch(MELDINGEN_SERVER + pad, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(inhoud)
  });
  const uitkomst = await reactie.json().catch(() => ({}));
  if (!reactie.ok || uitkomst.ok === false) throw new Error(uitkomst.fout || 'De verzender gaf een fout');
  return uitkomst;
}

function applePayKaart() {
  if (!MELDINGEN_SERVER) return '';
  if (!koppelcode()) {
    return `
      <section class="kaart">
        <h2>Apple Pay</h2>
        <p class="zacht">De koppeling wordt gemaakt zodra je de app opent met internet aan. Sluit de app en open hem opnieuw.</p>
      </section>`;
  }
  return `
    <section class="kaart">
      <h2>Apple Pay</h2>
      <p class="zacht">Betalingen met Apple Pay komen vanzelf in LuCash. Staan je meldingen aan, dan krijg je na elke betaling een melding met wat je vandaag nog over hebt.</p>
      <details>
        <summary>Zo stel je het in</summary>
        <ol class="stappen">
          <li>Open Opdrachten, ga naar Automatisering en tik op de plus.</li>
          <li>Kies Transactie, vink je pas aan, kies Direct uitvoeren en tik op Volgende.</li>
          <li>Tik op "Maak nieuwe opdracht aan". Zoek bij "Zoek taken" op URL en kies "Haal inhoud van URL op".</li>
          <li>Tik op het woord URL en plak het adres. Tik op het pijltje en zet Methode op POST.</li>
          <li>Kies JSON en voeg drie velden van het soort Tekst toe: <b>code</b> (plak de code), <b>bedrag</b> (kies Invoer opdracht, tik erop en kies Bedrag) en <b>winkel</b> (kies Invoer opdracht, tik erop en kies Verkoper).</li>
          <li>Tik op het vinkje rechtsboven.</li>
        </ol>
        <button class="knop" data-actie="applepay-adres">Kopieer het adres</button>
        <button class="knop" data-actie="applepay-code">Kopieer de code</button>
      </details>
      <button class="knop" data-actie="applepay-haal">Betalingen nu ophalen</button>
      <button class="knop" data-actie="applepay-proef">Proefbetaling sturen</button>
    </section>`;
}

// Uitleg om een uitgave in te spreken via Siri. Dat gaat langs dezelfde weg als Apple Pay.
function siriKaart() {
  if (!MELDINGEN_SERVER || !koppelcode()) return '';
  return `
    <section class="kaart">
      <h2>Siri</h2>
      <p class="zacht">Zeg "Hé Siri, LuCash uitgave" en daarna bijvoorbeeld "4,50 koffie". De uitgave staat erin zonder dat je de app opent.</p>
      <details>
        <summary>Zo stel je het in</summary>
        <ol class="stappen">
          <li>Open Opdrachten, ga naar het tabblad Opdrachten en tik op de plus.</li>
          <li>Zoek de taak "Vraag om invoer" en voeg hem toe. Typ als vraag: Wat heb je uitgegeven?</li>
          <li>Zoek de taak "Haal inhoud van URL op" en voeg hem toe. Plak het adres, zet Methode op POST en kies JSON.</li>
          <li>Voeg twee velden van het soort Tekst toe: <b>code</b> (plak de code) en <b>regel</b> (kies de variabele Gevraagde invoer).</li>
          <li>Tik bovenaan op de naam en noem de opdracht <b>LuCash uitgave</b>. Tik op het vinkje.</li>
        </ol>
        <button class="knop" data-actie="applepay-adres">Kopieer het adres</button>
        <button class="knop" data-actie="applepay-code">Kopieer de code</button>
      </details>
    </section>`;
}

// Doet alsof er een betaling van 1,23 euro binnenkomt, om de koppeling te
// testen zonder echt te betalen. Sluit de app direct daarna: de melding komt
// alleen als de app niet in beeld is.
async function stuurProefbetaling() {
  try {
    await vraagServer('/betaling', { code: koppelcode(), bedrag: '1,23', winkel: 'Proefbetaling' });
    toonMelding('Proefbetaling verstuurd. Sluit de app nu om de melding te zien.');
  } catch (fout) {
    toonMelding('De proefbetaling is niet gelukt. Probeer het opnieuw met internet aan.', 'fout');
  }
}

async function kopieer(tekst, wat) {
  try {
    await navigator.clipboard.writeText(tekst);
    toonMelding(wat + ' gekopieerd.');
  } catch (fout) {
    prompt('Kopieer deze tekst:', tekst);
  }
}

// Haalt betalingen op die via Apple Pay zijn binnengekomen en zet ze bij je uitgaven.
// Met hardop = true krijg je ook een melding als er niets nieuws is.
let bezigMetOphalen = false;

async function haalBetalingenOp(hardop) {
  const code = koppelcode();
  if (!code || !MELDINGEN_SERVER || bezigMetOphalen) return;
  bezigMetOphalen = true;
  try {
    const uitkomst = await vraagServer('/betalingen', { code: code });
    const betalingen = Array.isArray(uitkomst.betalingen) ? uitkomst.betalingen : [];
    let aantal = 0;
    for (const betaling of betalingen) {
      const bedrag = Math.round(Number(betaling.bedrag));
      const datum = isDatum(betaling.datum) ? betaling.datum : vandaag();
      if (!(bedrag > 0)) continue;
      const periode = data.periodes.find(p => p.start <= datum && datum <= p.eind);
      data.uitgaven.push({
        id: nieuwId(),
        periodeId: periode ? periode.id : null,
        datum: datum,
        bedrag: bedrag,
        omschrijving: String(betaling.winkel || 'Apple Pay').slice(0, 60),
        categorie: categorieVoor(String(betaling.winkel || ''))
      });
      aantal += 1;
    }
    if (aantal) {
      bewaar();
      if (!dialoog.open) teken();
      toonMelding(aantal === 1 ? '1 betaling met Apple Pay toegevoegd.' : aantal + ' betalingen met Apple Pay toegevoegd.');
    } else if (hardop) {
      toonMelding('Er zijn geen nieuwe betalingen.');
    }
  } catch (fout) {
    if (hardop) toonMelding('Ophalen is niet gelukt. Probeer het opnieuw met internet aan.', 'fout');
  } finally {
    bezigMetOphalen = false;
  }
}


/* ---------- Jouw code bij de verzender ----------
   Elk toestel met LuCash krijgt vanzelf een eigen code. Daarmee weet de
   verzender welke betalingen, planning en back-up bij jou horen. */

const GEHEIM_VLAG = 'lucash-geheim';

function willekeurig(aantalBytes) {
  const bytes = crypto.getRandomValues(new Uint8Array(aantalBytes));
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

function onthouden(naam) {
  try {
    return localStorage.getItem(naam) || '';
  } catch (fout) {
    return '';
  }
}

// Maakt de code aan als die er nog niet is, en meldt hem bij de verzender.
async function zorgVoorCode() {
  if (!MELDINGEN_SERVER) return '';
  try {
    let code = koppelcode();
    if (!code) {
      code = willekeurig(16);
      await meldKoppelingAan(code);
      localStorage.setItem(KOPPEL_VLAG, code);
    } else {
      await meldKoppelingAan(code);
    }
    // De sleutel waarmee je back-up wordt versleuteld. Die verlaat je toestel niet.
    if (!onthouden(GEHEIM_VLAG)) localStorage.setItem(GEHEIM_VLAG, willekeurig(16));
    schrijfStand();
  } catch (fout) {
    // Geen internet: bij de volgende start proberen we het opnieuw.
  }
  return koppelcode();
}


/* ---------- Agenda en planning ----------
   De verzender leest je agenda en geeft je werkdiensten van de komende twee
   weken door. Een afspraak telt als dienst als het woord "werk" erin staat. */

const PLANNING_VLAG = 'lucash-planning';

// De planning zoals die het laatst is opgehaald. Niets betekent: geen agenda gekoppeld.
function planning() {
  try {
    const lijst = JSON.parse(localStorage.getItem(PLANNING_VLAG) || 'null');
    return Array.isArray(lijst) ? lijst : null;
  } catch (fout) {
    return null;
  }
}

// Zoekt bij de naam van een afspraak de baan die erbij hoort.
// Eerst op het woord dat je bij Admin hebt ingevuld, daarna op de naam van de baan.
function baanVoorTitel(titel) {
  const tekst = String(titel || '').toLowerCase();
  for (const baan of data.banen) {
    if (baan.agenda && tekst.includes(baan.agenda.toLowerCase())) return baan;
  }
  const woorden = tekst.split(/[^a-z0-9à-ÿ]+/).filter(w => w.length >= 4 && !w.startsWith('werk'));
  for (const baan of data.banen) {
    const naam = baan.naam.toLowerCase();
    if (woorden.some(w => naam.includes(w) || w.includes(naam))) return baan;
  }
  return null;
}

function komendeDiensten() {
  const nu = Date.now();
  return (planning() || []).filter(d => Math.max(d.eind, d.start + 3600000) > nu);
}

// De kaart met je geplande diensten. Met alleenVandaag = true alleen die van vandaag.
// Met soort = 'werk' of 'stage' zie je alleen die afspraken.
function planningKaart(alleenVandaag, soort) {
  if (!planning()) return '';
  let lijst = komendeDiensten().filter(d => !isSchool(d.titel));
  if (soort === 'werk') lijst = lijst.filter(d => !isStage(d.titel));
  if (soort === 'stage') lijst = lijst.filter(d => isStage(d.titel));
  if (alleenVandaag) lijst = lijst.filter(d => datumTekst(new Date(d.start)) === vandaag());
  if (!lijst.length) {
    return (alleenVandaag || soort === 'stage') ? '' : `
      <section class="kaart">
        <h2>Planning uit je agenda</h2>
        <p class="leeg">Geen diensten gevonden in de komende twee weken.</p>
      </section>`;
  }

  let html = `<section class="kaart"><h2>Planning uit je agenda</h2><ul class="lijst">`;
  for (const dienst of lijst) {
    const begin = new Date(dienst.start);
    const baan = baanVoorTitel(dienst.titel);
    const isVandaag = datumTekst(begin) === vandaag();
    const tijden = tijdTekst(begin) + (dienst.eind > dienst.start ? ' tot ' + tijdTekst(new Date(dienst.eind)) : '');
    html += `
      <li><div class="regel">
        <span class="links">
          <span class="naam">${veilig(isStage(dienst.titel) ? 'Stage' : (baan ? baan.naam : dienst.titel))}</span>
          <span class="zacht">${veilig(datumLang(datumTekst(begin)))}, ${tijden}</span>
        </span>
        ${isVandaag && !data.klok ? `<button class="knop-klein" data-actie="klok-in-plan" data-id="${dienst.start}">Inklokken</button>` : ''}
      </div></li>`;
  }
  return html + `</ul></section>`;
}

// Inklokken vanaf een geplande dienst.
function klokInPlan(start) {
  const dienst = (planning() || []).find(d => String(d.start) === String(start));
  if (dienst && isStage(dienst.titel)) {
    klokInStage();
    return;
  }
  const baan = dienst ? baanVoorTitel(dienst.titel) : null;
  if (!baan) {
    toonMelding('Ik herken de baan niet. Vul bij Admin in hoe deze baan in je agenda heet.', 'let-op');
    return;
  }
  data.klok = { baanId: baan.id, start: new Date().toISOString() };
  bewaar();
  teken();
  toonMelding('Ingeklokt bij ' + baan.naam + '.');
}

// Haalt de planning op bij de verzender. Met vers = true leest die de agenda eerst opnieuw.
async function haalPlanningOp(vers) {
  const code = koppelcode();
  if (!code || !MELDINGEN_SERVER) return;
  try {
    const uitkomst = await vraagServer('/planning', { code: code, vers: Boolean(vers) });
    if (uitkomst.gekoppeld) {
      localStorage.setItem(PLANNING_VLAG, JSON.stringify(uitkomst.planning || []));
    } else {
      localStorage.removeItem(PLANNING_VLAG);
    }
    if (!dialoog.open && ['uren', 'vandaag', 'instellingen', 'school', 'meer'].includes(beeld.tab)) teken();
    schrijfStand();
    planHerinneringen();
    if (vers) toonMelding('De planning is ververst.');
  } catch (fout) {
    if (vers) toonMelding('Verversen is niet gelukt. Probeer het opnieuw met internet aan.', 'fout');
  }
}

async function koppelAgenda() {
  const link = prompt('Plak hier de link van je agenda. Hij begint met webcal:// of https://');
  if (!link) return;
  try {
    const uitkomst = await vraagServer('/agenda', { code: koppelcode(), link: link.trim() });
    localStorage.setItem(PLANNING_VLAG, JSON.stringify(uitkomst.planning || []));
    teken();
    const aantal = (uitkomst.planning || []).length;
    toonMelding('Agenda gekoppeld: ' + (aantal === 1 ? '1 dienst' : aantal + ' diensten') + ' gevonden.');
  } catch (fout) {
    toonMelding(fout.message || 'De agenda koppelen is niet gelukt.', 'fout');
  }
}

async function ontkoppelAgenda() {
  localStorage.removeItem(PLANNING_VLAG);
  teken();
  try {
    await vraagServer('/agenda', { code: koppelcode(), link: '' });
  } catch (fout) {
    // Lukt dit niet, dan proberen we het de volgende keer opnieuw.
  }
  toonMelding('De agenda is ontkoppeld.');
}

function agendaKaart() {
  if (!MELDINGEN_SERVER || !koppelcode()) return '';
  const lijst = planning();
  if (lijst) {
    const aantal = komendeDiensten().length;
    return `
      <section class="kaart">
        <h2>Agenda</h2>
        <p class="zacht">Je agenda is gekoppeld: ${aantal === 1 ? '1 dienst' : aantal + ' diensten'} in de komende twee weken. Je planning staat bij Uren, en toetsen en deadlines bij School. Staan je meldingen aan, dan krijg je bij het begin van een dienst een herinnering om in te klokken.</p>
        <p class="zacht">Een afspraak telt mee als het woord "werken" of "stage" erin staat. Afspraken met "toets", "tentamen", "examen", "deadline", "inleveren" of "presentatie" komen bij School. Bij Admin vul je per baan in hoe die in je agenda heet.</p>
        <button class="knop" data-actie="agenda-vers">Planning verversen</button>
        <button class="knop gevaar" data-actie="agenda-uit">Agenda ontkoppelen</button>
      </section>`;
  }
  return `
    <section class="kaart">
      <h2>Agenda</h2>
      <p class="zacht">Koppel je agenda en je werkdiensten komen als planning in LuCash, met een herinnering om in te klokken als je dienst begint.</p>
      <details>
        <summary>Zo haal je de link op</summary>
        <p class="zacht">Je diensten moeten in je Google Agenda staan (in de app Agenda onder het kopje Gmail). Een agenda onder "Op mijn iPhone" kan niet gekoppeld worden.</p>
        <ol class="stappen">
          <li>Ga op een computer naar calendar.google.com en log in.</li>
          <li>Klik rechtsboven op het tandwiel en kies Instellingen.</li>
          <li>Klik links onder "Instellingen voor mijn agenda's" op je eigen agenda.</li>
          <li>Scrol naar "Agenda integreren" en kopieer het <b>geheime adres in iCal-indeling</b>.</li>
          <li>Stuur de link naar je telefoon, kopieer hem daar en tik op de knop hieronder.</li>
        </ol>
        <p class="zacht">Behandel de link als een wachtwoord: wie hem heeft, kan je agenda lezen.</p>
      </details>
      <button class="knop hoofd" data-actie="agenda-aan">Agendalink plakken</button>
    </section>`;
}


/* ---------- Automatische back-up ----------
   Na elke wijziging gaat er een versleutelde kopie van je gegevens naar de
   verzender. De sleutel blijft op je toestel en zit in je herstelcode. Zonder
   die code kan niemand de kopie lezen, ook de verzender niet. */

const BACKUP_UIT = 'lucash-backup-uit';
const BACKUP_TIJD = 'lucash-backup-tijd';

function hexNaarBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return bytes;
}

function bytesNaarBase64(bytes) {
  let tekst = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    tekst += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  }
  return btoa(tekst);
}

function base64NaarBytes(tekst) {
  return Uint8Array.from(atob(tekst), teken => teken.charCodeAt(0));
}

function sleutelVan(geheim) {
  return crypto.subtle.importKey('raw', hexNaarBytes(geheim), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function versleutel(tekst, geheim) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const geheimschrift = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv }, await sleutelVan(geheim), new TextEncoder().encode(tekst)));
  const alles = new Uint8Array(iv.length + geheimschrift.length);
  alles.set(iv);
  alles.set(geheimschrift, iv.length);
  return bytesNaarBase64(alles);
}

async function ontsleutel(inhoud, geheim) {
  const alles = base64NaarBytes(inhoud);
  const tekst = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: alles.subarray(0, 12) }, await sleutelVan(geheim), alles.subarray(12));
  return new TextDecoder().decode(tekst);
}

function backupAan() {
  return Boolean(MELDINGEN_SERVER && koppelcode() && onthouden(GEHEIM_VLAG) && !onthouden(BACKUP_UIT));
}

// Wacht even na een wijziging, zodat een reeks wijzigingen als een kopie gaat.
let backupKlok = null;

function planBackup() {
  if (!backupAan()) return;
  clearTimeout(backupKlok);
  backupKlok = setTimeout(stuurBackup, 15000);
}

async function stuurBackup() {
  clearTimeout(backupKlok);
  backupKlok = null;
  if (!backupAan()) return false;
  try {
    const tijd = data.gewijzigd || Date.now();
    const inhoud = await versleutel(JSON.stringify(data), onthouden(GEHEIM_VLAG));
    await vraagServer('/backup', { code: koppelcode(), tijd: tijd, inhoud: inhoud });
    localStorage.setItem(BACKUP_TIJD, String(tijd));
    return true;
  } catch (fout) {
    return false;
  }
}

// Vervangt alles in de app door de kopie bij de verzender.
async function haalBackupTerug() {
  const uitkomst = await vraagServer('/herstel', { code: koppelcode() });
  if (!uitkomst.inhoud) return false;
  const gegevens = vulAan(JSON.parse(await ontsleutel(uitkomst.inhoud, onthouden(GEHEIM_VLAG))));
  data = gegevens;
  localStorage.setItem(SLEUTEL, JSON.stringify(data));
  localStorage.setItem(BACKUP_TIJD, String(uitkomst.tijd));
  schrijfStand();
  teken();
  return true;
}

// Bij het opstarten: staat er een nieuwere kopie klaar (van een ander toestel
// met dezelfde herstelcode), dan vraagt de app of je die wilt ophalen.
async function controleerBackup() {
  if (!backupAan()) return;
  try {
    const uitkomst = await vraagServer('/herstel', { code: koppelcode(), alleenTijd: true });
    const lokaal = data.gewijzigd || 0;
    if (uitkomst.tijd > lokaal && String(uitkomst.tijd) !== onthouden(BACKUP_TIJD)) {
      if (confirm('Er staat een nieuwere versie van je gegevens klaar, van een ander toestel. Wil je die ophalen? Wat nu op dit toestel staat wordt vervangen.')) {
        await haalBackupTerug();
        toonMelding('Je gegevens zijn bijgewerkt.');
      }
    } else if (!uitkomst.tijd || lokaal > uitkomst.tijd) {
      await stuurBackup();
      if (beeld.tab === 'instellingen' && !dialoog.open) teken();
    }
  } catch (fout) {
    // Geen internet: de volgende keer opnieuw.
  }
}

// Zet de gegevens van een ander toestel (of van voor een herinstallatie) terug.
async function herstelMetCode() {
  const invoer = (prompt('Plak hier je herstelcode.') || '').replace(/\s+/g, '').toLowerCase();
  if (!invoer) return;
  if (!/^[0-9a-f]{64}$/.test(invoer)) {
    toonMelding('Dit is geen geldige herstelcode. Hij bestaat uit 64 tekens.', 'fout');
    return;
  }
  if (!confirm('Hiermee vervang je alles wat nu in de app staat door je back-up. Doorgaan?')) return;

  const oudeCode = koppelcode();
  const oudGeheim = onthouden(GEHEIM_VLAG);
  localStorage.setItem(KOPPEL_VLAG, invoer.slice(0, 32));
  localStorage.setItem(GEHEIM_VLAG, invoer.slice(32));
  try {
    if (!(await haalBackupTerug())) throw new Error('leeg');
    meldKoppelingAan(koppelcode()).catch(() => {});
    haalPlanningOp(false);
    toonMelding('Je gegevens zijn teruggezet.');
  } catch (fout) {
    // Niet gelukt: zet de code van dit toestel terug.
    if (oudeCode) localStorage.setItem(KOPPEL_VLAG, oudeCode); else localStorage.removeItem(KOPPEL_VLAG);
    if (oudGeheim) localStorage.setItem(GEHEIM_VLAG, oudGeheim); else localStorage.removeItem(GEHEIM_VLAG);
    toonMelding('Met deze herstelcode is geen back-up gevonden.', 'fout');
  }
  schrijfStand();
}

async function zetBackupAanOfUit(aan) {
  if (aan) {
    localStorage.removeItem(BACKUP_UIT);
    await stuurBackup();
    teken();
    toonMelding('De automatische back-up staat aan.');
    return;
  }
  localStorage.setItem(BACKUP_UIT, '1');
  localStorage.removeItem(BACKUP_TIJD);
  teken();
  try {
    await vraagServer('/herstel', { code: koppelcode(), wissen: true });
  } catch (fout) {
    // Lukt het wissen niet, dan blijft de laatste kopie staan tot je de back-up weer aanzet.
  }
  toonMelding('De automatische back-up staat uit en de kopie is gewist.');
}

function backupKaart() {
  let automatisch = '';
  if (MELDINGEN_SERVER && koppelcode() && onthouden(GEHEIM_VLAG)) {
    if (onthouden(BACKUP_UIT)) {
      automatisch = `
        <p class="zacht">De automatische back-up staat uit. Je gegevens staan alleen op dit toestel.</p>
        <button class="knop" data-actie="backup-aan">Automatische back-up aanzetten</button>`;
    } else {
      const tijd = Number(onthouden(BACKUP_TIJD));
      const wanneer = tijd
        ? new Date(tijd).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
        : 'nog niet gemaakt';
      automatisch = `
        <p class="zacht">Na elke wijziging wordt een versleutelde kopie bewaard bij de verzender. Laatste kopie: ${veilig(wanneer)}.</p>
        <p class="zacht">Bewaar je herstelcode op een veilige plek, bijvoorbeeld in Notities of Wachtwoorden. Alleen met die code haal je je gegevens terug op een nieuw toestel of na het opnieuw installeren.</p>
        <button class="knop hoofd" data-actie="backup-code">Kopieer mijn herstelcode</button>
        <button class="knop gevaar" data-actie="backup-uit">Automatische back-up uitzetten</button>`;
    }
    automatisch += `<button class="knop" data-actie="backup-herstel">Gegevens terughalen met herstelcode</button>`;
  } else {
    automatisch = `<p class="zacht">Je gegevens staan alleen op dit toestel.</p>`;
  }
  return `
    <section class="kaart">
      <h2>Back-up</h2>
      ${automatisch}
      <details>
        <summary>Back-up als bestand</summary>
        <p class="zacht">Bewaar je gegevens als bestand, bijvoorbeeld in Bestanden of in je mail.</p>
        <button class="knop" data-actie="backup-maken">Back-up bewaren</button>
        <button class="knop" data-actie="backup-kiezen">Back-up terugzetten</button>
        <input type="file" id="backup-bestand" accept="application/json,.json" hidden>
      </details>
    </section>`;
}


/* ---------- Meldingen op je telefoon ---------- */

// De verzender van de meldingen (zie projecten/lucash-meldingen in het Mainframe).
// Beide waarden komen uit het script scripts/lucash_meldingen_deploy.py.
// De sleutel is de publieke helft en mag gewoon in de code staan.
const MELDINGEN_SERVER = 'https://lucash-meldingen.goselinklucas.workers.dev';
const MELDINGEN_SLEUTEL = 'BKD40S-hY0Vgv4QIkoD0aYyaQuUI9La4YQ5t4BGCBfO3aEfuhCKulBKBeX_wQyfKu_iMr0i2JAjt-Of8aSr5Ot0';

// Hier onthoudt de app op dit toestel of de meldingen aan staan.
const MELDINGEN_VLAG = 'lucash-meldingen';

function meldingenAan() {
  try {
    return Boolean(localStorage.getItem(MELDINGEN_VLAG));
  } catch (fout) {
    return false;
  }
}

function sleutelAlsBytes(tekst) {
  const base64 = (tekst + '='.repeat((4 - tekst.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), teken => teken.charCodeAt(0));
}

async function vraagVerzender(pad, adres) {
  const reactie = await fetch(MELDINGEN_SERVER + pad, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: adres })
  });
  const uitkomst = await reactie.json().catch(() => ({}));
  if (!reactie.ok || uitkomst.ok === false) throw new Error(uitkomst.fout || 'De verzender gaf een fout');
  return uitkomst;
}

async function zetMeldingenAan() {
  try {
    // Dit toont de vraag van je iPhone of LuCash meldingen mag sturen.
    const toestemming = await Notification.requestPermission();
    if (toestemming !== 'granted') {
      toonMelding('Je hebt meldingen niet toegestaan. Zet ze aan bij Instellingen, Meldingen, LuCash.', 'let-op');
      return;
    }
    const werker = await navigator.serviceWorker.ready;
    const abonnement = await werker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: sleutelAlsBytes(MELDINGEN_SLEUTEL)
    });
    await vraagVerzender('/aanmelden', abonnement.endpoint);
    localStorage.setItem(MELDINGEN_VLAG, abonnement.endpoint);
    if (koppelcode()) meldKoppelingAan(koppelcode()).catch(() => {});
    teken();
    toonMelding('Meldingen staan aan.');
  } catch (fout) {
    toonMelding('Aanzetten is niet gelukt. Probeer het opnieuw met internet aan.', 'fout');
  }
}

async function zetMeldingenUit() {
  const adres = localStorage.getItem(MELDINGEN_VLAG);
  localStorage.removeItem(MELDINGEN_VLAG);
  teken();
  try {
    const werker = await navigator.serviceWorker.ready;
    const abonnement = await werker.pushManager.getSubscription();
    if (abonnement) await abonnement.unsubscribe();
    if (adres) await vraagVerzender('/afmelden', adres);
    if (koppelcode()) await meldKoppelingAan(koppelcode());
  } catch (fout) {
    // Lukt afmelden niet, dan ruimt de verzender het later zelf op.
  }
  toonMelding('Meldingen staan uit.');
}

async function stuurTestmelding() {
  try {
    await vraagVerzender('/test', localStorage.getItem(MELDINGEN_VLAG));
    toonMelding('Testmelding verstuurd. Sluit de app om hem te zien binnenkomen.');
  } catch (fout) {
    toonMelding('De testmelding is niet gelukt. Zet de meldingen uit en weer aan.', 'fout');
  }
}


/* ---------- 8. Opstarten en klikken afhandelen ---------- */

function schuifMaand(stap) {
  const d = naarDatum(beeld.maand + '-01');
  d.setMonth(d.getMonth() + stap);
  beeld.maand = datumTekst(d).slice(0, 7);
  teken();
}

// Elke knop in het scherm heeft een data-actie. Hier staat wat die doet.
const ACTIES = {
  'uitgave-nieuw': () => vensterUitgave(),
  'uitgave-wijzig': id => vensterUitgave(id),
  'periode-nieuw': () => vensterPeriode(),
  'periode-open': id => { beeld.periodeId = id; beeld.week = null; teken(); window.scrollTo(0, 0); },
  'periode-sluit': () => { beeld.periodeId = null; teken(); window.scrollTo(0, 0); },
  'week-open': maandag => { beeld.week = maandag; teken(); window.scrollTo(0, 0); },
  'week-sluit': () => { beeld.week = null; teken(); window.scrollTo(0, 0); },
  'uitgave-op-dag': (datum, extra) => vensterUitgave(null, datum, extra.periode),
  'periode-wijzig': id => vensterPeriode(id),
  'dienst-nieuw': () => vensterDienst(),
  'dienst-wijzig': id => vensterDienst(id),
  'baan-nieuw': () => vensterBaan(),
  'baan-wijzig': id => vensterBaan(id),
  'maand-terug': () => schuifMaand(-1),
  'maand-verder': () => schuifMaand(1),
  'backup-maken': () => maakBackup(),
  'backup-kiezen': () => document.getElementById('backup-bestand').click(),
  'melding-aan': () => zetMeldingenAan(),
  'melding-uit': () => zetMeldingenUit(),
  'melding-test': () => stuurTestmelding(),
  'snel': () => vensterSnel(),
  'dag-open': () => openDag(),
  'klok-in': () => klokIn(),
  'klok-uit': () => klokUit(),
  'klok-stop': () => klokStop(),
  'applepay-adres': () => kopieer(MELDINGEN_SERVER + '/betaling', 'Het adres is'),
  'applepay-code': () => kopieer(koppelcode(), 'De code is'),
  'applepay-haal': () => haalBetalingenOp(true),
  'applepay-proef': () => stuurProefbetaling(),
  'klok-in-plan': start => klokInPlan(start),
  'agenda-aan': () => koppelAgenda(),
  'agenda-uit': () => ontkoppelAgenda(),
  'agenda-vers': () => haalPlanningOp(true),
  'backup-code': () => kopieer(koppelcode() + onthouden(GEHEIM_VLAG), 'Je herstelcode is'),
  'backup-herstel': () => herstelMetCode(),
  'backup-aan': () => zetBackupAanOfUit(true),
  'backup-uit': () => zetBackupAanOfUit(false),
  'inzicht-terug': () => schuifInzicht(-1),
  'inzicht-verder': () => schuifInzicht(1),
  'doel-nieuw': () => vensterSpaardoel(),
  'doel-wijzig': id => vensterSpaardoel(id),
  'notitie-nieuw': () => vensterNotitie(),
  'notitie-wijzig': id => vensterNotitie(id),
  'soort-werk': () => { beeld.urenSoort = 'werk'; teken(); },
  'soort-stage': () => { beeld.urenSoort = 'stage'; teken(); },
  'stage-nieuw': () => vensterStage(),
  'stage-wijzig': id => vensterStage(id),
  'stage-doel': () => vensterStageDoel(),
  'klok-in-stage': () => klokInStage(),
  'zoek': () => vensterZoek(),
  'inkomst-nieuw': () => vensterInkomst(),
  'inkomst-wijzig': id => vensterInkomst(id),
  'contant-bij': () => vensterContantBij(),
  'contant-zet': () => vensterContantZet(),
  'leerdoel-nieuw': () => vensterLeerdoel(),
  'leerdoel-wijzig': id => vensterLeerdoel(id),
  'verslag-nu': () => vensterVerslag(),
  'verslag-wijzig': id => vensterVerslag(id),
  'slot-zet': () => vensterPincode(),
  'slot-faceid': () => wisselFaceId(),
  'slot-weg': () => verwijderSlot(),
  'scherm': naam => toonScherm(naam),
  'periode-open-vanaf-start': id => { beeld.tab = 'uitgaven'; beeld.periodeId = id; beeld.week = null; teken(); window.scrollTo(0, 0); },
  'taak-nieuw': () => vensterTaak(),
  'taak-wijzig': id => vensterTaak(id),
  'taak-vink': id => vinkTaak(id),
  'taken-opruimen': () => ruimTakenOp(),
  'verloop-nieuw': () => vensterVerloop(),
  'verloop-wijzig': id => vensterVerloop(id),
  'certificaat-nieuw': () => vensterVerloop(null, 'certificaat'),
  'wens-nieuw': () => vensterWens(),
  'wens-wijzig': id => vensterWens(id),
  'wens-doel': id => wensNaarSpaardoel(id),
  'toets-nieuw': () => vensterToets(),
  'toets-wijzig': id => vensterToets(id),
  'brandweer-nieuw': () => vensterBrandweer(),
  'brandweer-wijzig': id => vensterBrandweer(id),
  'brandweer-pdf': () => deelBestand(brandweerLogboek(beeld.jaar), 'logboek-brandweer-' + beeld.jaar + '.pdf', 'application/pdf'),
  'jaar-terug': () => schuifJaar(-1),
  'jaar-verder': () => schuifJaar(1),
  'klant-nieuw': () => vensterKlant(),
  'klant-wijzig': id => vensterKlant(id),
  'opdracht-nieuw': () => vensterOpdracht(),
  'opdracht-wijzig': id => vensterOpdracht(id),
  'project-nieuw': () => vensterProject(),
  'project-wijzig': id => vensterProject(id),
  'project-start': id => startProjectKlok(id),
  'project-stop': () => stopProjectKlok(true),
  'project-weg': () => stopProjectKlok(false),
  'projecturen-nieuw': id => vensterProjectUren(null, id),
  'projecturen-wijzig': id => vensterProjectUren(id),
  'categorie-nieuw': () => vensterCategorie(),
  'categorie-wijzig': id => vensterCategorie(id),
  'tegoed-nieuw': () => vensterTegoed(),
  'tegoed-wijzig': id => vensterTegoed(id),
  'loon-wijzig': sleutel => vensterLoon(sleutel),
  'stage-pdf': () => deelBestand(stageUrenlijst(), 'urenlijst-stage-' + vandaag() + '.pdf', 'application/pdf'),
  'uren-pdf': () => deelBestand(werkUrenlijst(beeld.maand), 'urenlijst-' + beeld.maand + '.pdf', 'application/pdf')
};

scherm.addEventListener('click', gebeurtenis => {
  const knop = gebeurtenis.target.closest('[data-actie]');
  if (knop && ACTIES[knop.dataset.actie]) ACTIES[knop.dataset.actie](knop.dataset.id, knop.dataset);
});

scherm.addEventListener('change', gebeurtenis => {
  if (gebeurtenis.target.id === 'backup-bestand' && gebeurtenis.target.files[0]) {
    zetBackupTerug(gebeurtenis.target.files[0]);
    gebeurtenis.target.value = '';
  }
});

document.querySelector('.tabs').addEventListener('click', gebeurtenis => {
  const knop = gebeurtenis.target.closest('[data-tab]');
  if (!knop) return;
  // Nog een keer op Uitgaven tikken brengt je terug naar alle periodes.
  if (beeld.tab === knop.dataset.tab) { beeld.periodeId = null; beeld.week = null; }
  beeld.tab = knop.dataset.tab;
  teken();
  window.scrollTo(0, 0);
});

// Tik naast het invulvenster om het te sluiten.
dialoog.addEventListener('click', gebeurtenis => {
  if (gebeurtenis.target === dialoog) dialoog.close();
});

// Om middernacht begint een nieuwe dag: ververs als je de app weer opent.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    // Ga je de app uit terwijl er nog een kopie klaarstaat, stuur hem dan nu.
    if (backupKlok) stuurBackup();
    return;
  }
  vernieuwPeriodes();
  if (!dialoog.open) teken();
  haalBetalingenOp(false);
  haalPlanningOp(false);
});

// De plusknop rechtsonder: snel een uitgave toevoegen, vanaf elk scherm.
document.getElementById('plus').addEventListener('click', () => vensterSnel());

// Ben je ingeklokt, dan loopt de teller op het scherm mee.
setInterval(() => {
  if (data.klok && !document.hidden && !dialoog.open && (beeld.tab === 'uren' || beeld.tab === 'vandaag')) teken();
  if (data.projectKlok && !document.hidden && !dialoog.open && beeld.tab === 'project') teken();
}, 30000);

// Tik je op een melding terwijl de app al open staat, dan stuurt de
// service worker door waar je heen moet.
function gaNaar(doel) {
  const naam = schermVoor(doel);
  if (naam) toonScherm(naam);
}

// Welk scherm hoort bij het doel van een melding, bijvoorbeeld '#taken'.
function schermVoor(doel) {
  const naam = String(doel || '').replace('#', '');
  if (naam === 'dag') return 'vandaag';
  if (naam === 'week') return 'inzicht';
  return TITELS[naam] ? naam : '';
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', gebeurtenis => {
    if (gebeurtenis.data && gebeurtenis.data.naar) gaNaar(gebeurtenis.data.naar);
  });
}

// Zorgt dat de app ook zonder internet opent (zie sw.js).
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Tik je op de zondagmelding, dan opent de app meteen bij het weekoverzicht.
if (schermVoor(location.hash)) {
  beeld.tab = schermVoor(location.hash);
  history.replaceState(null, '', location.pathname);
}

vernieuwPeriodes();
teken();
toonSlot();
schrijfStand();

// Zodra de code bij de verzender bekend is: betalingen en planning ophalen
// en kijken of de back-up bij is.
zorgVoorCode().then(code => {
  if (!code) return;
  if (beeld.tab === 'instellingen' && !dialoog.open) teken();
  haalBetalingenOp(false);
  haalPlanningOp(false);
  controleerBackup();
  stuurHerinneringen();
});
