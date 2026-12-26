// Verzonnen kentekens met tekens (#1694): een geel bord met een blauwe band en een zescijferig-letterpatroon dat NOOIT een echt
// kenteken is. Een echt Nederlands kenteken gebruikt geen klinkers; deze gebruiken er altijd minstens twee (en een eigen vorm
// 'GD-123-E'), dus er is geen overlap met een kenteken van een echte auto (constitution 2 en 4). Deterministisch per auto-id, puur.
const KLINKERS = 'AEIOU';
const MEDEKLINKERS = 'BDFGHJKLNPRSTVXZ';
const hash = (s) => { let h = 0x811c9dc5; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return h >>> 0; };
// 'EA-123-O': twee tekens, drie cijfers, een teken; minstens twee klinkers (nooit een echt kenteken)
export function kentekenTekst(seed) {
  let h = hash(seed);
  const next = (n) => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return (h >>> 8) % n; };
  const a = KLINKERS[next(5)], b = next(2) ? KLINKERS[next(5)] : MEDEKLINKERS[next(MEDEKLINKERS.length)];
  const cijfers = String(100 + next(900));
  const c = KLINKERS[next(5)];
  const t = `${a}${b}-${cijfers}-${c}`;
  return t;
}
export const isVerzonnenKenteken = (t) => /^[A-Z]{2}-\d{3}-[A-Z]$/.test(t) && (t.match(/[AEIOU]/g) || []).length >= 2;
export const PLAAT = { w: 0.52, h: 0.11 }; // m, zoals de gele plaat op de bumper
export const ATLAS = { cols: 4, rows: 4 }; // 16 kentekens op een atlas, een materiaal voor alle auto's
export const atlasTekst = (i) => kentekenTekst('atlas-' + (i % (ATLAS.cols * ATLAS.rows)));
export const atlasIndex = (autoId) => hash(autoId) % (ATLAS.cols * ATLAS.rows);
// de uv-rechthoek van plaat i op de atlas: [u0, v0, u1, v1] (v van onderen)
export function atlasUv(i) {
  const c = i % ATLAS.cols, r = Math.floor(i / ATLAS.cols) % ATLAS.rows;
  return [c / ATLAS.cols, 1 - (r + 1) / ATLAS.rows, (c + 1) / ATLAS.cols, 1 - r / ATLAS.rows];
}
// Draagt dit voertuig de platen van de gewone personenauto (de bumperplaat van models3d_vehicles.js)? Geen vans, trucks, trekkers, boten,
// fietsen, bussen, vliegtuigen, wrakken of de held (die heeft zijn eigen plaat).
const GEEN = new Set(['truck', 'trekkerlimo', 'tractor', 'quad', 'maaidorser', 'laadmachine', 'bietenrooier', 'foodtruck', 'snackwagen', 'cashvan', 'van']);
export function kentekenOpAuto(v) {
  if (!v || !v.model || !(v.model.len > 0) || v.id === undefined) return false;
  if (v.isBike || v.isScooter || v.isBoat || v.isHeli || v.isPlane || v.isBus || v.isAmbulance || v.isHeroCar || v.wrecked || v.model.tank || v._mount === 'horse') return false;
  return !GEEN.has(v.model.name);
}
