// F3t (#1485, #1460): een interieur laat de doorgang door zijn pand vrij. Het poortgebouw van de Munsterse Poort (Bourtange) kreeg een
// schuur als hal precies over de poortdoorgang: een stoel ("Even uitrusten op de stoel"), rekken en de wanden van de hal stonden in de
// doorgang (bewijs F3h). Nu houdt planInterior de hal buiten elke doorgang van passages.js (poort, onderdoorgang, doorrit, hal tussen
// twee deuren); past er naast de doorgang geen hal, dan is het pand niet betreedbaar (why 'passage').
// Eerst synthetisch (puur), daarna op de echte tegels (zonder game/world: SKIP): voor ELK pand met een doorgang in de stad (6 x 6 km rond
// de Grote Markt, met UMCG en de binnenstad) en in Bourtange plant de test het interieur zoals het spel (interiors.js planOf: dezelfde
// spot en dezelfde doorgangen) en controleert dat de hal met zijn wanden, de meubels, de gebruiksplekken en de mensen buiten elke
// doorgang blijven.
//   node scripts/interieur_doorgang_test.mjs
import fs from 'node:fs';
import './node3d.mjs';
import { planInterior, passageBlocker, WALL_T } from '../game/js/interiorrules.js';
import { toWorld } from '../game/js/interiorframe.js';
import { rectOf } from '../game/js/interiorlayout.js';
import { worldDirUrl } from './lib/worldlocator.mjs';
import { gameUrl } from './lib/gamedata.mjs';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// afstand van (x, y) tot de middellijn van een doorgang
function corridorDist(ps, x, y) {
  let best = Infinity;
  const P = ps.pts;
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0], ay = P[i][1], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, L2 = dx * dx + dy * dy;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
    best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return best;
}

// Wat van het plan in een doorgang staat: [{ wat, d, hw }] (leeg = de doorgang is vrij). De hal met zijn wanden (WALL_T rondom) en elk
// meubel (zijn voetafdruk) mogen de doorgang niet raken; gebruiksplekken en mensen (hun middelpunt) ook niet.
export function inPassages(plan, passages) {
  const out = [];
  if (!plan || !plan.ok) return out;
  const fr = plan.frame;
  const hit = (wat, u, v) => {
    const [x, y] = toWorld(fr, u, v);
    for (const ps of passages) { const d = corridorDist(ps, x, y); if (d < ps.hw) { out.push({ wat, d: Math.round(d * 100) / 100, hw: ps.hw }); return true; } }
    return false;
  };
  const rect = (wat, r, step = 0.1) => {
    for (let u = r.u0; u <= r.u1 + 1e-6; u += step) for (let v = r.v0; v <= r.v1 + 1e-6; v += step) if (hit(wat, Math.min(u, r.u1), Math.min(v, r.v1))) return;
  };
  const h = plan.hall;
  rect('hal en wanden', { u0: h.u0 - WALL_T, u1: h.u1 + WALL_T, v0: 0, v1: h.v1 + WALL_T });
  const L = plan.layout;
  for (const lay of [L, L.upper].filter(Boolean)) {
    for (const it of lay.items || []) rect('meubel ' + it.type, rectOf(it));
    for (const s of lay.use || []) hit('plek ' + s.id, s.u, s.v);
    for (const p of lay.npc || []) hit('persoon ' + p.role, p.u, p.v);
  }
  return out;
}

// --- synthetisch: een poortgebouw van 16 x 8 m met een straat van 5 m dwars door het midden -------------------------------------
{
  const en = { ax: 0, ay: 0, tx: 1, ty: 0, nx: 0, ny: -1, len: 16, c: 3, w: 1.0, h: 2.1, shop: false, floorH: 3, floors: 1, depth: 4, look: null, archetype: 'house', doorColor: 0x6b2a24, frameColor: 0x2a2b2d, windows: [] };
  const gate = (c) => ({ pts: [[0, 0], [16, 0], [16, 8], [0, 8], [0, 0]], bounds: [0, 0, 16, 8], type: 'yes', h: 1, hm: 6, entrance: { ...en, c }, sd: [6.5, 4.5] });
  const street = [{ pts: [[10, -3], [10, 11]], hw: 2.5 }];
  const zonder = planInterior(gate(3));
  ok(zonder.ok && inPassages(zonder, street).length > 0, 'zonder doorgangen staat de hal over de straat (de oude stand)', JSON.stringify({ ok: zonder.ok, why: zonder.why }));
  const met = planInterior(gate(3), { passages: street });
  ok(met.ok && inPassages(met, street).length === 0, 'met de doorgang laat de hal de straat vrij', JSON.stringify({ ok: met.ok, why: met.why, in: inPassages(met, street).slice(0, 3) }));
  ok(met.ok && met.frame.ox + met.hall.u1 + WALL_T <= 10 - 2.5, 'de hal blijft aan de kant van de deur (links van de straat)', JSON.stringify(met.hall));
  // de deur midden in de straat: er past geen hal, en dat zegt het plan
  const inDeStraat = planInterior(gate(10), { passages: street });
  ok(!inDeStraat.ok && inDeStraat.why === 'passage', 'een deur in de doorgang geeft geen hal (why passage)', JSON.stringify({ ok: inDeStraat.ok, why: inDeStraat.why }));
  // een smalle onderdoorgang (voetpad, 0,9 m) aan de zijkant: de hal blijft, net ernaast
  const steeg = [{ pts: [[15, -2], [15, 10]], hw: 0.9 }];
  const naast = planInterior(gate(5), { passages: steeg });
  ok(naast.ok && inPassages(naast, steeg).length === 0, 'een steeg aan de zijkant laat een hal ernaast toe, zonder iets in de steeg', JSON.stringify({ ok: naast.ok, why: naast.why }));
  ok(passageBlocker([]) === null && passageBlocker(null) === null, 'zonder doorgangen geen blokkade (de plannen van gewone panden blijven gelijk)');
  // deterministisch: hetzelfde pand en dezelfde doorgangen geven hetzelfde plan (host en gast)
  const a = planInterior(gate(3), { passages: street }), b = planInterior(gate(3), { passages: street });
  ok(a.ok && JSON.stringify(a.hall) === JSON.stringify(b.hall) && JSON.stringify(a.layout.items) === JSON.stringify(b.layout.items), 'hetzelfde pand geeft dezelfde hal en meubels (Samen spelen)');
}

// --- het spel geeft de doorgangen mee ---------------------------------------------------------------------------------------
{
  const src = fs.readFileSync(new URL('../game/js/interiors.js', import.meta.url), 'utf8');
  ok(/passagesOf\(S\.world\.map, b\)/.test(src) && /planInterior(?:Steps)?\(b, \{[^}]*passages[^}]*\}\)/.test(src), 'interiors.js planOf plant met de doorgangen van het pand');
}

// --- de echte tegels ---------------------------------------------------------------------------------------------------------
const root = worldDirUrl();
if (!fs.existsSync(new URL('index-provincie.json', root))) {
  console.log(`${n - bad}/${n} checks passed (SKIP het echte-wereld-deel: geen game/world met de provincie)`);
  process.exit(bad ? 1 : 0);
}
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const { passagesOf } = await import('../game/js/passages.js');
const { buildBuildingMesh } = await import('../game/js/models3d_buildings.js');
const { planReady } = await import('../game/js/interiorrules.js');
const { makeSpotIndex, spotFor } = await import('../game/js/interiorspots.js');
const Fac = await import('../game/js/facilities.js');
const { setShopSpots, spotsFrom } = await import('../game/js/shopspots.js');
const { BOURTANGE } = await import('../game/js/missions_akte6.js');
const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
const readJson = (f) => JSON.parse(fs.readFileSync(gameUrl(f), 'utf8'));
Fac.initFacilities(map, readJson('facilities.json'));
Fac.initShopPlaces(map, readJson('shopplaces.json'));
setShopSpots(spotsFrom(Fac.FAC.all));
const spotIdx = makeSpotIndex(Fac.FAC.all);
const [PX, PY] = BOURTANGE.poort;
const AREAS = [
  { naam: 'Stad', box: [-3000, -3000, 3000, 3000] },
  { naam: 'Bourtange', box: [PX - 500, PY - 500, PX + 500, PY + 500] },
];
const keys = new Set();
for (const { box } of AREAS) for (let x = box[0]; x <= box[2]; x += 500) for (let y = box[1]; y <= box[3]; y += 500) { const k = G.tileKey(...G.tileIndexOf(x, y)); if (T.index.tiles[k]) keys.add(k); }
await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
map.tileQueue.run(1e9);
const tel = { doorgang: 0, betreedbaar: 0, passage: 0 };
const seen = new Set();
let poort = null;
for (const { naam, box } of AREAS) {
  for (const b of map.buildingGrid.query(box[0], box[1], box[2], box[3])) {
    if (!b.pts || b.dropped || seen.has(b)) continue;
    seen.add(b);
    const ps = passagesOf(map, b);
    if (!ps.length) continue;
    tel.doorgang++;
    try { buildBuildingMesh(b); } catch (e) { continue; }
    b._geo3dParts = null;
    // het poortgebouw is sinds ADR 0077 een hero-model zonder deur (planReady zegt nee: geen interieur in het spel); de
    // regel zelf blijft op zijn voetafdruk gecontroleerd, voor als het weer een deur krijgt (#1846)
    if (b.name === 'Munsterse Poort') {
      const s = spotFor(spotIdx, b.pts, b.entrance || null);
      poort = { plan: planInterior(b, { spot: s, passages: ps }), ps, zonder: planInterior(b, { spot: s }) };
    }
    if (!planReady(b)) continue;
    const spot = spotFor(spotIdx, b.pts, b.entrance || null);
    const plan = planInterior(b, { spot, passages: ps });
    if (plan.why === 'passage') tel.passage++;
    if (!plan.ok) continue;
    tel.betreedbaar++;
    const fout = inPassages(plan, ps);
    ok(!fout.length, `${naam}: het interieur van pand ${b.gid}${b.name ? ' (' + b.name + ')' : ''} laat de doorgang vrij`, JSON.stringify(fout.slice(0, 3)));
  }
}
ok(tel.doorgang > 100, 'de test ziet de panden met een doorgang', JSON.stringify(tel));
ok(tel.betreedbaar > 0, 'er blijven panden met een doorgang betreedbaar (de hal naast de doorgang)', JSON.stringify(tel));
ok(!!poort, 'Bourtange: de Munsterse Poort staat op de tegel');
if (poort) {
  ok(poort.zonder.ok && inPassages(poort.zonder, poort.ps).length > 0, 'Bourtange: zonder de doorgangen stond de hal van de Munsterse Poort in de poortdoorgang (de oude stand)', JSON.stringify({ ok: poort.zonder.ok, why: poort.zonder.why }));
  ok(poort.plan.ok ? inPassages(poort.plan, poort.ps).length === 0 : poort.plan.why === 'passage', 'Bourtange: in de poortdoorgang van de Munsterse Poort staat geen stoel, rek of wand meer', JSON.stringify({ ok: poort.plan.ok, why: poort.plan.why }));
}
console.log(`doorgangen: ${tel.doorgang} panden, ${tel.betreedbaar} betreedbaar naast de doorgang, ${tel.passage} niet betreedbaar door de doorgang`);
console.log(`${n - bad}/${n} checks passed`);
process.exit(bad ? 1 : 0);
