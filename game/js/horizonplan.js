// Horizon-impostors (#1320): de verre bebouwing als een paar blokken per plaats, in één lading. Puur en zonder three.js, zodat
// scripts/horizon_test.mjs de regels zonder browser keurt; horizon3d.js tekent het resultaat.
// Een plaats uit de provinciegegevens (worldplaces.js: { kind, x, y, pop }) wordt een wolk blokken in zijn bebouwde kom, met bij dorp en
// stad een toren (de kerk): genoeg voor een herkenbare dorpsrand aan de horizon op 2 tot 10 km. Alles is deterministisch per plaats.
export const HORIZON_NEAR_M = 2000;   // dichterbij tekent het spel de echte wereld (verre laag, landmarks)
export const HORIZON_FAR_M = 10000;   // verder is er niets meer (de zichtlijn eindigt in de nevel)
export const HORIZON_FADE_NEAR_M = 200; // de dither-overgang rond HORIZON_NEAR_M (hysterese < 100 m aan elke kant)
export const HORIZON_FADE_FAR_M = 700;
export const HORIZON_MAX_BOXES = 160;

const DEFAULT_R = { city: 2600, town: 700, village: 380, hamlet: 150, industrial: 600 };
const HEIGHT = { city: [10, 30], town: [8, 17], village: [6, 11], hamlet: [5, 8], industrial: [9, 16] };
const BRICK = [[0.52, 0.27, 0.2], [0.58, 0.32, 0.23], [0.45, 0.24, 0.19], [0.66, 0.5, 0.36], [0.74, 0.7, 0.6], [0.4, 0.4, 0.43]];

const hash = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Hoeveel blokken een plaats krijgt.
export function boxCount(kind, r) {
  const per = kind === 'city' ? 22 : kind === 'town' ? 24 : kind === 'industrial' ? 90 : 28;
  return Math.max(3, Math.min(HORIZON_MAX_BOXES, Math.round(r / per)));
}

// places: [{ kind, x, y, pop, r? }]. Geeft { n, pos, scale, col }: per blok de plaats op de grond (x, 0, y), de afmeting (breedte, hoogte, diepte)
// en de kleur. Plaatsen met een onbekende soort of zonder positie vallen af.
export function planHorizon(places) {
  const list = [];
  (places || []).forEach((p, pi) => {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !DEFAULT_R[p.kind]) return;
    const r = Number.isFinite(p.r) && p.r > 0 ? p.r : DEFAULT_R[p.kind];
    const n = boxCount(p.kind, r), H = HEIGHT[p.kind];
    for (let i = 0; i < n; i++) {
      const a = i * 2.399963 + hash(pi, i) * 0.8, d = r * Math.sqrt((i + 0.5) / n) * (0.85 + hash(pi, i + 91) * 0.3);
      const w = 22 + hash(pi, i + 7) * (p.kind === 'industrial' ? 120 : 50), dd = 18 + hash(pi, i + 13) * (p.kind === 'industrial' ? 90 : 40);
      const h = H[0] + hash(pi, i + 29) * (H[1] - H[0]);
      list.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, w, h, d: dd, c: BRICK[Math.floor(hash(pi, i + 53) * BRICK.length)] });
    }
    if (p.kind === 'village' || p.kind === 'town' || p.kind === 'city') list.push({ x: p.x, y: p.y, w: 7, h: p.kind === 'village' ? 24 : 34, d: 7, c: BRICK[3] }); // de kerktoren
  });
  const n = list.length, pos = new Float32Array(n * 3), scale = new Float32Array(n * 3), col = new Float32Array(n * 3);
  list.forEach((b, i) => { pos.set([b.x, 0, b.y], i * 3); scale.set([b.w, b.h, b.d], i * 3); col.set(b.c, i * 3); });
  return { n, pos, scale, col };
}

// De zichtbaarheid van een blok op afstand d (m): 0 tot 1, met een zachte rand binnen en buiten (dither in de shader).
export function horizonVisibility(d) {
  if (!Number.isFinite(d)) return 0;
  const a = Math.min(1, Math.max(0, (d - (HORIZON_NEAR_M - HORIZON_FADE_NEAR_M / 2)) / HORIZON_FADE_NEAR_M));
  const b = Math.min(1, Math.max(0, (HORIZON_FAR_M - d) / HORIZON_FADE_FAR_M));
  return a * b;
}
// De nevel over een blok op afstand d: dichtbij al flink, ver bijna weg in de lucht.
export function horizonHaze(d) {
  const t = Math.min(1, Math.max(0, (d - HORIZON_NEAR_M) / (HORIZON_FAR_M - HORIZON_NEAR_M)));
  return 0.45 + 0.4 * t;
}
