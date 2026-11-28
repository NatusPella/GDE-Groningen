// Constitution 4 (geen echte persoonsgegevens): geen enkel bestand in de repo bevat een thuispad met een gebruikersnaam
// (C:/Users/<naam>, /Users/<naam>, /home/<naam>). Zelfde patroon als scripts/publish_check.mjs (HOME_PATH_RE); draait over alle
// gevolgde tekstbestanden (git ls-files), dus ook docs en scripts.   node scripts/repo_thuispad_test.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOME_PATH_RE } from './publish_check.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BINAIR = /\.(?:png|jpe?g|webp|gif|ico|icns|glb|gltf|bin|gdt|ogg|mp3|wav|mp4|webm|woff2?|ttf|otf|zip|gz|pdf|exe|dll|node)$/i;
const ls = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
if (ls.status !== 0) { console.log('SKIP geen git-index'); process.exit(0); }
const treffers = [];
let n = 0;
for (const f of ls.stdout.split('\0').filter(Boolean)) {
  if (BINAIR.test(f) || f.startsWith('game/world/')) continue;
  let tekst;
  try { tekst = readFileSync(join(ROOT, f), 'utf8'); } catch (e) { continue; }   // ontbreekt in de werkboom of niet te lezen
  n++;
  if (tekst.indexOf('\0') >= 0) continue;
  const regels = tekst.split('\n');
  for (let i = 0; i < regels.length; i++) if (regels[i].length < 4000 && HOME_PATH_RE.test(regels[i])) treffers.push(`${f}:${i + 1}`);
}
if (treffers.length) { console.log(`FAIL thuispad met gebruikersnaam in ${treffers.length} regels (constitution 4):\n  ` + treffers.slice(0, 30).join('\n  ')); process.exit(1); }
console.log(`repo_thuispad_test: ${n} tekstbestanden zonder thuispad met gebruikersnaam`);
