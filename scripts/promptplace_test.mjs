// #1442 (S7, #1479): een wereldprompt valt niet over het doel of de routekaart bovenin, maar schuift eronder.
//   node scripts/promptplace_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { belowTopCards } from '../game/js/promptplace.js';

const vh = 390; // liggende telefoon
const doel = { left: 12, top: 10, right: 300, bottom: 96 };
// over het doel: onder het doel met 8 px lucht
assert.equal(belowTopCards({ left: 100, right: 260, top: 40, bottom: 71 }, [doel], vh), 96 + 8 - 40);
// naast het doel: blijft staan
assert.equal(belowTopCards({ left: 320, right: 480, top: 40, bottom: 71 }, [doel], vh), 0);
// al onder het doel: blijft staan
assert.equal(belowTopCards({ left: 100, right: 260, top: 120, bottom: 151 }, [doel], vh), 0);
// een kaart in de onderste helft (stapel, minikaart) telt niet
assert.equal(belowTopCards({ left: 600, right: 760, top: 300, bottom: 331 }, [{ left: 580, top: 280, right: 840, bottom: 386 }], vh), 0);
// twee kaarten onder elkaar (doel en routekaart): onder de onderste
const route = { left: 12, top: 100, right: 300, bottom: 150 };
assert.equal(belowTopCards({ left: 100, right: 260, top: 40, bottom: 71 }, [doel, route], vh), 150 + 8 - 40);
assert.equal(belowTopCards({ left: 100, right: 260, top: 40, bottom: 71 }, [route, doel], vh), 150 + 8 - 40, "ook in de andere volgorde");
// nooit onder de onderrand van het scherm
assert.ok(belowTopCards({ left: 100, right: 260, top: 40, bottom: 371 }, [doel], vh) <= vh - 4 - 371);
// prompts.js gebruikt hem op de gemeten chip, met dezelfde lijst kaarten als de spraakbubbels
const src = fs.readFileSync(new URL('../game/js/prompts.js', import.meta.url), 'utf8');
assert.ok(/belowTopCards\(\{ left: cr\.left \+ dx, right: cr\.right \+ dx, top: cr\.top, bottom: cr\.bottom \}, obstacleCache\.list, window\.innerHeight, 8 \* ui\)/.test(src), 'prompts.js klemt de chip onder de kaarten');
console.log('promptplace_test ok');

// staand op touch: het doel (zone B) eindigt voor de knoppen Meer en Pauze rechtsboven (gemeten in touch.js)
const touch = fs.readFileSync(new URL('../game/js/touch.js', import.meta.url), 'utf8');
assert.ok(/function markTopRight\(\)[\s\S]{0,300}querySelectorAll\('\.t-more, \.t-pause'\)[\s\S]{0,200}--t-tr-left/.test(touch), 'touch.js meet de linkerrand van de knoppen rechtsboven');
assert.ok(/html\.touch-device\.touch-portrait #hud \.hud-zone-b \{ right: max\(var\(--hud-edge\), calc\(\(100vw - var\(--t-tr-left, 100vw\)\) \/ var\(--ui, 1\) \+ 8px\)\); \}/.test(touch), 'zone B houdt de hoek vrij');
console.log('promptplace_test: zones ok');
