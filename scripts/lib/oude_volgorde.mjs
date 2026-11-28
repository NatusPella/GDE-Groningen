// De oude volgorde van de stappen van vóór de hoofdstuklijn (28-11), voor de migratietests: game/js/storylegacy.js LEGACY_ORDER (de volgorde van de release ervoor,
// met o.a. N5 vóór K1, T2 achter A1 en vóór M11, V1 tot en met V3 achter J6, M04 en M06 achter M05, M07 en M08 daarachter, en J1 tussen M12 en M13).
// Stappen die er toen niet waren staan er ook in: de nieuwe stappen van H11 tot en met H16 en het slot op hun anker (LEGACY_ANCHOR), alle andere waar ze in STEPS stonden
// (direct achter hun voorganger in STEPS). Gebruik dit waar een test "een save van vóór de nieuwe volgorde" bouwt uit STEPS; filter de nieuwe stappen zelf weg.
import { LEGACY_ORDER, LEGACY_ANCHOR, legacyPos } from '../../game/js/storylegacy.js';

export function oudeVolgorde(steps) {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const out = LEGACY_ORDER.map((id) => byId.get(id)).filter(Boolean);
  const placed = new Set(out.map((s) => s.id));
  // de nieuwe stappen van H11 tot en met H16 en het slot: op hun anker in de oude volgorde
  for (const s of steps.filter((q) => LEGACY_ANCHOR[q.id] && ['h11', 'h12', 'h13', 'h14', 'h15', 'h16'].some((h) => q.id.startsWith(h + '-'))).sort((a, b) => legacyPos(a.id) - legacyPos(b.id))) {
    const p = legacyPos(s.id);
    let k = -1;
    out.forEach((q, i) => { if (legacyPos(q.id) != null && legacyPos(q.id) < p) k = i; });
    out.splice(k + 1, 0, s);
    placed.add(s.id);
  }
  // de overige nieuwe stappen (H1 tot en met H10, vervoer, water, lucht): direct achter hun voorganger in STEPS
  steps.forEach((s, i) => {
    if (placed.has(s.id)) return;
    let j = i - 1;
    while (j >= 0 && !placed.has(steps[j].id)) j--;
    const at = j < 0 ? 0 : out.findIndex((q) => q.id === steps[j].id) + 1;
    out.splice(at, 0, s);
    placed.add(s.id);
  });
  return out;
}
