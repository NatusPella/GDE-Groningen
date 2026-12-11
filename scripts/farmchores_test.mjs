// Bijbanen op het land (besluit eigenaar 11-12, punt 5): de pure regels van hooien, melken en fruit plukken
// (game/js/sidejobfarm_rules.js). Een ronde slaagt, een fout kost fooi, een kleine fout laat de dienst nooit mislukken,
// de hulp van een meespeler werkt en is begrensd, het loon per uur valt binnen de norm van S1 en de rng is deterministisch.
//   node scripts/farmchores_test.mjs [--tabel]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NORM, bijbaanLoon } from './lib/economiesim.mjs';
import * as R from '../game/js/sidejobfarm_rules.js';
import { HULP_MAX } from '../game/js/bijbaanhulp.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };

// --- spelers die de klus afmaken: goed of met kleine fouten ------------------------------------------------------------------------
// Hooien: rij elk zwad met een vaste snelheid; `naast` m naast het zwad over het stuk [vanM, totM] van elk zwad.
function speelHooi(level, { speed = 4.5, naast = 0, vanM = 0, totM = 0, dt = 0.1 } = {}) {
  const r = R.newRound('hooien', level, 7);
  const s = r.s;
  let tijd = 0, along = 0, rij = 0, events = [];
  for (let k = 0; k < 20000 && !s.done; k++) {
    along += speed * dt;
    const across = along >= vanM && along <= totM ? naast : 0;
    const ev = R.stepRound(r, { along, across, speed }, dt);
    events = events.concat(ev);
    tijd += dt;
    if (s.rij !== rij) { rij = s.rij; along = 0; tijd += 8; } // keren op de kopakker
  }
  return { r, tijd, events };
}
// Melken: trek precies midden in het gele vak; `missers` keer eerst op het verkeerde moment bij de eerste koe.
function speelMelk(level, { missers = 0, dt = 0.02 } = {}) {
  const r = R.newRound('melken', level, 11);
  const s = r.s;
  let tijd = 0, gemist = 0;
  for (let k = 0; k < 100000 && s.phase === 'melk'; k++) {
    const cow = s.cows[s.i];
    const v = R.milkMeter(s), mid = (cow.from + cow.to) / 2;
    const raak = Math.abs(v - mid) < 0.02;
    const fout = gemist < missers && (v < cow.from - 0.05 || v > cow.to + 0.05);
    const pull = raak || fout;
    if (fout) gemist++;
    R.stepRound(r, { near: true, pull }, dt);
    tijd += dt;
  }
  R.stepRound(r, { atTank: true }, 0);
  return { r, tijd };
}
// Fruit plukken: pluk alle rijpe bomen; `groen` keer eerst een onrijpe.
function speelFruit(level, { groen = 0 } = {}) {
  const r = R.newRound('fruitplukken', level, 5);
  const s = r.s;
  const onrijp = s.trees.map((x, i) => (x.ripe ? -1 : i)).filter((i) => i >= 0);
  for (let k = 0; k < groen; k++) R.stepRound(r, { pick: onrijp[k] });
  s.trees.forEach((x, i) => { if (x.ripe) R.stepRound(r, { pick: i }); });
  R.stepRound(r, { atWagon: true });
  return { r };
}

t('drie banen, elk met een verzonnen bedrijf en baas, Nederlandse teksten en een echte streek', () => {
  assert.deepEqual(R.FARM_IDS, ['hooien', 'melken', 'fruitplukken']);
  for (const id of R.FARM_IDS) {
    const j = R.farmJob(id);
    assert.equal(j.id, id); assert.equal(j.vak, 'landbouw');
    assert.ok(j.firm && j.boss && j.blurb && j.tagline && j.intro.length >= 2 && j.boss1 && j.bossStop, id);
    assert.ok(Number.isFinite(j.place.lat) && Number.isFinite(j.place.lon) && j.place.streek && j.place.bij, id + ': plek');
    assert.ok(!/winter|sneeuw|ijs\b/i.test(JSON.stringify(j)), id + ': altijd zomer');
  }
  assert.equal(R.farmJob('bestaatniet'), null);
  assert.throws(() => R.newRound('bestaatniet'));
});

t('de regels zijn puur: geen THREE, geen DOM en geen Math.random', () => {
  const src = fs.readFileSync(new URL('../game/js/sidejobfarm_rules.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(src, /Math\.random|THREE|document\.|window\./);
});

t('rng: hetzelfde zaad geeft dezelfde ronde, een ander zaad een andere', () => {
  for (const id of R.FARM_IDS) {
    assert.deepEqual(R.newRound(id, 3, 42), R.newRound(id, 3, 42), id);
    let z = 9; const rng = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    let y = 9; const rng2 = () => ((y = (y * 16807) % 2147483647) / 2147483647);
    assert.deepEqual(R.newRound(id, 2, rng), R.newRound(id, 2, rng2), id + ': een rng-functie');
  }
  const a = JSON.stringify(R.newRound('fruitplukken', 1, 1).s.trees), b = JSON.stringify(R.newRound('fruitplukken', 1, 2).s.trees);
  assert.notEqual(a, b, 'een ander zaad, andere rijpe bomen');
});

t('hooien: een nette ronde slaagt, zonder gemist hooi, met balen', () => {
  const { r, events } = speelHooi(1);
  assert.equal(r.s.done, true);
  const res = R.roundResult(r);
  assert.equal(res.failed, false); assert.equal(res.flawless, true);
  assert.equal(res.base, R.HAY.base + R.HAY.zwaden * R.HAY.perZwad);
  assert.equal(res.tip, R.HAY.tipMax);
  assert.ok(r.s.balen >= 6, 'balen: ' + r.s.balen);
  assert.equal(events.filter((e) => e.type === 'zwad').length, R.HAY.zwaden);
});

t('hooien: naast het zwad of te hard kost fooi, maar de ronde slaagt', () => {
  const scheef = speelHooi(1, { naast: 2.5, vanM: 10, totM: 25 });
  const rs = R.roundResult(scheef.r);
  assert.equal(rs.failed, false); assert.equal(rs.flawless, false);
  assert.ok(rs.tip < R.HAY.tipMax && rs.tip > 0, 'een beetje fooi weg: ' + rs.tip);
  assert.ok(scheef.events.some((e) => e.type === 'scheef'));
  const hard = speelHooi(5, { speed: 6 });
  const rh = R.roundResult(hard.r);
  assert.equal(rh.failed, false); assert.equal(rh.tip, 0, 'alles te hard: geen fooi'); assert.ok(rh.base > 0, 'wel loon');
  assert.ok(hard.events.some((e) => e.type === 'tehard'));
  // ver naast het zwad telt niet en een sprong langs het zwad ook niet
  const r = R.newRound('hooien', 1, 1);
  assert.deepEqual(R.stepRound(r, { along: 3, across: 9, speed: 4 }, 0.1), []);
  assert.equal(R.stepRound(r, { along: 30, across: 0, speed: 4 }, 0.1)[0].type, 'begin');
  assert.equal(r.s.voortgang, 0);
});

t('hooien: de hooivorkhulp steekt gemist hooi op, hooguit HULP_MAX keer', () => {
  const { r } = speelHooi(1, { naast: 2.5, vanM: 5, totM: 45 });
  r.s.done = false; // de hulp kwam tijdens de ronde
  const voor = R.hayFraction(r.s);
  let ok = 0;
  for (let k = 0; k < HULP_MAX + 2; k++) if (R.helpHay(r.s).ok) ok++;
  assert.equal(ok, HULP_MAX);
  assert.ok(R.hayFraction(r.s) > voor);
  r.s.done = true;
  assert.equal(R.helpHay(r.s).ok, false, 'na de ronde niet meer');
  assert.equal(R.helpHay(R.newRound('hooien', 1, 1).s).ok, false, 'zonder gemist hooi niets te doen');
});

t('melken: een nette rij slaagt; missers kosten fooi, een weggelopen koe nooit de dienst', () => {
  const goed = speelMelk(1);
  assert.equal(goed.r.s.done, true);
  const rg = R.roundResult(goed.r);
  assert.equal(rg.failed, false); assert.equal(rg.flawless, true); assert.equal(rg.tip, R.MILK.tipMax);
  assert.equal(rg.base, R.MILK.base + goed.r.s.cows.length * R.MILK.perKoe);
  const mis = speelMelk(1, { missers: 2 });
  const rm = R.roundResult(mis.r);
  assert.equal(rm.failed, false); assert.equal(rm.flawless, false); assert.equal(rm.tip, R.MILK.tipMax - 2 * R.MILK.misTip);
  // drie missers bij een koe: ze loopt weg, de ronde gaat door en wordt betaald
  const r = R.newRound('melken', 1, 3), s = r.s, cow = s.cows[0];
  s.t = s.periode * (cow.from > 0.3 ? 0.05 : 0.45); // de meter staat ver buiten het vak
  const evs = [];
  for (let k = 0; k < R.MILK.maxMis; k++) evs.push(...R.stepRound(r, { near: true, pull: true }, 0));
  assert.ok(evs.some((e) => e.type === 'wegloop'), 'de koe loopt weg');
  assert.equal(s.i, 1, 'door naar de volgende koe');
  assert.deepEqual(R.stepRound(r, { near: false, pull: true }, 1), [], 'niet bij de koe: niets');
});

t('melken: de meter gaat heen en terug, en de tweede melker neemt een andere koe over', () => {
  const s = R.newRound('melken', 1, 1).s;
  s.t = 0; assert.equal(R.milkMeter(s), 0);
  s.t = s.periode / 2; assert.ok(Math.abs(R.milkMeter(s) - 1) < 1e-9);
  s.t = s.periode; assert.ok(R.milkMeter(s) < 1e-9);
  s.t = 0;
  const h = R.helpMilk(s);
  assert.equal(h.ok, true); assert.equal(h.cow, s.cows.length - 1, 'de laatste koe, niet die van jou');
  let k = 1; while (R.helpMilk(s).ok) k++;
  assert.ok(k <= HULP_MAX, 'hooguit HULP_MAX koeien');
  const rnd = R.newRound('melken', 1, 1);
  rnd.s.i = rnd.s.cows.length - 1;
  assert.equal(R.helpMilk(rnd.s).ok, false, 'de koe waar jij zit neemt niemand over');
});

t('fruit plukken: alleen rood, groen kost fooi, de ronde slaagt altijd', () => {
  const goed = speelFruit(1);
  const rg = R.roundResult(goed.r);
  assert.equal(goed.r.s.done, true); assert.equal(rg.failed, false); assert.equal(rg.flawless, true); assert.equal(rg.tip, R.FRUIT.tipMax);
  const groen = speelFruit(1, { groen: 2 });
  const rr = R.roundResult(groen.r);
  assert.equal(rr.failed, false); assert.equal(rr.flawless, false); assert.equal(rr.tip, R.FRUIT.tipMax - 2 * R.FRUIT.onrijpTip);
  const veel = speelFruit(1, { groen: 6 });
  assert.equal(R.roundResult(veel.r).tip, 0, 'nooit onder nul'); assert.equal(R.roundResult(veel.r).failed, false);
  // een lege boom twee keer plukken telt niet dubbel; de wagen pas als de kist vol is
  const r = R.newRound('fruitplukken', 1, 2);
  const i = r.s.trees.findIndex((x) => x.ripe);
  R.stepRound(r, { pick: i });
  assert.equal(R.stepRound(r, { pick: i })[0].type, 'leeg');
  assert.equal(r.s.kist, 1);
  assert.deepEqual(R.stepRound(r, { atWagon: true }), [], 'halfvol naar de wagen telt niet');
});

t('fruit plukken: de tweede plukker vult de kist; groen kost hem niets', () => {
  const r = R.newRound('fruitplukken', 1, 4), s = r.s;
  const groen = s.trees.findIndex((x) => !x.ripe), rood = s.trees.findIndex((x) => x.ripe);
  const g = R.helpFruit(s, groen);
  assert.equal(g.ok, false); assert.equal(s.onrijp, 0); assert.ok(g.why);
  const h = R.helpFruit(s, rood);
  assert.equal(h.ok, true); assert.equal(s.kist, 1); assert.equal(s.help, 1);
  assert.ok(h.events.some((e) => e.type === 'geplukt' && e.by === 'hulp'));
  s.trees.forEach((x, i) => { if (x.ripe && !x.picked) R.stepRound(r, { pick: i }); });
  R.stepRound(r, { atWagon: true });
  assert.equal(R.roundResult(r).tip, R.FRUIT.tipMax + R.FRUIT.helpTip);
});

// --- het loon per uur naast de norm (scripts/lib/economiesim.mjs NORM: actief €1.500-2.500, bijbaan minstens €800, plafond €3.000) ---
// Rondeduur bij goed spel, plus 1,6 s tot de volgende ronde. Hooien: rijden naar het weiland (~150 m met de trekker, 7 m/s) plus de
// zwaden plus het keren. Melken: een mens trekt ongeveer elke drie kwart periode raak (de bot hieronder bij elke doorgang, dat is
// sneller dan een speler) en loopt ~4 m per koe en naar de bussen. Fruit plukken: ~7 m lopen en ~2 s zoeken en plukken per boom,
// plus de weg naar de boomgaard en naar de wagen (~20 m elk).
const LOPEN = 6.4, VOLGENDE = 1.6;
const rij = {};
const rondeduur = {};
for (const lvl of [1, 5]) {
  const h = speelHooi(lvl);
  const hr = R.roundResult(h.r);
  rondeduur['hooien ' + lvl] = h.tijd + 150 / 7 + VOLGENDE;
  rij['hooien niveau ' + lvl] = (bijbaanLoon(hr.base, hr.tip) * 3600) / rondeduur['hooien ' + lvl];
  const m = speelMelk(lvl);
  const mr = R.roundResult(m.r);
  rondeduur['melken ' + lvl] = m.r.s.cows.length * m.r.s.need * m.r.s.periode * 0.75 + (m.r.s.cows.length * 4 + 12) / LOPEN + VOLGENDE;
  rij['melken niveau ' + lvl] = (bijbaanLoon(mr.base, mr.tip) * 3600) / rondeduur['melken ' + lvl];
  const f = speelFruit(lvl);
  const fr = R.roundResult(f.r);
  rondeduur['fruit ' + lvl] = f.r.s.need * (7 / LOPEN + 2) + (20 + 20) / LOPEN + VOLGENDE;
  rij['fruitplukken niveau ' + lvl] = (bijbaanLoon(fr.base, fr.tip) * 3600) / rondeduur['fruit ' + lvl];
}
if (process.argv.includes('--tabel')) {
  for (const [k, v] of Object.entries(rij)) console.log(k.padEnd(26), Math.round(v), 'per uur');
  for (const [k, v] of Object.entries(rondeduur)) console.log(('ronde ' + k).padEnd(26), Math.round(v), 's');
}
t('loon per uur: binnen de actieve norm (€1.500-2.500), nooit boven het plafond', () => {
  for (const [k, v] of Object.entries(rij)) {
    assert.ok(v >= NORM.actief[0] * 0.9 && v <= NORM.actief[1] * 1.1, `${k}: €${Math.round(v)} per uur, buiten de actieve norm`);
    assert.ok(v <= NORM.plafond, `${k}: boven het plafond`);
  }
});
t('een ronde duurt 30 tot 90 seconden: drie tot zes rondes in een dienst van 3-6 minuten', () => {
  for (const [k, v] of Object.entries(rondeduur)) assert.ok(v >= 30 && v <= 90, `${k}: ${Math.round(v)} s`);
});

console.log(`farmchores_test: ${n - fails}/${n}`);
if (fails) process.exit(1);
