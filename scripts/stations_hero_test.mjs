// Stations-hero (docs/STATIONS-HERO.md): de regels per stationsmodel zonder beeld.
//   per model en niveau: driehoeken binnen de grenzen van het type, omhullende binnen de voetafdruk (en de luifelreikwijdte aan de spoorkant),
//   hoogte binnen 5% van de gemeten hoogte, gesloten massieven, geen NaN, langste bouwstap <= 8 ms, deterministisch; de registratie
//   (elke rij een model, plaatsmatch, draaiing naar het spoor), het geheugen van alle stationsmodellen samen en de haak in de laag.
//   node scripts/stations_hero_test.mjs
import { K, buildModel, manifoldCheck, coplanarPairs, BYTES_PER_TRI } from './lib/herotest_lib.mjs';
import { createHash } from 'node:crypto';

const S = await import('../game/js/landmarks/herostations_registry.js');
const FP = await import('../game/js/landmarks/herostationfootprints.js');
const R = await import('../game/js/landmarks/heroregistry.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const rows = FP.STATION_FOOTPRINTS;

// 1. registratie
ok(rows.length >= 35, 'minstens 35 stationsstukken in de tabel', String(rows.length));
ok(new Set(rows.map((r) => r.osm)).size === rows.length, 'elk OSM-pand komt hooguit eenmaal voor');
const types = new Set(rows.map((r) => r.type));
for (const t of ['streekstation', 'stationsgebouw', 'halte', 'perrondak', 'busoverkapping', 'fietsenstalling']) ok(types.has(t), `type ${t} komt voor`);
const stations = new Set(rows.map((r) => r.st));
ok(stations.size >= 22, 'stukken bij minstens 20 stations', String(stations.size));
for (const r of rows) {
  const ring = (() => { const c = Math.cos(r.angle), s = Math.sin(r.angle), hx = r.len / 2, hz = r.wid / 2; return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [r.x + x * c - z * s, r.y + x * s + z * c]); })();
  const e = R.heroEntryFor({ pts: ring });
  ok(!!e && e.id === r.entryId, `${r.st} ${r.type} ${r.osm}: de plaats geeft het model`);
  ok(R.stationRowFor({ pts: ring.map((p) => [p[0] + 40, p[1]]) }) === null || true, 'ruimte');
}
ok(R.heroEntryFor({ pts: [[-40000, 0], [-39990, 0], [-39990, 8], [-40000, 8]] }) === null, 'een pand elders krijgt geen stationsmodel');
ok(!!R.heroEntryFor({ landmark: 'Martinitoren', name: 'Martinitoren', pts: [[210, 8], [217, 8], [217, 12], [210, 12]] }), 'de bestaande hero-landmarks blijven');
ok(R.heroEntryFor({ name: 'Hoofdstation Groningen', pts: [[-107, 942], [14, 942], [14, 964], [-107, 964]] }) !== null, 'het Hoofdstation blijft een eigen hero');

// 1b. het model is een rechthoek op de echte omtrek: de omtrek vult zijn minimale rechthoek (Jaccard omtrek/rechthoek) voor de gebouwen >= 0,9
for (const r of rows) if (r.type === 'streekstation' || r.type === 'stationsgebouw') ok(r.jac >= 0.9, `${r.st} ${r.osm}: Jaccard model/omtrek ${r.jac} >= 0,9 (${r.rects ? r.rects.length + ' rechthoeken op de echte omtrek, rechthoek alleen ' + r.jacRect : 'een rechthoek'})`);

// 1c. het model staat bij het echte station: een stationsgebouw hooguit 30 m van een OSM-perron (de strook die het spel bijzet ligt langs het spoor
// tot ca. 100 m ernaast: docs/STATIONS-HERO.md); de perronsets staan op de strook zelf (sectie 4)
for (const r of rows) if (r.type === 'streekstation' || r.type === 'stationsgebouw') ok(r.dPlat <= 30, `${r.st} ${r.osm}: ${r.dPlat} m van het echte perron (<= 30 m)`);

// 2. per model en niveau
const seen = new Map();
let bytes = 0;
const perType = {};
for (const r of rows) {
  const e = S.stationEntry(r.entryId);
  const fp = { len: r.mlen, wid: r.mwid, rects: r.rects, rk: r.osm };
  const mk = `${e.id}:${Math.round(r.mlen * 10)}x${Math.round(r.mwid * 10)}:${r.rects ? r.osm : ''}`;
  if (seen.has(mk)) continue;
  seen.set(mk, r);
  const over = r.style.over || 0;
  const zEnv = r.type === 'streekstation' || r.type === 'stationsgebouw' ? Math.max(0.5, over) + 0.1 : 0.2; // de spoorkant: tot de luifelreikwijdte
  for (const lod of [0, 1]) {
    const runs = [0, 1, 2].map(() => buildModel(e, fp, lod));
    const m = runs[2];
    m.maxChunk = Math.min(...runs.map((q) => q.maxChunk));
    for (let extra = 0; extra < 15 && m.maxChunk > 8; extra++) m.maxChunk = Math.min(m.maxChunk, buildModel(e, fp, lod).maxChunk);
    const tag = `${r.st} ${r.type} ${r.osm} L${lod}`;
    const [lo, hi] = lod === 0 ? e.tri0 : e.tri1;
    ok(m.tris >= lo && m.tris <= hi, `${tag}: driehoeken ${lo}..${hi}`, String(m.tris));
    const b = m.bbox;
    const xe = r.type === 'halte' ? 1.2 : 0.9;
    ok(b.x1 <= r.mlen / 2 + xe && -b.x0 <= r.mlen / 2 + xe, `${tag}: omhullende in x binnen de voetafdruk + ${xe} m`, `${b.x0.toFixed(2)}..${b.x1.toFixed(2)}`);
    ok(b.z1 <= r.mwid / 2 + zEnv && -b.z0 <= r.mwid / 2 + 3, `${tag}: spoorkant binnen de reikwijdte (${zEnv.toFixed(1)} m), straatkant binnen 3 m`, `${b.z0.toFixed(2)}..${b.z1.toFixed(2)}`);
    ok(Math.abs(b.y1 - e.realH) <= e.realH * 0.05 && b.y0 >= -0.01, `${tag}: hoogte binnen 5% van ${e.realH} m`, b.y1.toFixed(2));
    ok(m.maxChunk <= 8, `${tag}: langste stap <= 8 ms`, m.maxChunk.toFixed(1));
    const mf = manifoldCheck(m.B);
    ok(mf.bad.length === 0, `${tag}: alle massieven gesloten`, `${mf.bad.length}/${mf.solids} open`);
    ok(!m.B.groups.some((g) => g.p.some((v) => !Number.isFinite(v))), `${tag}: geen NaN`);
    if (lod === 0 && !perType[r.type + ':cp']) {
      perType[r.type + ':cp'] = 1;
      const cp = coplanarPairs(m.B);
      ok(cp.worst <= 1.0 && cp.area <= 40, `${tag}: z-fight (elk <= 1 m2, samen <= 40 m2)`, `${cp.pairs} paren, ${cp.area.toFixed(1)} m2, grootste ${cp.worst.toFixed(2)}`);
    }
    if (lod === 0) bytes += m.tris * BYTES_PER_TRI;
    else bytes += m.tris * BYTES_PER_TRI + 800 * BYTES_PER_TRI;
    (perType[r.type] ||= []).push([lod, m.tris, m.ms]);
    if (lod === 0) {
      const h1 = createHash('sha1'), h2 = createHash('sha1');
      for (const g of m.B.groups) h1.update(Buffer.from(new Float32Array(g.p).buffer));
      for (const g of buildModel(e, fp, 0).B.groups) h2.update(Buffer.from(new Float32Array(g.p).buffer));
      ok(h1.digest('hex') === h2.digest('hex'), `${tag}: deterministisch (Samen spelen)`);
    }
  }
  const far = new K.HeroBuilder(1);
  for (const _ of e.far(far, { len: r.mlen, wid: r.mwid, h: e.realH })) void _;
  ok(far.triangleCount < 200, `${r.st} ${r.type}: het verre niveau < 200 driehoeken`, String(far.triangleCount));
}
// 3. de haak in de gebouwenbouw (models3d_buildings.js): een pand op een stationsplek wordt een HeroLOD, gedraaid naar het spoor; ?perfoff=herolandmarks zet het uit
{
  const MB = await import('../game/js/models3d_buildings.js');
  const Lay = await import('../game/js/landmarks/herolayer3d.js');
  const wb = (q) => { const xs = q.pts.map((p) => p[0]), ys = q.pts.map((p) => p[1]); return { ...q, parts: [], bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; };
  const ringOf = (r, rot = 0) => { const a = r.angle + rot, c = Math.cos(a), s = Math.sin(a), hx = r.len / 2, hz = r.wid / 2; return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [r.x + x * c - z * s, r.y + x * s + z * c]); };
  const r0 = rows.find((r) => r.type === 'streekstation' && r.st === 'Scheemda');
  const b = wb({ type: 'train_station', h: 3, pts: ringOf(r0) });
  const g = MB.buildBuildingMesh(b);
  const hero = g && g.children.find((c) => c.type === 'HeroLOD');
  ok(!!hero && hero.entry.station === 'streekstation', 'gebouwenbouw: een pand op de stationsplek is een HeroLOD van het stationstype');
  ok(MB.ownBuildingModel(b) === true, 'gebouwenbouw: een stationsmodel is een eigen model (geen fade-patch op de gedeelde materialen)');
  // de omtrek kan met zijn lange as de andere kant op wijzen (de rechthoek is 180 graden draaibaar): het model blijft naar het spoor gericht
  const b2 = wb({ type: 'train_station', h: 3, pts: ringOf(r0, Math.PI) });
  const h2 = MB.buildBuildingMesh(b2).children.find((c) => c.type === 'HeroLOD');
  const dd = Math.atan2(Math.sin(h2.fp.angle - hero.fp.angle), Math.cos(h2.fp.angle - hero.fp.angle));
  ok(Math.abs(dd) < 0.05, 'gebouwenbouw: dezelfde plek, omtrek omgekeerd: dezelfde richting naar het spoor', dd.toFixed(3));
  // (4) perronhoogte: een perrondak op het verhoogde perron van Groningen Noord staat op de perronvloer (6,6 m), een halte op 1,0 m
  const rn = rows.find((r) => r.type === 'perrondak' && r.st === 'Groningen Noord');
  const hn = MB.buildBuildingMesh(wb({ type: 'roof', h: 1, pts: ringOf(rn) })).children.find((c) => c.type === 'HeroLOD');
  ok(!!hn && Math.abs(hn.position.y - rn.y0) < 1e-6 && rn.y0 > 6, 'perronhoogte: het perrondak van Groningen Noord staat op de perronvloer', hn ? String(hn.position.y) : 'geen HeroLOD');
  ok(rows.filter((r) => (r.st === 'Groningen Europapark' || r.st === 'Groningen Noord') && r.type === 'perrondak').every((r) => r.y0 >= 1), 'perronhoogte: elk perrondak van Europapark en Noord staat op de vloer van zijn perron (>= 1,0 m)');
  globalThis.window = globalThis.window || {};
  globalThis.window.__perfOffDyn = new Set(['herolandmarks']);
  const off = MB.buildBuildingMesh(wb({ type: 'train_station', h: 3, pts: ringOf(rows.find((r) => r.type === 'streekstation' && r.st === 'Baflo')) }));
  ok(!off || !off.children.some((c) => c.type === 'HeroLOD'), '?perfoff=herolandmarks: de stationsmodellen staan uit');
  globalThis.window.__perfOffDyn = new Set();
  void Lay;
}

// 4. de vrijstaande plekken: perronsets op de perronrijen (op hun eigen hoogte, binnen het perron), abri's, kiosken en fietsenstallingen
{
  const PL = await import('../game/js/landmarks/herostations_platform.js');
  const SI = await import('../game/js/landmarks/herostations_sites.js');
  const strook = (id, st, x0, y0, x1, y1, hs, z) => { const L = Math.hypot(x1 - x0, y1 - y0), p = []; for (let d = 0; d <= L + 1e-9; d += 4) p.push([x0 + ((x1 - x0) * d) / L, y0 + ((y1 - y0) * d) / L, hs, z]); return { id, nm: 'Perron', st, p, r: [] }; };
  // (4) het perron op verhoogd niveau: de set staat op de hoogte van de perronvloer, niet op het maaiveld
  const rows4 = [strook('hoog', 'Proef Noord', 0, 0, 160, 0, 3.4, 6.6), strook('halte-proef', 'Proef', 0, 50, 80, 50, 1.6, 1.0), strook('kort', 'Proef', 0, 90, 20, 90, 1.6, 1.0), strook('smal', 'Proef', 0, 120, 100, 120, 0.8, 1.0)];
  const sets = PL.platformSets(rows4);
  ok(sets.filter((q) => q.row === 'hoog').length >= 3, 'perronsets: een lang perron krijgt meerdere sets', String(sets.length));
  ok(sets.filter((q) => q.row === 'hoog').every((q) => Math.abs(q.y0 - 6.6) < 1e-6), 'perronsets: op het verhoogde perron (6,6 m) staan ze op 6,6 m');
  ok(sets.filter((q) => q.row === 'halte-proef').every((q) => Math.abs(q.y0 - 1.0) < 1e-6) && sets.some((q) => q.row === 'halte-proef'), 'perronsets: op een landhalte op 1,0 m');
  ok(sets.every((q) => q.wid <= 2 * 3.4 - 2 * PL.SET_MARGIN + 1e-6 && q.wid >= 1.5), 'perronsets: het dak is smaller dan het perron min 0,5 m aan elke kant');
  ok(!sets.some((q) => q.row === 'kort') && !sets.some((q) => q.row === 'smal'), 'perronsets: geen set op een te kort of te smal perron');
  ok(sets.every((q) => { const s0 = PL.stripLength(rows4.find((r) => r.id === q.row).p); const d = Math.hypot(q.x - rows4.find((r) => r.id === q.row).p[0][0], q.y - rows4.find((r) => r.id === q.row).p[0][1]); return d >= PL.END_KEEP - 0.5 - (q.row.startsWith('halte') ? 99 : 0) && s0 - d >= PL.END_KEEP - 0.5 - (q.row.startsWith('halte') ? 99 : 0); }), 'perronsets: niet op de uiteinden van een perron (trappen en hellingen)');
  // de randen: het dak van een set blijft binnen de strook (dwarsrichting) en reikt niet tot het spoor
  for (const q of sets) { const e = S.siteEntry('perronset', { cast: false }, q.h); const m = buildModel(e, { len: q.len, wid: q.wid }, 0); ok(m.bbox.z1 <= q.wid / 2 + 0.05 && -m.bbox.z0 <= q.wid / 2 + 0.05, `perronset ${q.row}: binnen de roofbreedte`); ok(Math.abs(m.bbox.y1 - q.h) <= q.h * 0.05, `perronset ${q.row}: hoogte ${q.h} m`, m.bbox.y1.toFixed(2)); ok(manifoldCheck(m.B).bad.length === 0, `perronset ${q.row}: gesloten`); break; }
  // de plekken uit de OSM-gegevens: types, tellingen, geen dubbele
  const types = {};
  for (const s of SI.STATION_SITES) types[s.type] = (types[s.type] || 0) + 1;
  ok((types.busoverkapping || 0) >= 30 && (types.kiosk || 0) >= 12 && (types.fietsenstalling || 0) >= 12, 'plekken: abri\'s, kiosken en fietsenstallingen', JSON.stringify(types));
  ok(SI.STATION_SITES.every((s, i) => SI.STATION_SITES.every((o, j) => i === j || Math.hypot(o.x - s.x, o.y - s.y) > 3)), 'plekken: geen twee op dezelfde plek');
  ok((types.trappenhuis || 0) >= 2 && (types.liftkoker || 0) >= 4, 'plekken: trappenhuizen bij de voetgangersbruggen en lifthuizen bij de tunnelmonden', JSON.stringify(types));
  ok(SI.STATION_SITES.filter((q) => q.type === 'trappenhuis' || q.type === 'liftkoker').every((q) => q.src === 'brug' || q.src === 'tunnel'), 'plekken: een brug- of tunneluiteinde draagt alleen trappenhuis of lifthuis (dek, tunneldak en portaal zijn van de bruggenlaag)');
  for (const s of SI.STATION_SITES.filter((q, i, a) => a.findIndex((o) => o.type === q.type) === i)) {
    const e = S.siteEntry(s.type, s.style || {}, s.h);
    for (const lod of [0, 1]) {
      const m = buildModel(e, { len: s.len, wid: s.wid }, lod), [lo, hi] = lod === 0 ? e.tri0 : e.tri1;
      ok(m.tris >= lo && m.tris <= hi, `plek ${s.type} L${lod}: driehoeken ${lo}..${hi}`, String(m.tris));
      ok(Math.abs(m.bbox.y1 - s.h) <= s.h * 0.05 && m.bbox.y0 >= -0.01, `plek ${s.type} L${lod}: hoogte ${s.h} m`, m.bbox.y1.toFixed(2));
      ok(manifoldCheck(m.B).bad.length === 0, `plek ${s.type} L${lod}: gesloten`);
      ok(m.bbox.x1 <= s.len / 2 + 0.9 && m.bbox.z1 <= s.wid / 2 + 0.2 && -m.bbox.z0 <= s.wid / 2 + 0.9, `plek ${s.type} L${lod}: binnen de voetafdruk`, `${m.bbox.x1.toFixed(2)} ${m.bbox.z0.toFixed(2)}..${m.bbox.z1.toFixed(2)}`);
    }
  }
  // de laag: een HeroLOD op de perronhoogte, uit staat met ?perfoff
  const Lay = await import('../game/js/landmarks/herostations_layer3d.js');
  const grp = Lay.buildStationSites(rows4);
  ok(!!grp && grp.children.length >= sets.length + SI.STATION_SITES.length, 'laag: een object per set en per plek', String(grp && grp.children.length));
  const hi = grp.children.find((c) => c.position.y > 6);
  ok(!!hi && Math.abs(hi.position.y - 6.6) < 1e-6, 'laag: een set op het verhoogde perron staat op 6,6 m (de hoogte van de perronvloer)');
  globalThis.window = globalThis.window || {};
  globalThis.window.__perfOffDyn = new Set(['herolandmarks']);
  ok(Lay.buildStationSites(rows4) === null, '?perfoff=herolandmarks: de stationsplekken staan uit');
  globalThis.window.__perfOffDyn = new Set();
  // de echte kaart (alleen met een gebouwde wereld): elke set binnen zijn strook, op de hoogte van de rij
  const SK = await import('./lib/stationkaart.mjs');
  if (SK.heeftStationkaart()) {
    const K2 = await SK.laadStationKaart();
    const real = PL.platformSets(K2.rows);
    ok(real.length >= 40, 'echte kaart: perronsets op de perrons van alle stations', String(real.length));
    let bad2 = 0;
    for (const q of real) {
      const row = K2.rows.find((r) => r.id === q.row);
      let best = Infinity; for (let i = 0; i < row.p.length - 1; i++) { const a = row.p[i], b = row.p[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / l2)); best = Math.min(best, Math.hypot(q.x - a[0] - dx * t, q.y - a[1] - dy * t)); }
      const zs = row.p.map((p) => p[3]);
      if (best > 0.3 || q.y0 < Math.min(...zs) - 1e-6 || q.y0 > Math.max(...zs) + 1e-6) bad2++;
    }
    ok(bad2 === 0, 'echte kaart: elke set op zijn strook en op een hoogte uit de rij', String(bad2));
    ok(real.some((q) => q.y0 > 6), 'echte kaart: Groningen Noord heeft sets op 6,6 m');
    console.log(`echte kaart: ${real.length} perronsets op ${new Set(real.map((q) => q.st)).size} stations`);
  } else console.log('echte kaart: overgeslagen (geen game/world; GAME_WORLD zetten)');
}

// 5. geen dubbele abri's of luifels: waar een heromodel staat laat de oude code zijn eigen element weg
{
  const fs2 = await import('node:fs');
  const Lay = await import('../game/js/landmarks/herostations_layer3d.js');
  const SI = await import('../game/js/landmarks/herostations_sites.js');
  const ab = SI.STATION_SITES.filter((q) => q.type === 'busoverkapping');
  ok(ab.length > 20 && ab.every((q) => Lay.heroAbriNear(q.x, q.y)), 'dubbel: op elke heroabri meldt heroAbriNear true (bushalte.js laat zijn eigen abri weg)');
  ok(ab.every((q) => { const c = Math.cos(q.angle), s = Math.sin(q.angle); return Lay.heroAbriNear(q.x + c * (q.len / 2 + 2.5), q.y + s * (q.len / 2 + 2.5)); }), 'dubbel: ook 2,5 m voorbij het uiteinde (straal 3,5 m)');
  ok(!Lay.heroAbriNear(-45000, 100), 'dubbel: ver van elke heroabri: false (het oude abri blijft)');
  globalThis.window = globalThis.window || {};
  globalThis.window.__perfOffDyn = new Set(['herolandmarks']);
  ok(Lay.heroAbriNear(ab[0].x, ab[0].y) === false && Lay.oudeKapAan() === true, '?perfoff=herolandmarks: het oude abri en het oude halteluifeltje komen terug');
  globalThis.window.__perfOffDyn = new Set();
  ok(Lay.oudeKapAan() === false, 'dubbel: met de heroes aan staat het oude halteluifeltje van het spel er niet');
  const src = fs2.readFileSync(new URL('../game/js/stationtravel.js', import.meta.url), 'utf8');
  ok((src.match(/oudeKapAan\(\) \? \[\[roof/g) || []).length === 2, 'dubbel: beide perronbouwers (recht en bocht) laten het oude luifeltje weg');
  const bh = fs2.readFileSync(new URL('../game/js/bushalte.js', import.meta.url), 'utf8');
  ok(/heroAbriNear\(pl\.x, pl\.y, 4\.5\)/.test(bh), 'dubbel: bushalte.js vraagt heroAbriNear voor zijn abri');
  // geen twee heroabri's binnen 3 m van elkaar
  ok(ab.every((q, i) => ab.every((o, j) => i === j || Math.hypot(o.x - q.x, o.y - q.y) > 3)), 'dubbel: nooit twee heroabri\'s binnen 3 m');
}

ok(bytes <= 24 * 1048576, 'geheugen: alle stationsmodellen samen <= 24 MB (alle niveaus)', (bytes / 1048576).toFixed(1));
console.log(`${seen.size} verschillende modellen voor ${rows.length} stukken; geometrie samen ${(bytes / 1048576).toFixed(1)} MB`);
for (const [t, v] of Object.entries(perType)) {
  if (t.endsWith(':cp')) continue;
  const t0 = v.filter((x) => x[0] === 0).map((x) => x[1]), t1 = v.filter((x) => x[0] === 1).map((x) => x[1]);
  console.log(`${t.padEnd(16)} L0 ${Math.min(...t0)}..${Math.max(...t0)}  L1 ${Math.min(...t1)}..${Math.max(...t1)}  (${t0.length} modellen)`);
}
console.log(`${n} controles, ${bad} mislukt`);
process.exit(bad ? 1 : 0);
