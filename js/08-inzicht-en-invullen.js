'use strict';

/* LuCash, deel 8 van 10: Notities, categorieën, het scherm Inzicht, snel invullen en inklokken. */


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
