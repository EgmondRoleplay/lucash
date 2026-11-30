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
function beginGegevens() {
  const banen = ['Bootjesverhuur', 'Restaurant', 'Slagerij', 'Schoenenwinkel'];
  return {
    versie: 2,
    periodes: [],  // { id, naam, start, eind, totaal }
    uitgaven: [],  // { id, periodeId, datum, bedrag, omschrijving }
    banen: banen.map((naam, i) => ({ id: 'baan' + (i + 2), naam: naam, uurloon: 600, functie: '', plaats: '', notitie: '' })),
    diensten: [],  // { id, baanId, datum, start, eind, pauze, uurloon }
    klok: null     // { baanId, start } zolang je bent ingeklokt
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
  for (const naam of ['periodes', 'uitgaven', 'banen', 'diensten']) {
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

  // De klok loopt alleen als er een baan en een begintijd bij staan.
  if (!gegevens.klok || !gegevens.klok.baanId || !gegevens.klok.start) gegevens.klok = null;

  gegevens.versie = 2;
  return gegevens;
}

function bewaar() {
  try {
    localStorage.setItem(SLEUTEL, JSON.stringify(data));
    schrijfStand();
  } catch (fout) {
    toonMelding('Opslaan is niet gelukt. Maak een back-up via Meer.', 'fout');
  }
}

let data = laad();

// Wat er op dit moment in beeld is.
// periodeId is gevuld als je een periode hebt opengeklikt.
// week is de maandag van de week die je binnen die periode hebt opengeklikt.
const beeld = { tab: 'uitgaven', maand: '', periodeId: null, week: null };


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
    perDag[u.datum] = (perDag[u.datum] || 0) + u.bedrag;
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

const TITELS = { uitgaven: 'Uitgaven', uren: 'Uren', admin: 'Admin', meer: 'Meer', dag: 'Jouw dag' };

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
    knop.classList.toggle('actief', knop.dataset.tab === beeld.tab);
  }
  if (beeld.tab === 'uitgaven') scherm.innerHTML = week ? tekenWeek(open, week) : (open ? tekenPeriode(open) : tekenPeriodes());
  if (beeld.tab === 'uren') scherm.innerHTML = tekenUren();
  if (beeld.tab === 'admin') scherm.innerHTML = tekenAdmin();
  if (beeld.tab === 'meer') scherm.innerHTML = tekenMeer();
  if (beeld.tab === 'dag') scherm.innerHTML = tekenDag();
}

// Overzicht: elke periode is een mapje waar je op kunt tikken.
function tekenPeriodes() {
  let html = '';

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

  html += `<button class="knop hoofd" data-actie="periode-nieuw">Periode toevoegen</button>`;

  // Uitgaven uit een eerdere versie die bij geen enkele periode horen.
  const los = data.uitgaven.filter(u => !u.periodeId);
  if (los.length) {
    html += `<section class="kaart" style="margin-top:12px"><h2>Uitgaven zonder periode</h2><ul class="lijst">`;
    for (const u of los) {
      html += `<li><button class="regel" data-actie="uitgave-wijzig" data-id="${u.id}">
        <span class="links"><span class="naam">${veilig(u.omschrijving || 'Uitgave')}</span><span class="zacht">${datumKort(u.datum)}</span></span>
        <span class="rechts">${euro(u.bedrag)}</span>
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
      <div class="mapje-rij"><span>Spaarpot</span><strong class="${stand.spaarpot < 0 ? 'fout' : 'goed'}">${euro(stand.spaarpot)}</strong></div>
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
  const maand = beeld.maand;
  const maandNaam = naarDatum(maand + '-01').toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
  const diensten = data.diensten.filter(d => d.datum.slice(0, 7) === maand);
  const totaal = telOp(diensten);
  let html = klokKaart();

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
            <span class="zacht">${veilig(d.start)} tot ${veilig(d.eind)}${d.pauze ? ', ' + d.pauze + ' min pauze' : ''}</span>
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
    const uit = vanDag.reduce((som, u) => som + u.bedrag, 0);
    const over = max - uit;
    const deel = max > 0 ? Math.min(100, Math.round(uit / max * 100)) : 100;
    const naam = naarDatum(dag).toLocaleDateString('nl-NL', { weekday: 'long' });

    let regels = '';
    if (vanDag.length) {
      regels = `<ul class="lijst">` + vanDag.map(u => `
        <li><button class="regel" data-actie="uitgave-wijzig" data-id="${u.id}">
          <span class="links"><span class="naam">${veilig(u.omschrijving || 'Uitgave')}</span></span>
          <span class="rechts">${euro(u.bedrag)}</span>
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
  let html = `<section class="kaart"><h2>Mijn werk</h2>`;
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
    <p class="zacht" style="padding:0 4px">Tik op een baan om het uurloon, je functie, de plaats of een notitie aan te passen.</p>`;
  return html;
}

// Weekoverzicht: wat je deze week (maandag tot en met zondag) hebt uitgegeven en verdiend.
function weekKaart() {
  const week = dezeWeek();
  const inWeek = item => week.start <= item.datum && item.datum <= week.eind;
  const uitgegeven = data.uitgaven.filter(inWeek).reduce((som, u) => som + u.bedrag, 0);
  const gewerkt = telOp(data.diensten.filter(inWeek));
  return `
    <section class="kaart" id="weekoverzicht">
      <h2>Deze week, week ${weekNummer(week.start)}</h2>
      <div class="mapje-rij"><span>Uitgegeven</span><strong>${euro(uitgegeven)}</strong></div>
      <div class="mapje-rij"><span>Gewerkt</span><strong>${urenTekst(gewerkt.minuten)}</strong></div>
      <div class="mapje-rij"><span>Verdiend</span><strong>${euro(gewerkt.bedrag)}</strong></div>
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

function tekenMeer() {
  return `<button class="knop hoofd" data-actie="dag-open" style="margin-bottom:12px">Jouw dag invullen</button>`
    + weekKaart() + meldingenKaart() + applePayKaart() + `
    <section class="kaart">
      <h2>Back-up</h2>
      <p class="zacht">Je gegevens staan alleen op dit toestel. Bewaar af en toe een back-up, bijvoorbeeld in Bestanden of in je mail.</p>
      <button class="knop" data-actie="backup-maken">Back-up bewaren</button>
      <button class="knop" data-actie="backup-kiezen">Back-up terugzetten</button>
      <input type="file" id="backup-bestand" accept="application/json,.json" hidden>
    </section>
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

    const uitgave = bestaand || { id: nieuwId(), periodeId: periode.id };
    uitgave.bedrag = bedrag;
    uitgave.omschrijving = velden.omschrijving.trim();
    uitgave.datum = velden.datum;
    if (!bestaand) data.uitgaven.push(uitgave);

    return () => { if (periode) waarschuwBijDagmax(periode, voor); };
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
    <p class="hulp" id="per-dag"></p>`;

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
    <p class="hulp">Ligt de eindtijd voor de begintijd, dan telt de dienst door tot de volgende dag.</p>`;

  openVenster(html, velden => {
    const tijd = /^\d{2}:\d{2}$/;
    if (!baanVan(velden.baanId)) return 'Kies een baan.';
    if (!isDatum(velden.datum)) return 'Kies een datum.';
    if (!tijd.test(velden.start) || !tijd.test(velden.eind)) return 'Vul een begin- en eindtijd in.';
    if (!/^\d{1,3}$/.test(velden.pauze.trim() || '0')) return 'Vul de pauze in hele minuten in.';

    const proef = { start: velden.start, eind: velden.eind, pauze: Number(velden.pauze.trim() || 0) };
    if (duurVan(proef) <= 0) return 'De pauze is langer dan de dienst.';

    const dienst = bestaand || { id: nieuwId() };
    // Het uurloon van nu wordt bij de dienst bewaard. Bij aanpassen blijft het
    // oude uurloon staan, behalve als je een andere baan kiest.
    if (!bestaand || bestaand.baanId !== velden.baanId) dienst.uurloon = baanVan(velden.baanId).uurloon;
    dienst.baanId = velden.baanId;
    dienst.datum = velden.datum;
    dienst.start = proef.start;
    dienst.eind = proef.eind;
    dienst.pauze = proef.pauze;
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
    </label>`;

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
  html += `<p class="hulp">De uitgave komt op vandaag te staan${favs.length ? '. Tik op een favoriet om hem meteen toe te voegen' : ''}.</p>`;

  const formulier = openVenster(html, velden => {
    const regel = leesRegel(velden.regel);
    if (!regel) return 'Typ een bedrag, bijvoorbeeld 4,50 koffie.';
    const periode = periodeVan(velden.periode) || standaard;
    const voor = standVan(periode).uitVandaag;
    data.uitgaven.push({ id: nieuwId(), periodeId: periode.id, datum: vandaag(), bedrag: regel.bedrag, omschrijving: regel.omschrijving });
    return () => {
      toonMelding('Toegevoegd: ' + euro(regel.bedrag) + (regel.omschrijving ? ' ' + regel.omschrijving : ''));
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
        <div class="zacht">${veilig(baan ? baan.naam : 'Onbekende baan')}, sinds ${tijdTekst(sinds)}${datumTekst(sinds) !== vandaag() ? ' op ' + datumKort(datumTekst(sinds)) : ''}</div>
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

  html += `<h2 class="tussenkop">Uren van vandaag</h2>` + klokKaart();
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
  beeld.tab = 'dag';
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
  const code = koppelcode();
  if (!code) {
    return `
      <section class="kaart">
        <h2>Apple Pay</h2>
        <p class="zacht">Laat betalingen met Apple Pay vanzelf in LuCash verschijnen. Het bedrag en de winkel gaan dan via de verzender naar deze app.</p>
        <button class="knop hoofd" data-actie="applepay-aan">Koppeling maken</button>
      </section>`;
  }
  return `
    <section class="kaart">
      <h2>Apple Pay</h2>
      <p class="zacht">De koppeling staat klaar. Staan je meldingen aan, dan krijg je na elke betaling een melding met wat je vandaag nog over hebt. Stel de koppeling een keer in met de app Opdrachten:</p>
      <ol class="stappen">
        <li>Open Opdrachten, ga naar Automatisering en tik op de plus.</li>
        <li>Kies Transactie, vink je pas aan, kies Direct uitvoeren en tik op Volgende.</li>
        <li>Tik op "Maak nieuwe opdracht aan". Zoek bij "Zoek taken" op URL en kies "Haal inhoud van URL op".</li>
        <li>Tik op het woord URL en plak het adres hieronder. Tik op het pijltje en zet Methode op POST.</li>
        <li>Kies JSON en voeg drie velden van het soort Tekst toe: <b>code</b> (plak de code hieronder), <b>bedrag</b> (kies Invoer opdracht, tik erop en kies Bedrag) en <b>winkel</b> (kies Invoer opdracht, tik erop en kies Verkoper).</li>
        <li>Tik op het vinkje rechtsboven.</li>
      </ol>
      <button class="knop" data-actie="applepay-adres">Kopieer het adres</button>
      <button class="knop" data-actie="applepay-code">Kopieer de code</button>
      <button class="knop" data-actie="applepay-haal">Betalingen nu ophalen</button>
      <button class="knop" data-actie="applepay-proef">Proefbetaling sturen</button>
      <button class="knop gevaar" data-actie="applepay-uit">Koppeling verbreken</button>
    </section>`;
}

async function maakKoppeling() {
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const code = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
    await meldKoppelingAan(code);
    localStorage.setItem(KOPPEL_VLAG, code);
    schrijfStand();
    teken();
    toonMelding('De koppeling is gemaakt. Volg nu de stappen.');
  } catch (fout) {
    toonMelding('De koppeling maken is niet gelukt. Probeer het opnieuw met internet aan.', 'fout');
  }
}

async function verbreekKoppeling() {
  const code = koppelcode();
  localStorage.removeItem(KOPPEL_VLAG);
  schrijfStand();
  teken();
  try {
    await vraagServer('/ontkoppel', { code: code });
  } catch (fout) {
    // Lukt dit niet, dan verloopt de koppeling bij de verzender vanzelf.
  }
  toonMelding('De koppeling is verbroken. Verwijder ook de automatisering in Opdrachten.');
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
        omschrijving: String(betaling.winkel || 'Apple Pay').slice(0, 60)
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
  'applepay-aan': () => maakKoppeling(),
  'applepay-uit': () => verbreekKoppeling(),
  'applepay-adres': () => kopieer(MELDINGEN_SERVER + '/betaling', 'Het adres is'),
  'applepay-code': () => kopieer(koppelcode(), 'De code is'),
  'applepay-haal': () => haalBetalingenOp(true),
  'applepay-proef': () => stuurProefbetaling()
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
  if (document.hidden) return;
  if (!dialoog.open) teken();
  haalBetalingenOp(false);
});

// De plusknop rechtsonder: snel een uitgave toevoegen, vanaf elk scherm.
document.getElementById('plus').addEventListener('click', () => vensterSnel());

// Ben je ingeklokt, dan loopt de teller op het scherm mee.
setInterval(() => {
  if (data.klok && !document.hidden && !dialoog.open && (beeld.tab === 'uren' || beeld.tab === 'dag')) teken();
}, 30000);

// Tik je op een melding terwijl de app al open staat, dan stuurt de
// service worker door waar je heen moet.
function gaNaar(doel) {
  if (doel === '#dag') openDag();
  if (doel === '#week') { beeld.tab = 'meer'; teken(); window.scrollTo(0, 0); }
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
if (location.hash === '#dag') {
  beeld.tab = 'dag';
  history.replaceState(null, '', location.pathname);
}
if (location.hash === '#week') {
  beeld.tab = 'meer';
  history.replaceState(null, '', location.pathname);
}

teken();
haalBetalingenOp(false);
schrijfStand();
if (koppelcode() && MELDINGEN_SERVER) meldKoppelingAan(koppelcode()).catch(() => {});
