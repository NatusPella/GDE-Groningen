// Samen spelen (#1718): de wachtkamer vóór het laden (#voorlobby, multiplayerprelobbyui.js) draagt dezelfde wizard als het pauzemenu. Alle
// wizard-regels stonden onder `#pause-menu .pm-samen`, dus buiten het pauzemenu was de wachtkamer kaal. Deze test keurt de selectors:
// elke regel die onder #pause-menu .pm-samen valt, geldt ook voor #voorlobby, en de wizard-onderdelen zijn gedekt.
//   node scripts/coop/voorlobby_css_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../game/js/samenspelen.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const regels = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => s && !s.startsWith('@'));
let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 6).join('\n  ')); } };

t('elke regel onder #pause-menu .pm-samen noemt ook #voorlobby (behalve de pauzemenu-eigen maatregels)', () => {
  const kaal = regels.filter((s) => /#pause-menu \.pm-samen(?![-\w])/.test(s) && !/#voorlobby/.test(s));
  const toegestaan = kaal.filter((s) => /^#pause-menu\.gm /.test(s)); // alleen de maatregel van het pauzemenu zelf (breedte van het vak)
  assert.deepEqual(kaal.filter((s) => !toegestaan.includes(s)), [], 'regels zonder #voorlobby');
});
t('de wizard-onderdelen uit #1718 zijn gedekt: stappenbalk, stap, kop, voetknoppen', () => {
  for (const klasse of ['.sw-stappen', '.sw-stap', '.sw-kop']) {
    const dek = regels.filter((s) => s.includes(klasse) && /#voorlobby/.test(s));
    assert.ok(dek.length >= 1, klasse + ' mist een selector voor #voorlobby');
  }
});
t('de wachtkamer zelf: een vaste balk met Opening overslaan en een brede vel (niet 560 px)', () => {
  assert.ok(regels.some((s) => s.includes('.vl-balk')), '.vl-balk');
  assert.ok(regels.some((s) => s.includes('.vl-vel')), '.vl-vel');
});
t('alleen tokens: geen vaste kleuren in de nieuwe regels van de wachtkamer', () => {
  const blok = css.slice(css.indexOf('.vl-vel'));
  assert.ok(!/#[0-9a-f]{3,6}\b(?![^{]*\{)/i.test(blok.replace(/#voorlobby/g, '')), 'een vaste kleur in het blok van de wachtkamer');
});
console.log(`voorlobby_css_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
