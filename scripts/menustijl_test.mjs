// #1479 (S7, #1064/#997; UI-scorekaart 0.70 punten 7 en 9): één tabstijl en één kopstijl in de menu's, en "Nu" als chip.
// Leest de CSS en de bron; de beelden staan in docs/kwaliteit-0.70/fase2/S7/.
//   node scripts/menustijl_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const zeef = read('game/js/ds-menu-zeef.css'), pm = read('game/js/pausemenu.css'), ui = read('game/js/todoui.js'), kc = read('game/js/ds-keycap.css');

// tabs: geen pillen meer op papier; de gekozen tab is een streep eronder, zoals Spel en Instellingen
const tabRegels = zeef.split(/\r?\n/).filter((l) => /\) \.m-tab(\[aria-selected="true"\])? \{/.test(l));
assert.ok(tabRegels.length >= 2, 'de tabregels van het papier zijn er');
for (const r of tabRegels) {
  assert.ok(!/border-radius: var\(--ds-r-pil\)/.test(r) && !/background: var\(--ds-c-ink-inkt\)/.test(r) && !/background: var\(--ds-c-sel-vlak\)/.test(r), 'geen pil: ' + r.slice(-120));
}
assert.ok(tabRegels.some((r) => /aria-selected="true"\] \{[^}]*box-shadow: inset 0 -6px 0 var\(--ds-c-ink-bord\)/.test(r)), 'de gekozen tab heeft de streep van 6 px, net als #pause-menu.gm');
assert.ok(/#pause-menu\.gm \.m-tab\[aria-selected="true"\] \{ box-shadow: inset 0 -6px 0 var\(--ds-c-ink-bord\); \}/.test(pm), 'de basis is dezelfde streep');
// focusring met ruimte (de ring raakte de letters bij Instellingen, Besturing en Opslaan en stoppen)
assert.ok(/#pause-menu\.gm \.m-tab \{ padding: 0 8px; \}/.test(pm), 'een tab heeft ruimte opzij');
assert.ok(!/\[data-panel="settings"\] \.m-tablist \.m-tab:focus \{ outline-width: 2px; outline-offset: -2px; \}/.test(pm), 'geen ring die naar binnen valt');
assert.ok(/\.m-tablist \.m-tab:focus-visible, html\.pad-active #pause-menu\.gm \.m-tablist \.m-tab:focus \{ outline-offset: 2px;/.test(pm), 'de ring ligt buiten de tab');

// koppen: label boven de titel, en de titel van Spel met dezelfde maat en misdruk als de andere onderdelen
assert.ok(/#pause-menu \.pm-sheet-titles \.pm-sheet-eb \{ order: 0; \}/.test(pm) && /\.pm-sheet-titles \{ flex-direction: column;/.test(pm), 'het label staat boven de titel');
assert.ok(/#pause-menu \.sp-kop \.ds-z-kopband__titel \{ font-size: 60px;[^}]*text-shadow: var\(--ds-misdruk\)/.test(pm), 'de kop van Spel is dezelfde grote misdrukkop');
assert.ok(/\.pm-sheet-r \.pm-sheet-pos \{ position: absolute; width: 1px;/.test(pm), 'het losse groepslabel rechtsboven is weg (alleen voor de schermlezer)');

// Verhaal > Opdrachten: de huidige stap is een chip "Nu", zonder het selectievinkje dat als "klaar" las
assert.ok(/st === 'nu' \? chip\('primair', 'kan', 'Nu'\)/.test(ui), 'Nu is een chip');
assert.ok(/\.m-li\.m-li\[data-st="nu"\]\[aria-current="true"\]::after \{ content: none; \}/.test(ui), 'geen vinkje achter de huidige stap');

// toetsplaatjes in menu's (#1075): de vloer van 28 px in voetregels en knoppen, 24 px in lopende tekst
assert.ok(/:is\(#pause-menu, #shop-menu, \.gm\) \{ --ds-kc-floor: 24px; \}/.test(kc), 'menu: lopende tekst 24 px');
assert.ok(/:is\(#pause-menu, #shop-menu, \.gm\) :is\([^)]*\.m-foot[^)]*\.m-bp[^)]*\) \{ --ds-kc-floor: 28px; \}/.test(kc), 'menu: voetregel en knoppen 28 px');
console.log('menustijl_test ok');
