// Test van de orkestratie van de Electron-ronde (scripts/qa/electron_ronde.mjs): het plan, de beoordeling, de beeldpagina, de tijdslimiet en het
// opruimen van een eigen proces. Start geen Electron en neemt geen slot.
//   node scripts/qa/electron_ronde_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { capaciteit, keurDoorloop, leesOpties, maakPlan, keurTestbank, keurCensus, bouwBeeldPagina, maakRapport, draai, SAMEN_SUITES, SAMEN_ONTBREEKT, ONDERDELEN } from './electron_ronde.mjs';

let n = 0;
const t = (naam, f) => { f(); n++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ronde-test-'));
const game = path.join(tmp, 'game'); fs.mkdirSync(path.join(game, 'js'), { recursive: true }); fs.writeFileSync(path.join(game, 'index.html'), '<html>');
const ctx = { gameDir: game, electron: process.execPath, wereld: '', heeftSchakelaar: (s) => ['standvast', 'simkern'].includes(s) };
const plan = (arg) => maakPlan(leesOpties(['--out=' + path.join(tmp, 'uit'), ...arg]), ctx);

t('alles bevat alle onderdelen, behalve stage zonder --bouw-stage', () => {
  const o = leesOpties(['--onderdeel=alles']);
  assert.deepEqual(o.onderdelen, ONDERDELEN.filter((x) => x !== 'stage' && x !== 'doorloop'));
  assert.ok(leesOpties(['--onderdeel=doorloop']).onderdelen.includes('doorloop') && leesOpties(['--onderdeel=alles,doorloop']).onderdelen.includes('doorloop'));
  assert.ok(leesOpties(['--onderdeel=alles', '--bouw-stage']).onderdelen.includes('stage'));
});
t('volgorde: poorten, perf, verhaaltest, samen, bot, beeld', () => {
  const ids = plan(['--onderdeel=alles']).stappen.map((x) => x.onderdeel + '/' + x.id);
  assert.deepEqual(ids.slice(0, 2), ['smoke/smoke', 'smoke/wereldpoort']);
  const eerste = (pre) => ids.findIndex((i) => i.startsWith(pre));
  assert.ok(eerste('perf/') < eerste('smoke/geocheck') && eerste('smoke/verhaaltest') < eerste('samen/') && eerste('samen/') < eerste('bot/') && eerste('bot/') < eerste('beeld/'));
});
t('doorloop: een run per groepsindeling en zaad, dedicated apart, alle venstervlaggen', () => {
  const st = plan(['--onderdeel=doorloop']).stappen;
  assert.deepEqual(st.map((x) => x.id), ['run-samen-s1', 'run-eigen-s2', 'run-twee-s3', 'run-dedicated-s4', 'samenvatting']);
  const ded = st.find((x) => x.id === 'run-dedicated-s4');
  assert.ok(ded.args.includes('--dedicated') && ded.args.includes('--dl-modus=eigen') && ded.args.includes('--dl-seed=4') && ded.args.includes('--gasten=2'));
  assert.ok(ded.args.includes('--venster-gasten=960x540') && /disable-backgrounding-occluded-windows/.test(ded.env.GDE_COOP_ELECTRON_ARGS));
  assert.equal(ded.env.GDE_COOP_WINDOW, '1280x720');
  assert.ok(!st[0].args.includes('--dedicated'));
  const eigen = plan(['--onderdeel=doorloop', '--dl-matrix=twee@9', '--dl-uur=1', '--dl-gasten=3']).stappen[0];
  assert.ok(eigen.args.includes('--dl-s=3600') && eigen.args.includes('--gasten=3') && eigen.ms === (3600 + 1500) * 1000);
});
t('capaciteit: beelden, schijf en captures per minuut', () => {
  const c = capaciteit(leesOpties(['--onderdeel=doorloop', '--dl-uur=6']));
  assert.equal(c.instanties, 3); assert.equal(c.perRun.beelden, 600 + 400); assert.ok(c.perRun.mbJpg < c.perRun.mbPng / 5);
  assert.ok(capaciteit(leesOpties(['--dl-uur=1', '--dl-interval=60'])).perRun.beelden === 60 + 400);
});
t('smoke: vier Electron-stappen met een eigen profiel en slotenmap in de uitvoermap', () => {
  const s = plan(['--onderdeel=smoke']).stappen;
  assert.deepEqual(s.map((x) => x.id), ['smoke', 'wereldpoort', 'geocheck', 'verhaaltest']);
  for (const x of s) { assert.ok(x.env.GDE_LOCKS.startsWith(path.join(tmp, 'uit'))); assert.match(x.env.GDE_TEST_PROFILE, /^gde-ronde-/); assert.equal(x.env.GDE_GAME_DIR, game); assert.ok(x.args.some((a) => a.startsWith('--story-test=') || a.startsWith('--smoke-test='))); }
});
t('samen: elke Samen-suite bestaat in de testbank en de ontbrekende staan als handmatig', () => {
  const bank = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'coop', 'testbank.mjs'), 'utf8');
  for (const s of SAMEN_SUITES) assert.ok(new RegExp(`^  ${s.suite}:`, 'm').test(bank), `suite ${s.suite} ontbreekt in testbank.mjs`);
  const st = plan(['--onderdeel=samen']).stappen;
  assert.equal(st.filter((x) => x.handmatig).length, SAMEN_ONTBREEKT.length);
  assert.ok(st.some((x) => x.id === 'missiesamen' && x.args.includes('--codes=M02,M03,M05')));
  assert.ok(plan(['--onderdeel=samen', '--samen-suites=rijden']).stappen.filter((x) => x.args.includes('--suite=rijden')).length === 1);
});
t('perf: alleen aanwezige schakelaars in de A/B, census zonder en met standvast', () => {
  const ab = plan(['--onderdeel=perf']).stappen.find((x) => x.id === 'ab-ultra');
  const b = ab.args.find((a) => a.startsWith('--builds='));
  assert.match(b, /standvast:.*\|off=standvast/); assert.match(b, /simkern:.*\|off=simkern/); assert.ok(!/wasm/.test(b));
  assert.ok(ab.args.includes('--rounds=5'));
  assert.ok(plan(['--onderdeel=perf']).stappen.some((x) => x.id === 'census-standvast-uit'));
});
t('perf-schakelaars filteren de lijst', () => {
  const b = plan(['--onderdeel=perf', '--perf-schakelaars=simkern']).stappen.find((x) => x.id === 'ab-ultra').args.find((a) => a.startsWith('--builds='));
  assert.ok(!/standvast/.test(b));
});
t('keurTestbank: ALLES OK zonder events.jsonl is geen groen', () => {
  const d = path.join(tmp, 'tb'); fs.mkdirSync(d, { recursive: true });
  assert.equal(keurTestbank({ code: 0, out: 'ALLES OK' }, d).status, 'FAIL');
  fs.writeFileSync(path.join(d, 'events.jsonl'), '{}\n');
  assert.equal(keurTestbank({ code: 0, out: 'ALLES OK' }, d).status, 'PASS');
  assert.equal(keurTestbank({ code: 1, out: 'PROBLEMEN:\n- gast zag geen trekker\n' }, d).status, 'FAIL');
});
t('keurCensus: zonder census() is het een SKIP', () => {
  const d = path.join(tmp, 'cs');
  assert.equal(keurCensus({ out: '[perf-script] {"censusBeschikbaar":false}' }, d).status, 'SKIP');
  assert.equal(keurCensus({ out: 'niets' }, d).status, 'FAIL');
});
t('beeldpagina: groepen en A/B-paren', () => {
  const o = path.join(tmp, 'pg');
  for (const f of ['beeld/ab-aan/a.png', 'beeld/ab-standvast/a.png', 'beeld/camerapunten/b.png', 'samen/rijden/s.png', 'prof/x.png']) { fs.mkdirSync(path.dirname(path.join(o, f)), { recursive: true }); fs.writeFileSync(path.join(o, f), 'x'); }
  const r = bouwBeeldPagina(o);
  assert.equal(r.beelden, 4); assert.equal(r.ab, 1);
  const html = fs.readFileSync(path.join(o, 'beelden.html'), 'utf8');
  assert.match(html, /\?perfoff=standvast/); assert.ok(!html.includes('prof/x.png'));
});
t('rapport telt per status', () => {
  const r = maakRapport(leesOpties(['--onderdeel=smoke']), [{ onderdeel: 'smoke', id: 'a', titel: 'x', status: 'PASS', secs: 1, detail: '' }, { onderdeel: 'samen', id: 'b', titel: 'y', status: 'HANDMATIG', secs: 0, detail: 'z' }], { stempel: 's', game: 'g', commit: 'c', machine: 'm' });
  assert.match(r, /1 geslaagd, 0 mislukt, 0 tijdslimiet, 0 overgeslagen, 1 handmatig/);
});

// tijdslimiet: een stap die blijft hangen wordt gedood (eigen PID), een snelle stap niet
const r1 = await draai({ cmd: process.execPath, args: ['-e', 'setInterval(()=>{},1000)'], env: {}, ms: 1500, dir: path.join(tmp, 'h1') }, { prioriteit: 'onder' });
assert.ok(r1.timedOut); n++;
const r2 = await draai({ cmd: process.execPath, args: ['-e', 'console.log("hoi")'], env: {}, ms: 20000, dir: path.join(tmp, 'h2') }, { prioriteit: 'onder' });
assert.equal(r2.code, 0); assert.match(r2.out, /hoi/); assert.ok(fs.existsSync(path.join(tmp, 'h2', 'stap.log'))); n++;

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`electron_ronde_test: ${n} groepen geslaagd`);
