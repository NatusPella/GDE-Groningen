// Samen spelen (#1560): een gast koopt een voertuig en een wapen voor zijn eigen bezit, in een echte sessie (coopnet.js, hub, geheugentransport):
// het voertuig staat in zijn eigen garage, de host zet een kopie bij hem neer, de anderen zien hem, en verkopen haalt de kopie weer weg.
// De host krijgt niets in zijn eigen opslag of collectie. Zonder Electron.
//   node scripts/coop/gastbezit_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
const { createLink } = await import('../../game/js/net/memtransport.js'); // dynamisch: eerst de three.js-nep (node3d.mjs), dan de spelmodules
const N = await import('../../game/js/coopnet.js');
const { zetDeelHaken } = await import('../../game/js/coopbezit.js');
const SH = await import('../../game/js/shops.js');
const { VEHICLE_STOCK } = await import('../../game/js/shopdata.js');
const { eigenSpec, verkoopVoertuig } = await import('../../game/js/ownedvehicles.js');

const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => ({ wasPressed: () => false, isDown: () => false, axis: () => [0, 0] });
const mk = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, calendar: { day: 3 }, messages: [], vehicles: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });
let n = 0; const t = async (naam, f) => { await f(); n++; console.log('ok  ' + naam); };

zetDeelHaken({
  spec: (key) => eigenSpec(key),
  plek: () => ({ x: 20, y: 30, angle: 0.5 }),
  maak: (world, g, x, y, angle) => { const v = { x, y, angle, model: { ...g.spec.model, color: g.color }, color: g.color, upgrades: g.upgrades, health: g.health, dentLog: [], flat: false }; world.vehicles.push(v); return v; },
});

const hw = mk(); N.startHost(hw, INFO, { seed: 5, max: 4 });
const link = createLink({ latency: 0.02, jitter: 0, seed: 3 });
N.addGuest(hw, link.a);
const gw = mk({ money: 500000, player: { x: 50, y: 60, angle: 0, character: 'anita', vx: 0, vy: 0 } });
N.startClient(gw, link.b, INFO, {});
const tik = (s) => { for (let i = 0; i < Math.round(60 * s); i++) { for (const w of [hw, gw]) { N.tickCoopNet(w, 1 / 60); w.time += 1 / 60; } link.advance(1 / 60); } };
tik(3);
hw.coopFigures = hw.coopFigures || {};

const [key, spec] = Object.entries(VEHICLE_STOCK).find(([, sp]) => sp.shop === 'auto' && !sp.unlock && sp.price > 0);
const winkel = { id: 'test-auto', type: 'auto', name: 'Ome Harm', x: 50, y: 60, tagline: '' };
const item = () => SH.vehicleSections(gw, 'auto', winkel).flatMap((s) => s.items).find((i) => i.id === 'v-' + key);

await t('een gast koopt een auto: eigen geld, eigen garage, geen auto in zijn eigen wereld', async () => {
  assert.equal(gw.coopRole === 'client' || gw.coopNet.role === 'client', true);
  gw.coopRole = 'client';
  const voor = gw.money;
  const tekst = item().buy();
  assert.ok(typeof tekst === 'string' && /van jou/i.test(tekst), 'melding: ' + tekst);
  assert.ok(gw.money < voor, 'hij betaalt uit zijn eigen geld');
  assert.ok(SH.getOwnedEntries().some((o) => o.key === key), 'in zijn eigen garage');
  assert.equal(gw.vehicles.length, 0, 'niets in zijn eigen wereld');
});
await t('de host zet een kopie bij hem neer en haalt hem weg als hij hem verkoopt', async () => {
  tik(1);
  const kopie = hw.vehicles.find((v) => v.coopBezit);
  assert.ok(kopie, 'kopie bij de host');
  assert.equal(kopie.coopBezit.id, key);
  assert.equal(SH.getOwnedEntries().some((o) => o.key === key && o.v), false, 'de kopie hoort niet bij zijn eigen collectie als eigen wereldvoertuig');
  const voor = gw.money;
  const r = verkoopVoertuig(gw, key);
  assert.ok(r.ok, JSON.stringify(r));
  assert.ok(gw.money > voor, 'geld erbij');
  tik(1);
  assert.equal(hw.vehicles.some((v) => v.coopBezit), false, 'de kopie is uit de sessie');
  assert.equal(SH.getOwnedEntries().some((o) => o.key === key), false, 'weg uit zijn garage');
});
await t('een wapen kopen kan een gast: eigen geld, eigen voorraad', async () => {
  const voor = gw.money; gw.ammo = gw.ammo || {}; gw.armor = 0;
  const secs = SH.weaponSections(gw);
  const vest = secs.flatMap((s) => s.items).find((i) => /^armor-50/.test(i.id));
  const r = vest.buy();
  assert.ok(typeof r === 'string', 'gekocht');
  assert.ok(gw.money < voor && gw.armor > 0);
  assert.equal(hw.armor === undefined || hw.armor === 0 || hw.armor == null, true, 'de host merkt er niets van');
});
console.log(`gastbezit_test: ${n}/3 ok`);
process.exit(0);
