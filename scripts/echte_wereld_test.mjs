// De dekkingsaudit van de echte wereld (scripts/world/echte_wereld_realisme_audit.mjs) en de kleine afleidingen die hij meet:
// een synthetisch extract en een synthetische wereld, zonder schijf of netwerk.
const E = await import('./world/echte_wereld_realisme_audit.mjs');
const SF = await import('../game/js/streetfurniture.js');

let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };

const els = [
  { type: 'node', id: 1, tags: { highway: 'street_lamp' } },
  { type: 'node', id: 2, tags: { highway: 'street_lamp' } },
  { type: 'node', id: 3, tags: { amenity: 'bench' } },
  { type: 'node', id: 4, tags: { power: 'generator', 'generator:source': 'wind' } },
  { type: 'way', id: 10, tags: { highway: 'residential', maxspeed: '30', name: 'Hoofdstraat' } },
  { type: 'way', id: 11, tags: { highway: 'residential', name: 'Kerkstraat' } },
  { type: 'node', id: 5, tags: { highway: 'speed_camera' } },
];
const W = {
  roads: new Map([[10, { name: 'Hoofdstraat' }], [11, { name: 'Kerkstraat' }]]),
  furniture: new Map([['lamp:1', {}], ['bench:3', {}]]), buildings: new Set(), counts: { RAILS: 0, monuments: 0 }, green: {}, parcelUse: {},
  namedWater: 0, locks: 0, stations: 0, busStops: 0, crops: 0, parcels: 4, land: { turbines: 1, pylons: 0 },
};
const rows = E.audit(els, W);
const get = (id) => rows.find((r) => r.id === id);
ok(get('meubel.lamp').bron === 2 && get('meubel.lamp').wereld === 1 && get('meubel.lamp').dekking === 50, 'lampen via het osm-id: 1 van 2');
ok(get('meubel.bank').dekking === 100, 'bankjes: 1 van 1');
ok(get('weg.name').bron === 2 && get('weg.name').wereld === 2, 'straatnamen via de weg-rij');
ok(get('weg.maxspeed').bron === 1 && get('weg.maxspeed').wereld === 0 && get('weg.maxspeed').owner === 'v077-g-wegen', 'maxspeed: in de bron, niet in de wereld, eigenaar de wegen-branch');
ok(get('hoog.turbine').bron === 1 && get('hoog.turbine').wereld === 1, 'windturbines uit het landbestand');
ok(get('land.gewas').bron === 4 && get('land.gewas').wereld === 0 && get('land.gewas').dekking === 0, 'gewassen: percelen tegen percelen met BRP-gewas');
ok(get('weg.flitspaal').bron === 1, 'flitspalen in de bron');
ok(E.table(rows).split('\n').length === rows.length + 2, 'de tabel heeft een regel per klasse');
ok(E.CLASSES.every((c) => c.groep && c.naam && (c.src || c.w)), 'elke klasse heeft een groep, een naam en een bron of teller');
ok(new Set(E.CLASSES.map((c) => c.id)).size === E.CLASSES.length, 'de klasse-ids zijn uniek');

// de echte flitspaal komt als rij in de tegel (de plek; het spel kiest zijn palen nog zelf)
const cam = SF.mappedSignsFromOsm({ type: 'node', id: 9, lat: 53.2, lon: 6.56, tags: { highway: 'speed_camera' } });
ok(cam.length === 1 && cam[0].k === 'speedcam' && cam[0].osm === 9, 'een speed_camera wordt een speedcam-rij');

console.log(fail ? `echte_wereld_test: ${fail} van ${n} FOUT` : `echte_wereld_test: ${n}/${n} ok`);
process.exit(fail ? 1 : 0);
