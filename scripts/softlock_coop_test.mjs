// Samen spelen en het softlock-vangnet (01-12):   node scripts/softlock_coop_test.mjs
// Het vangnet is per speler (voortgang per speler, #429): elke speler heeft een eigen stilstandsteller, een eigen stap en een eigen knop.
// - een gast met de knop: alleen zijn eigen stand verandert, de stand van de gastheer niet
// - de gastheer wisselt midden in de stilstand: de tellers van niemand veranderen (de rol is geen invoer)
// - een gast valt weg: de anderen merken niets; sluit hij later aan, dan begint hij zelf bij nul op zijn eigen stap
// - een gast in de missie van de gastheer stapt eerst uit (storyskip.js); de redding raakt de missie van de gastheer niet
import fs from 'node:fs';
import './node3d.mjs';
const { STEPS } = await import('../game/js/storyarc.js');
const S = await import('../game/js/softlock.js');
const K = await import('../game/js/storyskip.js');
const { coopStoryHost } = await import('./storyskip_coop.mjs');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// drie spelers, elk een eigen stap en eigen beweging; de rol (host of gast) is geen invoer van het vangnet
const mk = (id, step, still) => ({ id, step, still, st: S.nieuwStall(), fired: [], x: 0, y: 0, role: 'gast' });
const players = [mk('host', 'M01', true), mk('gast1', 'N1', true), mk('gast2', 'M02', false)];
const tick = (p, dt = 1) => {
  if (!p.still) p.x += 3;
  const r = S.stepStall(p.st, dt, { key: p.step, x: p.x, y: p.y, busy: false, narrative: false });
  if (r.fire) p.fired.push([r.fire, Math.round(r.t)]);
};
players[0].role = 'host';
for (let s = 0; s < 300; s++) for (const p of players) tick(p);
ok(players[0].fired.length === 2 && players[1].fired.length === 2, 'wie stilstaat krijgt zijn eigen hint en ingreep, host en gast gelijk', JSON.stringify(players.map((p) => p.fired)));
ok(players[2].fired.length === 0, 'wie loopt wordt met rust gelaten');
ok(players[0].st.key === 'M01' && players[1].st.key === 'N1', 'elke teller houdt zijn eigen stap');

// de gastheer wisselt (#439): rollen draaien om; de tellers lopen door zonder terugzetten
const voor = players.map((p) => p.st.t);
players[0].role = 'gast'; players[1].role = 'host';
for (let s = 0; s < 60; s++) for (const p of players) tick(p);
ok(players[0].st.t > voor[0] && players[1].st.t > voor[1], 'een hostwissel zet de stilstand niet terug en versnelt hem niet');
ok(players[0].fired.length === 3 || players[0].fired.length === 2, 'na de wissel gaat het ingrijpen op zijn eigen ritme door', JSON.stringify(players[0].fired));

// een gast valt weg; de anderen gaan door; hij sluit later aan en begint bij nul
const doorHost = players[0].fired.length;
players.splice(1, 1);
for (let s = 0; s < 130; s++) for (const p of players) tick(p);
ok(players.length === 2 && players[0].fired.length > doorHost, 'als een gast wegvalt gaat de teller van de ander door');
const laat = mk('gast1', 'N1', true);
players.push(laat);
for (let s = 0; s < 119; s++) tick(laat);
ok(laat.fired.length === 0, 'een gast die later aansluit begint bij nul (geen erfenis van de teller van een ander)');
tick(laat); tick(laat);
ok(laat.fired.length === 1 && laat.fired[0][0] === 'hint', 'en krijgt zijn eigen hint na 120 s');

// de beslissing hangt alleen van de eigen toestand af
{
  const eigen = { blockers: [], hasPlace: true, nearGoal: false, stalledS: 240, noSkip: false };
  ok(S.decideAssist(eigen).join() === 'bring', 'het ingrijpen kent geen rol');
  ok(!('role' in eigen) && !/coopRole|isHost|host/.test(read('game/js/softlock.js').replace(/\/\/.*$/gm, '')), 'softlock.js kent geen host of gast');
}

// een gast in de missie van de gastheer: eerst uitstappen, de redding raakt die missie niet
const m = STEPS.find((s) => s.kind === 'mission');
ok(K.skipBlockers(m, { clientInHostMission: true }).length === 1, 'een gast in de missie van de gastheer mag niet overslaan voor hij uitstapt');
ok(K.skipBlockers(m, { clientInHostMission: false }).length === 0, 'een gast buiten de missie mag zijn eigen stap overslaan');
const story = read('game/js/story.js');
const rescue = story.slice(story.indexOf('export function storyRescue'), story.indexOf('// --- save ---'));
ok(rescue.includes('isMissionActive()') && !/coopRole|sendEvent|broadcast|peer|send\(/.test(rescue), 'storyRescue raakt alleen het eigen lichaam en kent geen netwerk');
ok(rescue.indexOf('isMissionActive()') < rescue.indexOf('releaseAllPlay'), 'een lopende missie wordt niet door de redding gestopt');
const tick_src = story.slice(story.indexOf('function softlockTick'), story.indexOf('const gateOpenNow'));
ok(!/coopRole|sendEvent|broadcast|peer|send\(/.test(tick_src), 'softlockTick kent geen netwerk');
// niets van het vangnet komt in een save of een snapshot: de voortgang per speler blijft zoals hij was
const save = story.slice(story.indexOf('export function getStorySave'), story.indexOf('export function storyGateProgress'));
ok(!/rescuedAt|skipForced|stall/.test(save), 'de verhaalsave bevat niets van het vangnet (geen savewijziging)');
ok(coopStoryHost().ok, 'een gast schrijft alleen in zijn eigen verhaalstand (de overslag)', coopStoryHost().info);
const safety = read('game/js/safety.js');
ok(/function bringToGoal[\s\S]{0,700}storyActions\.rescue\(\)/.test(safety), 'de knop gebruikt dezelfde redding op het eigen lichaam');
ok(!/coopRole|sendEvent|broadcast/.test(safety.slice(safety.indexOf('export function releaseAll'), safety.indexOf('function unstuck'))), 'releaseAll en bringToGoal sturen niets naar anderen');

console.log(`softlock_coop_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
