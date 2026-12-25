// De DOM-laag van de Serverbrowser (game/js/serverbrowserui.js) laadt zonder DOM en zegt dat hij dicht is; de logica staat in serverbrowser.js
// (scripts/serverbrowser_test.mjs) en de echte schermstroom in de testbank (hoofdmenu). Eerlijk: dit toetst alleen de koppeling, niet het tekenen.
//   node scripts/serverbrowserui_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openServerbrowser, isServerbrowserOpen } from '../game/js/serverbrowserui.js';

assert.equal(typeof openServerbrowser, 'function', 'openServerbrowser bestaat');
assert.equal(isServerbrowserOpen(), false, 'zonder aanroep is de browser dicht');
const bron = fs.readFileSync(new URL('../game/js/serverbrowserui.js', import.meta.url), 'utf8');
for (const act of ['ververs', 'opnieuw', 'zoek-wis', 'host', 'code', 'terug', 'rij']) assert.ok(bron.includes(`data-act="${act}"`) || bron.includes(`a === '${act}'`), `de actie ${act} is bedraad`);
assert.ok(bron.includes('[data-act="opnieuw"]') && bron.includes('[data-act="zoek-wis"]'), 'de herstelknoppen zitten in de focusring');
console.log('serverbrowserui_test: ok (7 controles)');
