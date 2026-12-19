// Samen spelen (#434): een gast bestuurt een voertuig, en de politie jaagt ook op een gast.
// game/js/coopbestuur.js (stoel, invoer, uitstappen, wegvallen), coopgezocht.js (gezocht-niveau per speler, doelwit van de politie),
// crime.js (misdaden van een gast op zijn eigen niveau) en coopnet.js (het bericht, het snapshot, gepakt) over een in-memory transport.
import assert from 'node:assert/strict';
import { createLink } from '../game/js/net/memtransport.js';
import * as N from '../game/js/coopnet.js';
import * as B from '../game/js/coopbestuur.js';
import * as G from '../game/js/coopgezocht.js';
import { reportCrime } from '../game/js/crime.js';
import { wielInvoer, bestuurInvoer } from '../game/js/coopgast.js';
import * as D from '../game/js/vehicledoors.js';
import { seatedOf } from '../game/js/occupants.js';
import { PROTO } from '../game/js/net/protocol.js';
import { CODEC_VERSION } from '../game/js/net/codec.js';

let n = 0;
const t = (name, f) => { f(); n++; };

// nepvoertuigen en nephaken (de echte komen uit player.js en vehicle.js: main.js zetBestuurHaken)
const auto = (id, x, y, extra = {}) => ({ id, x, y, angle: 0, speed: 0, halfLen: 2.2, halfWid: 1, model: { len: 4.4 }, ...extra });
let ingevoerd = [], bestuurd = [];
const haken = () => ({
  vind: (x, y, lijst) => lijst.filter((v) => Math.hypot(v.x - x, v.y - y) < 4).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] || null,
  vindProp: null, rijProp: null,
  misdaad: (w, slot, kind) => reportCrime(w, kind, { dader: slot }),
  enter(l, v) { if (v.driver) return; v.driver = 'player'; v.parked = false; l.inVehicle = v; ingevoerd.push(v.id); },
  exit(l, map, w) { const v = l.inVehicle; v.driver = null; l.inVehicle = null; l.x = v.x + 3; l.y = v.y; },
  drive(l, dt, inv) { const [ax, ay] = inv.axis(); const v = l.inVehicle; v.speed = -ay * 10; v.angle += ax * dt; v.handbrake = inv.isDown(' '); if (!v.handbrake) v.x += v.speed * dt; l.x = v.x; l.y = v.y; l.angle = v.angle; bestuurd.push([ax, ay, v.handbrake]); },
  los: () => ({ ok: true, wacht: false }),
  droog: (w, l) => { l.x = w.player.x + 2; l.y = w.player.y; return true; },
});
const meldingen = [];
const mkWorld = (extra = {}) => {
  const w = {
    player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita', radius: 0.4 },
    coop: { local: false }, coopFigures: {}, vehicles: [], pedestrians: [], money: 0, wanted: 0, time: 0, paused: false,
    coopMeld: (slot, tekst) => meldingen.push([slot, tekst]), messages: [], addMessage(m) { this.messages.push(m); }, ...extra,
  };
  // (#516) plek 1 is de eigen figuur van de gast; Tessa is alleen de computermetgezel in world.companion.
  w.coopFigures[1] = w.coopFigures[1] || { slot: 1, x: 1, y: 1, angle: 0, char: 'rik', naam: 'Rik', vx: 0, vy: 0, input: { mx: 0, my: 0, buttons: 0, yaw: 0 } };
  return w;
};

t('weigerReden: alleen vrije voertuigen, geen vliegtuig, geen verkeer; de opdrachtauto mag door de groep', () => {
  assert.equal(B.weigerReden(auto(1, 0, 0)), null);
  assert.equal(B.weigerReden(auto(1, 0, 0, { isBike: true })), null, 'fiets');
  assert.equal(B.weigerReden(auto(1, 0, 0, { isScooter: true })), null, 'scooter');
  assert.equal(B.weigerReden(auto(1, 0, 0, { isBoat: true })), null, 'boot');
  // #525: een gast mag een heli of vliegtuig besturen (de invoer komt van zijn eigen as en knoppen)
  assert.equal(B.weigerReden(auto(1, 0, 0, { isHeli: true })), null);
  assert.equal(B.weigerReden(auto(1, 0, 0, { isPlane: true })), null);
  // #492: een gast mag als passagier meerijden, maar wordt ook op de grond nooit piloot
  assert.equal(B.weigerReden(auto(1, 0, 0, { isPlane: true, onGround: true, speed: 0 })), null);
  assert.equal(B.weigerReden(auto(1, 0, 0, { isHeli: true, onGround: true, speed: 0 })), null);
  assert.equal(B.weigerReden(auto(1, 0, 0, { driver: 'player' })), 'bezet');
  assert.equal(B.weigerReden(auto(1, 0, 0, { passenger: 'companion' })), 'bezet');
  assert.equal(B.weigerReden(auto(1, 0, 0, { road: {} })), 'verkeer');
  for (const k of ['isHeroCar', 'playerOwned']) assert.equal(B.weigerReden(auto(1, 0, 0, { [k]: true })), 'niet', k);
  // besluit 11 (13-12): politieauto, bus en ambulance bestuurt elke speler; een bezette of door het verkeer bestuurde blijft dicht
  for (const k of ['isPolice', 'isBus', 'isAmbulance']) { assert.equal(B.weigerReden(auto(1, 0, 0, { [k]: true })), null, k); assert.equal(B.weigerReden(auto(1, 0, 0, { [k]: true, driver: 'ai' })), 'bezet', k); assert.equal(B.weigerReden(auto(1, 0, 0, { [k]: true, road: {} })), 'verkeer', k); }
  // #525: de opdrachtauto van de missie mag door de groep bestuurd worden (de motor leest teamActor);
  // een scripted/story-auto blijft buiten de groep.
  assert.equal(B.weigerReden(auto(1, 0, 0, { missionCar: true })), null, 'opdrachtauto');
  // de regel uit het voertuigregister (#452): ook zonder de oude vlaggen
  assert.equal(B.weigerReden(auto(1, 0, 0, { model: { name: 'bus' } })), null, 'bus (besluit 11: elke speler mag sturen)');
  assert.equal(B.weigerReden(auto(1, 0, 0, { model: { name: 'train' } })), 'niet', 'trein');
  assert.equal(B.weigerReden(auto(1, 0, 0, { model: { name: 'taxi' } })), null, 'taxi');
  assert.equal(B.weigerReden(auto(1, 0, 0, { model: { name: 'bike' } })), null, 'fiets');
  assert.deepEqual(B.coopRegelVoor({ model: { name: 'bus' } }), { stoelen: 2, passagiers: 6, bestuur: 'gast', model: 'bus' });
  assert.deepEqual(B.coopRegelVoor({}), B.COOP_STANDAARD_VOERTUIG, 'onbekend model: veilige standaard');
  assert.equal(N.figuurPlekken({ model: { name: 'bus' } }), 6, 'de bus heeft zes plekken');
  assert.equal(N.figuurPlekken({ model: { name: 'hatch' } }), 3, 'een auto drie');
  assert.equal(N.figuurPlekken({ model: { name: 'bike' } }), 0, 'een fiets geen');
});

t('gast (plek 1) stapt in als bestuurder, de host ziet hem, en het voertuig krijgt zijn invoer', () => {
  B.zetBestuurHaken(haken()); ingevoerd = []; bestuurd = [];
  const w = mkWorld(); const v = auto(5, 2, 1); w.vehicles = [v, auto(6, 50, 50)];
  const r = B.bestuurGebruik(w, 1);
  assert.equal(r.gedaan, true); assert.equal(v.driver, 'player'); assert.equal(v.coopBestuurder, 1);
  assert.equal(w.coopFigures[1].inVeh, v); assert.equal(w.coopFigures[1].coopBestuurt, true); assert.equal(v.passenger, undefined, 'geen bijrijder: de bestuurder');
  assert.deepEqual(B.bestuurdersLijst(w).map((z) => [z.slot, z.stoel, z.voertuig.id]), [[1, 0, 5]], 'de host tekent hem op stoel 0');
  const rec = N.spelerRecord(w, w.coopFigures[1], 1);
  assert.equal(rec.driver, true); assert.equal(rec.seat, 0); assert.equal(rec.inVeh, true);
  w.coopFigures[1].input = { mx: 0.3, my: -1, buttons: 0, yaw: 0 }; // (#516) de invoer van de gast staat op zijn eigen figuur
  B.bestuurTick(w, 0.1);
  assert.deepEqual(bestuurd[0], [0.3, -1, false], 'stick van de gast');
  assert.ok(v.x > 2, 'het voertuig reed'); assert.equal(w.coopFigures[1].x, v.x, 'zijn lichaam volgt het voertuig');
  w.coopFigures[1].input = { mx: 0, my: 0, buttons: 2, yaw: 0 }; const x0 = v.x;
  B.bestuurTick(w, 0.1);
  assert.equal(v.handbrake, true); assert.equal(v.x, x0, 'handrem: bit 1 van de knoppen');
});

t('#555: host of solo leest de eigen invoer; de figurenlijst is een object per plek', () => {
  // world.coopFigures is een object ({ slot: figuur }), geen array. De oude figs.slice(1) gooide
  // hier een TypeError: elke frame dat de host zelf een heli of vliegtuig bestuurde.
  const eigen = { isDown: (k) => k === 'w', axis: () => [0, -1], wasPressed: () => false };
  const leeg = { coopFigures: {}, input: eigen };
  assert.equal(bestuurInvoer(leeg), eigen, 'zonder gasten: de invoer van de gastheer');
  assert.equal(bestuurInvoer(leeg).isDown('w'), true, 'de heli en het vliegtuig lezen de toetsen van de speler');
  const solo = mkWorld({ input: eigen }); solo.coopFigures = {}; // de host zonder gasten (Alleen spelen sinds #554)
  assert.equal(bestuurInvoer(solo), eigen, 'solo: ook de eigen invoer');
  assert.equal(bestuurInvoer(solo, auto(5, 2, 1)), eigen, 'zonder besturende gast: de eigen invoer');
  // een gast achter het stuur levert zijn eigen invoer, ook als figuur 1 niet de eerste sleutel is
  const v = auto(5, 2, 1); const w = mkWorld({ input: { axis: () => [0, 0], isDown: () => false, wasPressed: () => false } }); w.vehicles = [v];
  w.coopFigures[1].inVeh = v; w.coopFigures[1].input = { mx: 0.5, my: -1, buttons: 0, yaw: 0 };
  assert.deepEqual(bestuurInvoer(w, v).axis(), [0.5, -1], 'de gast die het toestel bestuurt, stuurt het');
  w.coopFigures = { 2: { slot: 2, inVeh: v, input: { mx: -0.5, my: 0, buttons: 0, yaw: 0 } } };
  assert.deepEqual(bestuurInvoer(w, v).axis(), [-0.5, 0], 'ook een gast op een latere plek');
  w.coopFigures = { 1: { slot: 1, inVeh: auto(6, 9, 9), input: { mx: 1, my: 0, buttons: 0, yaw: 0 } } };
  assert.equal(bestuurInvoer(w, v).axis()[0], 0, 'een gast in een ander voertuig stuurt dit toestel niet');
});

t('een gast stapt in bij een geparkeerde auto aan de stoep; de gastheer ziet dat hij meegaat (#434)', () => {
  B.zetBestuurHaken(haken()); meldingen.length = 0;
  const w = mkWorld(); w.coopRoster = [{ slot: 1, naam: 'Nikky', char: 'anita' }];
  const v = auto(11, 40, 40, { parked: true, parkSlot: { x: 40, y: 40 } }); w.vehicles = [v]; // ver van de gastheer: hij heeft er zelf niets aan
  w.coopFigures[1].x = 40.6; w.coopFigures[1].y = 42;
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true);
  assert.ok(!v.driver && v.parked, 'golf4-g1 (B9): een geparkeerde auto zit op slot, de eerste E morrelt alleen');
  w.time = (w.time || 0) + 1.3; // 1,2 s morrelen, dan een tweede E
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true);
  assert.equal(v.driver, 'player'); assert.equal(v.coopBestuurder, 1); assert.equal(v.parked, false, 'de auto is van de stoep gehaald');
  assert.ok(w.messages.some((m) => /Nikky stapt in een geparkeerde auto/.test(m)), 'de gastheer wordt niet verrast: ' + w.messages.join(' | '));
  assert.ok(meldingen.some(([s, m]) => s === 1 && /Je rijdt/.test(m)), 'de gast hoort dat hij rijdt');
  const w2 = mkWorld(); w2.vehicles = [auto(12, 40, 40)]; w2.coopFigures[1].x = 40.6; w2.coopFigures[1].y = 42;
  B.bestuurGebruik(w2, 1);
  assert.equal(w2.messages.length, 0, 'een gewone auto: geen melding aan de gastheer');
});

t('geen dubbele bestuurders: een tweede gast en dezelfde gast nog eens', () => {
  B.zetBestuurHaken(haken()); ingevoerd = [];
  const w = mkWorld(); const v = auto(5, 2, 1); w.vehicles = [v];
  w.coopFigures[2] = { slot: 2, x: 2.5, y: 1, vx: 0, vy: 0, char: 'bram', input: { mx: 0, my: 0, buttons: 0, yaw: 0 } };
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true);
  assert.equal(B.bestuurGebruik(w, 2).gedaan, false, 'de enige auto is bezet: geen bestuurder, de aanroeper probeert meerijden');
  assert.deepEqual(ingevoerd, [5]); assert.equal(v.coopBestuurder, 1);
  const w2 = mkWorld(); const a = auto(7, 2, 1); w2.vehicles = [a]; w2.coopFigures[2] = { slot: 2, x: 2.2, y: 1, vx: 0, vy: 0, char: 'bram' };
  assert.equal(B.bestuurGebruik(w2, 2).gedaan, true);
  assert.equal(w2.coopFigures[2].inVeh, a); assert.equal(w2.coopFigures[2].stoel, 0); assert.equal(w2.coopFigures[2].coopBestuurt, true);
  assert.equal(B.bestuurGebruik(w2, 1).gedaan, false, 'plek 1 ziet geen vrij voertuig meer');
  const r2 = N.spelerRecord(w2, w2.coopFigures[2], 2); assert.deepEqual([r2.driver, r2.seat], [true, 0]);
});

t('uitstappen met E alleen bij bijna stilstand; daarna is de stoel vrij', () => {
  B.zetBestuurHaken(haken()); meldingen.length = 0;
  const w = mkWorld(); const v = auto(5, 2, 1); w.vehicles = [v];
  B.bestuurGebruik(w, 1);
  // een tweede E vlak na het instappen (dubbeltik, vertraging) zet hem er niet weer uit (F3b, rijden7)
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true); assert.equal(v.driver, 'player', 'net ingestapt: blijft zitten'); assert.equal(v.coopBestuurder, 1);
  w.time = (w.time || 0) + B.INSTAP_DEMPING_S + 0.1; v.speed = 8;
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true); assert.equal(v.driver, 'player', 'te snel: blijft zitten');
  assert.ok(meldingen.some(([s, m]) => s === 1 && /bijna stilstaat/.test(m)));
  v.speed = 0.5; B.bestuurGebruik(w, 1);
  assert.equal(v.driver, null); assert.equal(v.coopBestuurder, null); assert.equal(w.coopFigures[1].inVeh, null); assert.equal(w.coopFigures[1].coopBestuurt, false);
  assert.equal(w.coopFigures[1].coopUit, undefined, 'een figuur kent de oude coopUit-vlag niet meer'); assert.equal(w.coopFigures[1].inVeh, null, 'hij staat weer buiten'); assert.equal(w.coopFigures[1].coopVoertuig, false); assert.deepEqual(w.coopRijders, {});
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true, 'een tweede E vlak na het uitstappen (vertraging)'); assert.equal(v.coopBestuurder, null, 'zet hem er niet meteen weer in (F3w)');
  w.time += B.INSTAP_DEMPING_S + 0.1;
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true, 'en daarna kan hij weer instappen'); assert.equal(v.coopBestuurder, 1);
});

t('de gast valt weg: het voertuig staat stil en de stoel is vrij', () => {
  B.zetBestuurHaken(haken());
  const w = mkWorld(); const v = auto(5, 2, 1); w.vehicles = [v];
  B.bestuurGebruik(w, 1); v.speed = 12; v.driftX = 2;
  assert.equal(B.bestuurLos(w, 1), true);
  assert.equal(v.speed, 0); assert.equal(v.driver, null); assert.equal(w.coopFigures[1].inVeh, null);
  assert.equal(B.bestuurLos(w, 1), false, 'niets meer te doen');
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true, 'iemand anders (of hij zelf) kan weer instappen');
  v.wrecked = true; B.bestuurTick(w, 0.05); assert.equal(w.coopFigures[1].inVeh, null, 'kapot: de gast staat buiten');
  assert.equal(v.wreckedByGast, 1, 'het wrak is van de gast: geen getuige voor de host');
  const z = auto(8, 2, 1); const w2 = mkWorld(); w2.vehicles = [z]; B.bestuurGebruik(w2, 1); meldingen.length = 0;
  z.sinking = { phase: 'fall' }; B.bestuurTick(w2, 0.05);
  assert.equal(z.driver, null); assert.equal(z.wreckedByGast, 1, 'ook een zinkend voertuig: het wrak komt later'); assert.ok(meldingen.some(([, m]) => /zinkt/.test(m)));
  const w3 = mkWorld(); const b = auto(9, 2, 1); w3.vehicles = [b]; w3.coopWanted = {}; b.disabled = false; b.wrecked = true; b.wreckedByGast = 1;
  reportCrime(w3, 'pedKill', { vehicle: b }); assert.equal(w3.wanted, 0, 'een ontploffing van het wrak van de gast telt bij de gast');
});

t('een helikopter of vliegtuig mag de gast besturen (#525)', () => {
  assert.equal(B.weigerReden({ isHeli: true }, 1), null);
  assert.equal(B.weigerReden({ isPlane: true }, 1), null);
  assert.equal(B.magBesturen({ isHeli: true }, 1), true);
});

t('#1474: een gast die een vrije heli of vliegtuig instapt, blijft erin (de oude regel zette hem het volgende beeld buiten als "kapot")', () => {
  for (const soort of ['isHeli', 'isPlane']) {
    B.zetBestuurHaken(haken()); meldingen.length = 0;
    const w = mkWorld(); const v = auto(11, 2, 1, { [soort]: true }); w.vehicles = [v];
    assert.equal(B.bestuurGebruik(w, 1).gedaan, true, soort);
    for (let k = 0; k < 5; k++) B.bestuurTick(w, 0.1);
    assert.equal(w.coopFigures[1].inVeh, v, soort + ': de gast vliegt nog');
    assert.ok(!meldingen.some(([, m]) => /kapot/.test(m)), soort + ': geen melding "kapot"');
    v.wrecked = true; B.bestuurTick(w, 0.05);
    assert.equal(w.coopFigures[1].inVeh, null, soort + ': een neergestort toestel zet hem wel buiten');
  }
});

t('een gast rijdt overal, 300 m of 30 km van de anderen: het voertuig staat nooit stil om de afstand en hij wordt niet teruggezet', () => {
  for (const afstand of [300, 30000]) {
    const h = haken(); h.los = () => ({ ok: true, wacht: false }); B.zetBestuurHaken(h); meldingen.length = 0;
    const w = mkWorld(); const v = auto(5, afstand, 0); w.vehicles = [v]; w.coopFigures[1].x = afstand; w.coopFigures[1].y = 1;
    B.bestuurGebruik(w, 1);
    w.coopFigures[1].input = { mx: 0, my: -1, buttons: 0, yaw: 0 };
    for (let k = 0; k < 50; k++) B.bestuurTick(w, 0.1);
    assert.ok(w.coopFigures[1].inVeh, `${afstand} m: hij zit nog in zijn voertuig`);
    assert.equal(v.driver, 'player');
    assert.ok(!meldingen.some(([, m]) => /Te ver|bij de groep/.test(m)), 'geen melding over afstand');
  }
});

t('de wereld rond het voertuig is nog niet geladen: het voertuig staat stil zolang dat duurt en de gast wordt nooit teruggezet', () => {
  const h = haken(); h.los = () => ({ ok: true, wacht: true }); B.zetBestuurHaken(h); meldingen.length = 0;
  const w = mkWorld(); const v = auto(5, 300, 0); w.vehicles = [v]; w.coopFigures[1].x = 300; w.coopFigures[1].y = 1;
  B.bestuurGebruik(w, 1);
  w.coopFigures[1].input = { mx: 0, my: -1, buttons: 0, yaw: 0 };
  for (let k = 0; k < 200; k++) B.bestuurTick(w, 0.1);
  assert.equal(v.x, 300, 'het voertuig stond stil');
  assert.ok(w.coopFigures[1].inVeh, 'ook na 20 s zit hij er nog in'); assert.equal(v.driver, 'player');
  assert.ok(!meldingen.some(([, m]) => /Te ver|bij de groep/.test(m)));
});

t('pauze van iedereen: het voertuig rijdt niet', () => {
  B.zetBestuurHaken(haken()); bestuurd = [];
  const w = mkWorld(); w.vehicles = [auto(5, 2, 1)]; B.bestuurGebruik(w, 1);
  w.coopHold = true; assert.equal(B.bestuurTick(w, 0.1), 0); w.coopHold = false;
  w.paused = true; assert.equal(B.bestuurTick(w, 0.1), 0); w.coopDoorloopNu = true; assert.equal(B.bestuurTick(w, 0.1), 1, 'de wereld loopt door achter het menu van de host');
});

t('wielInvoer is dezelfde invoer als bij het stuur van de bijrijder', () => {
  const i = wielInvoer({ mx: 0.5, my: -1, buttons: 3 });
  assert.deepEqual(i.axis(), [0.5, -1]); assert.equal(i.isDown(' '), true); assert.equal(i.isDown('shift'), true);
});

// ---- gezocht-niveau per speler
t('misdaad van een gast telt bij zijn eigen niveau, niet bij dat van de host', () => {
  B.zetBestuurHaken(haken());
  const w = mkWorld(); const v = auto(5, 2, 1, { coopBestuurder: 1, driver: 'player' }); w.vehicles = [v]; w.coopFigures[1].inVeh = v; w.coopFigures[1].coopBestuurt = true;
  w.coopWanted = {};
  assert.equal(reportCrime(w, 'pedKill', { vehicle: v }), true, 'een dode voetganger is ernstig');
  assert.equal(w.wanted, 0, 'de host blijft schoon'); assert.equal(G.wantedVan(w, 1), 0, 'niemand zag het');
  w.pedestrians = [{ x: 10, y: 1, state: 'wander' }];
  reportCrime(w, 'pedKill', { vehicle: v });
  assert.equal(G.wantedVan(w, 1), 1, 'een voetganger dichtbij is getuige'); assert.equal(w.wanted, 0);
  w.pedestrians = []; w.vehicles.push({ isPolice: true, x: 20, y: 0, _sees: true, driver: null }); w.time += 5;
  reportCrime(w, 'pedKill', { vehicle: v });
  assert.equal(G.wantedVan(w, 1), 2, 'een agent die het ziet'); assert.equal(w.wanted, 0);
  reportCrime(w, 'pedKill'); assert.equal(w.wanted >= 0, true);
});

t('autodiefstal door een gast: alleen een auto, en alleen als iemand het ziet', () => {
  B.zetBestuurHaken(haken());
  const w = mkWorld(); const v = auto(5, 2, 1); w.vehicles = [v]; w.coopWanted = {};
  B.bestuurGebruik(w, 1); assert.equal(G.wantedVan(w, 1), 0, 'niemand zag het');
  const w2 = mkWorld(); w2.vehicles = [auto(5, 2, 1)]; w2.coopWanted = {}; w2.pedestrians = [{ x: 8, y: 1, state: 'wander' }];
  B.bestuurGebruik(w2, 1); assert.equal(G.wantedVan(w2, 1), 1, 'een voetganger zag het'); assert.equal(w2.wanted, 0);
  const w3 = mkWorld(); w3.vehicles = [auto(5, 2, 1, { isBike: true })]; w3.coopWanted = {}; w3.pedestrians = [{ x: 8, y: 1, state: 'wander' }];
  B.bestuurGebruik(w3, 1); assert.equal(G.wantedVan(w3, 1), 0, 'een fiets is geen misdaad');
});

t('doelwit van de politie: hoogste niveau, gelijk is wie al gejaagd werd, anders de host', () => {
  const w = mkWorld(); w.coopWanted = { 1: 0, 2: 0 }; w.coopFigures[2] = { slot: 2, x: 5, y: 5 };
  assert.equal(G.kiesDoelwit(w), null);
  w.coopWanted[1] = 2; assert.deepEqual(G.kiesDoelwit(w), { slot: 1, level: 2 });
  w.wanted = 3; assert.equal(G.kiesDoelwit(w).slot, 0, 'de host heeft meer');
  w.wanted = 2; assert.equal(G.kiesDoelwit(w).slot, 0, 'gelijk: de host');
  w.coopDoelwit = 1; assert.equal(G.kiesDoelwit(w).slot, 1, 'gelijk: wie al gejaagd werd');
  w.coopWanted[2] = 5; w.wanted = 0; assert.equal(G.kiesDoelwit(w).slot, 2);
  assert.equal(G.zichtbaarWanted(w), 5, 'iedereen ziet de sterren van het doelwit');
  const z = mkWorld(); assert.equal(G.zichtbaarWanted(z), 0); z.wanted = 3; assert.equal(G.zichtbaarWanted(z), 3, 'zonder gasten verandert er niets');
});

t('een solo-sessie leest de gast-lijst nooit, ook al staat coopWanted op een leeg object (#561)', () => {
  const w = mkWorld(); w.coopSolo = true;
  Object.defineProperty(w, 'coopWanted', { get() { throw new Error('solo las de gast-lijst'); } });
  assert.deepEqual(G.kiesDoelwit(w), null, 'niemand gezocht: meteen terug');
  w.wanted = 2;
  assert.deepEqual(G.kiesDoelwit(w), { slot: 0, level: 2 }, 'de host is het enige doelwit');
});

t('de politie ziet de gast als speler: world.player en world.wanted wisselen tijdelijk, daarna staat alles terug', () => {
  B.zetBestuurHaken(haken());
  const w = mkWorld(); const v = auto(5, 2, 1); w.vehicles = [v]; w.coopWanted = { 1: 3 };
  B.bestuurGebruik(w, 1); w.coopWanted[1] = 3; v.x = 40; v.y = 30; v.speed = 20; // de diefstal telt niet mee
  const host = w.player; let gezien = null;
  const slot = G.politieMetDoelwit(1 / 60, w, (dt, wr) => { gezien = { p: wr.player, wanted: wr.wanted }; wr.wanted = 2; });
  assert.equal(slot, 1); assert.equal(gezien.p.coopSlot, 1); assert.equal(gezien.p.inVehicle, v); assert.equal(gezien.p.x, 40); assert.equal(gezien.wanted, 3);
  assert.equal(w.player, host, 'de host is terug'); assert.equal(w.wanted, 0, 'het niveau van de host is niet aangeraakt'); assert.equal(G.wantedVan(w, 1), 2, 'het niveau van de gast is bijgewerkt (de politie verloor hem een ster)');
  w.coopWanted = {}; w.wanted = 1; let eigen = null;
  assert.equal(G.politieMetDoelwit(1 / 60, w, (dt, wr) => { eigen = wr.player; }), 0); assert.equal(eigen, host, 'host als doelwit: ongewijzigd');
});

t('#1296: jaagt de politie op een gast, dan koelt het eigen niveau van de host af als er geen politie bij hem is, met een eigen klok', () => {
  B.zetBestuurHaken(haken());
  const w = mkWorld(); const v = auto(5, 2, 1); w.vehicles = [v];
  B.bestuurGebruik(w, 1); v.x = 40; v.y = 30; v.speed = 0;
  w.coopWanted = { 1: 3 }; w.wanted = 1; w.wantedDecayTimer = 0;
  // de zoektocht naar de gast laat zijn eigen afkoelklok lopen (police.js stepUnseen); die mag niet bij de host terechtkomen
  const jacht = (dt, wr) => { wr.wantedDecayTimer += dt; };
  // eerst met een agent naast de host: zijn ster blijft en zijn klok staat stil
  w.pedestrians = [{ isCop: true, state: 'ok', x: w.player.x + 5, y: w.player.y }];
  for (let i = 0; i < 60 * 30; i++) G.politieMetDoelwit(1 / 60, w, jacht);
  assert.equal(G.wantedVan(w, 1), 3, 'de gast blijft het doelwit');
  assert.equal(w.wanted, 1, 'met politie vlakbij blijft de ster van de host staan');
  assert.ok(w.wantedDecayTimer < 0.5, `de klok van de gast loopt niet in die van de host (${w.wantedDecayTimer.toFixed(2)})`);
  // geen politie bij de host: na de afkoeltijd van één ster is die weg
  w.pedestrians = [];
  for (let i = 0; i < 60 * 30; i++) G.politieMetDoelwit(1 / 60, w, jacht);
  assert.equal(w.wanted, 0, 'na de afkoeltijd van één ster, zonder politie bij de host: de ster is weg');
});

t('de politie haalt een gast in: gepakt bij de gast, niet bij de host, zijn voertuig staat stil achter', () => {
  B.zetBestuurHaken(haken());
  const w = mkWorld({ pendingRespawn: null });
  const v = auto(5, 2, 1); w.vehicles = [v]; B.bestuurGebruik(w, 1); v.x = 40; v.y = 30;
  const gepakt = []; w.coopGepakt = (slot, level) => { gepakt.push([slot, level]); B.bestuurLos(w, slot); };
  w.coopWanted = { 1: 4 }; v.speed = 0;
  G.politieMetDoelwit(1 / 60, w, (dt, wr) => { wr.coopGepakt(wr.player.coopSlot, wr.wanted); wr.wanted = 0; });
  assert.deepEqual(gepakt, [[1, 4]]); assert.equal(G.wantedVan(w, 1), 0); assert.equal(w.pendingRespawn, null, 'de host is niet gepakt'); assert.equal(v.driver, null);
});

// ---- over het net: het bericht E van de gast, het snapshot en gepakt
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
function sessie(hostExtra = {}) {
  const hw = mkWorld(hostExtra); hw.coop = { local: true }; hw.input = { axis: () => [0, 0], isDown: () => false };
  N.startHost(hw, INFO, { seed: 5 });
  const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 });
  N.addGuest(hw, link.a);
  const gw = mkWorld(); gw.coop = { local: true }; gw.money = 1000; gw.input = { axis: () => [0, 0], isDown: () => false, wasPressed: () => false };
  N.startClient(gw, link.b, INFO, {});
  const step = (secs, f) => { for (let k = 0; k < 60 * secs; k++) { if (f) f(k); N.tickCoopNet(hw, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); hw.time += 1 / 60; gw.time += 1 / 60; } };
  return { hw, gw, step };
}

t('over het net: E bij een vrij voertuig zet de gast als bestuurder; de gast ziet dat hij stuurt; E bij stilstand zet hem eruit', () => {
  B.zetBestuurHaken(haken());
  const s = sessie({ vehicles: [auto(5, 2, 1)] });
  s.step(2);
  assert.ok(s.hw.coopFigures[1].input, 'de gast stuurt zijn invoer naar zijn eigen figuur'); // (#516)
  assert.equal(N.gastGebruik(s.gw), true); s.step(1);
  const v = s.hw.vehicles[0];
  assert.equal(v.coopBestuurder, 1); assert.equal(s.hw.coopFigures[1].coopBestuurt, true);
  assert.equal(s.gw.coopInVoertuig, true); assert.equal(s.gw.coopBestuurder, true, 'de gast weet dat hij bestuurder is (Spatie is de handrem)');
  assert.ok(s.gw.messages.some((m) => /Je rijdt/.test(m)), 'melding bij de gast');
  s.hw.time = (s.hw.time || 0) + B.INSTAP_DEMPING_S + 0.1; // na de instapdemping (F3b, F3w)
  N.gastGebruik(s.gw); s.step(1);
  assert.equal(v.coopBestuurder, null); assert.equal(s.gw.coopBestuurder, false);
});

t('over het net: gast weg of host stopt: het voertuig staat stil en is vrij', () => {
  B.zetBestuurHaken(haken());
  const s = sessie({ vehicles: [auto(5, 2, 1)] }); s.step(2);
  N.gastGebruik(s.gw); s.step(1);
  const v = s.hw.vehicles[0]; v.speed = 9; assert.equal(v.coopBestuurder, 1);
  assert.equal(N.removeGuest(s.hw, 1), true); s.step(2);
  assert.equal(v.speed, 0); assert.equal(v.driver, null); assert.equal(v.coopBestuurder, null);
});

t('over het net: iedereen ziet de sterren van het doelwit; de gast die gepakt wordt betaalt een boete in zijn eigen spel', () => {
  B.zetBestuurHaken(haken());
  const s = sessie({ vehicles: [auto(5, 2, 1)] }); s.step(2);
  N.gastGebruik(s.gw); s.step(1);
  s.hw.coopWanted[1] = 3; s.step(1);
  assert.equal(s.gw.wanted, 3, 'de gast ziet zijn drie sterren in zijn snapshot'); assert.equal(s.hw.wanted, 0);
  s.step(6);
  const geld = s.gw.money;
  G.politieMetDoelwit(1 / 60, s.hw, (dt, wr) => { wr.coopGepakt(wr.player.coopSlot, wr.wanted); });
  s.step(1);
  assert.ok(s.gw.money < geld && s.gw.money >= 0, 'boete: ' + s.gw.money); assert.ok(s.gw.messages.some((m) => /Gepakt/.test(m)));
  assert.equal(G.wantedVan(s.hw, 1), 0); assert.equal(s.hw.coopFigures[1].coopBestuurt, false, 'uit het voertuig');
  s.step(1); assert.equal(s.gw.wanted, 0);
});

// ---- iemand uit een voertuig trekken (#459): de gast vraagt, de host controleert en doet het
const sedan = (id, extra = {}) => auto(id, 0, 0, { x: 0, y: 0, angle: 0, model: { name: 'sedan', len: 4.3, wid: 1.8 }, ...extra });
const bijrijdersdeur = [0.645, 1.32], achterdeur = [-0.602, 1.32]; // de instappunten naast de deuren

t('een gast opent de bijrijdersdeur met E en trekt de AI-passagier er met de tweede E uit (#459)', () => {
  let geplukt = null;
  const h = haken();
  h.trekUit = (w, v, rol) => { geplukt = [v.id, rol]; seatedOf(v).passengers = []; return { ped: {} }; };
  B.zetBestuurHaken(h); meldingen.length = 0;
  const w = mkWorld();
  const v = sedan(71, { driver: 'ai', road: {} }); w.vehicles = [v];
  seatedOf(v).passengers = [{ slot: 'front', seed: 3 }];
  w.coopFigures[1].x = bijrijdersdeur[0]; w.coopFigures[1].y = bijrijdersdeur[1];
  assert.equal(B.trekGast(w, 1), true);
  assert.equal(v.doors.want.vr, 1, 'de deur gaat open');
  assert.match(meldingen.pop()[1], /opent de bijrijdersdeur/, 'de gast hoort welke deur opengaat');
  assert.equal(geplukt, null, 'nog niemand eruit: eerst de deur');
  for (let i = 0; i < 30; i++) D.stepDoors(v.doors, 1 / 60);
  meldingen.length = 0;
  assert.equal(B.trekGast(w, 1), true);
  assert.deepEqual(geplukt, [71, 'bijrijder'], 'de bestaande trek-actie (ejectPassenger)');
  assert.match(meldingen.pop()[1], /trekt de passagier/);
  B.zetBestuurHaken({ trekUit: null });
});

t('trekken kan alleen bij een bezette passagiersdeur van een stilstaand voertuig binnen bereik (#459)', () => {
  B.zetBestuurHaken({ ...haken(), trekUit: () => ({ ped: {} }) }); meldingen.length = 0;
  const w = mkWorld();
  const leeg = sedan(72, { driver: 'ai', road: {} }); // niemand op de bijrijdersstoel
  seatedOf(leeg).passengers = [];
  w.vehicles = [leeg]; w.coopFigures[1].x = bijrijdersdeur[0]; w.coopFigures[1].y = bijrijdersdeur[1];
  assert.equal(B.trekGast(w, 1), false, 'een lege stoel: het gewone gebruik gaat door');
  const ver = sedan(73, { x: 40, y: 40, driver: 'ai', road: {} }); seatedOf(ver).passengers = [{ slot: 'front' }];
  w.vehicles = [ver];
  assert.equal(B.trekGast(w, 1), false, 'te ver van de deur');
  const rijdend = sedan(74, { x: 0, y: 0, speed: 4, driver: 'ai', road: {} }); seatedOf(rijdend).passengers = [{ slot: 'front' }];
  w.vehicles = [rijdend]; w.coopFigures[1].x = bijrijdersdeur[0]; w.coopFigures[1].y = bijrijdersdeur[1];
  assert.equal(B.trekGast(w, 1), false, 'een rijdend voertuig geeft niemand vrij');
  const bestuurder = sedan(75, { driver: 'ai', road: {} }); bestuurder.doors = D.makeDoorState(); bestuurder.doors.open.vl = 1;
  w.vehicles = [bestuurder]; w.coopFigures[1].x = 0.645; w.coopFigures[1].y = -1.32;
  assert.equal(B.trekGast(w, 1), false, 'de bestuurdersdeur is geen passagiersdeur');
  assert.equal(B.trekGast(w, 0), false, 'de gastheer zelf gebruikt zijn eigen E');
  B.zetBestuurHaken({ trekUit: null });
});

t('een gast trekt een medespeler van de achterbank, maar niet op passief (#447)', () => {
  B.zetBestuurHaken(haken()); meldingen.length = 0;
  const w = mkWorld();
  const v = sedan(76, { driver: 'player' }); w.vehicles = [v];
  v.doors = D.makeDoorState(); v.doors.open.ar = 1; // de achterdeur staat al open
  w.coopFigures[2] = { slot: 2, x: 0, y: 0, inVeh: v, stoel: 2 };
  w.coopFigures[3] = { slot: 3, x: achterdeur[0], y: achterdeur[1], gz: 0, radius: 0.4 };
  w.coopPvp = { actief: {} }; // iedereen passief (de standaard)
  assert.equal(B.trekGast(w, 3), true);
  assert.equal(w.coopFigures[2].inVeh, v, 'passief: hij blijft zitten');
  assert.match(meldingen.pop()[1], /passief/);
  w.coopPvp = { actief: { 2: true, 3: true } }; meldingen.length = 0;
  assert.equal(B.trekGast(w, 3), true);
  const f = w.coopFigures[2];
  assert.equal(f.inVeh, null); assert.equal(f.stoel, undefined); assert.equal(f.coopVoertuig, false);
  assert.ok(Math.hypot(f.x - achterdeur[0], f.y - achterdeur[1]) < 0.01, 'hij staat naast de open deur');
  assert.ok(meldingen.some(([s, t]) => s === 2 && /uit het voertuig getrokken/.test(t)), 'de medespeler hoort het zelf');
});

t('over het net: E van de gast bij een passagiersdeur komt als begrensd trekbericht bij de host (#459)', () => {
  let geplukt = null;
  B.zetBestuurHaken({ ...haken(), trekUit: (w, v, rol) => { geplukt = [v.id, rol]; seatedOf(v).passengers = []; return { ped: {} }; } });
  const s = sessie({ vehicles: [sedan(91, { driver: 'ai', road: {} })] });
  s.step(2);
  const v = s.hw.vehicles[0];
  seatedOf(v).passengers = [{ slot: 'front', seed: 3 }];
  s.hw.player.x = 8; s.hw.player.y = 8; // de gastheer staat naast de auto
  s.hw.coopFigures[1].x = bijrijdersdeur[0]; s.hw.coopFigures[1].y = bijrijdersdeur[1];
  const verzonden = [], send = s.gw.coopNet.session.sendEvent.bind(s.gw.coopNet.session);
  s.gw.coopNet.session.sendEvent = (b) => { verzonden.push(b); return send(b); };
  assert.equal(N.gastGebruik(s.gw), true);
  s.gw.coopNet.session.sendEvent = send;
  assert.deepEqual(verzonden, [{ k: 'trek' }], 'een gewoon bericht zonder gegevens van de gast');
  s.step(0.1);
  assert.equal(v.doors.want.vr, 1, 'de eerste E opent de bijrijdersdeur');
  assert.ok(s.gw.messages.some((m) => /opent de bijrijdersdeur/.test(m)), 'de gast hoort welke deur opengaat');
  for (let i = 0; i < 30; i++) D.stepDoors(v.doors, 1 / 60);
  s.hw.time += 1; // hetzelfde bericht meteen nog eens is begrensd (coopnet.js TREK_WACHT_S)
  N.gastGebruik(s.gw); s.step(0.1);
  assert.deepEqual(geplukt, [91, 'bijrijder'], 'de tweede E trekt de passagier eruit');
  B.zetBestuurHaken({ trekUit: null });
});

t('een gast pakt een rekfiets: de haak krijgt zijn plek voor de buurfiets, en een fiets die vast staat geeft een melding (#1018)', () => {
  meldingen.length = 0; ingevoerd = [];
  const prop = { kind: 'bike', x: 40, y: 40, locked: false };
  let kreeg = null;
  const fiets = auto(21, 40, 40, { isBike: true });
  B.zetBestuurHaken({ ...haken(), vindProp: () => ({ prop, dist: 0.8 }), rijProp: (w, p, x, y) => { kreeg = [p, x, y]; return fiets; } });
  const w = mkWorld(); w.coopFigures[1].x = 40.5; w.coopFigures[1].y = 40.5;
  B.bestuurGebruik(w, 1);
  assert.deepEqual(kreeg, [prop, 40.5, 40.5], 'rijProp krijgt de plek van de gast (rideFirstFree zoekt daar de buurfiets)');
  assert.deepEqual(ingevoerd, [21], 'de gast zit op de fiets');
  meldingen.length = 0;
  B.zetBestuurHaken({ ...haken(), vindProp: () => ({ prop, dist: 0.8 }), rijProp: () => null });
  const w2 = mkWorld(); w2.coopFigures[1].x = 40.5; w2.coopFigures[1].y = 40.5;
  assert.equal(B.bestuurGebruik(w2, 1).gedaan, true);
  assert.ok(meldingen.some(([s, m]) => s === 1 && /staat vast/.test(m)), 'de gast hoort waarom er niets gebeurt: ' + JSON.stringify(meldingen));
});

t('golf11 (besluit 14): LT + Y van een gast wisselt hem naar zijn eigen andere voertuig; een ander voertuig of een bezet voertuig niet', () => {
  B.zetBestuurHaken(haken()); ingevoerd = []; meldingen.length = 0;
  const w = mkWorld(); const a = auto(5, 2, 1, { coopBezit: { slot: 1, id: 'a', recht: 'ik' } });
  const b = auto(6, 10, 1, { coopBezit: { slot: 1, id: 'b', recht: 'ik' } });
  const vreemd = auto(7, 4, 1, { coopBezit: { slot: 2, id: 'c', recht: 'ik' } }), hostAuto = auto(8, 5, 1, { playerOwned: true });
  w.vehicles = [a, b, vreemd, hostAuto];
  assert.equal(B.bestuurWissel(w, 1).gedaan, false, 'te voet: niets te wisselen');
  B.bestuurGebruik(w, 1); assert.equal(w.coopFigures[1].inVeh, a, 'hij zit in zijn eerste auto');
  const r = B.bestuurWissel(w, 1);
  assert.equal(r.gedaan, true); assert.equal(r.voertuig, b, 'zijn andere auto, niet die van een medespeler of de host');
  assert.equal(a.driver, null); assert.equal(a.coopBestuurder, null); assert.equal(b.coopBestuurder, 1); assert.equal(w.coopFigures[1].inVeh, b);
  assert.equal(B.bestuurWissel(w, 1).voertuig, a, 'nog een keer: terug naar de eerste');
  assert.equal(B.bestuurWissel(w, 1).voertuig, b);
  w.vehicles = [b, vreemd, hostAuto]; meldingen.length = 0; // geen ander eigen voertuig: de melding, hij blijft zitten
  assert.equal(B.bestuurWissel(w, 1).gedaan, true);
  assert.equal(w.coopFigures[1].inVeh, b); assert.ok(meldingen.some(([s, m]) => s === 1 && /Geen ander voertuig/.test(m)), JSON.stringify(meldingen));
  w.vehicles = [a, b]; b.speed = 9; // rijdend: uitstappen kan niet, dus ook niet wisselen
  B.bestuurWissel(w, 1); assert.equal(w.coopFigures[1].inVeh, b);
});

t('formaat: PROTO en CODEC_VERSION zijn niet veranderd', () => {
  assert.equal(PROTO, 2); assert.equal(CODEC_VERSION, 2);
});

console.log(`coopbestuur_test: ${n} groepen ok`);


