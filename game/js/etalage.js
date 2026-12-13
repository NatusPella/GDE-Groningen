// De etalageruit die breekt (golf10, pakket 4): elke grote ruit van een winkelpui is een prop `ruit` (klasse M, glas). Een kogel of een
// voertuig vanaf 5 m/s breekt hem: er spat glas (breakables.js burst 'glass') en op de plek van de ruit komt een gebroken rand met een donker
// gat (etalage3d.js). Na 180 s (RESPAWN_AFTER in breakables.js, als niemand dichtbij is) is hij heel.
// Deze module is puur (geen THREE, geen DOM): welke ruiten van een pui meedoen, waar ze staan en hoe de gebroken rand eruitziet.
// Samen spelen: de ruiten komen uit de gebouwdata (b.entrance.windows) en zijn voor elke speler gelijk; de sleutel is `ruit@x10,y10`
// (de gewone propsleutel), dus een gast breekt hem lokaal op bericht van de host en wie later aansluit krijgt hem in de lijst van kapotte sleutels.

export const RUIT_BREAK_SPEED = 5;   // m/s: vanaf hier breekt een voertuig de ruit (ook in impactclasses.js)
export const RUIT_MIN_W = 0.8;       // smaller is een deurruit of kozijn: geen etalage
export const RUIT_MIN_H = 0.8;
export const RUIT_MIN_Y0 = 0.3;      // de lage ruit van de deur zelf (y0 0,05) telt niet
export const RUIT_OFFSET = 0.25;     // m voor de gevel: de botser staat daar, zodat de auto hem raakt vóór de muur
export const RUIT_GAP_OFFSET = 0.075; // m voor de gevel: het gat ligt net voor het glas van de pui (0,055)

// Welke ruiten van een pui zijn etalage? `entrance` is b.entrance (models3d_buildings.js); alleen een winkelpui telt.
export function etalagePanes(entrance) {
  if (!entrance || !entrance.shop || !Array.isArray(entrance.windows)) return [];
  return entrance.windows.filter((p) => p && p.w >= RUIT_MIN_W && (p.y1 - p.y0) >= RUIT_MIN_H && p.y0 >= RUIT_MIN_Y0);
}

// De plek van een ruit in de wereld: botserpunt (x, y), hoek van de lengterichting (angle, zoals breakables.js 'half' hem gebruikt), de
// uitwaartse normaal (nx, ny) en het midden van het glas (gx, gy, gz boven de stoep).
export function ruitPlace(entrance, pane) {
  const e = entrance;
  const px = e.ax + e.tx * pane.c, py = e.ay + e.ty * pane.c;
  const angle = Math.atan2(-e.nx, e.ny); // lengterichting dwars op de normaal; lokaal +X loopt langs de gevel
  return {
    x: px + e.nx * RUIT_OFFSET, y: py + e.ny * RUIT_OFFSET, half: pane.w / 2, angle,
    nx: e.nx, ny: e.ny, gx: px + e.nx * RUIT_GAP_OFFSET, gy: py + e.ny * RUIT_GAP_OFFSET, gz: (pane.y0 + pane.y1) / 2,
    w: pane.w, h: pane.y1 - pane.y0,
  };
}

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// De gebroken rand van een ruit van w bij h meter, uit de sleutel (dus voor elke speler gelijk): een onregelmatig gat met een rand van
// glasspitsen langs het kozijn. Lokale coördinaten (u langs de gevel, v omhoog, midden op 0,0). Geeft { gap: [[u,v]...], spikes: [[[u,v],[u,v],[u,v]]...] }.
export function ruitBreuk(key, w, h) {
  const r = rng(hash(String(key)));
  const n = 9 + Math.floor(r() * 4);
  const hw = w / 2 - 0.04, hh = h / 2 - 0.04;
  const gap = [];
  const cx = (r() - 0.5) * w * 0.2, cy = (r() - 0.5) * h * 0.2; // het gat zit niet precies in het midden
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.3;
    const k = 0.62 + r() * 0.34; // 62 tot 96% van de ruit
    gap.push([Math.max(-hw, Math.min(hw, cx + Math.cos(a) * hw * k)), Math.max(-hh, Math.min(hh, cy + Math.sin(a) * hh * k))]);
  }
  const spikes = [];
  for (let i = 0; i < n; i++) {
    const p = gap[i], q = gap[(i + 1) % n];
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    const len = 0.12 + r() * 0.22; // de punt wijst het gat in
    const dx = cx - mx, dy = cy - my, d = Math.hypot(dx, dy) || 1;
    spikes.push([p, q, [mx + (dx / d) * len, my + (dy / d) * len]]);
  }
  return { gap, spikes };
}
