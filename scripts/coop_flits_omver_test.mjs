// Samen spelen (G14, #1460; geld per speler, #429): een gast die zelf rijdt, krijgt zijn eigen flitsboete en zijn eigen omverrijgeld.
// De flitspalen en het straatmeubilair staan in de simulatie van wie het spel opende; die meldt het aan de gast, en de gast boekt het
// in zijn eigen geld. Tot 11-12 kreeg een gast nooit een flitsboete en ging zijn omverrijgeld naar de gastheer.
//   node scripts/coop_flits_omver_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as N from '../game/js/coopnet.js';
import { createLink } from '../game/js/net/memtransport.js';
import { getLedger, syncLedger, resetBalance } from '../game/js/finance.js';
import { flitsGastenTik, gastFlitsBoete, gastVrijgesteld, FLITS_TEKST } from '../game/js/flitspaalrules.js';
import { SPEED_FINE } from '../game/js/economy.js';
import { omverEuro, omverStandVan, omverGastGeld, MAX_EURO, OMVER_MAX_STUK } from '../game/js/omverrules.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const INFO = { game: 'GDE', proto: 1, version: '1', tiles: '-', story: 'nieuw' };
const mk = (money) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money, wanted: 0, camYaw: 0, time: 0, messages: [], addMessage(m) { this.messages.push(m); } });
const hw = mk(500); N.startHost(hw, INFO, { seed: 3 });
const link = createLink({ latency: 0.02, seed: 7 });
N.addGuest(hw, link.a);
const gw = mk(1000); N.startClient(gw, link.b, INFO, {});
const tik = (k = 30) => { for (let i = 0; i < k; i++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); } };
tik(120);
const slot = gw.coopNet.session.slot;
ok(slot > 0, 'de gast heeft een plek');

// --- flitspaal: de host ziet het voertuig van de gast en meldt het alleen aan hem -------------------------------------------------
const cam = { x: 100, y: 0, limitKmh: 50, lastFine: -Infinity, warned: false };
const v = { x: 102, y: 0, speed: 100 / 3.6, coopBestuurder: slot, driver: 'player' }; // 100 km/u bij 50: ruim boven de marge
// de wereld van de gastheer zoals flitspaal.js hem ziet (de rijders zelf rijden in coopbestuur.js; die simulatie draait hier niet)
const fw = { coopNet: hw.coopNet, coopFlits: hw.coopFlits, flitspaalen: [cam], coopRijders: { [slot]: { slot, v } }, time: 0 };
resetBalance(getLedger(), 1000);
let ev = flitsGastenTik(fw);
ok(ev.length === 1 && ev[0].soort === 'waarschuwing' && ev[0].slot === slot, 'de eerste keer een waarschuwing voor de gast');
ok(cam.warned === false && cam.lastFine === -Infinity, 'de waarschuwing van de gastheer zelf blijft staan: elke speler zijn eigen eerste keer');
tik();
ok(gw.money === 1000 && gw.messages.some((m) => /Dit is een waarschuwing/.test(m)), 'de gast ziet de waarschuwing en betaalt niets');
ok(flitsGastenTik(fw).length === 0, 'binnen de wachttijd niet nog eens');
fw.time = 20;
ev = flitsGastenTik(fw);
ok(ev.length === 1 && ev[0].soort === 'boete', 'daarna een boete');
tik();
ok(gw.money < 1000 && gw.money >= 1000 - SPEED_FINE[1], `de gast betaalt de boete uit zijn eigen geld (${1000 - gw.money})`);
ok(gw.messages.some((m) => /^Geflitst! Boete: €/.test(m)), 'met de gewone boetemelding');
ok(hw.money === 500, 'de gastheer betaalt niets voor de gast');
syncLedger(getLedger(), gw.money, 12);
ok(getLedger().total.out.Boetes > 0, 'het kasboek van de gast boekt het als Boetes');
// vrijstelling en wie het voertuig niet bestuurt
fw.time = 40; v.isPolice = true; v.sirenOn = true; ok(flitsGastenTik(fw).length === 0, 'met zwaailicht geen flits'); v.sirenOn = false; v.isPolice = false;
v.coopBestuurder = null; ok(flitsGastenTik(fw).length === 0, 'een voertuig dat de gast niet meer bestuurt telt niet'); v.coopBestuurder = slot;
v.speed = 60 / 3.6; ok(flitsGastenTik(fw).length === 0, 'binnen de marge niets');
ok(!gastVrijgesteld({ isBus: true }) && !gastVrijgesteld({ isPolice: true }) && gastVrijgesteld({ isPolice: true, sirenOn: true }) && gastVrijgesteld({ isBus: true, jobOwner: 1 }) && gastVrijgesteld({ jobOwner: 0 }) && gastVrijgesteld({ raceCar: true }) && !gastVrijgesteld({}), 'bus, bijbaan en wedstrijd zijn vrij');
ok(flitsGastenTik({ ...fw, coopNet: { role: 'client' } }).length === 0, 'een gast flitst zelf niemand');
// de rekenregel van de gast
ok(gastFlitsBoete({ soort: 'boete', kmh: 120, lim: 50, money: 0 }).fine === 0, 'zonder geld geen boete');
ok(gastFlitsBoete({ soort: 'boete', kmh: 120, lim: 50, money: 30, roll: 0.99 }).fine <= 30, 'nooit meer dan je hebt');
const vol = gastFlitsBoete({ soort: 'boete', kmh: 120, lim: 50, money: 5000, roll: 0.5 }).fine, korting = gastFlitsBoete({ soort: 'boete', kmh: 120, lim: 50, money: 5000, roll: 0.5, korting: 0.25 }).fine;
ok(korting < vol, 'het Soepel flitsbeleid van de gast geeft korting');
ok(gastFlitsBoete({ soort: 'boete', kmh: NaN, lim: 50, money: 9 }) === null && gastFlitsBoete({ soort: 'x', kmh: 90, lim: 50, money: 9 }) === null, 'een kapot bericht doet niets');
ok(N.handleEvent(hw, { k: 'flits', w: 0, kmh: 120, lim: 50 }, 1) === false, 'de gastheer neemt dit bericht niet aan');
ok(/120 km\/u, toegestaan is 50/.test(FLITS_TEKST.boete('€10', 120, 50)), 'de tekst noemt snelheid en limiet');

// --- omverrijden: het geld van wat een gast omver rijdt, is van hem ---------------------------------------------------------------
const voor = gw.money;
ok(typeof hw.coopOmver === 'function', 'de gastheer heeft de haak');
hw.coopOmver(slot, 3); tik();
ok(gw.money === voor + 3 && gw.messages.some((m) => m === '+€3 omver'), 'de gast krijgt het in zijn eigen geld, met een korte melding');
ok(hw.money === 500, 'de gastheer krijgt het niet');
ok(N.handleEvent(gw, { k: 'omver', geld: 500 }, 0) === false && gw.money === voor + 3, 'meer dan één ding kan niet');
ok(omverGastGeld(2) === 2 && omverGastGeld(0) === 0 && omverGastGeld(1.5) === 0 && omverGastGeld(OMVER_MAX_STUK + 1) === 0, 'alleen een heel bedrag van één ding');
const standen = new Map();
let som = 0; for (let i = 0; i < 40; i++) som += omverEuro(omverStandVan(standen, 1), 'bench', i);
ok(som === MAX_EURO, 'elke gast heeft zijn eigen plafond per venster');
ok(omverEuro(omverStandVan(standen, 2), 'bench', 41) === 3, 'het plafond van de een raakt de ander niet');
// de bedrading in het spel (breakables en omverrijden laden three, dus hier op de bron)
const brk = fs.readFileSync(new URL('../game/js/breakables.js', import.meta.url), 'utf8');
ok(/gast: mine && v\.coopBestuurder > 0 \? v\.coopBestuurder : 0/.test(brk), 'breakables.js zegt welke gast het voertuig bestuurt');
const omv = fs.readFileSync(new URL('../game/js/omverrijden.js', import.meta.url), 'utf8');
ok(/if \(hit\.gast > 0\)[\s\S]{0,200}w\.coopOmver\(hit\.gast, e\)[\s\S]{0,40}return;/.test(omv), 'omverrijden.js betaalt de gast en niet de gastheer');
const fl = fs.readFileSync(new URL('../game/js/flitspaal.js', import.meta.url), 'utf8');
ok(fl.indexOf('flitsGastenTik(world)') > 0 && fl.indexOf('flitsGastenTik(world)') < fl.indexOf('const v = hoofdspeler(world).inVehicle'), 'flitspaal.js kijkt naar de gasten, ook als de gastheer zelf loopt');

console.log(`coop_flits_omver_test: ${n} ok`);
process.exit(0);
