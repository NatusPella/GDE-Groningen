// Hulp van storyskip_test.mjs: Samen spelen. De voortgang is per speler (#429): een verhaalstand is een eigen save. Een gast die
// overslaat schrijft alleen in zijn eigen stand; coopverhaal.pasVerhaalToe (het gastenpad) laat de stand van de gastheer ongemoeid.
import { STEPS } from '../game/js/storyarc.js';
import { pasVerhaalToe } from '../game/js/coopverhaal.js';

export function coopStoryHost() {
  const mkSave = (ids) => ({ story: { v: 2, done: ids, skipped: [], fails: {}, waived: [], voorschot: [], cards: [], flags: ['hoofdstuklijn'] }, missions: { index: 0, completed: [], seen: [], medals: {} } });
  const host = mkSave(STEPS.slice(0, 3).map((s) => s.id));
  const guest = mkSave([]);
  const before = JSON.stringify(host);
  const mission = STEPS.find((s) => s.kind === 'mission');
  const r = pasVerhaalToe(guest, mission.id);
  const info = [];
  if (JSON.stringify(host) !== before) info.push('gastheer veranderd');
  if (!r) info.push('geen resultaat voor de gast');
  else {
    if (!r.save.story.done.includes(mission.id)) info.push('gast heeft de stap niet');
    if (pasVerhaalToe(r.save, mission.id) !== null) info.push('dubbel toepassen verandert iets');
  }
  return { ok: info.length === 0, info: info.join('; ') };
}
