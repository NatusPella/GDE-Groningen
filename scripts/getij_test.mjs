// Getij (#1460): periodiciteit, amplitude per station, springtij/doodtij, determinisme, monotone stukken tussen extremen.
// Gewone node: node scripts/getij_test.mjs
import { getijHoogte, getijHoogteUren, getijBereik, getijStand, laagwaterAandeel, STATION_IDS, stationBij, PLEK } from '../game/js/getij.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('MIS: ' + m); } };

// 1. periodiciteit: de afstand tussen twee hoogwaters is ca. 12 u 25 min (12,42 uur, binnen 0,5 uur voor ondiepwater-asymmetrie)
for (const id of STATION_IDS) {
  const hw = [];
  for (let t = 100; t < 100 + 24 * 6; t += 1 / 30) {
    const a = getijHoogteUren(id, t - 1 / 30), b = getijHoogteUren(id, t), c = getijHoogteUren(id, t + 1 / 30);
    if (b > a && b >= c) hw.push(t);
  }
  const d = []; for (let i = 1; i < hw.length; i++) d.push(hw[i] - hw[i - 1]);
  const mean = d.reduce((p, q) => p + q, 0) / d.length;
  ok(d.length > 8 && Math.abs(mean - 12.42) < 0.2, `${id}: gemiddelde afstand tussen hoogwaters ${mean.toFixed(2)} u`);
  ok(d.every((x) => x > 11.5 && x < 13.3), `${id}: elke getijperiode ligt rond 12,4 u`);
}

// 2. amplitudebereiken (getijverschil tussen laag en hoog water, m): Eems/Dollard groot, Lauwersoog kleiner
const RANGE = { eemshaven: [2.2, 3.8], delfzijl: [2.4, 4.2], lauwersoog: [1.8, 3.2], schiermonnikoog: [1.8, 3.2], dollard: [2.4, 4.4] };
for (const id of STATION_IDS) {
  const b = getijBereik(id), r = b.hoog - b.laag;
  ok(r >= RANGE[id][0] && r <= RANGE[id][1], `${id}: getijverschil ${r.toFixed(2)} m buiten ${RANGE[id]}`);
  ok(b.hoog > 0.8 && b.hoog < 2.6 && b.laag < -0.8 && b.laag > -2.6, `${id}: hoog ${b.hoog.toFixed(2)} laag ${b.laag.toFixed(2)} NAP`);
}

// 3. springtij en doodtij: het verschil van de dagbereiken over 30 dagen schommelt met ca. 14,8 dagen
{
  const id = 'delfzijl', rng = [];
  for (let dag = 1; dag <= 30; dag++) {
    let lo = Infinity, hi = -Infinity;
    for (let u = 0; u < 24; u += 0.1) { const h = getijHoogte(id, dag, u); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    rng.push(hi - lo);
  }
  const mx = Math.max(...rng), mn = Math.min(...rng);
  ok(mx - mn > 0.4, `springtij/doodtij: verschil ${(mx - mn).toFixed(2)} m te klein`);
  const iMax = rng.indexOf(mx);
  // een tweede springtij volgt na ca. 14,8 dagen (binnen 3 dagen): zoek het lokale maximum rond iMax +- 15
  let best = -1, bv = -Infinity;
  for (let i = 0; i < rng.length; i++) if (Math.abs(i - iMax) >= 11 && Math.abs(i - iMax) <= 18 && rng[i] > bv) { bv = rng[i]; best = i; }
  ok(best < 0 || Math.abs(Math.abs(best - iMax) - 14.8) < 3.5, `tweede springtij na ${Math.abs(best - iMax)} dagen`);
}

// 4. deterministisch en verschuiving: dezelfde invoer geeft dezelfde uitvoer, en uur 24 van dag n is uur 0 van dag n+1
for (const id of STATION_IDS) {
  ok(getijHoogte(id, 5, 13.3) === getijHoogte(id, 5, 13.3), `${id}: deterministisch`);
  ok(Math.abs(getijHoogte(id, 5, 24) - getijHoogte(id, 6, 0)) < 1e-9, `${id}: dagovergang`);
}

// 5. monotoon tussen extremen: tussen een laagwater en het volgende hoogwater stijgt de stand zonder terugval
for (const id of STATION_IDS) {
  const s = getijStand(id, 10, 8);
  ok(s.volgendHW && s.volgendLW, `${id}: volgende extremen gevonden`);
  const tot = s.stijgend ? s.volgendHW.uur : s.volgendLW.uur;
  let van = 8, naar = tot < van ? tot + 24 : tot, prev = getijHoogte(id, 10, van + 0.02), mono = true;
  for (let u = van + 0.05; u < naar - 0.1; u += 0.05) {
    const h = getijHoogte(id, 10, u);
    if (s.stijgend ? h < prev - 1e-6 : h > prev + 1e-6) { mono = false; break; }
    prev = h;
  }
  ok(mono, `${id}: monotoon tot het volgende extreem`);
  ok(naar - van > 0 && naar - van < 8, `${id}: volgend extreem binnen 8 uur (${(naar - van).toFixed(1)})`);
}

// 6. laagwateraandeel binnen 0..1 en beide uitersten komen voor; boten op de vaarroute: diepte (zee 8 m) min tij blijft positief
for (const id of STATION_IDS) {
  let lo = 1, hi = 0;
  for (let u = 0; u < 24 * 3; u += 0.1) { const a = laagwaterAandeel(id, 3 + Math.floor(u / 24), u % 24); lo = Math.min(lo, a); hi = Math.max(hi, a); }
  ok(lo < 0.1 && hi > 0.9, `${id}: laagwateraandeel bereikt ${lo.toFixed(2)}..${hi.toFixed(2)}`);
  const b = getijBereik(id);
  ok(8 + b.laag > 5, `${id}: vaargeul blijft bevaarbaar (diepte ${(8 + b.laag).toFixed(1)} m bij laagste water)`);
}

// 7. stationBij: de plek van het station kiest zichzelf
for (const k in PLEK) ok(stationBij(PLEK[k][0], PLEK[k][1]) === k, `stationBij(${k})`);

if (fails) { console.error(fails + ' fouten'); process.exit(1); }
console.log('getij_test: ok');
