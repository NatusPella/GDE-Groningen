// De dekkingsmatrix van Samen spelen tegen de tests (scripts/coop_matrix_check.mjs, 22-11): de keuring slaat aan op een cel die ontbreekt, een test of titel die weg is, een stap die niet
// in coop.page.js, het programma of de keuring staat, en een systeem met een gat zonder sessietest; de echte repo is groen en de tabel in het doc klopt met de bron.
//   node scripts/coop_matrix_check_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, celSoort, genoemdeModules, suiteTekst, markdown, DOC } from './coop_matrix_check.mjs';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); } };
const kloon = (o) => JSON.parse(JSON.stringify(o));

// een kleine wereld: een systeem, een sessietest, een pagina met een stap, een testbank met een programma en een keuring
const bestanden = {
  'scripts/coop/a_test.mjs': "import x from '../../game/js/coopping.js';\nt('ping: een ping staat bij iedereen', () => {});\nt('hostwissel: ping blijft', () => {});",
  'scripts/coop/coop.page.js': "async allesstap({ stap }) { if (stap === 'ping') {} }",
  'scripts/coop/testbank.mjs': "const P = {\n  alles: Object.fromEntries([\n    [8, 'allesstap', { stap: 'ping', s: 6 }],\n  ]),\n  touch: {},\n}[SUITE];\nif (SUITE === 'alles') { const e = of(E.host, 'alles-ping'); }\nif (SUITE === 'touch') {}",
};
const manifest = { features: [{ id: 'pings', status: 'OK', modules: ['coopping'], test: ['scripts/coop/a_test.mjs'] }, { id: 'kaart', status: 'gat', modules: ['mapview'], test: ['scripts/kaart_test.mjs'] }] };
const matrix = { kolommen: ['net', 'hostwissel', 'wegvallen', 'aansluiten', 'bank'], scenarios: [{ id: 'pings', feature: 'pings', cellen: {
  net: { test: 'scripts/coop/a_test.mjs', bewijst: ['ping: een ping staat'] }, hostwissel: { test: 'scripts/coop/a_test.mjs', bewijst: ['hostwissel: ping blijft'] },
  wegvallen: { nvt: 'Een ping vervalt vanzelf.' }, aansluiten: { gat: 'Niet bewezen.', issue: '#1' }, bank: { suite: 'alles', stap: 'ping' } } }] };
const draai = (m = matrix, f = manifest, b = bestanden) => check({ matrix: m, manifest: f, lees: (p) => b[p], bestaat: (p) => p in b, lijstCoop: () => Object.keys(b).filter((p) => /scripts\/coop\/.*_test\.mjs$/.test(p)) });
const fouten = (m, f, b) => draai(m, f, b).fouten;

t('de kleine wereld: geen fouten, een gat en de systemen zonder sessietest staan in het rapport', () => {
  const man = kloon(manifest); man.features[1].status = 'OK'; // kaart is hier gewoon OK zonder sessietest
  const r = draai(matrix, man);
  assert.deepEqual(r.fouten, []);
  assert.equal(r.gaten.length, 1); assert.deepEqual(r.alleenPuur, ['kaart']);
});
t('een systeem met een gat zonder sessietest in het manifest is een fout', () => {
  assert.ok(fouten().some((f) => /kaart: een gat heeft minstens één test over een sessie/.test(f)), fouten().join('|'));
});
t('een cel die ontbreekt, een onbekend systeem en een dubbele id zijn fouten', () => {
  const m = kloon(matrix); delete m.scenarios[0].cellen.wegvallen;
  assert.ok(fouten(m).some((f) => /pings\/wegvallen: de cel ontbreekt/.test(f)));
  const m2 = kloon(matrix); m2.scenarios[0].feature = 'bestaatniet';
  assert.ok(fouten(m2).some((f) => /staat niet in scripts\/coop_coverage\.json/.test(f)));
  const m3 = kloon(matrix); m3.scenarios.push(kloon(m3.scenarios[0]));
  assert.ok(fouten(m3).some((f) => /dubbele id/.test(f)));
  const m4 = kloon(matrix); m4.scenarios[0].cellen.extra = { nvt: 'x' };
  assert.ok(fouten(m4).some((f) => /onbekende kolom extra/.test(f)));
});
t('een test die weg is of van titel veranderde laat de matrix vallen', () => {
  const m = kloon(matrix); m.scenarios[0].cellen.net.test = 'scripts/coop/weg_test.mjs';
  assert.ok(fouten(m).some((f) => /bestaat niet/.test(f)));
  const m2 = kloon(matrix); m2.scenarios[0].cellen.net.bewijst = ['een titel die niet meer bestaat'];
  assert.ok(fouten(m2).some((f) => /bevat de bewijsregel/.test(f)));
  const m3 = kloon(matrix); delete m3.scenarios[0].cellen.net.bewijst;
  assert.ok(fouten(m3).some((f) => /noemt zijn bewijsregels/.test(f)));
});
t('nvt en gat zonder reden, en deels zonder reden, zijn fouten', () => {
  const m = kloon(matrix); m.scenarios[0].cellen.wegvallen = { nvt: ' ' }; m.scenarios[0].cellen.aansluiten = { gat: '' };
  const f = fouten(m).join('|');
  assert.ok(/wegvallen: nvt zonder reden/.test(f) && /aansluiten: gat zonder reden/.test(f), f);
  const m2 = kloon(matrix); m2.scenarios[0].cellen.net.deels = '';
  assert.ok(fouten(m2).some((x) => /deels zonder reden/.test(x)));
  const m3 = kloon(matrix); m3.scenarios[0].cellen.net.deels = 'alleen puur';
  assert.equal(draai(m3).deels.length, 1);
});
t('een stap die in de matrix staat moet in coop.page.js, in het programma van de suite en in de keuring staan', () => {
  const b1 = { ...bestanden, 'scripts/coop/coop.page.js': 'async allesstap({ stap }) {}' };
  assert.ok(fouten(matrix, manifest, b1).some((f) => /stap ping staat niet in scripts\/coop\/coop\.page\.js/.test(f)));
  const b2 = { ...bestanden, 'scripts/coop/testbank.mjs': bestanden['scripts/coop/testbank.mjs'].replace("stap: 'ping'", "stap: 'andere'") };
  assert.ok(fouten(matrix, manifest, b2).some((f) => /staat niet in het programma van suite alles/.test(f)));
  const b3 = { ...bestanden, 'scripts/coop/testbank.mjs': bestanden['scripts/coop/testbank.mjs'].replace("'alles-ping'", "'iets-anders'") };
  assert.ok(fouten(matrix, manifest, b3).some((f) => /nergens gekeurd/.test(f)));
  const m = kloon(matrix); m.scenarios[0].cellen.bank = { suite: 'bestaatniet', stap: 'ping' };
  assert.ok(fouten(m).some((f) => /suite bestaatniet staat niet/.test(f)));
  const m2 = kloon(matrix); m2.scenarios[0].cellen.bank = { suite: 'touch' };
  assert.ok(!fouten(m2).some((f) => /touch/.test(f)), 'een suite zonder stap wordt gekeurd op SUITE === ...');
  const m3 = kloon(matrix); m3.scenarios[0].cellen.bank = { suite: 'alles', stap: 'ping' }; m3.scenarios[0].cellen.net = { suite: 'alles', stap: 'ping' };
  assert.ok(fouten(m3).some((f) => /alleen de kolom bank noemt een stap/.test(f)));
});
t('hulpfuncties: celSoort, genoemdeModules en suiteTekst', () => {
  assert.deepEqual(['test', 'nvt', 'gat', 'bank', null], [{ test: 'x' }, { nvt: 'x' }, { gat: 'x' }, { suite: 'a' }, {}].map(celSoort));
  assert.deepEqual([...genoemdeModules("import a from '../../game/js/coopping.js'; await import('../../game/js/net/hub.js')")].sort(), ['coopping', 'hub', 'net/hub']);
  const bank = bestanden['scripts/coop/testbank.mjs'];
  assert.ok(suiteTekst(bank, 'alles').includes("stap: 'ping'") && !suiteTekst(bank, 'alles').includes('touch'));
  assert.equal(suiteTekst(bank, 'weg'), null);
});

// de echte repo
const r = check();
t('de echte repo is groen: elke cel van scripts/coop_matrix.json klopt met de tests en de testbank', () => assert.deepEqual(r.fouten, []));
t('de echte matrix heeft de scenario\'s uit de opdracht van 22-11', () => {
  const ids = new Set(r.scenarios.map((s) => s.id));
  for (const id of ['pings', 'zinnen', 'doel', 'bezit-claims', 'radio', 'kleding', 'tuning', 'interieur', 'muggings', 'voetbalcarriere']) assert.ok(ids.has(id), id);
  for (const s of r.scenarios) for (const k of r.kolommen) assert.ok(s.cellen[k], `${s.id}/${k}`);
  assert.ok(r.gaten.every((g) => g.issue), 'elk gat heeft een issue');
});
t('de tabel in docs/COOP-DEKKING-21-11.md klopt met de bron (herstel met node scripts/coop_matrix_check.mjs --write)', () => {
  const doc = fs.readFileSync(DOC, 'utf8').replace(/\r\n/g, '\n');
  assert.ok(doc.includes(markdown(r).replace(/\r\n/g, '\n')), 'de tabel is niet gelijk aan de bron');
});
t('elk testbestand in de matrix draait mee in coop_licht_test (naam eindigt op _test.mjs)', () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  for (const s of r.scenarios) for (const c of Object.values(s.cellen)) if (c.test && c.test.startsWith('scripts/coop/')) assert.ok(/_test\.mjs$/.test(c.test) && fs.existsSync(path.join(root, c.test)), c.test);
});

console.log(fails ? `coop_matrix_check_test: ${fails} van ${n} mislukt` : `coop_matrix_check_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
