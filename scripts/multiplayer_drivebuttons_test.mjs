// golf4-g1 (audit 3, B1): een gast aan het stuur toetert, knippert, schakelt en doet trucs via de vrije bits van de knoppenbyte.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { driveButtons, resetDriveButtons, driveTaps, DRIVE_HORN, DRIVE_TRICK, DRIVE_LEFT, DRIVE_RIGHT, DRIVE_GEAR_UP, DRIVE_GEAR_DOWN, TAP_HOLD_S } from '../game/js/multiplayerdrivebuttons.js';
import { wielInvoer } from '../game/js/coopgast.js';
import { tickPlayerIndicator } from '../game/js/indicators.js';

let n = 0;
const t = (name, f) => { f(); n++; };
const inp = (down = [], tap = []) => ({ isDown: (k) => down.includes(k), wasPressed: (k) => tap.includes(k) });
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

t('de gast: toeter en truc zijn ingedrukt zolang de toets dat is', () => {
  const st = {};
  assert.equal(driveButtons(st, inp(['h']), 1 / 60) & DRIVE_HORN, DRIVE_HORN);
  assert.equal(driveButtons(st, inp(['control', ' ', 'shift']), 1 / 60), DRIVE_TRICK | 2 | 1);
  assert.equal(driveButtons(st, inp(), 1 / 60), 0);
});

t('een tik op de richtingaanwijzer blijft lang genoeg staan om over het net te komen', () => {
  const st = {};
  let b = driveButtons(st, inp([], ['[']), 1 / 60);
  assert.equal(b & (DRIVE_LEFT | DRIVE_RIGHT), DRIVE_LEFT);
  for (let k = 0; k < 10; k++) b = driveButtons(st, inp(), 1 / 60); // 10 beelden later (ruim een invoerbericht verder)
  assert.equal(b & DRIVE_LEFT, DRIVE_LEFT, 'nog aan');
  for (let k = 0; k < Math.ceil(TAP_HOLD_S * 60) + 2; k++) b = driveButtons(st, inp(), 1 / 60);
  assert.equal(b & (DRIVE_LEFT | DRIVE_RIGHT), 0, 'weer los');
  assert.equal(driveButtons(st, inp([], ['p']), 1 / 60) & (DRIVE_LEFT | DRIVE_RIGHT), DRIVE_LEFT | DRIVE_RIGHT, 'P: beide bits');
});

t('schakelen gaat alleen mee als de gast zelf op handmatig staat, en als een bit dat omklapt', () => {
  const st = {};
  assert.equal(driveButtons(st, inp([], ['.']), 1 / 60, { manual: false }) & DRIVE_GEAR_UP, 0, 'automaat: geen schakelbit');
  const b1 = driveButtons(st, inp([], ['.']), 1 / 60, { manual: true });
  assert.equal(b1 & DRIVE_GEAR_UP, DRIVE_GEAR_UP);
  assert.equal(driveButtons(st, inp(), 1 / 60, { manual: true }) & DRIVE_GEAR_UP, DRIVE_GEAR_UP, 'blijft staan: een gemist bericht verliest de tik niet');
  assert.equal(driveButtons(st, inp([], ['.']), 1 / 60, { manual: true }) & DRIVE_GEAR_UP, 0, 'tweede tik klapt terug');
  driveButtons(st, inp([], [',']), 1 / 60, { manual: true });
  resetDriveButtons(st);
  assert.equal(driveButtons(st, inp(), 1 / 60, { manual: true }), 0, 'uitgestapt: schoon');
});

t('de host: de eerste byte van een rit is de basis, daarna geeft een verschil een druk', () => {
  const keep = {};
  assert.deepEqual(driveTaps(keep, DRIVE_LEFT | DRIVE_GEAR_UP), {}, 'eerste byte drukt niets in');
  assert.deepEqual(driveTaps(keep, DRIVE_LEFT | DRIVE_GEAR_UP), {}, 'zelfde byte: niets');
  assert.deepEqual(driveTaps(keep, 0), { '.': true }, 'schakelbit klapte om');
  assert.deepEqual(driveTaps(keep, DRIVE_RIGHT), { ']': true });
  assert.deepEqual(driveTaps(keep, DRIVE_RIGHT), {}, 'vasthouden is één druk');
  assert.deepEqual(driveTaps(keep, DRIVE_LEFT | DRIVE_RIGHT), { p: true });
  assert.deepEqual(driveTaps(keep, DRIVE_GEAR_DOWN), { ',': true });
});

t('van gast tot voertuig: toeter, truc, knipperen en schakelen komen aan als invoer van de bestuurder', () => {
  // de gast drukt, de byte gaat over het net (elk derde beeld een bericht), de host leest
  const st = {}, keep = {}, v = { angle: 0, steer: 0, indicator: null };
  const gezien = { horn: false, trick: false, op: 0 };
  const frames = [inp(), inp(['h']), inp(['h', 'control']), inp([], [']']), inp(), inp(), inp([], ['.']), inp(), inp(), inp(), inp(), inp()];
  frames.forEach((f, i) => {
    const byte = driveButtons(st, f, 1 / 60, { manual: true });
    if (i % 3) return;
    const taps = driveTaps(keep, byte), w = wielInvoer({ mx: 0, my: 0, buttons: byte }, taps);
    gezien.horn = gezien.horn || w.isDown('h'); gezien.trick = gezien.trick || w.isDown('control');
    if (w.wasPressed('.')) gezien.op++;
    tickPlayerIndicator(v, 1 / 20, { left: w.wasPressed('['), right: w.wasPressed(']'), hazard: w.wasPressed('p') });
  });
  // beeld 1 en 2 (toeter) vielen tussen twee berichten: een ingehouden toets komt pas aan als hij bij een bericht nog ingedrukt is
  assert.equal(v.indicator, 'right', 'de richtingaanwijzer van één beeld kwam aan');
  assert.equal(gezien.op, 1, 'één keer opschakelen');
  const w = wielInvoer({ mx: 0, my: 0, buttons: DRIVE_HORN | DRIVE_TRICK });
  assert.ok(w.isDown('h') && w.isDown('control') && !w.wasPressed('.'), 'toeter en truc als ingehouden toets; zonder taps geen druk');
});

t('bedrading: de gast stuurt de byte alleen achter het stuur, de host leest hem per rijder', () => {
  const net = src('coopnet.js'), best = src('coopbestuur.js'), ind = src('indicators.js'), pl = src('player.js');
  assert.match(net, /coopInVoertuig && \(world\.coopWiel \|\| world\.coopBestuurder\)\) m\.buttons = driveButtons\(/);
  assert.match(net, /resetDriveButtons\(n\.rijKnoppen\)/);
  assert.match(best, /r\.taps = geblokkeerd \? \{\} : driveTaps\(r, /);
  assert.match(best, /wielInvoer\(ruw, r\.taps\)/);
  assert.match(ind, /world\.coopRijders/, 'de richtingaanwijzer loopt ook over de gasten');
  assert.match(pl, /v\.shiftMode = v\.coopBestuurder \? /, 'een gast rijdt niet op de schakelstand van de host');
});

console.log(`multiplayer_drivebuttons_test: ${n} ok`);
