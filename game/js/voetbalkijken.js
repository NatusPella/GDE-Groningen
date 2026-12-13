// De uitzending van Terpzender Sport (#1179, golf 9): een speler kijkt de wedstrijd als tv-uitzending zonder zelf te spelen. Puur, geen DOM en geen THREE (scripts/voetbal_kijken_test.mjs).
// Terpzender Sport zendt in vaste blokken van KIJK_SLOT_S seconden een wedstrijd uit. De wedstrijd van een blok hangt alleen van het bloknummer af (twee verzonnen clubs, de seed, een vaste
// stap van 1/30 s en geen mensen in de sim), dus iedereen die op hetzelfde moment kijkt, host of gast, ziet dezelfde wedstrijd, zonder dat er iets over het net gaat. Wie halverwege
// afstemt, spoelt de sim stil naar het juiste moment. Camera, herhaling en commentaar zijn lokaal (zoals in elke wedstrijd): niemand zet voor een ander de tijd stil.
// Geen beloning en geen voortgang: kijken kost niets en levert niets op (constitutie 6, per speler #429: er is niets te verdelen).
import { makeMatch, tikWedstrijd } from './voetbalmatch.js';
import { TEAMS } from './voetbalrules.js';
import { speelMinuut } from './voetbalextrarules.js';

export const KIJK_SLOT_S = 330;                 // een blok: de wedstrijd (ruim 4 minuten met rust, herhalingen en samenvatting) plus een korte pauze tot de volgende
export const KIJK_STAP = 1 / 30;                // de vaste stap van de sim bij het kijken: zo loopt de wedstrijd bij iedereen gelijk, ook bij een andere framerate
export const KIJK_MAX_STAPPEN = 12;             // hoeveel stappen per frame (0,4 s sim): een achterstand daarboven wordt in één keer stil ingehaald
export const KIJK_TIMINGS = { intro: 7.5, rust: 10, eind: 12 };
export const KIJK_CAMERA = Object.freeze({ camera: 'tv', view: 'tv', cuts: 'uitzending' });   // de volledige tv-regie: camerawisselingen, doelpuntherhaling en totaalshot

export const kijkBlok = (nowMs) => { const nr = Math.floor(nowMs / 1000 / KIJK_SLOT_S); return { nr, startMs: nr * KIJK_SLOT_S * 1000, eindMs: (nr + 1) * KIJK_SLOT_S * 1000 }; };
export const kijkSeed = (nr) => (((nr | 0) * 7919 + 13) >>> 0) % 2147483647 || 1;
// Twee verschillende verzonnen clubs per blok: thuis loopt door de zes heen, uit staat 1 tot 5 plekken verder.
export function kijkTeams(nr) {
  const n = TEAMS.length, thuis = ((nr % n) + n) % n, stap = 1 + (Math.floor(Math.abs(nr) / n) % (n - 1));
  return [TEAMS[thuis], TEAMS[(thuis + stap) % n]];
}
export function makeKijkMatch(nr, { regels = null, timings = KIJK_TIMINGS } = {}) {
  const m = makeMatch([], { duur: 'normaal', stand: 'standaard', seed: kijkSeed(nr), aiBeide: true, formaat: 'klein', teams: kijkTeams(nr), regels, timings });
  m.kijk = { nr };
  return m;
}
// Waar de sim moet staan op dit moment van de klok (seconden sinds het begin van het blok). Voor het blok: 0.
export const kijkDoel = (blok, nowMs) => Math.max(0, (nowMs - blok.startMs) / 1000);
export const kijkTotVolgende = (blok, nowMs) => Math.max(0, Math.ceil((blok.eindMs - nowMs) / 1000));
export const tijdTekst = (s) => { const t = Math.max(0, Math.round(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

// Tikt de sim in vaste stappen naar `doel` (m.tijd). Geeft de gebeurtenissen van de stappen die echt zijn gespeeld (niet van wat stil is ingehaald) en of er stil is ingehaald.
// Een achterstand van meer dan KIJK_MAX_STAPPEN stappen wordt eerst stil weggewerkt, zodat het commentaar niet over seconden oud nieuws begint.
export function kijkTik(m, doel) {
  const evs = [];
  let stil = false;
  const open = () => Math.floor((doel - m.tijd) / KIJK_STAP + 1e-6);
  if (open() > KIJK_MAX_STAPPEN) {
    stil = true;
    while (open() > KIJK_MAX_STAPPEN && m.fase !== 'klaar') tikWedstrijd(m, KIJK_STAP);
  }
  for (let i = 0; i < KIJK_MAX_STAPPEN && open() > 0 && m.fase !== 'klaar'; i++) evs.push(...tikWedstrijd(m, KIJK_STAP));
  return { evs, stil };
}
// Is de wedstrijd van dit blok al voorbij op dit moment van de klok? (voor de melding "volgende uitzending over ...")
export function kijkAfgelopen(nr, secIntoBlok) {
  const m = makeKijkMatch(nr);
  kijkTik(m, secIntoBlok);
  return m.fase === 'klaar';
}

// Kijken naast spelen (#1179): bij de poort is E de uitnodiging of het keuzescherm, V is altijd de uitzending, ook als de host gasten heeft (dan nodigt E iedereen uit en kijken is een eigen keuze per speler).
export const KIJK_TOETS = 'v';
export function kijkToetsActie({ toets, bijPoort, bezig = false }) {
  if (toets !== KIJK_TOETS || !bijPoort || bezig) return null;
  return 'kijk';
}
// De regel op de wedstrijdkaart: loopt de uitzending nog, dan staat er hoe lang nog; is de wedstrijd voorbij, dan de tijd tot de volgende. Voor iedereen gelijk (alleen de klok).
export function kijkOverzicht(nowMs) {
  const blok = kijkBlok(nowMs), sec = kijkDoel(blok, nowMs), tot = tijdTekst(kijkTotVolgende(blok, nowMs));
  return kijkAfgelopen(blok.nr, sec) ? `Volgende uitzending over ${tot}` : `Nu live, volgende uitzending over ${tot}`;
}
export const kijkPromptRegel = (basis) => `${basis} · V: uitzending kijken`;

// ---------------------------------------------------------------- de balk onderin beeld: kaarten, wissels en doelpunten

// De regel voor een gebeurtenis, of null. Namen komen uit de sim (verzonnen voornamen); de minuut is de speelminuut van de wedstrijd.
export function balkVan(e, sim) {
  if (!e || !sim) return null;
  const min = speelMinuut(sim), kort = (t) => (sim.teams[t] ? sim.teams[t].kort || sim.teams[t].naam : ''), naam = (id) => (sim.spelers[id] ? sim.spelers[id].naam : '');
  if (e.type === 'kaart') {
    const rood = e.kleur === 'rood';
    return { soort: 'kaart', kleur: rood ? 'rood' : 'geel', team: e.team, min, tekst: `${rood ? 'Rode kaart' : 'Gele kaart'} voor ${naam(e.speler)} (${kort(e.team)})` };
  }
  if (e.type === 'wisselspeler') {
    return { soort: 'wissel', team: e.team, min, tekst: `Wissel bij ${kort(e.team)}: ${e.in} erin, ${e.uit} eruit${e.reden === 'blessure' ? ' (geblesseerd)' : ''}` };
  }
  if (e.type === 'goal') {
    const wie = e.speler >= 0 ? naam(e.speler) : '';
    const stand = e.stand ? e.stand.join('-') : '';
    return { soort: 'goal', team: e.team, min, tekst: `Doelpunt voor ${kort(e.team)}${wie ? `: ${wie}${e.eigen ? ' (eigen doelpunt)' : ''}` : ''}${stand ? `, ${stand}` : ''}` };
  }
  return null;
}
export const BALK_ZICHTBAAR_S = 6;
export const BALK_MAX = 2;
export const makeBalken = () => ({ lijst: [], t: 0 });
// Een nieuwe regel erbij (de oudste valt weg boven BALK_MAX); balkTik zet de klok door en geeft de regels die nog te zien zijn, nieuwste onderaan.
export function balkVoeg(b, item) { if (item) { b.lijst.push({ ...item, tot: b.t + BALK_ZICHTBAAR_S }); while (b.lijst.length > BALK_MAX) b.lijst.shift(); } return b; }
export function balkTik(b, dt) { b.t += dt; b.lijst = b.lijst.filter((x) => x.tot > b.t); return b.lijst; }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KAART_WOORD = { geel: 'Geel', rood: 'Rood' };
export function balkHtml(lijst) {
  if (!lijst || !lijst.length) return null;
  return lijst.map((x) => `<p class="vbtv-balkregel vbtv-balkregel--${esc(x.soort)}${x.kleur ? ` vbtv-balkregel--${esc(x.kleur)}` : ''}"><b>${esc(x.min)}'</b>${x.kleur ? `<i>${esc(KAART_WOORD[x.kleur])}</i>` : ''}<span>${esc(x.tekst)}</span></p>`).join('');
}
// De kop van de uitzending: omroep en speelminuut, voor de hoek van het beeld.
export const kijkKop = (sim) => `Terpzender Sport · live · ${speelMinuut(sim)}'`;
