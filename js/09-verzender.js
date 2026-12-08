'use strict';

/* LuCash, deel 9 van 10: Alles wat met de verzender praat: Apple Pay, je code, de agenda, de automatische back-up en de meldingen. */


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
