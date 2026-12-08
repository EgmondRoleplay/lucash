'use strict';

/* LuCash, deel 2 van 10: De hoofdschermen: periodes, weken en dagen, Uren, Admin en Instellingen. */


/* ---------- 5. Schermen tekenen ---------- */

const scherm = document.getElementById('scherm');
const titel = document.getElementById('titel');
const dialoog = document.getElementById('dialoog');
const melding = document.getElementById('melding');

const TITELS = {
  vandaag: 'Vandaag', uitgaven: 'Uitgaven', uren: 'Uren', inzicht: 'Inzicht', meer: 'Meer', admin: 'Admin', dag: 'Vandaag',
  instellingen: 'Instellingen', taken: 'Taken', verloop: 'Verloopdata', wensen: 'Verlanglijst', school: 'School',
  brandweer: 'Brandweer', klanten: 'Klanten', project: 'Projecturen', categorieen: 'Categorie\u00ebn'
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
    <p class="zacht" style="padding:0 4px">Tik op een baan om het uurloon, je functie, de plaats of een notitie aan te passen.</p>
    <button class="knop" data-actie="scherm" data-id="categorieen" style="margin-top:12px">Categorie\u00ebn en budgetten</button>`;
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
  return terugKnop() + onderdelenKaart() + meldingenKaart() + agendaKaart() + applePayKaart() + siriKaart() + backupKaart() + slotKaart() + `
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
