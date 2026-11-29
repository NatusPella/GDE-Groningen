// Een menselijk-achtige piloot voor de heli-tests: ziet de afstand met ruis, reageert met vertraging en laat soms een toets te vroeg los.
// Hij gebruikt dezelfde stuurlogica als de debug-autopilot (heliplan.js pilotKeys) op wat hij waarneemt, dus alleen de menselijke
// onnauwkeurigheid is nieuw. Pure helper voor scripts/heli_hover_test.mjs en scripts/heli_waypoints_audit.mjs.
import './../node3d.mjs';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// profiel: { delay (s), posNoise (m), velNoise (m/s), lapse (kans per beslissing dat een toets wegvalt), wind (m/s2, stoot op de heli) }
export const PROFIELEN = {
  gewoon: { delay: 0.35, posNoise: 4, velNoise: 1.2, lapse: 0.1, wind: 0.8, decideEvery: 0.15 },
  onhandig: { delay: 0.5, posNoise: 7, velNoise: 2, lapse: 0.2, wind: 1.5, decideEvery: 0.25 },
  stuntelaar: { delay: 0.6, posNoise: 10, velNoise: 3, lapse: 0.3, wind: 2.5, decideEvery: 0.3 },
};

export function makePilot(P, profiel, rand) {
  const q = [];
  let held = new Set(), nextAt = 0;
  return {
    // geeft de toetsen die nu vastgehouden worden (met vertraging)
    keys(v, tgt, mode, t) {
      if (t >= nextAt) {
        nextAt = t + profiel.decideEvery;
        const n = () => (rand() + rand() + rand() - 1.5) * 0.8;
        const seen = { ...v, x: v.x + n() * profiel.posNoise, y: v.y + n() * profiel.posNoise, vx: (v.vx || 0) + n() * profiel.velNoise, vy: (v.vy || 0) + n() * profiel.velNoise, z: v.z + n() * 1.5, angle: v.angle };
        const k = P.pilotKeys(seen, tgt, mode);
        for (const key of [...k]) if (rand() < profiel.lapse) k.delete(key);
        q.push({ at: t + profiel.delay, k });
      }
      while (q.length && q[0].at <= t) held = q.shift().k;
      return held;
    },
  };
}
