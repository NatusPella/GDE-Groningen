// De poort van een cutscene (game/js/cutsceneready.js, tileready.js, #1354): node scripts/cutsceneready_test.mjs
// Een scène is niet klaar zolang een tegel of job op het shotpad openstaat, wordt zwart bij een voelbare wacht, en valt na de maximumtijd
// terug (de film gaat door). Met een nepwereld: een eigen klok, een eigen frame-lus en tellers die we zelf leegmaken.
import { ensureCutsceneReady, posesFromScene, gateCounts, gateChained, START } from '../game/js/cutsceneready.js';
import { CUT, emptyCounts, shotRegions } from '../game/js/tileready.js';
import { collectReady, legacyPending, toReadinessQuery } from '../game/js/readysensors.js';
import { readiness } from '../game/js/cutscenewarm.js';
import { programsPending } from '../game/js/programwarm.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// een nepwereld met een klok en een frame-lus die we met de hand draaien
function world(counts) {
  let t = 0; const frames = []; const log = { warm: [], fade: [], flags: [] };
  const env = {
    now: () => t,
    counts: () => (typeof counts === 'function' ? counts(t) : counts),
    warm: (g) => log.warm.push(g),
    fade: (k, ms) => log.fade.push([k, ms]),
    flags: (f) => log.flags.push(f.loading),
    schedule: (fn) => frames.push(fn),
  };
  const run = (ms, step = 16) => { const end = t + ms; while (t < end) { t += step; const f = frames.splice(0); for (const fn of f) fn(); } };
  return { env, log, run, now: () => t };
}
const poses = [{ position: { x: 0, y: 0, z: 3 }, lookAt: { x: 30, y: 0, z: 1 }, actors: [{ x: 15, y: 2 }] }, { position: { x: 120, y: 0, z: 3 }, lookAt: { x: 150, y: 0, z: 1 } }];

// 1. alles klaar: de scène begint zonder zwart, na minMs en calmTicks
{
  const w = world(emptyCounts());
  const g = ensureCutsceneReady(poses, { env: w.env });
  let r = null; g.promise.then((x) => { r = x; });
  ok(g.regions.length >= 2 && w.log.warm.length === g.regions.length, 'elk gebied van het pad wordt vooruit gewarmd');
  w.run(2000); await Promise.resolve();
  ok(r && r.ready && !r.timedOut && !r.black && w.log.fade.length === 0, 'alles klaar: geen zwart, geen wachttijd van betekenis', JSON.stringify(r));
  ok(r.waitedMs >= CUT.minMs, 'toch minstens minMs (de streams volgen het focus)');
}

// 2. een gebouw op het pad staat er nog niet: wachten, zwart na blackAfterMs, daarna klaar en het zwart weg
{
  const w = world((t) => (t < 1500 ? { ...emptyCounts(), geometry: 1 } : emptyCounts()));
  const g = ensureCutsceneReady(poses, { env: w.env });
  let r = null; g.promise.then((x) => { r = x; });
  w.run(200); await Promise.resolve();
  ok(r === null && w.log.fade.length === 0, 'een gebouw mist: nog niet klaar, nog geen zwart');
  w.run(300); await Promise.resolve();
  ok(r === null && w.log.fade.length === 1 && w.log.fade[0][0] === 1, 'te lang wachten: het beeld duikt naar zwart');
  ok(w.log.flags.includes(true), 'onder zwart krijgt het streamen het laadbudget');
  w.run(2500); await Promise.resolve();
  ok(r && r.ready && r.black, 'tegel binnen: klaar');
  ok(w.log.fade.length === 2 && w.log.fade[1][0] === 0 && w.log.flags[w.log.flags.length - 1] === false, 'het zwart gaat weg en de vlag gaat terug');
}

// F4b: mist de kaart zelf nog (een tegel of rij) bij de eerste meting, dan wordt het een echte wacht: de duik begint meteen, uit het laatste
// beeld van het spel, en is een uitduik (nooit 0 ms: geen harde zwarte flits)
{
  const w = world((t) => (t < 1500 ? { ...emptyCounts(), data: 1 } : emptyCounts()));
  const g = ensureCutsceneReady(poses, { env: w.env });
  let r = null; g.promise.then((x) => { r = x; });
  w.run(20); await Promise.resolve();
  ok(r === null && w.log.fade.length === 1 && w.log.fade[0][0] === 1 && w.log.fade[0][1] >= 200, 'F4b: een tegel mist bij de eerste meting: meteen een zachte duik naar zwart', JSON.stringify(w.log.fade));
  w.run(2500); await Promise.resolve();
  ok(r && r.ready && w.log.fade[1][0] === 0 && w.log.fade[1][1] >= 200, 'F4b: en een zachte weg terug');
}
// F4b: klaar terwijl de duik nog loopt: eerst de duik afmaken en minBlackMs zwart, dan pas terug (een duik die halverwege omkeert is een flits)
{
  const w = world((t) => (t < 320 ? { ...emptyCounts(), gpu: 1 } : emptyCounts()));
  const g = ensureCutsceneReady(poses, { env: w.env });
  let r = null; g.promise.then((x) => { r = x; });
  let tBlack = null, tBack = null;
  for (let i = 0; i < 120 && !tBack; i++) { w.run(16); if (tBlack === null && w.log.fade.length >= 1) tBlack = w.now(); if (w.log.fade.length >= 2) tBack = w.now(); }
  await Promise.resolve();
  ok(tBlack !== null && tBack !== null && tBack - tBlack >= START.fadeOutMs + START.minBlackMs - 16, 'F4b: geen flits: het zwart blijft minstens de uitduik plus minBlackMs', `${tBlack} ${tBack}`);
  ok(r && r.ready && r.black, 'F4b: daarna klaar, met zwart gemeld');
}
// F4b: voorgeladen (niets open): geen zwart en een stilstaand eerste beeld van hoogstens 300 ms
{
  const w = world(emptyCounts());
  const g = ensureCutsceneReady(poses, { env: w.env });
  let r = null; g.promise.then((x) => { r = x; });
  let t = null;
  for (let i = 0; i < 60 && r === null; i++) { w.run(16); await Promise.resolve(); if (r && t === null) t = w.now(); }
  ok(r && r.ready && !r.black && w.log.fade.length === 0 && t <= 300, 'F4b: voorgeladen: geen zwart, de klok loopt binnen 0,3 s', String(t));
}
// F4b: de tellers van de poort (gateCounts): alleen de buurt, en binnen een kamerset niets van de straat
{
  const base = { data: 0, colliders: 0, geometry: 180, gpu: 0, lod: 2, population: 3, detail: { buildings: 120, roads: 60, buildingsNear: 0, roadsNear: 0, prewarm: 277, country: 0, water: 0 } };
  const out = gateCounts(base, { prewarmNear: 0 });
  ok(out.geometry === 0 && out.lod === 2 && out.population === 3, 'F4b: gebouwen en wegen buiten de nabije ring en de verre vooruit-warm houden de scène niet tegen', JSON.stringify(out));
  ok(gateCounts({ ...base, detail: { ...base.detail, roadsNear: 4 } }, { prewarmNear: 3 }).geometry === 7, 'F4b: wat in de buurt mist telt wel (wegen en de nabije vooruit-warm)');
  const ind = gateCounts({ ...base, gpu: 5, data: 1, detail: { ...base.detail, roadsNear: 4 } }, { indoor: true, prewarmNear: 9, extra: { data: 2, colliders: 1 } });
  ok(ind.geometry === 0 && ind.lod === 0 && ind.population === 0 && ind.gpu === 5 && ind.data === 3 && ind.colliders === 1, 'F4b: kamerset: alleen de kaart en de shaders van de set tellen', JSON.stringify(ind));
  ok(gateCounts({ geometry: 4 }).geometry === 4 && gateCounts(null).geometry === 0, 'F4b: zonder detail de oude geometrie; zonder meting niets');
}

// F4b: een programma dat nooit klaar meldt (een driver die een nooit getekend programma niet afmaakt) hield de scène 8 s onder zwart: met maxAgeMs
// telt het na die tijd niet meer; zonder grens (het laadscherm) telt het wel
{
  const done = new Set();
  const gl = { getExtension: () => ({ COMPLETION_STATUS_KHR: 1 }), getProgramParameter: (prog) => done.has(prog) };
  const r = { info: { programs: [{ program: 'a' }, { program: 'b' }] }, getContext: () => gl };
  ok(programsPending(r, 2500, 1000) === 2, 'F4b: twee nieuwe programmas linken nog');
  done.add('a');
  ok(programsPending(r, 2500, 2000) === 1, 'F4b: een gelinkt programma telt niet meer');
  ok(programsPending(r, 2500, 4000) === 0 && programsPending(r, Infinity, 4000) === 1, 'F4b: een programma dat na maxAgeMs nog niet linkt, houdt de poort niet meer vast (zonder grens wel)');
}

// 3. elk niveau houdt de scène tegen (een job op het shotpad)
for (const level of ['colliders', 'geometry', 'gpu', 'lod', 'population']) {
  const w = world((t) => (t < 800 ? { ...emptyCounts(), [level]: 2 } : emptyCounts()));
  const g = ensureCutsceneReady(poses, { env: w.env, black: false });
  let r = null; g.promise.then((x) => { r = x; });
  w.run(700); await Promise.resolve();
  ok(r === null, `niet klaar zolang ${level} openstaat`);
  w.run(2000); await Promise.resolve();
  ok(r && r.ready, `klaar zodra ${level} leeg is`);
}

// 4. een job die nooit klaar komt: time-out, de film gaat door (nooit eeuwig hangen), met een nette melding
{
  const w = world({ ...emptyCounts(), population: 3 });
  const g = ensureCutsceneReady(poses, { env: w.env });
  let r = null; g.promise.then((x) => { r = x; });
  w.run(CUT.startMaxMs - 200); await Promise.resolve();
  ok(r === null, 'vlak voor de maximumtijd: nog wachten');
  w.run(500); await Promise.resolve();
  ok(r && r.timedOut && !r.ready && r.text.length > 0, 'na de maximumtijd: terugval met melding', JSON.stringify(r));
  ok(w.log.fade[w.log.fade.length - 1][0] === 0, 'ook na een time-out komt het beeld terug uit zwart');
}
{
  const w = world({ ...emptyCounts(), gpu: 1 });
  const g = ensureCutsceneReady(poses, { env: w.env, shot: true });
  let r = null; g.promise.then((x) => { r = x; });
  w.run(CUT.shotMaxMs + 200); await Promise.resolve();
  ok(r && r.timedOut, 'een shot-wissel wacht korter (shotMaxMs) dan het begin van een scène');
}

// 5. annuleren (de scène wordt overgeslagen): het zwart weg, de vlaggen terug, geen tweede uitkomst
{
  const w = world({ ...emptyCounts(), geometry: 5 });
  const g = ensureCutsceneReady(poses, { env: w.env });
  let r = null; g.promise.then((x) => { r = x; });
  w.run(600); g.cancel(); await Promise.resolve();
  ok(r && r.cancelled && w.log.fade[w.log.fade.length - 1][0] === 0 && w.log.flags[w.log.flags.length - 1] === false, 'cancel: zwart weg en vlag terug');
  w.run(CUT.startMaxMs); ok(w.log.fade.filter((f) => f[0] === 1).length === 1, 'na cancel geen nieuw zwart');
}

// 6. een kapotte meting mag de scène niet laten hangen
{
  const w = world(null); w.env.counts = () => { throw new Error('kapot'); };
  const g = ensureCutsceneReady(poses, { env: w.env });
  let r = null; g.promise.then((x) => { r = x; });
  w.run(100); await Promise.resolve();
  ok(r && r.timedOut && /kapot/.test(r.error), 'een gooiende meting: de poort geeft op (de film gaat door)');
}
// zonder gebieden (geen camerastanden) is er niets om op te wachten behalve het focus
{
  const w = world(emptyCounts());
  const g = ensureCutsceneReady([], { env: w.env });
  ok(g.regions.length === 0, 'geen standen: geen gebieden');
  g.cancel();
}

// 7. de camerastanden uit een gecompileerde scène (mock van cutscript.js)
const mock = {
  shots: [{ t: 0 }, { t: 3 }],
  sample: (t) => ({ camera: { position: { x: t * 20, y: 0, z: 2 }, lookAt: { x: t * 20 + 10, y: 0, z: 1 } }, actors: { a: { x: t * 20 + 5, y: 1 }, b: { x: NaN, y: 0 } } }),
};
const ps = posesFromScene(mock, { x: 0, y: 0 }, 6);
ok(ps.length >= 7 && ps.every((q) => q.position && q.lookAt), 'posesFromScene: elke seconde een stand', String(ps.length));
ok(ps.every((q) => q.actors.length === 1), 'acteurs met een kapotte plek vallen weg');
ok(posesFromScene(null, {}, 5).length === 0 && posesFromScene({ sample() { throw new Error('x'); } }, {}, 5).length === 0, 'posesFromScene: kapotte scène geeft niets');
ok(shotRegions(ps).length > 0, 'de standen worden gebieden');

// 8. de sensoren: de oude definitie tegenover de nieuwe
const c = collectReady({ tilesMissing: () => 0, buildings: () => 0, roads: () => 0, programs: () => 3, textures: () => 2, far: () => 1, peopleMissing: () => 4, rigsWaiting: () => 1 });
ok(c.gpu === 5 && c.lod === 1 && c.population === 5 && c.geometry === 0 && c.total === 11, 'collectReady telt per niveau', JSON.stringify(c));
ok(legacyPending(c) === 0, 'de oude definitie noemt dit klaar (dat was het probleem)');
ok(!readiness(toReadinessQuery(c), true).ready && readiness(toReadinessQuery(c), true).reason === 'gpu', 'de wachtpoort van een sprong wacht nu op shaders en texturen');
ok(readiness(toReadinessQuery(collectReady({ far: () => 2 })), false).reason === 'verre laag' && readiness(toReadinessQuery(collectReady({ peopleMissing: () => 1 })), false).reason === 'bevolking', 'ook de snelle check kijkt naar verre laag en bevolking');
ok(readiness(toReadinessQuery(collectReady({})), true).ready, 'lege bronnen: klaar');
ok(collectReady({ buildings: () => { throw new Error('x'); }, roads: () => NaN }).total === 0, 'een gooiende of NaN-bron telt als 0');

// #1522: een scène direct na een andere, op dezelfde plek, krijgt geen zwarte poort
{
  const A = [{ position: { x: 0, y: 0, z: 3 } }], B = [{ position: { x: 30, y: 10, z: 9 } }], FAR = [{ position: { x: 900, y: 0, z: 3 } }];
  ok(gateChained(A, B, 0.2), 'een scène die direct volgt op dezelfde plek: geen poort');
  ok(!gateChained(A, B, 5), 'na een pauze van seconden: wel de poort');
  ok(!gateChained(A, FAR, 0.2), 'een scène ver weg: wel de poort');
  ok(!gateChained(null, B, 0.2) && !gateChained(A, [], 0.2), 'zonder vorige scène of zonder standen: wel de poort');
  ok(!gateChained(A, B, -Infinity) && !gateChained(A, B, NaN), 'een onbekende tijd telt niet als direct');
}

console.log(`${n - fails}/${n} controles in orde`);
process.exit(fails ? 1 : 0);
