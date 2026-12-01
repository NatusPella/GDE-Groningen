// Het tempo van de eerste minuten (2-12, ux-b): na de openingsfilm (C00.3, bij de flat) speelt de flat-scène (h1x-flat, 9 regels, ca. 38 s) als gesprek
// terwijl je al kunt lopen, niet als tweede film. De regie van de scène blijft staan (voor een herhaling en voor de regietests); alle regels blijven
// gesproken en ondertiteld, niets is geschrapt, er is geen nieuwe stem nodig. De Vismarkt-scène (h1-vismarkt, 21 s) en M01.1 blijven film.
//   node scripts/opening_tempo_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const { MORE_SPECS } = await import('../game/js/cutscenes_akte1.js');
await import('../game/js/cutscenes_first_days.js');
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const src = fs.readFileSync(new URL('../game/js/storyfun.js', import.meta.url), 'utf8');
let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok    ' + naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL  ' + naam + '\n      ' + (e.message || e)); } };
t('h1x-flat speelt als gesprek (ambient) en houdt zijn regie', () => {
  const s = MORE_SPECS['h1x-flat'];
  assert.ok(s && s.ambient === true && Array.isArray(s.beats) && s.beats.length >= 5);
});
t('playStepScene geeft false voor een ambient scène, zodat story.js het gesprek speelt', () => assert.match(src, /if \(spec\.ambient\) return false;/));
t('alle regels van de flat-scène staan nog in het script (niets geschrapt)', () => {
  const sc = script.scenes.find((q) => q.id === 'h1x-flat');
  assert.ok(sc && sc.lines.filter((l) => l.text).length >= 9);
});
t('de Vismarkt-scène blijft een film', () => assert.ok(!MORE_SPECS['h1-vismarkt'] || !MORE_SPECS['h1-vismarkt'].ambient));
console.log(`opening_tempo_test: ${n - fails}/${n} ok`);
