// Invoer, menu's en camera (epic #1541): Escape en de muisvangst (#1526), geen cameradelta achter een menu of wiel (#1519), Escape in een
// cutscene (#1530), de zender bij instappen en het radiowiel met de muis (#1518). Alles in node, zonder DOM.
//   node scripts/invoer_menu_test.mjs
import fs from 'node:fs';
import { makeMenuGate, noteMenuOpened, noteMenuClosed, noteBlur, noteFocus, lockLossMayOpen, escapeCounts, lookAllowed, GATE_MS } from '../game/js/menugate.js';
import { lockVerlorenOpentMenu } from '../game/js/input.js';
import { enterVehicleKeep, exitVehicleKeep, outsideState } from '../game/js/radiovehicle.js';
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

console.log(`invoer_menu_test: ${n} controles, ${fails} mislukt`);
process.exit(fails ? 1 : 0);
