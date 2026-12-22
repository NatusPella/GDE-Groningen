// Toeleveringsketen van de builds (#1602): alleen acties van GitHub zelf, op een hoofdversie, een checkout bewaart geen git-referenties en
// een opgehaald bouwgereedschap komt uit een vaste uitgave met controlesom. node scripts/workflow_pins_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const DIR = new URL('../.github/workflows/', import.meta.url);
let acties = 0;
for (const n of fs.readdirSync(DIR)) {
  const t = fs.readFileSync(new URL(n, DIR), 'utf8').replace(/\r\n/g, '\n');
  for (const m of t.matchAll(/^\s*(?:- )?uses:\s*(\S+)/gm)) {
    if (m[1].startsWith('./')) continue; // eigen workflow
    acties++;
    assert.match(m[1], /^actions\/[\w./-]+@v\d+$/, `${n}: ${m[1]} is geen actie van GitHub op een hoofdversie`);
  }
  // per stap: een checkout zonder persist-credentials: false faalt
  for (const stap of t.split(/\n(?=\s*- )/).filter((s) => /uses:\s*actions\/checkout@/.test(s))) assert.match(stap, /persist-credentials: false/, `${n}: checkout bewaart referenties`);
  assert.ok(!/releases\/download\/(continuous|latest|nightly)\//.test(t), `${n}: download uit een meebewegende uitgave`);
  if (/curl [^\n]*-o [^\n]*releases\/download\//.test(t)) assert.match(t, /sha256sum -c/, `${n}: download zonder controlesom`);
}
assert.ok(acties > 20, 'de test ziet de acties');
console.log(`workflow_pins_test: ok (${acties} acties)`);
