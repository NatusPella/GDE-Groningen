// Het bakspel van de snackwagen (G42, besluit eigenaar 11-12): rustig begin met één klant tegelijk, later drukker, op een feest- of
// wedstrijddag rijen; een fout kost fooi en nooit de dienst. Met een speler-bot die goed (maar menselijk traag) bakt rekenen we het
// loon per uur na tegen de S1-norm (scripts/lib/economiesim.mjs NORM).
//   node scripts/snackfry_test.mjs [--tabel]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../game/js/snackfryrules.js';
import { NORM, bijbaanLoon } from './lib/economiesim.mjs';

let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const rngVan = (seed = 7) => { let z = seed; return () => ((z = (z * 16807) % 2147483647) / 2147483647); };

t('de toetsen 1-5 en de snacks zijn verzonnen soorten, geen merken', () => {
  assert.deepEqual(Object.keys(F.KEY_TO_SNACK).sort(), ['1', '2', '3', '4', '5']);
  assert.equal(F.KEY_TO_SNACK['4'], 'eierbal');
  assert.equal(F.orderText({ friet: 2, kroket: 1, saus: 1 }), '2x friet, kroket en mayonaise');
  assert.equal(F.orderText({ eierbal: 1 }), 'eierbal');
});

t('rustig begin: de eerste twee klanten komen één voor één, met één snack', () => {
  const s = F.createShift({ rng: rngVan(3) });
  const arr = [];
  for (let k = 0; k < 200; k++) for (const e of F.step(s, 0.1)) if (e.type === 'arrive') arr.push(e);
  assert.equal(s.queue.length, 1, 'niemand anders wacht zolang de eerste klant er staat');
  assert.equal(F.friedCount(s.queue[0].order), 1);
  assert.deepEqual(F.drukte(0), { level: 'rustig', maxQueue: 1, arrive: 6, items: [1, 1] });
  assert.equal(F.drukte(0, 'feest').level, 'rustig', 'ook op een feestdag begint het rustig');
  assert.equal(F.drukte(3).maxQueue, 2);
  assert.equal(F.drukte(8).maxQueue, 3);
  assert.equal(F.drukte(8, 'feest').maxQueue, 4, 'rijen op een feest- of wedstrijddag');
  assert.ok(F.drukte(8, 'feest').arrive < F.drukte(8).arrive);
});

t('bakken: te vroeg is slap, goudbruin is goed, te laat verbrandt; elke fout kost een euro fooi', () => {
  const s = F.createShift({ rng: () => 0.51 }); // altijd een frikandel, geen saus
  while (!s.queue.length) F.step(s, 0.1);
  assert.deepEqual(s.queue[0].order, { frikandel: 1 });
  let ev = F.press(s, '3'); assert.equal(ev[0].type, 'drop');
  F.step(s, 1); ev = F.press(s, '3'); assert.equal(ev[0].type, 'raw', 'te vroeg');
  F.press(s, '3');
  let burnt = false;
  for (let k = 0; k < 120; k++) for (const e of F.step(s, 0.1)) if (e.type === 'burnt') burnt = true;
  assert.ok(burnt, 'te lang laten hangen verbrandt');
  assert.equal(s.fryer.length, 0, 'verbrand gaat weg');
  F.press(s, '3');
  F.step(s, F.SNACKS.frikandel.cook + 0.3);
  ev = F.press(s, '3');
  const served = ev.find((e) => e.type === 'served');
  assert.ok(served, 'goudbruin: de klant krijgt zijn frikandel');
  assert.equal(served.result.tip, F.TIP_MAX - 2, 'twee fouten: twee euro minder fooi');
  assert.equal(served.result.failed, false);
  assert.ok(served.result.base > 0);
});

t('nooit een mislukte dienst: tien fouten en een lange wachttijd geven nog steeds loon (zonder fooi)', () => {
  const s = F.createShift({ rng: () => 0.51 });
  while (!s.queue.length) F.step(s, 0.1);
  for (let k = 0; k < 10; k++) F.press(s, '5'); // saus waar niemand om vroeg
  for (let k = 0; k < 900; k++) F.step(s, 0.1); // 90 s wachten: de klant moppert, maar blijft
  assert.equal(s.queue.length >= 1, true);
  assert.equal(s.queue[0].grumpy, true);
  F.press(s, '3'); F.step(s, F.SNACKS.frikandel.cook + 0.2);
  const ev = F.press(s, '3');
  const r = ev.find((e) => e.type === 'served').result;
  assert.equal(r.tip, 0); assert.ok(r.base > 0); assert.equal(r.failed, false);
});

t('een snack te veel is zonde (fout), een volle frituur weigert vriendelijk', () => {
  const s = F.createShift({ rng: () => 0.51 });
  while (!s.queue.length) F.step(s, 0.1);
  F.press(s, '2'); F.press(s, '1'); F.press(s, '4');
  const ev = F.press(s, '3');
  assert.equal(ev[0].type, 'full');
  F.step(s, 4.2);
  const e2 = F.press(s, '2');
  assert.equal(e2[0].type, 'extra', 'een kroket die niet besteld is');
});

// Een goede speler: reageert elke 0,35 s, laat een snack 0,3 s in het gouden venster hangen.
function speel(rush, seconden, seed = 11) {
  const s = F.createShift({ rng: rngVan(seed), rush });
  let loon = 0, klanten = 0, fouten = 0, maxRij = 0, nu = 0, volgende = 0, pauze = 0;
  const dt = 0.05;
  while (nu < seconden) {
    nu += dt;
    if (pauze > 0) { pauze -= dt; continue; } // 1,6 s tussen twee klanten (NEXT_ROUND_DELAY in sidejobs.js): het spel staat dan stil
    for (const e of F.step(s, dt)) if (e.type === 'burnt') fouten++;
    maxRij = Math.max(maxRij, s.queue.length);
    if (nu < volgende || !s.queue.length) continue;
    volgende = nu + 0.35;
    const mis = F.missing(s);
    const klaar = s.fryer.find((b) => b.t >= F.SNACKS[b.id].cook + 0.3);
    let ev = null;
    if (klaar) ev = F.press(s, F.SNACKS[klaar.id].key);
    else if (mis.saus) ev = F.press(s, '5');
    else {
      const nodig = F.FRIED_IDS.find((id) => (mis[id] || 0) > s.fryer.filter((b) => b.id === id).length && !s.fryer.some((b) => b.id === id));
      if (nodig && s.fryer.length < F.FRYER_BASKETS) ev = F.press(s, F.SNACKS[nodig].key);
    }
    for (const e of ev || []) {
      if (e.type === 'served') { klanten++; loon += bijbaanLoon(e.result.base, e.result.tip); pauze = 1.6; }
      if (e.type === 'raw' || e.type === 'extra') fouten++;
    }
  }
  return { perUur: (loon * 3600) / seconden, klanten, fouten, maxRij };
}

const tabel = {};
t('loon per uur binnen de norm (rustig, gewoon druk en feest), en het wordt echt drukker', () => {
  for (const rush of ['rustig', 'feest']) {
    const r = speel(rush, 300);
    tabel[rush] = r;
    assert.ok(r.perUur >= NORM.bijbaanMin, `${rush}: €${Math.round(r.perUur)} per uur, onder de bijbaannorm`);
    assert.ok(r.perUur <= NORM.plafond, `${rush}: €${Math.round(r.perUur)} per uur, boven het plafond`);
    assert.ok(r.klanten >= 15, `${rush}: ${r.klanten} klanten in 5 minuten`);
  }
  assert.ok(tabel.feest.maxRij >= 3, `op een feestdag staat er een rij (${tabel.feest.maxRij})`);
  assert.ok(tabel.rustig.maxRij <= 3);
});

t('de adapter: snackwagen in SIDE_JOBS, startplek, Backspace laat de klant voor wat hij is (geen mislukking), geen c.fail', () => {
  const src = fs.readFileSync(new URL('../game/js/sidejob_snackwagen.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /c\.fail\(/, 'het bakspel laat de dienst nooit mislukken');
  assert.match(src, /createShift\(/);
  assert.match(src, /rushNow\(/);
  assert.match(fs.readFileSync(new URL('../game/js/sidejobs.js', import.meta.url), 'utf8'), /\bsnackwagen\b/);
});

if (process.argv.includes('--tabel')) for (const [k, v] of Object.entries(tabel)) console.log(k.padEnd(8), Math.round(v.perUur), 'per uur,', v.klanten, 'klanten, rij', v.maxRij, 'fouten', v.fouten);
console.log(`snackfry_test: ${n} tests ok`);
