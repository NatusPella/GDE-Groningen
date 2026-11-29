// De deeltjes van het voetbal (29-11): puur, geen DOM en geen THREE (scripts/footballfx_test.mjs). Stofwolkjes bij een sprint of glijpartij, grasflarden bij een tackle of schot, en
// confetti bij een doelpunt. Eén vaste pool in typed arrays: nooit meer deeltjes dan de cap van de kwaliteitsstand (footballquality.js), per soort een eigen cap, en een maximum aantal
// nieuwe deeltjes per frame. Een volle pool laat nieuwe deeltjes vallen in plaats van te groeien. footballfx3d.js tekent ze met één InstancedMesh.
// Samen spelen: lokaal beeld; elke machine laat zijn eigen deeltjes zien bij de gebeurtenissen die hij toch al ziet.
export const KINDS = ['dust', 'grass', 'confetti'];
export const MAX_EMIT_PER_FRAME = 6;
const GRAVITY = { dust: -0.4, grass: -9, confetti: -1.6 };
const DRAG = { dust: 2.2, grass: 0.4, confetti: 1.6 };

export function makeFx(q) {
  const cap = Math.max(0, q.fx | 0), per = { dust: Math.max(0, q.dust | 0), grass: Math.max(0, q.grass | 0), confetti: Math.max(0, q.confetti | 0) };
  const f = (k) => new Float32Array(Math.max(1, cap) * k);
  return { cap, per, n: 0, count: { dust: 0, grass: 0, confetti: 0 }, pos: f(3), vel: f(3), life: f(2), size: f(1), color: new Uint32Array(Math.max(1, cap)), kind: new Uint8Array(Math.max(1, cap)), seed: new Float32Array(Math.max(1, cap)), budget: MAX_EMIT_PER_FRAME, dropped: 0 };
}
export const beginFrame = (fx) => { fx.budget = MAX_EMIT_PER_FRAME; };

// Eén deeltje. Geeft false als de pool of de soort vol is of het frame-budget op is (dan valt het deeltje weg).
export function emit(fx, kind, x, y, z, vx, vy, vz, life, size, color, seed = 0, free = false) {
  const k = KINDS.indexOf(kind);
  if (k < 0 || fx.cap === 0 || fx.n >= fx.cap || fx.count[kind] >= fx.per[kind] || (!free && fx.budget <= 0)) { fx.dropped++; return false; }
  if (!free) fx.budget--;
  const i = fx.n++;
  fx.pos[i * 3] = x; fx.pos[i * 3 + 1] = y; fx.pos[i * 3 + 2] = z;
  fx.vel[i * 3] = vx; fx.vel[i * 3 + 1] = vy; fx.vel[i * 3 + 2] = vz;
  fx.life[i * 2] = life; fx.life[i * 2 + 1] = life; fx.size[i] = size; fx.color[i] = color >>> 0; fx.kind[i] = k; fx.seed[i] = seed;
  fx.count[kind]++;
  return true;
}
function remove(fx, i) {
  const last = fx.n - 1;
  fx.count[KINDS[fx.kind[i]]]--;
  if (i !== last) {
    for (let k = 0; k < 3; k++) { fx.pos[i * 3 + k] = fx.pos[last * 3 + k]; fx.vel[i * 3 + k] = fx.vel[last * 3 + k]; }
    fx.life[i * 2] = fx.life[last * 2]; fx.life[i * 2 + 1] = fx.life[last * 2 + 1]; fx.size[i] = fx.size[last]; fx.color[i] = fx.color[last]; fx.kind[i] = fx.kind[last]; fx.seed[i] = fx.seed[last];
  }
  fx.n--;
}
// De wereldruimte: y omhoog; de aanroeper geeft posities in wereldmaat. Deeltjes zakken niet door het gras (ground = hoogte van het gras).
export function stepFx(fx, dt, ground = 0) {
  for (let i = fx.n - 1; i >= 0; i--) {
    fx.life[i * 2] -= dt;
    if (fx.life[i * 2] <= 0) { remove(fx, i); continue; }
    const k = KINDS[fx.kind[i]], d = Math.max(0, 1 - DRAG[k] * dt);
    fx.vel[i * 3] *= d; fx.vel[i * 3 + 2] *= d; fx.vel[i * 3 + 1] = fx.vel[i * 3 + 1] * (k === 'grass' ? 1 : d) + GRAVITY[k] * dt;
    if (k === 'confetti') { const s = fx.seed[i], t = fx.life[i * 2]; fx.vel[i * 3] += Math.sin(t * 7 + s * 6.28) * 0.9 * dt; fx.vel[i * 3 + 2] += Math.cos(t * 6 + s * 6.28) * 0.9 * dt; }
    fx.pos[i * 3] += fx.vel[i * 3] * dt; fx.pos[i * 3 + 1] += fx.vel[i * 3 + 1] * dt; fx.pos[i * 3 + 2] += fx.vel[i * 3 + 2] * dt;
    if (fx.pos[i * 3 + 1] < ground + 0.02) { fx.pos[i * 3 + 1] = ground + 0.02; fx.vel[i * 3 + 1] = 0; if (k !== 'dust') { fx.vel[i * 3] *= 0.3; fx.vel[i * 3 + 2] *= 0.3; } }
  }
  return fx.n;
}

// --- de bronnen ---------------------------------------------------------------------------------------------------------------

// Een stofwolkje onder de voeten van een sprinter (speed in m/s); rng() geeft 0..1. Geeft het aantal uitgezonden deeltjes.
export function dustPuff(fx, rng, x, y, z, vx, vz, speed) {
  let n = 0;
  const m = speed > 8 ? 2 : 1;
  for (let i = 0; i < m; i++) if (emit(fx, 'dust', x + (rng() - 0.5) * 0.3, y + 0.05, z + (rng() - 0.5) * 0.3, -vx * 0.12 + (rng() - 0.5) * 0.5, 0.35 + rng() * 0.35, -vz * 0.12 + (rng() - 0.5) * 0.5, 0.55 + rng() * 0.35, 0.28 + rng() * 0.2, 0xcdbd96, rng())) n++;
  return n;
}
// Grasflarden bij een tackle, glijpartij of harde trap: ze spatten omhoog en vallen terug.
export function grassBurst(fx, rng, x, y, z, vx, vz, count = 5) {
  let n = 0;
  for (let i = 0; i < count; i++) if (emit(fx, 'grass', x + (rng() - 0.5) * 0.4, y + 0.08, z + (rng() - 0.5) * 0.4, vx * 0.25 + (rng() - 0.5) * 2.4, 1.6 + rng() * 2.2, vz * 0.25 + (rng() - 0.5) * 2.4, 0.5 + rng() * 0.4, 0.09 + rng() * 0.07, rng() < 0.4 ? 0x7b5a34 : 0x4f9a3f, rng())) n++;
  return n;
}
// Confetti bij een doelpunt: een wolk boven de plek in de kleuren van het team; het valt traag en dwarrelt. free: niet aan het frame-budget gebonden (één keer per doelpunt).
export function confettiBurst(fx, rng, x, y, z, colors, count = 60) {
  let n = 0;
  const cols = colors && colors.length ? colors : [0xffffff, 0xf4c430];
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, r = 1 + rng() * 3.5;
    if (emit(fx, 'confetti', x + Math.cos(a) * 0.5, y + 2.2 + rng() * 1.2, z + Math.sin(a) * 0.5, Math.cos(a) * r, 2.5 + rng() * 3, Math.sin(a) * r, 2.6 + rng() * 1.8, 0.1 + rng() * 0.06, cols[i % cols.length], rng(), true)) n++;
  }
  return n;
}
