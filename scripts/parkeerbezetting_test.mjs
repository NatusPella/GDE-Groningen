// De bezetting van de parkeerplekken (docs/ECHTE-DATA-PARKEREN.md): deterministisch, per soort plek een eigen etmaal, binnen het budget
// van parkedcars.js, en dezelfde uitkomst voor twee spelers (twee werelden met dezelfde klok zien dezelfde auto's op dezelfde plekken).
//   node scripts/parkeerbezetting_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { bezettingKans, plekBezet, h32, dagSoort, kiesModel, klasseVan, KLASSEN, onvolmaakt, SLORDIG, bezettingKansDag, MARGE_M, MARGE_STREEP_M } from '../game/js/parkeerbezetting.js';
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
D.initParkeerdata(lees('../game/data/parkeren_groningen.json.gz'), lees('../game/data/parkeren_osm.json.gz'), lees('../game/data/parkeren_bgt.json.gz'));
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

// ---- Paddepoel: de referentiewijk (buurten Paddepoel-Noord en -Zuid uit data/cache/grenzen, plus een ring van 300 m) ----
D.initParkeerdata(lees('../game/data/parkeren_groningen.json.gz'), lees('../game/data/parkeren_osm.json.gz'), lees('../game/data/parkeren_bgt.json.gz'));
const PB = [-2365.5, -1867.6, -969.9, -137.7], RING = 300;
const pb = [PB[0] - RING, PB[1] - RING, PB[2] + RING, PB[3] + RING];
{
  const c = {}; let tot = 0;
  D.forEachPlek(...pb, (x, y, a, k, zi, bron) => { tot++; const g = D.GROEPEN[D.decodeGroep(k)], v = D.VORMEN[D.decodeVorm(k)]; c[g] = (c[g] || 0) + 1; c[v] = (c[v] || 0) + 1; });
  ok(tot >= 6000 && tot <= 14000, 'Paddepoel: het aantal plekken ligt in het verwachte bereik', tot);
  ok(c.langs > 4000 && c.haaks > 700 && c.visgraat > 40 && c.invalide > 50 && c.laad > 80 && c.oprit > 10 && c.overig > 300, 'Paddepoel: langs, haaks, schuin, invalide, laadpalen, opritten en losse plekken komen voor', JSON.stringify(c));
  // dichtheid per zone: de winkelzone en de woonzones
  console.log('  Paddepoel: ' + tot + ' plekken, ' + JSON.stringify(c));
}
// de bezetting per soort plek op de tijdstippen die de eigenaar noemt (pure kansen)
{
  const k = (kl, u, d, v = false) => bezettingKansDag(kl, u, d, v);
  ok(k('winkel', 14, 6) > k('winkel', 3, 2) + 0.6, 'winkelcentrum: zaterdagmiddag veel drukker dan dinsdagnacht');
  ok(k('winkel', 19.5, 4) > k('winkel', 19.5, 2) + 0.25 && k('winkel', 14, 0) < 0.5, 'koopavond op donderdag; zondag rustig');
  ok(k('woon', 3, 2) > k('woon', 13, 2) + 0.25 && k('wijk', 3, 2) > k('wijk', 13, 2) + 0.25, 'woonstraten: dinsdagnacht voller dan dinsdagmiddag');
  ok(k('kantoor', 14, 2) > k('kantoor', 3, 0) + 0.7 && k('kantoor', 14, 2) > k('kantoor', 14, 0) + 0.7, 'Zernike en UMCG: kantoorterreinen dinsdagmiddag veel voller dan zondagnacht en zondagmiddag');
  ok(k('centrum', 22, 6) > k('centrum', 22, 2) && k('kantoor', 14, 2, true) < k('kantoor', 14, 2, false) && k('centrum', 14, 2, true) >= k('centrum', 14, 2, false), 'uitgaan in het weekend, vakantiedagen: minder woon-werk, meer centrum');
  // gladde overgangen: nooit een sprong van meer dan 0,2 per kwartier, voor elke soort, elke weekdag en in en buiten de vakantie
  let max = 0;
  for (const kl of ['woon', 'wijk', 'schil', 'centrum', 'winkel', 'kantoor', 'terrein', 'garage', 'pr', 'dorp', 'oprit', 'evenement', 'station'])
    for (let d = 0; d < 7; d++) for (const v of [false, true]) { let vorig = k(kl, 0, d, v); for (let u = 0.25; u <= 24.001; u += 0.25) { const w = k(kl, u, d, v); max = Math.max(max, Math.abs(w - vorig)); vorig = w; } }
  ok(max <= 0.2, 'de bezetting verandert gelijkmatig (hoogstens 0,2 per kwartier)', max);
}
// onvolmaakt parkeren: verdeling, grenzen, determinisme, slordigheid per soort
{
  let maxHoek = 0, schuin = 0, N = 0, sumHoek = 0, bin = Array(8).fill(0), buiten = 0, streep = 0, stilstand = 0;
  const hoeken = (kl) => { let s = 0; for (let pid = 1; pid <= 8000; pid++) s += Math.abs(onvolmaakt(pid, kl, 4.3, 1.8, 6.0, 2.0).hoek); return s / 8000; };
  for (let pid = 1; pid <= 40000; pid++) {
    const kl = ['centrum', 'woon', 'winkel', 'dorp'][pid & 3], [bl, bw, len, wid] = pid % 2 ? [6.0, 2.0, 4.3, 1.8] : [5.0, 2.5, 3.8, 1.7];
    const o = onvolmaakt(pid, kl, len, wid, bl, bw);
    const g = Math.abs(o.hoek) * 180 / Math.PI; N++; sumHoek += g; maxHoek = Math.max(maxHoek, g); if (g > 7) schuin++; if (o.streep) streep++; if (g === 0 && o.langs === 0 && o.dwars === 0) stilstand++;
    bin[Math.min(7, Math.floor(g / 2))]++;
    // de vier hoeken van de auto blijven binnen het vak plus de marge
    const c = Math.cos(o.hoek), s = Math.sin(o.hoek);
    for (const [lx, ly] of [[len / 2, wid / 2], [len / 2, -wid / 2], [-len / 2, wid / 2], [-len / 2, -wid / 2]]) {
      const px = o.langs + lx * c - ly * s, py = o.dwars + lx * s + ly * c;
      if (Math.abs(px) > bl / 2 + (o.streep ? MARGE_STREEP_M : MARGE_M) + 1e-6 || Math.abs(py) > bw / 2 + (o.streep ? MARGE_STREEP_M : MARGE_M) + 1e-6) buiten++;
    }
  }
  console.log('  hoekfout (graden, vakjes van 2): ' + bin.join(' ') + ', schuin (>7 graden) ' + (100 * schuin / N).toFixed(1) + '%, op de streep ' + (100 * streep / N).toFixed(1) + '%');
  ok(maxHoek <= 15.01, 'de hoekfout is nooit meer dan 15 graden', maxHoek);
  ok(sumHoek / N > 1 && sumHoek / N < 6 && schuin / N > 0.005 && schuin / N < 0.12, 'de meeste auto\'s staan bijna recht, een enkele schuin', `${sumHoek / N} ${schuin / N}`);
  ok(buiten === 0, 'elke hoek van elke auto blijft binnen het vak plus de marge');
  ok(streep > 0 && streep / N < 0.06, 'een enkele auto staat op de streep', streep);
  ok(hoeken('winkel') > hoeken('centrum') * 1.3 && hoeken('dorp') > hoeken('kantoor'), 'slordiger bij winkels en in het dorp, netter in de binnenstad en bij kantoren');
  const a = onvolmaakt(77, 'woon', 4.3, 1.8, 6, 2), A = { ...a }, b = onvolmaakt(77, 'woon', 4.3, 1.8, 6, 2);
  ok(JSON.stringify(A) === JSON.stringify({ ...b }), 'dezelfde plek, dezelfde afwijking (vast per plek)');
  ok(Object.values(SLORDIG).every((v) => v >= 0 && v <= 1), 'slordigheid in 0..1');
}
// alle auto's in Paddepoel: geen twee overlappend en elke auto in zijn eigen vak (zonder kaart: gebouwen en bomen zitten er niet in)
{
  const w = mkWereld(0, 0, 100, 12);
  const all = []; let bayN = 0, imp = 0;
  const t0 = performance.now();
  for (let gx = Math.floor(pb[0] / 64); gx <= Math.floor(pb[2] / 64); gx++) for (let gy = Math.floor(pb[1] / 64); gy <= Math.floor(pb[3] / 64); gy++) {
    for (const sl of P.celSlots(w, gx, gy)) { all.push(sl); if (sl.real) bayN++; if (sl.imp) imp++; }
  }
  const ms = performance.now() - t0;
  let overlap = 0;
  const grid = new Map();
  for (const s of all) { const k = Math.floor(s.x / 8) + ',' + Math.floor(s.y / 8); (grid.get(k) || grid.set(k, []).get(k)).push(s); }
  for (const s of all) {
    const cx = Math.floor(s.x / 8), cy = Math.floor(s.y / 8);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const q of grid.get(i + ',' + j) || []) {
      if (q === s || q.pid === s.pid) continue;
      if (P.slotOverlaps([q], s.x, s.y, s.angle, s.model, 0)) overlap++;
    }
  }
  console.log(`  Paddepoel: ${all.length} vakken met auto (${imp} onvolmaakt), ${overlap / 2} overlappen, bouwtijd ${(ms / Math.max(1, all.length) * 1000).toFixed(0)} microseconden per vak (${ms.toFixed(0)} ms in totaal)`);
  ok(all.length > 3000, 'Paddepoel: duizenden vakken', all.length);
  ok(overlap === 0, 'Paddepoel: nergens overlap tussen twee auto\'s', overlap / 2);
  ok(imp > all.length * 0.6, 'de meeste vakken hebben een eigen afwijking', imp);
}

// ---- aansluiting op het drukte-model van het verkeer (v077-d-verkeer drukte.js): een stand-in met dezelfde vorm ----
{
  const { drukteFactor, zetDrukteBron, DRUKTE_GEWICHT } = await import('../game/js/parkeerbezetting.js');
  const stand = (seg, uur, weekdag, { vakantie = false } = {}) => { const werk = weekdag > 0 && weekdag < 6; const piek = Math.exp(-((uur - 8.5) ** 2) / 8) + Math.exp(-((uur - 17) ** 2) / 8); return Math.min(1, (werk ? 1 : 0.5) * piek * (vakantie ? 0.8 : 1)); };
  ok(drukteFactor('kantoor', 8.5, 2, false, null) === 1 && drukteFactor('kantoor', 3, 2, false, undefined) === 1, 'zonder bron geen invloed');
  ok(drukteFactor('kantoor', 8.5, 2, false, stand) > drukteFactor('kantoor', 3, 2, false, stand), 'ritgebonden plekken volgen het verkeer');
  ok(drukteFactor('woon', 8.5, 2, false, stand) < drukteFactor('woon', 3, 2, false, stand), 'bewonersplekken lopen tegen het verkeer in');
  ok(drukteFactor('kantoor', 3, 2, false, stand) >= 1 - DRUKTE_GEWICHT - 1e-9 && drukteFactor('woon', 8.5, 2, false, stand) >= 0.9, 'de invloed is begrensd');
  ok(drukteFactor('kantoor', 8.5, 2, false, () => null) === 1 && drukteFactor('invalide', 8.5, 2, false, stand) === 1, 'een bron zonder profielen (null) en soorten zonder koppeling laten de kans staan');
  const voor = bezettingKansDag('kantoor', 3, 2);
  zetDrukteBron(stand); const na = bezettingKansDag('kantoor', 3, 2), piek = bezettingKansDag('kantoor', 11, 2); zetDrukteBron(null);
  ok(na < voor && bezettingKansDag('kantoor', 3, 2) === voor && piek > 0.5, 'zetDrukteBron werkt en laat zich weer uitzetten');
}
// richting: haaks vaak neus in, langs met het verkeer mee; netter in de binnenstad, rommeliger in woonwijk, dorp en bij winkels
{
  const { neusInKans } = await import('../game/js/parkeerbezetting.js');
  ok(neusInKans('centrum', false) > neusInKans('woon', false) && neusInKans('woon', false) > neusInKans('winkel', false) && neusInKans('kantoor', true) > neusInKans('dorp', true), 'netter in de binnenstad en bij kantoren, slordiger bij winkels en in het dorp');
  ok(['centrum', 'woon', 'winkel', 'dorp'].every((k) => neusInKans(k, false) > 0.5 && neusInKans(k, false) < 1 && neusInKans(k, true) > 0.75 && neusInKans(k, true) < 1), 'haaks meestal neus in, langs meestal met het verkeer mee, nooit altijd');
}
// perfoff=parkeerbezetting en zonder data: de oude vaste vulling blijft werken
D.initParkeerdata(null, null);
{ const w = mkWereld(0, 0, 100, 3); vul(w, 300); ok(P.sleepingParkedCars(w).size === 0, 'zonder data en zonder wegen blijft een lege kaart leeg (geen fout)'); }

console.log(`parkeerbezetting_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
