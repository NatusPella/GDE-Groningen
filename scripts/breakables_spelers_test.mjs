// Props en toetsing rond elke speler (golf5-h1, Samen spelen): een voertuig van een gast, 500 m van de speler van dit apparaat, botst tegen props;
// de bomen stromen rond beide spelers. Voorheen bestond de wereld alleen rond de hoofdspeler.
//   node scripts/breakables_spelers_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { reachPoints, nearAnyPlayer, withinAnyPlayer, streamPointsOf } from '../game/js/playerreach.js';

const B = await import('../game/js/breakables.js');
const { Vehicle } = await import('../game/js/vehicle.js');
const { streamTreeProps } = await import('../game/js/treeprops.js');
let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };

t('nearAnyPlayer en withinAnyPlayer: twee spelers op 500 m van elkaar', () => {
  const pts = [{ x: 0, y: 0 }, { x: 500, y: 0 }];
  assert.ok(nearAnyPlayer(pts, 10, 10, 70) && nearAnyPlayer(pts, 490, 20, 70), 'bij elk van de twee');
  assert.ok(!nearAnyPlayer(pts, 250, 0, 70), 'ertussen bij niemand');
  assert.ok(withinAnyPlayer(pts, 530, 0, 60) && !withinAnyPlayer(pts, 530, 0, 20));
  assert.ok(!nearAnyPlayer([], 0, 0, 70) && !nearAnyPlayer(null, 0, 0, 70));
  assert.deepEqual(streamPointsOf(null, 3, 4), [{ x: 3, y: 4 }], 'oude aanroep met één punt');
  assert.deepEqual(streamPointsOf([{ x: 1, y: 2 }], 3, 4), [{ x: 1, y: 2 }]);
});

t('reachPoints: één punt per speler, op het voertuig als hij erin zit; een speler zonder plek telt niet', () => {
  const recs = [{ x: 1, y: 2, entiteit: { x: 1, y: 2 } }, { x: 50, y: 60, entiteit: { x: 50, y: 60, inVehicle: { x: 55, y: 66 } } }, { x: NaN, y: 0 }, null];
  assert.deepEqual(reachPoints(recs), [{ x: 1, y: 2 }, { x: 55, y: 66 }]);
  assert.deepEqual(reachPoints([], { x: 9, y: 9 }), [{ x: 9, y: 9 }], 'terugval op de hoofdspeler');
  assert.deepEqual(reachPoints([]), []);
});

const model = { name: 'auto', len: 4.2, wid: 1.8, maxSpeed: 50, accel: 10, brake: 20, turnRate: 2.5 };
function rij(partners, y) {
  const key = `bord@5000,${y * 10}`;
  const p = B.makeProp('bord', 500, y, { key });
  B.addProp(p);
  const v = new Vehicle(497, y, 0, model);
  v.speed = 9;
  const world = { player: { x: 0, y: 0 }, coopPartners: partners, time: 1, vehicles: [v], particles: [], audioEvents: [], addMessage() {} };
  for (let i = 0; i < 40; i++) { v.x += Math.cos(v.angle) * v.speed * 0.05; B.resolvePropCollisions([v], world); }
  return { v, key };
}
t('een voertuig bij een gast (500 m van de hoofdspeler) botst tegen een losse prop', () => {
  const r = rij([{ slot: 1, x: 500, y: 100 }], 100);
  assert.ok(B.isPropBroken(r.key), 'het bord klapt om bij de gast');
});
t('zonder gast is dat voertuig ver weg en doet de losse prop niet mee (het oude gedrag)', () => {
  const r = rij([], 200);
  assert.ok(!B.isPropBroken(r.key), 'zonder speler in de buurt blijft het bord staan');
});

t('de bomen stromen rond beide spelers en vallen weg rond niemand', () => {
  const bomen = [[0, 0, 'linde', 20], [500, 0, 'linde', 20], [250, 0, 'linde', 20]];
  const world = { map: { treesNear: (x, y, r) => bomen.filter((b) => Math.hypot(b[0] - x, b[1] - y) <= r) } };
  streamTreeProps(world, 0, 0, [{ x: 0, y: 0 }, { x: 500, y: 0 }]);
  const gevonden = (x) => B.findProps(x, 0, 3).filter((p) => p.kind === 'tree').length;
  assert.equal(gevonden(0), 1, 'bij de eerste speler');
  assert.equal(gevonden(500), 1, 'bij de tweede speler');
  assert.equal(gevonden(250), 0, 'ertussen niet');
  streamTreeProps(world, 0, 0, [{ x: 0, y: 0 }]);
  assert.equal(gevonden(500), 0, 'als de gast wegvalt, ruimt zijn buurt op');
  assert.equal(gevonden(0), 1);
});

console.log('breakables_spelers_test: ' + n + ' controles' + (process.exitCode ? ' (FOUT)' : ' ok'));
