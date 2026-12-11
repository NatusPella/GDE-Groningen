// Samen spelen (#922, live bussen): wat een gast van de bussen van de host weet. Puur: geen THREE en geen DOM, getest door
// scripts/multiplayerbussen_test.mjs.
//
// Keuze (ADR 0063): alleen wie het spel opende (de host) haalt de live buslocaties op. De bussen in de wereld zijn van de host
// (de verkeerspopulatie, vehicle/buspop.js) en gaan met de snapshot naar elke gast, dus iedereen ziet dezelfde bus op dezelfde
// plek. Een gast vraagt zelf niets op: geen tweede opvraag per speler bij een bron die snel weigert (429), geen verschil tussen
// spelers, en een gast zonder netwerk naar de bron ziet gewoon de bussen van de host. Heeft de host geen bron (uit, geblokkeerd,
// fout), dan rijden de bussen bij iedereen de eigen dienst. Wat er niet in de snapshot zit, gaat als eigen stukje in het
// EXTRA-bericht (coopextra.js, MISC_BUSSEN): per bus in de buurt van de gast zijn lijn (het id van de relatie in de lijndata, die
// bij elke speler dezelfde is), de richting, of hij live is en hoe oud zijn plek is. De kaart en de minikaart van de gast
// (busmap.js) tekenen daarmee dezelfde Live- en Rooster-bussen als de host ziet.
import { voertuigId } from './coopworld.js';

export const BUS_RADIUS = 900;     // m rond de gast (zoals de live-laag van de kaart)
export const MAX_BUSSEN = 8;
const BYTES = 8;                   // id u16, lijn u32, vlaggen u8, leeftijd u8
const F_VOORUIT = 1, F_LIVE = 2;

// De bussen van de host bij de gasten (bij: [{ x, y }]): { id, lijn, dir, live, leeftijd }, dichtstbij eerst, begrensd.
// live: de bus volgt een echte bus (liveId) en de bron weet nog waar die is (positie). Alleen bussen met een lijn.
export function verzamelBussen(world, bij, bron = null, radius = BUS_RADIUS) {
  const uit = [];
  for (const v of (world && world.vehicles) || []) {
    if (!v || !v.isBus || v.wrecked || !Number.isFinite(v.x)) continue;
    const r = v.busRun || v.rideLine;
    const lijn = r && r.line && r.line.id;
    if (!Number.isInteger(lijn) || lijn < 0 || lijn > 0xffffffff || !r.dir) continue;
    const id = voertuigId(v, 0); if (id == null) continue;
    let d = Infinity;
    for (const b of bij || []) d = Math.min(d, Math.hypot(v.x - b.x, v.y - b.y));
    if (d > radius) continue;
    let live = false, leeftijd = 0;
    if (v.liveId != null && bron && typeof bron.positie === 'function') {
      try { const p = bron.positie(v.liveId); if (p) { live = true; leeftijd = p.leeftijd || 0; } } catch (e) { live = false; }
    }
    uit.push({ d, id, lijn, dir: r.dir > 0 ? 1 : -1, live, leeftijd });
  }
  return uit.sort((a, b) => a.d - b.d).slice(0, MAX_BUSSEN).map(({ d, ...b }) => b);
}

export function codeerBussen(lijst) {
  const l = (lijst || []).slice(0, MAX_BUSSEN);
  const b = new Uint8Array(1 + l.length * BYTES), v = new DataView(b.buffer);
  v.setUint8(0, l.length);
  l.forEach((q, i) => {
    const o = 1 + i * BYTES;
    v.setUint16(o, q.id & 0xffff);
    v.setUint32(o + 2, q.lijn >>> 0);
    v.setUint8(o + 6, (q.dir > 0 ? F_VOORUIT : 0) | (q.live ? F_LIVE : 0));
    v.setUint8(o + 7, Math.max(0, Math.min(255, Math.round(q.leeftijd || 0))));
  });
  return b;
}

// -> Map id -> { lijn, dir, live, leeftijd }, of null bij een kapot stukje
export function leesBussen(b) {
  if (!(b instanceof Uint8Array) || b.length < 1) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint8(0);
  if (n > MAX_BUSSEN || b.length !== 1 + n * BYTES) return null;
  const uit = new Map();
  for (let i = 0; i < n; i++) {
    const o = 1 + i * BYTES, f = v.getUint8(o + 6);
    uit.set(v.getUint16(o), { lijn: v.getUint32(o + 2), dir: f & F_VOORUIT ? 1 : -1, live: !!(f & F_LIVE), leeftijd: v.getUint8(o + 7) });
  }
  return uit;
}

// De bussen van de host op de kaart van de gast: [{ x, y, angle, line, dir, live, leeftijd, d }] uit de voertuigen van de snapshot
// (world.coopHost.voertuigen, vloeiend geïnterpoleerd) en het stukje hierboven. lines: de lijnen van het spel (getBusLines).
export function gastBussen(voertuigen, kaart, lines, px, py, reach = BUS_RADIUS) {
  if (!kaart || !kaart.size || !lines || !lines.length) return [];
  const perId = new Map();
  for (const l of lines) if (l && Number.isInteger(l.id)) perId.set(l.id, l);
  const uit = [];
  for (const v of voertuigen || []) {
    const b = v && kaart.get(v.id);
    if (!b || !Number.isFinite(v.x)) continue;
    const line = perId.get(b.lijn);
    if (!line) continue;
    const d = Math.hypot(v.x - px, v.y - py);
    if (d > reach) continue;
    uit.push({ x: v.x, y: v.y, angle: v.angle || 0, line, dir: b.dir, live: b.live, leeftijd: b.leeftijd, d });
  }
  return uit.sort((a, b) => a.d - b.d);
}
