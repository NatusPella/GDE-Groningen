// Samen spelen (#1460, #429): alle E-routes van een gast naast elkaar, per staat (te voet, fiets, auto, boot, heli, passagier, trein).
// Spelersfeedback: "gasten kregen soms een cutscene te zien als ze op E klikten om van hun fiets af te stappen".
// Regel: uitstappen wint altijd van een scène-trigger (wedstrijd, opdracht, bijbaan). Dit bewijst drie dingen:
//   1. de tabel (gastinteractie.js): in elk voertuig staat geen enkele startroute open zonder uitzondering;
//   2. de bron (coopgastlokaal.js): elke route in de keten vraagt eerst de tabel, in de volgorde van de prioriteit;
//   3. het gedrag: een gast in een voertuig van de gastheer, bij een wedstrijdstart en een opdrachtstart, stapt uit en
//      stuurt geen verzoek (geen 'wedgast', geen opdrachtverzoek) naar de gastheer.
//   node scripts/gastinteractie_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const ECHT = /^gde-(save-v1|settings|prestaties-v1)(-|$)/;
const opslag = new Map(), geblokkeerd = [];
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k) => { if (!ECHT.test(k)) return opslag.get(k) ?? null; geblokkeerd.push(k); return null; },
  setItem: (k, v) => { if (ECHT.test(k)) { geblokkeerd.push('schrijf ' + k); return; } opslag.set(k, String(v)); },
  removeItem: (k) => { if (ECHT.test(k)) { geblokkeerd.push('wis ' + k); return; } opslag.delete(k); },
  clear: () => opslag.clear(),
} });

const G = await import('../game/js/gastinteractie.js');
let n = 0;
const t = async (naam, f) => { await f(); n++; console.log(`  ok  ${naam}`); };

// ---------------------------------------------------------------- 1. de tabel
await t('elke route heeft een unieke id en prioriteit, en bestaat in de keten van coopgastlokaal.js', () => {
  const ids = G.GAST_ROUTES.map((r) => r.id), prios = G.GAST_ROUTES.map((r) => r.prio);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(prios).size, prios.length, 'geen twee routes met dezelfde prioriteit');
  const bron = fs.readFileSync(new URL('../game/js/coopgastlokaal.js', import.meta.url), 'utf8');
  const keten = bron.slice(bron.indexOf('export function updateGastLokaal'));
  let vorige = -1;
  for (const r of [...G.GAST_ROUTES].sort((a, b) => a.prio - b.prio)) {
    const i = keten.indexOf(`mag('${r.id}'`);
    assert.ok(i >= 0, `route ${r.id} staat niet in de keten van updateGastLokaal (mag('${r.id}'...))`);
    assert.ok(i > vorige, `route ${r.id} staat in de keten voor een route met een lagere prioriteit`);
    vorige = i;
  }
});
await t('in een voertuig staat geen enkele verzoek- of startroute open zonder uitzondering; uitstappen wel', () => {
  for (const s of G.STATEN.filter((x) => x !== 'voet')) {
    const open = G.routesInStaat(s).map((r) => r.id);
    assert.ok(open.includes('uitstappen'), `${s}: uitstappen moet openstaan`);
    for (const r of G.routesInStaat(s)) assert.ok(!['verzoek', 'lokaal'].includes(r.soort) || r.id === 'wrakduik' && s === 'boot', `${s}: route ${r.id} (${r.soort}) staat open in een voertuig`);
    assert.ok(!open.includes('instappen'), `${s}: instappen kan niet vanuit een voertuig`);
    assert.ok(!open.includes('missie') && !open.includes('wedstrijd') && !open.includes('bijbaan'), `${s}: een scène-trigger staat open`);
  }
});
await t('te voet staat uitstappen dicht en instappen open; een onbekende route mag nooit', () => {
  const open = G.routesInStaat('voet').map((r) => r.id);
  assert.ok(!open.includes('uitstappen'));
  assert.ok(open.includes('instappen') && open.includes('missie') && open.includes('wedstrijd'));
  assert.equal(G.gastRouteMag('bestaat-niet', 'voet'), false);
});
await t('uitstappen heeft een hogere prioriteit dan alle scène-triggers die in een voertuig met een uitzondering openstaan', () => {
  const st = G.gastRoute('uitstappen').prio;
  for (const id of ['wedstrijd', 'bijbaan']) assert.ok(G.gastRouteMag(id, 'heli', true), `${id}: met de haak of de hulp van de gastheer mag het in een voertuig`);
  assert.ok(!G.gastRouteMag('wedstrijd', 'auto', false) && !G.gastRouteMag('bijbaan', 'fiets', false));
  assert.ok(st > G.gastRoute('missie').prio, 'de volgorde van de keten: de voertuigroutes met een uitzondering gaan voor uitstappen, de rest is dicht');
});
await t('gastStaat leest het snapshot: voet, fiets, auto, boot, heli, passagier en trein', () => {
  assert.equal(G.gastStaat({ coopInVoertuig: false }), 'voet');
  assert.equal(G.gastStaat({ coopInVoertuig: true, coopBestuurder: true }, 'fiets'), 'fiets');
  assert.equal(G.gastStaat({ coopInVoertuig: true, coopBestuurder: true }, 'scooter'), 'fiets');
  assert.equal(G.gastStaat({ coopInVoertuig: true, coopBestuurder: true }, 'bakkie'), 'auto');
  assert.equal(G.gastStaat({ coopInVoertuig: true, coopBestuurder: true }, 'boot'), 'boot');
  assert.equal(G.gastStaat({ coopInVoertuig: true, coopBestuurder: true }, 'heli'), 'heli');
  assert.equal(G.gastStaat({ coopInVoertuig: true, coopBestuurder: false }, 'auto'), 'passagier');
  assert.equal(G.gastStaat({ coopInVoertuig: true, coopTrein: { aan: true } }), 'trein');
  assert.equal(G.gastVoertuigSoort({ coopZitId: 7, coopHost: { voertuigen: [{ id: 7, soort: 'fiets' }] } }), 'fiets');
});

// ---------------------------------------------------------------- 2. de hostkant: elke E-route die E verbruikt heeft een voertuigcheck
await t('hostkant: elke E-route bewaakt dat E in een voertuig uitstappen blijft (voertuigcheck in de dichtbij-functie)', () => {
  for (const r of G.HOST_ROUTES) {
    const bron = fs.readFileSync(new URL(`../game/js/${r.bestand}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const m = bron.match(new RegExp(`(?:export )?function ${r.fn}\\(`));
    assert.ok(m, `${r.id}: functie ${r.fn} staat niet in ${r.bestand}`);
    const van = m.index, tot = bron.indexOf('\n}\n', van);
    const body = bron.slice(van, tot < 0 ? van + 3000 : tot);
    assert.match(body, /inVehicle|inVeh\b/, `${r.id}: ${r.fn} in ${r.bestand} heeft geen voertuigcheck: E in een voertuig wordt hier verbruikt in plaats van uitstappen`);
  }
});

// ---------------------------------------------------------------- 3. het gedrag, met een echte gastheer en een echte gast
const { createLink } = await import('../game/js/net/memtransport.js');
const N = await import('../game/js/coopnet.js');
const { Player } = await import('../game/js/player.js');
const { Vehicle, TRAFFIC_MODELS, findEnterableVehicle } = await import('../game/js/vehicle.js');
const { updateGastLokaal } = await import('../game/js/coopgastlokaal.js');
const { reportCrime } = await import('../game/js/crime.js');
const { KRAAK_S } = await import('../game/js/autoslot.js');
const CB = await import('../game/js/coopbestuur.js');
const { registerMissionQueries } = await import('../game/js/missionquery.js');
const { registreerWedstrijd, zetWedGastHaken } = await import('../game/js/multiplayerwedstrijd.js');

CB.zetBestuurHaken({
  misdaad: (w, slot, kind) => reportCrime(w, kind, { dader: slot }),
  vind: findEnterableVehicle, vindProp: null, rijProp: null, trekUit: null,
  enter: (l, v, w) => Player.prototype.enterVehicle.call(l, v, w),
  exit: (l, map, w, th) => Player.prototype.exitVehicle.call(l, map, w, th),
  drive: (l, dt, inv, map, w) => Player.prototype.driveVehicle.call(l, dt, inv, map, w),
  stap: (l, v, map, uit) => Player.prototype.stapNaastDeur.call(l, v, map, uit),
});
const kaart = () => ({ buildingsNear: () => [], roadsNear: () => [], greenNear: () => [], treesNear: () => [], waterNear: () => [], isOnBridge: () => false, onCarriageway: () => false, groundHeightAt: () => 0 });
const sedan = (x, y, angle = 0.4) => new Vehicle(x, y, angle, TRAFFIC_MODELS().find((m) => m.name === 'sedan'));
const wereld = (map, x, y) => ({ player: new Player(x, y), companion: null, coop: { local: true }, vehicles: [], pedestrians: [], map, money: 0, wanted: 0, clock: 9, camYaw: 0, time: 0, paused: false, audioEvents: [], messages: [], addMessage(m) { this.messages.push(m); }, coopMeld() {} });
function gast(map) {
  const w = wereld(map, 0, 0), toetsen = new Set();
  w.input = { axis: () => [0, 0], isDown: (k) => toetsen.has(k), wasPressed: (k) => toetsen.has(k), consume: (k) => toetsen.delete(k), lookActive: () => false, mouse: { dx: 0, dy: 0 } };
  w.toetsen = toetsen;
  return w;
}
// Een gastheer met `gasten` gasten (elk een eigen scherm en een eigen link over het testtransport); s.gw is de eerste gast.
function sessie({ gasten = 1, water = false } = {}) {
  const map = water ? kaartMetWater() : kaart(), hw = wereld(map, 10, 10);
  const info = N.handshakeInfo({ tiles: 'test', story: 'oud' });
  N.startHost(hw, info, { seed: 5 });
  const gws = [], links = [];
  for (let g = 0; g < gasten; g++) {
    const gw = gast(map), link = createLink({ latency: 0.03, jitter: 0.01, seed: 11 + g });
    N.addGuest(hw, link.a);
    N.startClient(gw, link.b, info, {});
    gws.push(gw); links.push(link);
  }
  const s = { hw, gw: gws[0], gws, verzoeken: gws.map(() => []) };
  s.step = (secs) => { for (let k = 0; k < Math.round(60 * secs); k++) { N.tickCoopNet(hw, 1 / 60); for (const gw of gws) if (gw.coopNet) N.tickCoopNet(gw, 1 / 60); for (const l of links) l.advance(1 / 60); hw.time += 1 / 60; for (const gw of gws) gw.time += 1 / 60; } };
  s.druk = (k = 'e', g = 0) => { const gw = gws[g]; gw.toetsen.add(k); try { return updateGastLokaal(gw, 1 / 60); } finally { gw.toetsen.delete(k); } };
  for (let k = 0; k < 480 && !gws.every((gw, g) => gw.coopNet && gw.coopNet.session.slot === g + 1); k++) s.step(1 / 60);
  gws.forEach((gw, g) => { const sess = gw.coopNet.session, orig = sess.sendEvent.bind(sess); sess.sendEvent = (ev) => { s.verzoeken[g].push(ev); return orig(ev); }; });
  return s;
}
const WATER = { pts: [[-600, -600], [600, -600], [600, 600], [-600, 600]] };
const kaartMetWater = () => ({ ...kaart(), escapeBuilding: (x, y) => [x, y], water: [WATER], waterNear: () => [WATER] });

// pas na alle imports (anders gaan modules DOM-tekenen bij het laden): een minimale document-stub: een wedstrijdscherm (coopwedstrijd3d.js) hangt een element aan de HUD
if (!globalThis.document || !globalThis.document.body) {
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, remove() {}, setAttribute() {}, addEventListener() {}, querySelector: () => null, children: [] });
  globalThis.document = { ...(globalThis.document || {}), body: el(), getElementById: () => null, createElement: el, addEventListener() {}, querySelector: () => null };
}

const BOOT = (await import('../game/js/boattypes.js')).BOAT_KINDS;
const VOERTUIGEN = {
  auto: { maak: (x, y) => { const v = sedan(x, y); v.parked = true; return v; }, soort: 'auto' },
  fiets: { maak: (x, y) => { const v = new Vehicle(x, y, 0.4, { name: 'bike', len: 1.75, wid: 0.5, maxSpeed: 6.2, accel: 3.2, brake: 6, turnRate: 4.6 }); v.isBike = true; return v; }, soort: 'fiets' },
  boot: { maak: (x, y) => { const v = new Vehicle(x, y, 0, BOOT.sloep); v.isBoat = true; return v; }, soort: 'boot', water: true },
};
async function proef(staatNaam, { gasten = 1 } = {}) {
  const def = VOERTUIGEN[staatNaam];
  const s = sessie({ gasten, water: !!def.water });
  const f = s.hw.coopFigures[1], v = def.maak(f.x + 1.6, f.y);
  s.hw.vehicles.push(v); s.step(0.3);
  // in een voertuig van de gastheer (de gast bestuurt het), vlak bij een wedstrijdstart en bij het startpunt van zijn eigen opdracht
  s.druk('e'); s.step(KRAAK_S + 0.2); if (f.inVeh !== v) { s.druk('e'); } s.step(0.6);
  assert.equal(f.inVeh, v, `${staatNaam}: de gast zit in het voertuig`);
  s.step(0.6);
  assert.equal(s.gw.coopInVoertuig, true, `${staatNaam}: de gast ziet dat hij zit`);
  assert.equal(G.gastStaat(s.gw, G.gastVoertuigSoort(s.gw)), staatNaam, `${staatNaam}: de staat volgens het snapshot`);
  registreerWedstrijd('testwed', { naam: 'Testrace' });
  zetWedGastHaken('testwed', { dichtbij: () => true });
  registerMissionQueries({ getMissionList: () => [{ status: 'volgende', index: 3, label: 'Testopdracht', start: { x: s.gw.player.x, y: s.gw.player.y } }] });
  s.verzoeken.forEach((l) => { l.length = 0; });
  v.speed = 0; s.step(N.INSTAP_DEMPING_S + 0.5); // een E vlak na het instappen is de herhaalde instap-E (F3u)
  s.druk('e'); s.step(0.5);
  const scene = (l) => l.filter((e) => e && (e.k === 'wedgast' || /opdracht|missie|verzoek/i.test(String(e.k))));
  assert.deepEqual(scene(s.verzoeken[0]), [], `${staatNaam}: E in het voertuig bij een startpunt stuurt geen scène-verzoek (kreeg ${JSON.stringify(s.verzoeken[0])})`);
  assert.equal(f.inVeh, null, `${staatNaam}: de gast is uitgestapt`);
  // controle: te voet op dezelfde plek is E wel een verzoek (anders bewijst de lege lijst hierboven niets)
  s.verzoeken[0].length = 0; s.step(N.INSTAP_DEMPING_S + 0.5); s.druk('e'); s.step(0.2);
  assert.ok(s.verzoeken[0].some((e) => e && e.k === 'wedgast'), `${staatNaam}: te voet bij het startpunt is E wel een verzoek (kreeg ${JSON.stringify(s.verzoeken[0])})`);
  if (gasten > 1) { // de tweede gast staat al die tijd te voet bij hetzelfde startpunt: zijn verzoek is van hem, de uitstap van de eerste veranderde niets
    assert.equal(s.hw.coopFigures[2].inVeh || null, null, `${staatNaam}: de tweede gast zit nergens in`);
    const nm = s.gws[1].messages.length; s.druk('e', 1); s.step(0.3);
    // de eerste gast heeft hierboven zijn wedstrijd aangevraagd: de uitnodiging staat open, dus de tweede gast krijgt 'bezig' in plaats van een nieuw verzoek; in elk geval pakt zijn E de route te voet (verzoek of melding) en stapt hij nergens uit
    assert.ok(s.verzoeken[1].some((e) => e && e.k === 'wedgast') || s.gws[1].messages.length > nm, `${staatNaam}: de tweede gast, te voet, neemt de startroute (kreeg ${JSON.stringify(s.verzoeken[1])})`);
  }
  zetWedGastHaken('testwed', {});
  registerMissionQueries({ getMissionList: () => [] });
  return s;
}
for (const soort of ['auto', 'fiets', 'boot']) {
  await t(`host + 2 gasten: een gast op een ${soort} die E drukt bij een wedstrijdstart en een opdrachtstart stapt uit (geen verzoek, geen filmpje); de gast te voet vraagt wel`, async () => { await proef(soort, { gasten: 2 }); });
}
await t('geen echte opslag aangeraakt', () => { assert.deepEqual(geblokkeerd.filter((k) => /^(schrijf|wis) /.test(k)), [], 'nooit naar de echte save, instellingen of prestaties geschreven'); });
console.log(`gastinteractie_test: ${n} gedekt`);
process.exit(0);
