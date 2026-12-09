// #1462 (S7, #1479): in de winkel op een liggende telefoon staat Kopen altijd in beeld, en op aanraking geen toetsplaatjes.
// Leest de bron; het beeld (844x390 en 390x844, touch=1) staat in docs/kwaliteit-0.70/fase2/S7/.
//   node scripts/winkel_touch_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const css = read('game/js/shopui.css'), js = read('game/js/shopui.js'), kaart = read('game/js/ds-components.css');

// de oorzaak: de kaart (ds-z-kaart) knipt met overflow: hidden en is dan zelf de scrollhouder van de plakkende knoprij
assert.ok(/\.ds-z-kaart \{[^}]*overflow: hidden/.test(kaart), 'de kaart knipt (anders is de uitzondering niet meer nodig)');
assert.ok(/#shop-menu \.sm-detail \{ overflow: clip; \}/.test(css), 'de winkelkaart knipt met clip: geen scrollhouder, de knoprij plakt aan het rechterdeel');
assert.ok(/#shop-menu \.sm-buyrow \{[^}]*position: sticky/.test(css), 'de knoprij plakt');
assert.ok(/@media \(max-height: 500px\) \{\s*#shop-menu \.sm-buyrow \{ bottom: 0;[^}]*padding-right: \d+px/.test(css), 'liggend: de knop houdt de plek van weglopen vrij');

// geen toetsplaatjes op aanraking: niet in de koopknop, niet in de voetregel
assert.ok(/const toetsHint = \(\) => \(isPadActive\(\) \? PG\('a'\) : isTouchUi\(\) \? '' : keyTextHtml\('\{ENTER\}'\)\);/.test(js), 'koopknop zonder Enter op aanraking');
assert.ok(/!pad && isTouchUi\(\) \? hint\('', 'weglopen', 'sm-close'\)/.test(js), 'voetregel: alleen weglopen, zonder Esc');
assert.ok(/it\.disabled \|\| !toetsHint\(\) \? ''/.test(js), 'geen leeg toetsvak in de knop');
console.log('winkel_touch_test ok');
