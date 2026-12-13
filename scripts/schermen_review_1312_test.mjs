// Beeldreview 13-12 (docs/SCHERMEN-REVIEW-13-12.md): de reparaties die uit de beelden kwamen blijven staan.
//   node scripts/schermen_review_1312_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const t = (naam, fn) => { fn(); n++; };

t('B1 tabstreep: de lijn is 100 px breed en schaalt met breedte / 100 (geen 1 px die onder de menuzoom naar een hele pixel afrondt)', () => {
  const css = read('game/js/ds-micro.css');
  const blok = css.slice(css.indexOf('.ds-m-tabs__lijn {'), css.indexOf('}', css.indexOf('.ds-m-tabs__lijn {')));
  assert.ok(blok.includes('width: 100px;'), 'de lijn is 100 px breed');
  assert.ok(blok.includes('scaleX(calc(var(--ds-m-tab-w, 0) / 100))'), 'de schaal is breedte / 100');
  assert.ok(!blok.includes('width: 1px;'));
});

t('B2 Land en bedrijf: de blokken van Overzicht, Bedrijven, Te koop, Snackwagen en Club krimpen niet (kop van een sectiekaart blijft heel)', () => {
  assert.ok(read('game/js/farm.css').includes('#pause-menu .pm-vsub.pm-bezit-sub > * { flex-shrink: 0; }'));
});

t('B3 Spullen: de waardeplaatjes houden marge tot de rand van het blad', () => {
  assert.ok(read('game/js/ds-bezit.css').includes('.pm-inner > .bz-kop, #pause-menu [data-panel="spullen"] > .bz-kop { padding-right: var(--ds-s-5);'));
});

t('B4 Over: de datum staat los van het versienummer en de koppen dragen de zeefdrukletter', () => {
  const css = read('game/js/pausemenu.css');
  assert.ok(css.includes('#pause-menu .pm-over h3 small { margin-left: 12px;'));
  assert.ok(css.includes('#pause-menu .pm-over :is(h3, h4, .m-disc b) { font-family: var(--ds-font-zeef-kop);'));
});

t('B5 telefoonkaart: de afzender (13 px) heeft geen misdruk', () => {
  const css = read('game/js/phonefeed.css');
  const regel = css.split(/\r?\n/).find((r) => r.startsWith('#hud .pf-card .pf-from.ds-z-kaart__titel'));
  assert.ok(regel && regel.includes('text-shadow: none;'));
});

t('B6 winkel: minimap en wijkkaart staan niet onder het winkelblad, de voetregel is een kaart', () => {
  assert.ok(read('game/js/hud_panel.css').includes('body.shop-open #hud :is(.hud-mission, .hud-minimap-wrap, .hud-location) { visibility: hidden; }'));
  assert.ok(read('game/js/shopui.css').includes('#shop-menu.gm-zeef .m-foot, #shop-menu .gm-zeef .m-foot { min-height: var(--ds-s-7); gap: var(--ds-s-5); border-radius: var(--ds-r); }'));
});

t('B7 Voetbal: een bladbrede bordkaart staat recht (schuin raakte hij de knop eronder)', () => {
  const js = read('game/js/voetbalcarriereui.js');
  assert.ok(!js.includes('ds-z-kaart ds-z-kaart--bord ds-m-binnen on'));
  assert.equal(js.split('ds-z-kaart ds-z-kaart--bord ds-z-kaart--recht ds-m-binnen on').length - 1, 3);
});

t('B8 Cheats: de omrande rijen beginnen op de bladmarge', () => {
  assert.ok(read('game/js/pausemenu.css').includes('#pause-menu [data-panel="streken"] .m-list.pm-slist { margin-left: 0; }'));
});

t('U2 opstartfout: de knop Opnieuw laden staat in de laadkaart (.bt-load) in zeefdrukstijl (ds-z-knop), niet wit op papier', () => {
  const js = read('game/js/main.js');
  const blok = js.slice(js.indexOf('function showBootFailure'), js.indexOf('function armBootWatchdog'));
  assert.ok(blok.includes("box.querySelector('.bt-load')"));
  assert.ok(!blok.includes('var(--ds-c-wit)'));
  assert.ok(blok.includes("knop.className = 'ds-z-knop'"), 'de knop gebruikt de zeefdruk-knopklasse');
});

t('U3 laadscherm: alleen de balk dimt na het laden, de statusregel niet', () => {
  const html = read('game/index.html');
  assert.ok(html.includes('#loading.ready .ld-bar { opacity: 0.55; }'));
  assert.ok(!html.includes('#loading.ready .ld-bar, #loading.ready .ld-status'));
});

t('U4 focusring met controller: de ring volgt het oppervlak (--ds-focus-pad: inkt op papier, crème alleen op donker glas), niet vast crème', () => {
  assert.ok(read('game/js/a11y.css').includes('outline: 2px solid var(--ds-focus-pad, var(--ds-c-ink-inkt)) !important;'));
});

console.log(`schermen_review_1312_test: ${n} controles ok`);
