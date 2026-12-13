// Samen spelen met de vrachtwagen over de echte netcode (#1576): een konvooi en een oplegger overdragen tussen host en gasten over een nepverbinding
// in het geheugen. Niemand is host-only: een gast kan een konvooi beginnen, de host geeft alleen door met de echte afzender, elke speler boekt zijn
// eigen kant één keer, en wie wegvalt breekt niets voor de rest. Geen Electron, geen echte opslag.
//   node scripts/coop/vrachtkonvooinet_test.mjs
import assert from 'node:assert/strict';
import { zetInloop } from '../../game/js/jnvraag.js'; zetInloop(0); // J en N tellen meteen: deze test antwoordt direct na het openen (B058, INLOOP_MS geldt in het spel)
import '../node3d.mjs';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import * as VN from '../../game/js/vrachtkonvooinet.js';
import * as VS from '../../game/js/vrachtstaat.js';
import { makeOrder } from '../../game/js/vrachtbeurs.js';

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 8).join(' | ')); } };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
const mk = (char = 'tammo', money = 0) => ({ player: { x: 0, y: 0, angle: 0, character: char, vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets() });
function sessie(aantalGasten) {
  const hw = mk(); N.startHost(hw, INFO, { seed: 5, max: 8 });
  const s = { hw, gw: [], links: [], stap(secs) { for (let k = 0; k < Math.round(60 * secs); k++) { N.tickCoopNet(hw, 1 / 60); for (const g of s.gw) if (g.coopNet) N.tickCoopNet(g, 1 / 60); for (const l of s.links) l.advance(1 / 60); for (const g of s.gw) g.time += 1 / 60; hw.time += 1 / 60; } } };
  s.sluit = () => { const link = createLink({ latency: 0.03, jitter: 0.01, loss: 0, seed: 11 + s.gw.length * 7 }); N.addGuest(hw, link.a); const gw = mk('anita'); N.startClient(gw, link.b, INFO, {}); s.gw.push(gw); s.links.push(link); return gw; };
  s.einde = () => { for (const g of s.gw) { try { N.stopCoopNet(g); } catch (e) { /* weg */ } } try { N.stopCoopNet(hw); } catch (e) { /* weg */ } };
  for (let i = 0; i < aantalGasten; i++) s.sluit();
  s.stap(4);
  return s;
}
const slotVan = (g) => g.coopNet.session.slot;

t('een gast begint een konvooi: de host en de andere gast krijgen de vraag met de echte afzender', () => {
  const s = sessie(2); const [g1, g2] = s.gw, o = slotVan(g1);
  const cv = VN.convoyInvite(g1);
  assert.ok(cv); s.stap(1);
  assert.ok(g2.vkAsk && g2.vkAsk.owner === o, 'de andere gast ziet de vraag van de echte eigenaar');
  assert.ok(s.hw.vkAsk && s.hw.vkAsk.owner === o, 'ook de host is gewoon een speler en krijgt de vraag');
  s.hw.input.s.add('j'); g2.input.s.add('j'); s.stap(1);
  assert.deepEqual(VN.convoyMembers(g1).sort(), [0, o, slotVan(g2)].sort((a, b) => a - b));
  assert.deepEqual(VN.convoyMembers(g2).sort((a, b) => a - b), [0, o, slotVan(g2)].sort((a, b) => a - b), 'de leden zijn bij iedereen bekend');
  s.einde();
});
t('geen antwoord is nee, en N is nee', () => {
  const s = sessie(1); const g1 = s.gw[0];
  VN.convoyInvite(s.hw); s.stap(1); assert.ok(g1.vkAsk);
  s.stap(VN.ASK_S + 1); assert.equal(g1.vkAsk, null); assert.equal(VN.convoyMembers(s.hw).length, 1);
  VN.convoyInvite(s.hw); s.stap(1); g1.input.s.add('n'); s.stap(1);
  assert.equal(VN.convoyMembers(s.hw).length, 1);
  s.einde();
});
t('de host rijdt mee in het konvooi van een gast en een gast valt weg: de rest gaat door', () => {
  const s = sessie(2); const [g1, g2] = s.gw;
  VN.convoyInvite(s.hw); s.stap(1); g1.input.s.add('j'); g2.input.s.add('j'); s.stap(1);
  assert.equal(VN.convoyMembers(s.hw).length, 3);
  N.stopCoopNet(g2); s.stap(1);
  assert.equal(VN.convoyMembers(s.hw).length, 2, 'een speler minder, het konvooi blijft');
  s.einde();
});
t('de oplegger overdragen: de gever krijgt zijn deel één keer, de ontvanger neemt de rest over, een herhaald bericht geeft niets dubbel', () => {
  const s = sessie(1); const g1 = s.gw[0];
  VS.resetVracht();
  const o = makeOrder(6, 'groningen', 'regional', 5);
  // spelers dicht bij elkaar via het register
  s.hw.players = [{ slot: 0, lokaal: true, x: 0, y: 0 }, { slot: slotVan(g1), lokaal: false, x: 5, y: 0 }];
  const rij = { order: o, doneFrac: 0.5, leg: 0, speed: 0 };
  assert.equal(VN.trailerOffer(s.hw, slotVan(g1), { ...rij, speed: 9 }), false, 'rijdend overdragen mag niet');
  assert.equal(VN.trailerOffer(s.hw, slotVan(g1), rij), true);
  s.stap(1);
  assert.ok(g1.vkOffer && g1.vkOffer.from === 0 && g1.vkOffer.order.id === o.id);
  const deel = Math.round(o.price * 0.5 * 0.5);
  g1.input.s.add('j'); s.stap(1);
  assert.equal(s.hw.money, deel, 'de gever krijgt het deel voor zijn stuk');
  const tk = VS.vracht().overname;
  assert.ok(tk && tk.order.id === o.id && tk.priceLeft === o.price - deel, 'de ontvanger rijdt de rest');
  assert.equal(s.hw.money + tk.priceLeft, o.price, 'samen nooit meer dan de prijs');
  // hetzelfde antwoord nog een keer (een herhaald bericht): geen tweede boeking
  g1.coopNet.session.sendEvent({ k: 'vk', a: 'handja', o: o.id, leg: 0, to: 0 });
  s.stap(1);
  assert.equal(s.hw.money, deel);
  s.einde();
});
t('N op een aanbod: niemand krijgt iets', () => {
  const s = sessie(1); const g1 = s.gw[0];
  const o = makeOrder(7, 'groningen', 'short', 3);
  s.hw.players = [{ slot: 0, lokaal: true, x: 0, y: 0 }, { slot: slotVan(g1), lokaal: false, x: 3, y: 0 }];
  VN.trailerOffer(s.hw, slotVan(g1), { order: o, doneFrac: 0.4, leg: 0, speed: 0 }); s.stap(1);
  g1.input.s.add('n'); s.stap(1);
  assert.equal(s.hw.money, 0); assert.equal(s.hw.vkGiven, null);
  s.einde();
});
t('een gast kan een ander niet laten betalen: een vals handja van iemand anders telt niet', () => {
  const s = sessie(2); const [g1, g2] = s.gw;
  const o = makeOrder(8, 'groningen', 'short', 3);
  s.hw.players = [{ slot: 0, lokaal: true, x: 0, y: 0 }, { slot: slotVan(g1), lokaal: false, x: 3, y: 0 }];
  VN.trailerOffer(s.hw, slotVan(g1), { order: o, doneFrac: 0.8, leg: 0, speed: 0 }); s.stap(1);
  g2.coopNet.session.sendEvent({ k: 'vk', a: 'handja', o: o.id, leg: 0, to: 0 }); // gast 2 doet alsof hij de ontvanger is
  s.stap(1);
  assert.equal(s.hw.money, 0, 'de host weet dat het aanbod aan gast 1 ging');
  s.einde();
});
t('de bonusklok: samen rijden betaalt per speler, één keer per opdracht', () => {
  const s = sessie(1); const g1 = s.gw[0]; VS.resetVracht();
  VN.convoyInvite(s.hw); s.stap(1); g1.input.s.add('j'); s.stap(1);
  for (const w of [s.hw, g1]) w.players = [{ slot: 0, lokaal: w === s.hw, x: 0, y: 0 }, { slot: slotVan(g1), lokaal: w === g1, x: 0, y: 20 }];
  for (let i = 0; i < 100; i++) { for (const w of [s.hw]) { w.players[0].x += 15; w.players[1].x += 15; } VN.convoyTick(s.hw, 1); }
  const b = VN.konvooiBonusVoorRit(s.hw, 1000, 'opdracht-1');
  assert.ok(b > 0 && b <= 120, String(b));
  assert.equal(VN.konvooiBonusVoorRit(s.hw, 1000, 'opdracht-1'), 0, 'dezelfde opdracht betaalt de bonus niet twee keer');
  s.einde();
});
t('een bericht met rommel crasht niets', () => {
  const s = sessie(1); const g1 = s.gw[0];
  for (const bad of [{ k: 'vk' }, { k: 'vk', a: 5 }, { k: 'vk', a: 'hand', o: 'x', to: 0 }, { k: 'vk', a: 'leden', cv: 3, m: 'x', to: 0 }, { k: 'vk', a: 'nodig', to: 0 }]) g1.coopNet.session.sendEvent(bad);
  s.stap(1);
  assert.equal(s.hw.vkOffer || null, null);
  s.einde();
});
t('audit 13-12: dezelfde opdracht in een volgende rit betaalt de konvooibonus weer (sleutel per rit)', () => {
  const s = sessie(1); const g1 = s.gw[0]; VS.resetVracht();
  VN.convoyInvite(s.hw); s.stap(1); g1.input.s.add('j'); s.stap(1);
  for (const w of [s.hw]) w.players = [{ slot: 0, lokaal: true, x: 0, y: 0 }, { slot: slotVan(g1), lokaal: false, x: 0, y: 20 }];
  const rij = () => { for (let i = 0; i < 100; i++) { s.hw.players[0].x += 15; s.hw.players[1].x += 15; VN.convoyTick(s.hw, 1); } };
  rij(); const b1 = VN.konvooiBonusVoorRit(s.hw, 1000, 'zelfde-opdracht'); assert.ok(b1 > 0);
  VS.vracht().runs++; VN.konvooiRitEinde(s.hw); // de rit is af (sidejob_vracht.js)
  rij(); const b2 = VN.konvooiBonusVoorRit(s.hw, 1000, 'zelfde-opdracht');
  assert.ok(b2 > 0, 'de tweede rit van dezelfde opdracht krijgt zijn bonus: ' + b2);
  s.einde();
});
t('audit 13-12: een verlopen aanbod en een tweede aanbod geven de gever een nee en laten zijn staat schoon', () => {
  const s = sessie(2); const [g1, g2] = s.gw; VS.resetVracht();
  const o = makeOrder(6, 'groningen', 'regional', 5), o2 = makeOrder(7, 'groningen', 'regional', 6);
  s.hw.players = [{ slot: 0, lokaal: true, x: 0, y: 0 }, { slot: slotVan(g1), lokaal: false, x: 5, y: 0 }, { slot: slotVan(g2), lokaal: false, x: 6, y: 0 }];
  const rij = { order: o, doneFrac: 0.5, leg: 0, speed: 0 };
  assert.equal(VN.trailerOffer(s.hw, slotVan(g1), rij), true);
  assert.equal(VN.trailerOffer(s.hw, slotVan(g2), { ...rij, order: o2 }), false, 'een tweede aanbod zolang er één openstaat wordt niet verstuurd');
  s.stap(VN.ASK_S + 2);
  assert.equal(g1.vkOffer || null, null, 'het aanbod verliep bij de ontvanger');
  assert.equal(s.hw.vkGiven || null, null, 'de gever hoorde het nee en zijn staat is schoon');
  assert.ok(s.hw.messages.some((m) => /neemt de oplegger niet over/.test(m)), 'melding bij de gever');
  assert.equal(VS.vracht().overname, null, 'niemand nam de oplegger over');
  // een bezette ontvanger: het nieuwe aanbod krijgt een nee
  assert.equal(VN.trailerOffer(s.hw, slotVan(g1), rij), true); s.stap(1);
  g1.vkOffer.since = g1.time; // blijft open
  const h2 = { k: 'vk', a: 'hand', o: o2, left: 100, leg: 0, to: slotVan(g1) };
  s.hw.vkGiven = null;
  s.gw[1].coopNet.session.sendEvent(h2); s.stap(1);
  assert.equal(g1.vkOffer.order.id, o.id, 'het eerste aanbod blijft staan');
  s.einde();
});
t('audit 13-12: een konvooi-id van plek 1 teller 12 en plek 11 teller 2 botsen niet', () => {
  const s = sessie(1);
  s.hw.vkCount = 11; const cv = VN.convoyInvite(s.hw, []);
  assert.match(cv.id, /^k0-12$/); s.einde();
});
t('audit 13-12: bij world.time 0 vult de rem nog bij (één klok, geen Date.now)', () => {
  const s = sessie(1); const g1 = s.gw[0]; s.hw.time = 0;
  for (let i = 0; i < VN.RATE_BURST + 4; i++) g1.coopNet.session.sendEvent({ k: 'vk', a: 'nodig', cv: 'x', to: 0 });
  s.stap(0.2);
  s.hw.time = 100; s.hw.vkAsk = null; g1.time = 100; g1.coopNet.session.sendEvent({ k: 'vk', a: 'nodig', cv: 'y', to: 0 }); s.stap(1);
  assert.ok(s.hw.vkAsk && s.hw.vkAsk.cv === 'y', 'een bericht na de tijd komt weer door');
  s.einde();
});
console.log(`vrachtkonvooinet_test (coop): ${n - fails}/${n} ok`);
if (fails) process.exit(1);
