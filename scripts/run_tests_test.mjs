// De testrunner zelf: indeling van uitkomsten, uitsluitingen en --quick/--list.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, EXCLUDED, SLOW, MISSING_DATA, gateStatus } from './run_tests.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };

ok(classify({ code: 0, out: '' }) === 'PASS', 'code 0 is PASS');
ok(classify({ code: 1, out: 'boom' }) === 'FAIL', 'gewone fout is FAIL');
ok(classify({ code: null, timedOut: true, out: '' }) === 'TIMEOUT', 'time-out is TIMEOUT');
ok(classify({ code: 1, out: "Error: ENOENT: no such file or directory, open 'C:\\x\\game\\world\\index.json'" }) === 'SKIP', 'ontbrekende game/world (Windows-pad) is SKIP');
ok(classify({ code: 1, out: 'ENOENT: no such file or directory, scandir /repo/data/cache' }) === 'SKIP', 'ontbrekende data/cache is SKIP');
ok(!MISSING_DATA.test('ENOENT: no such file, open /repo/game/js/x.js'), 'andere ontbrekende bestanden blijven FAIL');

// --gate (F4d, #1460): een SKIP om de wereld is in de releasegate rood, buiten de gate blijft hij SKIP.
const nw = 'needs-world: game/world ontbreekt (cd desktop && npm run stage); geen game/world met de provincie';
ok(gateStatus('SKIP', {}, nw, false) === 'SKIP', 'buiten de gate: needs-world blijft SKIP');
ok(gateStatus('SKIP', {}, nw, true) === 'FAIL', 'in de gate: needs-world van de runner is FAIL');
const zelf = { code: 0, out: 'ok   puur deel\nSKIP bourtange_test: geen game/world met de provincie\n' };
ok(gateStatus(classify(zelf), zelf, '', false) === 'SKIP', 'buiten de gate: SKIP-regel van de test zelf blijft SKIP');
ok(gateStatus(classify(zelf), zelf, '', true) === 'FAIL', 'in de gate: SKIP-regel over de wereld is FAIL');
const onder = { code: 0, out: 'SKIP underpass_audit: geen gebouwde wereld in C:/x' };
ok(gateStatus(classify(onder), onder, '', true) === 'FAIL', 'in de gate: "geen gebouwde wereld" telt ook');
const enoent = { code: 1, out: "Error: ENOENT: no such file or directory, open 'C:\\x\\game\\world\\index.json'" };
ok(gateStatus(classify(enoent), enoent, '', true) === 'FAIL', 'in de gate: ontbrekend bestand in game/world is FAIL');
const cache = { code: 1, out: 'ENOENT: no such file or directory, scandir /repo/data/cache' };
ok(gateStatus(classify(cache), cache, '', true) === 'SKIP', 'in de gate: ontbrekende data/cache blijft SKIP');
const three = { code: 0, out: 'SKIP needs-three: three.js niet gevonden' };
ok(gateStatus(classify(three), three, 'needs-three: three.js niet gevonden', true) === 'SKIP', 'in de gate: SKIP om three.js blijft SKIP');
ok(gateStatus('PASS', { code: 0, out: 'SKIP geen game/world' }, '', true) === 'PASS' && gateStatus('FAIL', {}, nw, true) === 'FAIL', 'PASS en FAIL veranderen niet');
for (const n of ['province_test.mjs', 'network_drive_test.mjs']) {
  ok(EXCLUDED.has(n), n + ' staat niet in de standaardrun');
  ok(existsSync(join(HERE, n)), n + ' bestaat nog (uitsluitlijst niet verouderd)');
}
for (const n of SLOW) ok(existsSync(join(HERE, n)), 'SLOW: ' + n + ' bestaat');

const list = (extra) => spawnSync(process.execPath, [join(HERE, 'run_tests.mjs'), '--list', ...extra], { encoding: 'utf8' }).stdout.split(/\r?\n/).filter(Boolean);
const all = list([]), quick = list(['--quick']);
ok(all.length > 50 && quick.length < all.length, `--quick is kleiner (${quick.length} < ${all.length})`);
ok(!all.includes('province_test.mjs') && !all.includes('run_tests.mjs'), 'lijst bevat geen uitgesloten tests');
ok(all.includes('run_tests_test.mjs'), 'de runner-test draait zelf mee');

// #593: CI deelt de poorten van de lichte fase en de syntaxcontrole dekt ook .cjs
const rt = readFileSync(join(HERE, 'run_tests.mjs'), 'utf8');
const ta = readFileSync(join(HERE, 'test_all.mjs'), 'utf8');
ok(/\.\(js\|mjs\|cjs\)/.test(rt) && /\.\(js\|mjs\|cjs\)/.test(ta), 'beide runners controleren .js, .mjs en .cjs');
ok(rt.includes('world_eigenaar.mjs'), 'CI draait world_eigenaar (punt 3)');
ok(ta.includes("['world_eigenaar', ['scripts/world_eigenaar.mjs']]"), 'de lichte fase draait dezelfde keuring');
for (const naam of ['import_check', 'undef_check', 'voice_coverage', 'text_audit', 'player_singleton_audit', 'world_eigenaar', 'spec_check']) {
  ok(rt.includes(`scripts/${naam}.mjs`), `CI deelt de losse controle ${naam} met de lichte fase`);
}
process.exit(fails ? 1 : 0);
