// Beppe's huis bij Samen spelen (F4j, #1460): de gastheer zet het lichaam van een gast door de voordeur (moveGuestThroughDoor),
// de plek staat zodra een van de spelers in de buurt is (nearestPlayerDist), en de haken in coopnet, coopgastlokaal en de
// activity-kind bestaan. De rest (wat elke speler ziet, de soep per speler, het gesprek alleen bij wie het voert) keurt de
// testbank-suite samenbeppe in twee echte vensters (scripts/coop/samen_check.mjs keurSamenBeppe).
// Draaien: node scripts/beppe_samen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const lees = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

import * as R from '../game/js/beppe_visit_rules.js';
// de deur voor een gast (beppe_visit_rules.js guestDoorSpot; beppe_binnen.js moveGuestThroughDoor zet het lichaam daarheen)
{
  const D = R.SPOTS.doorOutside;
  ok(R.guestDoorSpot(D.x, 0.3, 'in') === R.GUEST_ENTER, 'een gast op de stoep gaat naar binnen, op de instapplek');
  ok(R.insideRoom(R.GUEST_ENTER.x, R.GUEST_ENTER.z, 0) && Math.hypot(R.GUEST_ENTER.x - R.SPOTS.enter.x, R.GUEST_ENTER.z - R.SPOTS.enter.z) >= 0.5, 'de instapplek van een gast ligt in de kamer, naast die van de gastheer');
  ok(R.guestDoorSpot(R.SPOTS.enter.x, R.SPOTS.enter.z, 'uit') === R.SPOTS.out, 'een gast in de kamer gaat naar buiten, op de veranda');
  ok(!R.insideRoom(R.SPOTS.out.x, R.SPOTS.out.z, 0), 'de veranda ligt buiten de kamer');
  ok(R.guestDoorSpot(D.x + R.DOOR_R + R.GUEST_DOOR_SLACK + 2, 0, 'in') === null, 'te ver van de deur: niet naar binnen');
  ok(R.guestDoorSpot(D.x + R.DOOR_R + R.GUEST_DOOR_SLACK - 0.1, 0, 'in') === R.GUEST_ENTER, 'binnen de speling (een snapshot later): naar binnen');
  ok(R.guestDoorSpot(R.SPOTS.out.x, 0, 'uit') === null, 'al buiten: niets');
  ok(R.guestDoorSpot(R.SPOTS.enter.x, 0, 'in') === null, 'al binnen: niet nog eens naar binnen');
  ok(R.guestDoorSpot(D.x, 0, 'raam') === null && R.guestDoorSpot(NaN, 0, 'in') === null, 'onbekende actie of geen plek: niets');
}

// de haken: wie wat doet (bron gekeurd, de werking zelf in de testbank samenbeppe)
const tuin = lees('beppe_garden.js'), binnen = lees('beppe_binnen.js');
ok(/gastTick: true/.test(tuin.slice(tuin.indexOf('export const BEPPE_KIND'))), 'de activity-kind van Beppe tikt ook bij een gast (hij ziet het huis)');
ok(/if \(w\.coopRole === 'client'\) \{ updateBeppeGardenGast\(dt, w\); return; \}/.test(tuin), 'een gast bouwt de plek rond zijn eigen lichaam en draait de deur en de kamer lokaal');
ok(/const dAny = nearestPlayerDist\(w\);\s*if \(!built && dAny < BUILD_R\) build\(\);\s*else if \(built && dAny > DROP_R\)/.test(tuin), 'de gastheer bouwt de plek (met muren) zodra een van de spelers in de buurt is');
ok(/w\.beppeDeurGast = \(fig, a\) =>/.test(tuin), 'de gastheer zet de haak voor de deur van een gast');
ok(/'beppe': \(world, body, van, n\) => \{ return !!n && n\.role === 'host' && van >= 1 && \(body\.a === 'in' \|\| body\.a === 'uit'\)/.test(lees('coopnet.js')), 'het net kent het bericht beppe (alleen de gastheer, in of uit)');
ok(/if \(mag\('beppetuin'\) && tryBeppeGardenInteract\(world\)\) return true;/.test(lees('coopgastlokaal.js')), 'een gast gebruikt de deur, de kamer en de bankjes met E');
ok(/const spot = guestDoorSpot\(lx, lz, a\);/.test(binnen), 'de gastheer volgt de pure deurregel');
ok(/if \(guest && !askDoor\(w, 'in'\)\) return false;/.test(binnen) && /if \(inside\.remote && !silent\) askDoor\(w, 'uit'\);/.test(binnen), 'een gast vraagt de gastheer om zijn lichaam door de deur te zetten');
ok(/remote\(w\) \|\| \(w\.companionHold/.test(binnen), 'een gast zet de metgezel (van de gastheer) niet in zijn kamer');
// testbank samenbeppe (beppe2): de gast zag twee balken en "... kijkt een filmpje" zodra de host in de kamer stond (een kamercamera is geen filmpje)
ok(/const filmpje = !!\(world && world\.cameraOverride && !world\.cameraOverride\.interior\) \|\| isCinematicActive\(\);/.test(lees('coopscene.js')), 'een kamercamera (interior) van de host is voor een gast geen filmpje');
ok(/cut: true, interior: true, bron: BRON/.test(binnen), 'Beppe\'s kamercamera is een kamercamera (interior)');
// testbank samenbeppe (beppe2): de gast kwam niet uit het gesprek, want coopgastlokaal at elke E op vóór Beppe's tik
{ const gl = lees('coopgastlokaal.js'); const i = gl.indexOf('if (gesprekActive()) return true;'), j = gl.indexOf("const e = input.wasPressed('e') || input.wasPressed('f');");
  ok(i > 0 && j > i, 'een lopend gesprek met Beppe houdt zijn E bij een gast (vóór de E van coopgastlokaal)'); }
console.log(`beppe_samen_test: ${n} controles ok`);
