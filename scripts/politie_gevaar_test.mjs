// golf5-h5: politie te voet en gevaar voor iedereen. Pure regels (copfoot.js, gevaarlijst.js, vehicle/shotreact.js, coopfoci.js pedStaysNear,
// evenementenlive.js crowdReleased, occupants.js) plus bronscans op de bedrading, want de spelmodules zijn niet in node te laden.
//   node scripts/politie_gevaar_test.mjs
import fs from 'node:fs';
import { bronnenVan, richtBron, gastSchoten, gastDiefstal, naasteBron, opstaVluchtBron, RICHT_BEREIK } from '../game/js/gevaarlijst.js';
import { shotAlarm, shotCruise, SHOT_TRAFFIC } from '../game/js/vehicle/shotreact.js';
import { pedStaysNear } from '../game/js/coopfoci.js';
import { crowdReleased } from '../game/js/evenementenlive.js';
import { seatedOf, reactSeated, exitOrder, occupancyOf } from '../game/js/occupants.js';
import { KNOP_AANVAL } from '../game/js/coopspeler.js';
import { boatSees } from '../game/js/police/copfoot.js';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

// --- schoten en richten van een gast (gevaarlijst.js) ---------------------------------------------------------------------------------
const wereld = () => ({
  player: { x: 0, y: 0, inVehicle: null }, weapon: 'pistol', time: 10,
  coopFigures: { 1: { slot: 1, x: 40, y: 0, vx: 0, vy: 0, state: 'ok', input: { buttons: KNOP_AANVAL, yaw: 0 } } },
  coopWapens: { 1: { w: 'pistol', n: 10, klok: { timer: 0 }, fx: null, teller: 0, wacht: null } },
});
{
  const w = wereld(), gezien = new Map();
  ok(gastSchoten(w, gezien, 10).length === 0, 'eerste blik op een gast telt niet als schot');
  w.coopWapens[1].teller = 1;
  const ev = gastSchoten(w, gezien, 11);
  ok(ev.length === 1 && ev[0].kind === 'shot' && ev[0].x === 40 && ev[0].crime === false && ev[0].slot === 1, 'een schot van een gast is een gebeurtenis zonder eigen misdaad (zijn niveau is van coopgezocht.js)');
  ok(gastSchoten(w, gezien, 12).length === 0, 'hetzelfde schot telt maar een keer');
  w.coopWapens[1].w = 'bat'; w.coopWapens[1].teller = 2;
  ok(gastSchoten(w, gezien, 13).length === 0, 'een slag is geen knal');
  delete w.coopWapens[1]; ok(gastSchoten(w, gezien, 14).length === 0 && !gezien.has(1), 'een gast zonder wapen wordt vergeten');
}
{
  const w = wereld();
  const b = bronnenVan(w, false);
  ok(b.length === 2 && b[0].slot === 0 && !b[0].richt && b[1].slot === 1 && b[1].richt, 'de gast richt met een schietwapen en ingedrukte aanvalsknop, de host niet');
  ok(richtBron(b, 38, 2, RICHT_BEREIK)?.slot === 1 && richtBron(b, 0, 0, RICHT_BEREIK) === null, 'een voetganger bij de gast schrikt, bij de niet-richtende host niet');
  w.coopFigures[1].input.buttons = 0;
  ok(richtBron(bronnenVan(w, false), 38, 2) === null, 'zonder aanvalsknop richt niemand');
  const b2 = bronnenVan(w, true);
  ok(richtBron(b2, 1, 1)?.slot === 0, 'de host richt met de muis: hetzelfde als altijd');
  w.coopFigures[1].input.buttons = KNOP_AANVAL; w.coopFigures[1].inVehicle = {};
  ok(richtBron(bronnenVan(w, false), 38, 2) === null, 'een gast in een voertuig richt niet');
}

// --- diefstal, opstaan en wie er het dichtst bij staat -------------------------------------------------------------------------------
{
  const w = wereld(), vorige = new Map();
  ok(gastDiefstal(w, vorige).length === 0, 'eerste blik op een gast: geen diefstal');
  const auto = { x: 41, y: 1 };
  w.coopFigures[1].inVehicle = auto;
  const ev = gastDiefstal(w, vorige);
  ok(ev.length === 1 && ev[0].kind === 'theft' && ev[0].crime === false && ev[0].hadDriver === false && ev[0].vehicle === auto, 'een gast die in andermans auto stapt: een diefstalgebeurtenis zonder eigen misdaad');
  ok(gastDiefstal(w, vorige).length === 0, 'blijft zitten: geen tweede');
  w.coopFigures[1].inVehicle = null; gastDiefstal(w, vorige);
  w.coopFigures[1].inVehicle = { x: 3, y: 3, coopBezit: { slot: 1 } };
  ok(gastDiefstal(w, vorige).length === 0, 'zijn eigen voertuig is geen diefstal');
  const b = bronnenVan(wereld(), false);
  ok(naasteBron(b, 38, 0).slot === 1 && naasteBron(b, 2, 0).slot === 0 && naasteBron([], 0, 0) === null, 'wie filmt of boos is kijkt naar de dichtstbijzijnde speler');
  const ped = { x: 40, y: 0, _hitFrom: { x: 100, y: 100 } };
  ok(opstaVluchtBron(ped, b, { x: -1, y: -1 }).x === 100, 'wie opstaat na een aanrijding vlucht voor wie hem raakte');
  ok(opstaVluchtBron({ x: 40, y: 0 }, b, { x: -1, y: -1 }).slot === 1 && opstaVluchtBron({ x: 0, y: 0 }, [], { x: -1, y: -1 }).x === -1, 'zonder bekende klap: de dichtstbijzijnde speler, anders de terugval');
  ok(src('pedestrians.js').includes('ped._hitFrom = { x: v.x, y: v.y }') && src('pedestrians.js').includes('opstaVluchtBron(ped, gevaar, player)'), 'bedrading: de klap onthouden en bij het opstaan gebruiken');
}

// --- verkeer en schoten (shotreact.js, occupants.js) ----------------------------------------------------------------------------------
{
  const auto = (id, x, y) => ({ id, x, y, road: {}, parked: false, model: { name: 'hatch' } });
  const vs = []; for (let i = 1; i <= 40; i++) vs.push(auto(i, 10 + i % 5, 0));
  const k = shotAlarm(vs, { x: 0, y: 0, r: 42 }, 100);
  const gas = vs.filter((v) => v._shotMode === 'gas').length, duck = vs.filter((v) => v._shotMode === 'duck').length;
  ok(k === gas + duck && k === 40 && gas > 5 && duck > 5, `alle bestuurders in het verkeer binnen bereik reageren, verdeeld over gas en wegduiken (${gas}/${duck})`);
  const g = vs.find((v) => v._shotMode === 'gas'), d = vs.find((v) => v._shotMode === 'duck');
  ok(shotCruise(g, 100 + 3, 10) === 10 * SHOT_TRAFFIC.gasMul && shotCruise(d, 100 + 3, 10) === 0, 'gas: anderhalf keer; wegduiken: stilstaan');
  ok(shotCruise(g, 100 + 3 + SHOT_TRAFFIC.gasS + 1, 10) === 10 && shotCruise(d, 100 + 3 + SHOT_TRAFFIC.duckS + 1, 10) === 10, 'de reactie gaat over');
  ok(shotCruise({}, 100, 10) === 10, 'een auto zonder reactie rijdt gewoon');
  const ver = auto(99, 500, 0), geparkeerd = { ...auto(98, 5, 0), parked: true, road: null }, speler = { ...auto(97, 5, 0), driver: 'player' };
  ok(shotAlarm([ver, geparkeerd, speler], { x: 0, y: 0, r: 42 }, 100) === 0, 'ver weg, geparkeerd of door de speler bestuurd: geen reactie');
  const again = shotAlarm([g], { x: 0, y: 0, r: 42 }, 101);
  ok(again === 0, 'tijdens een reactie begint er geen tweede');
  const occ = occupancyOf(auto(5, 0, 0));
  const r = reactSeated(occ, { kind: 'shot', dist: 10 });
  ok(['gas', 'duck'].includes(r.driver.act) && exitOrder(r).every((e) => e.who !== 'driver'), 'reactSeated kent de bestuurder in het verkeer; gas en wegduiken stappen niet uit');
  ok(reactSeated(occ, { kind: 'shot', dist: 60 }).driver.act === 'stay', 'te ver weg: blijft rijden');
}
{
  // een schot bereikt het verkeer in de straat (bronscan: de bedrading in pedestrians.js en traffic.js)
  ok(/ev\.kind === 'shot' \|\| ev\.kind === 'boom'\) shotAlarm\(world\.vehicles/.test(src('pedestrians.js')), 'processEvents roept shotAlarm aan voor schoten en knallen');
  ok(/shotCruise\(v, world\.time, cruise\)/.test(src('vehicle/traffic.js')), 'het verkeer leest de reactie in zijn kruissnelheid');
}

// --- evenementpubliek ------------------------------------------------------------------------------------------------------------
ok(crowdReleased({ eventCrowd: true }, []) && crowdReleased({ eventCrowd: true }, null) && !crowdReleased({ eventCrowd: true }, [{}]) && !crowdReleased({}, []), 'na het evenement is het publiek weer gewoon');
{
  const s = src('pedestrians.js');
  ok(/crowdReleased\(p, world\.eventsNow\)/.test(s) && /if \(p\.eventCrowd\) continue; \/\/ het evenementpubliek valt buiten/.test(s) && /p\.party \|\| p\.eventCrowd \|\| p\.state !== 'wander'\) continue/.test(s), 'het publiek telt niet mee in het budget en wordt niet opgeruimd als overschot');
}

// --- verre gast: voetgangers blijven (coopfoci.js) ----------------------------------------------------------------------------
{
  const wereld2 = { coopFoci: [{ x: 0, y: 0, host: true }, { x: 2000, y: 0 }] };
  const ped = { x: 2010, y: 5, state: 'wander' };
  ok(pedStaysNear(wereld2, ped, { x: 0, y: 0 }, 150), 'een voetganger rond een verre gast blijft staan');
  ok(!pedStaysNear({ coopFoci: null }, ped, { x: 0, y: 0 }, 150), 'zonder losse gast is het de oude regel: te ver van de host, weg');
  ok(!pedStaysNear(wereld2, { x: 1000, y: 0, state: 'wander' }, { x: 0, y: 0 }, 150), 'tussen twee foci in, bij niemand, gaat hij weg');
  ok(pedStaysNear({ coopFoci: null }, { x: 9999, y: 0, state: 'dead' }, { x: 0, y: 0 }, 150), 'een dode blijft zijn eigen tijd');
  ok(!pedStaysNear({ coopFoci: wereld2.coopFoci, cameraOverride: {} }, ped, { x: 0, y: 0 }, 150), 'in een cutscene telt alleen de camera');
  ok(/pedStaysNear\(world, p, f, PED_DESPAWN_DIST\)/.test(src('streetpopulation.js')), 'maintainPedestrians gebruikt de afstand tot het dichtstbijzijnde focus');
}

// --- politie te voet: bedrading (bronscans) ----------------------------------------------------------------------------------------
{
  const r = src('pedroutes.js'), p = src('pedestrians.js'), po = src('police.js'), pl = src('player.js');
  ok(/const destFor = \(world, ped, preferAhead\) => copDuty\(ped, world\) \|\| pickDestination/.test(r), 'een agent op jacht krijgt geen burgerbestemming');
  ok((r.match(/pickDestination\(world\.map/g) || []).length === 1, 'geen aanroep van pickDestination meer buiten destFor');
  ok(/if \(ped\.isCop\) \{ nav\.retryAt = t \+ 1\.5; return; \}/.test(r), 'een agent gaat bij aankomst nergens naar binnen en zit niet');
  ok(/!ped\.leader && !ped\.isCop && !r\.cross && t >= nav\.stopAskAt/.test(r) && /!ped\.leader && !ped\.isCop\) \{\n    nav\.benchAt/.test(r), 'een agent staat onderweg niet stil en gaat niet op een bankje zitten');
  ok(/straightBlocked\(/.test(p) && /ped\._copDest = \{ x: doel\.x/.test(p) && /grabApplies\(/.test(p), 'seek: route als de rechte lijn dicht is, en de greep');
  ok(/if \(state !== 'seek'\) ped\._copDest = null/.test(p), 'de route naar de speler hoort bij de jacht');
  ok(/boatSees\(Math\.hypot\(v\.x - p\.x, v\.y - p\.y\), hasLineOfSight\(/.test(po), 'de politieboot ziet je niet door de huizen heen');
  ok(!boatSees(10, false) && boatSees(10, true) && !boatSees(40, true), 'boatSees: zichtlijn en bereik');
  ok(/stepBreath\(breath, input\.isDown\('shift'\) && this\.moving, hunted, dt\)/.test(pl) && /stumbleMul\(this, world\.time\)/.test(pl), 'player.js: sprintadem en struikeling op het lichaam van de speler');
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
