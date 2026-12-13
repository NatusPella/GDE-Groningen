// Samen spelen (#1563): de rondvlucht en de Kadedienst voor elke speler. Een gast start zijn eigen dienst in zijn Kist of rondvaartboot
// (G, Backspace stopt): de host draait een eigen dienstinstantie per gast, de meldingen en het loon gaan naar de gast, de host
// merkt niets. De dienst zelf (activities.js) is dezelfde als op het scherm van de host; hier zit hij achter een nep-instantie.
//   node scripts/coop/dienstgast_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const D = await import('../../game/js/coopdienst.js');
const { createLink } = await import('../../game/js/net/memtransport.js');
const N = await import('../../game/js/coopnet.js');
const { loopbaanVerdien } = await import('../../game/js/loopbaanlive.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ' + naam); };
const bron = (f) => fs.readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8');

function nepMaker(log) {
  return (id, gast) => {
    let run = false, ticks = 0;
    return {
      past: (w) => !!(w.player && w.player.inVehicle && w.player.inVehicle.soort === (id === 'vluchtdienst' ? 'kist' : 'boot')),
      startNu: (w) => { run = true; gast.melding(`${id} gestart`); log.push(['start', id, w.sideJobOwner]); return true; },
      loopt: () => run,
      tick: (dt, w) => { ticks++; if (gast.stop() || gast.dood(w)) { run = false; gast.banner({ title: 'KLAAR', reason: 'afgebroken', reward: 0 }); } },
      quit: () => { run = false; log.push(['quit', id]); },
      ticks: () => ticks,
    };
  };
}
function wereld(inVeh) {
  const meld = [];
  const w = { time: 1, coopFigures: { 2: { slot: 2, x: 5, y: 5, inVeh, state: 'alive' } }, coopMeld: (s, tk) => meld.push([s, tk]), wanted: 0, coopDeel: null };
  return { w, meld };
}

t('een gast in een Kist start de rondvlucht, in een rondvaartboot de Kadedienst; zonder voertuig krijgt hij een reden', () => {
  const log = [];
  D.zetDienstMaker(nepMaker(log));
  let { w, meld } = wereld(null);
  assert.equal(D.gastDienstStart(w, 2).ok, false);
  assert.match(meld.at(-1)[1], /Stap eerst in/);
  ({ w, meld } = wereld({ soort: 'kist' }));
  assert.deepEqual(D.gastDienstStart(w, 2), { ok: true, id: 'vluchtdienst' });
  assert.ok(D.dienstVan(w, 2));
  assert.equal(log[0][2], 2, 'de dienst draait voor plek 2, niet voor de host');
  ({ w } = wereld({ soort: 'boot' }));
  assert.equal(D.gastDienstStart(w, 2).id, 'vaardienst');
  ({ w, meld } = wereld({ soort: 'fiets' }));
  assert.equal(D.gastDienstStart(w, 2).ok, false);
  assert.match(meld.at(-1)[1], /geen dienst/);
});
t('de host tikt de dienst per gast; stop, uitstappen en wegvallen ruimen hem op', () => {
  const log = [];
  D.zetDienstMaker(nepMaker(log));
  const { w } = wereld({ soort: 'kist' });
  assert.equal(D.gastDienstStart(w, 2).ok, true);
  assert.equal(D.gastDienstStart(w, 2).ok, false, 'één dienst tegelijk');
  D.tikGastDiensten(w, 0.1); assert.ok(D.dienstVan(w, 2));
  assert.equal(D.dienstBericht(w, 2, D.dienstEvent('stop')), true);
  D.tikGastDiensten(w, 0.1); assert.equal(D.dienstVan(w, 2), null, 'na stop is de dienst weg');
  assert.equal(D.gastDienstStart(w, 2).ok, true);
  delete w.coopFigures[2];
  D.tikGastDiensten(w, 0.1); assert.equal(D.dienstVan(w, 2), null, 'een gast die wegvalt neemt zijn dienst niet mee');
  assert.ok(log.some((l) => l[0] === 'quit'));
  assert.equal(D.dienstBericht(w, 0, D.dienstEvent('start')), false, 'plek 0 is de host: geen gastbericht');
  assert.equal(D.dienstBericht(w, 2, { k: 'dienst', a: 'hacken' }), false);
});
t('het loon van een gastdienst gaat als bericht naar zijn eigen kas en laat het geld en de loopbaan van de host met rust', () => {
  const calls = [];
  const w = { gastWereld: true, sideJobOwner: 2, money: 100, coopDeel: (b, info) => calls.push([b, info]) };
  const r = loopbaanVerdien(w, 'lucht', 120, { xp: 30, n: 1, uniek: 'vluchtdienst', deel: false });
  assert.equal(r, 120);
  assert.equal(w.money, 100, 'de host krijgt niets');
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 120);
  assert.deepEqual(calls[0][1].slots, [2]);
  assert.equal(calls[0][1].vak, 'lucht'); assert.equal(calls[0][1].xp, 30);
});
t('echte sessie: het bericht van de gast bereikt de host en start en stopt zijn dienst', () => {
  const log = [];
  D.zetDienstMaker(nepMaker(log));
  const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
  const toets = () => ({ wasPressed: () => false, isDown: () => false, axis: () => [0, 0] });
  const mk = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });
  const hw = mk();
  N.startHost(hw, INFO, { seed: 5, max: 4 });
  const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 });
  N.addGuest(hw, link.a);
  const gw = mk();
  N.startClient(gw, link.b, INFO, {});
  const stap = (secs) => { for (let k = 0; k < 60 * secs; k++) { N.tickCoopNet(hw, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); gw.time += 1 / 60; hw.time += 1 / 60; } };
  stap(1.5);
  const fig = Object.values(hw.coopFigures || {}).find((f) => f && f.slot >= 1);
  assert.ok(fig, 'de gast is een figuur bij de host');
  const veh = { soort: 'kist' };
  Object.defineProperty(fig, 'inVeh', { get: () => veh, set: () => {}, configurable: true }); // stepFigures zet een voertuig dat niet in de wereld staat terug: hier blijft hij staan
  const stapMet = stap;
  assert.equal(typeof gw.coopDienst, 'function', 'de gast kan een dienstbericht sturen');
  gw.coopDienst(D.dienstEvent('start')); stapMet(0.5);
  assert.ok(D.dienstVan(hw, fig.slot), 'de host draait zijn dienst');
  gw.coopDienst(D.dienstEvent('stop')); stapMet(0.5);
  assert.equal(D.dienstVan(hw, fig.slot), null, 'stop haalt hem weg');
});
t('bedrading: G en Backspace in de gastlus, de tik op de host, opruimen bij weggaan, en de dienst-instantie in activities.js', () => {
  assert.match(bron('coopgastlokaal.js'), /wasPressed\('g'\)[^\n]*coopDienst\(dienstEvent\('start'\)\)/);
  assert.match(bron('coopnet.js'), /tikGastDiensten\(world, dt\)/);
  assert.match(bron('coopnet.js'), /gastDienstWeg\(world, slot\)/);
  assert.match(bron('coopnet.js'), /case 'dienst': return/);
  const a = bron('activities.js');
  assert.match(a, /zetDienstMaker\(\(id, gast\)/);
  assert.match(a, /dienstActiviteit\(DIENST_CFG\.vluchtdienst = \{/);
  assert.match(a, /dienstActiviteit\(DIENST_CFG\.vaardienst = \{/);
  assert.match(a, /startNu: probeerStart/);
});
await import('../../game/js/activities.js'); // registreert de echte maker (zetDienstMaker)
t('de echte dienstinstantie (activities.js): een Kist buiten een veld wordt geweigerd met een melding aan de gast, niet aan de host', () => {
  const meld = [];
  const w = { time: 1, wanted: 0, vehicles: [], messages: [], addMessage(m) { this.messages.push(m); }, coopMeld: (s, tk) => meld.push([s, tk]), coopFigures: { 1: { slot: 1, x: 0, y: 0, state: 'alive', inVeh: { isPlane: true, x: 0, y: 0, z: 0, onGround: true, plane: {} } } } };
  const r = D.gastDienstStart(w, 1);
  assert.equal(r.ok, false);
  assert.match(meld.at(-1)[1], /Zoek eerst een veld/);
  assert.equal(w.messages.length, 0, 'de host hoort er niets van');
  assert.equal(D.dienstVan(w, 1), null);
});
const B = await import('../../game/js/coopbestuur.js');
t('politieauto (#1565): een eigen politieauto bestuurt zijn eigenaar, een dienstwagen niet', () => {
  const eigen = { model: 'police', isPolice: true, coopBezit: { slot: 2, id: 'x', recht: 'ik' } };
  assert.equal(B.weigerReden(eigen, 2), null, 'de eigenaar rijdt zijn eigen politieauto');
  assert.equal(B.weigerReden(eigen, 3), 'gedeeld', 'een ander niet zonder delen');
  assert.equal(B.weigerReden({ model: 'police', isPolice: true }, 2), 'niet', 'een dienstwagen van de politie is niet voor een gast');
});
console.log(`dienstgast_test: ${n} tests ok`);
