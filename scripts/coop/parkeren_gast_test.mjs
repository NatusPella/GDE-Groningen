// Samen spelen (#1460): een gast koopt parkeertijd bij een Parkeerpaal. De host beoordeelt met de plek van de gast en het voertuig van die gast
// (v.coopBezit.slot), zet het betaalde stuk op dat voertuig en antwoordt; de gast betaalt zelf, pas bij 'ok'.
//   node scripts/coop/parkeren_gast_test.mjs
import '../node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
const { maakSessie } = await import('../lib/coopsessie.mjs');
const lees = (p) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(p, import.meta.url))).toString('utf8'));
const D = await import('../../game/js/parkeerdata.js');
const { parkeerVraag, parkeerHost, parkeerAntwoord, PARKEER_EMMER_S } = await import('../../game/js/multiplayerparkeren.js');
const { beoordeel, betaaldNu } = await import('../../game/js/parkeerbeleid.js');
const { weekdayOf } = await import('../../game/js/calendar.js');
D.initParkeerdata(lees('../../game/data/parkeren_groningen.json.gz'), lees('../../game/data/parkeren_osm.json.gz'), null);
let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };

const paal = D.PARK.automaten.find((a) => a.zone >= 0 && D.PARK.zones[a.zone].cent === 450 && D.PARK.zones[a.zone].maxMin === 120 && betaaldNu(D.PARK.zones[a.zone], 3, 14));
let woDag = 1; while (weekdayOf(woDag) !== 3) woDag++;
const mkHost = (uur = 14) => {
  const auto = { id: 7, playerOwned: true, x: paal.x + 3, y: paal.y, speed: 0, driver: null, coopBezit: { slot: 2 } };
  const world = { time: 10, vehicles: [auto], calendar: { day: woDag }, dayNight: { hour: uur } };
  return { world, auto };
};
const stuur = (log) => (slot, b) => log.push([slot, b]);

t('het verzoek: geld als geheel getal, begrensd', () => {
  assert.deepEqual(parkeerVraag(12.9), { k: 'parkeerbetaal', g: 12 });
  assert.equal(parkeerVraag(-5).g, 0);
  assert.equal(parkeerVraag('x').g, 0);
});
t('de host zet het betaalde stuk op het voertuig van de gast en antwoordt ok', () => {
  const { world, auto } = mkHost(), log = [];
  const a = parkeerHost(world, 2, parkeerVraag(50), { lichaam: { x: paal.x + 1, y: paal.y }, stuur: stuur(log) });
  assert.equal(a.w, 'ok'); assert.equal(a.m, 30); assert.ok(a.c > 0);
  assert.equal(log.length, 1); assert.equal(log[0][0], 2);
  const nu = woDag * 1440 + 14 * 60;
  assert.equal(auto.bon.betaaldTot, nu + 30);
  // het betaalde stuk telt voor de bon: na een uur geen naheffing zolang betaald (30 minuten) niet verlopen is
  assert.equal(beoordeel({ groep: 'betaald', zone: D.PARK.zones[paal.zone], jsDag: 3, uur: 14, minuten: 60, betaaldTot: auto.bon.betaaldTot, nu: nu + 20 }), null);
});
t('de gast betaalt zelf, pas bij ok, en niet meer dan hij heeft', () => {
  const w = { money: 100, msgs: [], addMessage(m) { this.msgs.push(m); } };
  assert.equal(parkeerAntwoord(w, { k: 'parkeerant', w: 'ok', c: 225, m: 30 }).gedaan, true);
  assert.equal(w.money, 97.75); assert.match(w.msgs[0], /30 minuten erbij/);
  const arm = { money: 1, msgs: [], addMessage(m) { this.msgs.push(m); } };
  parkeerAntwoord(arm, { k: 'parkeerant', w: 'ok', c: 225, m: 30 }); assert.equal(arm.money, 0);
  const w2 = { money: 100, msgs: [], addMessage(m) { this.msgs.push(m); } };
  for (const why of ['geenauto', 'arm', 'gratis', 'max', 'ver', 'uit']) { parkeerAntwoord(w2, { k: 'parkeerant', w: why, c: 225, m: 0 }); assert.equal(w2.money, 100, 'geen betaling bij ' + why); }
  assert.equal(w2.msgs.length, 6);
  assert.equal(parkeerAntwoord(w2, { w: 'onzin' }).gedaan, false);
});
t('de host weigert: geen auto van deze gast, te ver van de paal, gratis uur, te weinig geld, maximale tijd, instelling uit', () => {
  const log = [];
  let { world, auto } = mkHost();
  assert.equal(parkeerHost(world, 3, parkeerVraag(50), { lichaam: { x: paal.x, y: paal.y }, stuur: stuur(log) }).w, 'geenauto'); // het voertuig is van slot 2
  ({ world } = mkHost()); world.time = 99;
  assert.equal(parkeerHost(world, 2, parkeerVraag(50), { lichaam: { x: paal.x + 40, y: paal.y }, stuur: stuur(log) }).w, 'ver');
  ({ world } = mkHost(3));
  assert.equal(parkeerHost(world, 2, parkeerVraag(50), { lichaam: { x: paal.x, y: paal.y }, stuur: stuur(log) }).w, 'gratis');
  ({ world } = mkHost());
  assert.equal(parkeerHost(world, 2, parkeerVraag(1), { lichaam: { x: paal.x, y: paal.y }, stuur: stuur(log) }).w, 'arm');
  ({ world, auto } = mkHost()); auto.bon = { betaaldTot: woDag * 1440 + 14 * 60 + 500 };
  assert.equal(parkeerHost(world, 2, parkeerVraag(50), { lichaam: { x: paal.x, y: paal.y }, stuur: stuur(log) }).w, 'max');
  ({ world } = mkHost());
  assert.equal(parkeerHost(world, 2, parkeerVraag(50), { lichaam: { x: paal.x, y: paal.y }, beleid: false, stuur: stuur(log) }).w, 'uit');
  assert.equal(parkeerHost(world, 0, parkeerVraag(50), { lichaam: { x: 0, y: 0 }, stuur: stuur(log) }), null, 'de host zelf (slot 0) is geen gast');
});
t('een gast kan niet spammen: hoogstens een antwoord per emmer', () => {
  const { world } = mkHost(), log = [];
  parkeerHost(world, 2, parkeerVraag(50), { lichaam: { x: paal.x, y: paal.y }, stuur: stuur(log) });
  assert.equal(parkeerHost(world, 2, parkeerVraag(50), { lichaam: { x: paal.x, y: paal.y }, stuur: stuur(log) }), null);
  world.time += PARKEER_EMMER_S + 0.1;
  assert.ok(parkeerHost(world, 2, parkeerVraag(50), { lichaam: { x: paal.x, y: paal.y }, stuur: stuur(log) }));
});
t('de bedrading: een echte gast koopt parkeertijd bij een echte host en betaalt zelf (#1298)', () => {
  const s = maakSessie({ extraHost: { calendar: { day: woDag }, dayNight: { hour: 14 }, vehicles: [] } });
  const gast = s.gasten[0], slot = gast.slot;
  const auto = { id: 7, playerOwned: true, x: paal.x + 3, y: paal.y, speed: 0, driver: null, coopBezit: { slot }, model: {} };
  s.host.vehicles.push(auto);
  const fig = s.host.coopFigures[slot]; fig.x = paal.x; fig.y = paal.y; fig.wacht = false; fig.input = null;
  assert.equal(gast.wereld.coopParkeerStuur(50), true);
  s.tik(20);
  assert.ok(auto.bon && auto.bon.betaaldTot > 0, 'de host zet het betaalde stuk op zijn voertuig');
  assert.ok(gast.wereld.money < 100, 'de gast betaalt: ' + gast.wereld.money);
  assert.equal(s.host.money, 500, 'wie het spel opende betaalt niets');
  const tab = JSON.parse(fs.readFileSync(new URL('./berichten_tabel.json', import.meta.url), 'utf8'));
  assert.equal(tab.parkeerbetaal.bewaking, 'host'); assert.equal(tab.parkeerant.bewaking, 'gast');
  const keten = fs.readFileSync(new URL('../../game/js/coopgastlokaal.js', import.meta.url), 'utf8');
  assert.ok(keten.includes("mag('parkeerpaal') && tryParkeerpaalInteract(world)"));
});
if (!process.exitCode) console.log(`parkeren_gast_test: ${n}/${n} ok`);

// de parkeerwacht van de host bij de gast (#1741)
{
  const { wachtStuurTik, wachtOntvang, wachtenVanHost } = await import('../../game/js/multiplayerparkeren.js');
  const uit = [];
  const host = { coopWachtStuur: (b) => { uit.push(JSON.parse(JSON.stringify(b))); return true; }, parkeerwachten: [{ x: 1.26, y: 2, angle: 0.5, fase: 'schrijf', sp: 0 }] };
  wachtStuurTik(host, 0.1); assert.equal(uit.length, 0, 'niet elk beeld');
  wachtStuurTik(host, 0.15); assert.equal(uit.length, 1);
  const gast = { time: 10 };
  wachtOntvang(gast, uit[0]);
  const eerste = wachtenVanHost(gast)[0];
  assert.equal(eerste.x, 1.3); assert.equal(eerste.fase, 'schrijf');
  wachtOntvang(gast, uit[0]); assert.equal(wachtenVanHost(gast)[0], eerste, 'dezelfde figuur blijft');
  gast.time = 12; assert.equal(wachtenVanHost(gast).length, 0, 'zonder bericht verdwijnt hij');
  host.parkeerwachten = []; wachtStuurTik(host, 0.3); wachtStuurTik(host, 0.3);
  assert.equal(uit.length, 2, 'een keer een lege lijst');
  console.log('parkeren_gast_test: parkeerwacht ok');
}
