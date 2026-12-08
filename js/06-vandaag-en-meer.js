'use strict';

/* LuCash, deel 6 van 10: Het startscherm Vandaag en het menu Meer. */


/* =========================================================================
   De onderdelen onder Vandaag en Meer
   ========================================================================= */

/* ---------- Schermen en hulpjes ---------- */

// Van elk scherm buiten de vier hoofdtabbladen: de functie die het tekent.
function extraSchermen() {
  return {
    vandaag: tekenVandaag, instellingen: tekenInstellingen, taken: tekenTaken, verloop: tekenVerloop,
    wensen: tekenWensen, school: tekenSchool, brandweer: tekenBrandweer, klanten: tekenKlanten, project: tekenProjecten,
    categorieen: tekenCategorieen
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
      ${staatAan('taken')
        ? `<button data-actie="taak-nieuw"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg>Taak</button>`
        : `<button data-actie="scherm" data-id="inzicht"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V11"/><path d="M10 20V5"/><path d="M16 20v-7"/><path d="M21 20H3"/></svg>Inzicht</button>`}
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

  html = welkomKaart() + html + volgendeDienstKaart()
    + (staatAan('taken') ? takenKort() : '') + (staatAan('school') ? schoolKort() : '') + (staatAan('verloop') ? verloopKort() : '');

  // Daaronder: je uitgaven en uren van vandaag, zoals op het oude scherm Jouw dag.
  return html + tekenDag();
}

// Voor wie net begint: drie stappen, met een vinkje bij wat al gedaan is.
// De kaart verdwijnt als alles gedaan is of als je hem wegtikt.
function welkomKaart() {
  if (data.welkomWeg) return '';
  const stappen = [
    { klaar: data.periodes.length > 0, naam: 'Maak een periode', uitleg: 'Kies een begin, een einde en wat je in die tijd wilt uitgeven.', actie: 'periode-nieuw', id: '' },
    { klaar: data.banen.some(b => b.uurloon !== 600) || data.diensten.length > 0, naam: 'Vul je uurloon in', uitleg: 'Bij Admin, zodat de app weet wat je verdient.', actie: 'scherm', id: 'admin' },
    { klaar: meldingenAan(), naam: 'Zet je meldingen aan', uitleg: 'Bij Instellingen, voor herinneringen en je weekoverzicht.', actie: 'scherm', id: 'instellingen' }
  ];
  if (stappen.every(stap => stap.klaar)) return '';
  return `
    <section class="kaart">
      <h2>Zo begin je</h2>
      <ul class="lijst">${stappen.map(stap => `
        <li><button class="regel" data-actie="${stap.actie}" data-id="${stap.id}">
          <span class="vink ${stap.klaar ? 'aan' : ''}" aria-hidden="true"></span>
          <span class="links" style="flex:1"><span class="naam">${stap.naam}</span><span class="zacht">${stap.klaar ? 'Gedaan' : stap.uitleg}</span></span>
        </button></li>`).join('')}</ul>
      <button class="knop-klein" data-actie="welkom-weg">Niet meer tonen</button>
    </section>`;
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

// De onderdelen die je bij Instellingen aan en uit kunt zetten.
const ONDERDELEN = [
  { id: 'taken', naam: 'Taken', uitleg: 'Dingen die je moet doen, met een herinnering' },
  { id: 'school', naam: 'School', uitleg: 'Toetsen, deadlines en cijfers' },
  { id: 'verloop', naam: 'Verloopdata', uitleg: 'Pas, certificaat, verzekering, abonnement' },
  { id: 'wensen', naam: 'Verlanglijst', uitleg: 'Wat je nog wilt kopen' },
  { id: 'brandweer', naam: 'Brandweer', uitleg: 'Oefeningen, uitrukken en certificaten' },
  { id: 'klanten', naam: 'Klanten', uitleg: 'Opdrachten en betalingen' },
  { id: 'project', naam: 'Projecturen', uitleg: 'Tijd voor je eigen project' }
];

function staatAan(onderdeel) {
  return !data.verborgen.includes(onderdeel);
}

function wisselOnderdeel(onderdeel) {
  if (staatAan(onderdeel)) data.verborgen.push(onderdeel);
  else data.verborgen = data.verborgen.filter(naam => naam !== onderdeel);
  bewaar();
  teken();
}

// Bij Instellingen: kies welke onderdelen je in de app wilt zien.
function onderdelenKaart() {
  return `
    <section class="kaart">
      <h2>Onderdelen</h2>
      <p class="zacht">Zet uit wat je niet gebruikt. Het verdwijnt dan uit het menu en van je startscherm. Wat je erin hebt gezet blijft bewaard; zet je het weer aan, dan staat het er weer.</p>
      <ul class="lijst">${ONDERDELEN.map(o => `
        <li><button class="regel" data-actie="onderdeel-wissel" data-id="${o.id}" aria-pressed="${staatAan(o.id)}">
          <span class="links"><span class="naam">${o.naam}</span><span class="zacht">${o.uitleg}</span></span>
          <span class="schakel ${staatAan(o.id) ? 'aan' : ''}"><span></span></span>
        </button></li>`).join('')}</ul>
    </section>`;
}

function tekenMeer() {
  const open = openTaken().length;
  const komend = schoolItems().filter(item => dagenTot(item.datum) >= 0).length;
  const bijna = data.verloop.filter(v => dagenTot(v.datum) <= (v.herinner || 30)).length;
  const wensen = data.wensen.filter(w => !w.gekocht).length;
  const dezeJaar = data.brandweer.filter(b => b.datum.slice(0, 4) === vandaag().slice(0, 4)).length;
  const lopend = data.opdrachten.filter(o => o.status !== 'betaald').length;
  const projectMinuten = data.projecturen.reduce((som, u) => som + u.minuten, 0);
  const standen = {
    taken: open ? open + ' open' : 'Niets open',
    school: komend ? komend + ' op de planning' : 'Toetsen en deadlines',
    verloop: bijna ? bijna + ' binnenkort' : (data.verloop.length ? 'Alles in orde' : 'Pas, certificaat, abonnement'),
    wensen: wensen ? wensen + (wensen === 1 ? ' wens' : ' wensen') : 'Wat je nog wilt kopen',
    brandweer: dezeJaar ? dezeJaar + ' keer dit jaar' : 'Oefeningen en uitrukken',
    klanten: lopend ? lopend + ' lopend' : 'Opdrachten en betalingen',
    project: projectMinuten ? urenTekst(projectMinuten) : 'Tijd voor je eigen project'
  };
  const metBudget = data.categorieen.filter(c => c.budget > 0).length;
  return `
    <div class="tegels">
      ${ONDERDELEN.filter(o => staatAan(o.id)).map(o => tegel(o.id, o.naam, standen[o.id])).join('')}
      ${tegel('categorieen', 'Categorieën', metBudget ? metBudget + ' met een budget' : 'Soorten en budgetten')}
      ${tegel('admin', 'Admin', 'Je banen en uurloon')}
      ${tegel('instellingen', 'Instellingen', 'Meldingen, agenda, back-up, slot')}
    </div>` + notitiesKaart();
}
