// De vrachtschermen (#1570 tot en met #1576): de viewmodellen, de HTML met de componenten van het ontwerpsysteem en de acties met een nepwereld.
// Pure test: geen DOM, geen echte opslag.
//   node scripts/vrachtui_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const VS = await import('../game/js/vrachtstaat.js');
const M = await import('../game/js/vrachtmodel.js');
const U = await import('../game/js/vrachtui.js');
const { VEHICLE_STOCK } = await import('../game/js/shopdata.js');
const { makeOrder } = await import('../game/js/vrachtbeurs.js');

let n = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 4).join(' | ')); process.exitCode = 1; } };
const wereld = (money = 5000) => ({ money, time: 0, msgs: [], addMessage(m) { this.msgs.push(m); } });

t('de prijzen in het scherm zijn de winkelprijzen', () => {
  for (const [id, p] of Object.entries(M.TRUCK_PRICE)) assert.equal(VEHICLE_STOCK[id].price, p, id);
});
t('beurs: rijen per rang, slot met reden, gekozen rij, lege staat', () => {
  VS.resetVracht();
  const m1 = M.beursModel({ rank: 1, board: VS.boardFor(1) });
  assert.ok(m1.rows.length >= 4 && m1.rows.every((r) => !r.slot));
  const m6 = M.beursModel({ rank: 6, board: VS.boardFor(6), chosen: VS.boardFor(6)[0] });
  assert.equal(m6.rows.filter((r) => r.gekozen).length, 1);
  const slot = M.beursModel({ rank: 1, board: [makeOrder(1, 'groningen', 'short', 6)].map((o) => ({ ...o, cargo: 'verf', kind: 'dangerous', minRank: 4 })) });
  assert.equal(slot.rows[0].slot, true); assert.match(slot.rows[0].reden, /gevaarlijke-stoffenbewijs/);
  assert.ok(M.beursModel({ rank: 1, board: [] }).leeg.actie === 'ververs');
});
t('beurs-HTML: de componenten, één gele knop-klasse, geen kale tekst met HTML-tekens', () => {
  VS.resetVracht();
  const h = U.beursHtml(M.beursModel({ rank: 3, board: VS.boardFor(3) }));
  for (const c of ['ds-z-rij', 'ds-z-feit', 'ds-z-chip', 'ds-z-tussenkop', 'ds-z-segment', 'data-vr-act="kies"']) assert.ok(h.includes(c), c);
  assert.ok(!/<script|onclick=/i.test(h));
  const evil = U.beursHtml(M.beursModel({ rank: 3, board: VS.boardFor(3), assist: 1, takeover: { priceLeft: '<img src=x onerror=1>' } }));
  assert.ok(!evil.includes('<img src=x'), 'uitvoer is geëscaped');
});
t('wagenpark: leeg, koop gesloten onder rang 3, onderdelen en chauffeurs', () => {
  VS.resetVracht(); const s = VS.vracht();
  const laag = M.parkModel({ fleet: s.fleet, rank: 2, money: 9999, driver: s.driver });
  assert.ok(laag.leeg && laag.koop.every((k) => k.slot && !k.kan));
  assert.match(U.parkHtml(laag), /Nog geen eigen truck/);
  const w = wereld(9999);
  assert.equal(U.vrachtActie(w, 'koop', 'bakwagen', 2).ok, false);
  assert.equal(U.vrachtActie(w, 'koop', 'bakwagen', 3).ok, true);
  assert.equal(w.money, 9999 - 2600); assert.equal(s.fleet.trucks.length, 1);
  assert.equal(U.vrachtActie(w, 'onderdeel', 't1|engine', 3).ok, true); assert.equal(w.money, 9999 - 2600 - 900);
  assert.equal(U.vrachtActie(w, 'onderdeel', 't1|engine', 3).ok, false, 'trap 2 vraagt rang 4');
  const park = M.parkModel({ fleet: s.fleet, rank: 5, money: w.money, driver: s.driver, seed: 3 });
  assert.equal(park.trucks.length, 1); assert.ok(park.kandidaten.length >= 1);
  const h = U.parkHtml(park);
  assert.ok(h.includes('ds-z-balk') && h.includes('data-vr-act="huur"'));
});
t('geld te weinig: niets gebeurt', () => {
  VS.resetVracht(); const w = wereld(100);
  assert.equal(U.vrachtActie(w, 'koop', 'sjouwer', 6).ok, false); assert.equal(w.money, 100); assert.equal(VS.vracht().fleet.trucks.length, 0);
});
t('chauffeur inhuren, opdracht kiezen en op rit sturen, oogsten na afloop', () => {
  VS.resetVracht(); const w = wereld(20000), s = VS.vracht();
  U.vrachtActie(w, 'koop', 'bakwagen', 5);
  const c = (M.parkModel({ fleet: s.fleet, rank: 5, money: w.money, driver: s.driver, seed: s.boardSeed }).kandidaten[0]);
  assert.equal(U.vrachtActie(w, 'huur', c.id, 5).ok, true);
  assert.equal(U.vrachtActie(w, 'stuur', c.id, 5).ok, false, 'zonder gekozen opdracht kan hij niet weg');
  const o = VS.boardFor(5)[0]; U.vrachtActie(w, 'kies', o.id, 5);
  assert.equal(s.chosen.id, o.id);
  assert.equal(U.vrachtActie(w, 'stuur', c.id, 5).ok, true); assert.equal(s.chosen, null); assert.equal(s.fleet.jobs.length, 1);
  assert.equal(U.vrachtOogst(w), 0, 'nog onderweg');
  const geld = w.money; w.time = 1e6;
  const total = U.vrachtOogst(w);
  assert.ok(total > 0 && w.money === geld + total);
  assert.equal(U.vrachtOogst(w), 0, 'een rit wordt één keer uitbetaald');
});
t('hulp, verversen en onbekende acties', () => {
  VS.resetVracht(); const w = wereld();
  assert.equal(U.vrachtActie(w, 'hulp', '2', 1).ok, true); assert.equal(VS.vracht().assist, 2);
  assert.equal(U.vrachtActie(w, 'hulp', '9', 1).ok, false); assert.equal(VS.vracht().assist, 2);
  const seed = VS.vracht().boardSeed; U.vrachtActie(w, 'ververs', null, 1); assert.notEqual(VS.vracht().boardSeed, seed);
  assert.equal(U.vrachtActie(w, 'kies', 'bestaatniet', 1).ok, false);
  assert.equal(U.vrachtActie(w, 'verzonnen', 'x', 1).ok, false);
  assert.doesNotThrow(() => U.vrachtActie(null, 'konvooi-begin', null, 1));
});
t('konvooi: leeg zonder medespelers, met medespelers beginnen en overdragen met redenen', () => {
  const alleen = M.konvooiModel({ members: [], me: 0, players: [{ slot: 0, lokaal: true, x: 0, y: 0 }], rank: 4 });
  assert.ok(alleen.leeg && !alleen.kanBeginnen);
  const samen = M.konvooiModel({ members: [0, 1], me: 0, names: { 1: 'Tessa' }, players: [{ slot: 0, lokaal: true, x: 0, y: 0 }, { slot: 1, lokaal: false, x: 400, y: 0 }], job: { order: makeOrder(2, 'groningen', 'short', 3), doneFrac: 0.3, leg: 0, speed: 0 }, rank: 4 });
  assert.equal(samen.meedoen, true); assert.equal(samen.over[0].kan, false); assert.match(samen.over[0].reden, /te ver/);
  const dicht = M.konvooiModel({ members: [], me: 0, players: [{ slot: 0, lokaal: true, x: 0, y: 0 }, { slot: 1, lokaal: false, x: 4, y: 0 }], job: { order: makeOrder(2, 'groningen', 'short', 3), doneFrac: 0.3, leg: 0, speed: 0 }, rank: 4 });
  assert.equal(dicht.kanBeginnen, true); assert.equal(dicht.over[0].kan, true);
  const h = U.konvooiHtml(dicht); assert.ok(h.includes('data-vr-act="konvooi-begin"') && h.includes('data-vr-act="overdragen"'));
  const vraag = U.konvooiHtml(M.konvooiModel({ members: [], me: 0, names: { 2: 'Henk' }, ask: { owner: 2 }, players: [{ slot: 2, lokaal: false, x: 0, y: 0 }], rank: 3 }));
  assert.match(vraag, /Henk vraagt: meerijden/); assert.ok(vraag.includes('konvooi-ja'));
});
t('het hele paneel: tabs, wisselen, drie schermen tekenen zonder fout', () => {
  VS.resetVracht(); const w = wereld();
  for (const tb of ['beurs', 'park', 'konvooi']) { U.zetTab(tb); const h = U.vrachtPaneelHtml(w, 4); assert.ok(h.includes('vr-paneel') && h.includes(`data-vr-tab="${tb}"`)); assert.ok(h.includes('aria-checked="true"')); }
  assert.equal(U.zetTab('onzin'), 'konvooi');
  U.zetTab('beurs');
});
t('geen echte merken, geen winterwoorden en alleen Nederlands in de schermteksten', () => {
  VS.resetVracht(); const w = wereld(); let alles = '';
  for (const tb of ['beurs', 'park', 'konvooi']) { U.zetTab(tb); alles += U.vrachtPaneelHtml(w, 6); }
  assert.ok(!/\b(Scania|Volvo|DAF|Mercedes|Shell|Euro Truck)\b/.test(alles));
  assert.ok(!/\b(winter|sneeuw|ijzel|vorst)\b/i.test(alles));
  U.zetTab('beurs');
});
t('tanken in het wagenpark: betaalt per liter, vult de tank, weigert bij vol of bij te weinig geld', () => {
  VS.resetVracht(); const d = VS.vracht().driver; d.fuelL = d.tankL * 0.2;
  const w = wereld(5000), voor = d.fuelL, res = U.vrachtActie(w, 'tank', null, 3);
  assert.equal(res.ok, true); assert.ok(d.fuelL > voor && Math.abs(d.fuelL - d.tankL) < 0.5, 'tank vol'); assert.ok(w.money < 5000, 'geld af');
  assert.equal(U.vrachtActie(w, 'tank', null, 3).ok, false, 'vol');
  d.fuelL = 0; const arm = wereld(0); assert.equal(U.vrachtActie(arm, 'tank', null, 3).ok, false); assert.equal(arm.money, 0);
});
console.log(`vrachtui_test: ${n} tests`);
