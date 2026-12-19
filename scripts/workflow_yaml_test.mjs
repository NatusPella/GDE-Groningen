// Workflows moeten geldige YAML blijven. Een kapot bestand laat GitHub bij ELKE push een mislukte run tonen,
// ook voor een workflow die alleen met de hand start (windows-release.yml, 09-12: een grep-regel brak middenin
// af en de rest van het script stond als losse regel op het hoogste niveau). Zonder YAML-bibliotheek: een
// regel buiten een blokscalar (run: |) moet een sleutel, een lijstitem of commentaar zijn, en een regel binnen
// een blok moet dieper inspringen dan de sleutel van het blok.
//   node scripts/workflow_yaml_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../.github/workflows/', import.meta.url));

export function yamlProblems(txt) {
  const out = [];
  const lines = txt.replace(/\r\n/g, '\n').split('\n');
  let block = null; // inspringing van de sleutel met een blokscalar
  lines.forEach((l, i) => {
    if (!l.trim()) return;
    const ind = l.length - l.trimStart().length;
    if (/\t/.test(l.slice(0, ind))) { out.push(`${i + 1}: tab in de inspringing`); return; }
    if (block !== null) {
      if (ind > block) return; // inhoud van het blok
      block = null;
    }
    const t = l.trimStart();
    if (t.startsWith('#')) return;
    const key = /^(- )?(?:[\w.$-]+|'[^']*'|"[^"]*"):(\s|$)/.test(t);
    if (!key && !t.startsWith('- ')) { out.push(`${i + 1}: geen sleutel of lijstitem: ${t.slice(0, 60)}`); return; }
    if (/:\s*[|>][-+]?\d*\s*(#.*)?$/.test(t)) block = ind + (t.startsWith('- ') ? 2 : 0);
  });
  return out;
}

// zelftest: de kapotte vorm van 09-12 wordt gevonden, een gewone workflow niet
assert.deepEqual(yamlProblems('name: x\non:\n  push:\njobs:\n  a:\n    steps:\n      - run: |\n          echo hoi\n          grep a b\n'), []);
assert.ok(yamlProblems("jobs:\n  a:\n    steps:\n      - run: |\n          grep -E 'x\n dist/a > b || true\n").length > 0);

let n = 0;
for (const f of fs.readdirSync(dir).filter((x) => /\.ya?ml$/.test(x))) {
  const p = yamlProblems(fs.readFileSync(path.join(dir, f), 'utf8'));
  assert.deepEqual(p, [], `${f}: ${p.join('; ')}`);
  n++;
}
// #1505: elke job met een eigen runner heeft een timeout-minutes (een vastgelopen job kost anders tot 6 uur aan minuten)
export function jobsZonderTimeout(txt) {
  const jobs = txt.replace(/\r\n/g, '\n').split(/^jobs:\s*$/m)[1] || '';
  const out = [];
  for (const blok of jobs.split(/^  (?=[\w-]+:\s*$)/m).slice(1)) {
    if (/^    runs-on:/m.test(blok) && !/^    timeout-minutes:/m.test(blok)) out.push(blok.split(':')[0]);
  }
  return out;
}
assert.deepEqual(jobsZonderTimeout('jobs:\n  a:\n    runs-on: x\n    timeout-minutes: 5\n  b:\n    runs-on: x\n'), ['b']);
for (const f of fs.readdirSync(dir).filter((x) => /\.ya?ml$/.test(x))) {
  const z = jobsZonderTimeout(fs.readFileSync(path.join(dir, f), 'utf8'));
  assert.deepEqual(z, [], `${f}: jobs zonder timeout-minutes: ${z.join(', ')}`);
}
// De grafiekstanden die een workflow meet bestaan echt (perf-metingen.yml mat 'midden' terwijl de stand 'middel' heet): elke lus
// `for stand in a b c` met --preset="quality:$stand" gebruikt alleen sleutels van QUALITY_PRESETS (game/js/settings.js).
export function ontbrekendeStanden(txt, bekend) {
  const out = [];
  for (const m of txt.matchAll(/for stand in ([^;\n]+);/g)) for (const s of m[1].trim().split(/\s+/)) if (!bekend.includes(s)) out.push(s);
  return out;
}
const presetsBron = fs.readFileSync(fileURLToPath(new URL('../game/js/settings.js', import.meta.url)), 'utf8');
const standen = [...presetsBron.match(/QUALITY_PRESETS = \{([\s\S]*?)\n\};/)[1].matchAll(/^  (\w+): \{/gm)].map((m) => m[1]);
assert.deepEqual(standen.sort(), ['hoog', 'laag', 'middel']);
assert.deepEqual(ontbrekendeStanden('for stand in laag midden hoog; do', standen), ['midden']);
for (const f of fs.readdirSync(dir).filter((x) => /\.ya?ml$/.test(x))) {
  const z = ontbrekendeStanden(fs.readFileSync(path.join(dir, f), 'utf8'), standen);
  assert.deepEqual(z, [], `${f}: onbekende grafiekstand: ${z.join(', ')}`);
}
console.log(`workflow_yaml_test: ${n} workflows geldig`);
