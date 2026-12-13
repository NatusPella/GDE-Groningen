// TTS via de LiteLLM-gateway (#689): alle nieuwe opnames lopen via de gateway van de eigenaar.
// Deze test controleert de route zonder netwerk of sleutel: één transport, geen OpenRouter- of
// AI Studio-sleutel meer in de scripts, de droogloop noemt de gateway, en de documentatie zegt
// hetzelfde (historische clips blijven als OpenRouter-herkomst beschreven).
//   node scripts/tts_gateway_test.mjs
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const ok = (c, m, extra = '') => { n++; if (!c) { console.log('FAIL ' + m + (extra ? ' (' + extra + ')' : '')); process.exitCode = 1; } };

const tts = lees('scripts/gemini_tts.py');
const lines = lees('scripts/tts_lines.py');
const banter = lees('scripts/tts_banter.py');

// 1. één transport: de gateway
ok(/LITELLM_API_KEY/.test(tts), 'de TTS-module leest LITELLM_API_KEY');
ok(/LITELLM_BASE_URL/.test(tts) && /litellm\.natuspella\.nl/.test(tts), 'de gateway is instelbaar met een standaardadres');
ok(/\/v1beta\/interactions/.test(tts), 'de route is de native Interactions-route');
ok(/PROVIDER\s*=\s*os\.environ\.get\('TTS_PROVIDER',\s*'litellm'\)/.test(tts), 'litellm blijft de standaardroute (TTS_PROVIDER kiest een andere, #1370)');
ok(/'via': PROVIDER/.test(tts), 'de provenance per clip noemt de provider (via)');
ok(/'model': CURRENT/.test(tts), 'de provenance per clip noemt het model');
ok(/x-litellm-response-cost/.test(tts), 'de kosten komen uit de gateway als die ze terugmeldt');
ok(/ACCEPTED/.test(tts) && /FLASH/.test(tts), 'de modelkeuze en de Flash-weigering blijven (ADR 0019)');

// 2. geen oude transports meer
// OpenRouter is sinds 29-11 weer een route (ADR 0019), maar alleen in gemini_tts.py, alleen voor Lite
// en Flash als terugval; de sleutel komt uit .env en staat nooit als waarde in de repo.
for (const [naam, src] of [['gemini_tts.py', tts], ['tts_lines.py', lines], ['tts_banter.py', banter]]) {
  ok(!/generativelanguage\.googleapis\.com/.test(src), `${naam} gaat niet meer rechtstreeks naar Google AI Studio`);
  ok(!/sk-or-[A-Za-z0-9_-]{8,}/.test(src), `${naam} bevat geen sleutelwaarde`);
}
for (const [naam, src] of [['tts_lines.py', lines], ['tts_banter.py', banter]]) {
  ok(!/openrouter\.ai\/api/.test(src), `${naam} heeft geen eigen OpenRouter-endpoint (alleen gemini_tts.py)`);
}
ok(/PROVIDERS\s*=\s*\('litellm',\s*'openrouter'\)/.test(tts), 'de providers zijn precies litellm en openrouter');
ok(/name = 'OPENROUTER_API_KEY' if PROVIDER == 'openrouter'/.test(tts), 'de OpenRouter-sleutel komt alleen bij die provider uit .env');
const endpoints = [...tts.matchAll(/openrouter\.ai[^'"\s]*/g)].map((m) => m[0]);
ok(endpoints.length === 1 && endpoints[0] === 'openrouter.ai/api/v1/audio/speech', 'één OpenRouter-endpoint: de audio-speech-route', endpoints.join(', '));
const allow = (tts.match(/OPENROUTER_MODELS\s*=\s*\(([^)]*)\)/) || [])[1] || '';
const allowIds = [...allow.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
ok(JSON.stringify(allowIds) === JSON.stringify(['google/gemini-3.8-flash-lite-tts', 'google/gemini-3.8-flash-tts']), 'de OpenRouter-allowlist is precies Lite en Flash', allowIds.join(', '));
ok(/CURRENT not in OPENROUTER_MODELS/.test(tts), 'andere modellen worden via OpenRouter geweigerd');
ok(/e\.code == 429 and model == lite_model/.test(tts), 'Flash is alleen de terugval bij een rate limit van Lite');
ok(/CURRENT in FLASH and PROVIDER != 'openrouter'/.test(tts), 'Flash als eerste keuze blijft geweigerd buiten OpenRouter');
ok(!/--provider|configure\(provider/.test(lines), 'tts_lines.py kiest geen provider (litellm blijft de standaard)');

// 3. de documentatie zegt hetzelfde (en de historie blijft genoemd)
const agents = lees('AGENTS.md');
ok(/LiteLLM/.test(agents), 'AGENTS.md noemt de LiteLLM-sleutel');
const licentie = lees('docs/LICENTIES.md');
ok(/LiteLLM/.test(licentie) && /OpenRouter/.test(licentie), 'LICENTIES noemt de gateway én de historische OpenRouter-clips');
const arch = lees('ARCHITECTURE.md');
ok(/LiteLLM/.test(arch), 'ARCHITECTURE beschrijft de gateway-route');

// 4. de droogloop werkt zonder sleutel en noemt de gateway (als Python er is)
const kandidaten = process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python'];
const py = kandidaten.find((k) => {
  try { return spawnSync(k, ['--version'], { encoding: 'utf8' }).status === 0; } catch { return false; }
});
if (!py) {
  console.log('SKIP  python ontbreekt: de droogloop is niet gedraaid');
} else {
  const r = spawnSync(py, ['scripts/tts_lines.py', '--dry-run'], { cwd: ROOT, encoding: 'utf8', timeout: 120000, maxBuffer: 16 << 20 });
  ok(r.status === 0, 'tts_lines.py --dry-run slaagt zonder sleutel', ((r.stdout || '') + (r.stderr || '')).split('\n').slice(-3).join(' | '));
  ok(/via litellm/.test(r.stdout || ''), 'de droogloop noemt de gateway als transport');
  ok(/google\/gemini-3\.8-flash-lite-tts/.test(r.stdout || ''), 'de droogloop noemt de modelalias');
  // gedrag: OpenRouter weigert een model buiten de allowlist en Flash buiten OpenRouter
  const probe = [
    'import sys; sys.path.insert(0, "scripts"); import gemini_tts as g',
    'def refused(**k):',
    '    try: g.configure(**k)',
    '    except SystemExit: return True',
    '    return False',
    'a = refused(model="google/gemini-3.8-flash-tts", provider="litellm")',
    'g.PROVIDER = "litellm"',
    'b = refused(model="gemini-3.8-flash-lite-tts", provider="openrouter")',
    'g.PROVIDER = "litellm"',
    'c = refused(model="anthropic/claude", provider="openrouter")',
    'g.PROVIDER = "litellm"',
    'd = refused(model="google/gemini-3.8-flash-lite-tts", provider="openrouter")',
    'print("PROBE", a, b, c, d)',
  ].join('\n');
  const p = spawnSync(py, ['-c', probe], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  ok(/PROBE True True True False/.test(p.stdout || ''), 'configure: Flash buiten OpenRouter, andere modellen en niet-allowlist-ids geweigerd, Lite via OpenRouter toegestaan', ((p.stdout || '') + (p.stderr || '')).trim().split('\n').slice(-2).join(' | '));
}

console.log(process.exitCode ? 'tts_gateway_test: FAIL' : `tts_gateway_test: ${n} controles ok`);
