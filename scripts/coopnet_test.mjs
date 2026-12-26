// Samen spelen (#95): host en gasten aan wereld-achtige objecten gekoppeld over een in-memory
// transport (game/js/coopnet.js, coopclient.js, coopglue.js): naadloos erin en eruit, eigen
// voortgang voor ieder, vaste personages, N spelers (4 en meer), verwijderen, beloning, pings,
// pauze bij wegvallen per speler, een wachtwoord per sessie en verbieden (#450).
import assert from 'node:assert/strict';
import { createLink } from '../game/js/net/memtransport.js';
import { ClientSession } from '../game/js/net/session.js';
import * as N from '../game/js/coopnet.js';
import * as W from '../game/js/coophostwisselnet.js'; // de momentopname van een gastheer zonder speler (#450)
import { koplozeWereld } from '../game/js/net/koploos.js';
import * as C from '../game/js/coopclient.js';
import { cameraRelative } from '../game/js/coop.js';
import { coopStep } from '../game/js/coopglue.js';
import { gateOn, setGate } from '../game/js/coopgate.js';
import { registerMissionQueries } from '../game/js/missionquery.js';

let n = 0;
const t = (name, f) => { f(); n++; };

const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 3, vy: 3 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0.5, time: 0, messages: [], addMessage(m) { this.messages.push(m); }, input: { axis: () => [1, 0], isDown: () => false }, ...extra });

// een sessie met een host en `gasten` (elk met eigen wereld en eigen link)
function sessie(gasten = 1, { hostExtra, gastExtra = [], opts = {}, wens = [] } = {}) {
  const hw = mkWorld(hostExtra), fades = [], holds = [];
  N.startHost(hw, INFO, { seed: 5, max: opts.max, fade: (d) => fades.push('h:' + d), onHold: (r, slot, reden) => holds.push([r, slot, reden]) });
  const gs = [];
  for (let i = 0; i < gasten; i++) {
    const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 + i });
    N.addGuest(hw, link.a);
    const gw = mkWorld(gastExtra[i]);
    N.startClient(gw, link.b, INFO, { fade: (d) => fades.push(`g${i + 1}:` + d), onHold: (r, slot) => holds.push([r + i, slot]), wens: wens[i] });
    gs.push({ gw, link });
  }
  const step = (secs, f) => { for (let k = 0; k < 60 * secs; k++) { if (f) f(k); N.tickCoopNet(hw, 1 / 60); for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; } hw.time += 1 / 60; } };
  return { hw, gs, fades, holds, step };
}

t('rollen per speler (#455): de eigen verhaalrol blijft, de ander is de metgezel, extra spelers een eigen figuur', () => {
  const h = mkWorld(), g = mkWorld(), x = mkWorld();
  C.setFixedCharacters(h, 0); C.setFixedCharacters(g, 1); C.setFixedCharacters(x, 2, 'bram');
  assert.deepEqual([h.player.character, h.companion.character], ['anita', 'tammo'], 'de host houdt zijn eigen rol');
  assert.deepEqual([g.player.character, g.companion.character], ['anita', 'tammo'], 'de gast houdt zijn eigen rol, geen plekrol');
  assert.equal(x.player.coopChar, 'bram'); assert.equal(x.companion.character, 'tammo');
  assert.equal(C.mySlotOf('host'), 0); assert.equal(C.mySlotOf('client'), 1); assert.equal(C.mySlotOf(3), 3);
});
t('lichamen per plek: wie is mijn lichaam, wie mijn metgezel, wie een figuur', () => {
  const w = mkWorld();
  assert.equal(C.bodyFor(w, 1, 1), w.player); assert.equal(C.bodyFor(w, 1, 0), w.companion); assert.equal(C.bodyFor(w, 1, 2), null);
  // (#516) plek 1 is op de gastheer geen metgezel meer maar de eigen figuur van de gast.
  const f1 = C.ensureFigure(w, 1, 'sanne');
  assert.equal(C.bodyFor(w, 0, 0), w.player); assert.equal(C.bodyFor(w, 0, 1), f1);
  assert.notEqual(C.bodyFor(w, 0, 1), w.companion, 'de gastheer tekent op plek 1 de figuur, niet Tessa');
  assert.equal(C.bodyFor(w, 3, 3), w.player); assert.equal(C.bodyFor(w, 3, 0), w.companion);
  const f = C.ensureFigure(w, 2, 'sanne'); assert.equal(f.naam, 'Sanne'); assert.equal(C.bodyFor(w, 3, 2), f); assert.equal(C.bodyFor(w, 0, 2), f);
});
t('aansluiten kan niet midden in iets: voertuig, duif, filmpje', () => {
  assert.equal(N.canJoin(mkWorld()).ok, true);
  assert.match(N.canJoin(mkWorld({ player: { inVehicle: {} } })).reason, /uit je voertuig/);
  assert.match(N.canJoin(mkWorld({ pigeonMode: true })).reason, /duif/);
  assert.match(N.canJoin(mkWorld({ cameraOverride: {} })).reason, /filmpje/);
  assert.throws(() => N.startClient(mkWorld({ player: { inVehicle: {} } }), createLink().b, INFO), /voertuig/);
});
t('invoer van de camerahoek: schermrichting wordt wereldrichting', () => {
  assert.deepEqual(C.makeClientInput([1, -1], true, 0.5), { mx: 1, my: -1, buttons: 1, yaw: 0.5 });
  const d = cameraRelative({ x: 1, y: 0 }, 0); assert.equal(d.x + 0, 0); assert.equal(d.y, 1);
  const e = cameraRelative({ x: 0, y: -1 }, 0); assert.deepEqual([e.x, e.y], [1, 0]);
});
t('twee spelers end-to-end: invoer naar de host, toestand terug, fade, de gast als eigen figuur', () => {
  const s = sessie(1, { hostExtra: { money: 250, wanted: 2 }, gastExtra: [{ money: 40 }] });
  // (#516) de gast is een eigen figuur op plek 1; de metgezel is de computermetgezel van de gastheer.
  s.step(1); // eerst binnenkomen: dan bestaat de figuur van plek 1
  s.step(1, () => { s.hw.player.x = 10; s.hw.coopFigures[1].x = 20; s.hw.coopFigures[1].y = 5; });
  const gw = s.gs[0].gw;
  assert.equal(gw.coopNet.session.status, 'ok'); assert.equal(gw.coopNet.session.slot, 1);
  assert.ok(s.hw.coopFigures[1].input && Math.abs(s.hw.coopFigures[1].input.yaw - 0.5) < 0.01, 'de invoer van de gast staat op zijn eigen figuur');
  assert.equal(s.hw.coopFigures[1].input.mx, 1);
  assert.ok(Math.abs(gw.companion.x - 10) < 0.5 && Math.abs(gw.player.x - 20) < 0.5);
  assert.equal(gw.wanted, 2, 'wanted is gedeeld'); assert.equal(gw.money, 40); assert.equal(s.hw.money, 250);
  assert.ok(s.fades.includes('g1:in') && s.fades.includes('h:in'));
  assert.equal(s.hw.coopPartner.naam, s.hw.coopRoster.find((r) => r.slot === 1).naam, 'de host ziet de avatar van de gast'); assert.equal(gw.coopPartner.naam, 'Tammo');
  assert.equal(s.hw.companion.character, 'tammo', 'de computermetgezel blijft de andere verhaalrol'); // de host speelt anita in deze nepwereld
});
t('vier spelers: iedereen krijgt zijn eigen figuur, ziet de anderen met naam en kleur, en beweegt zijn eigen figuur via de host', () => {
  const s = sessie(3, { wens: [undefined, 'bram', 'lotte'] });
  s.step(2);
  const [g1, g2, g3] = s.gs.map((x) => x.gw);
  const naam1 = s.hw.coopRoster.find((r) => r.slot === 1).naam; // (#516) de eigen avatar van de eerste gast, geen Tessa
  assert.deepEqual(s.gs.map((x) => x.gw.coopNet.session.slot), [1, 2, 3]);
  assert.equal(g2.player.coopChar, 'bram'); assert.equal(g3.player.coopChar, 'lotte');
  assert.deepEqual(s.hw.coopRoster.map((r) => r.naam), ['Tammo', naam1, 'Bram', 'Lotte']);
  // bewegen: gast 2 (Bram) loopt naar rechts; de host simuleert zijn figuur
  g2.input = { axis: () => [1, 0], isDown: () => false }; g2.camYaw = 0;
  const f0 = s.hw.coopFigures[2];
  const x0 = f0.x; s.step(2);
  assert.ok(Math.hypot(f0.x - x0, f0.y - s.hw.player.y - 1.5) > 2 || Math.abs(f0.x - x0) > 2 || Math.abs(f0.y - (s.hw.player.y + 1.5)) > 2, 'Bram is gelopen');
  // iedereen ziet iedereen
  s.step(1);
  assert.deepEqual(g1.coopPartners.map((p) => p.naam).sort(), ['Bram', 'Lotte', 'Tammo']);
  assert.deepEqual(g3.coopPartners.map((p) => p.naam).sort(), ['Bram', naam1, 'Tammo']);
  assert.equal(Object.keys(g3.coopFigures).length, 2, 'op Lotte staan de eerste gast en Bram als figuur');
  assert.ok(Math.abs(g3.coopFigures[2].x - f0.x) < 2, 'de figuur van Bram staat op de client waar hij op de host staat');
  assert.deepEqual(new Set(s.hw.coopPartners.map((p) => p.kleur)).size, 3);
});
t('online-avatar (#455): de naam en kleur uit de kennismaking staan bij de speler en de anderen zien ze bij de figuur', () => {
  const hw = mkWorld();
  N.startHost(hw, { ...INFO, avatar: { naam: 'Bouwer', kleur: '#e86a6a' } }, { seed: 5, max: 4 });
  const gs = [];
  [{ naam: 'Sanne', kleur: '#5bd6a0' }, { naam: 'Werkman', kleur: '#f2b134' }].forEach((avatar, i) => {
    const link = createLink({ latency: 0.03, jitter: 0.01, seed: 11 + i });
    N.addGuest(hw, link.a);
    const gw = mkWorld();
    N.startClient(gw, link.b, { ...INFO, avatar }, {});
    gs.push({ gw, link });
  });
  const step = (secs) => { for (let k = 0; k < 60 * secs; k++) { N.tickCoopNet(hw, 1 / 60); for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; } hw.time += 1 / 60; } };
  step(2);
  const rij = (lijst, slot) => lijst.find((r) => r.slot === slot);
  assert.equal(rij(hw.coopRoster, 0).naam, 'Bouwer'); assert.equal(rij(hw.coopRoster, 0).kleur, '#e86a6a', 'de host heeft zijn eigen avatar');
  assert.equal(rij(hw.coopRoster, 1).naam, 'Sanne'); assert.equal(rij(hw.coopRoster, 1).kleur, '#5bd6a0', 'en die van de eerste gast');
  assert.equal(rij(hw.coopRoster, 2).naam, 'Werkman', 'en die van de tweede');
  assert.equal(rij(gs[0].gw.coopRoster, 0).avatar.naam, 'Bouwer', 'de gast ziet de avatar van de host in de spelerslijst');
  assert.equal(rij(gs[0].gw.coopSpelers, 0).naam, 'Bouwer', 'en in het spelersoverzicht');
  assert.equal(rij(gs[0].gw.coopSpelers, 0).kleur, '#e86a6a');
  assert.equal(gs[0].gw.coopFigures[2].naam, 'Werkman', 'de figuur van de ander draagt zijn avatar-naam');
  assert.equal(gs[0].gw.coopFigures[2].kleur, '#f2b134');
});
t('eigen voortgang voor ieder: het geld van elke gast blijft van hem; beloningen per speler', () => {
  const s = sessie(2, { hostExtra: { money: 250 }, gastExtra: [{ money: 40 }, { money: 7 }] });
  s.step(2);
  assert.equal(N.payGuest(s.hw, 100, 1), true); assert.equal(N.payGuest(s.hw, 30, 2), true);
  s.step(1);
  assert.deepEqual([s.hw.money, s.gs[0].gw.money, s.gs[1].gw.money], [250, 140, 37]);
  N.payGuest(s.hw, 5); s.step(1);
  assert.deepEqual([s.gs[0].gw.money, s.gs[1].gw.money], [145, 42], 'zonder plek krijgt iedereen het');
});
t('een beloning wordt ook bijgehouden voor de eigen save van de gast', () => {
  const s = sessie(2, { hostExtra: { money: 0 }, gastExtra: [{ money: 40 }] });
  s.step(2); N.payGuest(s.hw, 100, 1); s.step(1); N.payGuest(s.hw, 20, 1); s.step(1);
  assert.equal(s.gs[0].gw.coopVerdiend, 120); assert.equal(s.hw.coopVerdiend, undefined, 'de host krijgt zijn geld gewoon in zijn save');
});
t('na het vertrek staat de bijgehouden beloning op nul (het geld zit in world.money), zodat een volgende sessie het niet nog eens in de save zet', () => {
  const s = sessie(1, { gastExtra: [{ money: 40 }] }); s.step(2);
  N.payGuest(s.hw, 100, 1); s.step(1);
  const g = s.gs[0].gw; assert.equal(g.coopVerdiend, 100); assert.equal(g.money, 140);
  N.stopCoopNet(g);
  assert.equal(g.coopVerdiend, 0); assert.equal(g.money, 140);
});
t('een passagier staat bij de gasten op het voertuig, niet op zijn oude plek (de camera van de gast volgt de rit)', () => {
  const car = { x: 100, y: 50, angle: 1 };
  const s = sessie(1, { hostExtra: {} }); s.step(2);
  // (#516) de gast is de figuur op plek 1; die zit in het voertuig van de gastheer.
  s.hw.coopFigures[1].inVeh = car; s.hw.coopFigures[1].x = 1; s.hw.coopFigures[1].y = 1; // zijn eigen x en y zijn van vóór het instappen
  s.hw.player.inVehicle = car; s.hw.player.x = 100; s.hw.player.y = 50;
  s.step(2);
  const g = s.gs[0].gw;
  assert.ok(Math.hypot(g.player.x - 100, g.player.y - 50) < 2, 'de gast staat bij het voertuig: ' + g.player.x + ',' + g.player.y);
  assert.ok(s.hw.coopPartner && Math.hypot(s.hw.coopPartner.x - 100, s.hw.coopPartner.y - 50) < 2, 'ook voor de host staat de gast bij het voertuig');
});
t('de host stopt: elke gast speelt weer in zijn eigen spel (ook als het bericht verloren gaat), met een melding', () => {
  const s = sessie(2, { gastExtra: [{ player: { x: 77, y: 88, angle: 0, character: 'anita', vx: 0, vy: 0 } }, {}] }); s.step(2);
  N.stopCoopNet(s.hw); s.step(3);
  for (const g of s.gs) { assert.equal(g.gw.coopNet, null); assert.equal(g.gw.coopRole, null, 'weer eigen save'); }
  assert.deepEqual([s.gs[0].gw.player.x, s.gs[0].gw.player.y], [77, 88]);
  assert.match(s.gs[0].gw.messages.join(' '), /Tammo heeft het spel gestopt/);
});
t('een gast die wordt afgewezen (vol) blijft geen gast: zijn eigen spel mag weer bewaard worden', () => {
  const s = sessie(4, { opts: { max: 4 } }); s.step(5);
  const vol = s.gs[3].gw;
  assert.equal(vol.coopNet, null); assert.equal(vol.coopRole, null, 'geen coopRole meer: saveGame bewaart zijn spel weer');
  assert.equal(s.gs[2].gw.coopRole, 'client', 'de gasten die wel binnen zijn blijven gast');
});
t('beloningen worden begrensd en alleen gasten ontvangen ze', () => {
  const s = sessie(1); s.step(1);
  const gw = s.gs[0].gw;
  assert.equal(N.handleEvent(gw, { k: 'beloning', geld: -5 }), false);
  assert.equal(N.handleEvent(gw, { k: 'beloning', geld: 'veel' }), false);
  N.handleEvent(gw, { k: 'beloning', geld: 9e12 }); assert.equal(gw.money, N.MAX_REWARD);
  assert.equal(N.handleEvent(s.hw, { k: 'beloning', geld: 100 }), false); assert.equal(s.hw.money, 0);
  assert.equal(N.payGuest(gw, 5), false, 'een gast kan niemand betalen');
});
t('vertrek van een gast: terug op de eigen plek, met eigen wanted, personage en beloning; de rest speelt door', () => {
  const s = sessie(2, { hostExtra: { wanted: 3 }, gastExtra: [{ wanted: 1, player: { x: 77, y: 88, angle: 1.25, character: 'anita', vx: 0, vy: 0 } }, {}] });
  const g1 = s.gs[0].gw;
  s.step(2, () => { s.hw.player.x = 500; const f = s.hw.coopFigures && s.hw.coopFigures[1]; if (f) f.x = 520; }); // (#516) de gast is de figuur op plek 1
  assert.equal(g1.wanted, 3); assert.ok(g1.player.x > 400);
  N.payGuest(s.hw, 150, 1); s.step(1);
  N.stopCoopNet(g1);
  assert.deepEqual([g1.player.x, g1.player.y, g1.player.angle, g1.wanted], [77, 88, 1.25, 1]);
  assert.equal(g1.player.character, 'anita'); assert.equal(g1.coop.fixedChars, false); assert.equal(g1.money, 150);
  assert.equal(g1.coopRole, null);
  s.step(2);
  assert.deepEqual(s.hw.coopRoster.map((r) => r.slot), [0, 2], 'de plek van de eerste gast is vrij');
  assert.equal(s.gs[1].gw.coopNet.session.status, 'ok');
});
t('host verwijdert één speler: bericht, dan verbreken; de rest speelt door; het token is verboden (#589) en de kamercode rouleert (#779)', () => {
  const s = sessie(2, { gastExtra: [{}, { player: { x: 5, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 } }] }); s.step(2);
  const [a, b] = s.gs.map((x) => x.gw);
  const tokenB = b.coopNet.session.token;
  let gerouleerd = 0; s.hw.coopNet.hub.kamerRouleer = () => { gerouleerd++; }; // #779: dit doet het lobbypaneel
  assert.equal(N.removeGuest(a, 1), false, 'een gast kan niemand verwijderen');
  assert.equal(N.removeGuest(s.hw, 2), true); assert.equal(N.removeGuest(s.hw, 9), false);
  assert.ok(s.hw.coopNet.hub.cfg.verboden.has(tokenB), 'kicken zet het token op de verbodenlijst');
  assert.equal(gerouleerd, 1, 'een geslaagde kick laat de kamercode rouleren (#779); een onbekende plek niet');
  s.step(2);
  assert.equal(b.coopNet, null); assert.equal(b.player.x, 5); assert.equal(b.coopRole, null);
  assert.match(b.messages.join(' '), /Tammo heeft je uit het spel gezet/);
  assert.equal(a.coopNet.session.status, 'ok'); assert.deepEqual(s.hw.coopRoster.map((r) => r.slot), [0, 1]);
  // een nieuwe verbinding met het oude token komt er niet meer in
  const link = createLink({ latency: 0.03, seed: 21 }); N.addGuest(s.hw, link.a);
  const terug = new ClientSession(link.b, { info: INFO, caps: N.CAPS, token: tokenB });
  for (let k = 0; k < 120; k++) { N.tickCoopNet(s.hw, 1 / 60); terug.tick(1 / 60); link.advance(1 / 60); }
  assert.equal(terug.status, 'geweigerd'); assert.equal(terug.rejected, 'verbod', 'de gekickte gast komt niet terug (#589)');
});
t('pings: komen bij iedereen aan met de afzender; cooldown; ongeldige of onbekende worden genegeerd', () => {
  const s = sessie(2); s.step(2);
  const [a, b] = s.gs.map((x) => x.gw);
  assert.equal(N.sendPing(a, 12, 34, 'doel'), true); assert.equal(N.sendPing(a, 1, 1), false, 'te snel');
  s.step(1);
  assert.ok(s.hw.coopPings.lijst.some((p) => p.van === '1' && p.x === 12), 'host ziet de ping van plek 1');
  assert.ok(b.coopPings.lijst.some((p) => p.van === '1' && p.x === 12), 'de andere gast ook');
  assert.equal(N.handleEvent(b, { k: 'ping', x: NaN, y: 0 }), false);
  assert.equal(N.handleEvent(b, { k: 'iets-nieuws', x: 1 }), false);
  N.sendPing(s.hw, 5, 6); s.step(1);
  assert.ok(a.coopPings.lijst.some((p) => p.van === '0'));
});
t('pauze per speler (#452): de rest speelt door als iemand wegvalt, tenzij de opdracht hem nodig heeft', () => {
  const s = sessie(3); s.step(2);
  s.gs[2].link.cut(); s.step(7);
  assert.deepEqual(s.holds.filter((h) => h[0] === 'host'), [], 'een extra speler valt weg: geen pauze voor de rest');
  assert.equal(s.hw.coopRoster.find((r) => r.slot === 3).verbinding, 'lost');
  assert.equal(s.hw.coopNet.hub.status(1), 'ok');
  s.hw.coopVereist = [2]; s.gs[1].link.cut(); s.step(7);
  assert.deepEqual(s.holds.filter((h) => h[0] === 'host').map((h) => h[1]), [2], 'de opdracht had plek 2 nodig');
  s.gs[0].link.cut(); s.step(7);
  const naam1 = s.hw.coopRoster.find((r) => r.slot === 1).naam;
  assert.deepEqual(s.holds.filter((h) => h[0] === 'host').map((h) => h[1]), [2], 'de eerste gast valt weg: de rest speelt door, hij kan terugkomen');
  assert.ok(s.hw.messages.some((m) => new RegExp(`${naam1} is weggevallen.*gaat door`).test(m)), 'de host leest dat het spel doorgaat');
  // (#516) plek 1 is de eigen figuur van de gast: zonder verbinding krijgt die figuur geen invoer meer. Er is geen
  // metgezel om op de volg-AI terug te vallen; Tessa is en blijft de computermetgezel.
  assert.equal(s.hw.coopFigures[1].input, null, 'de figuur van de weggevallen gast staat stil');
});
t('pauze: Tessa houdt het spel op als de opdracht haar nodig heeft (#452)', () => {
  const s = sessie(1); s.step(2);
  s.hw.coopVereist = [1];
  s.gs[0].link.cut(); s.step(7);
  assert.deepEqual(s.holds.filter((h) => h[0] === 'host').map((h) => h[1]), [1], 'de stap had Tessa nodig');
});
t('maximum: instelbaar (hier 4); de vijfde moet wachten tot het maximum omhoog gaat', () => {
  const s = sessie(4, { opts: { max: 4 } }); s.step(3);
  assert.equal(s.gs[3].gw.coopWeigering, 'vol'); assert.equal(s.gs[3].gw.coopNet, null, 'de afgewezen gast is geen gast meer');
  assert.equal(N.setMaxPlayers(s.hw, 8), 8);
  const hw = s.hw, link = createLink({ latency: 0.03, seed: 50 }); N.addGuest(hw, link.a);
  const gw = mkWorld(); N.startClient(gw, link.b, INFO);
  for (let k = 0; k < 180; k++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); }
  assert.equal(gw.coopNet.session.status, 'ok'); assert.equal(hw.coopRoster.length, 5);
});
t('zonder gast loopt de metgezel op de volg-AI; met gast stuurt de gast, zonder toetsenbord', () => {
  const w = mkWorld(); let moved = 0;
  w.coop.local = false; w.coop.remote = false;
  assert.equal(coopStep(w.companion, 0.016, w, () => { moved++; }), false);
  w.coop.remote = true; w.coop.remoteInput = { mx: 1, my: 0, buttons: 0, yaw: 0 };
  assert.equal(coopStep(w.companion, 0.016, w, () => { moved++; }), true); assert.equal(moved, 1);
  w.coop.input = w.input; w.coop.remote = false; w.coop.local = true;
  assert.equal(coopStep(w.companion, 0.016, w, () => { moved++; }), true);
});
t('de host stopt: alle gasten gaan eruit, de host is weer alleen en het oude gedrag is terug', () => {
  const s = sessie(2); s.step(2);
  N.stopCoopNet(s.hw);
  assert.equal(s.hw.coopNet, null); assert.equal(s.hw.coopRole, null); assert.equal(s.hw.coop.local, true); assert.equal(s.hw.coop.fixedChars, false);
  for (const g of s.gs) { for (let k = 0; k < 90; k++) { N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); } }
  assert.ok(s.gs.every((g) => g.gw.coopNet === null || g.gw.coopNet.session.status !== 'ok'));
});
t('de wereld van de host: voertuigen en doel komen bij de gasten aan, en de opdracht wordt gemeld (ook aan wie later komt)', () => {
  const vehicles = [{ id: 11, x: 5, y: 5, angle: 1, isBus: true, model: { len: 11 } }, { id: 12, x: 900, y: 0, angle: 0, model: { len: 4 } }];
  const s = sessie(1, { hostExtra: { vehicles, mission: { phase: 'active', label: 'Berend telt de krassen', type: 'delivery', index: 2, marker: { x: 50, y: 60 } } } });
  s.step(2);
  const gw = s.gs[0].gw;
  assert.deepEqual(gw.coopHost.voertuigen.map((v) => v.soort), ['bus'], 'alleen wat dicht bij een speler is');
  assert.equal(gw.coopHost.doelen.length, 1); assert.ok(Math.abs(gw.coopHost.doelen[0].x - 50) < 0.01);
  assert.match(gw.messages.join(' '), /Tammo speelt: Berend telt de krassen\. Doe mee waar het kan/);
  assert.equal(gw.coopHostMissie.label, 'Berend telt de krassen');
  s.hw.mission = { phase: 'idle' }; s.step(1);
  assert.equal(gw.coopHostMissie.actief, false);
});
t('elke speler is gelijkwaardig: ook een extra speler krijgt de uitnodiging om mee te doen (#455)', () => {
  const s = sessie(2, { hostExtra: { mission: { phase: 'active', label: 'Kluisklus', index: 1, marker: { x: 1, y: 1 } } } });
  s.step(3);
  assert.match(s.gs[0].gw.messages.join(' '), /Doe mee waar het kan/);
  assert.match(s.gs[1].gw.messages.join(' '), /Doe mee waar het kan/);
  assert.doesNotMatch(s.gs[1].gw.messages.join(' '), /open wereld/);
});
t('camera: niemand deelt een camera (#388); sharedCamera blijft beschikbaar voor een scherm met twee spelers', () => {
  assert.equal(N.CAMERA_DELEN, false);
  const s = sessie(2); s.step(3, () => { s.hw.player.x = 0; s.hw.companion.x = 10; s.hw.companion.y = 0; });
  for (const w of [s.hw, ...s.gs.map((g) => g.gw)]) assert.equal(w.coopCam, null, 'ieder zijn eigen camera, ook dicht bij elkaar');
});
t('gedeelde speelklok: de tijd van de dag van de gast volgt die van de host, ook met 3 gasten', () => {
  const s = sessie(3, { hostExtra: { clock: 9 }, gastExtra: [{ clock: 20 }, { clock: 3 }, { clock: 12 }] });
  s.step(2, (k) => { s.hw.clock = (s.hw.clock + 0.02 / 60) % 24; s.hw.time = (s.hw.time || 0) + 1 / 60; for (const g of s.gs) g.gw.time = (g.gw.time || 0) + 1 / 60; });
  s.step(30, (k) => { s.hw.clock = (s.hw.clock + 0.02 / 60) % 24; s.hw.time = (s.hw.time || 0) + 1 / 60; for (const g of s.gs) g.gw.time = (g.gw.time || 0) + 1 / 60; });
  for (const g of s.gs) {
    const d = Math.abs(((g.gw.clock - s.hw.clock + 36) % 24) - 12);
    assert.ok(d < 0.3, 'gast binnen 0,3 uur van de host: ' + g.gw.clock + ' vs ' + s.hw.clock);
  }
  // de kalenderdag van de groep gaat mee (#452, evenementen)
  s.hw.calendar = { day: 17, seen: [] };
  s.step(3);
  for (const g of s.gs) assert.equal(g.gw.coopDag, 17, 'de gast leeft op de dag van de host');
  s.hw.calendar.day = 18;
  s.step(3);
  for (const g of s.gs) assert.equal(g.gw.coopDag, 18, 'een nacht later gaat de dag mee');
});
t('desync: dezelfde toestand geeft geen alarm; een afwijkend wanted leidt na drie meldingen tot een hersync', () => {
  const s = sessie(1, { hostExtra: { clock: 9, wanted: 2, mission: { phase: 'active', index: 3 } } });
  s.step(16);
  const gw = s.gs[0].gw;
  assert.equal(gw.coopDesync, undefined, 'geen afwijking zolang beide hetzelfde zien');
  // de gast ziet door een fout iets anders: het verhaalstuk van de snapshot klopt niet met de hash van de host
  const n = gw.coopNet; const echt = n.session.world.bind(n.session);
  n.session.world = () => { const w = echt(); return w && { ...w, mission: { ...w.mission, stage: 9 } }; };
  let resync = 0; const orig = n.session.requestResync.bind(n.session); n.session.requestResync = () => { resync++; orig(); };
  gw.wanted = 0; s.hw.wanted = 4;
  s.step(20);
  assert.ok(gw.coopDesync && gw.coopDesync.velden.includes('stage'), 'afwijking benoemd');
  assert.ok(resync >= 1, 'hersync gevraagd');
  assert.equal(gw.wanted, 4, 'na de hersync heeft de gast het wanted van de host');
});
t('touch-client: een gast met een aanraakstick (analoge as, stick via padAxis) stuurt zijn eigen figuur zacht of vol, en rent met de sprinttoets', () => {
  const touch = (ax, ay, sprint) => ({ axis: () => [ax, ay], isDown: (k) => !!sprint && k === 'shift' });
  const s = sessie(1, { gastExtra: [{ input: touch(0.4, 0, false) }] });
  s.step(2);
  // (#516) de invoer van plek 1 komt op de eigen figuur van de gast, niet meer op de metgezel.
  const r = () => s.hw.coopFigures[1] && s.hw.coopFigures[1].input;
  assert.ok(r() && Math.abs(r().mx - 0.4) < 0.02 && r().my === 0 && !(r().buttons & 1), 'halve stick komt als halve stick aan: ' + JSON.stringify(r()));
  s.gs[0].gw.input = touch(1, 0, true); s.step(1);
  assert.ok(r().mx > 0.98 && (r().buttons & 1) === 1, 'volle stick met sprint');
  s.gs[0].gw.input = touch(0, 0, false); s.step(1);
  assert.equal(r().mx, 0); assert.equal(r().my, 0);
});
t('missiestappen: de gast ziet de opdracht en daarna elke volgende stap van de gastheer', () => {
  const s = sessie(2, { hostExtra: { mission: { phase: 'active', label: 'Het Loket', type: 'stages', index: 3, progressText: 'Stap in de auto', marker: { x: 5, y: 5 } } } });
  s.step(2);
  for (const g of s.gs) {
    assert.match(g.gw.messages.join(' '), /Tammo speelt: Het Loket/);
    assert.equal(g.gw.coopHostMissie.stap, 'Stap in de auto');
  }
  s.hw.mission.progressText = 'Rij naar het loket'; s.step(2);
  for (const g of s.gs) assert.match(g.gw.messages.join(' '), /Tammo, volgende stap: Rij naar het loket/);
  assert.equal(s.gs[1].gw.messages.filter((m) => /Tammo speelt/.test(m)).length, 1, 'de opdracht zelf wordt maar één keer gemeld');
});
t('filmpje van de host: de gasten zien het (na een korte tijd), staan stil en lezen de regel mee; wie later aansluit hoort het ook', () => {
  let sc = { filmpje: false, regel: null, keuze: null };
  const hw = mkWorld(), fades = [];
  N.startHost(hw, INFO, { seed: 5, scene: () => sc });
  const mk = () => { const link = createLink({ latency: 0.03, seed: 4 + Math.floor(Math.random() * 50) }); N.addGuest(hw, link.a); const gw = mkWorld({ input: { axis: () => [1, 0], isDown: () => false } }); N.startClient(gw, link.b, INFO, {}); return { gw, link }; };
  const gs = [mk()];
  const step = (secs) => { for (let k = 0; k < 60 * secs; k++) { N.tickCoopNet(hw, 1 / 60); for (const g of gs) { N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; } hw.time += 1 / 60; } };
  step(2);
  sc = { filmpje: true, regel: { wie: 'Tessa', tekst: 'Wacht even.' }, keuze: null }; step(0.4);
  assert.equal(gs[0].gw.coopScene && gs[0].gw.coopScene.filmpje, false, 'een kort kaartje (minder dan 0,7 s) is geen filmpje');
  step(1);
  const g = gs[0].gw;
  assert.equal(g.coopScene.filmpje, true); assert.equal(g.coopScene.regel.tekst, 'Wacht even.');
  assert.match(g.messages.join(' '), /Tammo kijkt een filmpje/);
  assert.equal(g.coopNet.session.pendingInput.mx, 0, 'tijdens het filmpje stuurt de gast geen invoer');
  gs.push(mk()); step(2);
  assert.equal(gs[1].gw.coopScene && gs[1].gw.coopScene.filmpje, true, 'een late gast hoort het filmpje ook');
  sc = { filmpje: false, regel: null, keuze: { tekst: 'Wat doe je?', opties: ['Rijden', 'Lopen'] } }; step(1);
  assert.equal(g.coopScene.filmpje, false); assert.deepEqual(g.coopScene.keuze.opties, ['Rijden', 'Lopen']);
  assert.equal(g.coopNet.session.pendingInput.mx, 1, 'na het filmpje stuurt de gast weer');
  sc = { filmpje: false, regel: null, keuze: null }; step(1);
  assert.equal(g.coopScene, null);
  assert.equal(N.handleEvent(hw, { k: 'scene', filmpje: true }), false, 'een host luistert niet naar scène-berichten');
  N.stopCoopNet(g); assert.equal(g.coopScene, null);
});
t('de wachtkamer: het spel begint pas met minstens twee spelers; een gast hoort dat de gastheer nog moet starten en dat het spel begint', () => {
  const hw = mkWorld(); setGate(true);
  N.startHost(hw, INFO, { seed: 6 });
  assert.equal(N.genoegSpelers(hw), false, 'alleen de gastheer: niet genoeg');
  const link = createLink({ latency: 0.03, seed: 9 }); N.addGuest(hw, link.a);
  const gw = mkWorld({ input: { axis: () => [1, 0], isDown: () => false } }); N.startClient(gw, link.b, INFO, {});
  const step = (secs) => { for (let k = 0; k < 60 * secs; k++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); gw.time += 1 / 60; hw.time += 1 / 60; } };
  step(2);
  assert.equal(N.genoegSpelers(hw), true, 'gastheer en gast: genoeg');
  assert.equal(gw.coopHek, true, 'een nieuwe speler hoort bij het aansluiten dat het spel nog niet begonnen is');
  assert.equal(N.genoegSpelers(gw), false, 'een gast start niet');
  N.openHek(hw); step(1);
  assert.equal(gateOn(), false); assert.equal(gw.coopHek, false, 'de gast hoort dat het spel begint');
  assert.equal(N.handleEvent(hw, { k: 'hek', aan: true }), false, 'een gastheer luistert niet naar dit bericht');
  setGate(true); N.stopCoopNet(hw); assert.equal(gateOn(), false, 'zonder samen spelen is er geen wachtkamer');
});
t('een wereld zonder speler (#450): de gastheer draait koploos, de gasten spelen met dezelfde berichten', () => {
  // de wereld van een server: geen speler en geen metgezel, wel een startplek, klok en opdrachtstand
  const hw = koplozeWereld({ start: { x: 100, y: 200 }, clock: 12 });
  assert.equal(hw.player, null); assert.equal(hw.companion, null);
  N.startHost(hw, INFO, { seed: 5, koploos: true });
  assert.equal(N.isKoploosHost(hw), true, 'de sessie weet dat er geen lokale speler is');
  const gs = [];
  for (let i = 0; i < 2; i++) {
    const link = createLink({ latency: 0.03, seed: 7 + i }); N.addGuest(hw, link.a);
    const gw = mkWorld({ input: { axis: () => [0, 0], isDown: () => false } }); N.startClient(gw, link.b, INFO); gs.push({ gw, link });
  }
  const step = (secs, f) => { for (let k = 0; k < 60 * secs; k++) { if (f) f(k); N.tickCoopNet(hw, 1 / 60); for (const g of gs) { N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; } hw.time += 1 / 60; } };
  step(2);
  const [g1, g2] = gs.map((x) => x.gw);
  assert.equal(g1.coopNet.session.slot, 1); assert.equal(g2.coopNet.session.slot, 2);
  assert.equal(hw.player, null, 'de server krijgt geen speler');
  assert.deepEqual(hw.coopRoster.map((r) => r.slot), [0, 1, 2], 'plek 0 blijft de gastheer in de lijst: het protocol verandert niet');
  assert.ok(hw.coopFigures[1] && hw.coopFigures[2], 'elke gast is een figuur in de wereld van de server');
  assert.ok(Math.hypot(g1.player.x - 100, g1.player.y - 201.5) < 3, 'de gast komt op de startplek van de server: ' + g1.player.x + ',' + g1.player.y);
  // de gast bestuurt zijn eigen figuur; de hub simuleert hem en de snapshot komt terug (dezelfde berichten als altijd)
  g1.input = { axis: () => [1, 0], isDown: () => false }; g1.camYaw = 0;
  const f1 = hw.coopFigures[1], x0 = f1.x, y0 = f1.y; step(2);
  assert.ok(Math.hypot(f1.x - x0, f1.y - y0) > 2, 'de figuur van de gast loopt door zijn invoer');
  assert.ok(Math.hypot(g1.player.x - x0, g1.player.y - y0) > 2, 'en de gast ziet zichzelf lopen, uit de snapshot van de server');
  assert.equal(hw.coop.remote, undefined, 'de server heeft geen metgezel die door plek 1 bestuurd wordt');
  // de momentopname voor een overname (#439) bevat geen spook op plek 0: er is geen speler
  const mom = W.verzamelMomentopname(hw);
  assert.deepEqual(mom.spelers.map((s) => s.slot), [1, 2], 'de momentopname van een koploze gastheer');
  assert.ok(mom.spelers.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y)), 'met de plekken van de gasten');
  // valt de koploze gastheer weg, dan neemt een gast over en gaat de wereld door op deze momentopname: geen nieuwe wereld,
  // geen sprong naar een plek 0 die niet bestaat (#450)
  const overnemer = mkWorld({ clock: 3, wanted: 0, player: { x: 500, y: 500, angle: 0, character: 'anita', vx: 0, vy: 0 } });
  const toe = W.pasMomentopnameToe(overnemer, mom, {}, { slot: 2, eigenPlek: true, eigenKlokWeer: false });
  assert.equal(overnemer.clock, hw.clock, 'de klok van de wereld loopt door');
  assert.equal(overnemer.wanted, mom.wanted.niveau);
  assert.deepEqual([overnemer.player.x, overnemer.player.y], [500, 500], 'de nieuwe gastheer blijft staan waar hij stond');
  assert.equal(toe.klok, true, 'de klok komt uit de momentopname');
  // de gastheer stopt: de gasten spelen weer in hun eigen spel
  N.stopCoopNet(hw); step(2);
  for (const g of gs) assert.equal(g.gw.coopNet, null);
});
t('het trekbericht (#459): alleen de host luistert, en zonder iemand bij een deur gaat het gewone gebruik door', () => {
  const s = sessie(1); s.step(2);
  const hw = s.hw;
  assert.equal(N.handleEvent(s.gs[0].gw, { k: 'trek' }, 1), false, 'een gast luistert er niet naar');
  assert.equal(N.handleEvent(hw, { k: 'trek' }, 0), false, 'de gastheer luistert niet naar zijn eigen bericht');
  // (#516) Zonder iets om bij in te stappen doet E van plek 1 niets meer; de oude metgezel-tak bestaat niet.
  assert.equal(N.handleEvent(hw, { k: 'trek' }, 1), false, 'zonder voertuig valt er niets in of uit te stappen');
  const auto = { x: 0, y: 0, angle: 0, model: { name: 'hatch' } };
  hw.player.inVehicle = auto; hw.coopFigures[1].x = 1; hw.coopFigures[1].y = 0;
  assert.equal(N.handleEvent(hw, { k: 'trek' }, 1), true, 'met een voertuig van de gastheer gaat E naar het gewone in-stappen');
  assert.equal(hw.coopFigures[1].inVeh, auto, 'de gast stapt als passagier in');
  assert.equal(N.handleEvent(hw, { k: 'trek', x: 9e9, rol: '<script>' }, 1), true, 'vreemde velden doen niets: de host rekent met zijn eigen lichaam');
  assert.equal(N.handleEvent(hw, { k: 'gebruik' }, 1), true, 'het oude bericht blijft werken');
  assert.equal(N.gastGebruik(s.gs[0].gw), true, 'de gast stuurt zijn E als trekbericht');
});

t('een openbare sessie (#450): een gastheer zonder speler telt plek 0 niet mee, en de gast kent zijn sessie uit het welkom', () => {
  const hw = koplozeWereld({ start: { x: 0, y: 0 } });
  N.startHost(hw, INFO, { seed: 5, koploos: true });
  const hub = hw.coopNet.hub;
  hub.zetOpenbaar(true, 'Zomeravond');
  assert.equal(hub.publiek().spelers, 1, 'de lege plek 0 van een koploze gastheer is geen speler');
  const link = createLink({ latency: 0.03, seed: 3 }); N.addGuest(hw, link.a);
  const gw = mkWorld(); N.startClient(gw, link.b, INFO);
  for (let k = 0; k < 120; k++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); }
  assert.equal(hub.publiek().spelers, 1, 'alleen de gast telt');
  assert.deepEqual(gw.coopNet.session.sessie, { id: hub.id, naam: 'Zomeravond' }, 'de gast weet bij welke sessie hij zit');
  // een gewone sessie: de gastheer speelt zelf mee en telt dus wel
  const s = sessie(1); s.step(2);
  s.hw.coopNet.hub.zetOpenbaar(true, 'Met z\'n tweeën');
  assert.equal(s.hw.coopNet.hub.publiek().spelers, 2, 'de gastheer telt mee');
  N.stopCoopNet(hw); N.stopCoopNet(s.hw);
});
t('beheerder (#450): een wachtwoord per sessie, kicken en verbieden; de verbannen gast komt met zijn token niet terug', () => {
  const hw = koplozeWereld({ start: { x: 0, y: 0 } });
  N.startHost(hw, INFO, { seed: 5, koploos: true, wachtwoord: 'zomer' });
  const gasten = [];
  const koppel = (opts = {}) => {
    const link = createLink({ latency: 0.03, seed: opts.seed || 3 }); N.addGuest(hw, link.a);
    const gw = mkWorld(); N.startClient(gw, link.b, INFO, opts.wachtwoord ? { wachtwoord: opts.wachtwoord } : {});
    const g = { gw, link }; gasten.push(g); return g;
  };
  const tik = (secs = 1) => { for (let k = 0; k < 60 * secs; k++) { N.tickCoopNet(hw, 1 / 60); for (const g of gasten) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); } hw.time += 1 / 60; } };
  // zonder het wachtwoord komt er niemand in; met het wachtwoord wel
  const fout = koppel({ seed: 3 }); tik(1);
  assert.equal(fout.gw.coopNet, null, 'de gast zonder wachtwoord speelt weer in zijn eigen spel');
  assert.equal(fout.gw.coopWeigering, 'wachtwoord', 'en weet waarom');
  assert.equal(hw.coopRoster.length, 1, 'alleen plek 0 staat in de lijst');
  const a = koppel({ seed: 4, wachtwoord: 'zomer' }); tik(1);
  assert.equal(a.gw.coopNet.session.status, 'ok'); assert.equal(a.gw.coopNet.session.slot, 1);
  const b = koppel({ seed: 6, wachtwoord: 'zomer' }); tik(1);
  assert.equal(b.gw.coopNet.session.slot, 2);
  // verbieden: plek 2 gaat weg en mag met zijn eigen token niet terug; plek 1 blijft gewoon zitten
  const tokenB = b.gw.coopNet.session.token;
  assert.equal(N.verbiedGast(hw, 2), true); assert.equal(N.verbiedGast(hw, 9), false);
  tik(1);
  assert.equal(b.gw.coopNet, null, 'de verbannen gast is uit het spel');
  assert.deepEqual(hw.coopRoster.map((r) => r.slot), [0, 1], 'de rest speelt door');
  const link = createLink({ latency: 0.03, seed: 9 }); N.addGuest(hw, link.a);
  const terug = new ClientSession(link.b, { info: { ...INFO, wachtwoord: 'zomer' }, caps: N.CAPS, token: tokenB });
  for (let k = 0; k < 120; k++) { N.tickCoopNet(hw, 1 / 60); terug.tick(1 / 60); link.advance(1 / 60); }
  assert.equal(terug.status, 'geweigerd'); assert.equal(terug.rejected, 'verbod', 'het token staat op de lijst van de beheerder');
  // het wachtwoord uitzetten opent de sessie weer; wie al meespeelt blijft zitten
  assert.equal(N.zetWachtwoord(hw, ''), false);
  assert.equal(a.gw.coopNet.session.status, 'ok');
  const open = koppel({ seed: 11 }); tik(1);
  assert.equal(open.gw.coopNet.session.status, 'ok', 'zonder wachtwoord mag iedereen weer');
  N.stopCoopNet(hw);
});
t('de rolstap van de inbraak (#438): een gast doet zijn eigen stuk met E, de gastheer controleert', () => {
  let stap = null;
  registerMissionQueries({ activeStage: () => stap });
  const s = sessie(2);
  s.step(1);
  const { hw } = s;
  const [g1, g2] = s.gs;
  assert.deepEqual(hw.coopRoster.map((r) => r.slot), [0, 1, 2], 'drie spelers');
  const fig2 = hw.coopPartners.find((p) => p.slot === 2);
  assert.ok(fig2, 'plek 2 heeft een lichaam');
  hw.mission = { phase: 'active', index: 3, label: 'Museumkraak', marker: { x: fig2.x, y: fig2.y } };
  stap = { kind: 'crack', label: 'Kraak de vitrine' };
  // wie nog niet J zei is toeschouwer en krijgt geen rol; na J van beide gasten zijn er drie rollen
  s.step(0.2);
  assert.equal(g1.gw.coopHostMissie.mee.length, 1, 'alleen de gastheer speelt nog mee');
  for (const g of s.gs) g.gw.input = { wasPressed: (k) => k === 'j', consume() {}, isDown: () => false, axis: () => 0 };
  s.step(0.2);
  for (const g of s.gs) g.gw.input = undefined;
  s.step(0.2);
  assert.deepEqual(g1.gw.coopHostMissie.mee, [0, 1, 2], 'de gast ziet dezelfde deelnemers als de gastheer');
  // plek 1 is de loper: niet zijn stuk, dus een melding terug en geen vraag
  g1.gw.messages.length = 0;
  N.gastGebruik(g1.gw);
  s.step(0.2);
  assert.ok(g1.gw.messages.some((m) => /kluisspecialist/.test(m)), 'de loper hoort dat de kluis dit doet');
  assert.equal(hw.coopHeistRol.vraag, null, 'de loper opent de kluis niet');
  // plek 2 is de kluis: zijn E komt als vraag bij de gastheer binnen
  g2.gw.messages.length = 0;
  N.gastGebruik(g2.gw);
  s.step(0.2);
  assert.equal(hw.coopHeistRol.vraag, 2, 'de kluis vroeg zijn eigen stap');
  assert.ok(g2.gw.messages.some((m) => /Jij bent de kluisspecialist/.test(m)), 'en weet wat hij moet doen');
  // zonder lopende rolstap gaat de E gewoon naar het gewone gebruik (geen crash, geen vraag)
  stap = null;
  const vraag = hw.coopHeistRol.vraag;
  N.gastGebruik(g2.gw);
  s.step(0.2);
  assert.equal(hw.coopHeistRol.vraag, vraag, 'zonder stap verandert er niets');
  N.stopCoopNet(hw);
  for (const g of s.gs) if (g.gw.coopNet) N.stopCoopNet(g.gw);
  registerMissionQueries({ activeStage: () => null });
});
console.log(`coopnet_test: ${n}/${n} ok`);
