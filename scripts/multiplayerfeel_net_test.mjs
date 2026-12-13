// Game feel per speler, over het net (13-12): een gastheer en een gast in één proces (memtransport), met de echte coopnet.js,
// vehicleimpact.js en multiplayerfeel.js. Bewijst de keten: klap bij de host -> bericht -> world.lastImpact bij de gast.
//   node scripts/multiplayerfeel_net_test.mjs
import assert from 'node:assert/strict';
import * as N from '../game/js/coopnet.js';
import { createLink } from '../game/js/net/memtransport.js';
import { reportImpact, vehicleContacts } from '../game/js/vehicleimpact.js';
import { figures } from '../game/js/coopclient.js';
import { triggerDip, makeDip, dipScale, sharedSession } from '../game/js/gamefeel.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const INFO = { game: 'GDE', proto: 1, version: '1', tiles: '-', story: 'nieuw' };
const mk = (money) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money, wanted: 0, camYaw: 0, time: 0, particles: [], vehicles: [], stats: {}, messages: [], addMessage(m) { this.messages.push(m); } });
const hw = mk(500); N.startHost(hw, INFO, { seed: 3 });
const link = createLink({ latency: 0.02, seed: 7 });
N.addGuest(hw, link.a);
const gw = mk(1000); N.startClient(gw, link.b, INFO, {});
const tik = (k = 30) => { for (let i = 0; i < k; i++) { hw.time += 1 / 60; gw.time += 1 / 60; N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); } };
tik(120);
const slot = gw.coopNet.session.slot;
ok(slot > 0, 'de gast heeft een plek');
ok(typeof hw.coopKlap === 'function' && typeof hw.coopKnal === 'function', 'de host heeft de haken');
ok(!gw.coopKlap && !gw.coopKnal, 'een gast heeft ze niet (hij rekent geen botsingen uit)');

// het voertuig van de gast in de simulatie van de host, met de gast erin
const fig = figures(hw)[slot];
ok(fig, 'de host heeft een figuur voor de gast');
const gastAuto = { id: 'ga', x: 50, y: 0, angle: 0, speed: 14, driver: 'player', coopBestuurder: slot, halfLen: 2.2, halfWid: 0.9 };
const hostAuto = { id: 'ha', x: 0, y: 0, angle: 0, speed: 0, driver: 'player', halfLen: 2.2, halfWid: 0.9 };
// zoals coopbestuur.js stapIn hem achterlaat: de gast bestuurt, de host rijdt zijn voertuig
fig.inVeh = gastAuto; fig.coopVoertuig = true; fig.coopBestuurt = true; fig.stoel = 0;
hw.coopRijders = { [slot]: { slot, v: gastAuto, proxy: { inVehicle: gastAuto }, buiten: 0 } };
hw.vehicles = [gastAuto, hostAuto];
hw.player.x = 40; // de gastheer staat in de buurt

// --- 1. de gast botst: hij voelt het, de gastheer niet -------------------------------------------------------
hw.lastImpact = null; gw.lastImpact = null;
reportImpact(hw, 50, 0, 11.2, gastAuto.driver === 'player', null, gastAuto);
ok(hw.lastImpact === null, 'het beeld van de gastheer schudt niet als de gast botst');
ok(hw.particles.length === 1, 'de botsing zelf is voor iedereen te zien');
tik(20);
ok(gw.lastImpact && Math.abs(gw.lastImpact.strength - 0.8) < 0.011 && gw.lastImpact.net === true, `de gast krijgt de klap met de sterkte van de host (${gw.lastImpact && gw.lastImpact.strength})`);
ok(Math.abs(gw.lastImpact.time - gw.time) < 0.5, 'met zijn eigen klok, zodat schudden en trilling nu beginnen');
{ const d = makeDip(); triggerDip(d, 10, { strength: gw.lastImpact.strength }); ok(sharedSession(gw) && sharedSession(hw) && dipScale(d, 10.01, sharedSession(gw)) === 1 && dipScale(d, 10.01, sharedSession(hw)) === 1, 'in de sessie vertraagt niemands klap de klok, bij de gast niet en bij de gastheer niet'); }
// het pad van voor 13-12, ter vergelijking: zonder de haak ging dezelfde klap naar de gastheer
{ const oud = { time: 1, particles: [], lastImpact: null }; reportImpact(oud, 50, 0, 11.2, true, null, gastAuto); ok(oud.lastImpact && Math.abs(oud.lastImpact.strength - 0.8) < 1e-9, 'zonder de haak (het oude pad) kreeg de gastheer hem'); }

// --- 2. de gastheer botst zelf: alleen hij -------------------------------------------------------------------
hw.player.inVehicle = hostAuto; gw.lastImpact = null; hw.lastImpact = null;
reportImpact(hw, 0, 0, 7, true, null, hostAuto);
tik(20);
ok(hw.lastImpact && hw.lastImpact.strength === 0.5, 'de gastheer voelt zijn eigen klap');
ok(gw.lastImpact === null, 'de gast voelt de klap van de gastheer niet');

// --- 3. ze botsen op elkaar: allebei ----------------------------------------------------------------------------
hw.lastImpact = null; hw.time += 1; gw.time += 1;
reportImpact(hw, 0, 0, 14, true, gastAuto, hostAuto, gastAuto);
tik(20);
ok(hw.lastImpact && hw.lastImpact.strength === 1 && gw.lastImpact && gw.lastImpact.strength === 1, 'op elkaar: allebei ');

// --- 4. schuren langs een muur overspoelt de verbinding niet ---------------------------------------------------
{
  let gezien = 0; const oudHandle = gw.lastImpact; gw.lastImpact = null;
  hw.time += 1;
  for (let i = 0; i < 60; i++) { hw.time += 1 / 60; reportImpact(hw, 50, 0, 3, true, null, gastAuto); N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); if (gw.lastImpact) { gezien++; gw.lastImpact = null; } }
  tik(10); if (gw.lastImpact) gezien++;
  ok(gezien >= 3 && gezien <= 10, `een seconde schuren: ${gezien} berichten, geen 60`);
  void oudHandle;
}

// --- 5. een ontploffing: ieder naar zijn eigen afstand ------------------------------------------------------------
gastAuto.x = 200; gastAuto.y = 0; hw.player.x = 180; gw.lastImpact = null; hw.time += 1; tik(2);
hw.coopKnal(210, 0); // 10 m van de gast
tik(20);
ok(gw.lastImpact && gw.lastImpact.blast === true && gw.lastImpact.strength === 1, `een knal op 10 m komt vol aan (${gw.lastImpact && gw.lastImpact.strength})`);
gw.lastImpact = null; hw.time += 1;
hw.coopKnal(900, 900);
tik(20);
ok(gw.lastImpact === null, 'een knal ver weg voelt hij niet');

// --- 6. rakelings: de host rekent, de gast krijgt het geld en de teller ----------------------------------------------
{
  const verkeer = { id: 'vk', x: 9, y: 2.9, angle: 0, speed: 40 / 3.6, halfLen: 2.2, halfWid: 0.9 };
  gastAuto.x = 0; gastAuto.y = 0; gastAuto.speed = 50 / 3.6; gastAuto.airborne = false;
  hw.vehicles = [gastAuto, verkeer]; hw.player.inVehicle = null;
  ok(hw.coopRijders[slot] && hw.coopRijders[slot].v === gastAuto, 'de gast rijdt nog');
  vehicleContacts.head = 0;
  const geld0 = gw.money, host0 = hw.money, t0 = hw.time;
  for (let i = 0; i < 14 * 60; i++) {
    hw.time += 1 / 60; gw.time += 1 / 60; const t = hw.time - t0;
    gastAuto.x = (50 / 3.6) * t; verkeer.x = 9 + (40 / 3.6) * t; hw.player.x = gastAuto.x - 30; // de gastheer blijft in de buurt
    N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60);
  }
  tik(20);
  ok(gw.money > geld0 && gw.money - geld0 <= 15, `de gast verdient zijn rakelings (€${gw.money - geld0})`);
  ok(hw.money === host0, 'de gastheer krijgt niets voor de pass van de gast');
  ok((gw.coopVerdiend || 0) >= gw.money - geld0, 'het gaat mee in de eigen save van de gast');
  // --- 7. een sprong ---
  const geld1 = gw.money;
  gastAuto.airborne = true; gastAuto.vz = -6; tik(72);
  gastAuto.x += 30; gastAuto.airborne = false; gastAuto.vz = 0; gastAuto.landHit = 6;
  gw.coopLandKlap = null;
  tik(30);
  ok(gw.money - geld1 >= 5 && gw.money - geld1 <= 30, `de sprongbonus van de gast (€${gw.money - geld1})`);
  ok(gw.coopLandKlap && Math.abs(gw.coopLandKlap.land - 6) < 0.06, 'en de harde landing voor fx3d.js bij de gast');
  ok(hw.money === host0, 'nog steeds niets voor de gastheer');
}

// --- 8. een gast vertrouwt de host niet, een host neemt de berichten niet aan ---------------------------------------
{
  const g0 = gw.money; gw.time += 5;
  ok(N.handleEvent(gw, { k: 'rijbonus', t: 'r', c: 1, g: 1e9, n: 1 }, 0) === true && gw.money - g0 === 45, 'een bedrag van een miljard wordt €45');
  ok(N.handleEvent(gw, { k: 'rijbonus', t: 'r', c: 1, g: 45, n: 1 }, 0) === false && gw.money - g0 === 45, 'en meteen nog een keer telt niet');
  ok(N.handleEvent(gw, { k: 'klap', s: 'x' }, 0) === false && N.handleEvent(gw, { k: 'rijbonus', t: 'q', g: 5 }, 0) === false, 'onzin doet niets');
  const h0 = hw.money; hw.lastImpact = null;
  ok(N.handleEvent(hw, { k: 'klap', s: 100 }, 1) === false && hw.lastImpact === null, 'de gastheer neemt geen klap aan van een gast');
  ok(N.handleEvent(hw, { k: 'rijbonus', t: 'r', c: 1, g: 45, n: 1 }, 1) === false && hw.money === h0, 'en geen rijbonus');
}

// --- 9. de uitslag van een opdracht: het bericht werkt nog, ook zonder scherm (Node) ----------------------------------
{
  gw.coopGroep = { id: 'm1', label: 'De pinautomaat', deelnemer: true }; gw.messages.length = 0;
  ok(N.handleEvent(gw, { k: 'uitslag', ok: true, label: 'De pinautomaat', id: 'm1', deel: 600 }, 0) === true && gw.messages.some((m) => /gelukt/.test(m)), 'de uitslag komt aan en de regel tekst blijft');
}

// --- 10. de sessie stopt: de haken zijn weg ---------------------------------------------------------------------------
N.stopCoopNet(hw);
ok(hw.coopKlap === null && hw.coopKnal === null, 'na de sessie is alles weer zoals alleen spelen');
hw.lastImpact = null;
reportImpact(hw, 0, 0, 7, true, null, gastAuto);
ok(hw.lastImpact && hw.lastImpact.strength === 0.5, 'en de klap is weer van de speler van het apparaat');

console.log(`multiplayerfeel_net_test: ${n} ok`);
