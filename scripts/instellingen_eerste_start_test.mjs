// Instellingen die de speler in het hoofdmenu kiest, blijven van de speler (29-11, eigenaar: "andere instellingen voorgeschoteld").
// Oorzaak: de automatische beeldmeting bij de eerste start (startscreen.js benchmarkFirstRun) liep zodra de beeldinstellingen nog
// gelijk waren aan de standaard, ook als de speler die stand zelf had gekozen (bijvoorbeeld Hoog of Beeld herstellen). Nu telt een
// eigen beeldkeuze als advies-marker. Pure test met een geheugenopslag; schrijft nooit naar echte opslag.
//   node scripts/instellingen_eerste_start_test.mjs
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { firstRunMeasureDue, noteGfxChoiceByPlayer, readAdvice, isDefaultGfx, GFX_KEYS, applyPreset } = await import('../game/js/gfxprofile.js');
const { setSetting, getSettings, flushSettings } = await import('../game/js/settings.js');
let n = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// 1. verse start zonder keuze: de meting is aan de beurt
eq(firstRunMeasureDue({ hasSave: false, isDefault: isDefaultGfx(), advice: readAdvice() }), true, 'verse start, standaardbeeld, geen advies: meten');
// 2. een eigen keuze die toevallig de standaard is, blokkeert de meting
applyPreset('vlot');
eq(noteGfxChoiceByPlayer('quality'), true, 'een beeldsleutel zet de marker');
eq(readAdvice(), 'speler', 'marker in de adviesopslag');
eq(firstRunMeasureDue({ hasSave: false, isDefault: isDefaultGfx(), advice: readAdvice() }), false, 'gekozen Hoog (= standaard): niet overschrijven met de meting');
// 3. een sleutel buiten het beeld zet niets (volume, taal, toetsen)
mem.clear();
for (const k of ['sfxVolume', 'musicVolume', 'keyBinds', 'difficulty', 'language']) eq(noteGfxChoiceByPlayer(k), false, `${k} is geen beeldkeuze`);
eq(readAdvice(), null, 'nog geen marker');
// 4. een bestaand advies blijft staan
localStorage.setItem('gde-gfx-advice', 'toegepast:laag');
eq(noteGfxChoiceByPlayer('shadows'), false, 'bestaand advies niet overschreven');
eq(readAdvice(), 'toegepast:laag', 'advies ongewijzigd');
// 5. een bestaande save meet nooit
eq(firstRunMeasureDue({ hasSave: true, isDefault: true, advice: null }), false, 'bestaande save: geen meting');
// 6. alle beeldsleutels tellen en de instellingen zelf blijven bewaard na de keuze
mem.clear();
for (const k of GFX_KEYS) { mem.delete('gde-gfx-advice'); eq(noteGfxChoiceByPlayer(k), true, `${k} telt als keuze`); }
setSetting('quality', 'laag'); setSetting('shadows', false); setSetting('sfxVolume', 0.3); setSetting('drawDistance', 'kort'); flushSettings();
const bewaard = JSON.parse(mem.get('gde-settings'));
eq([bewaard.quality, bewaard.shadows, bewaard.sfxVolume, bewaard.drawDistance], ['laag', false, 0.3, 'kort'], 'keuzes staan in gde-settings');
eq([getSettings().quality, getSettings().shadows], ['laag', false], 'en in het geheugen');
console.log(`instellingen_eerste_start_test: ${n} controles groen`);
