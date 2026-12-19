// De bezetting van de parkeerplekken (docs/ECHTE-DATA-PARKEREN.md): deterministisch, per soort plek een eigen etmaal, binnen het budget
// van parkedcars.js, en dezelfde uitkomst voor twee spelers (twee werelden met dezelfde klok zien dezelfde auto's op dezelfde plekken).
//   node scripts/parkeerbezetting_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { bezettingKans, plekBezet, h32, dagSoort, kiesModel, klasseVan, KLASSEN } from '../game/js/parkeerbezetting.js';
const D = await import('../game/js/parkeerdata.js');
const P = await import('../game/js/parkedcars.js');
const { SpatialGrid } = await import('../game/js/spatialgrid.js');
let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const lees = (p) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(p, import.meta.url))).toString('utf8'));

// ---- de pure regels ----
ok(dagSoort(0) === 'zo' && dagSoort(6) === 'za' && dagSoort(3) === 'werk', 'dagsoort uit de JS-weekdag');
let s = 0; for (let i = 0; i < 20000; i++) { const h = h32(i, 3, 11); if (!(h >= 0 && h < 1)) s = 1e9; s += h; }
ok(Math.abs(s / 20000 - 0.5) < 0.01, 'h32 is gelijkmatig in 0..1', s / 20000);
ok(h32(12, 34, 56) === h32(12, 34, 56) && h32(1, 2, 3) !== h32(1, 2, 4) && h32(1, 2, 3) !== h32(2, 1, 3), 'h32 is vast en gevoelig voor elk argument');
const frac = (klasse, uur, soort = 'werk', dag = 100) => { let c = 0; const N = 20000; for (let pid = 0; pid < N; pid++) if (plekBezet(pid * 7 + 1, dag, uur, klasse, soort)) c++; return c / N; };
const between = (v, a, b) => v >= a && v <= b;
ok(between(frac('woon', 3), 0.86, 0.95), 'woonwijk om 3 uur: ca. 90% vol', frac('woon', 3));
ok(between(frac('woon', 13), 0.5, 0.6), 'woonwijk om 13 uur: ca. 55%', frac('woon', 13));
ok(frac('woon', 3) > frac('woon', 13) + 0.25, 'woonwijk: nacht veel voller dan overdag');
ok(frac('kantoor', 11) > 0.8 && frac('kantoor', 3) < 0.08 && frac('kantoor', 11, 'zo') < 0.1, 'kantoor- en bedrijfsterrein: overdag vol, nacht en zondag leeg');
ok(frac('winkel', 14, 'za') > 0.9 && frac('winkel', 3) < 0.1 && frac('winkel', 14, 'zo') < 0.45 && frac('winkel', 11) > 0.7, 'winkelstraat: druk bij openingstijden, nacht leeg, zondag rustig');
ok(frac('centrum', 14) > 0.88 && frac('centrum', 3) < 0.5 && frac('centrum', 14, 'za') > frac('centrum', 14, 'zo'), 'binnenstad: middag druk');
ok(frac('garage', 14) > 0.75 && frac('pr', 10) > 0.75 && frac('pr', 22) < 0.2 && frac('pr', 10, 'zo') < 0.4, 'garage en P+R volgen het werk');
ok(frac('dorp', 3) < frac('woon', 3) - 0.25 && frac('dorp', 14) < frac('woon', 14), 'een dorp is rustiger dan de woonwijk');
ok(frac('invalide', 12) < 0.5 && frac('laden', 3) < 0.08 && frac('laden', 10) > 0.2, 'invalide- en laadplekken: nooit vol, laden overdag');
// elk uur van elke soort in 0..1, en de curve is continu (geen sprong groter dan een kwart per half uur)
let sprong = 0, bereik = true;
for (const k of KLASSEN) for (const so of ['werk', 'za', 'zo']) {
  let vorig = bezettingKans(k, 0, so);
  for (let u = 0.5; u <= 24; u += 0.5) { const v = bezettingKans(k, u, so); if (!(v >= 0 && v <= 1)) bereik = false; sprong = Math.max(sprong, Math.abs(v - vorig)); vorig = v; }
  if (Math.abs(bezettingKans(k, 0, so) - bezettingKans(k, 24, so)) > 1e-9) bereik = false; // sluit aan op middernacht
}
ok(bereik && sprong <= 0.36, 'kansen in 0..1, sluiten op middernacht aan en springen niet', sprong);
// een stijgende kans zet er alleen auto's bij en een dalende haalt er alleen weg: het verschil is een drempel, geen dobbelsteen
let superset = true;
for (let pid = 0; pid < 3000; pid++) { const a = plekBezet(pid, 50, 3, 'centrum', 'werk'), b = plekBezet(pid, 50, 13, 'centrum', 'werk'); if (a && !b) superset = false; }
ok(superset, 'centrum: wie er om 3 uur staat, staat er om 13 uur ook (alleen erbij)');
let anders = 0; for (let pid = 0; pid < 3000; pid++) if (plekBezet(pid, 50, 12, 'woon', 'werk') !== plekBezet(pid, 51, 12, 'woon', 'werk')) anders++;
ok(anders > 300 && anders < 2700, 'een andere speldag geeft een andere bezetting van dezelfde plekken', anders);
// geen toewijzingen in de lus
{ const v0 = process.memoryUsage().heapUsed; let c = 0; for (let i = 0; i < 2e6; i++) if (plekBezet(i, 5, 12.5, 'woon', 'werk')) c++; const d = process.memoryUsage().heapUsed - v0; ok(d < 8e6, 'plekBezet maakt geen objecten (2 miljoen aanroepen)', d); }
const NAMEN = ['hatch', 'hatch', 'hatch', 'sedan', 'sedan', 'sedan', 'wagon', 'van', 'van', 'sport'];
const tel = (klasse) => { const c = {}; for (let i = 0; i < 20000; i++) { const nm = NAMEN[kiesModel(h32(i, 9, 9), klasse, NAMEN)]; c[nm] = (c[nm] || 0) + 1; } return c; };
ok(tel('laden').van > tel('woon').van * 2.5 && tel('kantoor').van > tel('woon').van * 1.4 && tel('taxi').sedan > tel('woon').sedan * 1.2, 'het voertuigtype volgt de buurt: bestelbussen bij laden en kantoren, sedans bij taxi');
ok(kiesModel(0.999999, 'woon', NAMEN) === NAMEN.length - 1 && kiesModel(0, 'woon', NAMEN) === 0, 'kiesModel blijft binnen de lijst');
ok(kiesModel(0.5, 'woon', NAMEN, () => ({ sport: 1000 })) === 9, 'een buurtmix (CBS-profiel) kan de gewichten overnemen');
ok(klasseVan({ groep: 'invalide' }) === 'invalide' && klasseVan({ groep: 'betaald', zone: { klasse: 'centrum' } }) === 'centrum' && klasseVan({ terrein: { type: 2 } }) === 'garage' && klasseVan({ terrein: { parkRide: true, type: 0 } }) === 'pr' && klasseVan({ terrein: { prive: true, type: 0 } }) === 'kantoor' && klasseVan({ stedelijk: false }) === 'dorp' && klasseVan({}) === 'woon', 'klasseVan');

// ---- parkedcars.js met de echte data en een nagemaakte wereld ----
D.initParkeerdata(lees('../game/data/parkeren_groningen.json.gz'), lees('../game/data/parkeren_osm.json.gz'));
const mkWereld = (px, py, dag, uur) => ({
  map: { roadGrid: new SpatialGrid(64), hasRoads: () => true, roadsNear: () => [], buildingsNear: () => [], treesNear: () => [], isOnBridge: () => false, bounds: [px - 5000, py - 5000, px + 5000, py + 5000], neighbourhoodPoints: [], meta: {}, reservedAt: () => false, nearestRoadPoint: () => null },
  vehicles: [], time: 100, calendar: { day: dag }, dayNight: { hour: uur }, player: { x: px, y: py, id: 1 }, bootWarming: true,
});
function vul(w, rondes = 4000) { P.manageParkedCars(w); for (let i = 0; i < rondes; i++) { P.tickParkedCars(w); if (i % 40 === 0) P.manageParkedCars(w); } }
const staan = (w) => [...P.sleepingParkedCars(w)].map((v) => Math.round(v.x * 10) + ',' + Math.round(v.y * 10)).sort();
// zoek twee plekken: een met veel centrum en een met veel wijk, met minder dan het budget aan plekken in de straal
const kandidaten = [];
for (const k of Object.keys(D.PARK.gem.cellen)) {
  const [cx, cy] = k.split(',').map(Number);
  for (const [ox, oy] of [[40, 40], [128, 128], [200, 90]]) {
    const x = cx * 256 + ox, y = cy * 256 + oy;
    const c = {}; let tot = 0, zoneTot = 0, dicht = 0;
    D.forEachPlek(x - 135, y - 135, x + 135, y + 135, (px, py, a, kind, zi, bron) => {
      if (Math.hypot(px - x, py - y) > 135) return;
      tot++; if (Math.hypot(px - x, py - y) < 55) dicht++;
      if (bron === 0 && D.decodeGroep(kind) === 0 && zi >= 0) { zoneTot++; const kl = D.PARK.zones[zi].klasse; c[kl] = (c[kl] || 0) + 1; }
    });
    if (tot >= 46 && tot <= 60 && zoneTot >= tot * 0.8 && dicht >= 5) kandidaten.push({ x, y, tot, c, zoneTot });
  }
}
const best = (kl) => kandidaten.filter((q) => (q.c[kl] || 0) / q.zoneTot > 0.8).sort((a, b) => b.tot - a.tot)[0];
const wijk = best('wijk') || best('schil'), centrum = best('centrum') || best('winkel') || best('station');
ok(wijk && centrum, 'er is een wijk en een centrum om mee te meten', JSON.stringify(kandidaten.slice(0, 2)));
if (wijk && centrum) {
  const gemeet = (q, uur, dag = 100) => { const w = mkWereld(q.x, q.y, dag, uur); vul(w); return { w, n: P.sleepingParkedCars(w).size }; };
  const nW = gemeet(wijk, 3).n, dW = gemeet(wijk, 13).n, nC = gemeet(centrum, 3).n, dC = gemeet(centrum, 14).n;
  ok(nW > dW, 'woonwijk: s nachts meer auto\'s dan overdag', `${nW} ${dW}`);
  ok(dC > nC, 'binnenstad: overdag meer auto\'s dan s nachts', `${nC} ${dC}`);
  ok(nW <= 60 && dW <= 60 && nC <= 60 && dC <= 60 && nW + dW + nC + dC > 40, 'nooit meer dan het budget van parkedcars.js (60 actieve auto\'s)', `${nW} ${dW} ${nC} ${dC}`);
  // twee spelers: aparte werelden met dezelfde klok geven dezelfde auto's op dezelfde plekken
  const a = mkWereld(wijk.x, wijk.y, 100, 3), b = mkWereld(wijk.x, wijk.y, 100, 3);
  vul(a); vul(b);
  ok(JSON.stringify(staan(a)) === JSON.stringify(staan(b)) && staan(a).length > 10, 'twee spelers zien dezelfde auto\'s op dezelfde plekken', staan(a).length);
  const c2 = mkWereld(wijk.x, wijk.y, 101, 3); vul(c2);
  ok(JSON.stringify(staan(a)) !== JSON.stringify(staan(c2)), 'een andere speldag zet er andere auto\'s neer');
  // de klok loopt door: wie dicht bij staat ziet niets ploppen of verdwijnen; ver weg verandert de straat wel
  const w = mkWereld(wijk.x, wijk.y, 100, 3); vul(w);
  const voor = [...P.sleepingParkedCars(w)];
  w.bootWarming = false; w.time = 1000; // de eerste vulling is voorbij: niets ploppen binnen NO_POP_R
  w.dayNight.hour = 13; vul(w, 1500);
  const na = new Set(P.sleepingParkedCars(w));
  const dist = (v) => Math.hypot(v.x - wijk.x, v.y - wijk.y);
  const dichtVoor = voor.filter((v) => dist(v) < 60), dichtNa = [...na].filter((v) => dist(v) < 60);
  ok(dichtVoor.length > 0 && dichtVoor.every((v) => na.has(v)) && dichtNa.every((v) => voor.includes(v)), 'binnen 60 m verandert er niets voor de ogen van de speler', `${dichtVoor.length} ${dichtNa.length}`);
  const ver = voor.filter((v) => dist(v) > 115), verWeg = ver.filter((v) => !na.has(v));
  ok(ver.length > 0 && verWeg.length > 0 && verWeg.length < ver.length, 'ver weg rijden auto\'s weg als de bezetting daalt (en niet allemaal)', `${ver.length} ${verWeg.length}`);
  ok(na.size < voor.length, 'overdag staan er minder auto\'s dan s nachts in de woonwijk', `${voor.length} -> ${na.size}`);
}
// de generatiekosten per cel (de bouwtijd die erbij komt): gemiddeld en slechtst, in ms
{
  const tijden = []; let plekken = 0;
  const cellen = Object.keys(D.PARK.gem.cellen).slice(0, 60);
  for (const k of cellen) {
    const [cx, cy] = k.split(',').map(Number);
    const w = mkWereld(cx * 256 + 128, cy * 256 + 128, 100, 12);
    const t0 = performance.now(); vul(w, 600); tijden.push(performance.now() - t0); plekken += P.sleepingParkedCars(w).size;
  }
  tijden.sort((x, y) => x - y);
  console.log(`  meting: ${cellen.length} cellen gevuld, mediaan ${tijden[tijden.length >> 1].toFixed(1)} ms, p95 ${tijden[Math.floor(tijden.length * 0.95)].toFixed(1)} ms per speelplek (inclusief 600 tikken), gemiddeld ${(plekken / cellen.length).toFixed(0)} auto's`);
  ok(tijden[tijden.length >> 1] < 400, 'een speelplek vullen kost geen seconden', tijden[tijden.length >> 1]);
}
// perfoff=parkeerbezetting en zonder data: de oude vaste vulling blijft werken
D.initParkeerdata(null, null);
{ const w = mkWereld(0, 0, 100, 3); vul(w, 300); ok(P.sleepingParkedCars(w).size === 0, 'zonder data en zonder wegen blijft een lege kaart leeg (geen fout)'); }

console.log(`parkeerbezetting_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
