// #1428: web/strip.mjs haalt commentaar en inspringing uit de modules van de webbouw en verandert verder niets.
// Eenheidsgevallen (tekenreeksen, sjablonen met ${ }, regex, deling, ASI) en de hele game/js: elk bestand houdt
// exact dezelfde tokens en blijft voor V8 een geldige module (new vm.SourceTextModule, met --experimental-vm-modules).
//   node --experimental-vm-modules --no-warnings scripts/web_strip_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { stripJs, tokens } from '../web/strip.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0;
const ok = (fn, wat) => { n++; try { fn(); } catch (e) { console.log('FAIL ' + wat + ': ' + e.message); process.exitCode = 1; } };

ok(() => assert.equal(stripJs('const a = 1; // eind\n  // los\n\n\n    b();\n'), 'const a = 1;\nb();\n'), 'regelcommentaar, inspringing en lege regels');
ok(() => assert.equal(stripJs('x = "a // b" + \'/* c */\';\n'), 'x = "a // b" + \'/* c */\';\n'), 'commentaartekens in tekenreeksen blijven');
ok(() => assert.equal(stripJs('x = `\n   a // b\n   ${ y /* c */ + `n${z}` }\n\n   e`;\n'), 'x = `\n   a // b\n   ${ y + `n${z}` }\n\n   e`;\n'), 'sjablonen (ook geneste ${ }) blijven zoals ze zijn');
ok(() => assert.equal(stripJs('a = /["\']\//g.test(s); // x\n'), 'a = /["\']\//g.test(s);\n'), 'regex met aanhalingstekens en een schuine streep');
ok(() => assert.equal(stripJs('r = a / b / c; // d\n'), 'r = a / b / c;\n'), 'deling is geen regex');
ok(() => assert.equal(stripJs('return /x\/y/.test(s);\n'), 'return /x\/y/.test(s);\n'), 'regex na return');
ok(() => assert.equal(stripJs('a /* x */ b\nc /* y\n z */ d\n'), 'a b\nc\nd\n'), 'blokcommentaar: spatie of regeleinde, zodat tokens en ASI blijven');
ok(() => assert.equal(stripJs('/*! licentie */\n/** doc */\nf();\n'), '/*! licentie */\nf();\n'), 'licentiecommentaar (/*!) blijft');
ok(() => assert.equal(stripJs('a = b++ / 2; c = obj.return / 3;\n'), 'a = b++ / 2; c = obj.return / 3;\n'), 'deling na ++ en na een eigenschap die return heet');
ok(() => assert.equal(stripJs('x = {a: 1}; // k\nif (x) {\n\tfoo();\n}\n'), 'x = {a: 1};\nif (x) {\nfoo();\n}\n'), 'tabs als inspringing');

// de hele game/js
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name)) files.push(p); } })(path.join(ROOT, 'game/js'));
let raw = 0, small = 0, parsed = 0;
const kanParsen = typeof vm.SourceTextModule === 'function';
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const out = stripJs(src);
  raw += src.length; small += out.length;
  ok(() => {
    const a = tokens(src), b = tokens(out);
    assert.equal(b.length, a.length, 'aantal tokens');
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.fail('token ' + i + ': ' + a[i] + ' != ' + b[i]);
    if (kanParsen && !/\.worker\.js$/.test(f)) { new vm.SourceTextModule(out); parsed++; }
  }, path.relative(ROOT, f));
}
ok(() => assert.ok(small < raw * 0.85, 'minstens 15% kleiner (nu ' + (100 - (small / raw) * 100).toFixed(0) + '%)'), 'het levert wat op');
console.log(`web_strip_test: ${process.exitCode ? 'FOUT' : n + '/' + n + ' ok'} (${files.length} modules, ${(raw / 1e6).toFixed(1)} -> ${(small / 1e6).toFixed(1)} MB${kanParsen ? ', ' + parsed + ' door V8 ontleed' : ', zonder V8-ontleding (start met --experimental-vm-modules)'})`);
