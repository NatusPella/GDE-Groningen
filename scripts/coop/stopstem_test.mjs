// Samen spelen, geen host-only (#1603 punt 27, ADR 0069): "Iedereen stoppen" volgt voor iedereen dezelfde regel.
// Met medespelers in een lopend spel is het een voorstel aan de groep (J of N, een meerderheid beslist, bij gelijk wint de voorsteller); wie het spel
// opende stemt mee als een gast het voorstelt en legt het zelf voor als hij het wil, zonder medespelers stopt het meteen.
//   node scripts/coop/stopstem_test.mjs
import assert from 'node:assert/strict';
import { zetInloop } from '../../game/js/jnvraag.js'; zetInloop(0);
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import * as L from '../../game/js/lobby.js';
import { setGate } from '../../game/js/coopgate.js';

let n = 0;
const t = (naam, f) => { f(); n++; };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });
function sessie(gasten) {
  const hw = mkWorld(), gs = [];
  N.startHost(hw, INFO, { seed: 5, max: 6 });
  for (let i = 0; i < gasten; i++) {
    const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 + i });
    N.addGuest(hw, link.a);
    const gw = mkWorld({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 } });
    N.startClient(gw, link.b, INFO, {});
    gs.push({ gw, link });
  }
  const step = (secs) => { for (let k = 0; k < 60 * secs; k++) { N.tickCoopNet(hw, 1 / 60); for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; } hw.time += 1 / 60; } };
  return { hw, gs, step };
}

t('de opener legt Iedereen stoppen voor: twee nee-stemmen van drie laten het spel doorgaan (#1701)', () => {
  setGate(false);
  const s = sessie(2); s.step(1);
  assert.equal(N.stopIedereenVoorstel(s.hw), 'voorgesteld');
  s.step(0.3);
  assert.ok(s.hw.coopNet.stem && s.hw.coopNet.stem.st.soort === 'stoppen', 'een stemming, geen directe stop');
  assert.ok(s.hw.coopNet, 'de sessie loopt nog');
  assert.ok(s.gs[0].gw.coopStem && s.gs[1].gw.coopStem, 'beide gasten krijgen de vraag');
  assert.ok(!s.hw.coopStem, 'wie het voorstelt telt als ja en krijgt geen vraag');
  assert.equal(N.stopIedereenVoorstel(s.hw), 'bezig', 'een tweede voorstel tijdens de stemming kan niet');
  N.gastStem(s.gs[0].gw, false); N.gastStem(s.gs[1].gw, false);
  s.step(0.5);
  assert.ok(s.hw.coopNet && s.gs[0].gw.coopNet && s.gs[1].gw.coopNet, 'de meerderheid zei nee: niemand wordt gestopt');
});
t('de opener legt het voor: een ja en een nee is twee tegen een, het spel stopt voor iedereen (#1701)', () => {
  const s = sessie(2); s.step(1);
  N.stopIedereenVoorstel(s.hw); s.step(0.3);
  N.gastStem(s.gs[0].gw, true); N.gastStem(s.gs[1].gw, false);
  s.step(0.5);
  assert.equal(s.hw.coopNet, null); assert.equal(s.gs[0].gw.coopNet, null);
});
t('twee spelers, de opener legt het voor: bij 1-1 wint de voorsteller, de gast hoeft niet te antwoorden (#1701)', () => {
  const s = sessie(1); s.step(1);
  N.stopIedereenVoorstel(s.hw); s.step(0.5);
  assert.equal(s.hw.coopNet, null, 'gelijk is de voorsteller');
});
t('de opener legt het voor en iedereen is akkoord: iedereen speelt weer zijn eigen spel', () => {
  const s = sessie(2); s.step(1);
  N.stopIedereenVoorstel(s.hw); s.step(0.3);
  N.gastStem(s.gs[0].gw, true); N.gastStem(s.gs[1].gw, true);
  s.step(0.5);
  assert.equal(s.hw.coopNet, null, 'de host stopt na het akkoord');
  assert.equal(s.gs[0].gw.coopNet, null); assert.equal(s.gs[1].gw.coopNet, null);
});
t('zonder medespelers stopt het meteen: er is niemand om te vragen', () => {
  const s = sessie(0); s.step(1);
  assert.equal(N.stopIedereenVoorstel(s.hw), 'gestopt');
  assert.equal(s.hw.coopNet, null);
});
t('een gast stelt het voor: de opener stemt mee en kan het met de andere gast tegenhouden', () => {
  const s = sessie(2); s.step(1);
  assert.equal(N.stopIedereenVoorstel(s.gs[0].gw), 'voorgesteld');
  s.step(0.3);
  const st = s.hw.coopNet.stem.st;
  assert.equal(st.soort, 'stoppen'); assert.equal(st.keuze[1], 'ja', 'de voorsteller telt als ja');
  assert.ok(s.hw.coopStem && s.hw.coopStem.host, 'de opener krijgt zelf de vraag');
  assert.ok(s.gs[1].gw.coopStem, 'de andere gast krijgt de vraag');
  N.gastStem(s.gs[1].gw, false);
  s.step(0.5);
  assert.ok(s.hw.coopNet, 'een nee van twee is nog 1-1 met een wachtende: de uitslag staat nog niet vast');
  N.hostStem(s.hw, false);
  s.step(0.5);
  assert.ok(s.hw.coopNet && s.gs[0].gw.coopNet, 'de opener zei nee: het spel gaat door');
});
t('een gast stelt het voor en iedereen, ook de opener, zegt ja: het spel stopt', () => {
  const s = sessie(2); s.step(1);
  N.stopIedereenVoorstel(s.gs[1].gw); s.step(0.3);
  N.gastStem(s.gs[0].gw, true); N.hostStem(s.hw, true);
  s.step(0.5);
  assert.equal(s.hw.coopNet, null); assert.equal(s.gs[0].gw.coopNet, null); assert.equal(s.gs[1].gw.coopNet, null);
});
t('de knop in de wachtkamer: de opener ziet een voorstel zodra er een medespeler is, in de wachtkamer stopt het meteen', () => {
  const lijst = [{ slot: 0, naam: 'Tammo', verbinding: 'ok' }, { slot: 1, naam: 'Tessa', verbinding: 'ok' }];
  let st = L.createLobby({ direct: false, rtc: true });
  for (const ev of [{ t: 'kies', rol: 'host' }, { t: 'route', route: 'kamer' }, { t: 'akkoord' }, { t: 'code', code: 'K3J9D-8F2MN' }, { t: 'status', status: 'ok' }, { t: 'spelers', lijst, max: 4 }]) st = L.reduce(st, ev);
  const knop = (s) => L.view(s).buttons.find((b) => b.label === 'Iedereen stoppen');
  assert.equal(knop(st).act, 'stop-iedereen', 'lopend spel met een medespeler: een voorstel');
  assert.equal(knop(L.reduce(st, { t: 'gate', aan: true })).act, 'verbreek', 'in de wachtkamer: meteen stoppen');
  const alleen = L.view(L.reduce(st, { t: 'spelers', lijst: [lijst[0]], max: 4 })).buttons;
  assert.ok(!alleen.some((b) => b.act === 'stop-iedereen') && alleen.some((b) => b.label === 'Stoppen' && b.act === 'terug'), 'zonder medespeler: Stoppen, meteen');
  assert.equal(knop(L.reduce(st, { t: 'spelers', lijst: [lijst[0], { ...lijst[1], verbinding: 'lost' }], max: 4 })).act, 'verbreek', 'een weggevallen medespeler telt niet mee');
});

console.log(`stopstem_test: ${n} tests ok`);
