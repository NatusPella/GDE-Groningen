// Fixed-step clock and per-system cadence for the slow game systems (#1760, ADR 0095, docs/SIM-CADANS-21-12.md).
// Pure: no three.js, no DOM, no Math.random, so scripts/sim_cadans_test.mjs checks it directly.
//
// The clock turns frame time into whole steps of 1/hz s (60 Hz core). A system with a lower rate runs on every
// Nth step, with its own phase, so slow systems do not all land on the same frame. A system receives the sim time
// that passed since its previous run, so timers and rates inside it keep the same total as before.

const EPS = 1e-9;
const PHI = 0.6180339887498949; // golden ratio: successive phases spread evenly over the period

// stepsPerFrame is bounded by maxSteps; whatever is left over beyond that is dropped (no spiral of death).
export function createStepClock({ hz = 60, maxSteps = 5 } = {}) {
  const stepDt = 1 / hz;
  let acc = 0;
  const clock = {
    hz, stepDt, maxSteps, steps: 0, dropped: 0, alpha: 0,
    // returns the number of whole steps to run for this frame
    advance(dt) {
      acc += dt > 0 && Number.isFinite(dt) ? dt : 0;
      let n = Math.floor(acc / stepDt + EPS);
      clock.dropped = 0;
      if (n > maxSteps) { clock.dropped = n - maxSteps; n = maxSteps; acc = 0; } // too far behind: time is dropped, not caught up
      else acc = Math.max(0, acc - n * stepDt);
      clock.steps = n;
      clock.alpha = Math.min(1, acc / stepDt); // render interpolation factor between the last two steps
      return n;
    },
    reset() { acc = 0; clock.steps = 0; clock.dropped = 0; clock.alpha = 0; },
  };
  return clock;
}

// table: { systemName: rateHz }. A rate at or above the clock rate (or <= 0) means every step.
// tick(dt) returns an object { systemName: dtSeconds }, 0 for a system that is not due this frame. The object is reused.
export function createCadence(table, { hz = 60, maxSteps = 5, enabled = true } = {}) {
  const clock = createStepClock({ hz, maxSteps });
  const names = Object.keys(table);
  const period = names.map((n) => { const r = table[n]; return r > 0 && r < hz ? Math.max(1, Math.round(hz / r)) : 1; });
  const phase = names.map((_, i) => Math.floor(((i * PHI) % 1) * period[i]));
  const lastRun = names.map(() => 0); // step index of the previous run
  const out = {};
  for (const n of names) out[n] = 0;
  let step = 0;
  const cad = {
    clock, names, period, phase, enabled, out,
    tick(dt) {
      if (!cad.enabled) { for (const n of names) out[n] = dt > 0 ? dt : 0; return out; } // switch off: every frame, as before
      const n0 = clock.advance(dt);
      const from = step + 1;
      step += n0;
      for (let i = 0; i < names.length; i++) {
        let due = 0;
        if (n0 > 0) {
          const p = period[i];
          // the last step in [from, step] on which (s + phase) % p === 0
          for (let s = step; s >= from; s--) { if ((s + phase[i]) % p === 0) { due = s; break; } }
        }
        if (due) { out[names[i]] = (due - lastRun[i]) * clock.stepDt; lastRun[i] = due; } else out[names[i]] = 0;
      }
      return out;
    },
    // after a pause, a load or a time jump: nothing catches up
    reset() { clock.reset(); for (let i = 0; i < names.length; i++) { lastRun[i] = step; out[names[i]] = 0; } },
  };
  return cad;
}

// The cadence of the slow systems in updateGameplay (main.js). Only systems that read no input, take no clamp on dt
// and move nothing the camera follows. Order matters only for the phase spread.
export const SIM_RATES = {
  updateWeather: 30,
  updateGoal: 15,
  updateOnboarding: 15,
  updateWorldEvents: 10,
  updateClearZones: 10,
  updateEvenementen: 10,
  updateFlavour: 10,
  updateStationLife: 10,
  updateParcelAmbience: 10,
  updateLivingWorld: 10,
  updateSikkomFeed: 5,
  updatePhoneFeed: 5,
  updateCalendar: 5,
  updateCityDay: 5,
  updateRegioLeven: 5,
  updateAchievementTracker: 5,
  boerderijTijd: 5,
};
