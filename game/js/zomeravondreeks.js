// De Zomeravondreeks (#1155, pakket 2): een ladder van vijf races op dezelfde racemotor (racers.js createRace) met een opklimmende
// tune-eis (tuningpurpose.js) en prijzengeld per trede: win, verdien, bouw, win hoger. Pure data en regels, geen DOM, geen wereld.
// De routes zijn nog GEEN uitgetekende polylines: `route` blijft null tot iemand ze op de echte kaart tekent en controleert (zoals
// ringcheck.js voor de ring); tot dan opent geen trede in het spel. Voortgang is per speler: { [id]: beste plek (1 = winst) }.
// De prijzen zijn het basisbedrag; de verdubbeling van racebeloningen (besluit eigenaar 15, 13-12) zit al in de beloningsregels
// van golf8 en wordt hier niet nog eens toegepast. Samen spelen: iedereen mag een trede starten (Meedoen? via de wedstrijdlaag),
// de eis telt per speler met zijn eigen auto, prijs en voortgang zijn per speler; een gast kan een trede spelen die hij zelf
// vrijspeelde, niet die van de host. Test: scripts/zomeravondreeks_test.mjs.
import { tuneCheck, TUNE_REQUIREMENTS } from './tuningpurpose.js';

export const REEKS = [
  { id: 'sprint-hoendiep', naam: 'Stadssprint langs het Hoendiep', soort: 'sprint', level: 1, prijs: [300, 180, 90], rivalen: 3, route: null },
  { id: 'ronde-paddepoel', naam: 'Rondje Paddepoel', soort: 'ronde', level: 2, prijs: [450, 270, 130], rivalen: 3, route: null },
  { id: 'dorpsstraat-zuidlaren', naam: 'Dorpsstraat in Zuidlaren', soort: 'sprint', level: 2, prijs: [600, 360, 180], rivalen: 3, route: null },
  { id: 'dijksprint', naam: 'Dijksprint bij Zoutkamp', soort: 'sprint', level: 3, prijs: [800, 480, 240], rivalen: 3, route: null },
  { id: 'finale-ring', naam: 'De Finale: avondronde om de stad', soort: 'ronde', level: 4, prijs: [1200, 720, 360], rivalen: 3, route: null },
];

// Elke trede is een eigen eis in TUNE_REQUIREMENTS (zelfde mechaniek als de driftzone).
for (const r of REEKS) TUNE_REQUIREMENTS['reeks-' + r.id] = { level: r.level, label: r.naam };

export const reeksTrede = (id) => REEKS.findIndex((r) => r.id === id);
export const reeksRace = (id) => REEKS.find((r) => r.id === id) || null;

// Een trede is open als de vorige gewonnen of op het podium is gehaald (plek 1 tot 3) en de route bestaat.
export function reeksOpen(voortgang, id) {
  const i = reeksTrede(id);
  if (i < 0 || !REEKS[i].route) return false;
  if (i === 0) return true;
  const prev = voortgang && voortgang[REEKS[i - 1].id];
  return prev >= 1 && prev <= 3;
}

// Mag deze speler nu starten met dit voertuig? { ok, text }: eerst de ladder, dan de tune-eis.
export function reeksStart(voortgang, id, voertuig) {
  const r = reeksRace(id);
  if (!r) return { ok: false, text: '' };
  if (!r.route) return { ok: false, text: `${r.naam}: deze race is nog niet uitgezet.` };
  if (!reeksOpen(voortgang, id)) return { ok: false, text: `${r.naam}: win of haal het podium bij de race ervoor.` };
  const c = tuneCheck('reeks-' + id, voertuig);
  return { ok: c.ok, text: c.text };
}

// De uitslag van een speler: plek 1 tot 3 betaalt; elke trede betaalt alleen voor je beste plek (geen geldpomp bij herhalen).
export function reeksUitslag(voortgang, id, plek) {
  const r = reeksRace(id);
  const v = { ...(voortgang || {}) };
  if (!r || !(plek >= 1)) return { voortgang: v, prijs: 0, nieuw: false };
  const oud = v[id] > 0 ? v[id] : 99;
  const nu = Math.min(oud, plek);
  v[id] = nu;
  const prijsVan = (p) => (p >= 1 && p <= 3 ? r.prijs[p - 1] : 0);
  // alleen het verschil met de eerdere beste plek wordt betaald
  const prijs = Math.max(0, prijsVan(nu) - (oud < 99 ? prijsVan(oud) : 0));
  return { voortgang: v, prijs, nieuw: nu < oud };
}

export const reeksAf = (voortgang) => REEKS.every((r) => voortgang && voortgang[r.id] === 1);
export const reeksTotaal = () => REEKS.reduce((s, r) => s + r.prijs[0], 0);
