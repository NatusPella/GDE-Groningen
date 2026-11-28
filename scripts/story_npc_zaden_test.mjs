// Elk figuur van het NPC-register (game/js/missionstory.js) heeft een eigen zaad, zodat twee personages niet hetzelfde gezicht krijgen
// (AI-review 28-11). Bewust gelijk: eppo en trainer (dezelfde man, twee sleutels).   node scripts/story_npc_zaden_test.mjs
import './node3d.mjs';
const { NPC } = await import('../game/js/missionstory.js');
const SAME = [['eppo', 'trainer']];
const bySeed = new Map();
for (const [key, v] of Object.entries(NPC)) {
  if (!Number.isFinite(v.seed)) continue;
  (bySeed.get(v.seed) || bySeed.set(v.seed, []).get(v.seed)).push(key);
}
const bad = [...bySeed.entries()].filter(([, keys]) => keys.length > 1 && !SAME.some((p) => p.length === keys.length && p.every((k) => keys.includes(k))));
if (bad.length) { for (const [s, keys] of bad) console.log(`FAIL zaad ${s} gedeeld door ${keys.join(', ')}`); process.exit(1); }
console.log(`story_npc_zaden_test: ${bySeed.size} zaden, geen ongewenste dubbelen`);
