import assert from 'node:assert/strict';
import { wantsTeleport, plekNaam } from '../game/js/kaartteleport.js';

assert.equal(wantsTeleport({}), false, 'gewone klik: geen teleport');
assert.equal(wantsTeleport({ shift: true }), false, 'shift+klik zonder instelling: geen teleport (standaard uit, #1479)');
assert.equal(wantsTeleport({ shift: true, enabled: true }), true, 'instelling aan: shift+klik verplaatst je');
assert.equal(wantsTeleport({ shift: true, enabled: false }), false, 'instelling uit: shift+klik doet niets');
assert.equal(wantsTeleport({ enabled: true }), false);
assert.equal(wantsTeleport({ teleportMode: true }), true, 'de cheat Overal en nergens blijft werken');
assert.equal(wantsTeleport({ teleportMode: true, enabled: false }), true);
assert.equal(plekNaam('Hoofdstraat', 'Binnenstad'), 'Hoofdstraat');
assert.equal(plekNaam('', null, 'Binnenstad'), 'Binnenstad');
assert.equal(plekNaam(undefined, ' '), 'deze plek');
// #1479: de standaard is uit, de schakelaar staat onder Toegankelijkheid, en een oud bestand met de oude standaard (true) gaat mee naar uit
const DEFAULTS = (await import('../game/js/settings.js')).defaultSettings();
assert.equal(DEFAULTS.mapShiftTeleport, false, 'shift+klik-teleport staat standaard uit');
const { TAB_KEYS } = await import('../game/js/settingsrules.js');
assert.ok(TAB_KEYS.a11y.includes('mapShiftTeleport') && !TAB_KEYS.spel.includes('mapShiftTeleport'), 'de schakelaar staat onder Toegankelijkheid');
const { migrateSettings, SETTINGS_VERSION } = await import('../game/js/savemigrate.js');
assert.equal(migrateSettings({ v: 12, mapShiftTeleport: true }).data.mapShiftTeleport, false, 'v12 met de oude standaard: uit');
assert.equal(migrateSettings({ v: 13, mapShiftTeleport: true }).data.mapShiftTeleport, true, 'een keuze na v13 blijft staan');
assert.ok(SETTINGS_VERSION >= 13);
console.log('kaartteleport_test ok');
