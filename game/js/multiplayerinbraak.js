// Samen spelen: inbreken (#1401, ADR 0068). Elke speler kan inbreken; de woning die open is gebroken en de bewoner die neerligt zijn wereldtoestand
// die iedereen ziet. Pure logica (geen three.js, geen DOM), getest in scripts/inbraak_test.mjs en scripts/coop/inbraak_test.mjs.
//
//   world.inbraakGeopend  Map pandzaad -> toestand (1 = open, 2 = open en de bewoner ligt neer); de host houdt de som bij en stuurt hem als
//                         stukje MISC_INBRAAK (coopextra.js) aan elke gast; een gast meldt zijn inbraak met het event { k: 'inbraak', a, s }.
//   Het gezocht-niveau is per speler: 'politie' zet het niveau van de speler die inbrak (coopgezocht.js zetWantedVan), niet dat van de rest.
//   De buit en de voortgang zijn van de speler zelf (#429): niets daarvan gaat over het net.
export const MAX_INBRAAK = 40;
export const I_OPEN = 1, I_NEER = 2;

export const inbraakMap = (world) => (world.inbraakGeopend instanceof Map ? world.inbraakGeopend : (world.inbraakGeopend = new Map()));

// Zet een toestand (alleen omhoog: open -> neer, nooit terug). Geeft true als er iets veranderde.
export function zetInbraak(world, seed, toestand) {
  const s = seed >>> 0, t = toestand === I_NEER ? I_NEER : toestand === I_OPEN ? I_OPEN : 0;
  if (!t) return false;
  const m = inbraakMap(world), was = m.get(s) || 0;
  if (t <= was) return false;
  if (!was && m.size >= MAX_INBRAAK) m.delete(m.keys().next().value); // de oudste valt weg: een woning is dan weer dicht
  m.set(s, t);
  return true;
}

// Map -> bytes: u8 n, dan n keer u32 pandzaad (BE) + u8 toestand.
export function codeerInbraak(map) {
  const lijst = [...(map instanceof Map ? map : [])].slice(-MAX_INBRAAK);
  const b = new Uint8Array(1 + lijst.length * 5), v = new DataView(b.buffer);
  b[0] = lijst.length;
  lijst.forEach(([s, t], i) => { v.setUint32(1 + i * 5, s >>> 0); b[5 + i * 5] = t === I_NEER ? I_NEER : I_OPEN; });
  return b;
}
// bytes -> Map, of null bij een kapot stukje; een leeg stukje (n = 0) is een lege Map
export function leesInbraak(b) {
  if (!(b instanceof Uint8Array) || b.length < 1) return null;
  const n = b[0];
  if (n > MAX_INBRAAK || b.length !== 1 + n * 5) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), m = new Map();
  for (let i = 0; i < n; i++) { const t = b[5 + i * 5]; if (t === I_OPEN || t === I_NEER) m.set(v.getUint32(1 + i * 5), t); }
  return m;
}

// Het event van een gast naar de host.
export const inbraakEvent = (a, seed) => ({ k: 'inbraak', a: a === 'neer' ? 'neer' : a === 'politie' ? 'politie' : 'open', s: seed >>> 0 });

// De host verwerkt het event van gast `van` (plek 1 en hoger). deps: { zetWantedVan, wantedVan }. Geeft true als het bericht klopte.
export const POLITIE_NIVEAU = 3;
export function verwerkInbraak(world, van, body, deps = {}) {
  if (!body || !(van >= 1) || !Number.isFinite(body.s)) return false;
  if (body.a === 'open') { zetInbraak(world, body.s, I_OPEN); return true; }
  if (body.a === 'neer') { zetInbraak(world, body.s, I_NEER); return true; }
  if (body.a === 'politie') {
    if (deps.zetWantedVan) deps.zetWantedVan(world, van, Math.max(POLITIE_NIVEAU, deps.wantedVan ? deps.wantedVan(world, van) : 0)); // alleen het niveau van deze gast
    return true;
  }
  return false;
}
