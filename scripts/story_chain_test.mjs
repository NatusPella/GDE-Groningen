// De volledige verhaalketen (#1430, doorspeeltest 28-11): loop alle stappen af met "stap klaar" en controleer dat elke stap bereikbaar is
// (nextStoryStep levert precies die stap, niet een latere), dat missies in volgorde gehaald raken, en dat geen stap door een eerder gehaalde
// missie of een lateMove als "klaar" wordt overgeslagen.   node scripts/story_chain_test.mjs
import './node3d.mjs';
const A = await import('../game/js/storyarc.js');
const { STEPS, nextStoryStep, MISSION_IDS } = A;
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// Walk 1: elke stap klaar in de volgorde die het spel kiest; een missiestap telt ook als gehaalde missie.
{
  const done = new Set(); const mp = new Set();
  const doneId = (id) => done.has(id);
  const missionPassed = (i) => mp.has(i);
  const cardSeen = () => true;
  const visited = [];
  for (let guard = 0; guard < STEPS.length + 5; guard++) {
    const nx = nextStoryStep(doneId, missionPassed, cardSeen);
    if (!nx || nx.end || !nx.id) { ok(!nx.next, 'de keten loopt door tot het einde, geen onbouwde stap in de weg', nx.next && nx.next.id); break; }
    const k = STEPS.findIndex((s) => s.id === nx.id);
    ok(!visited.includes(nx.id), `${nx.id}: niet twee keer aan de beurt`);
    visited.push(nx.id);
    if (nx.kind === 'mission' && nx.mission != null) { const mi = MISSION_IDS.indexOf(nx.mission); if (mi >= 0) mp.add(mi); }
    done.add(nx.id);
  }
  for (const s of STEPS) ok(visited.includes(s.id), `${s.id}: bereikbaar in de keten`);
  // de volgorde van de keten is die van STEPS
  const idxs = visited.map((id) => STEPS.findIndex((s) => s.id === id));
  ok(idxs.every((v, i) => i === 0 || v > idxs[i - 1]), 'de keten volgt de volgorde van STEPS');
}
// Walk 2: elke stap k is de eerstvolgende zodra 0..k-1 klaar zijn (ook als de missies erna al gehaald zijn is dat geen bewijs voor een nieuwe speler).
for (let k = 0; k < STEPS.length; k++) {
  const done = new Set(STEPS.slice(0, k).map((s) => s.id));
  const mp = new Set(STEPS.slice(0, k).filter((s) => s.kind === 'mission' && s.mission != null).map((s) => MISSION_IDS.indexOf(s.mission)).filter((i) => i >= 0));
  const nx = nextStoryStep((id) => done.has(id), (i) => mp.has(i), () => true);
  ok(nx && nx.id === STEPS[k].id, `na de stappen voor ${STEPS[k].id} is hij zelf aan de beurt`, nx && (nx.id || JSON.stringify(nx.end)));
}
console.log(`story_chain_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
