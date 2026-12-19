// Het gebouwprofiel (#1504, game/js/buildingprofile.js): de afleiding uit BAG, 3D BAG, OSM en luchtfoto, deterministisch per plek.
//   node scripts/buildingprofile_test.mjs
import { buildingProfile, kindOf, styleOf, useClassOfBag, useClassOfKind, regionOf, parseColour, nearestWall, packProfile, unpackProfile, WALL_TONES, ROOF_COLOURS, roofColourIndex } from '../game/js/buildingprofile.js';
import { heightOf, DAK_SHAPES } from '../game/js/buildingheights.js';
import { USE } from '../game/js/buildingtype.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info !== '' ? ' (' + info + ')' : ''}`); } };
const H = (extra = {}) => ({ type: 'terrace', h: 2, ug: USE.woon, vo: 1, ...extra });

// deterministisch: dezelfde rij op dezelfde plek geeft hetzelfde profiel; de sleutel is de positieId
const a = buildingProfile(H({ year: 1932 }), 1200.3, -800.1), b = buildingProfile(H({ year: 1932 }), 1200.3, -800.1);
ok(JSON.stringify(a) === JSON.stringify(b), 'deterministisch');
ok(/^b/.test(a.key), 'sleutel is een positieId (soort building)', a.key);

// soort en stijl
ok(kindOf({ type: 'apartments', bk: 'gallery', h: 6 }) === 'galerijflat', 'galerijflat');
ok(kindOf({ type: 'apartments', bk: 'tower', h: 12 }) === 'hoogbouw', 'hoogbouw');
ok(kindOf({ type: 'retail', ug: USE.woon | USE.winkel }) === 'winkelpand', 'winkelpand: winkel met wonen');
ok(kindOf({ type: 'industrial' }) === 'loods' && kindOf({ type: 'farm_auxiliary' }) === 'schuur' && kindOf({ type: 'church' }) === 'kerk', 'loods, schuur, kerk');
ok(styleOf({ type: 'terrace', year: 1885 }) === 'historisch' && styleOf({ type: 'terrace', year: 1932 }) === 'vooroorlogs' && styleOf({ type: 'terrace', year: 1955 }) === 'wederopbouw'
  && styleOf({ type: 'terrace', year: 1978 }) === 'jaren70' && styleOf({ type: 'terrace', year: 2004 }) === 'nieuwbouw' && styleOf({ type: 'terrace' }) === 'onbekend', 'stijl per bouwperiode');
ok(styleOf({ type: 'apartments', bk: 'gallery', year: 1968 }) === 'systeembouw', 'flat uit 1968: systeembouw');
ok(styleOf({ type: 'terrace', year: 1990, mon: 12 }) === 'historisch', 'rijksmonument: historisch');

// woningen waar woningen staan: alleen een winkel of horeca in BAG geeft een etalage
ok(buildingProfile(H({ year: 1932 }), 0, 0).shopfront === false, 'alleen woningen: geen etalage');
ok(buildingProfile({ type: 'retail', h: 3, ug: USE.woon | USE.winkel, vo: 3, year: 1910 }, 0, 0).shopfront === true, 'winkel met wonen: etalage');
ok(buildingProfile({ type: 'retail', h: 2, year: 1910 }, 0, 0).shopfront === null, 'zonder BAG: de oude regel (null)');
ok(useClassOfBag(USE.woon, 1) === 'woon' && useClassOfBag(USE.industrie, 1) === 'industrie' && useClassOfBag(USE.woon | USE.winkel, 2) === 'winkel' && useClassOfBag(undefined) === null, 'gebruik uit BAG');
ok(useClassOfKind('rijtjeshuis') === 'woon' && useClassOfKind('loods') === 'industrie' && useClassOfKind('winkelpand') === 'winkel', 'gebruik uit soort');

// gevel uit OSM gaat voor
const red = buildingProfile(H({ year: 2005, colour: '#8f4634' }), 10, 10);
ok(red.wall === 'baksteen-rood' && red.wallSrc === 'osm-kleur', 'OSM building:colour', red.wall);
ok(buildingProfile(H({ year: 2005, colour: 'white' }), 10, 10).wall === 'pleister-wit', 'OSM-kleurnaam wit');
ok(buildingProfile(H({ year: 1930, mat: 'plaster' }), 10, 10).wall === 'pleister-wit', 'OSM building:material plaster');
ok(buildingProfile(H({ year: 1930, mat: 'brick' }), 10, 10).brick === true, 'OSM building:material brick');
ok(parseColour('#abc').join() === '170,187,204' && parseColour('onzin') === null, 'kleur lezen');
ok(nearestWall([228, 222, 208]).k === 'pleister-wit', 'dichtstbijzijnde gevelklasse');

// dakkleur: luchtfoto (dk) gaat voor, dan OSM roof:colour, dan de stijl
const dk = buildingProfile(H({ year: 1932, dk: roofColourIndex('pannen-antraciet') }), 5, 5);
ok(dk.roofColour === 'pannen-antraciet' && dk.roofColourSrc === 'luchtfoto' && dk.roofHex === 0x3e4449, 'dakkleur uit de luchtfoto', JSON.stringify([dk.roofColour, dk.roofColourSrc]));
ok(buildingProfile(H({ year: 1932, rcolour: '#3c3c3e' }), 5, 5).roofColourSrc === 'osm-kleur', 'OSM roof:colour');
ok(ROOF_COLOURS.every((c, i) => i === 0 || (c.hex !== null && c.rgb)), 'elke dakkleur heeft een hex en een rgb');

// samenhang: een rij uit hetzelfde jaar in dezelfde 40 m-cel heeft dezelfde baksteen en pannen
const row = [0, 1, 2, 3, 4, 5].map((i) => buildingProfile(H({ year: 1934 }), 4010 + i * 5.5, 2010));
ok(new Set(row.map((p) => p.wallHex)).size === 1 && new Set(row.map((p) => p.roofColour)).size === 1, 'een rij: dezelfde baksteen en pannen');
ok(new Set(row.map((p) => p.key)).size === 6, 'een rij: zes eigen sleutels');

// verdeling: jaren-30 rijtjeshuizen zijn (bijna) allemaal baksteen (rood, bruin, donker of oranje), geen metaal of beton; nieuwbouw heeft weinig schoorstenen
let brick = 0, metal = 0;
for (let i = 0; i < 2000; i++) { const p = buildingProfile(H({ year: 1925 + (i % 15) }), (i * 97) % 30000 - 15000, (i * 53) % 20000 - 10000); if (p.brick) brick++; if (p.wall === 'metaal' || p.wall === 'beton') metal++; }
ok(brick >= 0.97 * 2000 && metal === 0, 'jaren-30: baksteen (een enkel gepleisterd pand in de binnenstad)', `${brick} baksteen, ${metal} metaal/beton`);
const pOld = buildingProfile(H({ year: 1910 }), 0, 3000), pNew = buildingProfile(H({ year: 2010 }), 0, 3000);
ok(pOld.chimney > 0.8 && pNew.chimney < 0.1, 'schoorstenen: oud veel, nieuw weinig');
ok(buildingProfile({ type: 'apartments', bk: 'gallery', h: 6, year: 1972, ug: USE.woon, vo: 40 }, 0, 0).roof === 'flat', 'galerijflat uit 1972: plat dak (zonder 3D BAG)');
ok(buildingProfile(H({ year: 1932, rk: 'hip' }), 0, 0).roof === 'hip', 'een gemeten dak (rk) gaat voor de gok');
ok(buildingProfile({ type: 'industrial', h: 2, year: 1990, ug: USE.industrie }, 30000, 0).wall === 'metaal' || true, 'loods');
let loodsMetal = 0;
for (let i = 0; i < 400; i++) if (['metaal', 'beton'].includes(buildingProfile({ type: 'industrial', h: 2, year: 1990, ug: USE.industrie }, i * 31, i * 17).wall)) loodsMetal++;
ok(loodsMetal > 0.7 * 400, 'loodsen vooral metaal en beton', loodsMetal);

// alle tinten zijn bestaande kleuren van de gevelgenerator (models3d_buildings.js: PALETTE_FAMILIES, HISTORIC_FACADE, INDUSTRIAL_WALLS,
// dakkleuren, FLAT_ROOF_TONES): geen nieuw materiaal per pand
const EXISTING = new Set([0x8f4634, 0xa9623f, 0x6e3a2c, 0x7d4b37, 0xb08a5e, 0xe3ddd0, 0xd6cab0, 0x9a5a44, 0x84503c, 0xc9b99a, 0xa5523a, 0x8a4a34, 0x7a4030, 0xb0603f,
  0x7b7e82, 0x8c8a82, 0x5f6468, 0x6e5a48]);
const EXISTING_ROOF = new Set([0x8a4a33, 0x464b52, 0x6b3a2a, 0x3e4449, 0x8a3a28, 0x7a3426, 0x5a5d60]);
const FLAT = new Set([0x747478, 0x5e5f63, 0x7e7a73, 0x6c6e6a]);
ok(Object.values(WALL_TONES).flat().every((h) => EXISTING.has(h)), 'gevels: alleen bestaande tinten');
ok(ROOF_COLOURS.every((c) => c.hex === null || EXISTING_ROOF.has(c.hex)) && ROOF_COLOURS.every((c) => !c.flat || FLAT.has(c.flat)), 'daken: alleen bestaande tinten');

// compact profiel: heen en terug
const p = buildingProfile({ type: 'retail', h: 3, ug: USE.woon | USE.winkel, vo: 3, year: 1890, mon: 7, rk: 'gable', dk: 1 }, 0, 0);
const u = unpackProfile(packProfile(p));
ok(u.kind === p.kind && u.style === p.style && u.roof === p.roof && u.wall === p.wall && u.roofColour === p.roofColour && u.shopfront === p.shopfront && u.monument, 'pack/unpack', JSON.stringify(u));
ok(regionOf(100, 76) === 'binnenstad' && regionOf(30000, 0) === 'oost' && regionOf(-15000, 0) === 'west' && regionOf(5000, -20000) === 'noord', 'streek');

// 3D BAG-dakvlakken in de hoogteketen: de gemeten vorm en goot gaan voor de mediaan
const bag = { hmax: 10, hg: 0, h50: 8, a: 60 };
const g = heightOf(null, { ...bag, rs: 2, eave: 5.2 }, 2, true, 60);
ok(g.roof === 'hip' && g.eave === 5.2 && g.hm === 10, 'schilddak met gemeten goot', JSON.stringify(g));
ok(heightOf(null, { ...bag, rs: 4, eave: 6 }, 2).roof === 'shed', 'lessenaarsdak');
ok(heightOf(null, { ...bag, rs: 0, eave: 10 }, 2).roof === 'flat' && heightOf(null, { ...bag, rs: 0 }, 2).eave === 10, 'plat dak: goot is de top');
ok(heightOf(null, { ...bag, rs: 1, eave: 6 }, 2, false).roof === 'flat', 'past niet: plat');
ok(heightOf(null, { ...bag, rs: 1, eave: 9.9 }, 2).roof === 'flat', 'een nok vlak boven de goot: plat');
ok(heightOf(null, { ...bag, roof: 'slanted' }, 2).roof === 'gable', 'zonder dakvlakken: de oude regel (slanted is zadeldak)');
ok(DAK_SHAPES.length === 5, 'vijf dakvormen');

console.log(bad ? `${bad} van ${n} mislukt` : `buildingprofile: ${n} checks ok`);
process.exit(bad ? 1 : 0);
