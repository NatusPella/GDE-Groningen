// Loopbaan-keuzemomenten: wanneer ze verschijnen en hoe keuzes worden afgehandeld (#1393, 29-11).
//
// Pure logica: geen DOM, geen THREE, geen opslag (career_choice_save.js doet dat).
// career_choice_ui.js tekent de keuzekaart en de Overzicht-sectie.
// career_choice_data.js heeft de koppeltabel.

import { getMomentsForStep, getMomentsForCareer, getMoment } from './career_choice_data.js';
import { VAKKEN, vakInfo, niveauVan } from './loopbaan.js';
import { chainOfVak } from './career_chains_data.js';

// Het echte profiel (loopbaanlive.js getProfiel) bewaart een vak onder `vakken` ({ xp, n, uniek }) en kent geen veld `niveau`
// (audit werk-kader 09-12: met alleen de platte vorm verscheen geen enkel keuzemoment in het spel). De platte vorm blijft voor oude tests.
function vakVan(profiel, vak) {
  if (!profiel || !vak) return null;
  return (profiel.vakken && profiel.vakken[vak]) || profiel[vak] || null;
}
const niveauVanVak = (d) => (!d ? 0 : Number.isFinite(d.niveau) ? d.niveau : niveauVan(Number(d.xp) || 0));

// Helper: is een loopbaan gestart? (loopbaan.js heeft isGestart)
function isLoopbaanGestart(profiel, vak) {
  if (!profiel || !vak) return false;
  if (Array.isArray(profiel.gestart) && profiel.gestart.includes(vak)) return true;
  const vakData = vakVan(profiel, vak);
  if (!vakData) return false;
  return (vakData.xp && vakData.xp > 0) || (vakData.n && vakData.n > 0) || (vakData.niveau && vakData.niveau > 0);
}

// Moet een keuzemoment nu verschijnen?
// Voorwaarden:
//  - de stap is net voltooid
//  - de speler heeft dit moment nog niet gezien (of koos "later beslissen")
//  - de speler is de loopbaan al begonnen (intro-moment) of heeft de rang bereikt (rang-moment)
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

    // Voor intro: de loopbaan moet net zijn gestart
    if (m.moment === 'intro') {
      return isLoopbaanGestart(loopbaanProfiel, m.loopbaan);
    }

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
