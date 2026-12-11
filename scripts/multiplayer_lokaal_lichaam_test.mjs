// Samen spelen (G11, kwaliteitsronde 0.70, #1460): zwemmen in het zwembad en een ritje in het reuzenrad Hoogvlieger doet iedereen lokaal. De gast
// zwemt of zweeft op zijn eigen scherm (LICHAAM_LOKAAL): zolang dat loopt zet de snapshot van wie het spel opende zijn eigen lichaam niet terug,
// een ander lichaam wel; daarna volgt hij de host weer. Bij de host staat hij stil (input.stil) en de anderen zien hem "Zwemmen" of "In het reuzenrad".
//   node scripts/multiplayer_lokaal_lichaam_test.mjs
import assert from 'node:assert/strict';
import { GAST_ACTIVITEITEN, LICHAAM_LOKAAL, activiteitMagLokaal, bezigEvent } from '../game/js/coopgast.js';
import { applyHostState, eigenLichaamLokaal } from '../game/js/coopclient.js';
import { BEZIG_NAAM } from '../game/js/coopbezig.js';
import * as S from '../game/js/coopstatus.js';
import fs from 'node:fs';

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', e.message); } };
const bron = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');

t('zwembad en hoogvlieger zijn lokale activiteiten van een gast, met een naam voor de anderen en op werkt in het register', () => {
  for (const id of ['zwembad', 'hoogvlieger']) {
    assert.ok(GAST_ACTIVITEITEN.has(id) && activiteitMagLokaal(id), id);
    assert.ok(LICHAAM_LOKAAL.has(id), id + ': het lichaam is van het eigen scherm');
    assert.deepEqual(bezigEvent(id), { k: 'bezig', a: id });
    assert.ok(BEZIG_NAAM[id] && BEZIG_NAAM[id].length > 3, id + ': de anderen zien wat hij doet');
    assert.equal(S.samenStatus('activiteit', id), 'werkt', id);
  }
  for (const id of LICHAAM_LOKAAL) assert.ok(GAST_ACTIVITEITEN.has(id), 'LICHAAM_LOKAAL is een deel van GAST_ACTIVITEITEN: ' + id);
  assert.equal(S.samenStatus('activiteit', 'vliegschool'), 'nee', 'de vliegschool blijft passagier (eigen toestel in de wereld van de host)');
  assert.match(S.SAMEN_KAN_REGEL, /zwemmen/); assert.match(S.SAMEN_KAN_REGEL, /het reuzenrad/);
});

const pl = (o) => ({ slot: 0, x: 5, y: 5, z: 0, angle: 0, alive: true, inVeh: false, vehicle: null, crouch: false, seat: 0, weapon: 0, attack: 0, ...o });
const snap = () => ({ players: [pl({ slot: 0, x: 50, y: 60 }), pl({ slot: 1, x: 10, y: 20, z: 0 })], shared: { wanted: 0 } });

t('de snapshot zet het eigen lichaam niet terug zolang het lokaal is; een ander lichaam wel; daarna weer wel', () => {
  const world = { player: { x: 0, y: 0, character: 'anita' }, companion: { x: 0, y: 0, character: 'tammo', vx: 0, vy: 0 }, time: 100, coopFigures: {} };
  // gast op slot 1: world.player is zijn eigen lichaam, de metgezel is de host
  world.player.x = 300; world.player.y = 400; world.player.z = -1.2; // in het water van het zwembad, op zijn eigen scherm
  world.coopLichaamLokaal = world.time + 0.5;
  assert.equal(eigenLichaamLokaal(world), true);
  applyHostState(world, 1, snap(), null, 1 / 60);
  assert.deepEqual([world.player.x, world.player.y, world.player.z], [300, 400, -1.2], 'zijn eigen lichaam blijft in het water');
  assert.deepEqual([world.companion.x, world.companion.y], [50, 60], 'de host volgt gewoon de snapshot');
  // de activiteit is klaar: na een halve seconde volgt het eigen lichaam de host weer (hij stond bij de instap)
  world.time += 1;
  assert.equal(eigenLichaamLokaal(world), false);
  applyHostState(world, 1, snap(), null, 1 / 60);
  assert.deepEqual([world.player.x, world.player.y], [10, 20]);
  world.coopLichaamLokaal = NaN; assert.equal(eigenLichaamLokaal(world), false, 'rommel telt niet');
});

t('in de bron: de gastlus houdt het lichaam lokaal alleen voor LICHAAM_LOKAAL; beide activiteiten beginnen en eindigen op hun instap', () => {
  const act = bron('activities.js');
  assert.match(act, /if \(LICHAAM_LOKAAL\.has\(a\.id\)\) w\.coopLichaamLokaal = /);
  // de instap is ook waar hij eindigt: zo staat zijn lichaam bij de host op de goede plek als hij klaar is
  assert.match(bron('zwembad.js'), /p\.x = STAND\.x; p\.y = STAND\.y;/);
  assert.match(bron('reuzenrad.js'), /p\.x = LOAD\.x; p\.y = LOAD\.y;/);
  // het ritje betaalt hij uit zijn eigen geld (w.money van zijn eigen spel), het rad draait bij een gast via de kermis-snapshot
  assert.match(bron('reuzenrad.js'), /w\.money/);
  assert.match(bron('coopextra3d.js'), /syncGastKermis/);
});

console.log(`multiplayer_lokaal_lichaam_test: ${n - fails}/${n} ${fails ? 'MISLUKT' : 'ok'}`);
process.exit(fails ? 1 : 0);
