// Samen spelen (G19, #1460): een gast stapt in de ballonmand van wie het spel opende. De manden staan in world.balloonCrafts, niet in
// world.vehicles, dus coopbestuur.js vond er nooit een (de gast kon niet instappen). Nu: instappen als passagier (alleen als de piloot
// er al staat), meevliegen, niet uitstappen in de lucht, uitstappen op de grond, mee uitstappen als de piloot uitstapt, wegvallen, en
// wat de gast ziet (het EXTRA-stukje MISC_BALLON, de getekende mand, de camera en de prompt).
//   node scripts/multiplayerballon_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as VB from '../game/js/vehicle_balloon.js';
import { bestuurGebruik, bestuurLos } from '../game/js/coopbestuur.js';
import { stepFigures, spelerRecord } from '../game/js/coopnet.js';
import { pilootInvoer, ballonVan, ballonFiguur, verzamelBallonnen, codeerBallonnen, leesBallonnen, gastBallonnenTik, gastBallonPrompt, BALLON_GAST_TEKST, MAX_BALLONNEN, BALLON_BYTES } from '../game/js/multiplayerballon.js';
import { verzamelExtra, codeerExtra, leesExtra, pasExtraToe, nieuwGeheugen, nieuweStand, standBallonnen, MISC_BALLON } from '../game/js/coopextra.js';
import { meerijCamVoertuig } from '../game/js/multiplayermeerijcam.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ' + naam); };
const site = { id: 'park0', x: 500, y: -300 };
const vlieg = (c, input, secs, w) => { for (let s = 0; s < secs; s += 0.1) VB.stepBalloonCraft(c, input, 0.1, w); };

function wereld() {
  const c = VB.makeBalloonCraft(site, { id: 3 });
  const meldingen = [];
  const host = { x: 501, y: -300, gz: 0, inVehicle: null };
  const gast = { slot: 1, x: 503, y: -299, vx: 0, vy: 0, angle: 0, gz: 0, input: null, char: 'tessa' };
  const w = {
    time: 10, weather: { windAngle: 0, windSpeed: 4, active: false, intensity: 0 }, dayNight: { sunElevation: 30, hour: 9 },
    player: host, balloonCrafts: [c], vehicles: [], coopFigures: { 1: gast }, coop: { remote: true },
    coopMeld: (slot, tekst) => meldingen.push({ slot, tekst }),
  };
  return { w, c, host, gast, meldingen };
}
const later = (w, s = 3) => { w.time += s; }; // voorbij de demping van een dubbele E (coopgast.js INSTAP_DEMPING_S)

t('een gast in een lege mand wordt piloot en bedient de brander met zijn eigen knoppen (geen hostrecht, ADR 0069)', () => {
  const { w, c, gast, meldingen } = wereld();
  const r = bestuurGebruik(w, 1);
  assert.equal(r.gedaan, true, 'de E hoorde bij de mand');
  assert.equal(gast.inVeh, c); assert.deepEqual(c.driver, { slot: 1, gast: true }); assert.equal(c.passengers.length, 0);
  assert.match(meldingen.at(-1).tekst, /brander/);
  gast.input = { mx: 0, my: 0, buttons: 2 };                    // spatie
  assert.deepEqual(pilootInvoer(w, c), { burn: true, vent: false });
  gast.input = { mx: 0, my: 0, buttons: 1 };                    // shift
  assert.deepEqual(pilootInvoer(w, c), { burn: false, vent: true });
  gast.input = null; assert.deepEqual(pilootInvoer(w, c), { burn: false, vent: false });
  assert.equal(pilootInvoer(w, { driver: { slot: 0, gast: false } }), null, 'de piloot van deze machine geeft zijn eigen toetsen');
  // de ballon stijgt echt op de invoer van de gast
  const hoogte0 = c.flight.z; gast.input = { buttons: 2 };
  for (let k = 0; k < 600; k++) VB.stepBalloonCraft(c, pilootInvoer(w, c), 0.1, w);
  assert.ok(c.flight.z > hoogte0 + 5, 'de ballon steeg door de brander van de gast: ' + c.flight.z);
});

t('de gast stapt in als passagier bij een piloot in de mand (de bug: hij vond de mand nooit)', () => {
  const { w, c, gast, meldingen } = wereld();
  VB.stapIn(c, { x: 501, y: -300, slot: 0 }, w); // wie het spel opende is de piloot
  const r = bestuurGebruik(w, 1);
  assert.equal(r.gedaan, true);
  assert.equal(gast.inVeh, c, 'het lichaam van de gast staat in de mand');
  assert.equal(gast.coopVoertuig, true);
  assert.deepEqual(c.passengers, [{ slot: 1, gast: true }]);
  assert.equal(ballonVan(w, 1), c);
  assert.equal(meldingen.at(-1).tekst, BALLON_GAST_TEKST.in);
  assert.equal(c.driver.slot, 0, 'de eerste in de mand is piloot');
});

t('te ver van de mand: de E gaat door naar de gewone voertuigen', () => {
  const { w, c, gast } = wereld();
  VB.stapIn(c, { x: 501, y: -300, slot: 0 }, w);
  gast.x = 540;
  assert.equal(bestuurGebruik(w, 1).gedaan, false);
  assert.equal(c.passengers.length, 0);
});

t('meevliegen, niet uitstappen in de lucht, wel op de grond', () => {
  const { w, c, gast, meldingen } = wereld();
  VB.stapIn(c, { x: 501, y: -300, slot: 0 }, w);
  bestuurGebruik(w, 1);
  vlieg(c, { burn: true }, 40, w);
  assert.ok(!c.onGround && c.flight.z > 20, 'de ballon vliegt');
  stepFigures(w, 0.1);
  assert.equal(gast.inVeh, c, 'in de lucht blijft hij in de mand, ook al heeft de gastheer geen inVehicle');
  assert.equal(gast.x, c.x); assert.equal(gast.y, c.y);
  later(w);
  bestuurGebruik(w, 1);
  assert.equal(gast.inVeh, c, 'uitstappen in de lucht kan niet');
  assert.equal(meldingen.at(-1).tekst, VB.BALLON_MELDING.uitLucht);
  vlieg(c, { vent: true }, 400, w);
  assert.ok(c.onGround, 'weer geland');
  later(w);
  bestuurGebruik(w, 1);
  assert.equal(gast.inVeh, null, 'op de grond stapt hij uit');
  assert.equal(c.passengers.length, 0);
  assert.ok(Math.hypot(gast.x - c.x, gast.y - c.y) > 1.5, 'naast de mand, niet erin');
  assert.equal(meldingen.at(-1).tekst, BALLON_GAST_TEKST.uit);
});

t('de piloot stapt uit: de gast neemt de brander over en blijft in de mand (geen hostrecht)', () => {
  const { w, c, gast } = wereld();
  VB.stapIn(c, { x: 501, y: -300, slot: 0 }, w);
  bestuurGebruik(w, 1);
  assert.equal(VB.stapUit(c, 0).ok, true); // balloonride.js stopBalloonRide
  stepFigures(w, 0.1);
  assert.equal(gast.inVeh, c); assert.equal(c.driver.slot, 1); assert.equal(c.passengers.length, 0);
  // de mand is weg (de grondploeg haalde hem van het water): bij wie het spel opende, niet op het water
  const b = wereld(); VB.stapIn(b.c, { x: 501, y: -300, slot: 0 }, b.w); bestuurGebruik(b.w, 1);
  b.w.balloonCrafts.length = 0; b.host.x = 800; b.host.y = 10;
  assert.equal(ballonFiguur(b.w, b.gast), false);
  assert.ok(Math.hypot(b.gast.x - 800, b.gast.y - 10) < 3, 'aan de kant bij de gastheer');
});

t('de gast valt weg: zijn plaats in de mand komt vrij', () => {
  const { w, c } = wereld();
  VB.stapIn(c, { x: 501, y: -300, slot: 0 }, w);
  bestuurGebruik(w, 1);
  bestuurLos(w, 1);
  assert.equal(c.passengers.length, 0);
  assert.equal(c.driver.slot, 0, 'de piloot blijft');
});

t('het snapshot: in een voertuig, maar zonder voertuig-id (de mand is geen voertuig en zijn id zou een auto raken)', () => {
  const { w, c, gast } = wereld();
  VB.stapIn(c, { x: 501, y: -300, slot: 0 }, w);
  bestuurGebruik(w, 1);
  const r = spelerRecord(w, gast, 1);
  assert.equal(r.inVeh, true);
  assert.equal(r.vehicle, null);
});

t('het EXTRA-stukje: plek, hoogte, brander en wie er aan boord is', () => {
  const { w, c } = wereld();
  VB.stapIn(c, { x: 501, y: -300, slot: 0 }, w);
  bestuurGebruik(w, 1);
  vlieg(c, { burn: true }, 30, w);
  const l = verzamelBallonnen(w, [{ x: 0, y: 0 }]);
  assert.equal(l.length, 1);
  const terug = leesBallonnen(codeerBallonnen(l));
  assert.equal(terug.length, 1);
  assert.ok(Math.abs(terug[0].z - c.flight.z) < 0.01, 'de hoogte gaat mee');
  assert.equal(terug[0].mee, 0b11, 'plek 0 (piloot) en plek 1 (gast)');
  assert.equal(terug[0].brand, true); assert.equal(terug[0].grond, false); assert.equal(terug[0].id, 3);
  assert.deepEqual(verzamelBallonnen(w, [{ x: 9000, y: 9000 }]), [], 'ver weg gaat niet mee');
  assert.deepEqual(leesBallonnen(Uint8Array.of(0)), [], 'het lege stukje ruimt op');
  const veel = Array.from({ length: 9 }, (_, i) => ({ x: i, y: 0, z: 1, hoek: 0, mee: 0, id: i }));
  assert.equal(codeerBallonnen(veel).length, MAX_BALLONNEN * BALLON_BYTES, 'past in één stukje (hoogstens 255 bytes)');
  // de hele weg: verzamelExtra -> codeerExtra -> leesExtra -> pasExtraToe -> standBallonnen
  const g = nieuwGeheugen();
  const buf = codeerExtra(verzamelExtra(w, [{ x: 500, y: -300 }], g, {}), { x: 500, y: -300 });
  const stand = nieuweStand();
  pasExtraToe(stand, leesExtra(buf), 1);
  assert.ok(stand.misc.has(MISC_BALLON));
  const sb = standBallonnen(stand, 1);
  assert.equal(sb.length, 1); assert.equal(sb[0].mee, 0b11);
});

t('de gast: de mand in beeld, de camera op zijn hoogte, en de prompt', () => {
  const gw = { time: 0, coopRole: 'client', balloons: [{ x: 1, y: 1, z: 200 }] };
  const mand = { id: 3, x: 500, y: -300, z: 80, hoek: 1, brand: true, grond: false, mee: 0b11 };
  gastBallonnenTik(gw, [mand], 1, 0);
  assert.equal(gw.balloons.length, 2, 'het decor blijft, de mand komt erbij');
  const e = gw.balloons[1];
  assert.ok(e.scripted && e.coopHost && e.z === 80 && e.seed === 7303);
  assert.ok(gw.coopGastBallon && gw.coopGastBallon.z === 80, 'hij staat zelf in de mand');
  // camera: geen voertuig in het snapshot, wel de mand
  Object.assign(gw, { coopInVoertuig: true, coopZitId: 'gast', coopHost: { voertuigen: [{ id: 3, soort: 'auto', x: 0, y: 0, angle: 0 }] } });
  const cam = meerijCamVoertuig(gw);
  assert.ok(cam && cam.isBalloon && cam.z === 80 && cam.x === 500, 'de camera volgt de mand op zijn hoogte, niet de auto met hetzelfde id');
  // een andere gast (plek 2) staat er niet in
  gastBallonnenTik(gw, [mand], 2, 0.1);
  assert.equal(gw.coopGastBallon, null);
  // prompt: op de grond met piloot, en zonder piloot gedimd
  const p = { x: 505, y: -300 };
  const pw = { coopRole: 'client', coopGastManden: [{ ...mand, grond: true }] };
  const pr = gastBallonPrompt(pw, p);
  assert.ok(pr && pr.label === 'Ballon' && !pr.dim);
  const leeg = gastBallonPrompt({ coopGastManden: [{ ...mand, grond: true, mee: 0 }] }, p);
  assert.ok(!leeg.dim && /brander/.test(leeg.sub), 'een lege mand wacht niet op wie het spel opende: elke gast kan piloot zijn (#1565)');
  assert.ok(!gastBallonPrompt({ coopGastManden: [{ ...mand, grond: true, mee: 0b10 }] }, p).dim && /passagier/.test(gastBallonPrompt({ coopGastManden: [{ ...mand, grond: true, mee: 0b10 }] }, p).sub), 'een mand met alleen een gast erin: passagier');
  assert.equal(gastBallonPrompt({ ...pw, coopInVoertuig: true }, p), null, 'aan boord geen instapprompt');
  // de mand verdwijnt bij de host: ook bij de gast
  gastBallonnenTik(gw, [], 1, 0.1);
  assert.equal(gw.balloons.length, 1);
  assert.equal(gw.coopGastBallon, null);
});

t('bedrading: coopbestuur, stepFigures, coopextra3d, de prompt en het 3D-zitten', () => {
  const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  assert.match(lees('coopbestuur.js'), /ballonGebruik\(world, slot, l, meld\)/);
  assert.match(lees('coopnet.js'), /fig\.inVeh && fig\.inVeh\.isBalloon\) \{[^\n]*\n\s*if \(ballonFiguur\(/);
  assert.match(lees('coopextra3d.js'), /gastBallonnenTik\(world, /);
  assert.match(lees('balloonride.js'), /coopRole === 'client'\) return gastBallonPrompt\(/);
  assert.match(lees('coopfigures3d.js'), /!f\.inVeh\.isBalloon/, 'een gast in de mand zit niet op een stoel van een auto met hetzelfde id');
});

console.log(`multiplayerballon_test: ${n} groepen ok`);
