// De treindienst voor elke speler (#1584, besluit eigenaar 13-12: niets is alleen van de host): een gast start zelf een
// treindienst bij de kaartautomaat en is de machinist, met een eigen dienststaat, cabine en loon; twee gasten rijden tegelijk
// elk hun eigen trein; de host houdt zijn eigen (lege) staat; de trein is wereldtoestand (railway.js) voor iedereen gelijk.
// Host en gasten in één proces op een nepwereld met de echte spoorlijnen (geen twee vensters nodig).
//   GAME_WORLD=<wereld> node scripts/coop/treindienst_gast_test.mjs
import fs from 'node:fs';
import { heeftStationkaart, laadStationKaart } from '../lib/stationkaart.mjs';

if (!heeftStationkaart()) { console.log('SKIP treindienst_gast_test: geen wereld (GAME_WORLD)'); process.exit(0); }
const K = await laadStationKaart();
const RW = K.RW;
await import('../../game/js/treindienststart.js'); // zet de haken van treinrijders.js
const R = await import('../../game/js/treinrijders.js');
const M = await import('../../game/js/machinist.js');
const TD = await import('../../game/js/traindrive.js');
const CT = await import('../../game/js/cooptrein.js');
const { stationOpties } = await import('../../game/js/ovmissie.js');

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

const host0 = { map: K.map, vehicles: [], pedestrians: [], player: { x: 0, y: 0, angle: 0, vx: 0, vy: 0, z: 0, gz: 0, radius: 0.35 }, companion: null, time: 0, clock: 10, money: 0, wanted: 0, addMessage() {} };
RW.initRailway(host0);
const { createServiceSource } = await import('../../game/js/trainservice.js');
const rooster = JSON.parse(fs.readFileSync(new URL('../../game/trainschedule.json', import.meta.url), 'utf8'));
RW.setTreinDienst(createServiceSource({ rooster: () => rooster, routes: RW.getRoutes, dagsoort: () => 'werk', klok: (w) => w.clock || 0, opties: RW.treinDienstOpties }));
// twee verschillende lijnen met een stilstaande trein en een halte met een halte erna
const routes = RW.getRoutes();
const kies = [];
for (const r of routes) {
  if (kies.length >= 2) break;
  const idx = r.stops.findIndex((q, i) => !q.offmap && r.stops.slice(i + 1).some((z) => !z.offmap) && i > 0);
  RW.updateRailway(1, { ...host0, clock: 10 });
  const trein = (r.pool && r.pool[0]) || RW.getTrains().find((q) => q.route === r);
  if (idx >= 0 && trein) kies.push({ r, idx, trein });
}
ok(kies.length === 2, 'twee lijnen met een trein gevonden');
const stationVan = (k) => ({ name: k.r.stops[k.idx].name, short: 'T', x: 0, y: 0, stops: [{ route: k.r, idx: k.idx, s: k.r.stops[k.idx].s, train: k.trein }] });
const opties = kies.map((k) => stationOpties(stationVan(k)).find((o) => o.dir === 1));
ok(opties.every(Boolean), 'elke lijn heeft een dienst vooruit');

const meldingen = [], delen = [], tekens = [], huds = [];
const lijf = (x, y) => ({ x, y, z: 0, gz: 0, vx: 0, vy: 0, vz: 0, angle: 0, radius: 0.35, state: 'alive', health: 100, inVeh: null, input: { mx: 0, my: 0, buttons: 0, yaw: 0 } });
const host = {
  map: K.map, vehicles: [], pedestrians: [], companion: null, time: 0, clock: 10, money: 500, wanted: 0, calendar: { day: 1 },
  player: lijf(0, 0), coopRole: 'host', onRespawn: [], audioEvents: [], health: 100,
  addMessage(t) { meldingen.push(['host', t]); },
  coopMeld(slot, t) { meldingen.push([slot, t]); },
  coopDeel(bedrag, info) { delen.push({ bedrag, info }); return 1; },
  coopTreinMeld(slot, aan, rol, t) { tekens.push({ slot, aan, rol, route: t && t.route && t.route.name }); },
  coopTreinHud(slot, v) { huds.push({ slot, v }); },
  coopFigures: { 1: lijf(5000, 5000), 2: lijf(5000, 5010), 3: lijf(5000, 5020) },
  input: { wasPressed: () => false, consume() {}, isDown: () => false, mouse: { dx: 0, dy: 0 }, reset() {} },
};
host.input.reset = () => {};
let wissel = 0; // welke optie de nepbron teruggeeft: de gast staat "bij de automaat" van zijn eigen lijn
R.zetRijderHaken({ stationOptiesBij: () => (wissel < 0 ? null : { station: stationVan(kies[wissel]), opties: [opties[wissel]] }) });

const hostStaatVoor = M.neemDienstStaat();
const hostCabVoor = TD.neemCabStaat();

// 1. buiten bereik of zonder dienst: geen start
wissel = -1;
ok(!R.gastStartDienst(host, 1, opties[0].key).ok, 'niet bij een automaat: geen dienst');
wissel = 0;
ok(!R.gastStartDienst(host, 1, 'bestaat:niet').ok, 'een onbekende dienst start niet');
ok(!R.gastStartDienst(host, 0, opties[0].key).ok, 'plek 0 is geen gast (de host gebruikt het gewone pad)');

// 2. gast 1 start zijn dienst
let r = R.gastStartDienst(host, 1, opties[0].key);
ok(r.ok, 'gast 1 start een treindienst: ' + (r.reden || ''));
const t1 = R.treinVanRijder(host, 1);
ok(t1 && t1.state === 'player', 'zijn trein staat in de speler-stand (wereldtoestand, voor iedereen gelijk)');
ok(t1 && t1.crew && t1.crew.machinist === 1, 'gast 1 is de machinist van zijn trein');
const svc1 = R.dienstVanRijder(host, 1);
ok(svc1 && svc1.plan.length > 0 && !svc1.finished, 'gast 1 heeft zijn eigen dienst met haltes');
ok(host.trainDriving == null, 'de host bestuurt niets: zijn trein is leeg');
ok(M.neemDienstStaat().svc === hostStaatVoor.svc && !M.serviceRunning(), 'de dienststaat van de host is onaangeroerd');
ok(TD.neemCabStaat().cab === hostCabVoor.cab, 'de cabine van de host is onaangeroerd');
ok(tekens.some((x) => x.slot === 1 && x.aan && x.rol === 'machinist'), 'gast 1 hoort dat hij machinist is (trein-bericht met zijn trein)');
ok(!R.gastStartDienst(host, 1, opties[0].key).ok, 'één trein per speler tegelijk');

// 3. gast 2 start tegelijk een andere lijn: twee machinisten
wissel = 1;
r = R.gastStartDienst(host, 2, opties[1].key);
ok(r.ok, 'gast 2 start tegelijk een dienst op een andere lijn: ' + (r.reden || ''));
const t2 = R.treinVanRijder(host, 2);
ok(t2 && t2 !== t1 && t2.state === 'player' && t1.state === 'player', 'twee machinisten, twee treinen');
const svc2 = R.dienstVanRijder(host, 2);
ok(svc2 && svc2 !== R.dienstVanRijder(host, 1), 'elke rijder heeft zijn eigen dienststaat');
ok(R.dienstVanRijder(host, 1) === svc1, 'de dienst van gast 1 bleef zijn eigen');

// 4. de toetsen van gast 1 laten zijn trein rijden, die van gast 2 niet
R.gastToetsen(host, 1, { d: ['w'], p: ['w'] });
const c0 = t1.c, c20 = t2.c;
let beweegd = 0;
for (let i = 0; i < 1800; i++) { // 60 s op 30 Hz
  host.time += 1 / 30; host.clock += 1 / 108000;
  R.tikRijders(host, 1 / 30);
  RW.updateRailway(1 / 30, host);
  if (i === 0) R.gastToetsen(host, 1, { d: ['w'], p: [] });
}
ok(Math.abs(t1.c - c0) > 20, `de trein van gast 1 rijdt met zijn toetsen (${Math.round(Math.abs(t1.c - c0))} m)`);
ok(Math.abs(t2.c - c20) < 5, 'de trein van gast 2 staat stil: zijn toetsen zijn van hem');
const auto = Math.hypot(host.coopFigures[1].x - t1.cars[t1.cab > 0 ? 0 : t1.cars.length - 1].x, host.coopFigures[1].y - t1.cars[t1.cab > 0 ? 0 : t1.cars.length - 1].y);
ok(auto < 15, `het lichaam van gast 1 zit in de cabine van zijn trein (${auto.toFixed(1)} m)`);
ok(Math.hypot(host.coopFigures[2].x - t2.cars[t2.cab > 0 ? 0 : t2.cars.length - 1].x, host.coopFigures[2].y - t2.cars[t2.cab > 0 ? 0 : t2.cars.length - 1].y) < 15, 'het lichaam van gast 2 zit in zijn eigen cabine');


// 4b. het cabine-HUD van de gast: de host stuurt de afbeelding naar zijn eigen scherm (niets op het scherm van de host)
const h1 = huds.filter((x) => x.slot === 1 && x.v);
ok(h1.length > 10, `gast 1 krijgt zijn cabine-HUD als bericht (${h1.length}x)`);
const hl = h1.map((x) => x.v).find((q) => q.lever > 0 && q.kmh > 0) || h1[0].v; // de waakzaamheidsrem greep na een minuut zonder K (echt gedrag): zoek een frame onderweg
ok(Number.isFinite(hl.kmh) && hl.lever > 0 && hl.service === true && hl.next && typeof hl.next.name === 'string', 'het HUD toont snelheid, hendelstand, dienst en volgende halte');
ok(!huds.some((x) => x.slot === 2 && x.v && x.v.lever > 0), 'het HUD van gast 2 toont zijn eigen hendel (nul), niet die van gast 1');
ok(h1.every((x) => x.slot === 1) && !huds.some((x) => x.slot === 0), 'er gaat niets naar de host');

// 4c. geen toetsen meer (menu open, verbinding weg): de hendel blijft niet hangen
R.gastToetsen(host, 1, { d: ['w'], p: [] });
for (let i = 0; i < 40; i++) { host.time += 1 / 30; R.tikRijders(host, 1 / 30); RW.updateRailway(1 / 30, host); }
ok(R.rijderVan(host, 1).toets.size === 0, 'zonder toetsbericht vervallen de vastgehouden toetsen na een seconde');

// 4d. meerijders: de dienst stoppen (Backspace), dan stapt gast 3 in de trein van gast 1 en gast 1 rijdt door
R.gastToetsen(host, 1, { d: [], p: ['backspace'] });
for (let i = 0; i < 5; i++) { host.time += 1 / 30; R.tikRijders(host, 1 / 30); RW.updateRailway(1 / 30, host); }
t1.v = 0; t1.pv = 0;
const wagen = t1.cars[t1.cars.length >> 1];
Object.assign(host.coopFigures[3], { x: wagen.x + 3, y: wagen.y + 3 });
const g = CT.treinGebruik(host, 3);
ok(g.gedaan && g.rol === 'conducteur', 'gast 3 stapt in de trein van gast 1 als conducteur: ' + JSON.stringify(g));
ok(t1.crew.machinist === 1 && t1.crew.conducteur === 3, 'gast 1 blijft de machinist, gast 3 is zijn conducteur');
ok(tekens.some((x) => x.slot === 3 && x.aan && x.route === t1.route.name), 'gast 3 hoort van welke trein hij meerijdt (die van gast 1)');
R.tikRijders(host, 1 / 30); CT.treinTick(host);
const ontbreekt = Math.hypot(host.coopFigures[3].x - wagen.x, host.coopFigures[3].y - wagen.y);
ok(ontbreekt < 12, `gast 3 staat op een wagen van de trein van gast 1 (${ontbreekt.toFixed(1)} m)`);
CT.treinGebruik(host, 3); // opnieuw E: uitstappen bij stilstand
ok(!t1.crew || t1.crew.conducteur !== 3, 'gast 3 stapt weer uit');
ok(!CT.treinVanSlot(host, 3), 'en zit niet meer in een trein');
CT.treinGebruik(host, 3);
// de deurvlag van de conducteur komt bij de rijder van gast 1 aan, niet bij de wereld van de host
CT.zetDeurWaak ? 0 : 0;
R.zetDeurWaak(host, t1, 'deur');
ok(R.rijderVan(host, 1).wereld.coopTreinDeur === true && !host.coopTreinDeur, 'O van de conducteur gaat naar de machinist-gast, niet naar de host');
// het loon gaat naar de machinist en zijn meerijder, niet naar de host
delen.length = 0;
M.dienstBeloning(R.rijderVan(host, 1).wereld, 40, 10);
ok(delen.length === 1 && delen[0].info.slots.includes(1) && delen[0].info.slots.includes(3) && !delen[0].info.slots.includes(0), 'het loon gaat naar machinist en conducteur (1 en 3), niet naar de host');
CT.treinGebruik(host, 3); // uitstappen voor de rest van de test
if (t1.crew && t1.crew.conducteur === 3) CT.treinGebruik(host, 3);

// 4e. de uitstap-E hangt niet aan het scherm van de host (winkel of filmpje): de rijder stapt op zijn eigen toets uit
const bron = fs.readFileSync(new URL('../../game/js/treinrijders.js', import.meta.url), 'utf8');
ok(!/shopui|cinematics|isShopOpen|isCinematicActive/.test(bron), 'treinrijders.js leest geen winkel- of filmstatus van de host');

// 4f. wie het spel opende rijdt als ieder ander mee in de trein van een gast (#1565): E, meebewegen, deuren, loon en uitstappen
const MH = await import('../../game/js/meerijhost.js');
const toets = (...k) => ({ wasPressed: (x) => k.includes(x) });
const p = host.player, w6 = t1.cars[t1.cars.length >> 1];
t1.v = 0; Object.assign(p, { x: w6.x + 3, y: w6.y + 3 });
ok(MH.meerijStap(host, p), 'de opener drukt E naast de trein van gast 1');
ok(p.meeTrein === t1 && p.coopTrein === true && t1.crew.machinist === 1 && CT.treinVanSlot(host, 0) === t1, 'hij zit in de crew van gast 1');
ok(MH.meerijTik(host, p, toets()) && host.trainCam && host.trainCam.car >= 0, 'zijn camera volgt de trein');
for (const car of t1.cars) car.x += 30; t1.v = 12;
ok(MH.meerijTik(host, p, toets()) && Math.hypot(p.x - t1.cars[host.trainCam.car].x, p.y - t1.cars[host.trainCam.car].y) < 12, 'hij beweegt met de trein mee');
ok(MH.meerijTik(host, p, toets('e')) && p.coopTrein, 'rijdend stap je niet uit');
if (t1.crew.conducteur === 0) { R.rijderVan(host, 1).wereld.coopTreinDeur = false; MH.meerijTik(host, p, toets('o')); ok(R.rijderVan(host, 1).wereld.coopTreinDeur === true, 'O van de opener als conducteur gaat naar de machinist'); }
delen.length = 0;
const geld6 = host.money;
const betaald6 = M.dienstBeloning(R.rijderVan(host, 1).wereld, 40, 10);
ok(betaald6 > 0 && host.money - geld6 === betaald6 && delen[0].info.slots.join() === '1', `de opener krijgt hetzelfde loon in zijn eigen geld (${host.money - geld6} om ${betaald6})`);
t1.v = 0;
ok(MH.meerijTik(host, p, toets('e')) && !p.coopTrein && !p.meeTrein && host.trainCam === null, 'bij stilstand stapt hij uit');
ok(!t1.crew || !(t1.crew.conducteur === 0 || t1.crew.passagiers.includes(0)), 'en is uit de crew');
// de machinist stopt terwijl de opener nog aan boord is
ok(MH.meerijStap(host, p), 'weer aan boord');
CT.treinStop(host, t1);
ok(MH.meerijTik(host, p, toets()) === false && !p.coopTrein && host.trainCam === null, 'de machinist stopt: de opener staat naast de wagen');
host.money = geld6;

// 5. de beloning is van de gast die reed, niet van de host
const geldVoor = host.money;
const w1 = R.rijderVan(host, 1).wereld;
delen.length = 0;
const betaald = M.dienstBeloning(w1, 40, 10);
ok(betaald > 0 && delen.length === 1 && delen[0].info.slots.length === 1 && delen[0].info.slots[0] === 1, 'het loon gaat alleen naar de gast die reed (slot 1)');
ok(host.money === geldVoor, 'de host krijgt het loon van een gast niet');

// 6. uitstappen: E bij bijna stilstand, op zijn eigen toets
t1.v = 0; t1.pv = 0;
R.gastToetsen(host, 1, { d: [], p: ['e'] });
t1.v = 0;
R.tikRijders(host, 1 / 30);
ok(!R.rijderVan(host, 1), 'E bij stilstand: gast 1 stapt uit en is geen rijder meer');
ok(t1.state !== 'player', 'zijn trein is weer een gewone stilstaande trein van de wereld');
ok(!!R.rijderVan(host, 2) && t2.state === 'player', 'gast 2 rijdt ongestoord door');
ok(tekens.some((x) => x.slot === 1 && !x.aan), 'gast 1 hoort dat hij uitstapte');

// 7. wegvallen: de rijder ruimt zijn dienst op, de trein stopt veilig
R.ruimRijderOp(host, 2);
ok(!R.rijderVan(host, 2) && t2.state !== 'player', 'een gast die wegvalt laat zijn trein niet in de lucht hangen');
ok(M.neemDienstStaat().svc === hostStaatVoor.svc && TD.neemCabStaat().cab === hostCabVoor.cab, 'na alle wissels is de staat van de host nog dezelfde');

console.log(`treindienst_gast_test: ${n} controles${fails ? `, ${fails} MISLUKT` : ' ok'}`);
process.exit(fails ? 1 : 0);
