// Kwaliteitsronde 0.70 (S11b, #926, #1478): het kaartje uit de kaartautomaat is een echte 3D-rit. stationticketrit.js zet de
// stationsbenen om in de reisoptie van reisrit3d.js; ritpad.js treinStukken moet er dan een echt treinstuk van maken.
// Puur: een nepspoor, geen THREE, geen Electron, geen opslag.
//   node scripts/stationticketrit_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ticketRitOptie, puntOpRoute } from '../game/js/stationticketrit.js';
import { treinStukken, ritKanEcht, haltesVanLegs } from '../game/js/ritpad.js';
import { ritPlan } from '../game/js/meerijden.js';

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', e.message.split('\n')[0]); } };

// een recht spoor van 6 km met vier stations, en een zijlijn die bij het tweede station aftakt
const lijn = (name, pts, stops) => {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { name, train: 'gtw', pts, s, len: s[s.length - 1], stops };
};
const A = lijn('Noordlijn', [[0, 0], [2000, 0], [6000, 0]], [{ name: 'Groningen Noord', s: 0 }, { name: 'Bedum', s: 2000 }, { name: 'Stedum', s: 4000 }, { name: 'Loppersum', s: 6000 }]);
const B = lijn('Zijlijn', [[2000, 0], [2000, 3000]], [{ name: 'Bedum', s: 0 }, { name: 'Winsum', s: 3000 }]);
const leg = (route, i, j) => ({ route, train: { type: 'gtw' }, from: { idx: i, s: route.stops[i].s }, to: { idx: j, s: route.stops[j].s }, len: Math.abs(route.stops[j].s - route.stops[i].s) });

t('een punt op het spoor volgt de boog (zelfde regel als railway.js routePoint)', () => {
  assert.deepEqual(puntOpRoute(A, 0), [0, 0]);
  assert.deepEqual(puntOpRoute(A, 3000), [3000, 0]);
  assert.deepEqual(puntOpRoute(A, 99999), [6000, 0]);
  assert.deepEqual(puntOpRoute(B, 1500), [2000, 1500]);
});

t('een rechtstreekse rit: één treinstuk over het hele spoor, de tussenstations als haltes', () => {
  const o = ticketRitOptie([leg(A, 0, 3)], { len: 6000, price: 7, minutes: 16 });
  assert.equal(o.id, 'trein');
  assert.equal(o.price, 7);
  assert.equal(o.etaS, 960);
  const st = treinStukken(o.legs, [A, B]);
  assert.ok(st && st.enkel && st.A.route === A && Math.abs(st.A.len - 6000) < 1, 'het eigen spoor');
  assert.ok(ritKanEcht('trein', { stukken: st }), 'reisrit3d.js mag hem rijden');
  assert.deepEqual(haltesVanLegs(o.legs, 'train').map((h) => h.name), ['Bedum', 'Stedum']);
  assert.equal(ritPlan(o).mode, 'trein');
});

t('de andere kant op: de haltes in rijvolgorde', () => {
  const o = ticketRitOptie([leg(A, 3, 0)], { len: 6000, price: 7, minutes: 16 });
  assert.deepEqual(o.legs[0].haltes.map((h) => h.name), ['Stedum', 'Bedum']);
  assert.equal(treinStukken(o.legs, [A, B]).A.dir, -1);
});

t('met een overstap: twee stukken, de lengte is de som, de zijlijn is het laatste stuk', () => {
  const o = ticketRitOptie([leg(A, 0, 1), leg(B, 0, 1)], { len: 5000, price: 8, minutes: 18 });
  const st = treinStukken(o.legs, [A, B]);
  assert.ok(st && !st.enkel && st.A.route === A && st.C.route === B && st.lengthM === 5000);
  assert.equal(o.transfers, 1);
});

t('kapotte invoer geeft null (dan de korte film), geen crash', () => {
  assert.equal(ticketRitOptie([], { len: 0 }), null);
  assert.equal(ticketRitOptie([{ route: null }], { len: 0 }), null);
});

t('stationtravel.js: het kaartje start eerst de echte rit en valt alleen terug op de film', () => {
  const src = fs.readFileSync(new URL('../game/js/stationtravel.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!startTrip3d\(w, here, dest, legs, info\)\) startTrip\(w, here, dest, legs, info, board\)/);
  assert.match(src, /start3dRit\(w, optie, ritPlan\(optie\)/);
  assert.match(src, /res && res\.terugval\) terug\(\); else arrive\(w\)/, 'de aankomst van de automaat (tellers, perron, klok) blijft');
});

console.log(`stationticketrit_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
