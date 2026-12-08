'use strict';

/* LuCash, deel 7 van 10: Taken, verloopdata, verlanglijst, school, brandweer, klanten, projecturen en de herinneringen. */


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
