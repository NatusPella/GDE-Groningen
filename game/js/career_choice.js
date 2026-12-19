// Loopbaan-keuzemomenten: wanneer ze verschijnen en hoe keuzes worden afgehandeld (#1393, 29-11).
//
// Pure logica: geen DOM, geen THREE, geen opslag (career_choice_save.js doet dat).
// career_choice_ui.js tekent de keuzekaart en de Overzicht-sectie.
// career_choice_data.js heeft de koppeltabel.

import { getMomentsForStep, getMomentsForCareer, getMoment } from './career_choice_data.js';
import { VAKKEN, vakInfo, niveauVan, startVan } from './loopbaan.js';
import { chainOfVak } from './career_chains_data.js';

// Het echte profiel (loopbaanlive.js getProfiel) bewaart een vak onder `vakken` ({ xp, n, uniek }) en kent geen veld `niveau`
// (audit werk-kader 09-12: met alleen de platte vorm verscheen geen enkel keuzemoment in het spel). De platte vorm blijft voor oude tests.
function vakVan(profiel, vak) {
  if (!profiel || !vak) return null;
  return (profiel.vakken && profiel.vakken[vak]) || profiel[vak] || null;
}
const niveauVanVak = (d) => (!d ? 0 : Number.isFinite(d.niveau) ? d.niveau : niveauVan(Number(d.xp) || 0));

// Moet een keuzemoment nu verschijnen?
// Voorwaarden:
//  - de stap is net voltooid
//  - de speler heeft dit moment nog niet gezien (of koos "later beslissen")
//  - intro-moment: de stap zelf is de kennismaking (de kaart zegt "Je hebt zojuist ... ontgrendeld"); rang-moment: de speler heeft de rang bereikt
//  - er is geen cutscene of missie actief
export function shouldShowCareerChoice({ stapId, profiel, loopbaanProfiel, gezieneMomenten = new Set(), laterBeslissen = [] }) {
  if (!stapId || !profiel || !loopbaanProfiel) return null;

  const momenten = getMomentsForStep(stapId);
  if (momenten.length === 0) return null;

  // Filter: alleen momenten die de speler nog niet zag (of "later" koos)
  const kandidaten = momenten.filter((m) => {
    const key = momentKey(m);
    if (gezieneMomenten.has(key) && !laterBeslissen.includes(key)) return false;

    // Een loopbaan die de speler zelf vroeg begon (career_early.js) krijgt geen tweede start via de keuzekaart
    const keten = chainOfVak(m.loopbaan);
    if (profiel.vroeg && profiel.vroeg[keten]) return false;

    // Voor intro: de stap is de kennismaking met het vak. Kwaliteitsronde 0.70 (werk-kader): eerder moest het vak al punten hebben,
    // maar de verhaalstap geeft die niet (M11 telt geen punten voor Water), dus wie het vak nog niet speelde zag de kaart nooit.
    if (m.moment === 'intro') return true;

    // Voor rang: de speler moet de rang hebben bereikt
    if (m.moment === 'rang') {
      const info = vakInfo(m.loopbaan);
      if (!info) return false;
      const niveau = niveauVanVak(vakVan(loopbaanProfiel, m.loopbaan));
      return niveau >= m.rang;
    }

    // Voor hoofdstuk: altijd tonen als de stap gedaan is
    if (m.moment === 'hoofdstuk') {
      return true;
    }

    return false;
  });

  // Neem het eerste kandidaat-moment (chronologisch)
  return kandidaten.length > 0 ? kandidaten[0] : null;
}

// #1531: een kennismakingsmoment (intro) stopt het spel niet met een keuzescherm: het is een rustige melding met een eerste hint. Alleen een
// echte beslissing (een rang gehaald, een hoofdstuk rond) houdt de keuzekaart. De loopbaan en het verhaal lopen naast elkaar, nooit 'of'.
export const isCalmCareerMoment = (moment) => !!moment && moment.moment === 'intro';

// De melding van een kennismakingsmoment: wat het vak is, waar je het vindt, en dat proberen niets kost. Korte zinnen, geen toets.
export function careerIntroNote(moment) {
  const info = moment && vakInfo(moment.loopbaan);
  if (!info) return null;
  const wat = String(info.wat || '').replace(/\.$/, '');
  return {
    titel: `${info.naam} staat open`,
    tekst: `${info.naam}: ${wat}. Probeer het wanneer je wilt; het verhaal wacht op je. Je vindt het bij Overzicht, Loopbanen.`,
  };
}

// #1531 (besluit eigenaar 13-12: kaarten PLUS eerst een natuurlijke hint in de wereld): de eerste hint komt van iemand die je kent (de partner),
// als telefoonbericht, met de plek in de wereld waar je begint en wat je daar doet. Pas daarna is er de kaart in Overzicht, Loopbanen. Eén zin
// voor de plek, één voor de eerste klus: korte zinnen. `wie` is de naam van de partner van de speler ('tammo' hoort bij Anita en omgekeerd).
export function careerIntroHint(moment, char = 'tammo') {
  const info = moment && vakInfo(moment.loopbaan);
  const start = moment && startVan(moment.loopbaan);
  if (!info || !start) return null;
  const wat = String(info.wat || '').replace(/\.$/, '');
  const plek = String(start.plek || '').replace(/^Bij de klus$/i, '').replace(/\.$/, '');
  const waar = plek ? `Begin ${plek.charAt(0).toLowerCase()}${plek.slice(1)}.` : 'Je vindt het bij Overzicht, Loopbanen.';
  const klus = String(start.klus || '').replace(/\.$/, '');
  return {
    wie: char === 'tammo' ? 'Anita' : 'Tammo',
    vak: moment.loopbaan,
    plek: plek || null,
    // een vak met een eigen bijbaan heeft zijn bordje op de kaart (mapview.js: dimt zolang het vak dicht is); dat is de markering in de wereld
    baan: start.baan || null,
    tekst: `${info.naam} is iets voor ons: ${wat}. ${waar}${start.baan ? ' Het staat nu op je kaart.' : ''} Eerste bijbaan: ${klus}. Geen haast, je kunt altijd stoppen.`,
  };
}

// De opties van een keuzekaart (#1531): twee echte keuzes in plaats van drie. 'dieper' is de hoofdkeuze, 'later' de rustige tweede; 'verder'
// (door met het verhaal) valt samen met 'later': het verhaal en de loopbaan lopen naast elkaar, dus beide keuzes laten het kaartje staan.
// Puur, zodat een test de zinnen kan tellen (leestest) en de kaart en het overzicht dezelfde woorden gebruiken.
export function careerChoiceOptions(moment, uitlegDieper = '') {
  const info = moment && vakInfo(moment.loopbaan);
  if (!info) return [];
  return [
    { keuze: 'dieper', hotkey: '1', primair: true, label: `Nu beginnen met ${info.naam}`, uitleg: uitlegDieper },
    { keuze: 'later', hotkey: '2', primair: false, label: 'Straks, ik ga door met het verhaal', uitleg: 'Het verhaal wacht. Het kaartje blijft in Overzicht, Loopbanen.' },
  ];
}

// Unieke sleutel voor een moment (voor opslag)
export function momentKey(moment) {
  if (!moment) return '';
  const rangStr = moment.rang ? `-rang${moment.rang}` : '';
  return `${moment.stap}-${moment.loopbaan}-${moment.moment}${rangStr}`;
}

// Verwerk een keuze: 'verder', 'dieper', of 'later'
export function handleCareerChoice({ moment, keuze, profiel, loopbaanProfiel }) {
  if (!moment || !keuze) return { ok: false, reason: 'Onvolledig' };

  const key = momentKey(moment);

  // Resultaat: wat er gebeurt
  const result = {
    ok: true,
    key,
    keuze,
    momentType: moment.moment,
    loopbaan: moment.loopbaan,
    stap: moment.stap,
  };

  if (keuze === 'verder') {
    // Verder met het verhaal: het moment is gezien, de loopbaan blijft beschikbaar
    result.action = 'continue';
    result.message = 'Je speelt het verhaal verder. De loopbaan blijft beschikbaar.';
  } else if (keuze === 'dieper') {
    // Dieper de loopbaan in: start de dieper-in-keten
    result.action = 'deepen';
    result.volgendeStappen = moment.volgendeStappen || [];
    result.message = `Je gaat dieper ${vakInfo(moment.loopbaan)?.naam || moment.loopbaan} in.`;
  } else if (keuze === 'later') {
    // Later beslissen: laat een kaartje in het Overzicht staan
    result.action = 'postpone';
    result.message = 'Je beslist later. Het kaartje staat in Overzicht > Loopbanen.';
  } else {
    return { ok: false, reason: 'Onbekende keuze: ' + keuze };
  }

  return result;
}

// Haal alle openstaande "later beslissen"-momenten op voor een speler
// laterBeslissen bevat keys van momenten waar "later" is gekozen
// Deze lijst is al gefiltered: als je "verder" of "dieper" kiest, wordt de key eruit gehaald
export function getLaterMoments({ laterBeslissen = [] }) {
  return laterBeslissen
    .map((key) => {
      // Parse de key terug naar moment-info
      // Format: "stap-loopbaan-moment" of "stap-loopbaan-rang-rang2"
      const parts = key.split('-');
      if (parts.length < 3) return null;

      const stap = parts[0];
      const loopbaan = parts[1];
      const momentType = parts[2];

      return getMoment(loopbaan, momentType, stap);
    })
    .filter((m) => m !== null);
}

// Is deze loopbaan-keten voltooid?
export function isCareerChainCompleted({ moment, profiel, stappenGedaan = new Set() }) {
  if (!moment || !moment.volgendeStappen || moment.volgendeStappen.length === 0) return true;

  // Alle stappen in de keten gedaan?
  return moment.volgendeStappen.every((stapId) => stappenGedaan.has(stapId));
}

// Totale speelduur van een loopbaan-keten (voor het speelduurmodel)
export function getCareerChainDuration(moment, mode = 'typ') {
  if (!moment) return 0;

  const field = mode === 'min' ? 'duurMin' : mode === 'max' ? 'duurMax' : 'duurTyp';
  return moment[field] || 0;
}

// Alle loopbaan-keuzemomenten voor een loopbaan (voor Overzicht-sectie)
export function getCareerMomentsForOverview(loopbaanId) {
  return getMomentsForCareer(loopbaanId);
}
