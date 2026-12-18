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
console.log('hudmarge_test: ok');
