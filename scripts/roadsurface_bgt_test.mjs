// Test: de verharding per weg uit de BGT (#1168): scripts/world/roadsurface_bgt.mjs (afleiding) en game/js/roadsurface.js
// (het spel volgt `srf`, zonder blijft de oude keuze). Geen netwerk: een kunstmatig BGT-uittreksel.
import './node3d.mjs';
import { pavingOf, surfaceFor, bgtLookup, roadSurfaceFromBgt, brickTone } from './world/roadsurface_bgt.mjs';
import { parseMember, blockOf, blockPolygon, splitBlock } from './world/bgt_bulk.mjs';
import { readBgt } from './world/bgt_fetch.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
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

// klinkerkleur uit de BGT-plus-velden (bulkdownload)
ok(brickTone('gebakken klinkers') === 'red' && brickTone('betonstraatstenen') === 'grey' && brickTone('asfalt') === null && brickTone(undefined) === null, 'brickTone');
ok(surfaceFor('open', 'normal', 'red') === 'klinker_red' && surfaceFor('open', 'normal', 'grey') === 'klinker_grey' && surfaceFor('open', 'foot', 'red') === 'tiles', 'surfaceFor met kleur');
const red = (col, key) => (key === '234_581' ? { features: [{ ...sq(330, 100, 1330, 110, 'open verharding'), pv: 'gebakken klinkers' }] } : null);
{ const v = roadSurfaceFromBgt({ cat: 'normal', pts: [[400, 105], [900, 105]] }, bgtLookup('wegdeel', red)); ok(v === 'klinker_red', 'gebakken klinkers: rood ' + v); }
ok(roadSurface({ ...base, srf: 'klinker_grey' }) === 'klinker_grey', 'srf grijze klinkers');

// bulk: blokken en het lezen van GML light
ok(blockOf('234_581') === 'b230_580' && blockOf('241_574') === 'b240_570', 'blockOf');
ok(blockPolygon('b230_580') === 'POLYGON((230000 580000,235000 580000,235000 585000,230000 585000,230000 580000))', 'blockPolygon');
const gml = (extra, geo) => `<gml:featureMember><imgeo-s:Wegdeel gml:id="x"><imgeo-s:bgt-status>bestaand</imgeo-s:bgt-status>${extra}<imgeo-s:bgt-functie>fietspad</imgeo-s:bgt-functie><imgeo-s:bgt-fysiekVoorkomen>open verharding</imgeo-s:bgt-fysiekVoorkomen><imgeo-s:plus-fysiekVoorkomen>gebakken klinkers</imgeo-s:plus-fysiekVoorkomen><imgeo-s:geometrie2d>${geo}</imgeo-s:geometrie2d></imgeo-s:Wegdeel>`;
const poly = '<gml:Polygon><gml:exterior><gml:Ring><gml:curveMember><gml:LineStringSegment><gml:posList>234010 581990 234020 581990 234020 581980</gml:posList></gml:LineStringSegment><gml:Arc><gml:posList>234020 581980 234015 581979 234010 581990</gml:posList></gml:Arc></gml:curveMember></gml:Ring></gml:exterior></gml:Polygon>';
const pm = parseMember(gml('', poly));
ok(pm && pm.f === 'fietspad' && pm.v === 'open verharding' && pm.pv === 'gebakken klinkers' && pm.p.length === 1 && pm.p[0].length === 5 && pm.p[0][0][0] === Math.round(wx * 10) / 10, 'parseMember: vlak met boog ' + JSON.stringify(pm));
ok(parseMember(gml('<imgeo-s:eindRegistratie>2025-01-01</imgeo-s:eindRegistratie>', poly)) === null, 'historie telt niet');
const pl = parseMember(gml('', '<gml:LineString><gml:posList>234010 581990 234020 581990</gml:posList></gml:LineString>'));
ok(pl && pl.g === 'l' && pl.p[0].length === 2, 'parseMember: lijn (hek)');
// een kleine zip met één laag: splitBlock schrijft de uittreksels per tegel, ook lege
{
  const body = Buffer.from('<?xml version="1.0"?><gml:FeatureCollection>' + gml('', poly) + '</gml:featureMember></gml:FeatureCollection>');
  const name = Buffer.from('bgt_wegdeel.gml'), comp = zlib.deflateRawSync(body);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(body.length, 22); lh.writeUInt16LE(name.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(body.length, 24); cd.writeUInt16LE(name.length, 28); cd.writeUInt32LE(0, 42);
  const cdOff = 30 + name.length + comp.length;
  const eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(1, 8); eo.writeUInt16LE(1, 10); eo.writeUInt32LE(46 + name.length, 12); eo.writeUInt32LE(cdOff, 16);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-bgtbulk-'));
  try {
    const zf = path.join(tmp, 'b.zip');
    fs.writeFileSync(zf, Buffer.concat([lh, name, comp, cd, name, eo]));
    const counts = await splitBlock(zf, ['234_581', '235_581'], tmp);
    const a = readBgt('wegdeel', '234_581', tmp), b = readBgt('wegdeel', '235_581', tmp);
    ok(counts.wegdeel === 1 && a && a.features.length === 1 && a.features[0].pv === 'gebakken klinkers' && b && b.features.length === 0, 'splitBlock: ' + JSON.stringify(counts));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (fails) { console.log(`roadsurface_bgt_test: ${fails} van ${n} fout`); process.exit(1); }
console.log(`roadsurface_bgt_test: ${n} ok`);
