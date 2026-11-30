// De Lite-naar-Flash-terugval van scripts/gemini_tts.py geldt voor een clip, niet voor de rest van de run (ADR 0019), en een dialectterugval wordt
// gelogd als 'nl' met de markering (AI-review 30-11). Draait het Python-testscript met een nepnetwerk; zonder Python wordt de test overgeslagen.
//   node scripts/gemini_tts_test.mjs
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const py = fileURLToPath(new URL('./gemini_tts_fallback_test.py', import.meta.url));
for (const exe of ['python', 'python3', 'py']) {
  const r = spawnSync(exe, ['-I', py, dir], { encoding: 'utf8' });
  if (r.error) continue;
  if (r.status !== 0) { console.log(`FAIL ${r.stderr || r.stdout}`); process.exit(1); }
  console.log(r.stdout.trim().replace('gemini_tts_test', 'gemini_tts_test'));
  process.exit(0);
}
console.log('SKIP gemini_tts_test: geen Python gevonden');
