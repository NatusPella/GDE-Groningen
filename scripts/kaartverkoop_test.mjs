import assert from 'node:assert/strict';
import { kaartlozen, nieuweVerkoop, verkoopKaartje, verkoopMelding, KAARTLOOS_MAX, KAARTPRIJS, VERKOOP_S, VERKOOP_MAX_S } from '../game/js/kaartverkoop.js';
import { planZomerstoringen, stapZomerStoring, HITTE_LEN, HITTE_LIMIT, TAK_WAIT, TAK_PEN, HITTE_PEN, isZomerStoring } from '../game/js/zomerstoringen.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('ok', t); };
ok('kaartlozen: vast per zaad en begrensd', () => {
  assert.equal(kaartlozen(0, 3), 0); assert.equal(kaartlozen(NaN, 3), 0);
  for (let z = 0; z < 50; z++) { const k = kaartlozen(8, z); assert.ok(k >= 0 && k <= KAARTLOOS_MAX); assert.equal(k, kaartlozen(8, z)); }
  assert.ok(kaartlozen(1, 7) <= 1);
});
ok('verkopen geeft geld en houdt de deuren langer open, maar nooit voorbij het maximum', () => {
  const svc = { opened: 100, doorsUntil: 110, holdUntil: 110, kaart: 2 };
  const vk = { open: 3, verkocht: 0, omzet: 0 };
  const r = verkoopKaartje(vk, svc, 102, true);
  assert.ok(r.ok); assert.equal(r.bedrag, KAARTPRIJS); assert.equal(svc.kaart, 2 + KAARTPRIJS); assert.equal(svc.doorsUntil, 110 + VERKOOP_S); assert.equal(vk.open, 2);
  verkoopKaartje(vk, svc, 103, true); verkoopKaartje(vk, svc, 104, true);
  assert.equal(vk.open, 0); assert.ok(svc.doorsUntil <= 100 + VERKOOP_MAX_S);
  const klaar = verkoopKaartje(vk, svc, 105, true); assert.equal(klaar.ok, false); assert.equal(svc.kaart, 2 + 3 * KAARTPRIJS);
  const dicht = verkoopKaartje({ open: 2, verkocht: 0, omzet: 0 }, svc, 106, false); assert.equal(dicht.ok, false);
});
ok('verkoop sluit het maximum ook bij veel kaartjes', () => {
  const svc = { opened: 0, doorsUntil: 19, holdUntil: 19, kaart: 0 }; const vk = { open: 4, verkocht: 0, omzet: 0 };
  for (let i = 0; i < 4; i++) verkoopKaartje(vk, svc, 10, true);
  assert.equal(svc.doorsUntil, VERKOOP_MAX_S);
});
ok('nieuwe verkoop en melding', () => { const v = nieuweVerkoop({ board: 10, zaad: 5 }); assert.ok(v.open >= 1); assert.match(verkoopMelding(v), /zonder kaartje/); assert.equal(verkoopMelding({ open: 0 }), ''); assert.equal(nieuweVerkoop(null).open, 0); });
ok('planZomerstoringen: om en om, alleen op lange etappes, niet over sein en overweg', () => {
  const plan = [{ s: 400 }, { s: 1500 }, { s: 1800 }, { s: 3200 }];
  const p = planZomerstoringen(plan, 0, 1, 0);
  assert.equal(p.length, 2); assert.ok(p.every(isZomerStoring)); assert.notEqual(p[0].kind, p[1].kind);
  assert.equal(planZomerstoringen(plan, 0, 1, 1)[0].kind === p[0].kind, false);
  assert.deepEqual(planZomerstoringen([{ s: 300 }], 0, 1), []);
  const min = planZomerstoringen([{ s: 3000 }, { s: 0 }], 3000, -1)[0]; assert.ok(min.s < 3000);
});
const svc = { dir: 1 };
const stap = (g, nose, v, time, dt = 0.1) => { const ev = []; const fouten = []; const r = stapZomerStoring(svc, g, { nose, v, time, dt }, ev, 2.2, (k, p) => fouten.push([k, p])); return { r, ev, fouten }; };
ok('tak: je stopt, wacht de baanwachter af en rijdt dan zonder straf door', () => {
  const g = { kind: 'tak', s: 1000, state: 'wacht', wait: 0, trigAt: 0, passed: false };
  assert.equal(stap(g, 600, 20, 0).r.limit, Infinity);
  const a = stap(g, 800, 20, 1); assert.equal(a.ev[0].kind, 'tak-op-spoor'); assert.ok(a.r.limit < 30 && a.r.tekst.includes('stop ervoor'));
  let t = 2, laatste; for (let i = 0; i < 80; i++) { laatste = stap(g, 960, 0, t); t += 0.1; if (g.state === 'vrij') break; }
  assert.equal(g.state, 'vrij'); assert.ok(t - 2 >= TAK_WAIT - 0.2);
  const door = stap(g, 1010, 5, t); assert.deepEqual(door.fouten, []); assert.ok(g.passed);
});
ok('tak negeren is een veiligheidsfout, een keer', () => {
  const g = { kind: 'tak', s: 1000, state: 'wacht', wait: 0, trigAt: 0, passed: false };
  stap(g, 800, 20, 1); const d = stap(g, 1010, 15, 3); assert.deepEqual(d.fouten, [['tak-genegeerd', TAK_PEN]]); assert.equal(stap(g, 1100, 15, 4).fouten.length, 0);
});
ok('hitte: tot HITTE_LIMIT; te hard in het stuk kost een kleine fout, op tijd langzaam niet', () => {
  const g = { kind: 'hitte', s: 1000, state: 'wacht', passed: false, fast: false };
  const a = stap(g, 800, 25, 1); assert.equal(a.ev[0].kind, 'hitte-beperking'); assert.equal(a.r.limit, HITTE_LIMIT);
  stap(g, 1050, 25, 2); const e = stap(g, 1000 + HITTE_LEN + 3, 25, 3); assert.deepEqual(e.fouten, [['hitte-te-hard', HITTE_PEN]]);
  const h = { kind: 'hitte', s: 1000, state: 'wacht', passed: false, fast: false };
  stap(h, 800, 20, 1); stap(h, 1050, 17, 2); const f = stap(h, 1000 + HITTE_LEN + 3, 17, 3); assert.deepEqual(f.fouten, []); assert.equal(f.ev[0].kind, 'hitte-voorbij');
});
ok('richting terug (dir -1) werkt ook', () => {
  const s2 = { dir: -1 }; const g = { kind: 'tak', s: 1000, state: 'wacht', wait: 0, trigAt: 0, passed: false }; const ev = [];
  stapZomerStoring(s2, g, { nose: 1200, v: 20, time: 1, dt: 0.1 }, ev, 2.2, () => {}); assert.equal(g.state, 'tak');
});
console.log(n + ' tests ok');
