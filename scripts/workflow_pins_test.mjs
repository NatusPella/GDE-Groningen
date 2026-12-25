// Toeleveringsketen van de builds (#1602): alleen acties van GitHub zelf, op een hoofdversie of commit-SHA, een checkout bewaart geen git-referenties en
// een opgehaald bouwgereedschap komt uit een vaste uitgave met controlesom. node scripts/workflow_pins_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const ACTION_REF_RE = /^actions\/[\w./-]+@(?:v\d+|[0-9a-f]{40})$/;
assert.match('actions/checkout@v5', ACTION_REF_RE, 'hoofdversie-tag is geldig');
assert.match('actions/checkout@' + 'a'.repeat(40), ACTION_REF_RE, '40-tekens commit-SHA is geldig');
assert.doesNotMatch('actions/checkout@main', ACTION_REF_RE, 'branch-ref is ongeldig');
assert.doesNotMatch('actions/checkout@' + 'a'.repeat(39), ACTION_REF_RE, 'te korte commit-SHA is ongeldig');

const DIR = new URL('../.github/workflows/', import.meta.url);
let acties = 0;
for (const n of fs.readdirSync(DIR)) {
  const t = fs.readFileSync(new URL(n, DIR), 'utf8').replace(/\r\n/g, '\n');
  for (const m of t.matchAll(/^\s*(?:- )?uses:\s*(\S+)/gm)) {
    if (m[1].startsWith('./')) continue; // eigen workflow
    acties++;
    assert.match(m[1], ACTION_REF_RE, `${n}: ${m[1]} is geen actie van GitHub op een hoofdversie of commit-SHA`);
  }
  // per stap: een checkout zonder persist-credentials: false faalt
  for (const stap of t.split(/\n(?=\s*- )/).filter((s) => /uses:\s*actions\/checkout@/.test(s))) assert.match(stap, /persist-credentials: false/, `${n}: checkout bewaart referenties`);
  assert.ok(!/releases\/download\/(continuous|latest|nightly)\//.test(t), `${n}: download uit een meebewegende uitgave`);
  if (/curl [^\n]*-o [^\n]*releases\/download\//.test(t)) assert.match(t, /sha256sum -c/, `${n}: download zonder controlesom`);
}
assert.ok(acties > 20, 'de test ziet de acties');

const dependabot = fs
  .readFileSync(new URL('../.github/dependabot.yml', import.meta.url), 'utf8')
  .replace(/\r\n/g, '\n')
  .replace(/^\s*#.*$/gm, '');
const updatesSection = dependabot.split(/^updates:\s*$/m)[1] || '';
const dependabotEntries = updatesSection
  .split(/\n(?=\s*- )/)
  .map((block) => {
    const ecosystem = block.match(/package-ecosystem:\s*['"]?([^\s'"]+)['"]?/)?.[1];
    const directory = block.match(/directory:\s*['"]?([^\s'"]+)['"]?/)?.[1];
    return ecosystem && directory ? `${ecosystem}:${directory}` : null;
  })
  .filter(Boolean);
for (const required of ['npm:/desktop', 'npm:/android', 'cargo:/wasm', 'github-actions:/']) {
  assert.ok(dependabotEntries.includes(required), `dependabot.yml mist update-regel voor ${required}`);
}

console.log(`workflow_pins_test: ok (${acties} acties)`);
