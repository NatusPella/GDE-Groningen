// Invoer, menu's en camera (epic #1541): Escape en de muisvangst (#1526), geen cameradelta achter een menu of wiel (#1519), Escape in een
// cutscene (#1530), de zender bij instappen en het radiowiel met de muis (#1518). Alles in node, zonder DOM.
//   node scripts/invoer_menu_test.mjs
import fs from 'node:fs';
import { makeMenuGate, noteMenuOpened, noteMenuClosed, noteBlur, noteFocus, lockLossMayOpen, escapeCounts, lookAllowed, GATE_MS } from '../game/js/menugate.js';
import { lockVerlorenOpentMenu } from '../game/js/input.js';
import { enterVehicleKeep, exitVehicleKeep, outsideState } from '../game/js/radiovehicle.js';
import { interiorArmFactor, clearCamera, furnitureBoxes, INTERIOR_ARM } from '../game/js/interiorcam.js';
import { wheelPointerStep, angleToSegment, MOUSE_DEAD } from '../game/js/radiowiel.js';

let n = 0, fails = 0;
const ok = (c, m, x) => { n++; if (!c) { fails++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x) : ''); } };
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// Een nagebootst menu dat de twee bronnen volgt (de toets en de weggevallen lock), met de regels van main.js en pausemenu.js.
function sim() {
  const g = makeMenuGate();
  const s = { g, open: false, t: 0, toggles: 0 };
  s.open_ = (viaLock) => { s.open = true; s.toggles++; noteMenuOpened(g, s.t, viaLock); };
  s.close = () => { s.open = false; s.toggles++; noteMenuClosed(g, s.t); };
  s.escape = () => { // pausemenu.js onKey
    if (s.open && !escapeCounts(g, s.t)) return;
    if (s.open) s.close(); else s.open_(false);
  };
  s.lockLost = () => { // main.js pointerlockchange
    if (lockVerlorenOpentMenu({ gestart: true, menuOpen: s.open, vraagOpen: false }) && lockLossMayOpen(g, s.t)) s.open_(true);
  };
  s.at = (ms) => { s.t = ms; return s; };
  return s;
}

// #1526 Escape schakelt precies één keer
{
  const s = sim();
  s.at(1000).escape();
  ok(s.open && s.toggles === 1, 'Escape opent het menu één keer');
  s.at(3000).escape();
  ok(!s.open && s.toggles === 2, 'Escape sluit het menu één keer');
  s.at(3010).lockLost(); // de lock valt weg vlak na het sluiten
  ok(!s.open, 'een lock die vlak na het sluiten wegvalt opent het menu niet opnieuw');
}
{
  // de browser laat de lock los én geeft de toets: dezelfde druk
  const s = sim();
  s.at(1000).lockLost();
  ok(s.open, 'een weggevallen lock opent het menu');
  s.at(1020).escape();
  ok(s.open && s.toggles === 1, 'de Escape van dezelfde druk sluit het menu niet meteen weer');
  s.at(2000).escape();
  ok(!s.open, 'een latere Escape sluit het wel');
}
{
  // Escape (menu open), blur, focus, Escape: één sluiting, geen heropening
  const s = sim();
  s.at(1000).escape();
  noteBlur(s.g, 2000);
  s.at(2001).lockLost();
  ok(s.open && s.toggles === 1, 'focusverlies zet de menutoestand niet om');
  noteFocus(s.g);
  s.at(5000).escape();
  ok(!s.open && s.toggles === 2, 'na terugkeer sluit één Escape het menu');
  s.at(5100).lockLost();
  ok(!s.open && s.toggles === 2, 'en de lock die daarna wegvalt opent het niet');
}
{
  // een lock die door een blur wegvalt (menu dicht) opent het menu niet; zonder blur wel
  const s = sim();
  noteBlur(s.g, 1000);
  s.at(1100).lockLost();
  ok(!s.open, 'lock weg vlak na een blur: geen menu');
  noteFocus(s.g);
  s.at(1300).lockLost();
  ok(!s.open, 'nog binnen de blur-tijd: geen menu');
  s.at(4000).lockLost();
  ok(s.open, 'een gewone Escape-losgelaten lock opent het menu');
}
ok(GATE_MS >= 200 && GATE_MS <= 600, 'het poortvenster is kort genoeg om een snelle tweede druk niet te slikken');

// #1519 geen camera-invoer met een menu, wiel of overlay open
{
  const canLock = (v) => () => v;
  ok(lookAllowed({ locked: true, canLock: canLock(true) }) === true, 'gevangen muis in het spel: de camera draait');
  ok(lookAllowed({ locked: true, canLock: canLock(false) }) === false, 'menu open (canLock onwaar) met een lock die nog vasthangt: geen camera');
  ok(lookAllowed({ locked: true, canLock: canLock(true), blocked: true }) === false, 'radiowiel open: geen camera');
  ok(lookAllowed({ fallback: true, canLock: canLock(false) }) === false && lookAllowed({ padLook: true, canLock: canLock(false) }) === false, 'ook de vrije cursor en de stick: geen camera met een menu');
  ok(lookAllowed({ fallback: true, canLock: canLock(true) }) === true, 'vrije cursor zonder menu: wel');
}
{
  const src = read('game/js/input.js');
  ok(/lookAllowed\(\{ locked: this\.mouse\.locked/.test(src), 'input.js: lookActive loopt via de poort');
  ok(/if \(!!was !== !!open\) \{ this\.mouse\.dx = 0; this\.mouse\.dy = 0; \}/.test(src), 'input.js: menuStand wist de opgespaarde delta bij openen en sluiten');
  ok(/mouse\.dx \+= e\.movementX/.test(src) && /if \(this\.lookActive\(\)\)/.test(src), 'input.js: de muisdelta wordt alleen verzameld als de camera mag draaien');
  ok(/input\.lookBlocked = \(\) => radialIsOpen\(\)/.test(read('game/js/main.js')), 'main.js: een open wiel houdt de camera stil');
}

// #1530 Escape in een cutscene
{
  const pm = read('game/js/pausemenu.js');
  ok(/world\.uiPaused && !\(world\.cinematicPause && isCinematicActive\(\)\)/.test(pm), 'pausemenu.js: een scène die de wereld stilzet houdt Escape niet tegen');
  ok(/data-action="skip-scene"/.test(pm) && /a === 'skip-scene'/.test(pm) && /skipCinematic\(\)/.test(pm), 'pausemenu.js: Scène overslaan in het menu');
}

// #1518 de zender blijft bij instappen
{
  const open = ['gmusic', 'wierde', 'nachtjazz', 'tokkie'];
  const trekker = { id: 'v1', model: { name: 'tractor' } };
  const sport = { id: 'v2', model: { name: 'sport' } };
  let r = enterVehicleKeep(outsideState(), trekker, open);
  ok(r.channel === null && r.source === 'behouden', 'instappen in een trekker: geen wissel (de zender van de speler blijft)', r);
  r = enterVehicleKeep(r.state, sport, open);
  ok(r.channel === null, 'een ander voertuig: ook geen wissel');
  const x = exitVehicleKeep(r.state, 'wierde', open);
  ok(x.channel === null && x.state.kind === null, 'uitstappen zonder opgelegde zender: geen wissel');
  const missie = { id: 'm1', model: { name: 'van' }, radioChannel: 'nachtjazz' };
  r = enterVehicleKeep(outsideState(), missie, open);
  ok(r.channel === 'nachtjazz' && r.source === 'verhaal', 'een voertuig met een vaste zender van het verhaal wisselt wel');
  const y = exitVehicleKeep(r.state, 'gmusic', open);
  ok(y.channel === 'gmusic', 'en bij het uitstappen komt de eigen zender terug');
  ok(enterVehicleKeep(outsideState(), { id: 'm2', model: { name: 'van' }, radioChannel: 'bestaatniet' }, open).channel === null, 'een vaste zender die niet te kiezen is, telt niet');
}

// #1518 radiowiel met de muis
{
  let v = { x: 0, y: 0 };
  v = wheelPointerStep(v, 0, -20);
  ok(angleToSegment(v.x, v.y, 8, MOUSE_DEAD) === -1, 'een kleine beweging blijft in de dode zone');
  v = wheelPointerStep(v, 0, -80);
  ok(angleToSegment(v.x, v.y, 8, MOUSE_DEAD) === 0, 'omhoog kiest het bovenste vak');
  v = wheelPointerStep({ x: 0, y: 0 }, 200, 0);
  ok(angleToSegment(v.x, v.y, 8, MOUSE_DEAD) === 2, 'rechts kiest het vak rechts (bij 8 vakken)');
  v = wheelPointerStep({ x: 0, y: 0 }, 0, 500);
  ok(Math.hypot(v.x, v.y) <= 1.0000001 && angleToSegment(v.x, v.y, 8, MOUSE_DEAD) === 4, 'ver omlaag blijft op de rand en kiest het onderste vak');
  v = wheelPointerStep(v, -400, 0);
  ok(angleToSegment(v.x, v.y, 8, MOUSE_DEAD) !== 4, 'van de rand terug draaien kiest weer een ander vak (de rand schuift mee)');
  const nan = wheelPointerStep({ x: NaN, y: 0 }, NaN, 3);
  ok(Number.isFinite(nan.x) && Number.isFinite(nan.y), 'een kapotte waarde breekt de stand niet');
  const ui = read('game/js/actionradialui.js');
  ok(/document\.pointerLockElement/.test(ui) && /wheelPointerStep\(lockVec, e\.movementX, e\.movementY\)/.test(ui), 'actionradialui.js: bij een gevangen muis kiest de beweging het vak');
}

// #1517 de camera in een binnenruimte
{
  const eye = [0, 1.6, 0];
  const bank = { x0: -0.5, x1: 0.5, z0: -3.0, z1: -2.0, y0: 0, y1: 0.9 }; // een bank achter de speler
  ok(interiorArmFactor(8) < 1 && interiorArmFactor(8) >= 0.3, 'de arm in een kamer is korter dan buiten');
  ok(interiorArmFactor(3) === 1 || interiorArmFactor(3) > 0.7, 'een al korte arm blijft bijna gelijk (nooit onder de minimale armlengte)', interiorArmFactor(3));
  ok(Math.abs(interiorArmFactor(8) * 8 - Math.max(8 * INTERIOR_ARM, 2.4)) < 1e-9, 'de armfactor volgt INTERIOR_ARM en het minimum');
  // de camera achter de speler, laag, midden in de bank
  const cam = [0, 0.6, -2.5];
  const q = clearCamera(eye, cam, [bank]);
  const inB = (p) => p[0] > bank.x0 && p[0] < bank.x1 && p[1] > bank.y0 && p[1] < bank.y1 && p[2] > bank.z0 && p[2] < bank.z1;
  ok(inB(cam) && !inB(q), 'een camera in een meubel komt eruit', q);
  ok(q[1] >= bank.y1 || Math.abs(q[2]) < Math.abs(bank.z0) - 0.2, 'omhoog erboven, of dichterbij vóór het meubel', q);
  // een meubel tussen oog en camera: de camera trekt vóór het meubel in
  const verder = clearCamera(eye, [0, 1.0, -6], [bank]);
  ok(verder[2] > bank.z1 - 0.1 || verder[1] >= bank.y1, 'achter het meubel: de camera komt ervoor of erboven', verder);
  const vrij = clearCamera(eye, [0, 3.0, -2.5], [bank]);
  ok(vrij[0] === 0 && vrij[1] === 3.0 && vrij[2] === -2.5, 'een camera die al vrij hangt blijft staan');
  ok(clearCamera(eye, cam, [])[2] === cam[2] && clearCamera(eye, cam, null)[1] === cam[1], 'zonder meubels verandert er niets');
  const top = clearCamera(eye, cam, [bank], { maxY: 1.2 });
  ok(top[1] <= 1.2, 'nooit door het plafond (maxY)', top);
  const bx = furnitureBoxes([{ u: 1, v: 2, w: 2, d: 1, h: 0.8, solid: true }, { u: 0, v: 0, w: 1, d: 1, h: 1, solid: false }], (it) => ({ u0: it.u - 1, u1: it.u + 1, v0: it.v - 0.5, v1: it.v + 0.5 }), (u, v) => [10 + u, 20 + v], 5, 0);
  ok(bx.length === 1 && bx[0].y0 === 5 && Math.abs(bx[0].y1 - 5.8) < 1e-9 && bx[0].x0 === 10 && bx[0].x1 === 12, 'dozen uit een indeling: alleen vaste meubels, op de vloer');
  const src = read('game/js/scene3d.js');
  ok(/guardInterior\(world\.camInterior, \[eyeX, eyeY, eyeZ\]/.test(src) && /interiorArmFactor\(/.test(src), 'scene3d.js: de camera gebruikt de arm en de meubels van de binnenruimte');
  ok(/w\.camInterior = ls\.camInteriors\[lv\] \|\| \(ls\.camInteriors\[lv\] = camInteriorOf\(ls, lv\)\)/.test(read('game/js/interiors.js')), 'interiors.js: een binnenruimte zet zijn camerastand');
}

console.log(`invoer_menu_test: ${n} controles, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
