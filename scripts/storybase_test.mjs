// De voortgang van een dienst- of bijbaanstap in de verhaalsave (audit toestandsmachines 13-12, nr. 6): twee van de drie rondes gedaan,
// afsluiten, de volgende dag door op twee van de drie. storybase.js is puur; het tweede deel draait de echte story.js (applyStorySave en
// getStorySave) om te laten zien dat het veld heen en terug gaat en dat een save zonder het veld laadt als altijd. story.js heeft THREE
// nodig voor zijn andere imports: scripts/node3d.mjs. De opslag is die van node3d.mjs (geheugen), nooit de echte sleutels.
//   node scripts/storybase_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
import { baseToSave, basesToSave, basesFromSave, restoreBase, BASE_FIELD } from '../game/js/storybase.js';
const A = await import('../game/js/storyarc.js');
const { applyStorySave, getStorySave } = await import('../game/js/story.js');

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log(`FAIL ${name}: ${String(e.message).split('\n').slice(0, 4).join(' / ')}`); } };

const DIENST = A.STEPS.find((s) => s.goal && s.goal.type === 'dienst' && s.goal.job && !s.elective);
const BAAN = A.STEPS.find((s) => s.goal && s.goal.type === 'sideJob');
assert.ok(DIENST && BAAN, 'het verhaal heeft een dienststap en een bijbaanstap');
const stepOf = (id) => A.STEP_BY_ID.get(id);

t('een dienst onderweg (reis) bewaart niets; in het werk bewaart hij de afstand sinds het begin en de fase', () => {
  assert.equal(baseToSave(DIENST, { phase: 'reis', base: 0 }, 12), null);
  assert.deepEqual(baseToSave(DIENST, { phase: 'werk', base: 10 }, 12), { n: 2, phase: 'werk' });
  assert.deepEqual(baseToSave(DIENST, { phase: 'klaar', base: 10, rangGespeeld: true }, 13), { n: 3, phase: 'klaar', rang: true });
  assert.deepEqual(baseToSave(BAAN, { rounds: 4 }, 5), { n: 1 });
  assert.equal(baseToSave(BAAN, {}, 5), null, 'zonder begintelling niets');
  assert.equal(baseToSave({ id: 'x', goal: { type: 'shop' } }, { visits: 1 }, 5), null, 'alleen de stappen met herhalingen');
});

t('laden: de basis komt de bewaarde afstand onder de teller van dat moment te liggen, ook als de teller per sessie opnieuw begint', () => {
  const bases = basesFromSave({ [DIENST.id]: { n: 2, phase: 'werk' }, [BAAN.id]: { n: 1 } }, stepOf, () => false);
  const b = bases.get(DIENST.id);
  assert.deepEqual(b, { herstel: 2, phase: 'werk' });
  // de teller van een nieuwe sessie kan lager zijn dan toen (treinritten tellen per sessie): de afstand blijft 2
  assert.equal(restoreBase(DIENST, b, 0), true);
  assert.deepEqual(b, { phase: 'werk', base: -2 });
  assert.equal(0 - b.base, 2, 'twee van de drie rondes staan er nog');
  assert.equal(restoreBase(DIENST, b, 50), false, 'maar één keer');
  const j = bases.get(BAAN.id); restoreBase(BAAN, j, 7);
  assert.deepEqual(j, { rounds: 6 });
});

t('voor de stap is betreden bewaart een geladen basis wat de save zei (twee keer laden verliest niets)', () => {
  const bases = basesFromSave({ [DIENST.id]: { n: 2, phase: 'werk', rang: true } }, stepOf, () => false);
  assert.deepEqual(basesToSave(bases, stepOf, () => false, () => 999), { [DIENST.id]: { n: 2, phase: 'werk', rang: true } });
});

t('een kapot of vreemd veld wordt weggelaten: onbekende stap, afgeronde stap, negatief getal, verkeerde fase, geen object', () => {
  const kapot = { onbekend: { n: 1 }, [DIENST.id]: { n: -1, phase: 'werk' }, [BAAN.id]: 'tekst' };
  assert.equal(basesFromSave(kapot, stepOf, () => false).size, 0);
  assert.equal(basesFromSave({ [DIENST.id]: { n: 1, phase: 'reis' } }, stepOf, () => false).size, 0, 'een dienst onderweg begint gewoon opnieuw');
  assert.equal(basesFromSave({ [DIENST.id]: { n: 1, phase: 'werk' } }, stepOf, () => true).size, 0, 'een stap die al gedaan is');
  for (const x of [null, undefined, 'x', 3, []]) assert.equal(basesFromSave(x, stepOf, () => false).size, 0);
  assert.equal(basesFromSave({ [DIENST.id]: { n: 1e9, phase: 'werk' } }, stepOf, () => false).get(DIENST.id).herstel, 9999, 'een absurd getal wordt begrensd');
  assert.deepEqual(Object.keys(BASE_FIELD).sort(), ['dienst', 'padel', 'sideJob', 'train']);
});

// ---- de echte story.js: het veld gaat heen en terug, en het oude formaat blijft werken
const voor = (id) => A.STEPS.slice(0, A.STEPS.findIndex((s) => s.id === id)).filter((s) => !s.elective).map((s) => s.id);
const save = (extra = {}) => ({ v: 2, done: voor(DIENST.id), skipped: [], fails: {}, waived: [], voorschot: [], cards: [], flags: [], ...extra });

t('story.js: een save met bases geeft bij de volgende save dezelfde bases terug (formaat v:2, veld bases)', () => {
  applyStorySave(save({ bases: { [DIENST.id]: { n: 2, phase: 'werk' } } }));
  const s = getStorySave();
  assert.equal(s.v, 2, 'het formaat blijft v:2');
  assert.deepEqual(s.bases, { [DIENST.id]: { n: 2, phase: 'werk' } });
});

t('story.js: een save zonder het veld (elke save van voor 13-12) laadt als altijd en schrijft geen leeg veld', () => {
  applyStorySave(save());
  const s = getStorySave();
  assert.equal('bases' in s, false);
  assert.deepEqual(new Set(s.done), new Set([...save().done, ...s.done]), 'de gedane stappen blijven');
});

t('story.js: een kapot veld bases breekt de lading niet', () => {
  for (const bases of ['kapot', 7, [1, 2], { [DIENST.id]: null, x: { n: 'a' } }]) {
    applyStorySave(save({ bases }));
    assert.equal('bases' in getStorySave(), false);
  }
});

console.log(fails ? `storybase_test: ${fails} van ${n} fout` : `storybase_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
