// Test: de verharding per weg uit de BGT (#1168): scripts/world/roadsurface_bgt.mjs (afleiding) en game/js/roadsurface.js
// (het spel volgt `srf`, zonder blijft de oude keuze). Geen netwerk: een kunstmatig BGT-uittreksel.
import './node3d.mjs';
import { pavingOf, surfaceFor, bgtLookup, roadSurfaceFromBgt } from './world/roadsurface_bgt.mjs';
import { compactFeature } from './world/bgt_fetch.mjs';
import { rdToWorld } from '../game/js/rdnew.js';

let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

ok(pavingOf('gesloten verharding') === 'closed' && pavingOf('open verharding') === 'open' && pavingOf('half verhard') === 'loose' && pavingOf('onverhard') === 'loose' && pavingOf(null) === null, 'pavingOf');
ok(surfaceFor('closed', 'normal') === 'asphalt' && surfaceFor('open', 'normal') === 'klinker' && surfaceFor('open', 'foot') === 'tiles', 'surfaceFor: rijbaan en voetpad');
ok(surfaceFor('closed', 'cycle') === null && surfaceFor('loose', 'minor') === 'gravel' && surfaceFor('closed', 'major') === null, 'surfaceFor: fietspad houdt rood asfalt, hoofdweg blijft van het spel');

// het uittreksel: RD naar het wereldframe, op 0,1 m
const c = compactFeature({ properties: { functie: 'rijbaan lokale weg', fysiek_voorkomen: 'open verharding' }, geometry: { type: 'Polygon', coordinates: [[[234010, 581990], [234020, 581990], [234020, 581980], [234010, 581990]]] } });
const [wx, wy] = rdToWorld(234010, 581990);
ok(c && c.f === 'rijbaan lokale weg' && c.v === 'open verharding' && c.p[0][0][0] === Math.round(wx * 10) / 10 && c.p[0][0][1] === Math.round(wy * 10) / 10, 'compactFeature: ' + JSON.stringify(c && c.p[0][0]));
ok(compactFeature({ properties: {}, geometry: { type: 'LineString', coordinates: [[0, 0], [1, 1]] } }) === null, 'een lijn is geen wegdeel');

// tegel 234_581 is x 330..1330, y 75..1075: een straat van klinkers (y 100..110) en een stuk asfalt (y 200..210)
const sq = (x0, y0, x1, y1, v) => ({ f: 'rijbaan lokale weg', v, p: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]] });
const fake = (col, key) => (key === '234_581' ? { features: [sq(330, 100, 1330, 110, 'open verharding'), sq(330, 200, 1330, 210, 'gesloten verharding'), sq(330, 300, 600, 310, 'open verharding'), sq(600, 300, 1330, 310, 'gesloten verharding')] } : null);
const at = bgtLookup('wegdeel', fake);
ok(roadSurfaceFromBgt({ cat: 'normal', pts: [[400, 105], [900, 105]] }, at) === 'klinker', 'klinkerstraat');
ok(roadSurfaceFromBgt({ cat: 'minor', pts: [[400, 205], [900, 205]] }, at) === 'asphalt', 'asfaltweg');
ok(roadSurfaceFromBgt({ cat: 'major', pts: [[400, 205], [900, 205]] }, at) === null, 'een hoofdweg krijgt niets');
ok(roadSurfaceFromBgt({ cat: 'normal', pts: [[400, 205], [900, 205]], bridge: true }, at) === null, 'een brug krijgt niets');
ok(roadSurfaceFromBgt({ cat: 'normal', pts: [[400, 500], [900, 500]] }, at) === null, 'buiten elk wegdeel: niets');
ok(roadSurfaceFromBgt({ cat: 'normal', pts: [[1200, 105], [1500, 105]] }, at) === null, 'een stuk zonder BGT-uittreksel: niets (geen half oordeel)');
ok(roadSurfaceFromBgt({ cat: 'normal', pts: [[500, 305], [700, 305]] }, at) === null, 'half klinkers, half asfalt (onder de 60%-grens): niets');
ok(roadSurfaceFromBgt({ cat: 'normal', pts: [[400, 105], [900, 105]] }, at) === roadSurfaceFromBgt({ cat: 'normal', pts: [[400, 105], [900, 105]] }, bgtLookup('wegdeel', fake)), 'deterministisch');

// het spel: `srf` wint van de hash, 'klinker' blijft rood of grijs, zonder `srf` de oude keuze
const { roadSurface } = await import('../game/js/roadsurface.js');
const base = { cat: 'normal', type: 'residential', pts: [[5000, 5000], [5050, 5000]] };
ok(roadSurface({ ...base, srf: 'asphalt' }) === 'asphalt', 'srf asfalt');
ok(['klinker_red', 'klinker_grey'].includes(roadSurface({ ...base, srf: 'klinker' })), 'srf klinker: rood of grijs');
ok(roadSurface({ ...base, srf: 'gravel' }) === 'gravel', 'srf grind');
ok(roadSurface({ ...base, srf: 'onzin' }) === roadSurface({ ...base }), 'een onbekende waarde: de oude keuze');

if (fails) { console.log(`roadsurface_bgt_test: ${fails} van ${n} fout`); process.exit(1); }
console.log(`roadsurface_bgt_test: ${n} ok`);
