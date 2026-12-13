// Bloed en gore voor iedereen (Samen spelen, #944): de val van een fietser, een klap of een aanrijding is wereldtoestand, dus elke speler
// ziet hem, ook een gast. De host zet elk gore-gebeurtenis (spat, plas, uiteenspatten) in world.goreUit; de gast tekent hem met zijn
// EIGEN instelling 'gore' (gore3d.js zet bij uit gewoon niets op het scherm). Dit bestand is puur: de lijst en de korte code voor het
// EXTRA-bericht (coopextra.js MISC_GORE). Een gebeurtenis blijft MAX_LEEFTIJD seconden in het bericht; de gast onthoudt het laatste volgnummer.
export const GORE_SPRAY = 0, GORE_PLAS = 1, GORE_GIB = 2;
export const MAX_GORE = 8, MAX_LEEFTIJD = 4;

// Host: een gebeurtenis in de uitgaande lijst (a, b: richting of snelheid, c: sterkte of grootte).
export function meldGore(world, soort, x, y, a = 0, b = 0, c = 0) {
  if (!world || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const l = world.goreUit || (world.goreUit = []);
  const seq = ((world.goreSeq | 0) + 1) & 0xffff;
  world.goreSeq = seq;
  const r = { seq, soort, x, y, a: Number.isFinite(a) ? a : 0, b: Number.isFinite(b) ? b : 0, c: Number.isFinite(c) ? c : 0, t: world.time || 0 };
  l.push(r);
  if (l.length > 24) l.splice(0, l.length - 24);
  return r;
}

export function verzamelGore(world) {
  const l = (world && world.goreUit) || [], nu = (world && world.time) || 0;
  return l.filter((r) => nu - r.t < MAX_LEEFTIJD).slice(-MAX_GORE);
}

const q = (v, s) => Math.max(-127, Math.min(127, Math.round(v * s)));
// per gebeurtenis 14 bytes: seq u16, soort u8, x f32, y f32, a i8 (stappen van 0,25 m/s), b i8, c u8 (x0,05)
export function codeerGore(lijst) {
  const l = (lijst || []).slice(0, MAX_GORE);
  const b = new Uint8Array(1 + l.length * 14), v = new DataView(b.buffer);
  v.setUint8(0, l.length);
  l.forEach((r, i) => {
    const o = 1 + i * 14;
    v.setUint16(o, r.seq & 0xffff); v.setUint8(o + 2, r.soort & 255);
    v.setFloat32(o + 3, r.x); v.setFloat32(o + 7, r.y);
    v.setInt8(o + 11, q(r.a, 4)); v.setInt8(o + 12, q(r.b, 4));
    v.setUint8(o + 13, Math.max(0, Math.min(255, Math.round(r.c * 20))));
  });
  return b;
}
export function leesGore(b) {
  if (!(b instanceof Uint8Array) || b.length < 1) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint8(0);
  if (n > MAX_GORE || b.length !== 1 + n * 14) return null;
  const uit = [];
  for (let i = 0; i < n; i++) {
    const o = 1 + i * 14, soort = v.getUint8(o + 2);
    if (soort > GORE_GIB) continue; // een soort die deze versie niet kent: overslaan
    uit.push({ seq: v.getUint16(o), soort, x: v.getFloat32(o + 3), y: v.getFloat32(o + 7), a: v.getInt8(o + 11) / 4, b: v.getInt8(o + 12) / 4, c: v.getUint8(o + 13) / 20 });
  }
  return uit;
}

// Gast: welke gebeurtenissen zijn nieuw? stand = { laatste: volgnummer of null }; volgnummers lopen rond over 16 bits.
export function nieuweGore(stand, lijst) {
  const uit = [];
  for (const r of lijst || []) {
    if (stand.laatste != null) { const d = (r.seq - stand.laatste) & 0xffff; if (d === 0 || d > 0x8000) continue; }
    uit.push(r);
    stand.laatste = r.seq;
  }
  return uit;
}
