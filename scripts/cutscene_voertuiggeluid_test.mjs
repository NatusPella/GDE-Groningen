// Voertuiggeluid tijdens cutscenes (29-11): zodra een pauzerende scène begint zijn alle voertuiglussen stil,
// bij einde, overslaan of vervangen volgen ze weer de werkelijke stand.
//   node scripts/cutscene_voertuiggeluid_test.mjs
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = await import(pathToFileURL(path.join(ROOT, 'game/js/sfx/cutstil.js')).href);
const S = await import(pathToFileURL(path.join(ROOT, 'game/js/storyarc_nieuw.js')).href);
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ` (${info})` : ''}`); } };

// de stand van de wereld zoals cinematics.js pauseOn/pauseOff hem zet
const wereld = () => ({ cinematicPause: false });
const begin = (w, pause = true) => { if (pause) w.cinematicPause = true; };
const einde = (w) => { w.cinematicPause = false; };
const lussen = (w) => C.VOERTUIG_LUSSEN.map((l) => [l, C.lusPoort(l, w)]);

// alle scènes van het verhaal (plus de openingsfilm) beginnen stil en eindigen hervat
const ids = new Set(['C00.1', 'C00.2', 'C00.3']);
for (const st of S.STEPS || []) for (const sc of st.scenes || []) ids.add(sc);
ok(ids.size > 50, 'er zijn genoeg scènes om te controleren', String(ids.size));
for (const id of ids) {
  const w = wereld();
  ok(lussen(w).every(([, g]) => g === 1), `${id}: vóór de scène klinken de lussen`);
  begin(w);
  ok(lussen(w).every(([, g]) => g === 0), `${id}: bij het begin zijn alle voertuiglussen stil`);
  C.zetCutStil(w);
  ok(C.cutStil() === true, `${id}: de mixers lezen de stilte`);
  einde(w); C.zetCutStil(w);
  ok(lussen(w).every(([, g]) => g === 1) && C.cutStil() === false, `${id}: na het einde of overslaan klinken ze weer`);
}
// vervangen: einde en begin in dezelfde ronde blijft stil, daarna hervat
{
  const w = wereld(); begin(w); einde(w); begin(w);
  ok(lussen(w).every(([, g]) => g === 0), 'een vervangende scène blijft stil');
  einde(w); ok(lussen(w).every(([, g]) => g === 1), 'en hervat na de laatste');
}
// een scène zonder pauze (treinrit, autorit-intro) laat het voertuiggeluid staan
{ const w = wereld(); begin(w, false); ok(lussen(w).every(([, g]) => g === 1), 'zonder pauze blijft het voertuiggeluid staan'); }
ok(C.lusPoort('stem', { cinematicPause: true }) === 1, 'een lus buiten de lijst wordt niet gedempt');
ok(C.cutStilVoor(null) === false, 'zonder wereld geen stilte');
console.log(fails ? `cutscene_voertuiggeluid_test: ${fails} van ${n} mislukt` : `cutscene_voertuiggeluid_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
