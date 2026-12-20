// Nooit twee heromodellen op een plek, over ALLE hero-lijsten van de spelcode zelf (de levende registers, geen snapshot): de eerste zeventien,
// stad 3, hero-steden (HERO_FOOTPRINTS), stad 2, stations, erfgoed en de provincie. Twee modellen van verschillende groepen met middelpunten
// binnen 15 m zijn een dubbele dekking, tenzij ze in TOEGESTAAN staan met een reden (bv. een perronkap naast een stationsgebouw).
// De voorrang is gameplay > hero > kit > top 5000 > profiel (game/js/gebouwregister.js, ADR 0090); dit toetst hero tegen hero.
//   node scripts/hero_dubbel_live_test.mjs [--lijst]
import './node3d.mjs';

const F = await import('../game/js/landmarks/herofootprints.js');
const S2 = await import('../game/js/landmarks/herocity2_registry.js');
const ST = await import('../game/js/landmarks/herostationfootprints.js');
const EF = await import('../game/js/landmarks/heroerfgoed_index.js');
const PV = await import('../game/js/landmarks/heroprovincie_sites.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info !== '' ? ' (' + info + ')' : ''}`); } };
const NEAR = 15;
const pts = [];
for (const f of F.HERO_FOOTPRINTS) pts.push({ g: String(f.entry).startsWith('steden-') ? 'steden' : 'stad1/3', id: f.entry, x: f.x, y: f.y });
for (const e of S2.STAD2_ENTRIES) if (e.site) pts.push({ g: 'stad2', id: e.id, x: (e.site.c || e.site.cen)[0], y: (e.site.c || e.site.cen)[1] });
for (const s of ST.STATION_FOOTPRINTS) pts.push({ g: 'stations', id: `${s.st}:${s.type}:${s.osm}`, x: s.x, y: s.y });
for (const s of EF.ERFGOED_FOOTPRINTS) pts.push({ g: 'erfgoed', id: s.entry, x: s.x ?? s.cx, y: s.y ?? s.cy });
const prov = (await import('../game/js/landmarks/heroprovincie_registry.js')).PROV_SITES_ACTIEF; // na het weglaten van wat al een ander hero heeft (herodedupe.js)
ok((await import('../game/js/landmarks/heroprovincie_registry.js')).PROV_SITES_ACTIEF.length < PV.HERO_PROV_SITES.length, 'de provinciesites geven plaats aan een hero van een andere groep (herodedupe.js)');
for (const s of prov) if (s && (s.x != null || s.c)) pts.push({ g: 'provincie', id: s.id || s.entry || 'prov', x: s.x ?? s.c[0], y: s.y ?? s.c[1] });

// toegestane paren (gelijke groep telt niet; onderling dubbel in een groep toetst de eigen test van die groep)
const TOEGESTAAN = [
  { a: 'stations', b: 'stad1/3', reden: 'een stationskap of -hal naast het Hoofdstation: het stationsmodel is de perronzijde, het Hoofdstation de hal; de stationstest toetst dat ze elkaar niet snijden' },
];
const toegestaan = (p, q) => TOEGESTAAN.some((t) => (t.a === p.g && t.b === q.g) || (t.a === q.g && t.b === p.g));
const dubbel = [];
const grid = new Map();
const key = (x, y) => `${Math.floor(x / 50)},${Math.floor(y / 50)}`;
for (const p of pts) { const k = key(p.x, p.y); (grid.get(k) || grid.set(k, []).get(k)).push(p); }
for (const p of pts) {
  const cx = Math.floor(p.x / 50), cy = Math.floor(p.y / 50);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get(`${cx + i},${cy + j}`) || []) {
    if (q === p || p.g === q.g || `${p.g}${p.id}` > `${q.g}${q.id}`) continue;
    if (Math.hypot(p.x - q.x, p.y - q.y) < NEAR && !toegestaan(p, q)) dubbel.push([p, q]);
  }
}
if (process.argv.includes('--lijst')) for (const [p, q] of dubbel) console.log(`${p.g}:${p.id} | ${q.g}:${q.id}`);
ok(pts.length > 800, 'alle hero-lijsten zijn geladen', pts.length);
ok(dubbel.length === 0, `geen twee heromodellen van verschillende groepen binnen ${NEAR} m (${dubbel.length})`, dubbel.slice(0, 6).map(([p, q]) => `${p.id}|${q.id}`).join('; '));
console.log(`${pts.length} heromodellen in ${new Set(pts.map((p) => p.g)).size} groepen; ${dubbel.length} dubbele plekken`);
console.log(`${n - bad}/${n} gelukt${bad ? `, ${bad} mislukt` : ''}`);
process.exit(bad ? 1 : 0);
