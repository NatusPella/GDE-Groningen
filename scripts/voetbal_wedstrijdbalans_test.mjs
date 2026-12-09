// De balans van de voetbalwedstrijd zelf (kwaliteitsronde 0.70, squad S5, #1485): de maatjes, de vormingen en het aantal schoten, gemeten met de pure sim
// (voetbalmatch.js) over vaste zaden. Deterministisch: dezelfde code geeft dezelfde uitslagen, dus geen toevalsfouten. De carrière-economie (zelf spelen tegen
// uitrekenen) staat in voetbal_carriere_test en voetbal_balans_test.   node scripts/voetbal_wedstrijdbalans_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeMatch, tikWedstrijd } from '../game/js/voetbalmatch.js';
import { formationNames, mateLevel, aiLevel } from '../game/js/voetbalrules.js';
import { schotKans, dekPlek } from '../game/js/voetbalai.js';
import { judgeFoul, maxRood } from '../game/js/voetbalextrarules.js';
import { stopVraagOpen } from '../game/js/minigamekit.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); console.log('ok ' + naam); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n')[0]); } };
const DT = 1 / 30;
function speel(seed, o) {
  const m = makeMatch([], { duur: 'normaal', seed, tegenstander: seed % 5, ...o });
  for (let i = 0; i < 40000 && m.fase !== 'klaar'; i++) tikWedstrijd(m, DT, null);
  assert.equal(m.fase, 'klaar', `wedstrijd ${seed} eindigt`);
  return { s: m.score.slice(), schoten: m.stat.schoten[0] + m.stat.schoten[1] };
}

t('maatjes: op standaard wint je team zonder jou duidelijk vaker dan het verliest; op uitdagend blijft het lastig', () => {
  const tel = (stand, N) => { let w = 0, l = 0; for (let s = 1; s <= N; s++) { const r = speel(s, { stand }); if (r.s[0] > r.s[1]) w++; else if (r.s[0] < r.s[1]) l++; } return { w, l }; };
  const st = tel('standaard', 60);
  assert.ok(st.w >= st.l * 1.5, `standaard: ${st.w} winst tegen ${st.l} verlies (was 21-18-21)`);
  const ui = tel('uitdagend', 30);
  assert.ok(ui.w < ui.l, `uitdagend: ${ui.w} winst tegen ${ui.l} verlies`);
  // de maatjes zijn een stap beter dan de tegenstander op standaard, nooit slechter
  const m = mateLevel('standaard'), a = aiLevel('standaard');
  assert.ok(m.reactie < a.reactie && m.keeper > a.keeper && m.tempo >= a.tempo);
  assert.deepEqual(mateLevel('uitdagend'), aiLevel('standaard'));
});

t('vormingen: bij gelijke spelers wint geen vorming meer dan 60% van de besliste duels tegen een andere (was 49-16)', () => {
  for (const [formaat, N] of [['klein', 60], ['groot', 60]]) {
    const v = formationNames(formaat);
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
      let wa = 0, wb = 0;
      for (let s = 1; s <= N; s++) {
        const x = speel(s, { formaat, aiBeide: true, vorming: v[i], vormingTegen: v[j] });
        if (x.s[0] > x.s[1]) wa++; else if (x.s[0] < x.s[1]) wb++;
        const y = speel(s + 5000, { formaat, aiBeide: true, vorming: v[j], vormingTegen: v[i] });
        if (y.s[0] > y.s[1]) wb++; else if (y.s[0] < y.s[1]) wa++;
      }
      const aandeel = Math.max(wa, wb) / Math.max(1, wa + wb);
      assert.ok(aandeel <= 0.6, `${formaat} ${v[i]} ${wa} tegen ${v[j]} ${wb}`);
    }
  }
});

t('schoten: 10 tot 16 per wedstrijd van 2 x 90 s (was 42), met 2 tot 5 doelpunten', () => {
  let sch = 0, goals = 0;
  const N = 60;
  for (let s = 1; s <= N; s++) { const r = speel(s, { aiBeide: true }); sch += r.schoten; goals += r.s[0] + r.s[1]; }
  assert.ok(sch / N >= 10 && sch / N <= 16, `gemiddeld ${(sch / N).toFixed(1)} schoten`);
  assert.ok(goals / N >= 2 && goals / N <= 5, `gemiddeld ${(goals / N).toFixed(2)} doelpunten`);
});

t('schotkeuze: een vrije lijn van dichtbij is een kans, een dichte lijn van ver bijna nooit', () => {
  const sp = (team, rol, x, y) => ({ team, rol, x, y, rood: false });
  const p = sp(0, 'aanvaller', 0, 15);
  const vrij = { spelers: [p, sp(1, 'keeper', 0, 20.5)] };
  const dicht = { spelers: [p, sp(1, 'keeper', 0, 20.5), sp(1, 'verdediger', 0.2, 17)] };
  assert.ok(schotKans(vrij, p, { x: 1.5, y: 21 }, 6, 5) > 0.2);
  const ver = sp(0, 'aanvaller', 0, 9);
  assert.ok(schotKans({ spelers: [ver, sp(1, 'verdediger', 0.2, 12)] }, ver, { x: 1.5, y: 21 }, 12, 5) === 0);
});

t('dekking: een verdediger tussen de drager en het doel schuift naar die lijn; een aanvaller niet', () => {
  const drager = { x: 8, y: 10, team: 1 };
  const v = { team: 0, rol: 'verdediger' }, a = { team: 0, rol: 'aanvaller' };
  const plek = { x: -5, y: -10 };
  assert.ok(dekPlek(v, plek, drager).x > plek.x);
  assert.deepEqual(dekPlek(a, plek, drager), plek);
});

t('rode kaarten: een team houdt genoeg spelers (5 tegen 5 hoogstens twee keer rood); nooit een aftrap zonder nemer', () => {
  const m = makeMatch([], { seed: 3 });
  m.stat.rood = [maxRood(m), 0];
  for (let i = 0; i < 400; i++) {
    const b = judgeFoul(m, m.spelers[1], m.spelers[6], true);
    assert.ok(b.kaart !== 'rood' && b.kaart !== 'geelrood');
  }
  assert.equal(maxRood({ perTeam: 11 }), 4);
  // een team met alleen een keeper over neemt de aftrap met de keeper (botsim: TypeError op de aftrap)
  for (const p of m.spelers) if (p.team === 0 && p.rol !== 'keeper') p.rood = true;
  m.fase = 'goal'; m.faseT = 0; m.aftrapTeam = 0;
  for (let i = 0; i < 300; i++) tikWedstrijd(m, DT, null);
});

t('"Stoppen?": de solo-wedstrijd staat stil onder de vraag, in Samen spelen niet', () => {
  assert.equal(stopVraagOpen(), false);
  const src = fs.readFileSync(new URL('../game/js/voetbal.js', import.meta.url), 'utf8');
  assert.match(src, /export const soloPauze = \(g, vraagOpen\) => !!\(g && !g\.online && !g\.replay && vraagOpen\)/);
  assert.match(src, /function updateSolo\(w, dt\) \{\n {2}const g = game;\n.*\n {2}if \(soloPauze\(g, stopVraagOpen\(\)\)\) \{ g\.evs = \[\]; return; \}/);
});

console.log(`voetbal_wedstrijdbalans_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
