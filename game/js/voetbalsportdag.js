// De sportdag (#1374 V9): een keer per seizoen doet de club mee aan een sportdag van de streek: vier onderdelen (sprint, schieten, passen, conditie of dekken), elk een cijfer
// uit je eigen vaardigheid en je formulier (een minigamescore als je die hebt), samen een medaille en een bescheiden beloning (minder dan een gewonnen competitiewedstrijd).
// Puur: score = 60% vaardigheid, 40% score (standaard 0,7), plus een vaste afwijking uit het zaad; deterministisch per seizoen. Geen blessure, geen competitiepunten.
// Samen spelen: de sportdag is van de speler zelf (eigen profiel, eigen beloning); een vriend kan op zijn eigen sportdag je cijfers zien in het Club-scherm, er gaat niets over het net.
import { makeRng } from './minigamekit.js';
import { hashSeed } from './voetbalplayers.js';

export const EVENTS = [
  { id: 'sprint', naam: 'Sprint over zestig meter', attr: 'pace' },
  { id: 'penalty', naam: 'Schieten op doel', attr: 'shot' },
  { id: 'pass', naam: 'Passen door hoepels', attr: 'pass' },
  { id: 'conditie', naam: 'Conditieloop', attr: 'stamina' },
  { id: 'dekken', naam: 'Dekken in de dribbelbaan', attr: 'defend' },
];
export const MEDALS = [
  { id: 'goud', naam: 'Goud', min: 80, amount: 120 },
  { id: 'zilver', naam: 'Zilver', min: 65, amount: 80 },
  { id: 'brons', naam: 'Brons', min: 50, amount: 50 },
  { id: 'meegedaan', naam: 'Meegedaan', min: 0, amount: 20 },
];

// De vier onderdelen van dit seizoen: vijf onderdelen, elk seizoen valt er een af (het zaad bepaalt welke).
export function eventsOf(seasonNr) {
  const skip = hashSeed('sportdag', seasonNr) % EVENTS.length;
  return EVENTS.filter((_, i) => i !== skip);
}
export const doneThisSeason = (c) => !!c && c.flags && c.flags.sportdag === c.seasonNr;
// Kan de speler nu meedoen? Een keer per seizoen, niet geblesseerd en niet op een wedstrijddag.
export function canPlay(c, relDay = 0) {
  if (!c || !c.started) return { ok: false, reason: 'Nog geen carrière' };
  if (doneThisSeason(c)) return { ok: false, reason: 'De sportdag van dit seizoen is al geweest' };
  if (c.injury) return { ok: false, reason: 'Je bent geblesseerd' };
  if ((c.matchDay | 0) === relDay && c.matchDay >= 0) return { ok: false, reason: 'Vandaag is er een wedstrijd' };
  return { ok: true };
}

// Speel de sportdag. scores = { [onderdeelId]: 0..1 } uit de minigames (ontbrekend: 0,7). Geeft { ok, career, results, total, medal, earn }.
export function play(c, relDay = 0, scores = {}) {
  const can = canPlay(c, relDay);
  if (!can.ok) return can;
  const rng = makeRng(hashSeed('sportdag-score', c.seasonNr, c.club));
  const results = eventsOf(c.seasonNr).map((e) => {
    const attr = Math.max(1, Math.min(100, Number(c.me.attrs[e.attr]) || 1));
    const sc = Number.isFinite(scores[e.id]) ? Math.max(0, Math.min(1, scores[e.id])) : 0.7;
    const jitter = Math.round((rng() - 0.5) * 16);
    const points = Math.max(0, Math.min(100, Math.round(attr * 0.6 + sc * 100 * 0.4 + jitter)));
    return { id: e.id, naam: e.naam, points };
  });
  const total = Math.round(results.reduce((a, r) => a + r.points, 0) / results.length);
  const medal = MEDALS.find((m) => total >= m.min);
  const next = { ...c, flags: { ...c.flags, sportdag: c.seasonNr }, stats: { ...c.stats, earned: (c.stats.earned | 0) + medal.amount } };
  return { ok: true, career: next, results, total, medal, earn: [{ label: `Sportdag: ${medal.naam}`, amount: medal.amount, bron: 'sportdag' }] };
}
