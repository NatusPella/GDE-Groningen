// A small table-driven state machine (audit state machines 13-12, docs/STATEMACHINE-FIXES-13-12.md). Pure: no DOM, no
// world, no imports. The game has over 130 hand-written machines; the ones that hung all lacked the same thing: a way
// out when the other side (a guest, a session, a conversation) disappears. So here every non-final state must declare
// its way out: a time limit (`maxS` with `onTimeout`) or the explicit mark `waitsForPlayer` (the player can always act).
//
//   const def = { name: 'beroving', initial: 'rust',
//     states: { rust: { waitsForPlayer: true }, chase: { maxS: 30, onTimeout: 'rust', enter(ctx) {}, exit(ctx) {} } },
//     transitions: [['rust', 'snatch', 'chase'], ['chase', 'caught', 'rust'], ['*', 'reset', 'rust']] };
//   const m = defineMachine(def);
//   m.send('snatch', ctx) -> true | false;  m.tick(dt, ctx);  m.state;  m.since (seconds in this state)
//
// An unknown event is ignored and reported to `def.warn` (dev mode passes one); the game never stops on the helper.
// validateMachine(def) is the check for tests: every state reachable, every non-final state with a way out and a path
// back to the initial state. Samen spelen: a machine is local data; who owns it decides what goes over the net.

const RESET_EVENT = 'reset';

function table(def) {
  const by = new Map(); // state -> Map(event -> target)
  const any = new Map(); // '*' transitions
  for (const t of def.transitions || []) {
    if (!Array.isArray(t)) continue;
    const [from, event, to] = t;
    if (from === '*') { any.set(event, to); continue; }
    if (!by.has(from)) by.set(from, new Map());
    by.get(from).set(event, to);
  }
  return { by, any };
}

// Every problem in a definition, as readable strings; an empty list means the machine is sound.
export function validateMachine(def) {
  const out = [];
  if (!def || typeof def !== 'object') return ['geen definitie'];
  const name = def.name || '?';
  const states = def.states && typeof def.states === 'object' ? def.states : null;
  if (!states || !Object.keys(states).length) return [`${name}: geen toestanden`];
  const ids = Object.keys(states);
  if (!ids.includes(def.initial)) out.push(`${name}: initial state '${def.initial}' does not exist`);
  if (!Array.isArray(def.transitions)) out.push(`${name}: geen overgangstabel`);
  const seen = new Set();
  for (const t of def.transitions || []) {
    if (!Array.isArray(t) || t.length !== 3) { out.push(`${name}: a transition is not [from, event, to]`); continue; }
    const [from, event, to] = t;
    if (from !== '*' && !ids.includes(from)) out.push(`${name}: transition from unknown state '${from}'`);
    if (!ids.includes(to)) out.push(`${name}: transition '${event}' to unknown state '${to}'`);
    if (typeof event !== 'string' || !event) out.push(`${name}: a transition from '${from}' has no event`);
    const key = `${from}\u0000${event}`;
    if (seen.has(key)) out.push(`${name}: two transitions for '${event}' from '${from}'`);
    seen.add(key);
  }
  const { by, any } = table(def);
  // the edges out of a state: its own events, the '*' events and its timeout
  const next = (id) => {
    const s = states[id] || {};
    const to = new Set([...(by.get(id) ? by.get(id).values() : []), ...any.values()]);
    if (s.onTimeout !== undefined) to.add(s.onTimeout);
    return [...to].filter((x) => ids.includes(x));
  };
  for (const id of ids) {
    const s = states[id] || {};
    if (s.maxS !== undefined && !(Number.isFinite(s.maxS) && s.maxS > 0)) out.push(`${name}: state '${id}' heeft een maxS die geen positief getal is`);
    if (s.maxS !== undefined && !ids.includes(s.onTimeout)) out.push(`${name}: state '${id}' has a maxS without a valid onTimeout`);
    if (s.onTimeout !== undefined && s.maxS === undefined) out.push(`${name}: state '${id}' has an onTimeout without a maxS`);
    if (s.final) continue;
    // the way out: a time limit, or the player can always act
    if (s.maxS === undefined && !s.waitsForPlayer) out.push(`${name}: state '${id}' heeft geen uitweg (maxS met onTimeout, of waitsForPlayer)`);
    if (!next(id).some((x) => x !== id)) out.push(`${name}: state '${id}' has no transition to another state`);
  }
  const reach = (start) => {
    const got = new Set([start]);
    const todo = [start];
    while (todo.length) for (const x of next(todo.pop())) if (!got.has(x)) { got.add(x); todo.push(x); }
    return got;
  };
  if (ids.includes(def.initial)) {
    const fromStart = reach(def.initial);
    for (const id of ids) if (!fromStart.has(id)) out.push(`${name}: state '${id}' is unreachable`);
    // "everything back to rest": from every non-final state the initial state can be reached again
    for (const id of ids) if (!(states[id] || {}).final && id !== def.initial && fromStart.has(id) && !reach(id).has(def.initial)) out.push(`${name}: state '${id}' heeft geen weg terug naar '${def.initial}'`);
  }
  return out;
}

// The live machine. Throws on an unsound definition unless `def.unchecked` (a definition is code, not data from a save).
export function defineMachine(def) {
  if (!def || !def.unchecked) {
    const problems = validateMachine(def);
    if (problems.length) throw new Error('statemachine: ' + problems.join('; '));
  }
  const { by, any } = table(def);
  const states = def.states;
  const warn = typeof def.warn === 'function' ? def.warn : null;
  const m = {
    name: def.name || '',
    state: def.initial,
    since: 0,
    // the limit of the current state in seconds, or 0 without one
    get maxS() { return (states[m.state] && states[m.state].maxS) || 0; },
    is: (id) => m.state === id,
    can: (event) => !!((by.get(m.state) && by.get(m.state).has(event)) || any.has(event)),
    send(event, ctx) {
      const own = by.get(m.state);
      const to = own && own.has(event) ? own.get(event) : any.get(event);
      if (to === undefined) { if (warn) warn(`${m.name}: no transition '${event}' from '${m.state}'`); return false; }
      go(to, ctx, event);
      return true;
    },
    // Advances the clock of the current state; past its maxS the machine takes onTimeout. Returns true when it did.
    tick(dt, ctx) {
      if (!(dt > 0)) return false;
      m.since += dt;
      const s = states[m.state];
      if (!s || s.maxS === undefined || m.since <= s.maxS) return false;
      if (warn) warn(`${m.name}: state '${m.state}' passed its limit of ${s.maxS} s`);
      go(s.onTimeout, ctx, 'timeout');
      return true;
    },
    // Back to the initial state without an event (a loaded save); exit and enter still run.
    reset(ctx) { go(def.initial, ctx, RESET_EVENT); },
  };
  function go(to, ctx, event) {
    const from = m.state;
    const a = states[from], b = states[to];
    if (a && typeof a.exit === 'function') { try { a.exit(ctx, to, event); } catch (e) { if (warn) warn(`${m.name}: exit of '${from}' failed: ${e && e.message}`); } }
    m.state = to;
    m.since = 0;
    if (b && typeof b.enter === 'function') { try { b.enter(ctx, from, event); } catch (e) { if (warn) warn(`${m.name}: enter of '${to}' failed: ${e && e.message}`); } }
  }
  if (def.track) tracked.push(m);
  return m;
}

// The machines of the running game, for the invariant checker (invariants.js): a definition with `track: true` is listed.
const tracked = [];
export const trackedMachines = () => tracked;

// A machine longer in a state than its limit (the invariant checker; tick() normally prevents it).
export const overLimit = (m) => !!(m && m.maxS > 0 && m.since > m.maxS);
