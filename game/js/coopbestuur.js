import { hoofdspeler } from './players.js';
import { zetRoer } from './crewroles.js'; // het roer van het gezelschap (ADR 0069: een rol, geen hostrecht)
// Samen spelen (#434): een gast bestuurt zelf een voertuig. Het voertuig blijft in de simulatie van wie het spel opende (de host); de
// gast stuurt zijn invoer (stick, rennen, handrem: dezelfde bytes als bij het stuur van de bijrijder, coopgast.js wielInvoer) en de host
// laat het voertuig rijden alsof een speler erin zit (driver 'player', dus geen verkeersAI). Elke gast is sinds #502 een eigen
// figuur (plek 1 en hoger) en zit in `inVeh`; wie meerijdt of toekijkt ziet hem via coopzitten3d.js.
// Pure logica zonder three.js: de dingen van player.js en vehicle.js komen binnen als haken (zetBestuurHaken), zodat dit in Node te testen is.
// Schade, politie en diefstalgevolgen horen bij de gast: voertuig.coopBestuurder is zijn plek (coopgezocht.js).
import { figures } from './coopclient.js';
import { kanUitstappen, wielInvoer, recenteDruk, onthoudDruk, vergeetDruk } from './coopgast.js';
import { driveTaps } from './multiplayerdrivebuttons.js';
import { slotNodig, slotStap, rolAlarm, ALARM_TEKST } from './autoslot.js'; // golf4-g1 (B9): een geparkeerde auto zit voor een gast net zo op slot
import { seatedOf } from './occupants.js'; // wie er op de stoelen zit (AI-passagiers)
import { gastInstapWacht } from './instapketen.js'; // #1533: het voertuig wacht tot de instappende gast zit en de deur dicht is
import { isPassief } from './cooppvp.js'; // een medespeler eruit trekken kan alleen buiten de passieve stand (#447)
import { trekKandidaat, openDeurVoor, openDeurVoorRol, trekPunt, deurNaam } from './vehicledoors.js'; // deur, bereik en stilstand (#459)
import { volgendVoertuig, COMBO_TEKST, WISSEL_AFSTAND } from './padcombo.js'; // LT + Y van een gast (golf11)
import { coopVanModel } from './vehicleregister.js'; // de coöp-regel per voertuigmodel (#452, punt 14/23/24)
import { ballonGebruik, ballonLos } from './multiplayerballon.js'; // de ballonmanden staan in world.balloonCrafts, niet in world.vehicles (G19)
import { makeDive } from './dive.js'; // de rustwaarde van de duik, zoals de constructor van Player (#1578)
// De rechten op een eigen voertuig van een medespeler (#449) staan hier: coopbezit.js wijst naar dit bestand, niet
// andersom, zodat er geen importkring ontstaat.
export function magGebruiken(recht, slot, eigenaar) {
  if (slot === eigenaar) return true;
  return (recht || 'iedereen') !== 'ik';
}

export const BESTUUR_TEKST = {
  in: 'Je rijdt. Met {E} stap je uit als het voertuig bijna stilstaat.',
  uit: 'Stap uit als het voertuig bijna stilstaat.',
  slot: 'Dat slot zit dicht.',
  kraak: 'Je rammelt aan het slot. Blijf staan en druk over een tel nog eens op {E}.',
  vast: 'Deze fiets staat vast, probeer een andere.',
  vlieg: 'Dit toestel bestuur je niet: het hoort bij de politie, het verhaal of een rondvlucht.',
  ballon: 'In een ballon bedient de eerste in de mand de brander; de tweede zit mee.',
  gedeeld: 'Deze is van een ander en wordt niet gedeeld.',
  kapot: 'Je voertuig is kapot. Je staat weer buiten.',
  zinkt: 'Je voertuig zinkt. Je staat weer buiten.',
  wacht: 'De wereld hier wordt nog geladen. Even wachten.',
};
export const TREK_TEKST = {
  deur: (naam) => `Je opent de ${naam}. Nog een keer {E} om er iemand uit te trekken.`,
  uit: 'Je trekt de passagier uit het voertuig.',
  mede: 'Je trok een medespeler uit het voertuig.',
  passief: 'Een medespeler eruit trekken kan alleen als jullie allebei niet op passief staan.',
  weg: 'Je bent uit het voertuig getrokken.',
};

// De haken (main.js en coopnet.js zetten ze; tests zetten nepversies):
//  vind(x, y, voertuigen) -> voertuig of null (vehicle.js findEnterableVehicle); vindProp(x, y) -> { prop, dist } of null; rijProp(world, prop, x, y) -> voertuig (de buurfiets als prop niet te claimen is)
//  enter(lichaam, v, world) en exit(lichaam, map, world) (player.js enterVehicle en exitVehicle op het lichaam van de gast); drive(lichaam, dt, invoer, map, world)
//  stap(lichaam, v, map, uit) -> true als de gast naast de deur van zijn stoel staat (player.js stapNaastDeur)
//  deelt(v) -> mag een gast in dit eigen voertuig van wie het spel opende (#1565: het recht uit 'Delen', standaard wel)
//  misdaad(world, slot, soort) (crime.js reportCrime met de gast als dader)
//  los(world, slot, x, y) -> { ok, wacht } (coopnet.js losVoor); droog(world, lichaam, hoek) -> true als er droge grond bij het lichaam zelf is (coopnet.js zetDroogBij)
//  trekUit(world, v, rol) -> passagier of null (pedestrians.js ejectPassenger: de bestaande trek-actie)
const haken = { deelt: null, misdaad: null, vind: null, vindProp: null, rijProp: null, enter: null, exit: null, drive: null, stap: null, los: null, droog: null, trekUit: null };
export function zetBestuurHaken(h) { Object.assign(haken, h || {}); }

export const rijders = (world) => world.coopRijders || (world.coopRijders = {});

// Het lichaam van een gast bij de host: elke gast (plek 1 en hoger) is een eigen figuur (#502). De metgezel is de
// computermetgezel en hoort bij geen plek; een gastheer zonder lokale speler (#450) heeft helemaal geen metgezel.
export function lichaamVan(world, slot) {
  return slot >= 1 ? figures(world)[slot] || null : null;
}
// De invoer van een gast (net/session.js): altijd op zijn eigen figuur (#502).
export function invoerVan(world, slot) {
  const f = figures(world)[slot]; return f ? f.input : null;
}
// Een gast met een wapen slaat of schiet een voetganger of agent in de wereld van wie het spel opende: dat is een misdaad van de gast
// (zijn eigen niveau, met getuigen zoals bij het rijden). Nog niet aangesloten op een aanval-invoer van de gast (zie docs/COOP-GAST.md).
export function gastAanval(world, slot, slachtoffer, { gedood = false } = {}) {
  if (!(slot > 0) || !slachtoffer || !haken.misdaad) return false;
  haken.misdaad(world, slot, slachtoffer.isCop ? 'copHit' : gedood ? 'pedKill' : 'pedHit');
  return true;
}
// Alle lichamen van gasten bij de host: [[plek, lichaam]] voor elke figuur vanaf plek 1 (#502).
export function gastLichamen(world) {
  const uit = [];
  for (const f of Object.values(figures(world))) if (f && f.slot >= 1) uit.push([f.slot, f]);
  return uit.sort((a, b) => a[0] - b[0]);
}
export const bestuurt = (lichaam) => !!(lichaam && lichaam.coopBestuurt);
export const bestuurderVan = (world, slot) => (rijders(world)[slot] || null);

// De coöp-regel van dit voertuig (vehicleregister.js): stoelen, passagiers en of een gast mag sturen.
// Een onbekend model (tests, een oud voertuig) krijgt de veilige standaard van een gewone auto.
export const COOP_STANDAARD_VOERTUIG = Object.freeze({ stoelen: 2, passagiers: 3, bestuur: 'gast' });
export const coopRegelVoor = (v) => coopVanModel(v && v.model) || COOP_STANDAARD_VOERTUIG;

// Mag een gast dit voertuig besturen? Eerst de regel uit het register: een bus, trein of politieauto
// staat op 'nee' (sinds besluit 11, 13-12, geldt dat niet meer voor een bus, politieauto of ambulance); een vrije helikopter of vliegtuig mag (#525, de invoer komt van zijn eigen as en knoppen); daarna de toestand van dit exemplaar (bezet, verkeer,
// opdrachtauto, eigen auto van de host). Een eigen voertuig dat een gast meenam (#449, coopbezit.js)
// mag wel, als die hem deelt (recht 'ik' is alleen voor de eigenaar), en sinds #1565 ook een eigen voertuig van wie het spel opende
// (haak deelt; zonder die haak blijft het dicht). Geeft null als het mag, anders de reden.
export function weigerReden(v, slot = null) {
  if (!v) return 'geen';
  // Samen spelen (#492): het voertuig van je eigen bijbaan bestuur je zelf, ook al is het een
  // opdrachtauto. Een ander komt er niet mee weg: dat is diefstal van de dienst van een medespeler.
  if (Number.isInteger(v.jobOwner)) return v.jobOwner === slot ? null : 'niet';
  // een gezelschap met rollen (crewroles.js, #1375 #1376 #1377): het voertuig is van wie aan het roer zit, welke speler dat ook is (geen hostrecht, ADR 0069)
  if (Number.isInteger(v.crewRoer)) return v.crewRoer === slot ? null : 'niet';
  if (v.isBalloon) return 'niet'; // een mand is geen auto: instappen en de brander lopen via multiplayerballon.js (elke speler kan piloot zijn)
  if (coopRegelVoor(v).bestuur === 'nee') return 'niet'; // de regel van het model, ook zonder de oude vlaggen
  if (v.driver || v.passenger || v.wrecked || v.sinking || v.disabled) return 'bezet';
  if (v.road || v.countryDrive) return 'verkeer';
  if (v.coopBezit) return magGebruiken(v.coopBezit.recht, slot, v.coopBezit.slot) ? null : 'gedeeld';
  if (v.storyCar || v.scripted || v.racer || v.cineTemp || v._mount) return 'niet';
  if (eigenVanOpener(v)) return !haken.deelt ? 'niet' : haken.deelt(v) ? null : 'gedeeld';
  if (v.homeStored) return 'niet';
  return null;
}
const eigenVanOpener = (v) => !v.coopBezit && !!(v.isHeroCar || (v.playerOwned && !v.farm));
export const magBesturen = (v, slot = null) => weigerReden(v, slot) === null;

function zelfdeNiveau(v, l) { return Math.abs((v.z || 0) - (l.gz || 0)) <= 2; }
function stoot(world, slot, tekst) { if (slot === 0) { if (world.addMessage) world.addMessage(tekst, 4); } else if (world.coopMeld) world.coopMeld(slot, tekst); }
// De naam van een gast voor een melding aan de gastheer (dezelfde volgorde als coopnet.js: avatar, naam, figuur).
function gastNaam(world, slot) {
  const p = (world.coopRoster || []).find((x) => x && x.slot === slot);
  return (p && ((p.avatar && p.avatar.naam) || p.naam)) || 'Een medespeler';
}

// Een eigen object voor player.js: enterVehicle, driveVehicle en exitVehicle gebruiken alleen plek, hoek, hoogte en inVehicle van wie rijdt.
// Waarom een eigen object en niet de figuur zelf (#502): de figuur is het lichaam dat de gastheer tekent en dat de
// snapshots vullen; de besturing schrijft elke frame x/y/hoek van het voertuig. Zo blijven die twee uit elkaar en zet
// `klaar` de gast op de plek waar hij uitstapte.
//
// Elke methode die player.js op `this` kan bereiken staat op één gedeelde, bevroren basis (#520). Een lijstje per proxy
// is wat op 31-10 stukging: `stapNaastDeur` was vergeten, dus gooide exitVehicle midden in het uitstappen en bleef de
// rijdersregel staan (`null.isPlane`, daarna `null.sinking`). Op een gedeelde basis kan een nieuwe proxy er geen missen,
// en `scripts/coopbestuur_proxy_pariteit_test.mjs` leidt de eis af uit de haken in main.js en de bodies in player.js:
// een nieuwe haak zonder methode laat de test falen in plaats van het spel. De vier die main.js aan een haak bindt
// (enter/exit/drive/stap) lopen via die haak, want tests en coopnet.js zetten hun eigen versie; de rest doet bewust
// niets: de tuimeling en het zwemmen van een gast horen bij zijn eigen spel, de gastheer tekent alleen zijn figuur (#502).
const PROXY_BASIS = Object.freeze({
  stapNaastDeur(v, map, uit) { return haken.stap ? haken.stap(this, v, map, uit) : false; }, // de deur van zijn stoel (player.js)
  enterVehicle(v, world) { return haken.enter ? haken.enter(this, v, world) : undefined; },
  exitVehicle(map, world, thrown) { return haken.exit ? haken.exit(this, map, world, thrown) : undefined; }, // een motor die zijn rijder afgooit
  driveVehicle(dt, input, map, world) { return haken.drive ? haken.drive(this, dt, input, map, world) : undefined; },
  diveOut() {}, ejectIntoWater() {}, enterSwim() {}, leaveWater() {}, blownOut() {}, // de eigen tuimeling, plons en zwem van de gast: zijn eigen spel
});

// De toestand die player.js op het lichaam dat hij bestuurt leest of schrijft: dezelfde velden en dezelfde beginwaarden
// als de constructor van Player (player.js), zodat een gedeelde methode hier nooit `undefined` leest. inVehicle, x/y/hoek
// en gz leven mee met het voertuig; water en de buk- en klimvlaggen staan op hun rustwaarde van een staande speler.
function maakProxy(world, slot, l, v) {
  return Object.assign(Object.create(PROXY_BASIS), {
    coopSlot: slot, x: v.x, y: v.y, angle: v.angle || 0, vx: 0, vy: 0, z: 0, vz: 0, gz: l.gz || 0, radius: l.radius || 0.4, inVehicle: null,
    water: null, swimming: false, swimTilt: 0, waterTime: 0, crouching: false, climb: null, climbSpot: null, climbScanAt: 0, canClimbOut: false,
    dive: makeDive(), diveDepth: 0, duikTik: null, // leaveWater zet ze terug (player.js); een gast in een auto duikt niet
  });
}

// De gast drukte op E bij de host: stapt hij uit (bestuurt hij) of in bij een vrij voertuig. Geeft:
//  { gedaan: true }  er is iets gebeurd (of een melding gegeven);
//  { gedaan: false } niets bestuurbaar dichtbij: de aanroeper mag proberen als bijrijder in te stappen.
// Een tweede E vlak na het instappen (een dubbeltik, of een E die door de vertraging van het net later binnenkwam) is geen uitstappen:
// zonder deze demping stond de gast in de testbank (rijden7) na 2 m weer naast zijn auto. En een tweede E vlak na het uitstappen zet
// hem er niet meteen weer in (F3w). Dezelfde demping als bij meerijden: coopgast.js recenteDruk (1,5 s plus de rtt van de gast).
export { INSTAP_DEMPING_S } from './coopgast.js';
export function bestuurGebruik(world, slot) {
  const l = lichaamVan(world, slot); if (!l) return { gedaan: false };
  if (bestuurt(l)) { if (!recenteDruk(world, slot) && bestuurUitstappen(world, slot)) onthoudDruk(world, slot); return { gedaan: true }; }
  const meld = (t) => stoot(world, slot, t);
  // G19 (#1460): in de ballonmand van wie het spel opende is E uitstappen (alleen op de grond, multiplayerballon.js)
  if (l.inVeh && l.inVeh.isBalloon) { const u = recenteDruk(world, slot) ? { gedaan: true } : ballonGebruik(world, slot, l, meld); if (u.uit) onthoudDruk(world, slot); return u; }
  if (l.inVehicle || l.inVeh || l.water || l.state === 'dead' || world.paused && !world.coopDoorloopNu || world.coopHold) return { gedaan: false };
  if (recenteDruk(world, slot)) return { gedaan: true }; // de herhaalde E van het uitstappen: niet meteen weer in
  // G19 (#1460): een mand vlakbij. De manden staan in world.balloonCrafts en niet in world.vehicles, dus bestuurInstappen vond er nooit
  // een: de gast kon niet in de ballon. De eerste in de mand is de piloot, ook een gast; wie daarna instapt zit mee (vehicle_balloon.js).
  const ballon = ballonGebruik(world, slot, l, meld);
  if (ballon.gedaan) { if (ballon.voertuig) onthoudDruk(world, slot); return ballon; }
  return bestuurInstappen(world, slot);
}

// Het kraken van een fietsslot door een gast: per slot onthouden wanneer en welke fiets (de gastheer heeft de tijd, world.time).
export const KRAAK_TIJD = 0.7;
const kraak = new Map();
function kraakStart(world, slot, prop) {
  const k = kraak.get(slot);
  if (k && k.prop === prop) return false; // al bezig: te vroeg
  kraak.set(slot, { prop, t: world.time || 0 });
  return true;
}
function kraakKlaar(world, slot, prop) {
  const k = kraak.get(slot);
  if (!k || k.prop !== prop || (world.time || 0) - k.t < KRAAK_TIJD) return false;
  kraak.delete(slot);
  return true;
}
export function wisKraak() { kraak.clear(); autoslot.clear(); }
const autoslot = new Map(); // per gast zijn eigen morrelstand bij een geparkeerde auto (autoslot.js)

export function bestuurInstappen(world, slot) {
  const l = lichaamVan(world, slot); if (!l || !haken.vind || !haken.enter) return { gedaan: false };
  const eigen = hoofdspeler(world); const eigenV = eigen && eigen.inVehicle;
  if (eigenV && !eigenV.isBalloon) zetRoer(eigenV, world.crew || null);   // het voertuig waar het gezelschap in zit: alleen wie het roer heeft stuurt (leeg gezelschap wist het)
  const alle = (world.vehicles || []).filter((q) => q && !q.wrecked && zelfdeNiveau(q, l));
  const vrij = alle.filter((q) => magBesturen(q, slot));
  let v = haken.vind(l.x, l.y, vrij);
  const pr = haken.vindProp ? haken.vindProp(l.x, l.y) : null; // een fiets of scooter die tegen een muur staat
  if (pr && (!v || pr.dist < Math.hypot(v.x - l.x, v.y - l.y) - (v.halfLen || 0))) {
    // #1018: een gast kraakt het slot van een rekfiets net als de gastheer (0,7 s), met een tweede E; zonder dit kreeg hij alleen 'Dat slot zit dicht'
    if (pr.prop.locked && !kraakKlaar(world, slot, pr.prop)) { stoot(world, slot, kraakStart(world, slot, pr.prop) ? BESTUUR_TEKST.kraak : BESTUUR_TEKST.slot); return { gedaan: true }; }
    v = haken.rijProp ? haken.rijProp(world, pr.prop, l.x, l.y) : null;
    if (!v) { stoot(world, slot, BESTUUR_TEKST.vast); return { gedaan: true }; }
  }
  if (!v) {
    const vlieg = haken.vind(l.x, l.y, alle.filter((q) => (q.isHeli || q.isPlane) && !q.driver));
    if (vlieg) { stoot(world, slot, BESTUUR_TEKST.vlieg); return { gedaan: true }; }
    // een eigen voertuig van een andere speler dat niet gedeeld is (#449)
    const gedeeld = haken.vind(l.x, l.y, alle.filter((q) => weigerReden(q, slot) === 'gedeeld'));
    if (gedeeld) { stoot(world, slot, BESTUUR_TEKST.gedeeld); return { gedaan: true }; }
    return { gedaan: false };
  }
  if (slotNodig(v, !!(v.isHeroCar || v.playerOwned || v.missionCar))) { // dezelfde wachttijd en kans op alarm als voor de gastheer
    const st = autoslot.get(slot) || autoslot.set(slot, {}).get(slot);
    const r = slotStap(st, v, world.time || 0);
    if (r !== 'open') { stoot(world, slot, r === 'morrel' ? ALARM_TEKST.morrel : ALARM_TEKST.bezig); return { gedaan: true }; }
    if (rolAlarm(v, world.time || 0)) { stoot(world, slot, ALARM_TEKST.alarm); if (haken.misdaad) haken.misdaad(world, slot, 'inbraakLawaai'); }
  }
  return stapIn(world, slot, l, v);
}

// Samen spelen (#443): een gast in een bepaald voertuig zetten, eentje dat de wedstrijd voor hem klaarzette (een eigen boot op de
// startlijn). De gast hoeft er dus niet zelf bij te staan; hij bestuurt hem met zijn stick, de host rijdt hem (bestuurTick).
export function bestuurInstappenIn(world, slot, v) {
  const l = lichaamVan(world, slot);
  if (!l || !v || !haken.enter || !magBesturen(v, slot) || v.driver || v.passenger) return { gedaan: false };
  return stapIn(world, slot, l, v);
}

function stapIn(world, slot, l, v) {
  const proxy = maakProxy(world, slot, l, v);
  const auto = !v.isBike && !v.isScooter && !v.isBoat && !v.farm && !v.coopBezit && !eigenVanOpener(v) && !v.raceCar && !Number.isInteger(v.jobOwner); // een fiets, boot, wedstrijdwagen of het voertuig van een eigen bijbaan meenemen is geen misdaad (#492); een auto van een ander wel; de machines van de boerderij van de host en een gedeeld voertuig van een medespeler zijn voor iedereen (#415, #449, #443)
  const geparkeerd = !!(v.parked || v.parkSlot); // een auto aan de stoep: de gastheer ziet dat hij meegaat (#434)
  haken.enter(proxy, v, world);
  if (proxy.inVehicle !== v) return { gedaan: true }; // enterVehicle weigerde (er zat al iemand in)
  v.homeStored = false; // uit de garage of van de oprit gereden (#1565)
  v.coopBestuurder = slot; v.wreckedByGast = null;
  v.speed = Math.abs(v.speed || 0) < 0.5 ? 0 : v.speed;
  l.inVeh = v; l.coopVoertuig = true; l.stoel = 0; // elke gast is een figuur (#502): ook plek 1 zit in inVeh
  l.coopBestuurt = true; l.vx = 0; l.vy = 0;
  rijders(world)[slot] = { slot, v, proxy, buiten: 0, sinds: world.time || 0 };
  (world.instapGasten || (world.instapGasten = [])).push({ v, uit: false, t0: world.time || 0 }); // de deur gaat voor iedereen open (instapketen.js gastKetenFase)
  onthoudDruk(world, slot); // een tweede E vlak hierna is dezelfde druk (F3w)
  stoot(world, slot, BESTUUR_TEKST.in);
  if (geparkeerd && world.addMessage) world.addMessage(`${gastNaam(world, slot)} stapt in een geparkeerde auto.`, 4); // geen verrassing voor de gastheer
  if (auto && haken.misdaad) haken.misdaad(world, slot, 'autoDiefstal'); // gezien door een agent of een voetganger dichtbij: zijn eigen gezocht-niveau (coopgezocht.js)
  return { gedaan: true, voertuig: v };
}

// Het lichaam van de gast weer buiten het voertuig (uitgestapt, weggevallen of het voertuig is kapot).
function klaar(world, slot, r, l) {
  const v = r.v;
  delete rijders(world)[slot];
  if (v) { // het wrak van een gast (ook als het pas daarna zinkt of ontploft) is zijn zaak, geen getuige voor de host
    if (v.wrecked || v.sinking || v.disabled) v.wreckedByGast = slot;
    v.coopBestuurder = null; v.coopHandmatig = false; if (v.driver === 'player') v.driver = null; v.horn = false; v.throttle = 0;
  }
  if (!l) return;
  l.coopBestuurt = false;
  l.inVeh = null; l.coopVoertuig = false; l.stoel = undefined; // ook plek 1 is een figuur (#502)
  if (Number.isFinite(r.proxy.x)) { l.x = r.proxy.x; l.y = r.proxy.y; }
  l.gz = r.proxy.gz || l.gz || 0; l.vx = 0; l.vy = 0;
}
function zetStil(v) { if (!v) return; v.speed = 0; v.driftX = 0; v.driftY = 0; v.rollingFree = false; v.throttle = 0; v.handbrake = true; }

// Samen spelen (besluit 14, golf11): LT + Y van een gast. Hij stapt uit en in het dichtstbijzijnde andere voertuig dat hij zelf meenam (coopBezit van zijn slot);
// de host rekent, met dezelfde uit- en instapregels als E (stilstaan, vrij, mag besturen). Zonder doel krijgt de gast een melding en blijft zitten.
export const WISSEL_GEBLOKKEERD = (v) => !!(v && (v.isHeli || v.isPlane || v.isBoat || v.isBalloon || v.isTrain || v.missionCar || v.storyCar || v.scripted || v.raceCar || Number.isInteger(v.jobOwner)));
export function bestuurWissel(world, slot) {
  const r = rijders(world)[slot]; if (!r || !r.v) return { gedaan: false };
  if (WISSEL_GEBLOKKEERD(r.v)) { stoot(world, slot, COMBO_TEKST.nietHier); return { gedaan: true }; }
  const eigen = (q) => !!q.coopBezit && q.coopBezit.slot === slot;
  const volgend = volgendVoertuig(world.vehicles || [], r.v, (q) => !q.wrecked && !q.sinking && !q.passenger && !WISSEL_GEBLOKKEERD(q) && magBesturen(q, slot), WISSEL_AFSTAND, eigen);
  if (!volgend) { stoot(world, slot, COMBO_TEKST.geenVoertuig); return { gedaan: true }; }
  if (!bestuurUitstappen(world, slot) || rijders(world)[slot]) return { gedaan: true }; // te snel, of E startte een dienst: niets wisselen
  return { gedaan: true, voertuig: bestuurInstappenIn(world, slot, volgend).voertuig || null };
}

export function bestuurUitstappen(world, slot) {
  const r = rijders(world)[slot], l = lichaamVan(world, slot); if (!r) return false;
  if (world.coopDienstE && world.coopDienstE(slot)) return true; // E in een toestel of boot bij de startplek van een dienst start hem (activities.js, #1568), net als bij de speler zelf
  if (!kanUitstappen(r.v)) { stoot(world, slot, BESTUUR_TEKST.uit); return false; }
  (world.instapGasten || (world.instapGasten = [])).push({ v: r.v, uit: true, t0: world.time || 0 });
  if (haken.exit) haken.exit(r.proxy, world.map, world);
  klaar(world, slot, r, l);
  return true;
}

// Samen spelen (#1565): ook als een gast rijdt kan het stuur naar een meerijder (Y). Geen hostrecht: wie rijdt geeft het, wie meerijdt vraagt
// het. Schade en politie gaan met het stuur mee naar de nieuwe bestuurder (v.coopBestuurder).
export const STUUR_TEKST = {
  gevraagd: (naam) => `${naam} vraagt om het stuur. Y om het te geven.`,
  gekregen: 'Je hebt nu het stuur. Met Y vraagt een ander het terug of geef je het door.',
  gegeven: (naam) => `${naam} heeft nu het stuur.`,
  geen: 'Er zit niemand naast je om het stuur aan te geven.',
};
// Plek 0 is wie het spel opende: als passagier (meerijhost.js) vraagt en krijgt hij het stuur als ieder ander.
const stuurLijf = (world, slot) => (slot === 0 ? hoofdspeler(world) || null : lichaamVan(world, slot));
export function stuurMeerijders(world, v) {
  const uit = Object.values(figures(world)).filter((f) => f && f.slot >= 1 && f.inVeh === v && !f.coopBestuurt).map((f) => f.slot).sort((a, b) => a - b);
  if (hoofdspeler(world)?.inVeh === v) uit.unshift(0);
  return uit;
}
// Het verzoek van speler `van`: als bestuurder geeft hij het stuur door (aan wie erom vroeg, anders de eerste meerijder), als meerijder van een
// gast vraagt hij erom. Geeft null als `van` niet in het voertuig van een rijdende gast zit (dan geldt het gewone pad van wie het spel opende).
export function stuurGebaar(world, van) {
  const fig = stuurLijf(world, van); if (!fig || !fig.inVeh) return null;
  const vragen = world.coopStuurVragen || (world.coopStuurVragen = {});
  const eigen = rijders(world)[van];
  if (eigen) {
    const mee = stuurMeerijders(world, eigen.v), v = vragen[van];
    const doel = v && (world.time || 0) <= v.tot && mee.includes(v.slot) ? v.slot : mee[0];
    if (doel === undefined) { stoot(world, van, STUUR_TEKST.geen); return false; }
    return stuurOver(world, van, doel);
  }
  const r = Object.values(rijders(world)).find((q) => q.v === fig.inVeh); if (!r) return null;
  vragen[r.slot] = { slot: van, tot: (world.time || 0) + STUUR_VRAAG_S };
  stoot(world, r.slot, STUUR_TEKST.gevraagd(gastNaam(world, van)));
  return true;
}
export const STUUR_VRAAG_S = 10;
function stuurOver(world, van, naar) {
  const r = rijders(world)[van], oud = lichaamVan(world, van), nieuw = stuurLijf(world, naar);
  if (!r || !oud || !nieuw) return false;
  const v = r.v;
  // een heli of vliegtuig, het voertuig van een eigen dienst, een gezelschapsrol en een niet gedeeld eigen voertuig gaan niet over
  if (v.isHeli || v.isPlane || Number.isInteger(v.jobOwner) || Number.isInteger(v.crewRoer) || (v.coopBezit && !magGebruiken(v.coopBezit.recht, naar, v.coopBezit.slot))) { stoot(world, van, COMBO_TEKST.nietHier); return false; }
  delete rijders(world)[van]; delete world.coopStuurVragen[van];
  v.coopHandmatig = false; v.horn = false;
  oud.coopBestuurt = false; oud.stoel = nieuw.stoel;
  if (naar === 0) { // wie het spel opende wordt de echte bestuurder van het voertuig
    v.coopBestuurder = null; v.driver = 'player';
    nieuw.inVehicle = v; nieuw.inVeh = null; nieuw.stoel = undefined;
  } else {
    r.proxy.coopSlot = naar;
    rijders(world)[naar] = { slot: naar, v, proxy: r.proxy, buiten: 0, sinds: world.time || 0 };
    v.coopBestuurder = naar;
    nieuw.coopBestuurt = true; nieuw.stoel = 0;
  }
  nieuw.vx = 0; nieuw.vy = 0;
  stoot(world, naar, STUUR_TEKST.gekregen);
  stoot(world, van, STUUR_TEKST.gegeven(gastNaam(world, naar)));
  return true;
}

// De gast valt weg (verbinding kwijt, weggegaan, eruit gezet): het voertuig staat stil en de stoel is vrij.
export function bestuurLos(world, slot) {
  ballonLos(world, slot); // zijn plaats in een ballonmand komt vrij (G19)
  const r = rijders(world)[slot]; if (!r) return false;
  const l = lichaamVan(world, slot) || null; // geen terugval op de metgezel: die hoort bij geen plek (#502)
  zetStil(r.v);
  if (haken.exit && r.proxy.inVehicle === r.v) haken.exit(r.proxy, world.map, world);
  klaar(world, slot, r, l);
  vergeetDruk(world, slot); // niet zijn E zette hem eruit: zijn volgende E is een nieuwe
  return true;
}
export function bestuurAllesLos(world) { for (const s of Object.keys(rijders(world))) bestuurLos(world, +s); }

// ---- iemand uit een voertuig trekken (#459) -----------------------------------------
// Een gast staat bij een bijrijders- of achterdeur en drukt op E: de eerste keer gaat de
// deur open, de tweede keer trekt hij de passagier eruit. De host controleert alles met
// zijn eigen lichaam (nooit de plek die de gast stuurt): de deur van die stoel, stilstand
// en bereik (vehicledoors.js trekKandidaat, openDeurVoorRol, trekPunt). Een AI-passagier
// gaat via de bestaande trek-actie (haken.trekUit, pedestrians.js ejectPassenger); een
// medespeler is een lichaam van de host, dus die staat daarna gewoon buiten en de
// volgende snapshot laat hem daar zien. Alleen als beiden buiten de passieve stand staan
// (#447). Geeft false als er niets te trekken valt: de aanroeper probeert dan het gewone
// in- of uitstappen (coopnet.js 'trek').
function medespelerIn(world, v, rol = 'bijrijder') {
  for (const f of Object.values(figures(world))) { // elke gast is een figuur (#502); stoel 1 is voorin, 2 en hoger achterin
    if (!f || f.inVeh !== v || f.coopBestuurt) continue;
    const stoel = f.stoel == null ? (f.slot === 1 ? 1 : 2) : (f.stoel | 0);
    if (rol === 'achter' ? stoel >= 2 : stoel === 1) return { slot: f.slot, lichaam: f };
  }
  return null;
}

function passagierIn(world, v, rol) {
  if (medespelerIn(world, v, rol)) return true;
  const stoel = rol === 'achter' ? 'rear' : 'front';
  return seatedOf(v).passengers.some((p) => p && p.slot === stoel);
}

export function trekGast(world, slot) {
  const l = lichaamVan(world, slot);
  if (!l || !(slot > 0) || l.inVehicle || l.inVeh) return false; // zittend: E is uitstappen
  const k = trekKandidaat(world.vehicles, l.x, l.y, { niveau: l.gz || 0, heeft: (v, rol) => passagierIn(world, v, rol) });
  if (!k) return false;
  const v = k.v, rol = k.rol, meld = (t) => stoot(world, slot, t);
  if (!openDeurVoorRol(v, rol)) { // eerst de deur open: de tweede E trekt hem er dan uit
    openDeurVoor(v, rol, 3);
    meld(TREK_TEKST.deur(deurNaam(v, k.deur)));
    return true;
  }
  const mede = medespelerIn(world, v, rol);
  if (mede) {
    if (world.coopPvp && (isPassief(world.coopPvp, slot) || isPassief(world.coopPvp, mede.slot))) { meld(TREK_TEKST.passief); return true; }
    const p = trekPunt(v, l.x, l.y, { rol }); // de plek naast de open deur
    const m = mede.lichaam;
    m.inVeh = null; m.coopVoertuig = false; m.stoel = undefined; // elke gast is een figuur (#502)
    if (p) { m.x = p.x; m.y = p.y; }
    m.vx = 0; m.vy = 0;
    openDeurVoor(v, rol, 3);
    meld(TREK_TEKST.mede);
    if (world.coopMeld && mede.slot > 0) world.coopMeld(mede.slot, TREK_TEKST.weg);
    return true;
  }
  if (!haken.trekUit || !haken.trekUit(world, v, rol)) return false;
  const auto = !v.isBike && !v.isScooter && !v.isBoat && !v.farm && !v.coopBezit && !eigenVanOpener(v); // zoals bij instappen: een fiets of boot is geen misdaad (#434)
  if (auto && haken.misdaad) haken.misdaad(world, slot, 'autoDiefstal');
  openDeurVoor(v, rol, 3); // de deur blijft open voor de uitstapper
  meld(TREK_TEKST.uit);
  return true;
}

// Elke frame bij de host: het voertuig van elke gast rijdt met zijn invoer. Pauzeert de wereld voor iedereen, dan staat het stil.
export function bestuurTick(world, dt) {
  const lijst = world.coopRijders; if (!lijst) return 0;
  if (world.coopHold || (world.paused && !world.coopDoorloopNu)) return 0;
  let n = 0;
  for (const slot of Object.keys(lijst)) {
    const r = lijst[slot], v = r.v, l = lichaamVan(world, +slot);
    if (!l || !bestuurt(l) || !v) { bestuurLos(world, +slot); continue; }
    // kapot, aan het zinken: de gast staat weer buiten (op de grond bij het voertuig als er geen droge plek is). Een heli of vliegtuig
    // hoort hier niet (#1474): sinds #525 mag een gast die besturen, maar deze oude regel zette hem het volgende beeld weer buiten
    // met "Je voertuig is kapot". Een ballon blijft: daarin zit een gast alleen mee.
    if (v.wrecked || v.sinking || v.isBalloon) {
      haken.exit && r.proxy.inVehicle === v && haken.exit(r.proxy, world.map, world);
      klaar(world, +slot, r, l);
      if (haken.droog && v.sinking) haken.droog(world, l, (+slot * 1.7) % (Math.PI * 2));
      stoot(world, +slot, v.sinking ? BESTUUR_TEKST.zinkt : BESTUUR_TEKST.kapot);
      continue;
    }
    // de wereld rond het voertuig moet geladen zijn: zolang de tegels er niet zijn staat het voertuig stil. Afstand tot de anderen telt niet mee: iedereen mag overal rijden
    const los = haken.los ? haken.los(world, +slot, v.x, v.y) : { ok: true, wacht: false };
    const geblokkeerd = !!los.wacht;
    // golf4-g1 (B1): wat de gast dit beeld indrukte (richtingaanwijzer, schakelen) uit zijn knoppenbyte; r.taps is ook voor indicators.js
    const ruw = invoerVan(world, +slot);
    r.taps = geblokkeerd ? {} : driveTaps(r, ruw && ruw.buttons, { manual: !!v.coopHandmatig, extra: ruw && ruw.extra });
    v.coopHandmatig = v.coopHandmatig || !!(r.taps['.'] || r.taps[',']); // hij schakelt zelf: deze rit is handgeschakeld (player.js)
    // een gast die nog instapt (deur open, naar zijn stoel) trekt niet op: zelfde wacht als bij de speler en de verkeers-AI (instapketen.js, geen hostrecht)
    gastInstapWacht(world, v);
    const inv = geblokkeerd ? wielInvoer({ mx: 0, my: 0, buttons: 2 }) : wielInvoer(ruw, r.taps);
    if (haken.drive) haken.drive(r.proxy, dt, inv, world.map, world);
    if (r.proxy.inVehicle !== v) { klaar(world, +slot, r, l); continue; } // een motor gooide zijn rijder af
    l.x = v.x; l.y = v.y; l.angle = v.angle || 0; l.gz = v.z || 0; l.vx = 0; l.vy = 0; r.proxy.gz = v.z || 0;
    n++;
  }
  return n;
}

// Voor de tekenaar bij de host: wie bestuurt, als zitter op stoel 0 (coopzitten3d.js).
export function bestuurdersLijst(world) {
  const uit = [];
  for (const r of Object.values(world.coopRijders || {})) {
    const l = lichaamVan(world, r.slot); if (!l || !r.v) continue;
    uit.push({ slot: r.slot, char: l.char || l.character || 'tammo', voertuig: r.v, stoel: 0 });
  }
  return uit;
}



