// #1606 (31): een scenariotrack die niet laadt moet de vorige stoppen (bronscan; de module hangt aan WebAudio).
//   node scripts/audio_scenario_failed_test.mjs
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../game/js/audio/scenario.js', import.meta.url), 'utf8');
const m = /else if \(scenarioBuffers\[want\]\.failed\)\s*\{([\s\S]*?)\n\s*\}/.exec(src);
const ok = !!m && /want = null/.test(m[1]) && /stopScenarioTrack\(\)/.test(m[1]);
console.log(ok ? '1 ok' : 'FAIL: een mislukte track laat de vorige doorlopen');
process.exit(ok ? 0 : 1);
