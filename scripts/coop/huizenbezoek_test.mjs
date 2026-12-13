// Samen spelen (#1561): op bezoek bij het veilige huis van een medespeler. Elke speler zendt zijn eigen huizen (eigenaar per speler);
// de host zendt de lijst aan iedereen; een bezoeker mag de kamer in als de eigenaar bezoek toestaat. Echte sessie met een host en twee
// gasten over een geheugentransport; de kamer zelf (safehuizen.js, 3D) staat niet in deze test: nog niet bekeken.
//   node scripts/coop/huizenbezoek_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const { createLink } = await import('../../game/js/net/memtransport.js');
const N = await import('../../game/js/coopnet.js');
const H = await import('../../game/js/coophuizen.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ' + naam); };

t('pure regels: berichten worden schoongemaakt, de eigenaar wordt gevonden, een eigen huis is geen bezoek', () => {
  assert.deepEqual(H.huizenEvent(['a', 'a', 7, '', 'b']).ids, ['a', 'b']);
  assert.equal(H.leesHuizen({ k: 'x' }), null);
  assert.equal(H.huizenEvent(Array.from({ length: 90 }, (_, i) => 'h' + i)).ids.length, H.MAX_HUIZEN);
  const w = { coopRoster: [{ slot: 1, naam: 'Iris' }, { slot: 2, naam: 'Sem' }] };
  H.zetHuizen(w, 1, ['huis-a'], true); H.zetHuizen(w, 2, ['huis-b'], false);
  assert.equal(H.bezoekEigenaar(w, 'huis-a', 0).naam, 'Iris');
  assert.equal(H.bezoekEigenaar(w, 'huis-a', 1), null, 'je eigen huis is geen bezoek');
  assert.equal(H.bezoekEigenaar(w, 'huis-b', 0), null, 'Sem staat geen bezoek toe');
  assert.equal(H.bezoekEigenaar(w, 'huis-c', 0), null);
});

const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => ({ wasPressed: () => false, isDown: () => false, axis: () => [0, 0] });
const mk = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });
function sessie() {
  const hw = mk(), gs = [];
  N.startHost(hw, INFO, { seed: 5, max: 4 });
  for (let i = 0; i < 2; i++) {
    const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 + i });
    N.addGuest(hw, link.a);
    const gw = mk();
    N.startClient(gw, link.b, INFO, {});
    gs.push({ gw, link });
  }
  const stap = (secs) => { for (let k = 0; k < 60 * secs; k++) { N.tickCoopNet(hw, 1 / 60); for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; } hw.time += 1 / 60; } };
  return { hw, gs, stap };
}

t('echte sessie: een gast zendt zijn huizen, de host en de andere gast zien de eigenaar; de host zendt zijn eigen huizen ook', () => {
  const s = sessie(); s.stap(1.5);
  const slotA = s.gs[0].gw.coopNet.session.slot, slotB = s.gs[1].gw.coopNet.session.slot;
  // elk beeld tikt het safehuis van die speler (safehuizen.js tick): hier rechtstreeks
  const tik = (w, ids, slot, open = true) => H.huizenTik(w, 6, ids, slot, w.coopRole, w.coopHuizenStuur, open);
  assert.equal(typeof s.gs[0].gw.coopHuizenStuur, 'function'); assert.equal(typeof s.hw.coopHuizenStuur, 'function');
  tik(s.gs[0].gw, ['huis-iris'], slotA);
  s.stap(0.5);
  assert.deepEqual(s.hw.coopHuizenVan[slotA].ids, ['huis-iris'], 'de host kent het huis van gast A');
  assert.ok(s.gs[1].gw.coopHuizenVan && s.gs[1].gw.coopHuizenVan[slotA], 'gast B kreeg de lijst van de host');
  assert.ok(H.bezoekEigenaar(s.gs[1].gw, 'huis-iris', slotB), 'gast B mag op bezoek');
  assert.equal(H.bezoekEigenaar(s.gs[0].gw, 'huis-iris', slotA), null, 'gast A is zelf de eigenaar');
  tik(s.hw, ['huis-tammo'], 0); s.stap(0.5);
  assert.ok(H.bezoekEigenaar(s.gs[0].gw, 'huis-tammo', slotA), 'gast A mag op bezoek bij de host (gelijkwaardig)');
  tik(s.gs[0].gw, ['huis-iris'], slotA, false); s.stap(0.5); // sluit de deur voor bezoek
  assert.equal(H.bezoekEigenaar(s.gs[1].gw, 'huis-iris', slotB), null, 'bezoek niet toegestaan: de deur blijft dicht');
});

t('een gast die wegvalt neemt zijn huizen uit de lijst; de bedrading staat in safehuizen.js', () => {
  const w = {}; H.zetHuizen(w, 1, ['x']); H.spelerWeg(w, 1);
  assert.equal(H.bezoekEigenaar(w, 'x', 0), null);
  const s = fs.readFileSync(new URL('../../game/js/safehuizen.js', import.meta.url), 'utf8');
  for (const tekst of ['huizenTik(w, dt', 'bezoekEigenaar', 'binnen(w, h, bz.naam)', 'kamer.bezoek', 'bezoekToegestaan']) assert.ok(s.includes(tekst), tekst);
});
console.log(`huizenbezoek_test: ${n} tests ok`);
