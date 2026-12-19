// The system registry for the per-frame loops of main.js (#1652). A system declares itself once with a name, the loop it runs in
// ('frame' for frameBody, 'gameplay' for updateGameplay), its order, the modes it runs in ('host', 'guest', 'solo') and the systems
// it must come after; main.js binds the implementation (bindSystem) and runs a loop with runLoop. A new system that a guest needs
// is one declaration in framesystems.js plus one bind in main.js, instead of an edit in a 2,000-character line.
//
// Error handling per system keeps the old behaviour of the hand-written lines:
//   'guard'  through the frame guard of main.js (frameGuard.run(name, fn): counted per name, the frame goes on)
//   'warn'   try/catch with devWarn(scope) (counted per scope, also in production)
//   'throw'  no catch: an error stops the loop and goes to the caller's guard (updateGastLokaal, the weather)
//   { group, log | warn } one try around a group of systems in a row: an error skips the rest of that group and goes to
//            console.error(log, err) or devWarn(warn, err)
// Pure (no DOM, no three.js): scripts/coop/systemregistry_test.mjs and scripts/coop/gastlijst_test.mjs ask the registry directly.
import { devWarn } from './devwarn.js';

const MODES = new Set(['host', 'guest', 'solo']);
const LOOPS = new Set(['frame', 'gameplay']);
const SYSTEMS = [];
const byName = new Map();
const impl = new Map(); // name -> { run(world, dt), when(world) | null }
const dueCache = new Map(); // `${loop}:${mode}` -> sorted list
const unboundWarned = new Set();

const key = (loop, name) => `${loop}:${name}`;

export function registerSystem(def) {
  if (!def || typeof def.name !== 'string' || !def.name) throw new Error('systemregistry: a system needs a name');
  if (!LOOPS.has(def.loop)) throw new Error(`systemregistry: ${def.name}: unknown loop ${def.loop}`);
  if (!Number.isFinite(def.order)) throw new Error(`systemregistry: ${def.name}: order must be a number`);
  const modes = Array.isArray(def.modes) ? def.modes : [];
  if (!modes.length || modes.some((m) => !MODES.has(m))) throw new Error(`systemregistry: ${def.name}: modes must be host, guest or solo`);
  const k = key(def.loop, def.name);
  if (byName.has(k)) throw new Error(`systemregistry: ${def.name} is already registered in ${def.loop}`);
  const sys = Object.freeze({ name: def.name, loop: def.loop, order: def.order, modes: Object.freeze([...modes]), after: Object.freeze([...(def.after || [])]), errors: def.errors || 'warn', note: def.note || '' });
  SYSTEMS.push(sys);
  byName.set(k, sys);
  dueCache.clear();
  return sys;
}

// main.js binds the implementation; `when` (optional) skips the system for this frame without calling it (no guard entry)
export function bindSystem(loop, name, run, when = null) {
  if (!byName.has(key(loop, name))) throw new Error(`systemregistry: bind for unregistered system ${loop}:${name}`);
  if (typeof run !== 'function') throw new Error(`systemregistry: ${name}: run must be a function`);
  impl.set(key(loop, name), { run, when });
}

export const isBound = (loop, name) => impl.has(key(loop, name));

// The systems of one loop for one mode, in order (registration order on a tie).
export function systemsFor(loop, mode) {
  const k = `${loop}:${mode}`;
  let due = dueCache.get(k);
  if (!due) {
    due = SYSTEMS.map((s, i) => [s, i]).filter(([s]) => s.loop === loop && s.modes.includes(mode)).sort((a, b) => a[0].order - b[0].order || a[1] - b[1]).map(([s]) => s);
    dueCache.set(k, due);
  }
  return due;
}

export const systemNames = (loop, mode) => systemsFor(loop, mode).map((s) => s.name);
export const allSystems = () => SYSTEMS.slice();

// Every `after` must name a system of the same loop that runs earlier in every mode both share. Returns a list of problems.
export function checkRegistry() {
  const problems = [];
  for (const s of SYSTEMS) {
    for (const dep of s.after) {
      const d = byName.get(key(s.loop, dep));
      if (!d) { problems.push(`${s.name} comes after ${dep}, which is not registered in ${s.loop}`); continue; }
      for (const m of s.modes) {
        if (!d.modes.includes(m)) { problems.push(`${s.name} (${m}) comes after ${dep}, which does not run in ${m}`); continue; }
        const l = systemsFor(s.loop, m);
        if (l.indexOf(d) > l.indexOf(s)) problems.push(`${s.name} (${m}) runs before ${dep}`);
      }
    }
  }
  return problems;
}

// Run one loop for one mode. `guard(name, fn)` is the frame guard of main.js (needed for systems with errors: 'guard').
export function runLoop(loop, mode, world, dt, guard = null) {
  const due = systemsFor(loop, mode);
  let skipGroup = null;
  for (let i = 0; i < due.length; i++) {
    const s = due[i];
    const e = s.errors;
    const group = e && typeof e === 'object' ? e.group : null;
    if (skipGroup && group === skipGroup) continue;
    skipGroup = null;
    const b = impl.get(key(loop, s.name));
    if (!b) {
      if (!unboundWarned.has(s.name)) { unboundWarned.add(s.name); devWarn('systemregistry', new Error(`system ${loop}:${s.name} is registered but not bound`)); }
      continue;
    }
    if (b.when && !b.when(world)) continue;
    if (e === 'throw') b.run(world, dt);
    else if (e === 'guard' && guard) guard(s.name, () => b.run(world, dt));
    else if (group) {
      try { b.run(world, dt); } catch (err) {
        skipGroup = group;
        if (e.warn) devWarn(e.warn, err);
        else if (typeof console !== 'undefined') console.error(e.log || group, err);
      }
    } else {
      try { b.run(world, dt); } catch (err) { devWarn(e === 'guard' ? s.name : 'main', err); }
    }
  }
}

// tests only
export function _resetRegistryForTests() { SYSTEMS.length = 0; byName.clear(); impl.clear(); dueCache.clear(); unboundWarned.clear(); }
