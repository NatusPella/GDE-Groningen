// Test van het veld en de kwaliteitsstanden (29-11): lijnen volgens de echte afmetingen, bogen die op de lijn van het strafgebied eindigen, caps en niveaus van detail.
//   node scripts/footballpitch_test.mjs
import assert from 'node:assert/strict';
const P = await import('../game/js/footballpitch.js');
const Q = await import('../game/js/footballquality.js');
const { FORMATEN } = await import('../game/js/voetbalrules.js');
let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

t('het grote veld volgt de echte maten: doel 7,32 x 2,44, middencirkel 9,15, stip op 11 m, doelgebied 18,32 x 5,5, hoekboog 1 m', () => {
  const F = FORMATEN.groot, s = P.pitchSpec(F);
  assert.ok(near(F.DOEL_B, P.REAL.goalW) && near(F.DOEL_H, P.REAL.goalH), 'doel');
  assert.ok(near(s.rings[0].r, 9.15)); assert.ok(near(s.spot, 11));
  assert.ok(near(s.goalArea.w, 18.32) && near(s.goalArea.d, 5.5));
  const stip = s.dots.filter((d) => d.k === 'strafschopstip'); assert.equal(stip.length, 2);
  for (const d of stip) assert.ok(near(Math.abs(d.y), F.L / 2 - 11), `stip y ${d.y}`);
  for (const a of s.arcs.filter((x) => x.k === 'hoekboog')) assert.ok(near(a.r, 1));
  assert.equal(s.flags.length, 4);
});
t('beide formaten: alle lijnen, bogen en stippen liggen binnen (of op) de lijnen van het veld, spiegelend en met de juiste aantallen', () => {
  for (const k of Object.keys(FORMATEN)) {
    const F = FORMATEN[k], s = P.pitchSpec(F), hb = F.B / 2 + 0.2, hl = F.L / 2 + 0.2;
    for (const r of s.rects) { assert.ok(Math.abs(r.x) + r.w / 2 <= hb + 1e-6 && Math.abs(r.y) + r.d / 2 <= hl + 1e-6, `${k} ${r.k} buiten het veld`); assert.ok(r.w > 0 && r.d > 0); }
    for (const a of s.arcs) for (const f of [0, 0.5, 1]) { const p = P.arcPoint(a, a.a0 + (a.a1 - a.a0) * f); assert.ok(Math.abs(p.x) <= F.B / 2 + 1e-6 && Math.abs(p.y) <= F.L / 2 + 1e-6, `${k} ${a.k} boog buiten het veld (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`); }
    assert.equal(s.rects.filter((r) => r.k === 'strafgebied').length, 6); assert.equal(s.rects.filter((r) => r.k === 'doelgebied').length, 6);
    assert.equal(s.arcs.filter((a) => a.k === 'strafschopboog').length, 2); assert.equal(s.arcs.filter((a) => a.k === 'hoekboog').length, 4);
    // spiegeling: elke rechthoek heeft een spiegelbeeld in x en y
    for (const r of s.rects) assert.ok(s.rects.some((q) => near(q.x, -r.x) && near(q.y, -r.y) && near(q.w, r.w) && near(q.d, r.d)), `${k} ${r.k} zonder spiegel`);
    assert.ok(s.stripes >= 6 && s.stripes % 2 === 0, 'maaibanen, een even aantal');
    assert.equal(s.dugouts.length, 2); assert.ok(s.dugouts.every((d) => d.x > F.B / 2 + 2 && d.x < F.B / 2 + 8));
  }
});
t('de strafschopboog eindigt op de lijn van het strafgebied en ligt erbuiten (naar het midden)', () => {
  for (const k of Object.keys(FORMATEN)) {
    const F = FORMATEN[k], s = P.pitchSpec(F);
    for (const a of s.arcs.filter((x) => x.k === 'strafschopboog')) {
      for (const ang of [a.a0, a.a1]) assert.ok(near(P.arcPoint(a, ang).y, a.front, 1e-9), `${k}: boog eindigt niet op de lijn`);
      const mid = P.arcPoint(a, (a.a0 + a.a1) / 2); assert.ok(Math.abs(mid.y) < Math.abs(a.front), `${k}: de boog hoort buiten het strafgebied`);
    }
  }
});
t('gras: kunstgras is vlak met vezels, natuurgras slijt bij een dorpsclub meer dan bij een topclub; deterministisch', () => {
  assert.equal(P.grassPlan('top', { kunst: true }).soort, 'kunst');
  assert.ok(P.grassPlan('amateur').slijtage > P.grassPlan('semipro').slijtage && P.grassPlan('semipro').slijtage > P.grassPlan('pro').slijtage);
  assert.deepEqual(P.grassPlan('pro', { seed: 4 }), P.grassPlan('pro', { seed: 4 }));
  assert.notEqual(P.grassPlan('pro').donker, P.grassPlan('pro').licht);
});
t('kwaliteitsstanden: caps nemen toe met de stand, onbekend valt terug op hoog, verminderde beweging zet bewegende effecten uit', () => {
  for (const k of ['fx', 'dust', 'confetti', 'officials']) assert.ok(Q.QUALITY.laag[k] <= Q.QUALITY.middel[k] && Q.QUALITY.middel[k] <= Q.QUALITY.hoog[k], k);
  assert.equal(Q.quality('onzin'), Q.QUALITY.hoog); assert.equal(Q.QUALITY.laag.trail, 0);
  for (const q of Object.values(Q.QUALITY)) assert.ok(q.dust + q.grass + q.confetti <= q.fx * 1.6, 'de deeltjesbronnen passen in het totaal');
  const r = Q.withMotion(Q.QUALITY.hoog, true); assert.equal(r.fx + r.dust + r.confetti + r.trail, 0); assert.equal(Q.withMotion(Q.QUALITY.hoog, false), Q.QUALITY.hoog);
  assert.equal(Q.cap(Q.QUALITY.laag, 'trail'), 0); assert.equal(Q.cap(Q.QUALITY.hoog, 'dust'), Q.QUALITY.hoog.dust);
});
t('niveau van detail: dichtbij elke frame, verder af steeds minder vaak, en elke speler komt vaak genoeg aan de beurt', () => {
  const q = Q.QUALITY.middel;
  assert.equal(Q.lodLevel(3, q), 0); assert.equal(Q.lodLevel(q.strideNear + 1, q), 1); assert.equal(Q.lodLevel(q.strideFar + 1, q), 2);
  for (const lvl of [0, 1, 2]) for (let i = 0; i < 22; i++) { let c = 0; for (let f = 0; f < 120; f++) if (Q.updatesNow(lvl, i, f)) c++; assert.ok(c >= [120, 60, 30][lvl] - 1, `lvl ${lvl} i ${i}: ${c}`); }
  let per = 0; for (let i = 0; i < 22; i++) if (Q.updatesNow(2, i, 7)) per++; assert.ok(per > 0 && per < 22, 'de beurten zijn verspreid');
});
t('vrije trap: de muur staat tussen bal en doel op de goede afstand, de boog gaat over de muur naar het doel, ver weg geen hulp', () => {
  for (const k of Object.keys(FORMATEN)) {
    const F = FORMATEN[k], x = 4, y = F.L / 2 - (k === 'groot' ? 22 : 12), a = P.freeKickAid(x, y, 0, F);
    assert.ok(a, `${k}: hulp`); assert.equal(a.verdedigendTeam, 1);
    for (const m of a.muur) { assert.ok(Math.abs(Math.hypot(m.x - x, m.y - y) - a.afstand) < 1.0, 'afstand'); assert.ok(m.y > y, 'tussen bal en doel'); assert.ok(Math.abs(m.x) < F.B / 2); }
    const l = a.punten[a.punten.length - 1]; assert.ok(Math.abs(l.y - F.L / 2) < 1e-9 && Math.abs(l.x) <= F.DOEL_B / 2, 'eindigt in het doel');
    assert.ok(Math.max(...a.punten.map((p) => p.z)) > 1.7 && a.punten.every((p) => p.z >= 0), 'boog over de muur');
    assert.equal(P.freeKickAid(0, -F.L / 2 + 1, 0, F), null, 'te ver weg'); assert.equal(P.freeKickAid(0, F.L / 2 - 2, 0, F), null, 'te dichtbij');
    assert.ok(P.freeKickAid(x, -y, 1, F).punten[14].y < 0, 'team 1 valt aan naar -y');
  }
});
console.log(`footballpitch_test: ${n} groepen ok`);
