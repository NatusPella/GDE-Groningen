// What this player really played last (Nu tab, "Laatst gespeeld"). The game keeps no date per activity, so this compares marks (story steps done,
// career points, the football standing): whatever grew since the last look moves to the front. Stored per device, never sent.
// Samen spelen: every player has their own list, from their own progress; nothing goes over the network.
import { devWarn } from './devwarn.js';
import { KEYS } from './storagekeys.js';

const RECENT_KEY = KEYS.recent;
const FIRST_ORDER = ['verhaal', 'landbouw', 'voetbal']; // a save from before this list: these first, then by points

/** Pure. prev: { marks, order } or null; marks: id -> number (0 = never played); active: the id of the game running now. */
function recentFrom(prev, marks, active = '') {
  const played = Object.keys(marks).filter((id) => marks[id] > 0);
  let order;
  if (!prev) {
    const rank = (id) => (FIRST_ORDER.includes(id) ? FIRST_ORDER.indexOf(id) : FIRST_ORDER.length);
    order = [...played].sort((a, b) => rank(a) - rank(b) || marks[b] - marks[a]);
  } else {
    const grown = played.filter((id) => marks[id] !== (prev.marks[id] || 0));
    order = [...grown, ...prev.order.filter((id) => !grown.includes(id))];
  }
  if (active) order = [active, ...order.filter((id) => id !== active)];
  return { marks: { ...(prev && prev.marks), ...marks }, order: order.slice(0, 12) };
}

export function trackRecent(marks, active = '', store = typeof localStorage === 'undefined' ? null : localStorage) {
  let prev = null;
  try {
    const d = JSON.parse((store && store.getItem(RECENT_KEY)) || 'null');
    if (d && d.marks && Array.isArray(d.order)) prev = d;
  } catch (e) {
    devWarn('recentplay', e);
  }
  const next = recentFrom(prev, marks, active);
  try {
    if (store) store.setItem(RECENT_KEY, JSON.stringify(next));
  } catch (e) {
    devWarn('recentplay', e);
  }
  return next.order;
}
