'use strict';

/* LuCash, deel 10 van 10: Wat elke knop doet, en het opstarten van de app. Dit bestand moet als laatste geladen worden. */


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
  'onderdeel-wissel': naam => wisselOnderdeel(naam),
  'budgetten': () => vensterBudgetten(),
  'welkom-weg': () => { data.welkomWeg = true; bewaar(); teken(); },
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
