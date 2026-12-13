// Eén 'MISLUKT: ...'-regel voor de step summary van beeld.yml, uit <map>/uitslag.json (door run_scenes.mjs geschreven).
//   node scripts/beeld/mislukt.mjs <map met uitslag.json>
// Drukt niets af als alles in beeld is. Pure kern: mislukt() (getest door scripts/beeld_test.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function mislukt(uitslag) {
  if (!uitslag) return 'MISLUKT: geen uitslag.json, Electron kwam niet tot een beeld (zie run.log)';
  const delen = [...(uitslag.mist || []).map((x) => `${x} ontbreekt`), ...(uitslag.faalde || [])];
  return delen.length ? `MISLUKT: ${delen.join('; ')}` : '';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  let u = null;
  try { u = JSON.parse(fs.readFileSync(path.join(process.argv[2] || '.', 'uitslag.json'), 'utf8')); } catch (e) { /* geen uitslag */ }
  const r = mislukt(u);
  if (r) console.log(r);
}
