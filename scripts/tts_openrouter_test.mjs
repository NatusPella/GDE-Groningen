// TTS via OpenRouter (besluit eigenaar 30-12, ADR 0019): het enige transport. Controleert zonder netwerk
// of sleutel dat de scripts geen andere route hebben, dat de modelkeuze blijft en dat de docs hetzelfde zeggen.
//   node scripts/tts_openrouter_test.mjs
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const ok = (c, m, extra = '') => {
  n++;
  if (!c) {
    console.log('FAIL ' + m + (extra ? ' (' + extra + ')' : ''));
    process.exitCode = 1;
  }
};

const tts = lees('scripts/gemini_tts.py');
const scripts = fs
  .readdirSync(path.join(ROOT, 'scripts'))
  .filter((f) => /^(gemini_tts|tts_\w+)\.(py|mjs)$/.test(f) && !f.endsWith('_test.mjs'));

// 1. één transport
for (const f of scripts) {
  const src = lees('scripts/' + f);
  ok(!/LITELLM|natuspella\.nl|\/v1beta\/interactions|TTS_PROVIDER/.test(src), `${f} kent geen andere route`);
  ok(!/generativelanguage\.googleapis\.com/.test(src), `${f} gaat niet rechtstreeks naar Google`);
  ok(!/sk-or-[A-Za-z0-9_-]{8,}/.test(src), `${f} bevat geen sleutelwaarde`);
}
const endpoints = [...tts.matchAll(/https:\/\/[^'"\s]+/g)].map((m) => m[0]);
ok(
  endpoints.length === 1 && endpoints[0] === 'https://openrouter.ai/api/v1/audio/speech',
  'één endpoint: de OpenRouter-spraakroute',
  endpoints.join(', '),
);
ok(/startswith\('OPENROUTER_API_KEY='\)/.test(tts), 'de sleutel komt uit .env, alleen de OpenRouter-regel');
ok(
  /'via': PROVIDER/.test(tts) && /'model': getattr\(_USED, 'model', None\) or CURRENT/.test(tts),
  'de herkomst per clip noemt route en model',
);

// 2. de documentatie zegt hetzelfde
ok(/OpenRouter is hun enige transport/.test(lees('AGENTS.md')), 'AGENTS.md noemt het transport');
ok(/OpenRouter/.test(lees('ARCHITECTURE.md')), 'ARCHITECTURE beschrijft de route');

// 3. de droogloop werkt zonder sleutel; configure weigert Flash en andere modellen (als Python er is)
const py = ['python', 'python3', 'py'].find((k) => spawnSync(k, ['--version']).status === 0);
if (!py) {
  console.log('SKIP  python ontbreekt: de droogloop is niet gedraaid');
} else {
  const r = spawnSync(py, ['scripts/tts_lines.py', '--dry-run'], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 16 << 20,
  });
  ok(
    r.status === 0,
    'tts_lines.py --dry-run slaagt zonder sleutel',
    ((r.stdout || '') + (r.stderr || '')).split('\n').slice(-3).join(' | '),
  );
  ok(/via openrouter/.test(r.stdout || ''), 'de droogloop noemt het transport');
  ok(/google\/gemini-3\.8-flash-lite-tts/.test(r.stdout || ''), 'de droogloop noemt het model');
  const probe = [
    'import sys; sys.path.insert(0, "scripts"); import gemini_tts as g',
    'def refused(m):',
    '    try: g.configure(model=m)',
    '    except SystemExit: return True',
    '    return False',
    'print("PROBE", refused("google/gemini-3.8-flash-tts"), refused("anthropic/claude"), refused("google/gemini-3.8-flash-lite-tts"))',
  ].join('\n');
  const p = spawnSync(py, ['-c', probe], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  ok(
    /PROBE True True False/.test(p.stdout || ''),
    'configure: Flash en andere modellen geweigerd, Lite toegestaan',
    ((p.stdout || '') + (p.stderr || '')).trim(),
  );
}

console.log(process.exitCode ? 'tts_openrouter_test: FAIL' : `tts_openrouter_test: ${n} controles ok`);
