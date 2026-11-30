// Elk figuur van het NPC-register (game/js/missionstory.js) heeft een eigen zaad, zodat twee personages niet hetzelfde gezicht krijgen
// (AI-review 28-11). Bewust gelijk: eppo en trainer (dezelfde man, twee sleutels).   node scripts/story_npc_zaden_test.mjs
import './node3d.mjs';
const { NPC } = await import('../game/js/missionstory.js');
const SAME = [['eppo', 'trainer']];
// Een sleutel twee keer in de objectliteral: de laatste wint zonder waarschuwing en de eerste definitie verdwijnt stil (joost en eppo, AI-review 30-11)
{
  const { readFileSync } = await import('node:fs');
  const bron = readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const blok = bron.slice(bron.indexOf('export const NPC = {'), bron.indexOf('\n};', bron.indexOf('export const NPC = {')));
  const gezien = new Set(), dubbel = [];
  for (const m of blok.matchAll(/^ {2}([A-Za-z_$][\w$]*): \{/gm)) { if (gezien.has(m[1])) dubbel.push(m[1]); gezien.add(m[1]); }
  if (dubbel.length) { console.log(`FAIL dubbele sleutel in NPC: ${dubbel.join(', ')}`); process.exit(1); }
  if (gezien.size < 50 || gezien.size !== Object.keys(NPC).length) { console.log(`FAIL NPC-sleutels in de bron (${gezien.size}) wijken af van het object (${Object.keys(NPC).length})`); process.exit(1); }
}
const bySeed = new Map();
for (const [key, v] of Object.entries(NPC)) {
  if (!Number.isFinite(v.seed)) continue;
  (bySeed.get(v.seed) || bySeed.set(v.seed, []).get(v.seed)).push(key);
}
const bad = [...bySeed.entries()].filter(([, keys]) => keys.length > 1 && !SAME.some((p) => p.length === keys.length && p.every((k) => keys.includes(k))));
if (bad.length) { for (const [s, keys] of bad) console.log(`FAIL zaad ${s} gedeeld door ${keys.join(', ')}`); process.exit(1); }
console.log(`story_npc_zaden_test: ${bySeed.size} zaden, geen ongewenste dubbelen`);
