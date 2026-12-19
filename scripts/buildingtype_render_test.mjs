// Stijl per bouwperiode en rijksmonumenten in de gevelgenerator (#1504): het jaar, de bouwvorm en het monument veranderen kleuren en
// ramen, zonder extra meshes of materialen per pand.
//   node scripts/buildingtype_render_test.mjs
import './node3d.mjs';

const { buildingLookKey, buildBuildingMesh } = await import('../game/js/models3d_buildings.js');
const { HISTORIC_FACADE } = await import('../game/js/heritagearea.js');
const { WALL_TONES } = await import('../game/js/buildingprofile.js');
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const mk = (x, y, extra = {}) => ({ pts: [[x, y], [x + 9, y], [x + 9, y + 12], [x, y + 12]], bounds: [x, y, x + 9, y + 12], h: 3, type: 'house', ...extra });
const wallOf = (b) => Number(buildingLookKey(b).split('|')[0]);

const keys = new Set();
for (const year of [0, 1850, 1925, 1960, 1980, 2005]) keys.add(buildingLookKey(mk(400, 400, { year })));
ok(keys.size >= 4, 'de bouwperioden geven verschillende uiterlijken', [...keys].join(' '));
// voor 1900: een gevel uit de historische stijl van het gebouwprofiel (buildingprofile.js, #1504): baksteen of pleister, niet meer
// alleen de vijf HISTORIC_FACADE-tinten (een oud pand in de binnenstad kan wit gepleisterd zijn)
const HIST = ['baksteen-rood', 'baksteen-bruin', 'pleister-wit', 'pleister-creme', 'baksteen-donker', 'baksteen-oranje'].flatMap((k) => WALL_TONES[k]);
ok(HIST.includes(wallOf(mk(400, 400, { year: 1850 }))), 'voor 1900: een historische gevel');
ok(HISTORIC_FACADE.walls.includes(wallOf(mk(400, 400, { mon: 4711 }))), 'een rijksmonument: een historische gevel');
ok(buildingLookKey(mk(400, 400, { year: 0 })) === buildingLookKey(mk(400, 400)), 'zonder jaar blijft het uiterlijk zoals het was');

// geen extra meshes of materialen: dezelfde bouw met en zonder jaar
const count = (g) => { let m = 0; g.traverse((o) => { if (o.isMesh) m++; }); return m; };
for (const [name, extra] of [['jaar', { year: 1965 }], ['flat', { type: 'apartments', h: 9, bk: 'tower', year: 1970 }], ['monument', { mon: 1 }], ['nok en dakkleur', { year: 1930, rk: 'gable', rd: 30, dk: 4 }], ['gevelkleur', { year: 2001, colour: '#e3ddd0', ug: 1, vo: 1 }]]) {
  const a = buildBuildingMesh(mk(800, 800, { type: extra.type || 'house', h: extra.h || 3 }));
  const b = buildBuildingMesh(mk(800, 800, extra));
  // 19-12 (derde merge-ronde): het gebouwdetail (buildingdetail.js, v077-x-landmarks2) is een eigen mesh voor een pand met een profiel: hooguit een mesh meer
ok(a && b && count(b) >= count(a) && count(b) <= count(a) + 1, `${name}: evenveel meshes als zonder (het gebouwdetail mag er een bij)`, `${a && count(a)} vs ${b && count(b)}`);
}
// een L-vormig huis (roofwings.js): een schuin dak in vleugels, in de dakgroep, met evenveel meshes als een plat L-huis
const L = (x, y, extra = {}) => ({ pts: [[x, y], [x + 12, y], [x + 12, y + 8], [x + 5, y + 8], [x + 5, y + 14], [x, y + 14]], bounds: [x, y, x + 12, y + 14], h: 2, type: 'house', ...extra });
const roofTris = (g) => { let t = 0; g.traverse((o) => { if (o.isMesh && o.userData !== undefined && o.geometry.groups) for (const gr of o.geometry.groups) if (gr.materialIndex === 3) t += gr.count / 3; }); return t; };
const lp = buildBuildingMesh(L(1200, 1200, { rk: 'gable', hm: 10.5, year: 1930 })), lf = buildBuildingMesh(L(1200, 1200, { rk: 'flat', year: 1930 }));
ok(lp && lf && Math.abs(count(lp) - count(lf)) <= 1, 'L-huis: evenveel meshes met een kap als plat (het gebouwdetail mag er een bij)', `${count(lp)} vs ${count(lf)}`);
ok(roofTris(lp) >= 8 && roofTris(lf) === 0, 'L-huis: dakvlakken in de dakgroep', `${roofTris(lp)} / ${roofTris(lf)}`);
console.log(bad ?`${bad} van ${n} mislukt` : `buildingtype_render: ${n} checks ok`);
process.exit(bad ? 1 : 0);
