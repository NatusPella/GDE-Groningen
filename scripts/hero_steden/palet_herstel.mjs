// Herstelt de gevelkleur van gebouwen waarvan de beeldvergelijking (scripts/world/gebouw_beeldvergelijk.mjs, v077-x-herovergelijk) een afwijkend palet vond,
// uit de paletten van de Mapillary-beelden zelf (alleen kleurcodes, geen beelden). Alleen gebouwen zonder handgeschreven uiterlijk (bron 'geschat').
// Per gebouw: de middentonen (L 30..75) met voldoende chroma uit alle beelden, de zwaarste cluster wordt de gevelkleur.
//   node scripts/hero_steden/palet_herstel.mjs [--score=data/cache/gebouwvergelijk/score.json]
import fs from 'node:fs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const score = JSON.parse(fs.readFileSync(arg('score', 'data/cache/gebouwvergelijk/score.json'), 'utf8'));
const hand = new Set(fs.readFileSync(new URL('../../game/js/landmarks/herosteden_look.js', import.meta.url), 'utf8').match(/^  (\w+): \{ bron: '(?!geschat)/gm)?.map((l) => l.trim().split(':')[0]) || []);
const lab2hex = (L, a, b) => {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200, f = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const X = 0.95047 * f(fx), Y = f(fy), Z = 1.08883 * f(fz);
  const lin = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
  const g = (v) => Math.max(0, Math.min(255, Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055))));
  return (g(lin[0]) << 16) | (g(lin[1]) << 8) | g(lin[2]);
};
const out = {};
for (const [k, s] of Object.entries(score)) {
  if (!k.startsWith('steden') || !(s.suspects || []).includes('palet te anders')) continue;
  const slug = s.name.replace(/^steden:/, '');
  if (hand.has(slug)) continue;
  const cl = [];
  for (const b of s.beelden || []) for (const c of (b.palet && b.palet.foto) || []) { const [L, a, bb] = c.lab; /* no foliage (green), no sky, no shadow */ if (L > 30 && L < 75 && a > -5 && Math.hypot(a, bb) >= 6) cl.push({ w: c.w, L, a, b: bb }); }
  if (!cl.length) continue;
  cl.sort((p, q) => q.w - p.w);
  const top = cl.slice(0, 3), W = top.reduce((t, c) => t + c.w, 0);
  const L = top.reduce((t, c) => t + c.L * c.w, 0) / W, a = top.reduce((t, c) => t + c.a * c.w, 0) / W, b = top.reduce((t, c) => t + c.b * c.w, 0) / W;
  out[slug] = { wall: lab2hex(Math.max(38, Math.min(72, L)), a, b), group: a > 8 ? 1 : 0, n: (s.beelden || []).length };
}
const body = Object.entries(out).map(([k, v]) => `  ${k}: { wall: 0x${v.wall.toString(16).padStart(6, '0')}, group: ${v.group}, bron: 'mapillary-palet (automatisch, ${v.n} beelden)' },`).join('\n');
fs.writeFileSync(new URL('../../game/js/landmarks/herosteden_palet.js', import.meta.url), `// Hero-steden: gevelkleuren uit de paletten van Mapillary-beelden (alleen kleurcodes), voor gebouwen zonder handgeschreven uiterlijk waarvan de beeldvergelijking
// een afwijkend palet vond. GEGENEREERD door scripts/hero_steden/palet_herstel.mjs; een regel in herosteden_look.js wint.
export const PALET = {
${body}
};
`);
console.log(Object.keys(out).length, 'gebouwen hersteld uit het palet');
