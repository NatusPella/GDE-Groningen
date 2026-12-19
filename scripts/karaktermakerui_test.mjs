// Karaktermaker (19-12): het scherm laadt en een testrun slaat de kaart over (startscreen.js), zodat een test of verhaalrun nooit op een keuze wacht.
//   node scripts/karaktermakerui_test.mjs
import assert from 'node:assert/strict';
import '../scripts/node3d.mjs';

const UI = await import('../game/js/karaktermakerui.js');
assert.equal(typeof UI.askNewGameLook, 'function');
assert.equal(await UI.askNewGameLook({ testmodus: true }), false, 'een testrun slaat de karaktermaker over en kiest niets');
console.log('karaktermakerui_test: ok');
