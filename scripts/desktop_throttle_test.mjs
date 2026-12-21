// #656: een geminimaliseerd/achtergrondvenster laat Chromium het spel afknijpen.
// node scripts/desktop_throttle_test.mjs
import fs from 'node:fs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

const src = fs.readFileSync(new URL('../desktop/main.js', import.meta.url), 'utf8');
// standaard aan; alleen de QA-meting zet hem uit met GDE_NO_THROTTLE (aae0ff58d)
ok(/backgroundThrottling: (true|!process\.env\.GDE_NO_THROTTLE)\b/.test(src), 'backgroundThrottling staat aan (default)');
ok(!/backgroundThrottling: false/.test(src), 'nergens meer uit');
// #1594: v8CacheOptions bypassHeatCheck standaard (codecache vanaf de eerste start), met GDE_V8_CACHE=standaard als terugval
ok(/GDE_V8_CACHE !== 'standaard'\) prefs\.v8CacheOptions = 'bypassHeatCheck'/.test(src), 'v8CacheOptions bypassHeatCheck standaard, uit te zetten met GDE_V8_CACHE=standaard');
ok((src.replace(/^\s*\/\/.*$/gm, '').match(/v8CacheOptions/g) || []).length === 1, 'v8CacheOptions staat op één plek (pageWebPreferences)');
console.log('#656 meting: achtergrondvenster wordt weer afgeknepen (was backgroundThrottling: false -> volle 60 fps doorrenderen)');
console.log(`${n - fails}/${n} desktopthrottle`);
process.exit(fails ? 1 : 0);
