'use strict';

/* LuCash, deel 3 van 10: De invulvensters voor een uitgave, periode, dienst en baan, en de back-up als bestand. */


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
        ${data.categorieen.filter(c => !c.verborgen || (bestaand && bestaand.categorie === c.id)).map(c => `<option value="${c.id}" ${bestaand && bestaand.categorie === c.id ? 'selected' : ''}>${veilig(c.naam)}</option>`).join('')}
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
