// Het seizoen uitrekenen (#1374 V4): alle resterende wedstrijden van dit seizoen in een keer laten uitrekenen, tot en met de seizoenseindronde (promotie, degradatie,
// beker, nieuw seizoen). Puur; hergebruikt playEvent en advanceDays van voetbalcarriere.js, dus geld, ervaring en vorm tellen precies als bij een voor een uitrekenen.
// Samen spelen: de carrière is van de speler zelf; een gast of host rekent alleen zijn eigen profiel uit, anderen merken er niets van (de klok springt niet).
import * as C from './voetbalcarriere.js';

export const MAX_STEPS = 80;           // een seizoen heeft hooguit zo'n 40 gebeurtenissen; de grens voorkomt een eindeloze lus bij een kapotte save

// Rekent alle resterende wedstrijden van het lopende seizoen uit. Geeft { career, summaries, earn, notes, rounds, report, newSeason }. Een speler met een
// blessure of die er niet is, wordt gewoon uitgerekend (zonder speelbonus). Zonder carrière of zonder wedstrijd: ongewijzigd.
export function simulateRest(c, getClub) {
  const out = { career: c, summaries: [], earn: [], notes: [], rounds: 0, report: null, newSeason: false };
  if (!c || !c.started) return out;
  let s = c;
  const start = s.seasonNr;
  for (let i = 0; i < MAX_STEPS && s.evDone < s.cal.length; i++) {
    const r = C.simulateEvent(s, getClub);
    if (!r.summary) break;
    s = r.career; out.summaries.push(r.summary); out.earn.push(...r.summary.earn); out.rounds++;
  }
  // de dagen tot het seizoenseinde: de eindronde komt van advanceDays zelf (promotie, degradatie, nieuw seizoen)
  for (let i = 0; i < MAX_STEPS && s.seasonNr === start; i++) {
    const r = C.advanceDays(s, 1, getClub);
    s = r.career; out.earn.push(...r.earn); out.notes.push(...r.notes); out.summaries.push(...r.summaries);
    if (r.newSeason) { out.newSeason = true; out.report = r.report || null; }
  }
  out.career = s;
  return out;
}
