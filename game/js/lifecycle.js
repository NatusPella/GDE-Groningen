// One register for "everything back to rest" (audit state machines 13-12, docs/STATEMACHINE-FIXES-13-12.md).
// Loading a save (savegame.js applySaveRaw), "Vastgelopen" (safety.js releaseAll), a respawn (world.js respawnPlayer) and
// the end of a session (coopnet.js endCoop) each had a hand-written list of what to stop; what one list had, another
// lacked (the balloon, a mugging, the choice panel). A module now registers its own reset next to its own state:
//   onReset('load', 'muggings', (world) => resetMuggings(world));
// and the four places call runReset(kind, world). Pure: no DOM, no imports, so every module can import it without a cycle.
// Samen spelen: a reset runs on this device only and touches this player's own state; 'sessionEnd' is the one kind that
// belongs to the session and runs for the host and for every guest when their own session ends.

export const RESET_KINDS = Object.freeze(['load', 'respawn', 'sessionEnd', 'stuck']);

const registry = new Map(RESET_KINDS.map((k) => [k, new Map()]));

function kindsOf(kind) {
  const list = Array.isArray(kind) ? kind : [kind];
  for (const k of list) if (!registry.has(k)) throw new Error(`lifecycle: unknown reset kind '${k}'`);
  return list;
}

// Registers `fn(world, info)` under `name` for one kind or a list of kinds. A second registration under the same name
// replaces the first (a module that is initialised twice keeps one entry). Returns a function that removes it again.
export function onReset(kind, name, fn) {
  if (typeof name !== 'string' || !name) throw new Error('lifecycle: a reset needs a name');
  if (typeof fn !== 'function') throw new Error(`lifecycle: reset '${name}' needs a function`);
  const kinds = kindsOf(kind);
  for (const k of kinds) registry.get(k).set(name, fn);
  return () => { for (const k of kinds) if (registry.get(k).get(name) === fn) registry.get(k).delete(name); };
}

// Runs every reset of this kind, in the order of registration, each in its own try/catch: one failing module never
// stops the others. Returns { ran, failed } with the names; `log(name, err, kind)` gets each failure.
export function runReset(kind, world, info = null, log = defaultLog) {
  const [k] = kindsOf(kind);
  const ran = [], failed = [];
  for (const [name, fn] of [...registry.get(k)]) {
    try { fn(world, info); ran.push(name); } catch (e) { failed.push(name); if (log) { try { log(name, e, k); } catch (er) { /* the log itself may not stop a reset */ if (typeof console !== 'undefined' && console.warn) console.warn(`[lifecycle] log for '${name}' failed`, er); } } }
  }
  return { ran, failed };
}

function defaultLog(name, err, kind) {
  if (typeof console !== 'undefined' && console.error) console.error(`[lifecycle] reset '${name}' (${kind})`, err);
}

// The names registered for a kind (tests, the dev checker).
export const resetNames = (kind) => [...registry.get(kindsOf(kind)[0]).keys()];
