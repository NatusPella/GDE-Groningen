// Geparkeerde auto's ploppen niet in beeld (kwaliteitsronde 0.70, S9; #1410, #1423): binnen NO_POP_R van een speler verschijnt een
// auto alleen achter een dicht scherm (laadscherm, opwarmfase) of in de eerste vulling van de wereld.
//   node scripts/parkeerpop_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const P = await import('../game/js/parkedcars.js');
let n = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };

t('de regel', () => {
  assert.equal(P.NO_POP_R, 60);
  assert.ok(!P.spawnAllowedAt(20) && !P.spawnAllowedAt(59.9), 'dichtbij en in het spel: niet');
  assert.ok(P.spawnAllowedAt(60) && P.spawnAllowedAt(130), 'vanaf 60 m wel');
  assert.ok(P.spawnAllowedAt(5, { covered: true }) && P.spawnAllowedAt(5, { grace: true }), 'achter een dicht scherm of in de eerste vulling wel');
  assert.ok(P.spawnAllowedAt(NaN), 'een onbekende afstand blokkeert niets');
});
t('dicht scherm', () => {
  assert.ok(P.parkedCovered({ loadHolds: { laadscherm: true } }) && P.parkedCovered({ bootWarming: true }));
  assert.ok(!P.parkedCovered({ loadHolds: { tuning: true } }) && !P.parkedCovered({}) && !P.parkedCovered(null));
});
t('bedrading', () => {
  const src = fs.readFileSync(new URL('../game/js/parkedcars.js', import.meta.url), 'utf8');
  assert.ok(/if \(ogen\.length && !spawnAllowedAt\(dichtstbij\(ogen, s\.x, s\.y\), mag\)\) continue;/.test(src), 'spawnInto gebruikt de regel, gemeten vanaf de spelers en niet vanaf het vooruitpunt');
  assert.ok(/fillUntil: \(Number\.isFinite\(world\.time\) \? world\.time : 0\) \+ FILL_GRACE_S/.test(src), 'de eerste vulling heeft een eigen tijd');
});
if (!process.exitCode) console.log(`parkeerpop_test: ${n}/${n} ok`);
