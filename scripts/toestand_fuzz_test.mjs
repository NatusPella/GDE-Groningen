// Toestands-fuzz (QA 13-12):  node scripts/toestand_fuzz_test.mjs
// 1. het pure deel (fuzzlib.mjs): zelfde zaad zelfde reeks, de verkleining vindt de kleinste reeks, een worp telt als schending;
// 2. de invarianten (game/js/invariantswatch.js) op nepwerelden: elke regel slaat aan op zijn fout en zwijgt op een gezonde wereld;
// 3. de solokern met de echte spelmodules: herhaalbaar (twee keer hetzelfde zaad geeft dezelfde eindstaat), geen schending op
//    de vaste zaden, de reeksen bereiken rijden, zwemmen, film, neergaan, pauze, bewaren en laden;
// 4. het bewijs dat de fuzz iets vangt: vier ingeplante fouten (mutanten) worden elk gevonden en tot een handvol acties verkleind;
// 5. de Samen-spelen-kern: berichten met rommel van elke plek, wegvallen en overdragen; geen worp, één host na afloop.
// Bekende schendingen staan in scripts/qa/fuzz/bekend.json en maken deze test niet rood; een nieuwe wel.
// Zonder gevendorde three.js is dit een SKIP (scripts/lib/threeskip.mjs). Geen echte opslag: de opslag is die van node3d.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { maakReeks, maakRng, speel, verklein, fuzzZaad, handtekening, reproBestand } from './qa/fuzz/fuzzlib.mjs';
import { checkState, createInvariantWatch, fouten, MODES } from '../game/js/invariantswatch.js';
import { skipIfThreeMissing } from './lib/threeskip.mjs';

let n = 0, fails = 0;
const ok = async (name, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };

// ---------------------------------------------------------------- 1. het pure deel
const NEPVOCAB = [{ naam: 'a', gewicht: 5, maak: (r) => ({ a: 'a', v: r.int(0, 9) }) }, { naam: 'b', gewicht: 1, maak: () => ({ a: 'b' }) }];
// een nepkern die faalt zodra na een 'b' ooit een 'a' met v === 7 komt
const nepKern = async () => { let b = false; return { pas(x) { if (x.a === 'b') b = true; if (x.a === 'gooi') throw new Error('boem'); return b && x.a === 'a' && x.v === 7 ? [{ id: 'nep', ernst: 'fout', tekst: 'b en dan 7' }] : [{ id: 'let-op', ernst: 'waarschuwing', tekst: 'w' }]; }, eind: () => [], staat: () => String(b) }; };
await ok('zelfde zaad geeft dezelfde reeks, een ander zaad een andere', () => {
  assert.deepEqual(maakReeks(7, 50, NEPVOCAB), maakReeks(7, 50, NEPVOCAB));
  assert.notDeepEqual(maakReeks(7, 50, NEPVOCAB), maakReeks(8, 50, NEPVOCAB));
  const r = maakRng(3); for (let i = 0; i < 200; i++) { const v = r.int(2, 5); assert.ok(v >= 2 && v <= 5); }
});
await ok('een schending stopt de reeks op de juiste actie; waarschuwingen maken niet rood', async () => {
  const r = await speel(nepKern, [{ a: 'a', v: 7 }, { a: 'b' }, { a: 'a', v: 1 }, { a: 'a', v: 7 }, { a: 'a', v: 2 }]);
  assert.equal(r.ok, false); assert.equal(r.index, 3); assert.equal(r.schending.id, 'nep');
  const g = await speel(nepKern, [{ a: 'a', v: 7 }, { a: 'a', v: 1 }]);
  assert.equal(g.ok, true); assert.deepEqual(g.waarschuwingen.map((w) => w.id), ['let-op']);
});
await ok('een worp in de kern is een schending met een handtekening', async () => {
  const r = await speel(nepKern, [{ a: 'a', v: 1 }, { a: 'gooi' }]);
  assert.equal(r.ok, false); assert.equal(r.schending.id, 'gooit'); assert.match(r.schending.tekst, /boem/); assert.match(handtekening(r.schending), /^gooit@/);
});
await ok('de verkleining vindt de kleinste reeks (twee acties uit honderden)', async () => {
  let gevonden = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const r = await fuzzZaad(nepKern, NEPVOCAB, seed, { acties: 300, budget: 400 });
    if (r.ok) continue;
    gevonden++;
    assert.deepEqual(r.klein, [{ a: 'b' }, { a: 'a', v: 7 }], `zaad ${seed}: ${JSON.stringify(r.klein)}`);
    assert.ok(r.beurten <= 400);
  }
  assert.ok(gevonden >= 20, `de nepfout wordt gevonden (${gevonden}/30)`);
});
await ok('de verkleining houdt zich aan het budget en geeft altijd een falende reeks terug', async () => {
  const reeks = Array.from({ length: 64 }, (_, i) => i);
  let beurten = 0;
  const faalt = async (k) => { beurten++; return k.includes(5) && k.includes(40) && k.includes(63); };
  const r = await verklein(reeks, faalt, { budget: 300 });
  assert.deepEqual(r.acties, [5, 40, 63]);
  const krap = await verklein(reeks, faalt, { budget: 6 });
  assert.ok(krap.beurten <= 6 && [5, 40, 63].every((x) => krap.acties.includes(x)));
});

// ---------------------------------------------------------------- 2. de invarianten
const gezond = () => ({ player: { x: 1, y: 2, z: 0, angle: 0, vx: 0, vy: 0, inVehicle: null }, money: 500, health: 100, armor: 0, wanted: 0, clock: 12, time: 10, vehicles: [{ x: 1, y: 1, angle: 0, speed: 0 }], pedestrians: [], stats: { kills: 0, missionsDone: 2 }, input: {} });
const ids = (lijst) => lijst.map((v) => v.id);
await ok('een gezonde wereld geeft geen schending', () => { assert.deepEqual(checkState(gezond()), []); assert.deepEqual(createInvariantWatch().check(gezond(), {}, 1 / 60), []); });
await ok('elke toestandsregel slaat aan op zijn fout', () => {
  const geval = (id, f) => { const w = gezond(); f(w); assert.ok(ids(checkState(w)).includes(id), `${id}: ${JSON.stringify(ids(checkState(w)))}`); };
  geval('nan-speler', (w) => { w.player.x = NaN; });
  geval('nan-speler', (w) => { w.player.vy = Infinity; });
  geval('buiten-wereld', (w) => { w.player.x = 9e6; });
  geval('onder-wereld', (w) => { w.player.z = -200; });
  geval('nan-geld', (w) => { w.money = NaN; });
  geval('geld-negatief', (w) => { w.money = -1; });
  geval('gezondheid', (w) => { w.health = NaN; });
  geval('gezocht', (w) => { w.wanted = 6; });
  geval('klok', (w) => { w.clock = 25; });
  geval('nan-voertuig', (w) => { w.vehicles[0].x = NaN; });
  geval('nan-voertuig', (w) => { w.player.inVehicle = { x: 0, y: 0, angle: NaN, speed: 0, special: true }; });
  geval('voertuig-en-zwemmen', (w) => { w.player.inVehicle = w.vehicles[0]; w.player.water = 'swim'; });
  geval('spookvoertuig', (w) => { w.player.inVehicle = { x: 0, y: 0, angle: 0, speed: 0 }; });
  geval('teller', (w) => { w.stats.kills = -1; });
  for (let i = 0; i < MODES.length; i++) for (let j = i + 1; j < MODES.length; j++) geval('dubbele-modus', (w) => { w[MODES[i]] = {}; w[MODES[j]] = {}; });
  assert.deepEqual(checkState({ ...gezond(), pigeonMode: {} }), [], 'één modus mag');
});
await ok('tellers en tijd gaan niet terug, behalve na een lading', () => {
  const watch = createInvariantWatch(), w = gezond();
  assert.deepEqual(watch.check(w, { progress: 4 }, 1), []);
  w.stats.missionsDone = 1; w.time = 5;
  assert.deepEqual(ids(fouten(watch.check(w, { progress: 3 }, 1))).sort(), ['teller-terug', 'tijd-terug', 'voortgang-terug']);
  watch.noteLoad(); w.stats.missionsDone = 0; w.time = 0;
  assert.deepEqual(watch.check(w, { progress: 0 }, 1), [], 'na noteLoad begint de vergelijking opnieuw');
  assert.equal(watch.totals().list.length, 3);
});
await ok('een toestand zonder eigenaar die te lang duurt is een waarschuwing, met eigenaar niet', () => {
  const loop = (zet, ctx, s) => { const watch = createInvariantWatch(), w = gezond(); zet(w); let laatst = []; for (let t = 0; t < s; t++) laatst = watch.check(w, ctx, 1); return ids(laatst); };
  assert.deepEqual(loop((w) => { w.cameraOverride = {}; }, {}, 19), []);
  assert.deepEqual(loop((w) => { w.cameraOverride = {}; }, {}, 25), ['camera-hangt']);
  assert.deepEqual(loop((w) => { w.cameraOverride = {}; }, { cinematic: true }, 60), []);
  assert.deepEqual(loop((w) => { w.cameraOverride = {}; }, { busy: true }, 60), []);
  assert.deepEqual(loop((w) => { w.cameraOverride = {}; w.padelGame = {}; }, {}, 60), []);
  assert.deepEqual(loop((w) => { w.input.blocked = true; }, { menuOpen: false }, 25), ['invoer-hangt']);
  assert.deepEqual(loop((w) => { w.input.blocked = true; w.paused = true; }, { menuOpen: true }, 60), []);
  assert.deepEqual(loop((w) => { w.paused = true; }, { menuOpen: false }, 25), ['pauze-hangt']);
  assert.deepEqual(loop((w) => { w.pendingRespawn = {}; }, {}, 45), ['respawn-hangt']);
  assert.deepEqual(loop((w) => { w.challengeHoldPlayer = true; }, {}, 25), ['speler-vastgehouden']);
});

// ---------------------------------------------------------------- 3 tot 5. de echte kernen
let T;
try { T = await import('./toestand_fuzz.mjs'); await T.kernen(); } catch (e) { skipIfThreeMissing('toestand_fuzz_test.mjs', e); throw e; }
const K = await T.kernen();
const bekend = T.leesBekend();
const SOLO = { seed: 1, runs: 24, acties: 140 };

await ok('solokern: hetzelfde zaad geeft twee keer dezelfde eindstaat', async () => {
  for (const seed of [3, 11, 29, 5, 17, 23]) {
    const reeks = maakReeks(seed, 140, K.solo.vocab);
    const a = await speel(K.solo.maak, reeks, { seed }), b = await speel(K.solo.maak, reeks, { seed });
    assert.equal(a.staat, b.staat, `zaad ${seed}`); assert.equal(a.ok, b.ok);
  }
});
let solo = null;
await ok(`solokern: geen nieuwe schending op ${SOLO.runs} zaden van ${SOLO.acties} acties`, async () => {
  solo = await T.fuzz({ kern: 'solo', ...SOLO, bekend });
  assert.deepEqual(solo.nieuw.map((s) => `zaad ${s.seed}: ${s.handtekening}: ${s.schending.tekst} (${s.klein.length} acties: ${JSON.stringify(s.klein).slice(0, 300)})`), []);
});
await ok('solokern: de reeksen komen in elke toestand die de kern kent', () => {
  for (const d of ['in-voertuig', 'rijden', 'zwemmen', 'film', 'neer', 'pauze', 'bewaard', 'geladen']) assert.ok(solo && solo.dekking[d] >= 2, `${d} bereikt in ${(solo && solo.dekking[d]) || 0} runs`);
});
const { MUTANTEN } = await import('./qa/fuzz/kern_solo.mjs');
const VERWACHT = { 'nan-uitstap': 'nan-speler', 'dubbele-modus': 'dubbele-modus', bevroren: 'vastloper', 'teller-terug': 'teller-terug' };
for (const mutant of MUTANTEN) {
  await ok(`mutant ${mutant}: gevonden als ${VERWACHT[mutant]} en verkleind tot hooguit 6 acties`, async () => {
    const r = await T.fuzz({ kern: 'solo', seed: 1, runs: 60, acties: 150, mutant, budget: 150, stopNa: 3, bekend: { solo: [], samen: [] } });
    const raak = r.schendingen.filter((s) => s.handtekening === VERWACHT[mutant] && !s.dubbel);
    assert.ok(raak.length >= 1, `gevonden in ${raak.length} runs (alles: ${r.schendingen.map((s) => s.handtekening).join(', ')})`);
    const kleinste = Math.min(...raak.map((s) => s.klein.length));
    assert.ok(kleinste <= 6, `kleinste reproductie heeft ${kleinste} acties`);
    // de reproductie is herhaalbaar: opnieuw afspelen geeft dezelfde schending
    const s = raak.find((x) => x.klein.length === kleinste);
    const weer = await speel(K.solo.maak, s.klein, { mutant, seed: s.seed });
    assert.equal(handtekening(weer.schending), VERWACHT[mutant]);
    const zonder = await speel(K.solo.maak, s.klein, { seed: s.seed });
    assert.equal(zonder.ok, true, 'zonder de mutant is dezelfde reeks gezond');
    if (mutant === 'dubbele-modus') { // het bewaarde bestand geeft in een VERS proces dezelfde schending (de reproductie is echt herhaalbaar)
      const bestand = path.join(os.tmpdir(), `gde-fuzz-repro-${process.pid}.json`);
      fs.writeFileSync(bestand, JSON.stringify(reproBestand('solo', s, { mutant })));
      try {
        const p = spawnSync(process.execPath, [fileURLToPath(new URL('./toestand_fuzz.mjs', import.meta.url)), '--replay=' + bestand], { encoding: 'utf8', timeout: 60000 });
        assert.equal(p.status, 1, `replay in een vers proces: ${p.stdout}${p.stderr}`);
        assert.match(p.stdout, /dubbele-modus/);
      } finally { fs.rmSync(bestand, { force: true }); }
    }
  });
}
await ok('samenkern: berichten met rommel, wegvallen en overdragen geven geen nieuwe schending', async () => {
  const r = await T.fuzz({ kern: 'samen', seed: 1, runs: 10, acties: 80, budget: 60, bekend });
  assert.deepEqual(r.nieuw.map((s) => `zaad ${s.seed}: ${s.handtekening}: ${s.schending.tekst} (${s.klein.length} acties: ${JSON.stringify(s.klein).slice(0, 400)})`), []);
  const { SOORTEN } = await import('./qa/fuzz/kern_samen.mjs');
  assert.ok(SOORTEN.length >= 80, `de soorten berichten komen uit coopnet.js (${SOORTEN.length})`);
});

for (const [mutant, verwacht] of [['samen-nan', /^nan-geld$/], ['samen-gooit', /^gooit@/]]) {
  await ok(`samenkern, mutant ${mutant}: gevonden en verkleind tot hooguit 3 acties`, async () => {
    const r = await T.fuzz({ kern: 'samen', seed: 1, runs: 8, acties: 80, mutant, budget: 60, stopNa: 1, bekend: { solo: [], samen: [] } });
    const raak = r.schendingen.filter((s) => verwacht.test(s.handtekening));
    assert.ok(raak.length >= 1, `gevonden in ${raak.length} van 8 zaden`);
    assert.ok(Math.min(...raak.map((s) => s.klein.length)) <= 3, `kleinste: ${Math.min(...raak.map((s) => s.klein.length))} acties`);
  });
}

console.log(`${n - fails}/${n} toestand_fuzz`);
process.exit(fails ? 1 : 0);
