// Samen spelen: hoe een prop kapotging, niet alleen dát (golf5-h1). De lijst van kapotte sleutels (coopextra.js, KAPOT_SOORTEN) draagt alleen soort en plek;
// de gast brak het ding met een vaste richting en 3 m/s, dus een lantaarn viel bij hem een andere kant op dan bij het voertuig dat hem raakte.
// MISC_KAPOTSLAG draagt per recent kapot ding de richting (256 stappen) en de snelheid (halve m/s, 0 tot 25). Een nieuwe tag: een oudere gast slaat hem
// over en breekt met de vaste hash-richting als voorheen; een oudere host stuurt hem niet en dan breekt de gast ook zo.
// Puur: geen THREE, geen DOM, geen imports.

export const MAX_KAPOTSLAG = 16;
export const KAPOTSLAG_MAX_LEEFTIJD = 6; // s: alleen wat net kapotging is nog nieuws; oudere breuken laten de gast met rust
const REC = 11; // u8 soort, i32 x10, i32 y10, u8 hoek, u8 snelheid

export const hoekByte = (nx, ny) => {
  if (!Number.isFinite(nx) || !Number.isFinite(ny) || (!nx && !ny)) return 0;
  const a = Math.atan2(ny, nx);
  return Math.round(((a + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * 256) & 255;
};
export const richtingVanByte = (b) => { const a = (b & 255) / 256 * 2 * Math.PI; return { nx: Math.cos(a), ny: Math.sin(a) }; };
export const snelheidByte = (s) => (Number.isFinite(s) ? Math.max(0, Math.min(50, Math.round(s * 2))) : 0);
export const snelheidVanByte = (b) => Math.min(50, b) / 2;

// lijst: [{ soort (index in KAPOT_SOORTEN), x10, y10, nx, ny, speed }] -> bytes: u8 n, dan n keer 11 bytes
export function codeerKapotslag(lijst) {
  const l = (lijst || []).filter((e) => e && Number.isInteger(e.soort) && e.soort >= 0 && e.soort < 256 && Number.isFinite(e.x10) && Number.isFinite(e.y10)).slice(-MAX_KAPOTSLAG);
  const b = new Uint8Array(1 + l.length * REC), v = new DataView(b.buffer);
  b[0] = l.length;
  l.forEach((e, i) => {
    const o = 1 + i * REC;
    b[o] = e.soort; v.setInt32(o + 1, e.x10 | 0); v.setInt32(o + 5, e.y10 | 0);
    b[o + 9] = hoekByte(e.nx, e.ny); b[o + 10] = snelheidByte(e.speed);
  });
  return b;
}
// bytes -> Map sleutel -> { nx, ny, speed } (soorten: de lijst KAPOT_SOORTEN), of null bij een kapot stukje
export function leesKapotslag(b, soorten) {
  if (!(b instanceof Uint8Array) || b.length < 1) return null;
  const n = b[0];
  if (n > MAX_KAPOTSLAG || b.length !== 1 + n * REC) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), m = new Map();
  for (let i = 0; i < n; i++) {
    const o = 1 + i * REC, s = soorten[b[o]];
    if (!s) continue;
    const x10 = v.getInt32(o + 1), y10 = v.getInt32(o + 5);
    m.set(`${s}@${x10},${y10}`, { ...richtingVanByte(b[o + 9]), speed: snelheidVanByte(b[o + 10]) });
  }
  return m;
}
