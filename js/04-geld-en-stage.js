'use strict';

/* LuCash, deel 4 van 10: Stage-uren, budget per categorie, zoeken, tegoed en schuld, loonstrookcheck, urenlijst als pdf, overige inkomsten, contant en het stage-logboek. */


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
    return `<button class="knop" data-actie="scherm" data-id="categorieen" style="margin-bottom:12px">Budget per categorie instellen</button>`;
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

/* Het scherm Categorieën: per soort wat je deze maand uitgaf en je maximum. */
function tekenCategorieen() {
  const maand = vandaag().slice(0, 7);
  const metBudget = data.categorieen.filter(c => c.budget > 0);
  const budget = metBudget.reduce((som, c) => som + c.budget, 0);
  const besteedBinnenBudget = metBudget.reduce((som, c) => som + uitInMaand(c.id, maand), 0);
  let html = terugKnop();

  if (metBudget.length) {
    const over = budget - besteedBinnenBudget;
    html += `
      <section class="kaart held">
        <h2>Budget deze maand</h2>
        <div class="groot ${over < 0 ? 'fout' : ''}">${euro(Math.abs(over))}</div>
        <div class="zacht">${over < 0 ? 'te veel uitgegeven' : 'nog over'} van ${euro(budget)} in ${metBudget.length === 1 ? '1 categorie' : metBudget.length + ' categorieën'}</div>
        <div class="balk ${over < 0 ? 'fout' : ''}"><span style="width:${Math.min(100, Math.round(besteedBinnenBudget / budget * 100))}%"></span></div>
      </section>`;
  } else {
    html += `
      <section class="kaart">
        <p>Zet een maximum per maand op de soorten waar je geld aan weglekt. Je krijgt een waarschuwing als je er bijna bent, en op Inzicht zie je per soort hoeveel er nog over is.</p>
      </section>`;
  }
  html += `<button class="knop hoofd" data-actie="budgetten" style="margin-bottom:12px">Alle budgetten in één keer instellen</button>`;

  html += `<section class="kaart"><h2>Jouw categorieën</h2><ul class="lijst">`;
  for (const categorie of data.categorieen) {
    const besteed = uitInMaand(categorie.id, maand);
    const deel = categorie.budget > 0 ? besteed / categorie.budget : 0;
    const kleur = categorie.budget > 0 && besteed > categorie.budget ? 'fout' : (deel >= WAARSCHUW_VANAF ? 'let-op' : '');
    html += `
      <li><button class="regel categorie" data-actie="categorie-wijzig" data-id="${categorie.id}">
        <span class="links">
          <span class="naam">${veilig(categorie.naam)}${categorie.verborgen ? ' <span class="zacht">(verborgen)</span>' : ''}</span>
          <span class="zacht">${euro(besteed)} deze maand${categorie.budget > 0 ? ' van ' + euro(categorie.budget) : ''}</span>
          ${categorie.budget > 0 ? `<span class="balk ${kleur}"><span style="width:${Math.min(100, Math.round(deel * 100))}%"></span></span>` : ''}
        </span>
        <span class="rechts ${kleur}">${categorie.budget > 0 ? euro(Math.abs(categorie.budget - besteed)) + (besteed > categorie.budget ? ' te veel' : ' over') : '<span class="zacht">geen budget</span>'}</span>
      </button></li>`;
  }
  html += `</ul><button class="knop-klein" data-actie="categorie-nieuw">Categorie toevoegen</button></section>
    <p class="zacht" style="padding:0 4px">Tik op een categorie om de naam of het maximum te wijzigen, hem te verbergen of te verwijderen.</p>`;
  return html;
}

// Een voorstel voor je budgetten: wat je vorige maand per soort uitgaf, naar boven afgerond op 5 euro.
function budgetVoorstel() {
  const d = naarDatum(vandaag().slice(0, 7) + '-01');
  d.setMonth(d.getMonth() - 1);
  const vorige = datumTekst(d).slice(0, 7);
  const voorstel = {};
  for (const categorie of data.categorieen) {
    const besteed = uitInMaand(categorie.id, vorige);
    if (besteed > 0) voorstel[categorie.id] = Math.ceil(besteed / 500) * 500;
  }
  return voorstel;
}

// Alle budgetten in een venster, met een knop die een voorstel invult.
function vensterBudgetten() {
  const voorstel = budgetVoorstel();
  const html = `
    <h2>Budget per categorie</h2>
    <p class="hulp">Het maximum per maand in euro. Laat een veld leeg als je voor die soort geen maximum wilt.</p>
    ${Object.keys(voorstel).length ? `<button type="button" class="knop" id="voorstel-knop" style="margin-bottom:16px">Vul in op basis van vorige maand</button>` : ''}
    ${data.categorieen.map(c => `
    <label>${veilig(c.naam)}
      <input name="b-${c.id}" inputmode="decimal" autocomplete="off" placeholder="Geen maximum" value="${c.budget > 0 ? bedragVoorVeld(c.budget) : ''}">
    </label>`).join('')}`;

  const formulier = openVenster(html, velden => {
    const nieuw = {};
    for (const categorie of data.categorieen) {
      const invoer = (velden['b-' + categorie.id] || '').trim();
      const bedrag = invoer ? leesBedrag(invoer) : 0;
      if (bedrag === null) return 'Bij ' + categorie.naam + ' staat geen geldig bedrag.';
      nieuw[categorie.id] = bedrag;
    }
    for (const categorie of data.categorieen) categorie.budget = nieuw[categorie.id];
  });

  const knop = dialoog.querySelector('#voorstel-knop');
  if (knop) {
    knop.addEventListener('click', () => {
      for (const id of Object.keys(voorstel)) {
        const veld = formulier.elements['b-' + id];
        if (veld) veld.value = bedragVoorVeld(voorstel[id]);
      }
    });
  }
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
    </label>
    <label>Tonen bij het invullen van een uitgave
      <select name="verborgen">
        <option value="nee">Ja, laat hem in de keuzelijst staan</option>
        <option value="ja" ${bestaand && bestaand.verborgen ? 'selected' : ''}>Nee, verberg hem in de keuzelijst</option>
      </select>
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
    categorie.verborgen = velden.verborgen === 'ja';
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
