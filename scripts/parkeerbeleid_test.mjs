// Het parkeerbeleid van de gemeente Groningen in het spel (docs/ECHTE-DATA-PARKEREN.md): zones en tarieven uit de echte data, betaaltijden,
// maximale parkeertijd, de inloopregel, de dagkaart, de automaat, de bon en de boete, het uitrijden van een terrein en de verzonnen teksten.
//   node scripts/parkeerbeleid_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { betaaldNu, kostenCent, maxMinuten, koopStap, terreinTarief, terreinKosten, terreinBon, beoordeel, dagIndex, BON_SOORTEN, BON_KINDS, BENADERD, TOESLAG_CENT, PAUZE_MIN, LADEN_MAX_MIN, TERREIN_STAPPEN } from '../game/js/parkeerbeleid.js';
const D = await import('../game/js/parkeerdata.js');
const { updateParkeerbon, nuMinuten } = await import('../game/js/parkeerbon.js');
const O = await import('../game/js/offences.js');
let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };
const lees = (p) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(p, import.meta.url))).toString('utf8'));
const gem = lees('../game/data/parkeren_groningen.json.gz'), osm = lees('../game/data/parkeren_osm.json.gz');
D.initParkeerdata(gem, osm);
const zoneMet = (f) => gem.zones.find(f);
const centrum = zoneMet((z) => z.cent === 500 && z.maxMin === 60), schil = zoneMet((z) => z.cent === 450 && z.klasse === 'schil'), wijk = zoneMet((z) => z.cent === 270 && !z.introMin && z.maxMin === 1440 && z.tijden[0]);
const inloop = zoneMet((z) => z.introMin === 90), dagkaart = zoneMet((z) => z.dagMax === 1300), vergunning = zoneMet((z) => z.vergunning);
ok(centrum && schil && wijk && inloop && dagkaart && vergunning, 'de zones om mee te rekenen bestaan in de data');

// ---- tijden: JS-weekdag 0 = zondag ----
ok(dagIndex(1) === 0 && dagIndex(0) === 6 && dagIndex(6) === 5, 'speldag naar de dagindex van de data (maandag = 0)');
ok(betaaldNu(centrum, 3, 10) && !betaaldNu(centrum, 3, 8.5) && betaaldNu(centrum, 3, 23.5), 'binnenstad: op een woensdag betaald van 9 tot 24 uur');
ok(!betaaldNu(centrum, 0, 11) && betaaldNu(centrum, 0, 13) && !betaaldNu(centrum, 0, 18), 'binnenstad: op zondag alleen van 12 tot 17 uur');
ok(!betaaldNu(wijk, 6, 12) || wijk.tijden[5], 'een wijkzone volgt zijn eigen dagen');
const zonderZaterdag = zoneMet((z) => z.cent > 0 && !z.tijden[5]);
ok(zonderZaterdag && !betaaldNu(zonderZaterdag, 6, 12) && betaaldNu(zonderZaterdag, 5, 12), 'een zone zonder zaterdag is dan gratis');
ok(!betaaldNu(null, 3, 12) && !betaaldNu({ cent: 0, tijden: [] }, 3, 12), 'zonder zone of tarief nooit betaald');

// ---- kosten ----
ok(kostenCent(centrum, 60) === 500 && kostenCent(centrum, 30) === 250 && kostenCent(centrum, 0) === 0, 'binnenstad: 5,00 per uur naar rato');
ok(kostenCent(schil, 120) === 900 && kostenCent(wijk, 60) === 270, 'schil 4,50 en rand 2,70 per uur');
ok(kostenCent(inloop, 60) === 50 && kostenCent(inloop, 90) === 50 && kostenCent(inloop, 150) === 50 + 270, 'inloopregel: de eerste 90 minuten voor 0,50 en daarna 2,70 per uur', kostenCent(inloop, 150));
ok(kostenCent(dagkaart, 24 * 60) === 1300 && kostenCent(dagkaart, 60) === 270 && kostenCent(dagkaart, 600) === 1300, 'dagkaart: nooit meer dan 13,00 per dag');
ok(maxMinuten(centrum) === 60 && maxMinuten(wijk) === 1440 && maxMinuten(null) === 1440, 'maximale parkeertijd');
const k1 = koopStap(centrum, 1000, 0);
ok(k1 && k1.minuten === 30 && k1.cent === 250 && k1.eind === 1030, 'automaat: eerste stap van 30 minuten');
const k2 = koopStap(centrum, 1000, k1.eind);
ok(k2 && k2.eind === 1060 && k2.cent === 250, 'automaat: tweede stap');
ok(koopStap(centrum, 1000, 1060) === null, 'automaat: niet meer kopen dan de maximale duur (1 uur)');
ok(koopStap(wijk, 1000, 0) !== null && koopStap({ cent: 0 }, 1000) === null && koopStap(null, 0) === null, 'automaat: alleen in een betaalzone');

// ---- de bon ----
const nu = 100 * 1440 + 14 * 60, W = 3; // woensdag 14:00
const b = (o) => beoordeel({ jsDag: W, uur: 14, nu, ...o });
ok(b({ groep: 'betaald', zone: centrum, minuten: 10 }) === null, 'net gestopt: nog geen bon');
ok(b({ groep: 'betaald', zone: centrum, minuten: PAUZE_MIN }) === 'parkeerNaheffingHoog', 'binnenstad zonder betaling: naheffing hoog');
ok(b({ groep: 'betaald', zone: schil, minuten: PAUZE_MIN }) === 'parkeerNaheffingHoog', 'schil zonder betaling: naheffing hoog');
ok(b({ groep: 'betaald', zone: wijk, minuten: PAUZE_MIN }) === 'parkeerNaheffingLaag', 'rand zonder betaling: naheffing laag');
ok(b({ groep: 'betaald', zone: centrum, minuten: PAUZE_MIN, betaaldTot: nu + 30 }) === null, 'betaald tot over een half uur: geen bon');
ok(b({ groep: 'betaald', zone: centrum, minuten: PAUZE_MIN + 5, betaaldTot: nu - 5 }) === 'parkeerNaheffingHoog', 'betaalde tijd verstreken: bon');
ok(b({ groep: 'betaald', zone: centrum, minuten: 61, betaaldTot: nu + 600 }) === 'parkeerNaheffingHoog' && b({ groep: 'betaald', zone: centrum, minuten: 59, betaaldTot: nu + 600 }) === null, 'langer dan de maximale duur (1 uur) mag niet, ook niet betaald');
ok(beoordeel({ groep: 'betaald', zone: wijk, jsDag: W, uur: 7, nu, minuten: 300 }) === null, 'buiten de betaaltijden (voor negen uur): gratis zonder maximale tijd');
ok(beoordeel({ groep: 'betaald', zone: centrum, jsDag: W, uur: 7, nu, minuten: 30 }) === null && beoordeel({ groep: 'betaald', zone: centrum, jsDag: W, uur: 7, nu, minuten: 300 }) === 'parkeerBlauw', 'buiten de betaaltijden geldt in een zone met maximale tijd de blauwe zone (parkeerschijf)');
ok(b({ groep: 'betaald', zone: wijk, minuten: 600 }) === 'parkeerNaheffingLaag' || !betaaldNu(wijk, W, 14), 'wijk met 24 uur maximum: alleen bij niet betalen een bon');
ok(b({ groep: 'invalide', zone: null, minuten: PAUZE_MIN }) === 'parkeerInvalide' && b({ groep: 'invalide', minuten: 5 }) === null, 'invalideplek zonder pas: een uur, dan een boete');
ok(b({ groep: 'laden', minuten: LADEN_MAX_MIN - 1 }) === null && b({ groep: 'laden', minuten: LADEN_MAX_MIN }) === 'parkeerLaden', 'laden en lossen: 20 minuten');
ok(b({ groep: 'vergunning', minuten: PAUZE_MIN }) === 'parkeerVergunning' && b({ groep: 'betaald', zone: vergunning, minuten: PAUZE_MIN }) === 'parkeerVergunning', 'vergunninghouders: boete');
ok(b({ groep: 'laad', minuten: 999 }) === null && b({ groep: 'taxi', minuten: 5 }) === null && b({ groep: 'betaald', zone: null, minuten: 999 }) === null, 'zonder zone of regel: niets');
ok(BON_KINDS.length === 12 && BON_KINDS.every((k) => BON_SOORTEN[k][0] > 0 && /[a-z]/.test(BON_SOORTEN[k][1])), 'elke bon heeft een bedrag en een tekst');
ok(BON_SOORTEN.parkeerNaheffingHoog[0] >= Math.ceil(centrum.cent / 100) && BON_SOORTEN.parkeerNaheffingHoog[0] === Math.ceil((500 + TOESLAG_CENT) / 100), 'naheffing hoog = tarief van een uur plus de toeslag, afgerond', BON_SOORTEN.parkeerNaheffingHoog[0]);
ok(BON_SOORTEN.parkeerNaheffingLaag[0] === Math.ceil((270 + TOESLAG_CENT) / 100), 'naheffing laag = 2,70 plus de toeslag, afgerond');
ok(Math.max(...BON_KINDS.map((k) => BON_SOORTEN[k][0])) <= 50, 'boetes blijven laag (hoogstens 50 euro)');
ok(BENADERD.length >= 5, 'wat benaderd is staat in de code (en in docs/ECHTE-DATA-PARKEREN.md)');

// ---- parkeerterreinen en garages: het uitrijden betaalt ----
const garage = { type: 2, fee: 1, parkRide: false }, pr = { type: 0, fee: 0, parkRide: true }, gratis = { type: 0, fee: 0 }, klein = { type: 0, fee: 1 }, onbekend = { type: 0, fee: 2 };
ok(terreinTarief(garage).soort === 'garage' && terreinTarief(pr).soort === 'pr' && terreinTarief(klein).soort === 'terrein' && terreinTarief(gratis) === null && terreinTarief(onbekend) === null && terreinTarief({ type: 3, fee: 2 }).soort === 'garage' && terreinTarief(null) === null, 'soorten terreinen en hun tarief');
ok(terreinKosten(garage, 61) === 500 && terreinKosten(garage, 10 * 60) === 1800 && terreinKosten(gratis, 120) === 0, 'garage: per begonnen uur, dagmaximum 18 euro');
ok(terreinBon(garage, 61) === 'parkeerTerrein6' && terreinBon(garage, 600) === 'parkeerTerrein18' && terreinBon(klein, 30) === 'parkeerTerrein2' && terreinBon(gratis, 99) === null, 'het bedrag gaat als een van de zes soorten over de lijn');
ok(TERREIN_STAPPEN.every((s) => BON_SOORTEN['parkeerTerrein' + s] && BON_SOORTEN['parkeerTerrein' + s][0] === s), 'elke stap heeft zijn bon');

// terreinen zonder fee-tag: de omgeving beslist (AANNAME)
{
  const open = { type: 0, fee: 2, toegang: 0, prive: false }, prive = { type: 0, fee: 2, toegang: 4, prive: false };
  ok(terreinTarief(open, centrum).soort === 'terrein' && terreinTarief(open, null) === null && terreinTarief(open, { cent: 0 }) === null, 'onbekend terrein: betaald in een betaalzone, anders gratis');
  ok(terreinTarief(prive, centrum) === null && terreinTarief({ ...open, prive: true }, centrum) === null, 'privéterrein of toegang alleen voor vergunning of klanten: nooit betaald');
  ok(terreinBon(open, 61, centrum) === 'parkeerTerrein4' && terreinBon(open, 61, null) === null && terreinTarief({ type: 0, fee: 0 }, centrum) === null, 'fee=no blijft gratis, ook in een betaalzone');
}

// ---- bon via de simulatie: updateParkeerbon met beleid ----
const au = D.PARK.automaten.find((a) => a.zone >= 0 && gem.zones[a.zone].cent === 450 && gem.zones[a.zone].maxMin === 120 && betaaldNu(gem.zones[a.zone], 3, 14)) || D.PARK.automaten[0];
const mkWereld = (uur, dag, extra = {}) => {
  const auto = { id: 1, playerOwned: true, x: au.x + 2, y: au.y + 2, speed: 0, driver: null, road: null };
  return { auto, world: { map: { roadsNear: () => [{ type: 'residential', width: 6, pts: [[0, 0], [1, 0]] }] }, vehicles: [auto], player: { x: au.x + 90, y: au.y }, coopFigures: {}, calendar: { day: dag }, dayNight: { hour: uur }, ...extra } };
};
const wd = (dagVanWeek) => { for (let d = 1; d < 30; d++) if (new Date(Date.UTC(2026, 7, d)).getUTCDay() === dagVanWeek) return d; };
const dagWo = wd(3) + 0; // kalenderdag-nummering van de wereld hoeft hier niet te kloppen: we kiezen een dag met weekdag uit calendar.js
const { weekdayOf } = await import('../game/js/calendar.js');
let woDag = 1; while (weekdayOf(woDag) !== 3) woDag++;
const draai = (w, s, uit, beleid = true) => { for (let t = 0; t < s; t++) { w.dayNight.hour += 1 / 60; updateParkeerbon(1, w, (slot, v, soort) => uit.push([slot, soort || 'parkeerbon']), beleid); } };
{
  const { world } = mkWereld(14, woDag); const uit = [];
  ok(nuMinuten(world) === woDag * 1440 + 14 * 60 && nuMinuten({}) === null, 'nuMinuten: de klok in spelminuten');
  draai(world, PAUZE_MIN - 10, uit); ok(uit.length === 0, 'eerst een uur wachten');
  draai(world, 30, uit);
  ok(uit.length === 1 && /^parkeerNaheffing/.test(uit[0][1]) && uit[0][0] === 0, 'in de binnenstad zonder te betalen: een naheffing voor de eigenaar', JSON.stringify(uit));
  draai(world, 300, uit); ok(uit.length === 1, 'een bon per keer parkeren');
}
{
  const { world, auto } = mkWereld(14, woDag); const uit = []; auto.bon = { betaaldTot: woDag * 1440 + 14 * 60 + 120 };
  draai(world, PAUZE_MIN + 30, uit); ok(uit.length === 0, 'vooraf betaald: geen bon');
}
{
  const { world } = mkWereld(14, woDag); const uit = [];
  draai(world, PAUZE_MIN + 30, uit, false); ok(uit.length === 0, 'met Parkeerbeleid uit: nooit een bon');
}
{
  const { world } = mkWereld(3, woDag); const uit = [];
  draai(world, PAUZE_MIN + 30, uit); ok(uit.length === 0, 'om 3 uur s nachts is parkeren gratis');
}
{
  const { world, auto } = mkWereld(14, woDag); const uit = []; auto.coopBezit = { slot: 2 }; world.coopFigures = { 2: { slot: 2, x: au.x + 200, y: au.y } };
  draai(world, PAUZE_MIN + 30, uit); ok(uit.length === 1 && uit[0][0] === 2 && /^parkeerNaheffing/.test(uit[0][1]), 'een gast krijgt dezelfde naheffing (de host beoordeelt, de gast betaalt zelf)', JSON.stringify(uit));
}
{
  // een gast krijgt wel de vaste boetes: een invalideplek
  const inv = D.PARK.gem.cellen; let plek = null;
  D.forEachPlek(-1e5, -1e5, 1e5, 1e5, (x, y, a, kind) => { if (!plek && D.decodeGroep(kind) === 5) plek = { x, y }; });
  const auto = { id: 2, playerOwned: true, x: plek.x, y: plek.y, speed: 0, driver: null, road: null, coopBezit: { slot: 2 } };
  const world = { map: { roadsNear: () => [{ type: 'residential', width: 6, pts: [[0, 0], [1, 0]] }] }, vehicles: [auto], player: { x: plek.x + 90, y: plek.y }, coopFigures: { 2: { slot: 2, x: plek.x + 200, y: plek.y } }, calendar: { day: woDag }, dayNight: { hour: 14 } };
  const uit = []; draai(world, PAUZE_MIN + 20, uit);
  ok(uit.length === 1 && uit[0][0] === 2 && uit[0][1] === 'parkeerInvalide', 'een gast op een invalideplek betaalt de boete zelf', JSON.stringify(uit));
}
{
  // het uitrijden van een garage met een vergoeding
  const t = D.PARK.terreinen.find((q) => q.type === 2 && q.fee === 1 && q.poly) || D.PARK.terreinen.find((q) => q.type === 2 && q.fee === 1);
  if (t) {
    const [x, y] = t.poly ? [(t.box[0] + t.box[2]) / 2, (t.box[1] + t.box[3]) / 2] : [t.x, t.y];
    const binnen = D.terreinOp(x, y);
    if (binnen && binnen.type === 2 && binnen.fee === 1) {
      const auto = { id: 3, playerOwned: true, x, y, speed: 0, driver: null, road: null };
      const world = { map: { roadsNear: () => [{ type: 'residential', width: 6, pts: [[0, 0], [1, 0]] }] }, vehicles: [auto], player: { x: x + 2, y }, coopFigures: {}, calendar: { day: woDag }, dayNight: { hour: 10 } };
      const uit = []; draai(world, 100, uit); auto.driver = 'speler'; draai(world, 3, uit);
      ok(uit.length === 1 && /^parkeerTerrein/.test(uit[0][1]), 'uitrijden van een betaalde garage: het tarief gaat naar de eigenaar', JSON.stringify(uit));
    } else ok(true, 'garage zonder omtrek overgeslagen');
  } else ok(false, 'er is een betaalde garage in de data');
}

// ---- de kinds gaan achteraan over de lijn, de teksten zijn verzonnen en Nederlands ----
const kinds = O.OFFENCE_KINDS;
ok(kinds.slice(0, 5).join() === 'roodLicht,tegenVerkeer,teHard,zonderKnipper,parkeerbon' && kinds.slice(5).join() === BON_KINDS.join(), 'de bonnen staan achteraan: de bestaande kinds houden hun index');
ok(BON_KINDS.every((k) => O.OFFENCE_FINE[k] === BON_SOORTEN[k][0]), 'OFFENCE_FINE kent elk bedrag');
{
  const msgs = []; const gw = { money: 200, addMessage: (m) => msgs.push(m) };
  ok(O.gastVerkeersboete(gw, 'parkeerNaheffingHoog') === 20 && gw.money === 180 && /Naheffing parkeerbelasting/.test(msgs[0]), 'de eigenaar betaalt de naheffing uit zijn eigen geld');
}
const echt = /\b(q-?park|apcoa|parkmobile|yellowbrick|flitsmeister|easypark|parkline|gemeente groningen op papier)\b/i;
ok(BON_KINDS.every((k) => !echt.test(BON_SOORTEN[k][1])) && BON_KINDS.every((k) => /^[A-Z]/.test(BON_SOORTEN[k][1]) && !/\b(the|please|fine)\b/i.test(BON_SOORTEN[k][1])), 'teksten in het Nederlands en zonder echte merken');
const bron = fs.readFileSync(new URL('../game/js/parkeerbeleid.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../game/js/parkeerbon.js', import.meta.url), 'utf8');
ok(!/Parkmobile|Q-Park|EasyPark|Parkline/i.test(bron), 'geen echte exploitanten in de code');
ok(fs.readFileSync(new URL('../game/js/offences.js', import.meta.url), 'utf8').includes("getSettings().parkeerbeleid !== false"), 'de instelling Parkeerbeleid schakelt het beleid');

console.log(`parkeerbeleid_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
