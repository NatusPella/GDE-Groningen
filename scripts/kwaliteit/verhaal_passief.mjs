// De passief-telling van de verhaal-scorekaart (docs/kwaliteit-0.70/verhaal.md) per missie, met de regel uit scripts/lib/stagepassief.mjs:
// goto, hold, scene en board zijn passief, tenzij er een achtervolger, een klok, bewakers, modder, vuurwerk of breekbare lading aan hangt.
// Leest de defs die zonder kaart te bouwen zijn (akte 2, 4 en 6); akte 1, 3 en 5 en het nieuwe verhaal vragen een kaart (missions.js
// met de provincie) en staan er niet in. G17 (#1460).
//   node scripts/kwaliteit/verhaal_passief.mjs [--json]
import '../node3d.mjs';
import { tel } from '../lib/stagepassief.mjs';

const bronnen = [
  ['missions_akte2.js', async () => (await import('../../game/js/missions_akte2.js')).buildAkte2Defs()],
  ['missions_akte4.js', async () => (await import('../../game/js/missions_akte4.js')).buildAkte4Defs()],
  ['missions_akte6.js', async () => (await import('../../game/js/missions_akte6.js')).buildAkte6Defs()],
];
const rijen = [];
for (const [bestand, bouw] of bronnen) {
  let defs = [];
  try { defs = await bouw(); } catch (e) { console.log(`SKIP ${bestand}: ${e.message}`); continue; }
  for (const d of defs) if (Array.isArray(d.stages) && d.stages.length) rijen.push({ bestand, label: d.label || d.id || '?', ...tel(d) });
}
if (process.argv.includes('--json')) { console.log(JSON.stringify(rijen, null, 1)); process.exit(0); }
const pct = (x) => `${Math.round(x * 100)}%`;
let st = 0, pa = 0;
for (const r of rijen) {
  st += r.stages; pa += r.passief;
  const v = Object.entries(r.vlaggen).map(([k, n]) => `${k} ${n}`).join(', ');
  console.log(`${r.label.padEnd(28)} ${String(r.stages).padStart(3)} stappen, ${String(r.passief).padStart(3)} passief (${pct(r.aandeel)})${v ? `  actief door: ${v}` : ''}`);
}
console.log(`totaal: ${pa} van ${st} stappen passief (${st ? pct(pa / st) : '-'}) in ${rijen.length} missies`);
