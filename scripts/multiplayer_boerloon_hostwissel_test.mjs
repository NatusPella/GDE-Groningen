// Samen spelen: de halve strook bij een hostwissel (G11, kwaliteitsronde 0.70, #1460). Een gast ploegt met de trekker van de gastheer op diens akker.
// Per strook (een rij) krijgt hij loon; een halve strook kwam pas bij "klaar". Viel de gastheer weg of droeg hij het spel over, dan was dat stuk weg.
// Nu: de host meldt het open loon aan de gast ('boeropen'); stopt de host netjes (spel stoppen of overdragen), dan betaalt hij het eerst uit; valt hij
// weg, dan boekt de gast het laatst gemelde bedrag zelf in zijn eigen geld. Nooit dubbel, en een gast die weggaat laat niets achter voor de volgende.
// Pure test over het geheugentransport (geen Electron).
//   node scripts/multiplayer_boerloon_hostwissel_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const PC = await import('../game/js/percelen.js');
const B = await import('../game/js/boerderij.js');
const M = await import('../game/js/machines.js');
const WT = await import('../game/js/werktuigen.js');
const Live = await import('../game/js/boerderijlive.js');
const WW = await import('../game/js/boerderijwereld.js');
const N = await import('../game/js/coopnet.js');
const { createLink } = await import('../game/js/net/memtransport.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { akkerRijen } = await import('../game/js/bietenrules.js');
const { registerSaveGame } = await import('../game/js/savehook.js');
registerSaveGame(() => true); // nooit naar echte opslag

let n = 0, fails = 0;
const t = async (naam, f) => { n++; try { await f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 4).join('\n  ')); } };
const nepOpslag = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const INFO = { game: 'GDE', proto: 1, version: '1', tiles: '-', story: 'nieuw' };
const [ex, ey] = wgsToWorld(PC.erfDef(PC.START_ERF).lat, PC.erfDef(PC.START_ERF).lon);
const map = { groundHeightAt: () => 0, buildingsNear: () => [], nearestRoadPoint: (x, y) => ({ x, y }), spawnZ: () => 0 };
const invoer = { axis: () => [0, 0], isDown: () => false, wasPressed: () => false, consume() {} };
const mkWereld = (extra = {}) => ({ map, player: { x: ex + 20, y: ey + 30, angle: 0, character: 'tammo', vx: 0, vy: 0, inVehicle: null }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, vehicles: [], money: 0, wanted: 0, camYaw: 0, time: 0, clock: 8, messages: [], addMessage(m) { this.messages.push(m); }, input: invoer, ...extra });

// Een sessie: de gastheer met zijn boerderij en een trekker met ploeg die de gast (plek 1) bestuurt.
function sessie() {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  const hw = mkWereld({ money: 200000 });
  N.startHost(hw, INFO, { seed: 3 });
  const link = createLink({ latency: 0.02, seed: 11 });
  N.addGuest(hw, link.a);
  const gw = mkWereld();
  N.startClient(gw, link.b, INFO, {});
  let hostLeeft = true;
  const net = (s) => { for (let k = 0; k < 60 * s; k++) { if (hostLeeft) N.tickCoopNet(hw, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); gw.time += 1 / 60; } };
  net(2);
  const koop = (type) => { const r = Live.koopMachineCat(hw, type, PC.START_ERF); assert.ok(r.ok, r.reden); return r.uid; };
  const trek = koop('trekker-klein'), ploeg = koop('ploeg-3');
  Live.zetVeldPositie(PC.START_PERCEEL, { x: ex + 150, y: ey, a: 0.3 });
  for (let i = 0; i < 10; i++) { hw.time += 0.1; WW.updateBoerderijWereld(0.1, hw); }
  const v = hw.vehicles.find((x) => x.farm === trek);
  const rig = WW._staat().rigs.get(trek); rig.werktuig = ploeg; rig.hef = 'omlaag';
  M.vind(Live.getBedrijf(), trek).brandstof = 100;
  v.driver = 'player'; v.coopBestuurder = 1;
  hw.player.x = ex + 20; hw.player.y = ey + 30;  // de gastheer staat op het erf en boert zelf niet
  return { hw, gw, v, net, stopHost: () => { hostLeeft = false; } };
}
// De rijen van het veld als pad; rij(en) = hoeveel rijen de gast rijdt (anderhalf: halverwege de tweede rij stoppen).
function rijdt(s, rijen) {
  const b = Live.getBoerderij(), id = PC.START_PERCEEL;
  const pos = B.veldPositie(b, id), maat = WW.maatVan(id);
  const af = 3.9 / 2 + 0.3 + WT.WERKTUIG.ploeg.achter - 0.3;
  const alle = akkerRijen({ x: pos.x, y: pos.y }, pos.a, { rijen: maat.rijen, len: maat.len });
  const heel = Math.floor(rijen), deel = rijen - heel;
  for (let ri = 0; ri < Math.ceil(rijen); ri++) {
    const r = alle[ri], ang = Math.atan2(r.uy, r.ux);
    const eind = ri < heel ? maat.len + 6 : maat.len * deel;
    for (let l = -6; l <= eind; l += 0.4) {
      s.v.angle = ang; s.v.x = r.ax + r.ux * l + Math.cos(ang) * af; s.v.y = r.ay + r.uy * l + Math.sin(ang) * af; s.v.speed = 4;
      s.hw.time += 0.1; WW.updateBoerderijWereld(0.1, s.hw);
      s.net(0.1);
    }
  }
  s.v.speed = 0;
  s.net(1);
}

await t('de host meldt het open loon van de halve strook aan de gast die hem reed', () => {
  const s = sessie();
  rijdt(s, 1.5);
  const open = WW.openLoon(1);
  assert.ok(open.geld > 0, 'er staat een halve strook open: ' + JSON.stringify(open));
  assert.ok(s.gw.coopBoerOpen && s.gw.coopBoerOpen.geld === open.geld, `de gast weet het: ${JSON.stringify(s.gw.coopBoerOpen)} tegen ${open.geld}`);
  assert.ok(s.gw.money > 0, 'de eerste hele strook is al betaald: ' + s.gw.money);
  N.stopCoopNet(s.gw); N.stopCoopNet(s.hw);
});

let totaalWeg = 0, strook1 = 0;
await t('de gastheer valt weg midden in de tweede strook: de gast boekt de halve strook zelf, één keer', () => {
  const s = sessie();
  rijdt(s, 1.5);
  strook1 = s.gw.money;
  const open = s.gw.coopBoerOpen.geld;
  s.stopHost();                                 // geen bericht meer van de host (proces weg)
  N.stopCoopNet(s.gw);                          // de overname (coophostwisselnet startZoek) laat de oude sessie zo los
  assert.ok(s.gw.money >= strook1 + open - 1, `de halve strook is van de gast: ${s.gw.money} na ${strook1} + ${open}`);
  assert.ok(s.gw.messages.some((m) => /laatste stuk akkerwerk is uitbetaald/.test(m)), 'de gast leest waarom: ' + s.gw.messages.slice(-3).join(' | '));
  totaalWeg = s.gw.money;
  const nog = s.gw.money;
  assert.equal(N.boerOpenZelf(s.gw), 0, 'een tweede keer is er niets meer open');
  assert.equal(s.gw.money, nog);
});

await t('de gastheer stopt netjes (spel stoppen of overdragen): hij betaalt de halve strook eerst uit, de gast boekt niets dubbel', () => {
  const s = sessie();
  rijdt(s, 1.5);
  assert.equal(s.gw.money, strook1, 'dezelfde rit, dezelfde eerste strook');
  N.stopCoopNet(s.hw);                          // betaalt open loon uit en zegt 'weg'
  s.net(1);
  assert.equal(s.gw.coopNet, null, 'de gast hoorde het einde');
  assert.equal(s.gw.money, totaalWeg, `dezelfde som als bij wegvallen: ${s.gw.money} tegen ${totaalWeg}`);
  assert.ok(!s.gw.messages.some((m) => /laatste stuk akkerwerk/.test(m)), 'geen tweede boeking door de gast zelf');
  assert.equal(WW.openLoon(1).geld, 0, 'bij de host staat niets meer open');
});

await t('de halve strook telt mee met het hele veld: samen precies het loonwerk van de klus', () => {
  const s = sessie();
  const id = PC.START_PERCEEL, maat = WW.maatVan(id);
  rijdt(s, 1.5);
  const deel1 = s.gw.money + s.gw.coopBoerOpen.geld;
  rijdt(s, 0);                                  // niets
  assert.ok(deel1 > 0);
  // de verwachting: anderhalve rij van de klus, met dezelfde loonfactor van de gast
  const ruw = M.loonwerkKosten('ploegen', PC.perceelDef(id).ha) * 1.5 / maat.rijen / WT.KLAAR_AANDEEL;
  assert.ok(Math.abs(deel1 - ruw) <= Math.max(3, ruw * 0.15), `anderhalve rij: ${deel1} tegen ongeveer ${Math.round(ruw)}`);
  N.stopCoopNet(s.gw); N.stopCoopNet(s.hw);
});

await t('een gast die zelf weggaat neemt zijn halve strook mee; de volgende speler op plek 1 erft hem niet', () => {
  const s = sessie();
  rijdt(s, 1.5);
  const voor = s.gw.money, open = s.gw.coopBoerOpen.geld;
  N.stopCoopNet(s.gw);
  s.net(2);
  assert.ok(s.gw.money >= voor + open - 1, 'de gast boekte zijn stuk');
  assert.equal(WW.openLoon(1).geld, 0, 'bij de host is plek 1 vergeten');
  // een nieuwe gast op plek 1 krijgt bij het netjes stoppen niets van de vorige
  const link = createLink({ latency: 0.02, seed: 21 });
  N.addGuest(s.hw, link.a);
  const g2 = mkWereld(); N.startClient(g2, link.b, INFO, {});
  for (let k = 0; k < 120; k++) { N.tickCoopNet(s.hw, 1 / 60); N.tickCoopNet(g2, 1 / 60); link.advance(1 / 60); }
  N.stopCoopNet(s.hw);
  for (let k = 0; k < 60; k++) { if (g2.coopNet) N.tickCoopNet(g2, 1 / 60); link.advance(1 / 60); }
  assert.equal(g2.money, 0, 'de nieuwe gast kreeg niets van het werk van de vorige');
});

await t('een oude of vreemde melding: alleen de host meldt, geen negatief bedrag, 0 maakt leeg', () => {
  const gw = mkWereld();
  assert.equal(N.handleEvent(gw, { k: 'boeropen', geld: 50, xp: 2 }, 0), false, 'zonder sessie niets');
  const s = sessie();
  assert.equal(N.handleEvent(s.gw, { k: 'boeropen', geld: -5 }, 0), false);
  assert.equal(N.handleEvent(s.gw, { k: 'boeropen', geld: 40, xp: 2 }, 0), true);
  assert.deepEqual(s.gw.coopBoerOpen, { geld: 40, xp: 2 });
  assert.equal(N.handleEvent(s.gw, { k: 'boeropen', geld: 0 }, 0), true);
  assert.equal(s.gw.coopBoerOpen, null);
  assert.equal(N.handleEvent(s.hw, { k: 'boeropen', geld: 40 }, 1), false, 'een gast kan de host niets melden');
  N.stopCoopNet(s.gw); N.stopCoopNet(s.hw);
});

console.log(`multiplayer_boerloon_hostwissel_test: ${n - fails}/${n} ${fails ? "MISLUKT" : "ok"}`);
process.exit(fails ? 1 : 0);
