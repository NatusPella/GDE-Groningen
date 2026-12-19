// Het echte gewas op de percelen (BRP Gewaspercelen, docs/ECHTE-WERELD-DEKKING.md): de afleiding van BRP-gewas naar spelgewas,
// de omtrek-codering van fetch_brp.mjs, de stemming per perceel, de kolom in bezit-percelen.json en het decor dat het gewas volgt.
// Geen netwerk en geen echte opslag.
const B = await import('./world/brp_gewas.mjs');
const F = await import('./world/fetch_brp.mjs');
const X = await import('./world/bezit_index.mjs');
const PI = await import('../game/js/parcelindex.js');
const A = await import('../game/js/parcelambience.js');
const { rdToWorld, worldToRd } = await import('../game/js/rdnew.js');

let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };

// ---- de gewasnamen van de BRP naar het spel
const cases = [
  ['Aardappelen, consumptie', 'Bouwland', 'aardappelen'], ['Aardappelen, zetmeel', 'Bouwland', 'aardappelen'], ['Bieten, suiker-', 'Bouwland', 'bieten'],
  ['Maïs, snij-', 'Bouwland', 'mais'], ['Mais, korrel-', 'Bouwland', 'mais'], ['Tarwe, winter-', 'Bouwland', 'graan'], ['Gerst, zomer-', 'Bouwland', 'graan'],
  ['Uien, zaai-', 'Bouwland', 'uien'], ['Koolzaad, winter (incl. boterzaad)', 'Bouwland', 'koolzaad'], ['Grasland, blijvend', 'Grasland', 'gras'],
  ['Grasland, natuurlijk. Hoofdfunctie landbouw.', 'Grasland', 'gras'], ['Appelen', 'Bouwland', 'fruit'], ['Bloembollen en -knollen', 'Bouwland', null],
  ['Peen, winter-', 'Bouwland', null], ['Luzerne', 'Bouwland', 'gras'], ['Natuurterreinen (incl. heide)', 'Natuurterrein', null], ['Onbekend gewas', 'Grasland', 'gras'],
];
for (const [naam, cat, want] of cases) ok(B.lookOfGewas(naam, cat) === want, `${naam} -> ${want} (kreeg ${B.lookOfGewas(naam, cat)})`);
for (const l of B.LOOKS) ok(!!A.LOOK[l], `het spel kan ${l} tekenen (parcelambience LOOK)`);

// ---- een feature van de API (RD-coördinaten) -> rij -> ring in wereldmeters
const sq = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const toRd = (P) => P.map(([x, y]) => worldToRd(x, y));
const feat = (P, gewas, category, code) => ({ type: 'Feature', properties: { gewas, category, gewascode: code, jaar: 2025 }, geometry: { type: 'Polygon', coordinates: [[...toRd(P), toRd(P)[0]]] } });
const gew = {};
const rA = F.rowOfFeature(feat(sq(1000, 2000, 200, 100), 'Aardappelen, consumptie', 'Bouwland', 2014), gew);
const rG = F.rowOfFeature(feat(sq(1200, 2000, 200, 100), 'Grasland, blijvend', 'Grasland', 265), gew);
ok(F.rowOfFeature(feat(sq(0, 0, 5, 100), 'Sloot', 'Landschapselement', 343), gew) === null, 'landschapselementen vallen af');
ok(rA && rA[0] === 2014 && Math.abs(rA[1] - 20000) < 50, 'oppervlak en code van een feature');
ok(gew[2014][0] === 'Aardappelen, consumptie' && gew[265][1] === 'Grasland', 'de gewastabel');
const list = B.decodeBrp({ gewassen: gew, rows: [rA, rG] });
ok(list.length === 2 && list[0].look === 'aardappelen' && list[1].look === 'gras', 'decodeBrp geeft het spelgewas');
ok(Math.abs(list[0].ring[0][0] - 1000) <= 1 && Math.abs(list[0].ring[0][1] - 2000) <= 1, 'de ring ligt in het wereldframe');
void rdToWorld;

// ---- het BRP-perceel onder een punt, en de stemming
const ix = B.brpIndex(list);
ok(ix.at(1100, 2050).look === 'aardappelen' && ix.at(1300, 2050).look === 'gras' && ix.at(500, 500) === null, 'brpIndex.at');
const ring1 = sq(1010, 2010, 260, 80);                  // grotendeels aardappelen (190 m) en een stuk gras (70 m)
const c1 = B.cropOfParcel(ix, ring1);
ok(c1 && c1.look === 'aardappelen' && c1.share > 0.6 && c1.share < 0.85, `de meeste punten winnen (${JSON.stringify(c1)})`);
ok(JSON.stringify(B.cropOfParcel(ix, ring1)) === JSON.stringify(c1), 'de stemming is deterministisch');
ok(B.cropOfParcel(ix, sq(5000, 5000, 100, 100)) === null, 'buiten de BRP geen gewas');
ok(B.cropOfParcel(ix, sq(1350, 2000, 200, 100)) === null, 'minder dan MIN_HIT op de BRP: geen gewas');

// ---- de kolom in bezit-percelen.json en het lezen ervan
const parcels = [
  { id: 'pa', pt: [1100, 2050], anchor: [1000, 2000], m2: 20000, use: 'akker', access: 'weg', pieces: [{ pts: sq(1005, 2005, 190, 90) }] },
  { id: 'pb', pt: [1300, 2050], anchor: [1200, 2000], m2: 20000, use: 'akker', access: 'weg', pieces: [{ pts: sq(1205, 2005, 190, 90) }] },
  { id: 'pc', pt: [9000, 9000], anchor: [9000, 9000], m2: 20000, use: 'weide', access: 'geen', pieces: [{ pts: sq(9000, 9000, 100, 100) }] },
];
const st = X.assignCrops(parcels, ix);
ok(parcels[0].crop === 'aardappelen' && parcels[1].crop === 'gras' && parcels[2].crop === undefined, 'assignCrops zet het gewas');
ok(st.matched === 2 && st.none === 1 && st.byCrop.gras === 1, 'assignCrops telt');
const rows = X.parcelRows(parcels);
ok(rows[0].length === 9 && X.CROPS[rows[0][8]] === 'aardappelen' && rows[2].length === 8, 'het negende veld alleen met een gewas');
const idx = PI.createParcelIndex({ v: 1, kinds: X.KINDS, access: X.ACCESS, crops: X.CROPS, rows });
ok(idx.byId('pa').crop === 'aardappelen' && idx.byId('pb').crop === 'gras' && idx.byId('pc').crop === null, 'parcelindex leest het gewas');
const old = PI.createParcelIndex({ v: 1, kinds: X.KINDS, access: X.ACCESS, rows: rows.map((r) => r.slice(0, 8)) });
ok(old.byId('pa').crop === null && old.size === 3, 'een oude index zonder gewassen blijft werken');

// ---- het decor volgt het echte gewas
const rect = (cx, cy, w, h, a) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
const poly = rect(1000, 2000, 400, 160, 0.3);
const P = { id: 'ptest00000001', kind: 'a', ha: 6.4, x: 1000, y: 2000 };
const base = A.designParcel(P, poly);
ok(JSON.stringify(A.designParcel({ ...P, crop: null }, poly)) === JSON.stringify(base), 'zonder gewas hetzelfde ontwerp als voorheen');
ok(JSON.stringify(A.designParcel({ ...P, crop: 'overig' }, poly)) === JSON.stringify(base), "'overig' houdt de rotatie van de streek");
const mais = A.designParcel({ ...P, crop: 'mais' }, poly);
const cropPlots = mais.plots.filter((q) => q.role === 'crop');
ok(mais.crop === 'mais' && cropPlots.length > 0, 'een maisperceel heeft gewaskavels');
let allMais = true;
for (const q of cropPlots) for (let h = 0; h < 24 * 40; h += 6) { const ph = A.cropPhase(q, h); if (ph && ph.crop !== 'mais') allMais = false; }
ok(allMais, 'op een maisperceel groeit elke cyclus mais');
const gras = A.designParcel({ ...P, crop: 'gras' }, poly);
ok(gras.plots.every((q) => q.role !== 'crop') && gras.plots.some((q) => q.role === 'graze'), 'een BRP-grasland op een OSM-akker wordt een weide');
const weideMetUien = A.designParcel({ ...P, id: 'pweide0000002', kind: 'w', crop: 'uien' }, poly);
ok(weideMetUien.plots.some((q) => q.role === 'crop') && weideMetUien.kind === 'w', 'de BRP wint van de OSM-soort voor het beeld, de soort van Bezit blijft');
ok(A.landKindOf({ kind: 'a', crop: 'fruit' }) === 'b' && A.landKindOf({ kind: 'w' }) === 'w' && A.realCropOf({ crop: 'onzin' }) === null, 'landKindOf en realCropOf');

// ---- een gemapt gazon dat de BRP als grasland kent wordt een weide (worldbuilder.js fromOsm ctx.grassland), los van Bezit
const WB = await import('../game/js/worldbuilder.js');
const { rdToWgs } = await import('../game/js/rdnew.js');
const wayOf = (P, tags) => ({ type: 'way', id: 7, tags, g: [...P, P[0]].map(([x, y]) => { const [rx, ry] = worldToRd(x, y); return rdToWgs(rx, ry); }) });
const big = sq(1000, 2000, 150, 100), small = sq(1000, 2000, 60, 60);
const parcelsOf = (el, ctx) => WB.fromOsm(el, ctx).filter((f) => f.kind === 'parcels');
const yes = { grassland: () => true }, no = { grassland: () => false };
ok(parcelsOf(wayOf(big, { landuse: 'grass' }), yes).map((f) => f.row.use).join() === 'grasland', 'gazon van 1,5 ha met BRP-gras: een grasland-perceel');
ok(parcelsOf(wayOf(big, { landuse: 'grass' }), no).length === 0 && parcelsOf(wayOf(big, { landuse: 'grass' }), {}).length === 0, 'zonder BRP-gras (of zonder BRP) geen perceel');
ok(parcelsOf(wayOf(small, { landuse: 'grass' }), yes).length === 0, `onder ${WB.GRASSLAND_MIN_M2} m2 geen grasland-perceel`);
ok(WB.fromOsm(wayOf(big, { landuse: 'grass' }), yes).some((f) => f.kind === 'green'), 'het groen blijft');
ok(parcelsOf(wayOf(big, { landuse: 'meadow' }), yes).map((f) => f.row.use).join() === 'weide', 'een OSM-weide blijft een weide');
ok(X.USE_TO_KIND.grasland === undefined, 'grasland hoort niet bij de koopbare percelen (de ids van Bezit blijven gelijk)');
await import('./node3d.mjs');
const CE = await import('../game/js/countryedge.js');
CE.setExtraUse(() => 'grasland');
ok(CE.landUseAt(0, 0) === 'weide', 'het platteland ziet een grasland als weide (vee)');
CE.setExtraUse(null);

// ---- de rotatie per streek uit de BRP (gewas_realisme_audit.mjs --sets -> ruralarea.js CROP_SETS)
const GA = await import('./world/gewas_realisme_audit.mjs');
const rot = GA.rotationFromShares({ graan: 50, aardappelen: 30, bieten: 15, koolzaad: 1 });
const cnt = (c) => rot.filter((q) => q === c).length;
ok(rot.length === 20 && cnt('graan') === 11 && cnt('aardappelen') === 6 && cnt('bieten') === 3 && cnt('koolzaad') === 0, `rotatie volgt de aandelen, grootste rest (${rot.join(',')})`);
ok(!rot.some((c, i) => i >= 2 && c === rot[i - 1] && c === rot[i - 2]), 'de rotatie is gespreid: nooit drie keer hetzelfde gewas achter elkaar');
ok(JSON.stringify(GA.rotationFromShares({ graan: 50, aardappelen: 30, bieten: 15, koolzaad: 1 })) === JSON.stringify(rot), 'de rotatie is deterministisch');
ok(GA.rotationFromShares({}).length === 0, 'zonder akkers geen rotatie');
const RA = await import('../game/js/ruralarea.js');
for (const [s, set] of Object.entries(RA.CROP_SETS)) ok(set.length > 0 && set.every((c) => A.LOOK[c] && A.LOOK[c].soort === 'akker'), `CROP_SETS.${s} bevat alleen akkergewassen die het spel kan tekenen`);

console.log(fail ? `brp_gewas_test: ${fail} van ${n} FOUT` : `brp_gewas_test: ${n}/${n} ok`);
process.exit(fail ? 1 : 0);
