// S13 (#1486): de HUD-overlap uit de live boerentest (docs/kwaliteit-0.70/fase2/S2): zones en rangorde in plaats van losse pixelschuiven.
//   node scripts/hud_zones_s13_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { belowTopCards } from '../game/js/promptplace.js';
import { hudModel, hudSig } from '../game/js/farmhud.js';
import { zetGastVeldPlekken, gastVeldPlekken } from '../game/js/farmstatus.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('  ok  ' + naam); };
const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

t('Spelers-pil heeft een eigen strook: zone E (prestatie) begint erboven, ook staand op touch', () => {
  assert.match(lees('hudcards.css'), /\.hud-cards-e \{[^}]*bottom: calc\([^;]*var\(--hud-pil-h, 0px\)\)/);
  assert.match(lees('touch.js'), /touch-portrait #hud \.hud-cards-e \{ bottom: calc\(max\([^;]*\+ var\(--hud-pil-h, 0px\)\)/);
  const ui = lees('coopspelersui.js');
  assert.ok(ui.includes("hud.style.setProperty('--hud-pil-h'") && ui.includes("hud.style.removeProperty('--hud-pil-h')"), 'de pil zet en wist zijn strook');
});

t('de ontdekmelding (Nieuwe streek) is een hindernis: een interactieprompt schuift eronder', () => {
  const sel = lees('prompts.js').match(/const OBSTACLE_SEL = ([^\n]*)/)[1];
  assert.ok(sel.includes('.hud-place.on .pl-name') && sel.includes('.hud-place.on .pl-kick'), 'naam en kicker van de melding tellen mee');
  // live boerentest 960x540: de chip 'Aanhanger laden' (top 8) onder WESTERKWARTIER (kicker 38..52, naam 60..112, regel 114..128)
  const chip = { left: 246, right: 460, top: 8, bottom: 40 };
  const melding = [{ left: 410, right: 550, top: 38, bottom: 52 }, { left: 280, right: 682, top: 60, bottom: 112 }, { left: 392, right: 570, top: 114, bottom: 128 }];
  const dy = belowTopCards(chip, melding, 540, 8);
  assert.equal(chip.top + dy, 128 + 8, 'onder de hele melding');
});

t('boerderij-HUD: een gekoppelde aanhanger ververst de regel (de vingerafdruk telt aanhanger en werktuig mee)', () => {
  const basis = { taak: null, veld: 'Wierdeakker', voortgang: 0, bezig: false, diesel: 0.89, snelheid: 0, band: null, lading: null, nodig: [], laadMax: 0, werktuig: false };
  const aan = { ...basis, laadMax: 8000, werktuig: true };
  assert.notEqual(hudSig(basis), hudSig(aan), 'zonder dit bleef de oude tekst staan');
  assert.equal(hudModel(basis).nu, 'Koppel een werktuig met {E}');
  assert.equal(hudModel(aan).nu, 'Lege aanhanger: laad de oogst bij je erf met {E}');
  assert.equal(hudModel({ ...basis, werktuig: true }).nu, 'Rij naar een veld dat dit werk nodig heeft', 'een gekoppelde ploeg zonder werk zegt niet "koppel"');
  assert.ok(lees('boerderijwereld.js').includes('werktuig: !!r.werktuig, lading:'), 'de gast krijgt de werktuigvlag uit de rig-stand');
});

t('minikaart van de gast: de velden van de medespeler (EXTRA) staan als percelen op de kaart', () => {
  zetGastVeldPlekken(() => [{ x: 10, y: 20, statusId: 'geploegd' }]);
  assert.deepEqual(gastVeldPlekken(), [{ x: 10, y: 20, statusId: 'geploegd' }]);
  zetGastVeldPlekken(() => { throw new Error('stuk'); });
  assert.deepEqual(gastVeldPlekken(), [], 'een bron die faalt geeft niets');
  zetGastVeldPlekken(null);
  const pm = lees('perceelmap.js');
  assert.ok(pm.includes('for (const g of gastVeldPlekken())') && pm.includes("kind: `perceel-eigen-${g.statusId}`"), 'perceelMapSpots neemt ze op');
  assert.ok(lees('boerderijwereld.js').includes('zetGastVeldPlekken(() => [...gastVelden.values()]'), 'boerderijwereld meldt de gastvelden aan');
});

console.log(`hud_zones_s13_test: ${n}/${n}`);
