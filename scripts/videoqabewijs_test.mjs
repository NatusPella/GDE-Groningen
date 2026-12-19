// De releasegate-stap video-QA (#1302): het bewijs per commit, wat blokkeert en wat alleen een waarschuwing is.
//   node scripts/videoqabewijs_test.mjs
// Mutatiebewijs (#1298, 19-12): een afgekeurd bewijs dat niet blokkeert, een bewijs van een andere commit dat groen blijft of
// een ontbrekend bewijs dat 'ok' meldt laat elk een controle falen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkVideoQaBewijs, maakBewijs, VIDEOQA_FILE } from './release/videoqabewijs.mjs';
import { beoordeelRun, leesScenario } from './videoqa/gate_bewijs.mjs';

let n = 0;
const t = (naam, f) => { f(); n++; };
const nu = '2026-12-19', sha = 'abcdef0123456789';
const goed = { datum: '2026-12-18', commit: sha, status: 'akkoord', minuten: 30, delen: 3, kandidaten: 2 };

t('een goed bewijs voor deze commit is groen', () => {
  const r = checkVideoQaBewijs(goed, { commit: sha, vandaag: nu });
  assert.ok(r.ok && !r.blokkeert && r.waarschuwingen.length === 0, JSON.stringify(r));
  assert.match(r.samenvatting, /akkoord, 30 min/);
});
t('zonder bewijs is de stap nooit stil groen: een waarschuwing, met GDE_VIDEOQA_VERPLICHT een blokkade', () => {
  const r = checkVideoQaBewijs(null, { commit: sha, vandaag: nu });
  assert.ok(!r.ok && !r.blokkeert && r.waarschuwingen.length === 1 && /ontbreekt/.test(r.samenvatting));
  const v = checkVideoQaBewijs(undefined, { commit: sha, vandaag: nu, verplicht: true });
  assert.ok(!v.ok && v.blokkeert && v.problemen.length === 1);
});
t('een afgekeurd bewijs blokkeert altijd, met de redenen erbij', () => {
  const b = { ...goed, status: 'afgekeurd', redenen: ['2x zwart (hard probleem volgens het scenario)'] };
  const r = checkVideoQaBewijs(b, { commit: sha, vandaag: nu });
  assert.ok(r.blokkeert && !r.ok && /zwart/.test(r.problemen[0]), JSON.stringify(r));
});
t('een bewijs van een andere commit, te oud of te kort is een waarschuwing', () => {
  assert.ok(checkVideoQaBewijs({ ...goed, commit: '1111111111aaaa' }, { commit: sha, vandaag: nu }).waarschuwingen.some((x) => /commit 1111111111/.test(x)));
  assert.ok(checkVideoQaBewijs({ ...goed, datum: '2026-11-01' }, { commit: sha, vandaag: nu }).waarschuwingen.some((x) => /ouder dan 14/.test(x)));
  assert.ok(checkVideoQaBewijs({ ...goed, minuten: 12 }, { commit: sha, vandaag: nu }).waarschuwingen.some((x) => /vraagt 30/.test(x)));
  assert.ok(checkVideoQaBewijs({ ...goed, datum: '2027-01-01' }, { commit: sha, vandaag: nu }).waarschuwingen.some((x) => /toekomst/.test(x)));
  const v = checkVideoQaBewijs({ ...goed, commit: '1111111111aaaa' }, { commit: sha, vandaag: nu, verplicht: true });
  assert.ok(v.blokkeert, 'verplicht: een bewijs van een andere commit blokkeert');
});
t('maakBewijs: van een oordeel van beoordeelRun naar het bestand per commit', () => {
  const sc = leesScenario();
  const sam = { opgenomenSeconden: 1800, doelGehaald: true };
  const deel = (zwart) => ({ naam: 'deel-01', analyse: { stat: { zwart, nanRegels: 0, consoleGroepen: {} }, kandidaten: [] } });
  const ok = maakBewijs(beoordeelRun(sam, [deel(0)], sc), { commit: sha, datum: nu });
  assert.deepEqual([ok.status, ok.commit, ok.minuten, ok.delen], ['akkoord', sha, 30, 1]);
  const slecht = maakBewijs(beoordeelRun(sam, [deel(3)], sc), { commit: sha, datum: nu });
  assert.equal(slecht.status, 'afgekeurd'); assert.ok(slecht.redenen.length >= 1);
  assert.ok(checkVideoQaBewijs(slecht, { commit: sha, vandaag: nu }).blokkeert, 'een afgekeurde run kan niet als bewijs door de poort');
  assert.equal(maakBewijs(beoordeelRun(null, [], sc), { commit: sha }).status, 'afgekeurd', 'geen run is nooit akkoord');
});
t('de releasegate leest het bewijs en laat een blokkade het verdict afkeuren', () => {
  const g = fs.readFileSync(new URL('./release_gate.mjs', import.meta.url), 'utf8'); // bedrading: bewust bronscan (verify draait niet zonder gate-rapport)
  assert.ok(g.includes("checkVideoQaBewijs(vqBewijs, { commit: gate.commit || commit, verplicht: process.env.GDE_VIDEOQA_VERPLICHT === '1' })") && g.includes('if (vq.blokkeert) { v.ok = false;'));
  assert.ok(VIDEOQA_FILE === 'release/videoqa-bewijs.json');
});
console.log(`videoqabewijs_test: ${n}/${n} ok`);
