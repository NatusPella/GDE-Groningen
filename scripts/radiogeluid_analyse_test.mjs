// Test van de keuring van het radiogeluid (scripts/qa/radiogeluid_analyse.mjs, F4i) op synthetische signalen: puur, zonder Electron.
// Een zuivere toon en muziekachtige ruis geven geen klik; een harde knip, een stap en een sprong in de gain wel. Stilte, de zwiep,
// overlap, het startpunt van een nieuw nummer, de harde stop en de ident worden met bekende waarden gekeurd.
import assert from 'node:assert/strict';
import { findClicks, longestSilenceMs, tuneBursts, overlapAndStarts, judgeSegment, wavStereo16, svgChart, DREMPELS, envRms, transitionWindows } from './qa/radiogeluid_analyse.mjs';

const SR = 48000;
let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok -', name); };
const sine = (n, f = 440, a = 0.3) => Float32Array.from({ length: n }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / SR));
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// muziekachtig: een paar tonen plus zachte ruis, met een aanslag om de 0,25 s (geen klik: de aanslag duurt 5 ms)
const music = (n) => Float32Array.from({ length: n }, (_, i) => {
  const tt = i / SR, beat = (tt % 0.25) / 0.005;
  const att = beat < 1 ? beat : Math.exp(-(tt % 0.25) * 12);
  return 0.18 * Math.sin(2 * Math.PI * 110 * tt) + 0.1 * Math.sin(2 * Math.PI * 660 * tt) + 0.05 * att * (rnd() * 2 - 1) + 0.02 * (rnd() * 2 - 1);
});
const envOf = (x, env = 256) => { const a = []; for (let o = 0; o + env <= x.length; o += env) { let s = 0, p = 0; for (let i = o; i < o + env; i++) { s += x[i] * x[i]; p = Math.max(p, Math.abs(x[i])); } a.push(Math.sqrt(s / env), p); } return a; };

t('een zuivere toon heeft geen klik', () => assert.equal(findClicks(sine(SR), SR).length, 0));
t('muziekachtig signaal heeft geen klik', () => assert.equal(findClicks(music(SR * 2), SR).length, 0));
t('een harde knip (pause bij volle gain) is een klik', () => {
  const x = sine(SR); for (let i = 24011; i < x.length; i++) x[i] = 0;
  const c = findClicks(x, SR);
  assert.ok(c.length >= 1); assert.ok(Math.abs(c[0].t - 24011 / SR) < 0.002);
});
t('een gainsprong van 0,2 naar 1 in een toon is een klik (in ruwe muziek vangt de sprongcheck hem)', () => {
  const x = sine(SR, 220, 0.5); for (let i = 0; i < 24055; i++) x[i] *= 0.2;
  assert.ok(findClicks(x, SR).length >= 1);
});
t('een fade van 0,25 s is geen klik', () => {
  const x = music(SR); for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, Math.max(0, (i - 12000) / 12000));
  assert.equal(findClicks(x, SR).length, 0);
});
t('een gain die per beeld (60 Hz) in stappen van 0,13 zakt klikt; dezelfde fade als ramp niet', () => {
  const base = sine(SR, 200, 0.6);
  const stepped = base.map((v, i) => v * Math.max(0, 1 - Math.floor(i / 800) * 0.13));
  const ramp = base.map((v, i) => v * Math.max(0, 1 - (i / 800) * 0.13));
  assert.ok(findClicks(stepped, SR).length >= 1);
  assert.equal(findClicks(ramp, SR).length, 0);
});
t('stilte: het langste gat in ms', () => {
  const x = music(SR); for (let i = 9600; i < 9600 + 9600; i++) x[i] = 0; // 200 ms
  const ms = longestSilenceMs(envOf(x), 256, SR);
  assert.ok(ms >= 180 && ms <= 200, String(ms));
  assert.equal(longestSilenceMs(envOf(music(SR)), 256, SR), 0);
});
t('de zwiep: duur en niveau', () => {
  const x = new Float32Array(SR); for (let i = 4800; i < 4800 + Math.round(0.22 * SR); i++) x[i] = 0.1 * (rnd() * 2 - 1);
  const b = tuneBursts(envOf(x), 256, SR);
  assert.equal(b.length, 1); assert.ok(Math.abs(b[0].dur - 0.22) < 0.015, String(b[0].dur)); assert.ok(Math.abs(b[0].rms - 0.0577) < 0.01);
  assert.deepEqual(tuneBursts(envOf(new Float32Array(SR)), 256, SR), []);
});
t('overlap en startpunt uit het statuslog', () => {
  const st = [[0, [['a', 1, 50]]], [2048, [['a', 0.2, 50.1], ['b', 0, 30]]], [4096, [['a', 0.2, 50.2], ['b', 0.5, 30.1]]], [48000, [['b', 1, 31]]]];
  const o = overlapAndStarts(st, SR);
  assert.equal(o.starts.length, 1); assert.equal(o.starts[0].id, 'b'); assert.equal(o.starts[0].pos, 30);
  assert.ok(Math.abs(o.overlapS - 2048 / SR) < 0.001); assert.equal(o.eindSpelend, 1);
});
t('envRms over een venster', () => assert.ok(Math.abs(envRms(envOf(sine(SR, 440, 1)), 256, SR) - Math.SQRT1_2) < 0.01));

const segOf = (name, L, extra = {}) => ({ name, sr: SR, env: 256, L: null, R: null, Lf: L, Rf: L, music: envOf(L), tune: envOf(new Float32Array(L.length)), sfx: envOf(new Float32Array(L.length)), marks: [], state: [], pauses: [], steps: [], mumbles: [], peak: 0.4, clip: 0, ...extra });
t('een schoon segment is goed; een harde stop, een sprong en een klik niet', () => {
  const ok = judgeSegment(segOf('n-langzaam', music(SR * 2)), { rustKlikken: 0, muziekRms: 0.1 });
  assert.equal(ok.ok, true, JSON.stringify(ok.checks));
  const x = sine(SR * 2, 220, 0.5); for (let i = SR + 55; i < x.length; i++) x[i] = 0;
  const bad = judgeSegment(segOf('n-snel', x, { pauses: [{ t: 1, id: 'a', gain: 0.6, bus: 0.85 }], steps: [{ t: 1, id: 'b', from: 0, to: 1 }] }), { rustKlikken: 0, muziekRms: 0.1 });
  assert.equal(bad.checks['harde-stop'].ok, false); assert.equal(bad.checks.sprong.ok, false); assert.equal(bad.checks.klik.ok, false); assert.equal(bad.checks.gat.ok, false);
  // een pause bij een dichte muziekbus (radio uit) is geen harde stop
  const uit = judgeSegment(segOf('shift-n', music(SR), { pauses: [{ t: 0.5, id: 'a', gain: 1, bus: 0.001 }] }), { rustKlikken: 0 });
  assert.equal(uit.checks['harde-stop'].ok, true);
});
t('de ident: 1,1 s na blijven goed, tijdens tikken fout', () => {
  const marks = [['N', 0.6], ['N', 1.1], ['N', 1.6], ['blijf', 1.7]];
  const goed = judgeSegment(segOf('ident', music(SR * 4), { marks, mumbles: [{ t: 2.85 }, { t: 3.0 }] }), { rustKlikken: 0 });
  assert.equal(goed.checks.ident.ok, true, JSON.stringify(goed.checks.ident));
  const fout = judgeSegment(segOf('ident', music(SR * 4), { marks, mumbles: [{ t: 1.2 }, { t: 2.85 }] }), { rustKlikken: 0 });
  assert.equal(fout.checks.ident.ok, false);
});
t('muziekvolume 0: stil muziekpad is goed, muziek is fout', () => {
  const stil = judgeSegment(segOf('muziek-0', new Float32Array(SR * 3), { marks: [['volume 0', 0.5]] }), {});
  assert.equal(stil.checks['volume-0'].ok, true);
  const luid = judgeSegment(segOf('muziek-0', music(SR * 3), { marks: [['volume 0', 0.5]] }), {});
  assert.equal(luid.checks['volume-0'].ok, false);
});
t('overgangen: alleen waar de radio iets doet telt een klik', () => {
  const st = [[0, [['a', 1, 1]]], [2048, [['a', 0.5, 1], ['b', 0.2, 9]]], [4096, [['b', 1, 9]]], [96000, [['b', 1, 11]]]];
  const w = transitionWindows({ state: st, pauses: [{ t: 1.5 }], marks: [['Shift+N uit', 1.8]] }, SR);
  assert.equal(w.length, 3); assert.ok(w[0][0] < 2048 / SR && w[0][1] > 2048 / SR && w[0][1] < 0.2); assert.ok(w[1][0] <= 1.44 && w[1][1] >= 1.56); assert.ok(w[2][0] <= 1.74 && w[2][1] >= 3.8);
  // een klik in de overgang telt, dezelfde klik ver erna niet
  const x = sine(SR * 2, 220, 0.5); for (let i = 2100; i < x.length; i++) x[i] = i < 2100 + 20 ? 0 : x[i];
  const seg = segOf('alt-n', x, { state: [[0, [['a', 1, 1]]], [2048, [['a', 0.5, 1], ['b', 0.2, 9]]], [4096, [['b', 1, 9]]]] });
  assert.equal(judgeSegment(seg, { rustKlikken: 0 }).checks.klik.ok, false);
  const y = sine(SR * 2, 220, 0.5); for (let i = 60000; i < 60020; i++) y[i] = 0;
  const seg2 = segOf('alt-n', y, { state: seg.state });
  const j2 = judgeSegment(seg2, { rustKlikken: 0 });
  assert.equal(j2.checks.klik.ok, true); assert.ok(j2.checks.klik.buitenOvergang >= 1);
});
t('ident: geen ident terwijl een stem liep is goed', () => {
  const marks = [['N', 0.6], ['blijf', 1.7]];
  const j = judgeSegment(segOf('ident', music(SR * 4), { marks, mumbles: [], magPraten: [[0.5, false], [1.2, false], [1.9, false]] }), { rustKlikken: 0 });
  assert.equal(j.checks.ident.ok, true); assert.equal(j.checks.ident.stemBezig, true);
  const j2 = judgeSegment(segOf('ident', music(SR * 4), { marks, mumbles: [], magPraten: [[0.5, true], [1.2, true]] }), { rustKlikken: 0 });
  assert.equal(j2.checks.ident.ok, false);
});
t('wav-kop en svg', () => {
  const w = wavStereo16(sine(480), sine(480), SR);
  assert.equal(w.toString('ascii', 0, 4), 'RIFF'); assert.equal(w.length, 44 + 480 * 4); assert.equal(w.readUInt32LE(24), SR);
  const s = segOf('rust', music(SR / 2));
  const svg = svgChart([s], [judgeSegment(s, { rustKlikken: 0 })]);
  assert.ok(svg.startsWith('<svg') && svg.includes('rust') && svg.endsWith('</svg>'));
});
t('drempels zoals afgesproken', () => { assert.equal(DREMPELS.gatMs, 150); assert.equal(DREMPELS.clip, 0.99); assert.ok(DREMPELS.zwiepMinS < 0.22 && DREMPELS.zwiepMaxS > 0.28); });
console.log(`radiogeluid_analyse_test: ${pass} groen`);
