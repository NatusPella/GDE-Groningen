// De stad verandert zichtbaar (G44, #1499): elke dressing van citystate.js heeft een plek en een prop. node scripts/citydressing_test.mjs
import fs from 'node:fs';
import { VERANDERINGEN, zichtbareDressing, checkStad } from '../game/js/citystate.js';
import { PLEKKEN, PROP_OF, DRESSING_BUILDS, dressingItem, plekCenter, tries, SHOW_M, DROP_M } from '../game/js/citydressing.js';
import { wgsToWorld } from '../game/js/rdnew.js';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };

const src = fs.readFileSync(new URL('../game/js/ommelandprops3d.js', import.meta.url), 'utf8');
for (const b of DRESSING_BUILDS) ok(new RegExp('\\n  ' + b + '\\(k').test(src), 'het prop bestaat in ommelandprops3d.js', b);
const plan = fs.readFileSync(new URL('../game/js/stadsplan.js', import.meta.url), 'utf8');
for (const p of Object.values(PROP_OF)) ok(new RegExp('\\b' + p.footprint + ': \\[').test(plan), 'de voetafdruk staat in stadsplan.js PROP_FOOTPRINT', p.footprint);

// elke dressing van het verhaal komt in de wereld: een plek en een prop
const zichtbaar = VERANDERINGEN.filter((v) => v.dressing && !v.dressing.thuis && !v.dressing.zin);
ok(zichtbaar.length >= 8, 'er is iets om te tonen', zichtbaar.length);
for (const v of zichtbaar) {
  const it = dressingItem({ id: v.id, soort: v.soort, ...v.dressing });
  ok(!!it, 'de dressing heeft een plek en een prop', v.id + ' ' + JSON.stringify(v.dressing));
  if (!it) continue;
  ok(it.def.name.length > 0 && it.def.name.length <= 40, 'een korte tekst op het bord', v.id);
}
// en via de echte keten: alles aangekondigd en doorgevoerd -> zichtbareDressing -> items
{
  let st = null;
  const ctx = { stapId: 'F6', niveaus: { taxi: 9, bus: 9, bezorg: 9, landbouw: 9 }, dag: 1 };
  for (let i = 0; i < 20; i++) st = checkStad(st, { ...ctx, dag: 1 + i, moment: 'dagwissel' }).state;
  const d = zichtbareDressing(st).filter((x) => !x.zin); // een zin is geen prop: die zeggen voorbijgangers (livingworld.js)
  ok(d.length === zichtbaar.length, 'na het hele verhaal staat alle dressing er', d.length + '/' + zichtbaar.length);
  ok(d.every((x) => dressingItem(x)), 'elke zichtbare dressing wordt een item');
}

// de plekken liggen waar ze horen: de stad rond de Grote Markt, Warffum op het Hogeland
const [gmx, gmy] = wgsToWorld(53.2194, 6.5665);
for (const [id, P] of Object.entries(PLEKKEN)) {
  const c = plekCenter(id, []);
  ok(c && Number.isFinite(c.x) && Number.isFinite(c.y), 'een plek heeft een middelpunt', id);
  const d = Math.hypot(c.x - gmx, c.y - gmy);
  if (id.startsWith('warffum')) ok(d > 15000 && d < 25000, 'Warffum ligt op het Hogeland', Math.round(d));
  else ok(d < 3500, 'een stadsplek ligt in de stad', id + ' ' + Math.round(d));
  ok(typeof P.naam === 'string' && P.naam.length > 3, 'een plek heeft een naam', id);
}
// een winkelplek pakt de dichtstbijzijnde winkel van die soort, binnen 1,5 km
{
  const c0 = plekCenter('fietsenwinkel', []);
  const shops = [{ type: 'fietsen', x: c0.x + 300, y: c0.y }, { type: 'fietsen', x: c0.x + 90, y: c0.y + 20 }, { type: 'bakker', x: c0.x + 5, y: c0.y }];
  const c = plekCenter('fietsenwinkel', shops);
  ok(Math.round(c.x - c0.x) === 90, 'de dichtstbijzijnde fietsenwinkel', JSON.stringify(c));
  ok(plekCenter('fietsenwinkel', [{ type: 'fietsen', x: c0.x + 5000, y: c0.y }]).x === c0.x, 'te ver: het vaste punt');
}
// zoeken in ringen; twee items op één plek beginnen op een andere hoek
{
  const t0 = tries({ x: 0, y: 0 }, 0), t1 = tries({ x: 0, y: 0 }, 1);
  ok(t0.length === 25 && t0[0][0] === 0, 'midden plus drie ringen van acht', t0.length);
  ok(Math.abs(t0[1][0] - t1[1][0]) > 1, 'een tweede item op dezelfde plek zoekt elders');
}
ok(DROP_M > SHOW_M, 'weghalen verder weg dan bouwen (geen knipperen)');
ok(dressingItem({ id: 'x', plek: 'nergens', prop: 'poster' }) === null && dressingItem({ id: 'x', plek: 'vismarkt', prop: 'raket' }) === null, 'onbekend: niets');

// elk prop bouwt echt (zoals stadsplan_test: three in node, een canvas-stub voor de borden)
{
  await import('./node3d.mjs');
  const P = await import('../game/js/ommelandprops3d.js');
  globalThis.document = globalThis.document || { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (o, k) => (k === 'measureText' ? () => ({ width: 1 }) : () => {}), set: () => true }) }) };
  for (const b of DRESSING_BUILDS) {
    try { const pr = P.buildProp(b, {}, { name: 'Test', sub: 'plek' }); ok(pr.group.children.length > 0 && pr.solids.length > 0, b + ' bouwt en is botsbaar'); P.disposeProp(pr); } catch (e) { ok(false, b + ' bouwt: ' + e.message); }
  }
  ok(P.DRESSING_PROP_KINDS.every((k) => DRESSING_BUILDS.includes(k)), 'geen dressingprop zonder gebruik');
}

// op een plein zonder straatrand met plek (de Grote Markt, in beeld gezien: de poster van het ontzet kreeg geen plek) staat het vrij op het plein
{
  const d3 = fs.readFileSync(new URL('../game/js/citydressing3d.js', import.meta.url), 'utf8');
  ok(d3.includes('if (!openGround(w.map, x, y, { r: 1.6, road: 2 })) continue;'), 'terugval: vrij op het plein, weg van gevels en de rijbaan');
  // G46 (in beeld gezien): de poster keek naar een bezet midden, met zijn zijkant naar de mensen; nu de open kant op
  const D3 = await import('../game/js/citydressing3d.js');
  ok(D3.openFacing(null, 0, 0, 0, () => true) === 0, 'het midden is vrij: daarheen');
  const a = D3.openFacing(null, 0, 0, 0, (x) => x < -1);
  ok(Math.cos(a) < -0.5, 'het midden is bezet: de dichtstbijzijnde open richting');
  ok(D3.openFacing(null, 0, 0, 1.2, () => false) === 1.2, 'nergens vrij: zoals vroeger');
  ok(/a: plazaAngle\(s\.it\.build, openFacing\(w\.map, x, y, Math\.atan2\(c\.y - y, c\.x - x\) \|\| 0\)\)/.test(d3), 'de terugval op het plein gebruikt openFacing');
  // de beeldkant van een bord (sign met ry = 90 graden) is lokaal -z: na rotation.y = -a wijst die naar (sin a, -cos a)
  for (const face of [0, 1, 2.5, -2]) {
    const a = D3.plazaAngle('stad_poster', face);
    ok(Math.abs(Math.sin(a) - Math.cos(face)) < 1e-9 && Math.abs(-Math.cos(a) - Math.sin(face)) < 1e-9, 'de beeldkant van de poster wijst de open kant op', face);
  }
  ok(D3.plazaAngle('stad_kraam', 1) === 1, 'een rekwisiet zonder offset houdt zijn hoek');
  ok(/stad_poster\(k, o, def\) \{\s*k\.sign\(0, 0, [^\n]*ry: Math\.PI \/ 2/.test(fs.readFileSync(new URL('../game/js/ommelandprops3d.js', import.meta.url), 'utf8')), 'de poster is nog een bord met ry = 90 graden (anders klopt de offset niet)');
}
console.log(fails ? `citydressing_test: ${fails} van ${n} FOUT` : `citydressing_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
