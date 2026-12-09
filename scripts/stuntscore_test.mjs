// Stuntpunten (M01 "Nul krassen, vijftienhonderd punten"): de telling, de straf en hoe snel 1500 punten gehaald zijn, in een pure simulatie.
//   node scripts/stuntscore_test.mjs
import assert from 'node:assert/strict';
import * as S from '../game/js/stuntscore.js';
import { scaleTarget } from '../game/js/difficulty.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };

t('legacy: een reeks loopt op tot x5 binnen vier seconden en valt daarna terug', () => {
  const r = S.rulesFor('legacy'), st = S.newStuntScore();
  const got = [0, 1, 2, 3, 4, 5].map((i) => S.addScore(st, r, i, 100));
  assert.deepEqual(got, [100, 200, 300, 400, 500, 500]);
  assert.equal(S.addScore(st, r, 20, 100), 100, 'na vier seconden weer x1');
});

t('legacy: drift geeft 40 per halve seconde in de reeks, zonder grens; geen straf of slalom', () => {
  const r = S.rulesFor('legacy'), st = S.newStuntScore();
  let sum = 0;
  for (let i = 0; i < 400; i++) sum += S.driftTick(st, r, i * 0.1, 0.1, true);
  assert.ok(sum > 3000, `driftfarmen leverde ${sum}`);
  assert.equal(S.scratchHit(st, r, 1, 20), null);
  assert.equal(S.personHit(st, r, 1), null);
  assert.equal(S.slalomPoints(r, 'parasol', 2, 8), 0);
});

const m01 = (level = 'standaard') => S.rulesFor('m01', level);

t('m01: schoon langs een parasol levert meer dan er licht doorheen rijden', () => {
  const r = m01();
  for (const kind of ['parasol', 'kliko', 'stoepbord', 'chair', 'table']) assert.ok(r.slalom.pts[kind] > r.breakPts[kind], kind);
  assert.equal(S.slalomPoints(r, 'parasol', 2.0, 8), r.slalom.pts.parasol);
  assert.equal(S.slalomPoints(r, 'parasol', 1.0, 8), 0, 'binnen anderhalve meter is aangeraakt');
  assert.equal(S.slalomPoints(r, 'parasol', 3.0, 8), 0, 'te ver weg is geen doorgang');
  assert.equal(S.slalomPoints(r, 'parasol', 2.0, 2), 0, 'stapvoets is geen stunt');
});

t('m01: een kras kost punten en de reeks; een parasoltik en een dubbele klap niet', () => {
  const r = m01(), st = S.newStuntScore();
  S.addScore(st, r, 0, 60); S.addScore(st, r, 1, 60); S.addScore(st, r, 2, 60);
  assert.equal(st.combo, 3);
  assert.equal(S.scratchHit(st, r, 3, 0.07), null, 'een parasol (0,07 schade) is geen kras');
  const before = st.score;
  assert.equal(S.scratchHit(st, r, 3, 4), 75);
  assert.equal(st.score, before - 75);
  assert.equal(st.combo, 1, 'de reeks is weg');
  assert.equal(S.scratchHit(st, r, 3.5, 4), null, 'dezelfde klap telt niet dubbel');
  assert.equal(st.scratches, 1);
  S.scratchHit(st, r, 5, 4);
  assert.ok(st.score >= 0 && st.scratches === 2, 'een nieuwe klap telt weer, nooit onder nul');
});

t('m01: de score zakt nooit onder nul en een mens kost nooit meer dan het plafond', () => {
  const r = m01(), st = S.newStuntScore();
  assert.equal(S.personHit(st, r, 1), 0, 'met nul punten valt er niets af');
  st.score = 2000;
  let lost = 0;
  for (let i = 0; i < 10; i++) lost += S.personHit(st, r, 10 + i * 2) || 0;
  assert.equal(lost, r.person.cap);
  assert.equal(st.score, 2000 - r.person.cap);
});

t('m01: drift en rakelings zijn een kleine bijverdienste met een grens en zonder reeks', () => {
  const r = m01(), st = S.newStuntScore();
  let drift = 0, near = 0;
  for (let i = 0; i < 2000; i++) drift += S.driftTick(st, r, i * 0.1, 0.1, true);
  for (let i = 0; i < 40; i++) near += S.nearMissPoints(st, r, i);
  assert.equal(drift, r.drift.cap);
  assert.equal(near, r.nearMiss.cap);
  assert.ok(drift + near < 0.25 * 1500);
  assert.equal(st.combo, 1);
});

t('m01: ontspannen is mild (halve straf, langere reeks), uitdagend strenger', () => {
  const o = m01('ontspannen'), s = m01('standaard'), u = m01('uitdagend');
  assert.ok(o.comboWindowS > s.comboWindowS);
  const lose = (r) => { const st = S.newStuntScore(); st.score = 1000; return S.scratchHit(st, r, 1, 5); };
  assert.equal(lose(s), 75);
  assert.equal(lose(o), 38);
  assert.equal(lose(u), 94);
});

t('het doel schaalt met de moeilijkheid en past binnen wat het plein kan opleveren', () => {
  const r = m01();
  const tg = (lvl) => Math.round(scaleTarget(1500, lvl, false) / 50) * 50;
  assert.equal(tg('standaard'), 1500);
  assert.equal(tg('ontspannen'), 1200);
  assert.equal(tg('uitdagend'), 1900);
  const kindPts = { parasol: 160, kliko: 110, stoepbord: 80, chair: 60, table: 90 };
  const avail = S.availablePoints(r, r.counts, kindPts) + r.spray;
  for (const lvl of ['ontspannen', 'standaard', 'uitdagend']) assert.ok(tg(lvl) <= avail * r.reachShare, `${lvl}: ${tg(lvl)} past in ${Math.round(avail * r.reachShare)}`);
});

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const KIND_MIX = [['parasol', 14], ['kliko', 14], ['stoepbord', 10], ['chair', 16], ['table', 10]];
const LEGACY_PTS = { parasol: 160, kliko: 110, stoepbord: 80, chair: 60, table: 90 };
const pick = (rand) => { const tot = KIND_MIX.reduce((a, [, c]) => a + c, 0); let x = rand() * tot; for (const [k, c] of KIND_MIX) { if ((x -= c) < 0) return k; } return 'chair'; };

// Een speler maakt elke gap seconden een poging bij een rekwisiet. legacy: alles gaat omver.
// m01: schone slalom, licht doorheen, of een fout (kras of mens).
const PLAYERS = {
  nieuweling: { gap: 5, jit: 2.5, slalom: 0.4, fout: 0.15 },
  gewoon: { gap: 4.5, jit: 2, slalom: 0.55, fout: 0.1 },
  ervaren: { gap: 3.2, jit: 1, slalom: 0.8, fout: 0.04 },
};
function simulate(profile, level, player, seed, target, farmDrift = false) {
  const rand = rng(seed), r = S.rulesFor(profile, level), st = S.newStuntScore();
  const p = PLAYERS[player];
  let now = 0, nextAt = 3 + rand() * 3;
  const cap = 20 * 60;
  while (now < cap) {
    now += 0.1;
    if (farmDrift) S.driftTick(st, r, now, 0.1, true);
    if (now >= nextAt) {
      nextAt = now + Math.max(1.2, p.gap + (rand() - 0.5) * 2 * p.jit);
      const kind = pick(rand);
      if (profile === 'legacy') S.addScore(st, r, now, LEGACY_PTS[kind]);
      else {
        const x = rand();
        if (x < p.fout) { if (rand() < 0.5) S.scratchHit(st, r, now, 3 + rand() * 6); else S.personHit(st, r, now); }
        else if (x < p.fout + p.slalom * (1 - p.fout)) S.addScore(st, r, now, r.slalom.pts[kind]);
        else S.addScore(st, r, now, r.breakPts[kind]);
        if (rand() < 0.15) S.nearMissPoints(st, r, now);
      }
    }
    if (st.score >= target) return now;
  }
  return cap;
}
const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
const runs = (profile, level, player, target, drift) => median(Array.from({ length: 301 }, (_, i) => simulate(profile, level, player, 1000 + i, target, drift)));

t('simulatie voor: sloop alles en drift (oude telling) haalt 1500 in een paar tellen', () => {
  const gewoon = runs('legacy', 'standaard', 'gewoon', 1500, false);
  const driftfarm = runs('legacy', 'standaard', 'gewoon', 1500, true);
  console.log(`  voor: gewoon omverrijden ${gewoon.toFixed(0)} s, met driften ${driftfarm.toFixed(0)} s`);
  assert.ok(gewoon <= 60, `te makkelijk: ${gewoon} s`);
  assert.ok(driftfarm <= 20);
});

t('simulatie na: een gewone speler doet er twee tot vier minuten over', () => {
  const nieuweling = runs('m01', 'standaard', 'nieuweling', 1500);
  const gewoon = runs('m01', 'standaard', 'gewoon', 1500);
  const ervaren = runs('m01', 'standaard', 'ervaren', 1500);
  const ontspannen = runs('m01', 'ontspannen', 'gewoon', 1200);
  const uitdagend = runs('m01', 'uitdagend', 'gewoon', 1900);
  console.log(`  na: nieuweling ${nieuweling.toFixed(0)} s, gewoon ${gewoon.toFixed(0)} s, ervaren ${ervaren.toFixed(0)} s | gewoon ontspannen ${ontspannen.toFixed(0)} s, uitdagend ${uitdagend.toFixed(0)} s`);
  assert.ok(gewoon >= 120 && gewoon <= 240, `gewoon: ${gewoon} s`);
  assert.ok(nieuweling > gewoon && nieuweling <= 330, `nieuweling: ${nieuweling} s`);
  assert.ok(ervaren >= 60 && ervaren < gewoon, `ervaren: ${ervaren} s`);
  assert.ok(ontspannen < gewoon, `ontspannen: ${ontspannen} s`);
  assert.ok(uitdagend > gewoon && uitdagend <= 330, `uitdagend: ${uitdagend} s`);
});

t('driften levert in M01 geen stunt op', () => {
  const r = m01(), st = S.newStuntScore();
  for (let i = 0; i < 3600; i++) S.driftTick(st, r, i * 0.1, 0.1, true);
  assert.ok(st.score < 300, `driften gaf ${st.score}`);
});

t('de tijd van de missie (420 s) laat ruimte voor de rit na de stunt van een gewone speler', () => {
  const gewoon = runs('m01', 'standaard', 'gewoon', 1500);
  assert.ok(420 - gewoon >= 100, `na de stunt blijft ${Math.round(420 - gewoon)} s over`);
});

t('slalomStap: de stand is per rijder, een verre medespeler sluit jouw doorgang niet af (Samen spelen, AI-review 30-11)', () => {
  const sl = new WeakMap(), A = {}, B = {}, prop = {};
  assert.equal(S.slalomStap(sl, A, prop, 2.0), null, 'A komt binnen 3,4 m: nog niet voorbij');
  assert.equal(S.slalomStap(sl, B, prop, 30), null, 'B is ver weg en heeft de parasol nooit gezien: geen doorgang');
  assert.equal(S.slalomStap(sl, A, prop, 1.8), null, 'A zit nog dichterbij');
  assert.equal(S.slalomStap(sl, A, prop, 6), 1.8, 'A is eraan voorbij: de kortste afstand van A telt, niet iets van B');
  assert.equal(S.slalomStap(sl, A, prop, 2.0), null, 'A kan dezelfde doorgang niet nog eens scoren');
  assert.equal(S.slalomStap(sl, B, prop, 2.5), null, 'B komt later zelf langs: zijn eigen doorgang');
  assert.equal(S.slalomStap(sl, B, prop, 7), 2.5, 'en telt zijn eigen kortste afstand');
});

t('shownCombo: paneel en doelregel tonen dezelfde reeks; na het venster x1, ook als de telling nog x3 zegt (M01-HUD, #1480)', () => {
  const r = S.rulesFor('legacy'), st = S.newStuntScore();
  for (const i of [0, 1, 2]) S.addScore(st, r, i, 100);
  assert.equal(st.combo, 3);
  assert.equal(S.shownCombo(st, r, 2.5), 3, 'binnen het venster: x3');
  assert.equal(S.shownCombo(st, r, 2 + r.comboWindowS + 0.1), 1, 'na het venster: x1, terwijl st.combo nog 3 is');
  assert.equal(st.combo, 3);
  assert.equal(S.shownCombo(S.newStuntScore(), r, 0), 1, 'zonder punten: x1');
});

console.log(`stuntscore_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
