// Bedradingsregels bij de audit toestandsmachines (13-12, docs/STATEMACHINE-FIXES-13-12.md): de fixes die in modules met THREE of de DOM
// zitten en daarom niet los te draaien zijn. Elke regel leest de bron en faalt als de fix eruit gaat. Het gedrag zelf staat in
// state_reset_behavior_test.mjs, statemachine_test.mjs, storybase_test.mjs en scripts/coop/kickstem_test.mjs en hostwissel_test.mjs.
//   node scripts/statemachine_wiring_test.mjs
import fs from 'node:fs';
const src = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');
let n = 0, bad = 0;
const check = (name, c) => { n++; if (!c) { bad++; console.log('FAIL', name); } };

const main = src('main.js'), save = src('savegame.js'), world = src('world.js'), safety = src('safety.js'), net = src('coopnet.js');

// lifecycle.js: de vier momenten roepen het register aan
check('applySaveRaw begint met runReset(load)', /function applySaveRaw[\s\S]{0,600}runReset\('load', w\)/.test(save));
check('respawnPlayer eindigt met runReset(respawn)', /runReset\('respawn', world, \{ busted \}\)/.test(world));
check('releaseAll (Vastgelopen) roept runReset(stuck)', /runReset\('stuck', w\)/.test(safety));
check('endCoop roept runReset(sessionEnd)', /runReset\('sessionEnd', world\)/.test(net));
for (const [f, re, wat] of [
  ['muggings.js', /onReset\('load', 'muggings', resetMuggings\)/, 'de beroving'],
  ['balloonride.js', /onReset\('load', 'ballon'/, 'de ballonvaart'],
  ['fotomodusui.js', /onReset\(\['load', 'respawn', 'stuck'\], 'fotomodus'/, 'de fotomodus'],
  ['storytalk.js', /onReset\('load', 'verhaalpraat'/, 'de verhaalpraat'],
  ['audio.js', /onReset\('load', 'audio-detectors'/, 'de geluidsdetectoren (nr. 39)'],
  ['cinematics.js', /onReset\(\['load', 'respawn', 'stuck'\], 'filmcamera'/, 'de filmcamera (nr. 35)'],
]) check(`${wat} meldt zich aan bij lifecycle.js`, re.test(src(f)));

// nr. 2: de mislukte lading bij het opstarten
check('nr. 2: loadBootSave zet bewaren uit als de lading mislukt', /export function loadBootSave[\s\S]{0,1500}bewarenUit = true;\s*bewarenUitTekst = BOOT_LADEN_MISLUKT_TEKST/.test(save));
check('nr. 2: een nieuw spel op een andere plek heft alleen die blokkade op', /bewarenUit && bewarenUitTekst === BOOT_LADEN_MISLUKT_TEKST/.test(save) && /bindSlot\(\);[\s\S]{0,200}liftBootBlock\(\);/.test(save));

// nr. 7: de fotomodus houdt de pauze met een houder vast en zet zijn camera na de filmlaag
const foto = src('fotomodusui.js');
check('nr. 7: de fotomodus is een benoemde houder van de pauze', /setLoadHold\(world, 'fotomodus', true\)/.test(foto) && /setLoadHold\(w, 'fotomodus', false\)/.test(foto));
check('nr. 7: updatePhotoMode draait voor update3D (de filmlaag wist de camera eerder in het beeld)', main.indexOf('updatePhotoMode(dt, world)') > 0 && main.indexOf('updatePhotoMode(dt, world)') < main.indexOf("frameGuard.run('update3D'"));

// nr. 9 en 10: het wachtscherm telt als menu; een leeg wisselobject houdt alleen spelen niet tegen
check('nr. 10: menuOpen loopt via modalOpen (holds.js)', /menuOpen = \(\) => modalOpen\(world,/.test(main));
check('nr. 8: main.js, coopsolo.js en sessionboot.js vragen wisselBezig, niet het object zelf', /wisselBezig\(world\.coopWissel\)/.test(main) && /wisselBezig\(world\.coopWissel\)/.test(src('coopsolo.js')) && /wisselBezig\(\w+\.coopWissel\)/.test(src('sessionboot.js')));
check('nr. 8 en 37: coopHold wordt alleen via setCoopHold gezet', !/world\.coopHold = (true|false)/.test(src('coophold.js') + src('coophostwisselnet.js')));

// nr. 11, 13, 18: neer
check('nr. 11: verdrinken in een voertuig vraagt een respawn aan', /if \(world\.health <= 0\) requestRespawn\(world\)/.test(src('vehicle.js')));
check('nr. 13: een minigame stopt als de speler neergaat', /if \(w\.pendingRespawn && a\.active\(\) && a\.quit\) a\.quit\(w\)/.test(src('activities.js')));
check('nr. 18: tijdens het shot van neer of opgepakt krijgt de speler geen invoer', /if \(world\.pendingRespawn\) input\.blocked = true; try \{ player\.update\(dt, world\); \} finally \{ input\.blocked = was; \}/.test(main));

// nr. 15: laden in een keuze of een timingbalk
check('nr. 15: setMissionProgress sluit gesprek, keuze en timingbalk', /export function setMissionProgress[\s\S]{0,1200}stopTalk\(\);\s*closeChoice\(\);\s*closeTiming\(\);/.test(src('missions.js')));

// nr. 5: de overgangsscène
const brug = src('storybridgerun.js');
check('nr. 5: een afgekapte overgangsscène wordt niet als gezien geboekt en blijft niet "bezig"', /aborted/.test(brug) && /playing = null/.test(brug));
check('nr. 5: ook de boerenscène laat "bezig" los', /aborted/.test(src('boerstoryrun.js')));

// nr. 21, 24, 34
check('nr. 21: een wiel sluit als er een menu of de kaart overheen opent', /if \(radialIsOpen\(\) && radialMoetDicht\(/.test(main));
const ped = src('pedestrians.js');
check('nr. 24: een getuige wiens melding vervalt stopt met bellen', /const drop = \(\) => \{ activeCall = null; if \(ped\.state === 'call'\) setState\(ped, 'wander'\); \};/.test(ped) && /world\.time > ped\.stateUntil \+ CALL_STALE_S/.test(ped));
check('nr. 34: laden en Vastgelopen laten het water via leaveWater los', /if \(p\.water && p\.leaveWater\) p\.leaveWater\(\)/.test(save) && /leaveWater\(\)/.test(safety));

// camerahouder.js (P28) uitgerold: alleen de beheerders van de camera schrijven world.cameraOverride nog rechtstreeks
{
  const MAG = new Set(['camerahouder.js', 'cinematics.js', 'safety.js', 'scene3d.js', 'savegame.js', 'missions.js', 'trailer.js', 'startscreen.js', 'menuachtergrond.js', 'beppe_binnen.js', 'padel.js', 'traindrive.js', 'interiors.js']);
  const UITZONDERING = /liftPose\(world\.cameraOverride|__vbQaCam/; // helirun tilt de stand van de houder op; de QA-camera van het voetbal is een testhaak
  const los = [];
  for (const f of fs.readdirSync(new URL('../game/js/', import.meta.url))) {
    if (!f.endsWith('.js') || MAG.has(f)) continue;
    src(f).split('\n').forEach((l, i) => { if (/\.cameraOverride = /.test(l) && !/^\s*\/\//.test(l) && !UITZONDERING.test(l)) los.push(`${f}:${i + 1}`); });
  }
  check('geen losse schrijver van world.cameraOverride buiten camerahouder.js: ' + los.join(' '), los.length === 0);
}

// de invarianten draaien alleen in dev, achter de frameGuard
check('de invariantenchecker draait per beeld in dev-modus', /if \(DEV\) frameGuard\.run\('invariants', invariantTick,/.test(main));

console.log(bad ? `statemachine_wiring_test: ${bad} van ${n} fout` : `statemachine_wiring_test: ${n}/${n} ok`);
process.exit(bad ? 1 : 0);
