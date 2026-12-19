// Gebouwsoort uit BAG (#1504): typeregels, bouwperiode, buren en de koppeling in de wereldbouw.
import { typeFromBag, classFromBag, classFromType, eraOf, refineByNeighbours, USE, USE_BITS, useMask } from '../game/js/buildingtype.js';
import { rowOf } from './world/fetch_bag_pand.mjs';
import * as WB from '../game/js/worldbuilder.js';

let fails = 0;
const fail = (m) => { fails++; console.log('FAIL ' + m); };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };

eq(useMask('winkelfunctie,woonfunctie'), USE.winkel | USE.woon, 'useMask');
eq(USE_BITS.length, 11, 'USE_BITS');
eq([1850, 1920, 1950, 1980, 2005, 0].map(eraOf), [1, 2, 3, 4, 5, 0], 'eraOf');

const T = (tag, rec, o) => typeFromBag(tag, rec, o);
eq(T('yes', { ug: USE.woon, vo: 40 }, { a: 400, floors: 10 }), { type: 'apartments', bk: 'tower' }, 'hoogbouw');
eq(T('yes', { ug: USE.woon, vo: 12 }, { a: 400, floors: 6 }), { type: 'apartments', bk: 'gallery' }, 'galerijflat');
eq(T('yes', { ug: USE.woon, vo: 8 }, { a: 300, floors: 3 }), { type: 'apartments', bk: 'portico' }, 'portiekflat');
eq(T('yes', { ug: USE.woon, vo: 1 }, { a: 80, floors: 2 }), { type: 'house', single: true }, 'een woning');
eq(T('apartments', { ug: USE.woon, vo: 2 }, { a: 90, floors: 2 }), { type: 'house', single: true }, 'OSM apartments met twee woningen is een huis');
eq(T('yes', { ug: USE.winkel | USE.woon, vo: 3 }, { a: 90, floors: 3 }), { type: 'retail' }, 'winkelpand');
eq(T('yes', { ug: USE.industrie, vo: 1 }, { a: 900, floors: 1 }), { type: 'industrial' }, 'industrie');
eq(T('yes', { ug: USE.kantoor, vo: 2 }, { a: 400, floors: 3 }), { type: 'office' }, 'kantoor');
eq(T('yes', { ug: USE.onderwijs, vo: 5 }, { a: 900, floors: 2 }), { type: 'school' }, 'onderwijs');
eq(T('yes', { ug: USE.zorg, vo: 5 }, { a: 900, floors: 2 }), { type: 'hospital' }, 'zorg');
eq(T('yes', { ug: 0, vo: 0 }, { a: 20, floors: 1 }), { type: 'garage' }, 'bijgebouw');
eq(T('church', { ug: USE.bijeenkomst, vo: 1 }, { a: 500, floors: 1 }), { type: 'church' }, 'OSM-kerk blijft');
eq(T('retail', { ug: USE.woon, vo: 1 }, { a: 100, floors: 2 }), { type: 'house', single: true }, 'OSM-winkel waar BAG alleen wonen ziet');
eq(T('retail', { ug: USE.winkel, vo: 1 }, { a: 100, floors: 1 }), { type: 'retail' }, 'OSM-winkel blijft winkel');
eq(T('yes', undefined, {}), null, 'zonder BAG de oude regel');

eq(classFromBag({ ug: USE.woon, vo: 30 }, { floors: 9 }), 'flat', 'klasse flat');
eq(classFromType('apartments'), 'flat', 'type flat');
eq(classFromType('terrace'), 'woning', 'type woning');

// buren: rij, hoek, twee-onder-een-kap, vrijstaand
const sq = (x, y, w = 6, d = 9) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
const row = (pts) => ({ pts, type: 'house', single: true });
const terr = [row(sq(0, 0)), row(sq(6, 0)), row(sq(12, 0)), row(sq(18, 0))];
refineByNeighbours(terr);
eq(terr.map((r) => r.type), ['terrace', 'terrace', 'terrace', 'terrace'], 'rij en hoek');
const semi = [row(sq(100, 0)), row(sq(106, 0))];
refineByNeighbours(semi);
eq(semi.map((r) => r.type), ['semidetached_house', 'semidetached_house'], 'twee onder een kap');
const solo = [row(sq(300, 0)), row(sq(330, 0))];
refineByNeighbours(solo);
eq(solo.map((r) => r.type), ['detached', 'detached'], 'vrijstaand');
if ('single' in terr[0]) fail('single moet na de bouw weg zijn');

// de wereldbouw: een OSM-pand 'yes' met een BAG-record
const ll = (la, lo) => ({ lat: la, lon: lo });
const el = { type: 'way', id: 7, tags: { building: 'yes' }, geometry: [ll(53.2, 6.5), ll(53.2, 6.5001), ll(53.2001, 6.5001), ll(53.2001, 6.5), ll(53.2, 6.5)] };
const rec = { hmax: 31, hg: 0.4, h50: 30, roof: 'flat', ug: USE.woon, vo: 60, year: 1965, lv: 10 };
const flat = WB.fromOsm(el, { bag3d: () => rec, monument: () => 4711 })[0].row;
if (flat.type !== 'apartments' || flat.bk !== 'tower' || flat.year !== 1965 || flat.mon !== 4711 || flat.tsrc !== 'bag') fail('bouw met BAG: ' + JSON.stringify(flat));
process.env.GDE_BAGTYPE = '0';
const old = WB.fromOsm(el, { bag3d: () => rec })[0].row;
delete process.env.GDE_BAGTYPE;
if (old.type !== 'yes' || old.tsrc) fail('GDE_BAGTYPE=0 geeft de oude regel: ' + JSON.stringify(old));

// BAG-bouwlagen (#1504): het eigen aantal wint van de gok uit de hoogte, begrensd per soort; zonder lv blijft de oude waarde
import { bagLevels } from '../game/js/buildingtype.js';
eq([bagLevels('apartments', { lv: 10 }), bagLevels('apartments', { lv: 40 }), bagLevels('detached', { lv: 9 }), bagLevels('yes', { lv: 9 }), bagLevels('barn', { lv: 3 }), bagLevels('house', {}), bagLevels('house', null)], [10, 14, 4, 6, null, null, null], 'bagLevels');
const kleinPand = (lv, hmax) => WB.fromOsm(el, { bag3d: () => ({ hmax, hg: 0.4, h50: hmax - 1, roof: 'slanted', ug: USE.woon, vo: 1, year: 1930, lv }) })[0].row;
const drie = kleinPand(3, 9.4), geen = kleinPand(0, 9.4);
if (drie.h !== 3 || drie.lsrc !== 'bag') fail('bouwlagen uit BAG op een kleine kaart: ' + JSON.stringify(drie));
if (geen.lsrc) fail('zonder lv geen bag-bron: ' + JSON.stringify(geen));
if (flat.h !== 10 || flat.lsrc !== 'bag') fail('een flat met lv 10 heeft tien lagen: ' + flat.h);
process.env.GDE_BAGTYPE = '0';
if (WB.fromOsm(el, { bag3d: () => rec })[0].row.lsrc) fail('GDE_BAGTYPE=0 laat de bouwlagen ongemoeid');
delete process.env.GDE_BAGTYPE;

// de haalscript: een kenmerk van PDOK als rij
const r = rowOf({ properties: { identificatie: '0014100010904060', bouwjaar: 1870, gebruiksdoel: 'winkelfunctie,woonfunctie', aantal_verblijfsobjecten: 3, oppervlakte_min: 40, oppervlakte_max: 90 }, geometry: { type: 'Polygon', coordinates: [[[233000, 582000], [233010, 582000], [233010, 582010], [233000, 582010], [233000, 582000]]] } });
eq([r[0], r[3], r[4], r[5], r[6]], [14100010904060, 100, 1870, 3, USE.winkel | USE.woon], 'rowOf');

console.log(fails ? `${fails} failure(s)` : 'buildingtype: ok');
process.exit(fails ? 1 : 0);
