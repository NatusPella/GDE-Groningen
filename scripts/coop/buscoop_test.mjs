// Test van samen een bus rijden (#444): rollen, deelname zonder late instap, deuren en kaartjes door het hulpje, beloning per halte,
// wegvallen van de chauffeur, de stoelen in de bus en de lijm met het spel (coopbus.js) op een nepwereld.
//   node scripts/coop/buscoop_test.mjs
import '../node3d.mjs';
import assert from 'node:assert';
import {
  maakBusCoop, startDienst, rolVan, magDeur, hulpjeSlot, wisselChauffeur, valtWeg, nieuweHalte, wachtend, valideer, haltebedrag, haltebeloning, LATE_INSTAP, doetMee, instapVoorVertrek,
} from '../../game/js/buscoop.js';
import * as B from '../../game/js/buscoop.js';
import { busInterieur, bezetting, coopPlek, coopBezet } from '../../game/js/businterieur.js';
import { makeBediening, toggleDeuren, stepBediening } from '../../game/js/busbestuur.js';

// --- rollen en deelname
const bc = maakBusCoop('sessie1');
assert.strictEqual(LATE_INSTAP, false, 'een dienst met een klok kent geen late instap');
assert.strictEqual(rolVan(bc, 0), 'kijkt mee', 'voor de start heeft niemand een rol');
startDienst(bc, { chauffeur: 0, aanboord: [0, 2, 3] });
assert.deepStrictEqual(bc.deelnemers, [0, 2, 3]);
assert.strictEqual(hulpjeSlot(bc), 2);
assert.strictEqual(rolVan(bc, 0), 'chauffeur'); assert.strictEqual(rolVan(bc, 2), 'hulpje'); assert.strictEqual(rolVan(bc, 3), 'passagier');
assert.strictEqual(rolVan(bc, 4), 'kijkt mee', 'wie na de start instapt rijdt alleen mee');
assert.ok(magDeur(bc, 0) && magDeur(bc, 2) && !magDeur(bc, 3) && !magDeur(bc, 4));
assert.ok(!doetMee(bc, 4));
// zonder medespeler is er geen hulpje en valideert de chauffeur zelf
const solo = startDienst(maakBusCoop(), { chauffeur: 0, aanboord: [0] });
assert.strictEqual(hulpjeSlot(solo), null);
nieuweHalte(solo, 2);
assert.ok(valideer(solo, 0).ok, 'solo valideert de chauffeur');

// instapvenster (puur)
{ const b = startDienst(maakBusCoop(), { chauffeur: 0, aanboord: [0] }); assert.deepStrictEqual(instapVoorVertrek(b, [0, 2, 2, -1]), [2]); b.vertrokken = true; assert.deepStrictEqual(instapVoorVertrek(b, [3]), []); assert.deepStrictEqual(instapVoorVertrek(maakBusCoop(), [2]), [], 'zonder dienst niets'); }

// --- kaartjes
nieuweHalte(bc, 3);
assert.strictEqual(wachtend(bc), 3);
assert.strictEqual(valideer(bc, 0).reden, 'hulpje', 'met een hulpje valideert de chauffeur niet');
assert.strictEqual(valideer(bc, 3).reden, 'geen rol');
assert.strictEqual(valideer(bc, 4).reden, 'geen rol');
let r = valideer(bc, 2); assert.ok(r.ok && r.resterend === 2);
valideer(bc, 2); r = valideer(bc, 2); assert.ok(r.ok && r.resterend === 0);
assert.strictEqual(valideer(bc, 2).reden, 'niemand');

// --- beloning per halte: elke deelnemer krijgt het volle bedrag (#452), elke gebeurtenis een eigen id
assert.strictEqual(haltebedrag({ board: 0, alight: 0 }), 0);
assert.ok(haltebedrag({ board: 5, alight: 3, sat: 100 }) > haltebedrag({ board: 5, alight: 3, sat: 10 }), 'tevredenheid telt');
assert.ok(haltebedrag({ board: 5, alight: 3, gevalideerd: 5 }) > haltebedrag({ board: 5, alight: 3, gevalideerd: 0 }), 'valideren levert iets op');
const g1 = haltebeloning(bc, { board: 5, alight: 3, sat: 80 }), g2 = haltebeloning(bc, { board: 5, alight: 3, sat: 80 });
assert.notStrictEqual(g1.id, g2.id);
const vol = haltebedrag({ board: 5, alight: 3, sat: 80, gevalideerd: bc.gevalideerd });
assert.ok(Object.values(g1.bedragen).every((b) => b === vol), 'elke deelnemer het volle bedrag');
assert.deepStrictEqual(Object.keys(g1.bedragen).map(Number).sort(), [0, 2, 3], 'alleen de deelnemers');
assert.strictEqual(haltebeloning(bc, { board: 0, alight: 0 }), null);

// --- stuur wisselen en wegvallen
assert.ok(!wisselChauffeur(bc, 4) && !wisselChauffeur(bc, 0), 'alleen een deelnemer die niet al rijdt');
assert.ok(wisselChauffeur(bc, 3) && bc.chauffeur === 3 && rolVan(bc, 0) !== 'chauffeur');
wisselChauffeur(bc, 0);
// een passagier valt weg: de dienst gaat door
let v = valtWeg(bc, 3, [0, 2]);
assert.strictEqual(v.actie, 'doorgaan'); assert.ok(!doetMee(bc, 3));
// de chauffeur valt weg: een medespeler neemt over
const bc2 = startDienst(maakBusCoop(), { chauffeur: 2, aanboord: [0, 2, 3] });
v = valtWeg(bc2, 2, [0, 3]);
assert.deepStrictEqual([v.actie, v.chauffeur], ['overnemen', 0]);
assert.strictEqual(rolVan(bc2, 0), 'chauffeur');
// de laatste meedoende chauffeur valt weg: remmen
const bc3 = startDienst(maakBusCoop(), { chauffeur: 1, aanboord: [1] });
v = valtWeg(bc3, 1, []);
assert.deepStrictEqual([v.actie, v.chauffeur], ['remmen', null]);

// --- stoelen en staanplekken uit businterieur.js
const L = busInterieur(11.2, 2.55, { trailer: 6.8 });
const p2 = coopPlek(L, 2), p3 = coopPlek(L, 3);
assert.ok(p2.soort === 'zit' && p3.soort === 'zit' && p2.index !== p3.index);
assert.strictEqual(coopPlek(L, 2 + L.seats.length).soort, 'sta', 'als de stoelen op zijn, staan ze');
assert.strictEqual(coopPlek(L, 2 + L.seats.length + L.stand.length), null, 'een volle bus');
const bezet = coopBezet(L, [2, 3, 2 + L.seats.length]);
assert.deepStrictEqual(bezet, [p2.index, p3.index], 'alleen zitplaatsen tellen als bezet');
const met = bezetting(L, 12), zonder = bezetting(L, 12, bezet);
assert.ok(zonder.zit.every((i) => !bezet.includes(i)), 'de reizigers van het spel zitten niet op een stoel van een medespeler');
assert.strictEqual(zonder.zit.length + zonder.sta.length, 12);
assert.ok(met.zit.length > 0);

// --- de stoelen in coopzitten3d.js
const Z = await import('../../game/js/coopzitten3d.js');
const bus = { isBus: true, model: { name: 'bus', len: 11.2, wid: 2.55, trailer: 6.8 }, x: 0, y: 0, angle: 0 };
const s2 = Z.stoelVoor(bus, 2), s3 = Z.stoelVoor(bus, 3);
assert.ok(Math.abs(s2.z) > 0.4 && s2.x !== s3.x || s2.z !== s3.z, 'twee medespelers zitten niet op dezelfde plek');
assert.ok(s2.y > 0.5 && s2.y < 1.2, 'op zithoogte: ' + s2.y);
const sSta = Z.stoelVoor(bus, 2 + L.seats.length);
assert.ok(sSta.stand === true, 'op een staanplek');

// --- de lijm met het spel op een nepwereld
const C = await import('../../game/js/coopbus.js');
function wereld() {
  const bus = { isBus: true, speed: 0, model: { name: 'bus', len: 11.2, wid: 2.55 }, busBediend: makeBediening() };
  const w = {
    player: { inVehicle: bus }, vehicles: [bus], companion: null, coopFigures: { 2: { slot: 2, inVeh: bus, stoel: 2 }, 3: { slot: 3, inVeh: bus, stoel: 3 } },
    money: 100, msgs: [], gmsgs: [], deelden: [],
    addMessage(t) { this.msgs.push(t); }, coopMeld(slot, t) { this.gmsgs.push([slot, t]); },
    coopDeel(bedrag, info) { this.deelden.push([bedrag, info]); return 1; },
  };
  return { w, bus };
}
{
  const { w, bus } = wereld();
  assert.deepStrictEqual(C.aanBoord(w, bus).sort(), [0, 2, 3]);
  const bc = C.busCoopStart(w, bus, 3);
  assert.deepStrictEqual(bc.deelnemers.sort(), [0, 2, 3]);
  assert.strictEqual(bc.wacht, 3);
  // een late speler stapt in: geen rol
  w.coopFigures[4] = { slot: 4, inVeh: bus, stoel: 4 };
  assert.ok(C.busCoopActie(w, 4, 'deur') && w.gmsgs.at(-1)[0] === 4, 'een late instapper krijgt een melding en bedient niets');
  assert.ok(!bus.busBediend.doorWant);
  // het hulpje opent de deuren (alleen bij stilstand)
  bus.speed = 5;
  C.busCoopActie(w, 2, 'deur'); assert.ok(!bus.busBediend.doorWant, 'rijdend niet');
  bus.speed = 0;
  C.busCoopActie(w, 2, 'deur'); assert.ok(bus.busBediend.doorWant, 'het hulpje opent de deuren');
  stepBediening(bus.busBediend, 1, 0);
  // een passagier drukt E: dat is uitstappen (niet afgehandeld hier)
  assert.ok(!C.busCoopValideerE(w, 3));
  // het hulpje valideert met E
  assert.ok(C.busCoopValideerE(w, 2) && C.aanBoord(w, bus).length === 4);
  assert.strictEqual(wachtend(bc), 2);
  C.busCoopValideerE(w, 2); C.busCoopValideerE(w, 2);
  assert.ok(!C.busCoopValideerE(w, 2), 'niemand meer: E doet weer wat het altijd deed');
  // de halte wordt per gebeurtenis betaald en verdeeld
  const geld0 = w.money;
  const euro = C.busCoopBetaal(w, bus, { board: 3, alight: 4 }, 90);
  assert.ok(euro > 0 && w.money === geld0 + euro && w.deelden.length === 1, 'gastheer krijgt het bedrag, coopDeel verdeelt');
  assert.deepStrictEqual(w.deelden[0][1].slots.sort(), [2, 3], 'alleen wie meedoet krijgt een deel, niet de late instapper');
  assert.ok(w.deelden[0][1].vak === 'bus' && w.deelden[0][1].basis === euro);
  // solo: niets extra
  const s = wereld();
  s.w.coopFigures = {};
  C.busCoopStart(s.w, s.bus, 2);
  assert.strictEqual(C.busCoopBetaal(s.w, s.bus, { board: 3, alight: 4 }, 90), 0, 'solo blijft zoals het was');
  assert.strictEqual(s.w.deelden.length, 0);
}
// de chauffeur is een gast en valt weg: de bus remt veilig af
{
  const { w, bus } = wereld();
  w.player = { inVehicle: null }; // de gastheer zit er niet in; speler 2 is chauffeur
  w.coopFigures = { 2: { slot: 2, inVeh: bus, stoel: 2 } };
  const bc = C.busCoopStart(w, bus, 0);
  assert.strictEqual(bc.chauffeur, 2);
  bus.speed = 12;
  delete w.coopFigures[2];
  C.busCoopTik(w, bus, 0.1);
  assert.ok(bc.remmen && bus.speed < 12, 'de bus remt');
  for (let i = 0; i < 40; i++) C.busCoopTik(w, bus, 0.1);
  assert.strictEqual(bus.speed, 0);
  assert.ok(bus.handbrake && !bc.remmen, 'de bus staat stil met de handrem erop');
}
// een gast aan het stuur valt weg terwijl de gastheer meerijdt: de gastheer neemt over, geen noodstop
{
  const { w, bus } = wereld();
  w.coopFigures = { 2: { slot: 2, inVeh: bus, stoel: 2 } };
  const bc = C.busCoopStart(w, bus, 0);
  bc.chauffeur = 2;
  bus.speed = 10;
  delete w.coopFigures[2];
  C.busCoopTik(w, bus, 0.1);
  assert.strictEqual(bc.chauffeur, 0);
  assert.ok(!bc.remmen && bus.speed === 10, 'doorrijden: de gastheer rijdt');
}
// kwaliteitsronde 0.70: een verse dienst begint in een lege bus; wie vóór het eerste vertrek instapt doet nog mee, daarna niet
{
  const { w, bus } = wereld();
  w.player = { inVehicle: null }; w.coopFigures = {};
  const bc = C.busCoopStart(w, bus, 2);
  assert.deepStrictEqual(bc.deelnemers, [0], 'bij de start zit er niemand in');
  w.player.inVehicle = bus; w.coopFigures = { 2: { slot: 2, inVeh: bus, stoel: 2 } };
  assert.deepStrictEqual(C.busCoopInstap(w, bus), [2], 'de gast stapt in voor het vertrek');
  assert.strictEqual(rolVan(bc, 2), 'hulpje');
  assert.ok(w.gmsgs.some(([s, t]) => s === 2 && /hulpje/.test(t)), 'de gast hoort zijn rol');
  assert.deepStrictEqual(C.busCoopInstap(w, bus), [], 'twee keer instappen telt één keer');
  bc.vertrokken = true;
  w.coopFigures[3] = { slot: 3, inVeh: bus, stoel: 3 };
  assert.deepStrictEqual(C.busCoopInstap(w, bus), [], 'na het vertrek geen late instap');
  assert.strictEqual(rolVan(bc, 3), 'kijkt mee');
}
// S13: een gast die N zei op Meedoen? en toch voor het vertrek instapt, rijdt mee als reiziger: geen rol en geen loon per halte
{
  const { w, bus } = wereld();
  w.coopNet = { bijbanen: { 0: { owner: 0, id: 'lijn', keuze: { 2: 'nee', 3: 'ja' } } } };
  const bc = C.busCoopStart(w, bus, 2);
  assert.deepStrictEqual(bc.deelnemers.sort(), [0, 3], 'wie N zei doet bij de start niet mee');
  w.coopFigures[4] = { slot: 4, inVeh: bus, stoel: 4 };
  w.coopNet.bijbanen[0].keuze[4] = 'nee';
  assert.deepStrictEqual(C.busCoopInstap(w, bus), [], 'N en toch instappen voor het vertrek: geen deelnemer');
  const euro = C.busCoopBetaal(w, bus, { board: 3, alight: 2 }, 90);
  assert.ok(euro > 0);
  assert.deepStrictEqual(w.deelden.at(-1)[1].slots, [3], 'alleen de gast die J zei krijgt de halte');
}
// F3z (testbank ovgast): het instapvenster sluit pas als de bus echt wegrijdt, niet bij de 'depart' van busride.js na drie seconden stilstand
{
  assert.strictEqual(B.zieVertrek(B.maakBusCoop(), 10), false, 'zonder dienst niets');
  const bc = B.startDienst(B.maakBusCoop(), { chauffeur: 0, aanboord: [] });
  assert.strictEqual(B.zieVertrek(bc, 0), false); assert.strictEqual(B.zieVertrek(bc, -2.5), false, 'stilstaan of manoeuvreren is geen vertrek');
  assert.ok(!bc.vertrokken);
  assert.deepStrictEqual(B.instapVoorVertrek(bc, [1]), [1], 'de gast stapt in terwijl de bus nog stilstaat');
  assert.strictEqual(B.zieVertrek(bc, -4), true, 'achteruit wegrijden telt ook'); assert.strictEqual(B.zieVertrek(bc, 9), false, 'één keer');
  assert.deepStrictEqual(B.instapVoorVertrek(bc, [2]), [], 'daarna geen late instap');
  // de echte rit: de chauffeur loopt nog naar de bus, de rit meldt 'depart' bij stilstand; het venster blijft open tot de bus rijdt
  const lijn = (await import('../../game/js/sidejob_lijn.js')).default;
  const bus = { isBus: true, x: 0, y: 0, speed: 0, angle: 0, model: { name: 'bus', len: 11.5, wid: 2.55 }, busBediend: null };
  const w = { player: { inVehicle: null }, coopFigures: {}, coopNet: { sessieId: 'x', bijbanen: { 0: { owner: 0, id: 'lijn', keuze: { 1: 'ja' } } } }, vehicles: [bus], addMessage() {}, coopMeld() {} };
  const BR = await import('../../game/js/busride.js');
  const line = { name: 'Lijn 1', stops: [{ s: 0, x: 0, y: 0, name: 'A' }, { s: 400, x: 400, y: 0, name: 'B' }, { s: 800, x: 800, y: 0, name: 'C' }], length: 800 };
  const c = { world: w, vehicle: bus, data: { line }, msg() {}, complete() {}, fail() {} };
  c.data.ride = BR.makeRide(line, { dir: 1, first: 0, max: 3 });
  bus.busBediend = (await import('../../game/js/busbestuur.js')).makeBediening();
  BR.startRide(c.data.ride); C.busCoopStart(w, bus, 2);
  for (let i = 0; i < 60; i++) lijn.update(0.1, c); // zes seconden: de chauffeur loopt naar de bus, de deuren zijn dicht
  const bc2 = bus.busBediend.coop;
  assert.strictEqual(bc2.vertrokken, false, 'stilstaan is nog geen vertrek: het instapvenster staat open');
  w.player.inVehicle = bus; w.coopFigures = { 1: { slot: 1, inVeh: bus, stoel: 1 } };
  lijn.update(0.1, c);
  assert.ok(bc2.deelnemers.includes(1) && B.rolVan(bc2, 1) === 'hulpje', 'de gast die nu instapt is hulpje');
  bus.speed = 6; lijn.update(0.1, c);
  assert.strictEqual(bc2.vertrokken, true, 'de bus rijdt weg: het venster dicht');
}
// F3z (testbank ovgast): het hulpje opent de deuren bij een halte en drukt meteen E; de instappers tellen pas als de deuren open zijn
{
  const { w, bus } = wereld();
  const bc = C.busCoopStart(w, bus, 0);
  const ride = { phase: 'dwell', doorsOpened: false, pendingEx: { board: 3, alight: 1 } };
  Object.defineProperty(bus.busBediend, 'ride', { value: ride, writable: true, configurable: true, enumerable: false });
  bus.busBediend.doorWant = true; // O: de deuren draaien open
  assert.strictEqual(C.busCoopValideerE(w, 2), true, 'E van het hulpje terwijl de deuren opengaan: geen uitstappen');
  assert.ok(w.gmsgs.some(([s, t]) => s === 2 && /stappen zo in/.test(t)));
  assert.strictEqual(C.busCoopValideerE(w, 3), false, 'een passagier zonder taak: E doet wat het altijd deed');
  ride.doorsOpened = true; nieuweHalte(bc, 3); // de deuren zijn open: de instappers wachten op een kaartje
  assert.strictEqual(C.busCoopValideerE(w, 2), true); assert.strictEqual(bc.gevalideerd, 1);
  bus.busBediend.doorWant = false; ride.doorsOpened = true; bc.gevalideerd = bc.wacht; // dicht en klaar: E is weer uitstappen
  assert.strictEqual(C.busCoopValideerE(w, 2), false);
  assert.strictEqual(C.deurenGaanOpen(null), false);
}
// kwaliteitsronde 0.70: te vroeg weg betaalt de halte niet samen, en iedereen hoort waarom
{
  const { w, bus } = wereld();
  const bc = C.busCoopStart(w, bus, 3);
  bc.laatste = { board: 3, alight: 1 };
  const geld0 = w.money;
  assert.strictEqual(C.busCoopTeVroeg(w, bus), true);
  assert.strictEqual(bc.laatste, null, 'de halte valt weg, de volgende betaalt hem niet');
  assert.strictEqual(w.money, geld0); assert.strictEqual(w.deelden.length, 0, 'geen loon');
  assert.ok(w.msgs.includes(C.BUSCOOP_TEKST.teVroeg), 'de chauffeur hoort het');
  assert.deepStrictEqual(w.gmsgs.filter(([, t]) => t === C.BUSCOOP_TEKST.teVroeg).map(([sl]) => sl).sort(), [2, 3], 'de meespelers ook');
  assert.strictEqual(C.busCoopTeVroeg(w, bus), false, 'niets te melden zonder openstaande halte');
  const s = wereld(); s.w.coopFigures = {}; const solo = C.busCoopStart(s.w, s.bus, 2); solo.laatste = { board: 1, alight: 0 };
  assert.strictEqual(C.busCoopTeVroeg(s.w, s.bus), false, 'solo: stil'); assert.strictEqual(s.w.msgs.length, 0);
  const lijn = (await import('node:fs')).readFileSync(new URL('../../game/js/sidejob_lijn.js', import.meta.url), 'utf8');
  assert.match(lijn, /e\.type === 'early'\) \{[^}]*busCoopTeVroeg\(c\.world, v\)/, 'de lijndienst meldt het bij een te vroeg vertrek');
}
// een gast startte de dienst (besluit eigenaar 13-12, geen hostrecht): hij is de chauffeur en doet mee, ook voor hij is ingestapt; de host rijdt alleen als reiziger mee als hij J zei
{
  const w = { player: { inVehicle: null }, vehicles: [], companion: null, coopFigures: {}, money: 0, msgs: [], gmsgs: [], deelden: [], addMessage(t) { this.msgs.push(t); }, coopMeld(s, t) { this.gmsgs.push([s, t]); }, coopDeel() { return 1; } };
  const b = { isBus: true, speed: 0, model: { name: 'bus', len: 11.2, wid: 2.55 }, busBediend: makeBediening() };
  const bc = C.busCoopStart(w, b, 2, 2);
  assert.strictEqual(bc.chauffeur, 2, 'de gast die de dienst startte is de chauffeur');
  assert.ok(bc.deelnemers.includes(2) && !bc.deelnemers.includes(0), 'hij doet mee en de host zit niet in zijn dienst');
  assert.strictEqual(bc.eigenaar, 2);
  assert.ok(C.busCoopActie && true);
}
console.log('buscoop_test ok');
