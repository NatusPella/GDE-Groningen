// #1606 (30): 'Missie stoppen' tijdens de vluchtboot-scène zet H op null; de onEnd van de scène mag dan niet op H.path lopen (bronscan).
//   node scripts/heist_onend_test.mjs
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../game/js/heist.js', import.meta.url), 'utf8');
const i = src.indexOf("id: 'heist-getaway'");
const j = src.indexOf('done();', i);
const onEnd = src.slice(src.indexOf('onEnd:', i), j);
const bad = onEnd.split(/\r?\n/).filter((l) => /\bH\.path\b/.test(l) && !/if \(H\)/.test(l));
console.log(bad.length ? 'FAIL: onEnd leest H.path zonder bewaking: ' + bad.join(' | ') : '1 ok');
process.exit(bad.length ? 1 : 0);
