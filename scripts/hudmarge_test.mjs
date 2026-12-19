// De HUD-afstand tot de schermrand (#1617): overscan en ultrabrede schermen.
//   node scripts/hudmarge_test.mjs
import assert from 'node:assert/strict';
import { hudEdge, HUD_MARGE, HUD_MARGE_KEUZES } from '../game/js/hudlook.js';
import { defaultSettings } from '../game/js/settings.js';

const basis = hudEdge(2560, 1080, 1);
assert.equal(hudEdge(2560, 1080, 1, 'normaal'), basis, 'normaal verandert niets');
assert.equal(hudEdge(2560, 1080, 1), basis, 'zonder keuze is het normaal');
assert.equal(hudEdge(2560, 1080, 1, 'ruim'), basis + HUD_MARGE.ruim);
assert.equal(hudEdge(2560, 1080, 1, 'extra'), basis + HUD_MARGE.extra);
assert.equal(hudEdge(2560, 1080, 1, 'onzin'), basis, 'een onbekende keuze valt op normaal');
assert.ok(hudEdge(0, 0, 1, 'extra') > hudEdge(0, 0, 1), 'ook een nog niet gemeten venster geeft een getal');
assert.deepEqual(HUD_MARGE_KEUZES, ['normaal', 'ruim', 'extra']);
assert.equal(defaultSettings().hudMarge, 'normaal');
import { ultrabreedExtra, ULTRABREED_MAX } from '../game/js/hudlook.js';
assert.equal(ultrabreedExtra(1920, 1080, 1), 0, '16:9 schuift niet');
assert.equal(ultrabreedExtra(2160, 1080, 1), 0, 'precies 2:1 schuift niet');
assert.ok(ultrabreedExtra(2400, 1080, 1) > 0 && ultrabreedExtra(2400, 1080, 1) < ULTRABREED_MAX, 'een beetje breder schuift een beetje');
assert.equal(ultrabreedExtra(3440, 1440, 1), ULTRABREED_MAX, '21:9 en breder zit aan het plafond');
assert.equal(ultrabreedExtra(5120, 1440, 1), ULTRABREED_MAX, 'super ultrabreed ook');
assert.equal(ultrabreedExtra(NaN, 1080), 0); assert.equal(ultrabreedExtra(0, 0), 0);
assert.equal(hudEdge(3440, 1440, 1, 'normaal', true), hudEdge(3440, 1440, 1) + ULTRABREED_MAX, 'automatisch telt bij de rand op');
assert.equal(hudEdge(3440, 1440, 1, 'ruim', false), hudEdge(3440, 1440, 1) + HUD_MARGE.ruim, 'uit: alleen de eigen keuze');
assert.equal(defaultSettings().hudAutoBreed, true, 'standaard aan');
console.log('hudmarge_test: ok');
