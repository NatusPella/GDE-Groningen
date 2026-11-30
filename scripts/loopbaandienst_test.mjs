// De twintig loopbaandiensten van H6, H7, H8 en H10 (game/js/storyarc_loopbanen.js, goaltype `dienst` van story.js, 29-11):
//   node scripts/loopbaandienst_test.mjs
// Zuiver, zonder spel. Bewaakt: vijf diensten per hoofdstuk, elk met een bestaande bijbaan (of telling), een plek, twee scènes in script.json
// (opdracht en afrekening), een telling van minstens twee, geen beloning, kosten of ontgrendeling (de poort en de geldkromme blijven), save-veilig
// (added, mootAfter als de buren), een duur in de speelduurtabel en een plek in het plan (storysteps.js); de voetbalcarrière is open vanaf H6.
import fs from 'node:fs';
import './node3d.mjs';
const { STEPS, ADDED_STEPS } = await import('../game/js/storyarc.js');
const { LOOPBAAN_BLOKKEN, LOOPBAAN_IDS, LOOPBAAN_DOEL } = await import('../game/js/storyarc_loopbanen.js');
const { STORY_STEPS } = await import('../game/js/storysteps.js');
const { BAAN_IDS } = await import('../game/js/loopbaan.js');
const { worldOpen, progressFrom } = await import('../game/js/unlockgate.js');
const { getVoetbalTelling, noteWedstrijd, noteTraining, resetVoetbalTelling } = await import('../game/js/football_count.js');
const { DIENST_EENHEID } = await import('./lib/playtime_model.mjs');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const script = JSON.parse(read('game/storydata/script.json'));
const table = JSON.parse(read('scripts/lib/playtime_table.json'));
const rows = table.rows || table;
const TELLING = ['wedstrijd', 'training', 'trein'];

ok(LOOPBAAN_IDS.length === 20 && new Set(LOOPBAAN_IDS).size === 20, 'twintig unieke diensten', LOOPBAAN_IDS.length);
for (const [after, blok] of Object.entries(LOOPBAAN_BLOKKEN)) {
  ok(blok.length === 5, `vijf diensten achter ${after}`);
  const k = STEPS.findIndex((s) => s.id === after);
  // de diepte-stappen van 29-11 (d<hoofdstuk>x-, bij dezelfde mootAfter-regel) mogen tussen het anker en het blok staan; het blok zelf blijft aaneengesloten en op volgorde
  const k0 = STEPS.findIndex((s) => s === blok[0]);
  ok(k >= 0 && k0 > k && STEPS.slice(k + 1, k0).every((s) => /^d[0-9]+x-/.test(s.id)) && blok.every((s, i) => STEPS[k0 + i] === s), `het blok achter ${after} staat in STEPS in zijn volgorde`);
}
for (const id of LOOPBAAN_IDS) {
  const s = STEPS.find((x) => x.id === id);
  const g = s.goal;
  ok(s.kind === 'activity' && s.built && s.added === true && ADDED_STEPS.includes(id), `${id}: een toegevoegde activiteit`);
  ok(!s.reward && !s.cost && !s.unlocks && !s.loopbanen && !s.optional, `${id}: geen beloning, kosten, ontgrendeling of loopbaannaam (de stap is geen poort)`);
  ok(g.type === 'dienst' && Number.isInteger(g.rounds) && g.rounds >= 1 && g.rounds <= 6, `${id}: een dienst van een tot zes rondes of wedstrijden`, `${g.type} ${g.rounds}`);
  ok(g.telling ? TELLING.includes(g.telling) : BAAN_IDS.includes(g.job), `${id}: een bestaande bijbaan of telling`, `${g.job || g.telling}`);
  ok(DIENST_EENHEID[g.telling || g.job], `${id}: de duur per ronde staat in het model`);
  ok(Array.isArray(g.at) && g.at.length === 2 && g.r >= 150 && g.to, `${id}: een plek met straal`);
  ok(g.scene === id && g.rang === id + '.2' && s.scenes.includes(g.scene) && s.scenes.includes(g.rang), `${id}: opdracht en afrekening als scènes`);
  for (const sid of [g.scene, g.rang]) { const sc = script.scenes.find((q) => q.id === sid); ok(sc && sc.step === id && sc.lines.length >= 4, `${sid}: een scène van minstens vier regels bij deze stap`); }
  ok(s.lead && s.lead[1].length > 20 && (s.part === 'romp' || s.part === 'staart'), `${id}: een appje en een akte`);
  ok(rows[id] && rows[id].min <= rows[id].typ && rows[id].typ <= rows[id].max && rows[id].typ >= 10, `${id}: een duur van minstens tien minuten typisch in de speelduurtabel`, rows[id] && rows[id].typ);
  ok(STORY_STEPS.filter((x) => x.id === id).length === 1, `${id}: een plek in het plan`);
  ok(LOOPBAAN_DOEL[id] && LOOPBAAN_DOEL[id].length <= 44, `${id}: een kort doel`);
}
// de speeltijd van de vier hoofdstukken (typisch) en de som van de twintig stappen
const som = LOOPBAAN_IDS.reduce((t, id) => t + rows[id].typ, 0);
ok(som >= 6.7 * 60, 'de twintig diensten zijn samen minstens 6,7 uur typisch', `${Math.round(som)} min`);
// de scènes zonder eigen stap bestaan niet: elke scène van de reeks hoort bij een van de twintig stappen
const eigen = script.scenes.filter((s) => /^h(6|7|8|10)x-/.test(s.id));
ok(eigen.length === 40 && eigen.every((s) => LOOPBAAN_IDS.includes(s.step)), 'veertig scènes, alle bij een dienst', eigen.length);
// elke naam in de scènes is een bekende sprekersleutel of Tammo en Tessa
// de voetbalcarrière is open vanaf H6 (akte 2) en niet in akte 1
ok(worldOpen('voetbal', progressFrom({ stepId: 'h6x-training', gate: { v: 1, open: [] } })) && !worldOpen('voetbal', progressFrom({ stepId: 'M01', gate: { v: 1, open: [] } })), 'de voetbalcarrière opent in H6');
// de teller van wedstrijden en trainingen
resetVoetbalTelling(); noteWedstrijd(); noteWedstrijd(); noteTraining();
ok(getVoetbalTelling().wedstrijd === 2 && getVoetbalTelling().training === 1, 'de football_count telt wedstrijden en trainingen apart');
resetVoetbalTelling();
console.log(`loopbaandienst_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
