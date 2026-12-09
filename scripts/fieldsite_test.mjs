// De exacte akkerkeuring (game/js/fieldsite.js) en vindAkker: een smalle sloot mag nooit in het werkveld liggen.   node scripts/fieldsite_test.mjs
import assert from 'node:assert/strict';
import '../scripts/node3d.mjs';
const F = await import('../game/js/fieldsite.js');
const { vindAkker } = await import('../game/js/sidejob_bieten.js');
let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 4).join('\n  ')); } };
const lint = (x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L * w / 2, ny = dx / L * w / 2; return { pts: [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny], [x0 + nx, y0 + ny]] }; };
const kaart = (water = [], roads = [], buildings = []) => ({ waterNear: () => water, roadsNear: () => roads, buildingsNear: () => buildings, groundHeightAt: () => 0 });
const mid = { x: 0, y: 0 };

t('een sloot van 1,2 m dwars door het veld wordt gezien, ook tussen twee meetpunten', () => {
  for (const dy of [0.3, 1.7, 3.3, 6.1, 10.4]) assert.equal(F.fieldConflicts(kaart([lint(-200, dy, 200, dy, 1.2)]), mid, 0).water, 1, `dy ${dy}`);
});
t('een sloot langs het veld op 3 m buiten de rand raakt niet; op 0,5 m wel (marge 1 m)', () => {
  assert.equal(F.fieldConflicts(kaart([lint(-200, F.FIELD_HALF_W + 3, 200, F.FIELD_HALF_W + 3, 1.2)]), mid, 0).water, 0);
  assert.equal(F.fieldConflicts(kaart([lint(-200, F.FIELD_HALF_W + 1.4, 200, F.FIELD_HALF_W + 1.4, 1.2)]), mid, 0).water, 1);
});
t('een gedraaid veld: een sloot die er schuin langs gaat', () => {
  assert.equal(F.fieldConflicts(kaart([lint(-100, -100, 100, 100, 1.5)]), mid, Math.PI / 4).water, 1);
  assert.equal(F.fieldConflicts(kaart([lint(-100, -100 + 70, 100, 100 + 70, 1.5)]), mid, Math.PI / 4).water, 0);
});
t('een meer waar het veld helemaal in ligt, en een weg met breedte, en een gebouw', () => {
  const meer = { pts: [[-500, -500], [500, -500], [500, 500], [-500, 500]] };
  assert.equal(F.fieldConflicts(kaart([meer]), mid, 0.3).water, 1);
  assert.equal(F.fieldConflicts(kaart([], [{ pts: [[-100, 20], [100, 20]], width: 6 }]), mid, 0).road, 1);   // 20 - 3 - 1,5 = 15,5: raakt net de rand (halve breedte 15,5)
  assert.equal(F.fieldConflicts(kaart([], [{ pts: [[-100, 40], [100, 40]], width: 6 }]), mid, 0).road, 0);
  assert.equal(F.fieldConflicts(kaart([], [], [{ pts: [[10, 5], [20, 5], [20, 12], [10, 12]] }]), mid, 0).building, 1);
});
t('vindAkker geeft nooit een veld met een smalle sloot: raster van sloten om de 40 m', () => {
  const sloten = [];
  for (let k = -1500; k <= 1500; k += 40) { sloten.push(lint(-2000, k + 0.7, 2000, k + 0.7, 1.2)); sloten.push(lint(k + 0.7, -2000, k + 0.7, 2000, 1.2)); }
  const dicht = { waterNear: (x, y, r) => sloten.filter((s) => s.pts.some((p) => Math.abs(p[0] - x) < r + 2100 && Math.abs(p[1] - y) < r + 2100)), roadsNear: () => [], buildingsNear: () => [], groundHeightAt: () => 0 };
  // elke plek van 31 x 112 m wordt door minstens één sloot gesneden: er is geen goede akker
  for (let s = 1; s <= 6; s++) { let z = s * 7919; const r = () => ((z = (z * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); assert.equal(vindAkker(dicht, { x: 0, y: 0 }, [140, 320], r), null); }
});
t('vindAkker op een vrije kaart geeft een veld dat de exacte keuring haalt', () => {
  const sloot = kaart([lint(-2000, 30, 2000, 30, 1.2)]);
  for (let s = 1; s <= 8; s++) { let z = s * 104729; const r = () => ((z = (z * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); const a = vindAkker(sloot, { x: 0, y: 0 }, [140, 220, 320, 450], r); assert.ok(a); assert.equal(F.fieldConflicts(sloot, a.center, a.angle).water, 0); }
});
t('wendakker (S13): een sloot dwars voor de kop van de rijen telt tot KEER_RUIMTE voorbij het rijeinde; een weg niet (die blijft bij het kopstuk)', () => {
  const eind = 50; // de rijen lopen van -50 tot 50 m langs de lengte
  assert.ok(F.KEER_RUIMTE >= 12, 'een trekker met werktuig heeft zo veel ruimte nodig om te keren');
  for (const d of [3, 6.5, 10, F.KEER_RUIMTE - 1]) assert.equal(F.fieldConflicts(kaart([lint(eind + d, -200, eind + d, 200, 1.2)]), mid, 0).water, 1, `sloot ${d} m voorbij het rijeinde`);
  assert.equal(F.fieldConflicts(kaart([lint(eind + F.KEER_RUIMTE + 2, -200, eind + F.KEER_RUIMTE + 2, 200, 1.2)]), mid, 0).water, 0, 'verder weg mag');
  assert.equal(F.fieldConflicts(kaart([], [{ pts: [[eind + 10, -200], [eind + 10, 200]], width: 4 }]), mid, 0).road, 0, 'een weg 10 m voorbij de kop raakt het veld niet');
});
console.log(`fieldsite_test: ${n - fails}/${n}`);
if (fails) process.exit(1);
