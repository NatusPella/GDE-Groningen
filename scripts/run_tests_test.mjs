// De testrunner zelf: indeling van uitkomsten, uitsluitingen en --quick/--list.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEST_LIMIET_SEC, limietMs, limietBenut, nadertLimiet, standaardJobs } from './lib/testloop.mjs';
import { classify, EXCLUDED, SLOW, slowFactor, MISSING_DATA, gateStatus } from './run_tests.mjs';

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

// #1505: één basislimiet, per test een eigen limiet met rapportage, --fase= splitst de runner, de gate gebruikt meer jobs.
ok(TEST_LIMIET_SEC === 120 && limietMs('x_test.mjs') === 120e3, 'de basislimiet is 120 s en gedeeld');
ok(limietMs('x_test.mjs', { factor: 4 }) === 480e3 && limietMs('x_test.mjs', { druk: 1.5 }) === 180e3, 'factor en drukfactor schalen de basis');
ok(limietMs('a_test.mjs', { tabel: { 'a_test.mjs': { sec: 600 } }, factor: 4 }) === 600e3, 'een eigen limiet per test wint van de factor');
ok(SLOW.has('modelgaten_test.mjs') && slowFactor('modelgaten_test.mjs') === 4 && limietMs('modelgaten_test.mjs', { factor: slowFactor('modelgaten_test.mjs') }) === 480e3, 'modelgaten_test staat in SLOW met factor 4 (480 s)');
ok(limietBenut(90, 120e3) === 0.75 && limietBenut(1, 0) === 0, 'limietBenut: verbruikt deel van de limiet');
const dicht = nadertLimiet([{ name: 'a', status: 'PASS', limietS: 120, benut: 0.75 }, { name: 'b', status: 'PASS', limietS: 120, benut: 0.1 }, { name: 'c', status: 'SKIP', limietS: 120, benut: 0.9 }]);
ok(dicht.length === 1 && dicht[0].name === 'a', 'nadertLimiet meldt alleen gedraaide tests boven de drempel');
ok(standaardJobs(2) === 2 && standaardJobs(8) === 4 && standaardJobs(64) === 4, 'standaardJobs: de helft van de kernen, tussen 2 en 4');
const stat = spawnSync(process.execPath, [join(HERE, 'run_tests.mjs'), '--list', '--fase=statisch'], { encoding: 'utf8' });
ok(stat.status === 0 && !/_test\.mjs/.test(stat.stdout), '--fase=statisch lijst geen tests');
const tst = spawnSync(process.execPath, [join(HERE, 'run_tests.mjs'), '--list', '--fase=tests'], { encoding: 'utf8' });
ok(tst.status === 0 && tst.stdout.split(/\r?\n/).filter((x) => /_test\.mjs$/.test(x)).length === all.filter((x) => /_test\.mjs$/.test(x)).length, '--fase=tests lijst dezelfde tests als alles');
ok(spawnSync(process.execPath, [join(HERE, 'run_tests.mjs'), '--list', '--fase=onzin'], { encoding: 'utf8' }).status === 2, 'een onbekende fase is exit 2');
ok(ta.includes('TEST_LIMIET_SEC') && !/opt\('test-timeout', 180\)/.test(ta), 'test_all leest de gedeelde basislimiet');
process.exit(fails ? 1 : 0);
