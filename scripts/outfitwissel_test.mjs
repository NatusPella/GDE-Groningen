// Outfits bewaren, wisselen en weggooien in de kast (golf4-g2-npc, clothingpanel.js).
import fs from 'node:fs';
import { resetClothing, givePiece, wearPiece, savePreset, presetsOf, wearPreset, clearPreset } from '../game/js/clothing.js';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
resetClothing();
savePreset('tammo', 0, 'Zondag');
ok(presetsOf('tammo')[0] && presetsOf('tammo')[0].name === 'Zondag', 'bewaard');
givePiece('tammo', 'jack.groen'); wearPiece('tammo', 'jack.groen');
savePreset('tammo', 1, 'Werk');
ok(wearPreset('tammo', 0).ok, 'wisselen naar een bewaarde outfit');
ok(clearPreset('tammo', 1) && presetsOf('tammo')[1] === null, 'weggooien haalt alleen de bewaarde outfit weg');
ok(!clearPreset('tammo', 9), 'een plek die niet bestaat');
const src = fs.readFileSync(new URL('../game/js/clothingpanel.js', import.meta.url), 'utf8');
ok(src.includes("id: 'cx-' + i") && src.includes('clearPreset(ch, i)'), 'de kast biedt Weggooien aan');
console.log(`outfitwissel_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
