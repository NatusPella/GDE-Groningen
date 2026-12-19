// Samen spelen (#1565, #1638, #1690): the session board per activity. Who plays what, grouped by what they do: a story group or a
// shared job, an activity (fishing, the carillon, the farm), driving around, or their own story on foot. Built on samenoverzicht.js
// (wieSpeeltWat: player -> group -> mission) and, when it exists, the story-group registry of the parallel stories (storygroups.js on
// branch v077-b-scene; read duck-typed here: { order, groups: { id: { members, label } } }). The one who opened the session is only the
// network node: no place at the top and no right (ADR 0069).
// Also the public 'busy with' category for the open session list (net/serverlijst.js, field b): one word from a fixed list, no names,
// no places, and only when the session's opener switches it on (default off).
// Pure: no DOM, no network (scripts/sessionboard_test.mjs).
import { wieSpeeltWat } from './samenoverzicht.js';
import { BEZIG_NAAM } from './coopbezig.js';
import { schoonBezig } from './net/serverlijst.js'; // the fixed list of public words (BEZIG_PUBLIEK)

// The groups of the story-group registry (storygroups.js createRegistry) in the shape wieSpeeltWat reads. A group of one is someone's
// own story: that stays out of the groups, so the board shows him under his own activity.
export function groupsFromRegistry(reg) {
  if (!reg || !Array.isArray(reg.order) || !reg.groups) return [];
  const out = [];
  for (const id of reg.order) {
    const g = reg.groups[id];
    if (!g || !Array.isArray(g.members) || g.members.length < 2) continue;
    out.push({ id: String(id), label: typeof g.label === 'string' ? g.label : '', leider: null, deelnemers: g.members.filter((s) => Number.isInteger(s)) });
  }
  return out;
}

// What a player does, as a category (for the board and the public word): 'samen' in a group, 'activiteit' when busy with an activity,
// 'rijden' at the wheel or in a vehicle, 'neer' when down, 'weg' when the connection is gone, otherwise 'verhaal' (his own story).
export function activityOf(row, busy = null) {
  if (!row) return 'verhaal';
  if (row.verbinding === 'lost') return 'weg';
  if (busy && BEZIG_NAAM[busy]) return 'activiteit';
  const doet = String(row.doet || '');
  if (/neer|flauw/i.test(doet)) return 'neer';
  if (/stuur|voertuig|rijdt/i.test(doet)) return 'rijden';
  return 'verhaal';
}

export const BOARD_LABEL = { samen: 'Samen', activiteit: 'Activiteit', rijden: 'Onderweg', verhaal: 'Eigen verhaal', neer: 'Even neer', weg: 'Verbinding kwijt' };
const BOARD_ORDER = ['samen', 'activiteit', 'rijden', 'verhaal', 'neer', 'weg'];

// rows: spelersRijen() (coopspelers.js); groups: groepenVoor() or groupsFromRegistry(); busy: { slot: activityId } (coopbezig.js world.coopBezigVan);
// node: the slot of the session opener. Returns { blocks: [{ kind, label, title, members: [{ slot, naam, kleur, vorm, jij, aanduiding }] }], lines }.
export function sessionBoard({ rows = [], groups = [], busy = {}, node = 0 } = {}) {
  const o = wieSpeeltWat({ rijen: rows, groepen: groups, knooppunt: node });
  const blocks = [];
  for (const g of o.groepen) blocks.push({ kind: 'samen', label: g.label || BOARD_LABEL.samen, title: g.label ? `${BOARD_LABEL.samen}: ${g.label}` : g.kop, members: g.leden });
  // the others per activity: one block per activity id (two fishers share a block), then per category
  const byKey = new Map();
  for (const e of o.eigen) {
    const row = rows.find((r) => r.slot === e.slot) || e;
    const a = busy && busy[e.slot] ? (typeof busy[e.slot] === 'string' ? busy[e.slot] : busy[e.slot].a) : null;
    const kind = activityOf(row, a);
    const key = kind === 'activiteit' ? `activiteit:${a}` : kind;
    if (!byKey.has(key)) byKey.set(key, { kind, label: kind === 'activiteit' ? BEZIG_NAAM[a] : BOARD_LABEL[kind], title: kind === 'activiteit' ? `${BOARD_LABEL.activiteit}: ${BEZIG_NAAM[a]}` : BOARD_LABEL[kind], members: [] });
    byKey.get(key).members.push({ slot: e.slot, naam: e.naam, kleur: e.kleur, vorm: e.vorm, jij: e.jij, aanduiding: e.aanduiding });
  }
  const rest = [...byKey.values()].sort((a, b) => BOARD_ORDER.indexOf(a.kind) - BOARD_ORDER.indexOf(b.kind) || String(a.label).localeCompare(String(b.label), 'nl'));
  blocks.push(...rest);
  const lines = blocks.map((b) => `${b.title}: ${b.members.map((m) => m.naam).join(', ')}`);
  return { blocks, lines, players: rows.length };
}

// The short activity of one player for a map marker (#1638): his group, else his activity, else the category. rows: world.coopSpelers.
export function activityLabel(row, busy = null) {
  if (!row) return '';
  if (row.groep) return String(row.groep).slice(0, 32);
  const a = busy && (typeof busy === 'string' ? busy : busy.a);
  if (a && BEZIG_NAAM[a]) return BEZIG_NAAM[a];
  return BOARD_LABEL[activityOf(row, null)];
}
export function activityLabelFor(world, slot) {
  const row = world && Array.isArray(world.coopSpelers) ? world.coopSpelers.find((r) => r.slot === slot) : null;
  return row ? activityLabel(row, world.coopBezigVan ? world.coopBezigVan[slot] : null) : '';
}

// The public 'busy with' word for the open session list (opt-in of the opener, default off; proposal ADR 0077, needs the owner's
// amendment of constitution 4 before the lobby sends it). One word from BEZIG_PUBLIEK (net/serverlijst.js), nothing else: no names,
// no places, no mission names (those can carry a real place, and a group label is player-made).
export function publicBusy(board) {
  if (!board || !board.blocks || !board.blocks.length) return null;
  const count = { samen: 0, activiteit: 0, rijden: 0, verhaal: 0 };
  for (const b of board.blocks) if (b.kind in count) count[b.kind] += b.members.length;
  const total = Object.values(count).reduce((a, b) => a + b, 0);
  if (!total) return null;
  const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  if (top[1] / total < 0.6) return 'gemengd';
  return schoonBezig({ samen: 'samen', activiteit: 'activiteiten', rijden: 'vrij', verhaal: 'verhaal' }[top[0]]);
}
