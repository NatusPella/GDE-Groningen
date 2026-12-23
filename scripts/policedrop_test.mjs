// Besluit eigenaar 11-12 (#1460): een neergeslagen agent laat zijn dienstpistool vallen, iedere speler mag het oppakken en wie het oppakt
// krijgt een ster erbij. De pure regels (policedrop.js), het oppakken (roadragerules.js pickupPlan), de reden op de kaart (wantedwhy.js) en
// Samen spelen: de soort in de staat van het rekwisiet (heen en terug over de draad), de host haalt de drop weg en zet de ster bij de gast,
// de gast krijgt het wapen in zijn eigen spel (coopnet.js handleEvent 'oppak' en 'wapenop'). Geen netwerk, geen opslag.
//   node scripts/policedrop_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as P from '../game/js/policedrop.js';
import { pickupPlan, dropLabel, DROP_INFO } from '../game/js/roadragerules.js';
import { wantedWhyText } from '../game/js/wantedwhy.js';
import { verzamelRekwisieten, codeerRekwisieten, leesRekwisieten } from '../game/js/coopextra.js';
import { handleEvent } from '../game/js/coopnet.js';
import { wantedVan, zetWantedVan } from '../game/js/coopgezocht.js';

let n = 0;
const ok = (naam, f) => { f(); n++; };
const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

ok('wanneer een agent zijn wapen verliest', () => {
  const agent = (o = {}) => ({ isCop: true, state: 'wander', ragdoll: { t: 0 }, ...o });
  assert.ok(P.copDropsWeapon(agent(), true), 'neergeslagen door een speler');
  assert.ok(P.copDropsWeapon(agent({ ragdoll: null, state: 'dead' }), true), 'uitgeschakeld door een speler');
  assert.ok(!P.copDropsWeapon(agent({ ragdoll: null }), true), 'alleen geraakt, staat nog: niets');
  assert.ok(!P.copDropsWeapon(agent(), false), 'niet door een speler (verkeer, een ander): niets');
  assert.ok(!P.copDropsWeapon(agent({ weaponDropped: true }), true), 'één keer per agent');
  assert.ok(!P.copDropsWeapon({ isCop: false, ragdoll: {} }, true), 'een voetganger heeft geen dienstwapen');
  for (const k of ['scene', 'scripted', 'missionCrowd', 'jobPed']) assert.ok(!P.copDropsWeapon(agent({ [k]: true }), true), 'niet in een scène of missie: ' + k);
  assert.ok(!P.copDropsWeapon(null, true));
  assert.equal(P.POLICE_WEAPON, 'pistol');
});

ok('een ster erbij, nooit boven de vijf', () => {
  assert.deepEqual([0, 1, 3, 4, 5, 9, -2, NaN, undefined].map(P.policePickupWanted), [1, 2, 4, 5, 5, 5, 1, 1, 1]);
  const t = wantedWhyText(P.POLICE_PICKUP_WHY);
  assert.ok(t && t.split(/\s+/).length <= 14, 'de reden staat op de kaart, kort');
});

ok('oppakken: het dienstpistool vult de patronen van het pistool', () => {
  const a = pickupPlan('pistol', 0);
  assert.ok(a.ok && a.ammo === 12 && /dienstpistool/.test(a.msg) && /Toets 2/.test(a.msg));
  const b = pickupPlan('pistol', 30);
  assert.ok(b.ok && b.ammo === 42 && /\+12 patronen/.test(b.msg));
  assert.equal(pickupPlan('pistol', 245).ammo, 250, 'tot de rand van de winkel (250)');
  const c = pickupPlan('pistol', 250);
  assert.ok(!c.ok && c.msg === 'Je pistool zit al vol.');
  assert.match(pickupPlan('waterpistool', 30).msg, /\+30 water/, 'het waterpistool zegt nog steeds water');
  assert.equal(dropLabel('pistol'), 'Dienstpistool oppakken');
  assert.equal(P.dropSub({ police: true }, a), 'Van de agent, kost een ster', 'de prompt zegt vooraf wat het kost');
  assert.equal(P.dropSub({}, pickupPlan('klomp', 0)), 'Van de grond');
  assert.equal(P.dropSub({ police: true }, c), c.msg);
});

ok('de soort in één byte, heen en terug', () => {
  for (const key of Object.keys(DROP_INFO)) for (const police of [false, true]) {
    const s = P.dropState({ key, police });
    assert.ok(s >= 1 && s <= 255);
    assert.deepEqual(P.dropFromState(s), { key, police });
  }
  assert.deepEqual(P.dropFromState(0), { key: null, police: false }, 'een oudere host zet geen staat: onbekend');
  assert.equal(P.DROP_KEYS.indexOf('klomp'), 0, 'de oude soorten houden hun nummer (achteraan toevoegen)');
});

ok('Samen spelen: de gast ziet de soort na de draad', () => {
  const drops = [{ id: 7, key: 'pistol', x: 10, y: 5, gz: 0.2, police: true }, { id: 8, key: 'klomp', x: 30, y: 5, gz: 0 }];
  const bron = () => drops.map((d) => ({ soort: 'wapendrop', id: d.id, x: d.x, y: d.y, z: d.gz, staat: P.dropState(d) }));
  const stukken = codeerRekwisieten(verzamelRekwisieten([{ x: 0, y: 0 }], bron));
  const terug = stukken.flatMap((b) => leesRekwisieten(b));
  const gezien = P.guestDrops(terug);
  const pis = gezien.find((d) => d.id === 7), kl = gezien.find((d) => d.id === 8);
  assert.ok(pis && pis.key === 'pistol' && pis.police === true && Math.abs(pis.x - 10) < 0.1);
  assert.ok(kl && kl.key === 'klomp' && kl.police === false);
  assert.equal(P.nearestDropAt(gezien, 10.5, 5.5), pis);
  assert.equal(P.nearestDropAt(gezien, 20, 5), null, 'buiten bereik');
});

ok('Samen spelen: de host haalt de drop weg en zet de ster bij de gast', () => {
  const world = { weaponDrops: [{ id: 1, key: 'pistol', x: 0, y: 0, police: true }, { id: 2, key: 'bezem', x: 50, y: 0 }], wanted: 0 };
  const deps = { wantedVan, zetWantedVan };
  assert.equal(P.guestPickupAtHost(world, 2, { x: 9, y: 0 }, deps), null, 'te ver: niets');
  assert.equal(P.guestPickupAtHost(world, 2, { x: 0.5, y: 0, inVeh: {} }, deps), null, 'in een voertuig: niets');
  assert.equal(P.guestPickupAtHost(world, 0, { x: 0.5, y: 0 }, deps), null, 'alleen een gast (plek 1 of hoger)');
  const uit = P.guestPickupAtHost(world, 2, { x: 0.5, y: 0 }, deps);
  assert.deepEqual(uit, { k: 'wapenop', w: 'pistol', p: true });
  assert.equal(world.weaponDrops.length, 1, 'de drop is weg, voor iedereen');
  assert.equal(wantedVan(world, 2), 1, 'de ster is voor de gast');
  assert.equal(world.wanted, 0, 'de opener houdt zijn eigen niveau');
  const b = P.guestPickupAtHost(world, 2, { x: 49.5, y: 0 }, deps);
  assert.deepEqual(b, { k: 'wapenop', w: 'bezem', p: false });
  assert.equal(wantedVan(world, 2), 1, 'een bezem kost niets');
});

ok('Samen spelen: de gast krijgt het wapen in zijn eigen spel', () => {
  assert.deepEqual(P.leesWapenOp({ k: 'wapenop', w: 'pistol', p: true }), { key: 'pistol', police: true });
  assert.equal(P.leesWapenOp({ k: 'wapenop', w: 'uzi' }), null, 'alleen een soort die kan vallen');
  assert.equal(P.leesWapenOp({ k: 'wapen', w: 'pistol' }), null);
  const g = { ammo: { fists: Infinity }, weapon: 'fists' };
  assert.ok(P.applyPickup(g, 'pistol').ok && g.ammo.pistol === 12 && g.weapon === 'pistol');
  const vol = { ammo: { pistol: 250 }, weapon: 'pistol' };
  assert.ok(!P.applyPickup(vol, 'pistol').ok && vol.ammo.pistol === 250);
  const metKlomp = { ammo: { fists: Infinity, klomp: 1 }, weapon: 'klomp' };
  assert.ok(P.applyPickup(metKlomp, 'pistol').ok && metKlomp.weapon === 'klomp', 'wie al een wapen in de hand heeft, houdt het');
  const leeg = { ammo: { fists: Infinity }, weapon: 'uzi' };
  assert.ok(P.applyPickup(leeg, 'pistol').ok && leeg.weapon === 'pistol', 'een wapen dat je niet meer hebt: het nieuwe in de hand');
});

ok('Samen spelen: de berichten via handleEvent', () => {});
{
  const verstuurd = [];
  const host = {
    coopNet: { role: 'host', hub: { announce: (b, slot) => { verstuurd.push([b, slot]); return true; } } },
    coopFigures: { 1: { slot: 1, x: 3, y: 4 } }, weaponDrops: [{ id: 3, key: 'pistol', x: 3.5, y: 4, police: true }], wanted: 2,
  };
  assert.equal(handleEvent(host, { k: 'oppak' }, 1), true);
  assert.deepEqual(verstuurd, [[{ k: 'wapenop', w: 'pistol', p: true }, 1]]);
  assert.equal(host.weaponDrops.length, 0);
  assert.equal(wantedVan(host, 1), 1, 'de gast had nul sterren, nu één');
  assert.equal(host.wanted, 2, 'de opener niet');
  assert.equal(handleEvent(host, { k: 'oppak' }, 1), false, 'niets meer te pakken');
  assert.equal(handleEvent(host, { k: 'oppak' }, 0), false, 'van de host zelf: niets');
  const meld = [];
  const gast = { coopNet: { role: 'client' }, ammo: {}, weapon: 'fists', addMessage: (t) => meld.push(t) };
  assert.equal(handleEvent(gast, { k: 'wapenop', w: 'pistol', p: true }), true);
  assert.equal(gast.ammo.pistol, 12);
  assert.ok(meld.some((t) => /dienstpistool/.test(t)) && meld.some((t) => t === wantedWhyText(P.POLICE_PICKUP_WHY)), meld.join(' | '));
  assert.equal(handleEvent(host, { k: 'wapenop', w: 'pistol' }, 1), false, 'een host neemt geen wapen aan van een gast');
  assert.equal(handleEvent(gast, { k: 'oppak' }, 0), false, 'een gast verwerkt geen oppakverzoek');
  n++;
}

// #1298: de opener raapt echt op met E (weapondrops.js), in plaats van een regex op de brontekst. Zonder three.js: SKIP.
await import('./node3d.mjs');
let WD = null;
try { WD = await import('../game/js/weapondrops.js'); } catch (e) { (await import('./lib/threeskip.mjs')).skipIfThreeMissing('policedrop_test.mjs', e); }
ok('de opener raapt een politiewapen op: wapen, drop weg, een ster erbij; een bezem kost niets', () => {
  const toetsen = new Set(['e']), meld = [];
  const input = { wasPressed: (k) => toetsen.has(k), consume: (k) => toetsen.delete(k) };
  const w = { time: 5, wanted: 1, ammo: {}, weapon: 'fists', player: { x: 0, y: 0 }, input, addMessage: (t) => meld.push(t),
    weaponDrops: [{ id: 1, key: 'pistol', x: 0.3, y: 0, police: true }] };
  assert.equal(WD.weaponDropPrompt(w).id, 'drop-1');
  assert.equal(WD.tryWeaponDropInteract(w), true);
  assert.equal(w.ammo.pistol, 12);
  assert.equal(w.weaponDrops.length, 0);
  assert.equal(wantedVan(w, 0), P.policePickupWanted(1));
  assert.ok(P.policePickupWanted(1) > 1, 'een ster erbij');
  assert.equal(toetsen.size, 0, 'E is verbruikt');
  toetsen.add('e'); w.weaponDrops.push({ id: 2, key: 'bezem', x: 0, y: 0 });
  const voor = wantedVan(w, 0);
  assert.equal(WD.tryWeaponDropInteract(w), true);
  assert.equal(wantedVan(w, 0), voor, 'een bezem kost niets');
});

ok('bedrading', () => {
  const wd = lees('weapondrops.js');
  assert.ok(/if \(world\.coopRole === 'client'\) return guestDropPrompt\(world\);/.test(wd), 'de gast ziet een prompt bij de drops van de host');
  assert.ok(/staat: dropState\(d\)/.test(lees('coopbronnen.js')), 'de soort gaat mee in het rekwisiet');
});

// #1298: E van een gast bij een drop, door de echte gastlus (coopgastlokaal.js) in plaats van een regex op de brontekst
if (WD) {
  const E = await import('../game/js/coopextra.js');
  const { updateGastLokaal } = await import('../game/js/coopgastlokaal.js');
  const { gastWereld } = await import('./lib/gastwereld.mjs');
  const bijDrop = (key, ammo) => {
    const stand = E.nieuweStand(); stand.at = 1;
    const data = E.codeerRekwisieten([{ id: 1, soort: E.REKW_SOORTEN.indexOf('wapendrop'), x: 0.3, y: 0, z: 0, hoek: 0, staat: P.dropState({ id: 1, key, police: true }) }])[0];
    stand.misc.set(E.MISC_REKWISIETEN, { at: 1, data });
    const w = gastWereld({ druk: ['e'], coopExtra: stand, ammo });
    updateGastLokaal(w, 1 / 60);
    return w;
  };
  ok('de gast vraagt de host om de drop (en niet om in te stappen)', () => {
    const w = bijDrop('pistol', {});
    assert.deepEqual(w.verstuurd.filter((e) => e.k === 'oppak' || e.k === 'trek'), [{ k: 'oppak' }]);
  });
  ok('een volle voorraad: de gast leest de melding en stuurt niets', () => {
    const w = bijDrop('pistol', { pistol: 250 });
    assert.equal(w.verstuurd.filter((e) => e.k === 'oppak' || e.k === 'trek').length, 0);
    assert.ok(w.messages.length > 0);
  });
}

console.log(`policedrop_test: ${n} blokken groen`);
