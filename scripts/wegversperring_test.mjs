// Wegversperringen per moeilijkheid (besluit eigenaar 11-12): de politie is niet meteen achter je aan, maar als het gebeurt is
// ontsnappen lastig. Ontspannen: versperringen pas bij vier sterren en minder vaak, en de politie raak je sneller kwijt. Normaal: het gedrag
// van vóór de optie (vanaf drie sterren). Pittig: al bij twee sterren en vaker. Draait de echte regels (wantedlevels.js, difficulty.js) en
// controleert de bedrading in police.js.
//   node scripts/wegversperring_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = await import('../game/js/difficulty.js');
const W = await import('../game/js/wantedlevels.js');

let n = 0, fails = 0;
const ok = (c, name, extra) => { n++; if (!c) { fails++; console.log('FAIL ' + name, extra !== undefined ? JSON.stringify(extra) : ''); } };

// --- de optie zelf ---
const def = D.optionDef('policeRoadblocks');
ok(def && def.scope === 'wereld' && def.groep === 'politie', 'Wegversperringen is een wereldoptie bij Politie (Samen spelen: de groep kiest)');
ok(D.presetValue('ontspannen', 'policeRoadblocks') === 'minder' && D.presetValue('standaard', 'policeRoadblocks') === 'gewoon' && D.presetValue('uitdagend', 'policeRoadblocks') === 'meer', 'Ontspannen minder, Normaal gewoon, Pittig meer');
ok(D.cleanProfile({ level: 'standaard', custom: { policeRoadblocks: 'heel veel' } }).custom.policeRoadblocks === undefined, 'een onbekende waarde valt weg (kapotte save)');
ok(D.DIFFICULTY.ontspannen.label === 'Ontspannen' && D.DIFFICULTY.standaard.label === 'Normaal' && D.DIFFICULTY.uitdagend.label === 'Pittig', 'de niveaus heten Ontspannen, Normaal en Pittig (de sleutels blijven)');

// --- de regels per keuze ---
const normaal = [1, 2, 3, 4, 5].map((s) => W.roadblockPlan(s, 'gewoon'));
ok(normaal[0] === null && normaal[1] === null && normaal[2] && normaal[3] && normaal[4], 'Normaal: versperringen vanaf drie sterren, zoals vóór de optie', normaal);
for (const s of [3, 4, 5]) {
  const lvl = W.levelOf(s);
  const p = W.roadblockPlan(s, 'gewoon');
  ok(p.every === lvl.roadblockEvery && p.life === lvl.roadblockLife, `Normaal ${s} sterren: precies de oude tabel`, p);
}
const ontspannen = [1, 2, 3, 4, 5].map((s) => W.roadblockPlan(s, 'minder'));
ok(!ontspannen[0] && !ontspannen[1] && !ontspannen[2] && ontspannen[3] && ontspannen[4], 'Ontspannen: pas bij vier sterren', ontspannen);
ok(ontspannen[3].every > normaal[3].every, 'Ontspannen: minder vaak dan Normaal');
const pittig = [1, 2, 3, 4, 5].map((s) => W.roadblockPlan(s, 'meer'));
ok(!pittig[0] && pittig[1] && pittig[2], 'Pittig: al bij twee sterren', pittig);
ok(pittig[1].every > 0 && pittig[1].life > 0 && Number.isFinite(pittig[1].every), 'twee sterren heeft een eigen, eindig ritme (de tabel heeft daar 0)', pittig[1]);
ok(pittig[2].every < normaal[2].every && pittig[4].every < normaal[4].every, 'Pittig: vaker dan Normaal');
ok(W.roadblockPlan(3, 'onzin').every === normaal[2].every, 'een onbekende keuze is Normaal');
ok(W.roadblockPlan(0, 'meer') === null && W.roadblockPlan(NaN, 'meer') === null, 'zonder sterren nooit een versperring');

// --- de actieve stand van de save ---
D.setActiveDifficulty({ level: 'standaard', custom: {} });
ok(W.roadblockPlan(2) === null && !!W.roadblockPlan(3), 'Normaal (actief): vanaf drie sterren');
D.setActiveLevel('uitdagend');
ok(!!W.roadblockPlan(2), 'Pittig (actief): al bij twee sterren');
D.setActiveLevel('ontspannen');
ok(W.roadblockPlan(3) === null && !!W.roadblockPlan(4), 'Ontspannen (actief): pas bij vier sterren');
ok(W.loseAfterOf(W.levelOf(2)) < W.levelOf(2).loseAfter, 'Ontspannen: de politie raak je sneller kwijt');
D.setActiveLevel('uitdagend');
ok(W.cooldownOf(W.levelOf(2)) > W.levelOf(2).cooldown, 'Pittig: een ster blijft langer staan (lastig te ontsnappen)');
D.setActiveDifficulty({ level: 'standaard', custom: {} });

// --- de bedrading in police.js ---
const police = fs.readFileSync(path.join(ROOT, 'game/js/police.js'), 'utf8');
const tr = police.slice(police.indexOf('function tryRoadblock('), police.indexOf('function updateRoadblocks('));
ok(/const plan = roadblockPlan\(world\.wanted\)/.test(tr) && /if \(!plan \|\|/.test(tr), 'tryRoadblock vraagt het plan van het actieve niveau');
ok(/until: world\.time \+ plan\.life/.test(tr) && /nextRoadblockAt = world\.time \+ plan\.every/.test(tr), 'levensduur en ritme komen uit het plan');
ok(!/ROADBLOCK_WANTED/.test(police), 'geen vaste drempel van drie sterren meer');

console.log(fails ? `wegversperring_test: ${fails}/${n} FAIL` : `wegversperring_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
