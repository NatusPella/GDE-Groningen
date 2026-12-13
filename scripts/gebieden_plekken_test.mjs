// Veroveren in het Ommeland (#1482): gebieden met te weinig te doen (Pekela, Stadskanaal en de rest van het Ommeland hadden nul taken) krijgen de
// herkenbare plekken (kerken, molens, kastelen, stations) als reservetaak. Op de echte grenzen en de echte taken van het spel.
// Gebieden die al veroverbaar waren veranderen niet (een eerder veroverde buurt blijft veroverd). Samen spelen: elke speler telt in zijn eigen profiel.
//   node scripts/gebieden_plekken_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const { ontvouw } = await import('../game/js/grenzen.js');
const G = await import('../game/js/gebieden.js');
const B = await import('../game/js/gebiedenbronnen.js');
const { HERKENNINGSPUNTEN } = await import('../game/js/herkenningspunten.js');

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const grenzen = ontvouw(JSON.parse(fs.readFileSync(fileURLToPath(new URL('../game/grenzen.json', import.meta.url)), 'utf8')));
const taken = B.verzamelTaken();
const zonder = G.bouwIndeling({ grenzen, taken });
const met = G.bouwIndeling({ grenzen, taken, reserve: B.reservePlekken() });
const vb = (ind, niveau) => ind.gebieden.filter((g) => g.niveau === niveau && g.veroverbaar).length;

t('de reserve is er voor elk herkenningspunt en elk id past in de sleutel', () => {
  const r = B.reservePlekken();
  assert.equal(r.length, HERKENNINGSPUNTEN.length);
  assert.ok(r.every((x) => x.id.startsWith('p:') && x.id.length <= 80 && x.soort === 'plek' && Number.isFinite(x.x)));
});
t('zonder reserve verandert er niets (oude indeling blijft gelijk)', () => {
  const again = G.bouwIndeling({ grenzen, taken });
  assert.deepEqual(again.gebieden.map((g) => g.taken.length), zonder.gebieden.map((g) => g.taken.length));
  assert.equal(zonder.plekken.length, 0);
});
t('wat al veroverbaar was blijft precies hetzelfde (geen verschoven titels)', () => {
  for (const g of zonder.gebieden) {
    const m = met.gebied.get(g.id);
    if (g.taken.length >= G.MIN_TAKEN && g.niveau === 'buurt') assert.deepEqual(m.taken, g.taken, g.naam);
  }
});
t('er komen echt veroverbare gebieden bij, en het Ommeland krijgt taken', () => {
  const voor = vb(zonder, 'woonplaats') + vb(zonder, 'buurt'), na = vb(met, 'woonplaats') + vb(met, 'buurt');
  console.log(`  veroverbaar: woonplaatsen ${vb(zonder, 'woonplaats')} -> ${vb(met, 'woonplaats')}, buurten ${vb(zonder, 'buurt')} -> ${vb(met, 'buurt')}, plekken als taak ${met.plekken.length}`);
  assert.ok(na > voor + 20, `${voor} -> ${na}`);
  assert.ok(met.plekken.length > 50);
});
t('Pekela en Stadskanaal zijn nu te veroveren', () => {
  for (const naam of ['Stadskanaal', 'Nieuwe Pekela', 'Oude Pekela']) {
    const g = met.gebieden.find((x) => x.niveau === 'woonplaats' && x.naam === naam);
    assert.ok(g, `${naam} bestaat`);
    console.log(`  ${naam}: ${zonder.gebied.get(g.id).taken.length} -> ${g.taken.length} taken`);
    assert.ok(g.taken.length >= G.MIN_TAKEN && g.veroverbaar, `${naam}: ${g.taken.length} taken`);
  }
});
t('alle taken van een gebied doen veroverd het (via markeer)', () => {
  const p = G.nieuwProfiel();
  const g = met.gebieden.find((x) => x.niveau === 'woonplaats' && x.naam === 'Nieuwe Pekela');
  let r;
  for (const id of g.taken) r = G.markeer(p, met, id);
  assert.ok(G.voortgang(p, met, g.id).voltooid, 'alle taken gedaan: veroverd');
  assert.ok(r && Array.isArray(r.beloningen));
});
console.log(`gebieden_plekken_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
