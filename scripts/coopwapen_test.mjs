// Samen spelen (#434): een gast met een wapen. De aanvalsknop in de invoer, de klok die gast en host gelijk houdt, het bericht 'wapen',
// de aanval van de host vanuit het lichaam van de gast (combat.js gastAanvalUitvoeren: schade, kogels, misdaad van de gast), de kogels van
// de politie die een gast raken en wapen en aanval in het snapshot (game/js/coopwapen.js, coopspeler.js, coopnet.js, combat.js).
import './node3d.mjs';
import assert from 'node:assert/strict';
import * as W from '../game/js/coopwapen.js';
import * as S from '../game/js/coopspeler.js';
import * as C from '../game/js/coopclient.js';
import * as B from '../game/js/coopbestuur.js';
import * as N from '../game/js/coopnet.js';
import * as PW from '../game/js/multiplayerpvpwereld.js';
import { WEAPONS } from '../game/js/weapons.js';
const { gastAanvalUitvoeren, gastSlagLanding, updateBullets } = await import('../game/js/combat.js');
const { buildPersonMesh, setHeldWeapon } = await import('../game/js/models3d_people.js');
const { syncSchoten } = await import('../game/js/coopentities3d.js');
const { CODEC_VERSION } = await import('../game/js/net/codec.js');
const { PROTO } = await import('../game/js/net/protocol.js');

let n = 0;
const t = (name, f) => { f(); n++; };

t('de aanvalsknop is een eigen bit in de invoer, naast rennen, handrem, springen en bukken', () => {
  assert.equal(S.KNOP_AANVAL, 16);
  assert.equal(S.knoppen({ aanval: true }), 16);
  assert.equal(S.knoppen({ rennen: true, springen: true, bukken: true, handrem: true, aanval: true }), 31);
  assert.equal(C.makeClientInput([0, 0], false, 1, false, false, false, true).buttons, 16);
  assert.equal(C.makeClientInput([0, 0], true, 1).buttons, 1, 'zonder aanval blijft alles zoals het was');
  const sp = S.stapSprong({}, 16, 0.016); assert.equal(sp.z, 0); assert.equal(sp.bukt, false, 'de aanvalsknop springt of bukt niet');
});

t('stapAanvalKlok: koelt af, telt patronen, leeg is een klik, een slagwapen raakt nooit op', () => {
  const k = { timer: 0 };
  let r = W.stapAanvalKlok(k, 0.016, true, 'pistol', 2);
  assert.deepEqual([r.schiet, r.n], [true, 1]);
  r = W.stapAanvalKlok(k, 0.016, true, 'pistol', 1); assert.equal(r.schiet, false, 'nog niet afgekoeld');
  r = W.stapAanvalKlok(k, WEAPONS.pistol.cooldown, true, 'pistol', 1); assert.deepEqual([r.schiet, r.n], [true, 0]);
  r = W.stapAanvalKlok(k, WEAPONS.pistol.cooldown, true, 'pistol', 0); assert.deepEqual([r.schiet, r.klik], [false, true]);
  r = W.stapAanvalKlok(k, 0.1, true, 'pistol', 0); assert.equal(r.klik, false, 'het klikje komt niet elk beeld');
  const m = { timer: 0 }; r = W.stapAanvalKlok(m, 0.016, true, 'knuppel', 1); assert.deepEqual([r.schiet, r.n], [true, 1], 'een slagwapen verbruikt niets');
  r = W.stapAanvalKlok({ timer: 0 }, 0.016, true, 'fists', Infinity); assert.equal(r.schiet, true);
  r = W.stapAanvalKlok({ timer: 0 }, 0.016, false, 'pistol', 5); assert.equal(r.schiet, false, 'zonder knop geen schot');
  assert.equal(W.stapAanvalKlok({ timer: 0 }, 0.016, true, 'bestaatniet', 5).schiet, false);
});

t('het bericht wapen: alleen wat een gast kan overlaten, begrensd', () => {
  assert.deepEqual(W.wapenEvent('pistol', 12), { k: 'wapen', w: 'pistol', n: 12 });
  assert.deepEqual(W.wapenEvent('fists', Infinity), { k: 'wapen', w: 'fists', n: -1 });
  assert.equal(W.wapenEvent('waterpistool', 50).w, '', 'spuiten en gooien blijven bij het eigen spel');
  assert.equal(W.wapenEvent('vuurwerk', 3).w, ''); assert.equal(W.wapenEvent('carbidbus', 3).w, '');
  assert.equal(W.wapenEvent('pistol', 1e9).n, W.MAX_PATRONEN);
  assert.deepEqual(W.leesWapen({ k: 'wapen', w: 'uzi', n: 30 }), { w: 'uzi', n: 30 });
  assert.deepEqual(W.leesWapen({ k: 'wapen', w: 'fists', n: -1 }), { w: 'fists', n: Infinity });
  assert.deepEqual(W.leesWapen({ k: 'wapen', w: 'rakket', n: 5 }), { w: '', n: 5 }, 'een onbekend wapen is niets');
  assert.equal(W.leesWapen({ k: 'ping' }), null); assert.equal(W.leesWapen(null), null);
  assert.ok(JSON.stringify(W.wapenEvent('jachtgeweer', 9999)).length < 60);
});

// een gast met een invoer zoals main.js hem heeft
const invoer = (o = {}) => { const down = new Set(o.toetsen || []); return { mouse: { down: !!o.muis, wheel: o.wiel || 0 }, wasPressed: (k) => (o.druk || []).includes(k), isDown: (k) => down.has(k) }; };
t('de gast kiest zijn wapen (1 tot 4, muiswiel) uit zijn eigen bezit en meldt het aan de host', () => {
  const verstuurd = [];
  const w = { input: invoer({ druk: ['2'] }), ammo: { pistol: 6, uzi: 40, knuppel: 1 }, weapon: 'fists', player: { x: 5, y: 5, angle: 0 } };
  W.gastWapenTik(w, 0.016, (ev) => verstuurd.push(ev));
  assert.equal(w.weapon, 'pistol'); assert.equal(W.kiesSlot(w, 2), true); assert.equal(w.weapon, 'uzi', 'dezelfde toets: het volgende wapen van dat slot');
  assert.equal(W.kiesSlot(w, 3), false, 'geen lang geweer in bezit: niets verandert'); assert.equal(w.weapon, 'uzi');
  assert.ok(verstuurd.length >= 1 && verstuurd[0].k === 'wapen' && verstuurd[0].w === 'pistol' && verstuurd[0].n === 6, 'het eerste bericht: wat je hebt');
  const eerder = verstuurd.length; W.gastWapenTik(w, 0.016, (ev) => verstuurd.push(ev)); W.gastWapenTik(w, 0.016, (ev) => verstuurd.push(ev));
  assert.equal(verstuurd.length - eerder, 1, 'daarna alleen bij een wisseling (uzi), niet elk beeld');
  w.input = invoer({ wiel: 130 }); const v0 = w.weapon; W.gastWapenTik(w, 0.016, () => {}); assert.notEqual(w.weapon, v0, 'het muiswiel wisselt');
  assert.equal(W.heeftWapen(w, 'pistol'), true); assert.equal(W.heeftWapen(w, 'shotgun'), false);
  w.ammo.pistol = 0; assert.equal(W.heeftWapen(w, 'pistol'), true, 'leeg maar nog van jou'); assert.equal(W.heeftPatronen(w, 'pistol'), false);
});

t('de gast: muisknop is de aanvalsknop, patronen gaan af, in een menu, voertuig of activiteit niet', () => {
  const effecten = [];
  W.zetGastWapenHaken({ effect: (w, key) => effecten.push(key), geluid: () => {} });
  const mk = (o = {}) => ({ input: invoer({ muis: true }), ammo: { pistol: 3 }, weapon: 'pistol', player: { x: 1, y: 1, angle: 0 }, time: 0, ...o });
  let w = mk(); const verstuurd = [];
  assert.equal(W.gastWapenTik(w, 0.016, (e) => verstuurd.push(e)), true); assert.equal(w.coopAanvalKnop, true); assert.equal(w.ammo.pistol, 2); assert.deepEqual(effecten, ['pistol']);
  W.gastWapenTik(w, 0.1, () => {}); assert.equal(w.ammo.pistol, 2, 'afkoelen');
  W.gastWapenTik(w, 0.3, () => {}); assert.equal(w.ammo.pistol, 1);
  w = mk({ paused: true }); assert.equal(W.gastWapenTik(w, 0.016, () => {}), false); assert.equal(w.ammo.pistol, 3, 'in een menu schiet je niet');
  w = mk({ coopInVoertuig: true }); assert.equal(W.gastWapenTik(w, 0.016, () => {}), false);
  w = mk({ coopBezig: 'hengelen' }); assert.equal(W.gastWapenTik(w, 0.016, () => {}), false);
  w = mk({ weapon: 'waterpistool', ammo: { waterpistool: 100 }, addMessage: (t) => { w.melding = t; } }); assert.equal(W.gastWapenTik(w, 0.016, () => {}), false); assert.equal(w.melding, W.WAPEN_TEKST.alleenEigen);
  w = mk({ weapon: 'fists', ammo: {} }); assert.equal(W.gastWapenTik(w, 0.016, () => {}), true); assert.equal(w.ammo.fists, undefined, 'vuisten hebben geen patronen');
  W.zetGastWapenHaken({ effect: null, geluid: null });
  W.gastWapenWeg(w); assert.equal(w.coopAanvalKnop, false); assert.equal(w.coopGastWapen, null);
});

// een host met een gast als figuur (plek 2) of als metgezel (plek 1)
const hostWereld = (extra = {}) => ({ time: 10, coop: { remote: true, remoteInput: null }, coopFigures: { 1: { slot: 1, x: 0, y: 0, angle: 0, gz: 0, input: null, char: 't' }, 2: { slot: 2, x: 10, y: 10, angle: 0, gz: 0, input: null, char: 'a' } }, pedestrians: [], vehicles: [], bullets: [], particles: [], stats: { kills: 0, copKills: 0, pedKills: 0 }, wanted: 0, ...extra }); // (#516) plek 1 is een eigen figuur
t('bericht wapen (#589): een geweer is nooit oneindig, ook niet met n: -1 of zonder n', () => {
  assert.deepEqual(W.leesWapen({ k: 'wapen', w: 'pistol', n: -1 }), { w: 'pistol', n: 0 });
  assert.deepEqual(W.leesWapen({ k: 'wapen', w: 'uzi' }), { w: 'uzi', n: 0 });
  assert.deepEqual(W.leesWapen({ k: 'wapen', w: 'knuppel', n: -1 }), { w: 'knuppel', n: Infinity });
  assert.equal(W.wapenEvent('pistol', Infinity).n, 0, 'een geweer zonder echte patronen is leeg');
  const w = hostWereld();
  assert.equal(W.wapenVerwerk(w, 2, { k: 'wapen', w: 'pistol', n: -1 }), true);
  const calls = [];
  W.zetWapenHaken({ aanval: () => { calls.push(1); return { fx: { type: 'muzzle' } }; }, landing: null });
  w.coopFigures[2].input = { mx: 0, my: 0, buttons: 16, yaw: 0 };
  assert.equal(W.wapenTick(w, 0.016), 0, 'geen schot uit een leeg wapen');
  assert.equal(W.wapens(w)[2].n, 0); assert.equal(calls.length, 0);
  W.zetWapen(w, 3, 'pistol', -5);
  assert.equal(W.wapens(w)[3].n, 0, 'ook een rauw bericht wordt door de host geklemd');
});
t('wapenTick (host): de knop in de invoer van de gast is een aanval vanuit zijn lichaam, met zijn kijkrichting, zijn patronen en zijn klok', () => {
  const calls = [];
  W.zetWapenHaken({ aanval: (w, slot, l, key, hoek) => { calls.push([slot, key, hoek, l.x, l.y]); return { fx: { type: 'muzzle' } }; }, landing: null });
  const w = hostWereld();
  assert.equal(W.wapenVerwerk(w, 2, { k: 'wapen', w: 'pistol', n: 2 }), true);
  assert.equal(W.wapenVerwerk(w, 0, { k: 'wapen', w: 'pistol', n: 2 }), false, 'plek 0 is de host zelf');
  const f = w.coopFigures[2]; f.input = { mx: 0, my: 0, buttons: 16, yaw: 1.25 };
  assert.equal(W.wapenTick(w, 0.016), 1);
  assert.deepEqual(calls[0], [2, 'pistol', 1.25, 10, 10]); assert.equal(f.angle, 1.25, 'hij kijkt waar zijn camera heen kijkt');
  assert.equal(W.wapens(w)[2].n, 1); assert.equal(f.coopWapen, 'pistol'); assert.equal(f.coopFx.type, 'muzzle');
  assert.equal(W.wapenTick(w, 0.1), 0, 'afkoelen'); w.time += 0.4; assert.equal(W.wapenTick(w, 0.4), 1); assert.equal(W.wapens(w)[2].n, 0);
  w.time += 0.4; assert.equal(W.wapenTick(w, 0.4), 0, 'leeg: geen schot'); assert.equal(calls.length, 2);
  f.input = { mx: 0, my: 0, buttons: 0, yaw: 0 }; w.time += 5; W.wapenTick(w, 0.016); assert.equal(f.coopFx, null, 'na een tijd is de zwaai weg');
  // het snapshot: wapen en laatste aanval van de gast, in de bytes die er al waren
  const rec = N.spelerRecord(w, f, 2); assert.equal(rec.weapon, S.wapenCode('pistol'));
  assert.ok(rec.attack === 0 || rec.attack > 0);
  w.time = 20; W.zetWapen(w, 2, 'pistol', 5); f.input = { mx: 0, my: 0, buttons: 16, yaw: 0 }; W.wapenTick(w, 0.5);
  const rec2 = N.spelerRecord(w, f, 2); assert.ok(rec2.attack > 0, 'een verse aanval staat in het snapshot'); assert.equal(S.leesAanval(rec2.attack).type, 'muzzle');
  const zit = { ...f, inVeh: {} }; assert.equal(N.spelerRecord(w, zit, 2).weapon, 0, 'in een voertuig geen wapen in de hand');
  W.wapenWeg(w, 2); assert.equal(f.coopWapen, undefined); assert.equal(W.wapenVan(w, 2), null);
  W.zetWapenHaken({ aanval: null, landing: null });
});
t('wapenTick: de gast op plek 1, een slag met uithalen landt later, in een voertuig of een pauze niets', () => {
  const calls = [], landing = [];
  W.zetWapenHaken({ aanval: (w, slot, l, key, hoek) => { calls.push(slot); return { fx: { type: 'melee', swing: 'bat' }, wacht: { at: w.time + 0.14, angle: hoek, key } }; }, landing: (w, slot, l, wacht) => landing.push([slot, wacht.key]) });
  const w = hostWereld(); W.zetWapen(w, 1, 'knuppel', Infinity);
  const f1 = w.coopFigures[1]; // (#516) plek 1 is de eigen figuur van de gast
  f1.input = { mx: 0, my: 0, buttons: 16, yaw: 0.5 };
  assert.equal(W.wapenTick(w, 0.016), 1); assert.equal(landing.length, 0, 'nog aan het uithalen');
  w.time += 0.2; W.wapenTick(w, 0.2); assert.deepEqual(landing, [[1, 'knuppel']]); assert.equal(f1.coopFx.swing, 'bat');
  w.time += 2; f1.inVeh = {}; assert.equal(W.wapenTick(w, 1), 0, 'in een voertuig slaat hij niet'); assert.equal(f1.coopWapen, '');
  f1.inVeh = null; w.paused = true; assert.equal(W.wapenTick(w, 1), 0, 'de wereld staat stil'); w.paused = false;
  w.coopHold = true; assert.equal(W.wapenTick(w, 1), 0); w.coopHold = false;
  f1.coopWacht = true; w.time += 2; assert.equal(W.wapenTick(w, 1), 0, 'de wereld rond hem wordt nog geladen'); f1.coopWacht = false;
  W.zetWapenHaken({ aanval: null, landing: null });
});

t('handleEvent: wapen komt alleen bij de host van een gast; schade komt alleen bij een gast; op 0 gaat hij neer (S13)', () => {
  const w = hostWereld({ coopNet: { role: 'host' } });
  assert.equal(N.handleEvent(w, { k: 'wapen', w: 'uzi', n: 20 }, 2), true); assert.equal(W.wapens(w)[2].w, 'uzi');
  assert.equal(N.handleEvent(w, { k: 'wapen', w: 'uzi', n: 20 }, 0), false, 'van de host zelf telt niet');
  const g = { coopNet: { role: 'client' }, health: 30, armor: 5 };
  assert.equal(N.handleEvent(g, { k: 'schade', n: 7 }, 0), true); assert.equal(g.armor, 0); assert.equal(g.health, 28);
  N.handleEvent(g, { k: 'schade', n: 500 }, 0); assert.equal(g.health, 0, 'op 0 ga je neer (S13): niet meer blijven staan op 1'); assert.ok(g.coopNeer, 'de gast ligt en meldt het de host (coopgastneer.js)');
  assert.equal(N.handleEvent({ coopNet: { role: 'host' }, health: 50 }, { k: 'schade', n: 7 }, 1), false);
  assert.equal(N.handleEvent(g, { k: 'schade', n: 'veel' }, 0), false);
});

// de echte combat.js met een gast als dader
const ped = (o = {}) => ({ x: 11, y: 10, health: 30, radius: 0.35, state: 'wander', isCop: false, ...o });
t('combat: een schot of slag van een gast raakt een voetganger en de misdaad is van de gast, niet van de host', () => {
  const misdaad = [];
  B.zetBestuurHaken({ misdaad: (w, slot, kind) => misdaad.push([slot, kind]) });
  const w = hostWereld({ map: null });
  // een slag met de vuisten, uit het lichaam van de gast (plek 2), op een voetganger die er nog tegen kan
  const p1 = ped({ health: 50 }); w.pedestrians.push(p1);
  const l = w.coopFigures[2];
  // (#492) elke slag hier is een eigen reeks: buiten het venster van 0,8 s begint de melee-reeks weer bij ×1,00
  const vers = () => { w.time += 1; };
  const r = gastAanvalUitvoeren(w, 2, l, 'fists', 0);
  assert.equal(r.fx.type, 'melee'); assert.ok(p1.health < 50, 'de klap landde: schade zoals bij de speler (12)'); assert.equal(p1.health, 50 - WEAPONS.fists.damage);
  assert.equal(w.stats.kills, 0, 'de teller van de speler blijft staan'); assert.deepEqual(misdaad, [], 'een klap die niet doodt is geen misdaad (zoals bij de speler)');
  // een dodelijke klap: een misdaad van de gast
  vers(); const p2 = ped({ health: 5, x: 10.8 }); w.pedestrians.length = 0; w.pedestrians.push(p2);
  gastAanvalUitvoeren(w, 2, l, 'fists', 0);
  assert.equal(p2.state, 'dead'); assert.deepEqual(misdaad, [[2, 'pedKill']]); assert.equal(w.wanted, 0, 'de host wordt niet gezocht'); assert.equal(w.stats.pedKills, 0);
  // een knuppel haalt eerst uit en landt later
  vers(); const p3 = ped({ health: 100 }); w.pedestrians.length = 0; w.pedestrians.push(p3);
  const k = gastAanvalUitvoeren(w, 2, l, 'knuppel', 0); assert.ok(k.wacht && k.wacht.at > w.time); assert.equal(p3.health, 100);
  assert.equal(gastSlagLanding(w, 2, l, k.wacht), true); assert.equal(p3.health, 100 - WEAPONS.knuppel.damage);
  // een agent doodslaan: een eigen gezocht-niveau van +2
  vers(); const cop = ped({ isCop: true, health: 5 }); w.pedestrians.length = 0; w.pedestrians.push(cop); misdaad.length = 0;
  gastAanvalUitvoeren(w, 2, l, 'fists', 0); assert.equal(cop.state, 'dead'); assert.equal(w.coopWanted[2], 2); assert.equal(w.wanted, 0); assert.deepEqual(misdaad, []);
  // een agent raken die blijft staan: de politie komt (copHit)
  vers(); const cop2 = ped({ isCop: true, health: 100 }); w.pedestrians.length = 0; w.pedestrians.push(cop2);
  gastAanvalUitvoeren(w, 2, l, 'fists', 0); assert.deepEqual(misdaad, [[2, 'copHit']]);
  assert.equal(gastAanvalUitvoeren(w, 2, l, 'waterpistool', 0), null, 'spuiten en gooien kan een gast niet'); assert.equal(gastAanvalUitvoeren(w, 2, l, 'bestaatniet', 0), null);
  B.zetBestuurHaken({ misdaad: null });
});
// (#492) de melee-reeks is dezelfde voor een gast: hij slaat door dezelfde meleeHit, met een eigen stand per aanvaller
t('combat: een gast krijgt dezelfde melee-reeks (2e slag ×1,15, 3e ×1,40) met zijn eigen stand', () => {
  const w = hostWereld({ map: null });
  const l = w.coopFigures[2], dmg = WEAPONS.fists.damage;
  const p = ped({ health: 400, x: 10.9, y: 10 }); w.pedestrians.push(p);
  gastAanvalUitvoeren(w, 2, l, 'fists', 0);
  assert.equal(p.health, 400 - dmg, 'de eerste slag is ×1,00');
  w.time += 0.2; gastAanvalUitvoeren(w, 2, l, 'fists', 0);
  assert.equal(p.health, 400 - dmg - dmg * 1.15, 'de tweede slag binnen het venster is ×1,15');
  w.time += 0.2; gastAanvalUitvoeren(w, 2, l, 'fists', 0);
  assert.equal(p.health, 400 - dmg - dmg * 1.15 - dmg * 1.4, 'de derde slag is ×1,40');
  assert.equal(w.meleeCombos.get('2:fists').count, 3, 'de stand van de gast staat op zijn eigen plek en wapen');
  assert.equal(w.meleeCombos.has('0:fists'), false, 'de reeks van de speler zelf is nog niet begonnen');
  w.time += 1; gastAanvalUitvoeren(w, 2, l, 'fists', 0);
  assert.equal(p.health, 400 - dmg * (1 + 1.15 + 1.4 + 1), 'na het venster begint de reeks weer bij ×1,00');
});
t('combat: de kogels van een gast vliegen vanuit zijn lichaam, dragen zijn plek en doden met de schade van het wapen', () => {
  const misdaad = [];
  B.zetBestuurHaken({ misdaad: (w, slot, kind) => misdaad.push([slot, kind]) });
  const w = hostWereld({ map: { buildingsNear: () => [], wallsNear: () => [] } });
  const l = w.coopFigures[2];
  const wa = WEAPONS.pistol;
  const r = gastAanvalUitvoeren(w, 2, l, 'pistol', 0);
  assert.equal(r.fx.type, 'muzzle'); assert.equal(w.bullets.length, 1);
  const b = w.bullets[0]; assert.equal(b.dader, 2); assert.equal(b.owner, 'player'); assert.equal(b.damage, wa.damage); assert.ok(Math.abs(b.vx) <= wa.speed + 1e-6 && b.vx > 0);
  assert.ok(Math.abs(b.x - l.x) < 1 && Math.abs(b.y - l.y) < 1, 'vanuit het lichaam van de gast');
  const sg = gastAanvalUitvoeren(w, 2, l, 'shotgun', 0); assert.equal(w.bullets.length, 1 + WEAPONS.shotgun.pellets); assert.ok(w.bullets.every((q) => q.dader === 2));
  assert.equal(sg.fx.type, 'muzzle');
  assert.equal(w.camKick, undefined, 'de camera van wie het spel opende schudt niet');
  // het schot raakt een voetganger voor het lichaam van de gast: dood = zijn misdaad
  w.bullets.length = 0; const p = ped({ health: 10, x: 14, y: 10 }); w.pedestrians.push(p);
  gastAanvalUitvoeren(w, 2, l, 'pistol', 0);
  for (let i = 0; i < 20 && w.bullets.length; i++) updateBullets(0.016, w);
  assert.equal(p.state, 'dead'); assert.deepEqual(misdaad, [[2, 'pedKill']]); assert.equal(w.stats.pedKills, 0);
  B.zetBestuurHaken({ misdaad: null });
});
t('combat: een kogel van de politie raakt een gast (de schade gaat als bericht naar hem), een kogel van de speler niet', () => {
  const w = hostWereld({ map: { buildingsNear: () => [], wallsNear: () => [] }, player: { x: -50, y: -50, radius: 0.4 } });
  const schade = []; w.coopSchade = (slot, d) => schade.push([slot, d]);
  w.bullets.push({ x: 8, y: 10, vx: 40, vy: 0, damage: 7, owner: 'police', range: 30, traveled: 0 });
  for (let i = 0; i < 10 && w.bullets.length; i++) updateBullets(0.016, w);
  assert.deepEqual(schade, [[2, 7]], 'de gast als figuur (plek 2)'); assert.equal(w.bullets.length, 0, 'de kogel is op');
  w.coopFigures[2].inVeh = {}; schade.length = 0;
  w.bullets.push({ x: 8, y: 10, vx: 40, vy: 0, damage: 7, owner: 'police', range: 30, traveled: 0 });
  for (let i = 0; i < 10 && w.bullets.length; i++) updateBullets(0.016, w);
  assert.deepEqual(schade, [], 'wie in een voertuig zit wordt niet als persoon geraakt');
  w.coopFigures[2].inVeh = null; w.bullets.push({ x: 8, y: 10, vx: 40, vy: 0, damage: 7, owner: 'player', range: 30, traveled: 0 });
  for (let i = 0; i < 10 && w.bullets.length; i++) updateBullets(0.016, w);
  assert.deepEqual(schade, [], 'de kogels van een speler raken geen medespeler');
  w.coopSchade = null; w.bullets.length = 0; w.bullets.push({ x: 8, y: 10, vx: 40, vy: 0, damage: 7, owner: 'police', range: 30, traveled: 0 });
  for (let i = 0; i < 10 && w.bullets.length; i++) updateBullets(0.016, w); // zonder haak (een spel zonder samen spelen) vliegt de kogel er gewoon langs
  assert.equal(w.bullets.length, 1);
});

// het jachtgeweer van een gast (eigenaar-playtest: "ik kon in multiplayer het jachtgeweer niet gebruiken"): kijker met de rechtermuisknop
t('jachtgeweer (gast): rechtermuisknop vast zet world.scoped en de knop zicht; slot 3 kiest het; zonder knop of in een menu niet', () => {
  assert.equal(S.KNOP_ZICHT, 32); assert.equal(S.knoppen({ zicht: true }), 32); assert.equal(S.knoppen({ aanval: true, zicht: true, rennen: true }), 49);
  assert.equal(C.makeClientInput([0, 0], false, 1, false, false, false, true, true).buttons, 48);
  assert.equal(W.heeftKijker('jachtgeweer'), true); assert.equal(W.heeftKijker('shotgun'), false); assert.equal(W.heeftKijker('knuppel'), false);
  const inv = (o) => ({ mouse: { down: !!o.muis, rightDown: !!o.rechts, wheel: 0 }, wasPressed: (k) => (o.druk || []).includes(k), isDown: () => false });
  const w = { input: inv({ druk: ['3'] }), ammo: { shotgun: 4, jachtgeweer: 10 }, weapon: 'fists', player: { x: 5, y: 5, angle: 0 }, camYaw: 0.7 };
  W.gastWapenTik(w, 0.016, () => {}); assert.equal(w.weapon, 'shotgun', 'eerst het hagelgeweer van slot 3');
  W.gastWapenTik(w, 0.016, () => {}); assert.equal(w.weapon, 'jachtgeweer', 'nog een keer 3: het jachtgeweer');
  w.input = inv({ rechts: true }); W.gastWapenTik(w, 0.016, () => {}); assert.equal(w.scoped, true); assert.equal(w.coopZichtKnop, true); assert.equal(w.coopAanvalKnop, false);
  w.input = inv({ rechts: true, muis: true }); assert.equal(W.gastWapenTik(w, 0.016, () => {}), true); assert.equal(w.coopAanvalKnop, true); assert.equal(w.coopZichtKnop, true); assert.equal(w.ammo.jachtgeweer, 9);
  w.input = inv({}); W.gastWapenTik(w, 0.016, () => {}); assert.equal(w.scoped, false); assert.equal(w.coopZichtKnop, false);
  w.input = inv({ rechts: true }); w.paused = true; W.gastWapenTik(w, 0.016, () => {}); assert.equal(w.scoped, false, 'in een menu geen kijker'); w.paused = false;
  w.coopInVoertuig = true; W.gastWapenTik(w, 0.016, () => {}); assert.equal(w.scoped, false, 'in een voertuig geen kijker'); w.coopInVoertuig = false;
  w.weapon = 'shotgun'; W.gastWapenTik(w, 0.016, () => {}); assert.equal(w.scoped, false, 'een wapen zonder kijker');
  w.weapon = 'jachtgeweer'; W.gastWapenTik(w, 0.016, () => {}); W.gastWapenWeg(w); assert.equal(w.scoped, false); assert.equal(w.coopZichtKnop, false);
});
t('jachtgeweer (host): knop zicht + aanval geeft een gericht schot met de camerahoek van de gast; zonder zicht geen kijker; schade en misdaad bij de gast', () => {
  const calls = [];
  W.zetWapenHaken({ aanval: (w, slot, l, key, hoek, kijker) => { calls.push([slot, key, hoek, kijker]); return { fx: { type: 'muzzle' } }; }, landing: null });
  const w = hostWereld(); W.zetWapen(w, 2, 'jachtgeweer', 5); const f = w.coopFigures[2];
  f.input = { mx: 0, my: 0, buttons: 16 | 32, yaw: 2.0 }; assert.equal(W.wapenTick(w, 0.016), 1);
  assert.deepEqual(calls[0], [2, 'jachtgeweer', 2.0, true]); assert.equal(f.angle, 2.0);
  w.time += 2; f.input = { mx: 0, my: 0, buttons: 16, yaw: 1.0 }; assert.equal(W.wapenTick(w, 2), 1); assert.equal(calls[1][3], false, 'zonder zicht geen kijker');
  w.time += 2; f.input = { mx: 0, my: 0, buttons: 32, yaw: 0.3 }; assert.equal(W.wapenTick(w, 2), 0, 'alleen richten schiet niet'); assert.equal(f.angle, 0.3, 'wel kijken waar je richt');
  W.zetWapenHaken({ aanval: null, landing: null });
});
t('jachtgeweer (combat): het kijkerschot van een gast vliegt vanaf zijn oog langs de camerahoek, raakt precies het richtkruis en is van de gast', () => {
  const misdaad = []; B.zetBestuurHaken({ misdaad: (w, slot, soort) => misdaad.push([slot, soort]) });
  const w = hostWereld({ map: { buildingsNear: () => [], wallsNear: () => [] }, player: { x: -50, y: -50, radius: 0.4 } });
  const l = w.coopFigures[2]; w.bullets.length = 0;
  const a = Math.PI / 2; // naar +y
  const p = ped({ health: 10, x: 10, y: 40 }); w.pedestrians.push(p);
  const r = gastAanvalUitvoeren(w, 2, l, 'jachtgeweer', a, true);
  assert.equal(r.fx.type, 'muzzle'); assert.equal(w.bullets.length, 1, 'één kogel, geen hagel'); assert.equal(w.bullets[0].dader, 2);
  assert.ok(Math.abs(w.bullets[0].vx) < 1e-6, 'precies langs de hoek zonder spreiding');
  for (let i = 0; i < 200 && w.bullets.length; i++) updateBullets(0.016, w);
  assert.equal(p.state, 'dead'); assert.ok(misdaad.some((m) => m[0] === 2), 'de misdaad is van de gast');
  B.zetBestuurHaken({ misdaad: null });
});

t('de gast met een slagwapen: de rechtermuisknop is de blokstand, die als zichtbit naar de host gaat (#492)', () => {
  const inv = (o) => ({ mouse: { down: !!o.muis, rightDown: !!o.rechts, wheel: 0 }, wasPressed: () => false, isDown: () => false });
  const w = { input: inv({ rechts: true }), ammo: { knuppel: 1 }, weapon: 'knuppel', player: { x: 1, y: 1, angle: 0 }, time: 0 };
  W.gastWapenTik(w, 0.016, () => {});
  assert.equal(w.coopZichtKnop, true, 'de wacht gaat als zichtbit mee in de invoer');
  assert.equal(w.scoped, false, 'een slagwapen zet geen kijker');
  assert.equal(w.coopAanvalKnop, false, 'blokkeren valt niet aan');
  // de host leest dat bit en laat de gast daarmee blokkeren (multiplayerpvpwereld.js blokkeert)
  const h = { time: 1, coopRole: 'host', coopPvp: { actief: { 0: true, 2: true }, vrij: {}, tot: {}, poging: {} }, coopFigures: { 2: { slot: 2, input: { buttons: S.KNOP_ZICHT } } }, coopWapens: { 2: { w: 'knuppel' } } };
  assert.equal(PW.blokkeert(h, 2, 1), true);
  h.coopWapens[2].w = 'jachtgeweer';
  assert.equal(PW.blokkeert(h, 2, 1), false, 'met een vuurwapen is rechts richten, geen blok');
  w.input = inv({});
  W.gastWapenTik(w, 0.016, () => {});
  assert.equal(w.coopZichtKnop, false, 'loslaten: de wacht staat niet meer');
});

t('wire: PROTO en CODEC_VERSION blijven 2, het bericht wapen is gewone JSON', () => {
  assert.equal(CODEC_VERSION, 2); assert.equal(PROTO, 2);
  assert.ok(JSON.stringify(W.wapenEvent('uzi', 40)).length < 40);
});

// 0 patronen: het wapen blijft in de hand van de gast en in het snapshot naar de anderen (#434, "wapen verdwijnt bij 0 kogels")
t('een leeg wapen blijft in de hand: de gast houdt hetzelfde wapen, de host blijft het tonen', () => {
  const w = { input: invoer({ muis: true }), ammo: { pistol: 1 }, weapon: 'pistol', player: { x: 0, y: 0, angle: 0 }, time: 5 };
  const meld = [];
  W.gastWapenTik(w, 0.016, (e) => meld.push(e));
  assert.equal(w.ammo.pistol, 0); assert.equal(w.weapon, 'pistol', 'het wapen blijft van jou');
  W.gastWapenTik(w, 1, () => {}); assert.equal(w.weapon, 'pistol', 'ook na een klik met een leeg wapen');
  assert.ok(meld.some((e) => e.w === 'pistol' && e.n === 0), 'de host hoort dat het op is');
  const h = hostWereld(); W.zetWapen(h, 2, 'pistol', 0); const f = h.coopFigures[2];
  f.input = { mx: 0, my: 0, buttons: 16, yaw: 0 }; W.wapenTick(h, 0.016);
  assert.equal(f.coopWapen, 'pistol', 'ook met 0 patronen in de hand');
  assert.equal(W.wapenVan(h, 2).w, 'pistol');
  assert.equal(N.spelerRecord(h, f, 2).weapon, S.wapenCode('pistol'));
});

t('nieuwSchot: één flits per schot, niet bij een zwaai of hetzelfde schot', () => {
  assert.equal(W.nieuwSchot(undefined, { type: 'muzzle', start: 1 }), true);
  assert.equal(W.nieuwSchot(1, { type: 'muzzle', start: 1 }), false);
  assert.equal(W.nieuwSchot(1, { type: 'muzzle', start: 2 }), true);
  assert.equal(W.nieuwSchot(undefined, { type: 'melee', start: 1 }), false);
  assert.equal(W.nieuwSchot(undefined, { type: 'squirt', start: 1 }), false);
  assert.equal(W.nieuwSchot(undefined, null), false);
});

t('coopentities: een schot van een medespeler geeft één flits en een kogelstreep, ook bij de gastheer als metgezel', () => {
  const scene = { add() {}, remove() {} };
  const w = { coopFigures: { 2: { slot: 2, x: 5, y: 6, angle: 0.5, gz: 0, coopWapen: 'pistol', coopFx: { type: 'muzzle', start: 1 } } } };
  syncSchoten(w, scene, 10); assert.equal(w.coopSchotDbg, 1);
  syncSchoten(w, scene, 10.01); assert.equal(w.coopSchotDbg, 1, 'hetzelfde schot flitst maar één keer');
  w.coopFigures[2].coopFx = { type: 'muzzle', start: 2 }; syncSchoten(w, scene, 10.02); assert.equal(w.coopSchotDbg, 2);
  w.coopFigures[2].coopWapen = ''; w.coopFigures[2].coopFx = { type: 'muzzle', start: 3 }; syncSchoten(w, scene, 10.03); assert.equal(w.coopSchotDbg, 2, 'zonder wapen geen flits');
  w.companion = { x: 1, y: 1, angle: 0, gz: 0, coopWapen: 'pistol', coopFx: { type: 'muzzle', start: 4 } }; syncSchoten(w, scene, 10.04); assert.equal(w.coopSchotDbg, 3);
  w.companion.coopVoertuig = true; w.companion.coopFx = { type: 'muzzle', start: 5 }; syncSchoten(w, scene, 10.05); assert.equal(w.coopSchotDbg, 3, 'in een voertuig geen flits');
  w.coopFigures = {}; syncSchoten(w, scene, 10.06); assert.equal(w.coopSchotDbg, 3, 'een speler die weg is, flitst niet meer');
});

t('elk wapen heeft een eigen model in de hand; vuisten verbergen het weer', () => {
  const m = buildPersonMesh('#b33a3a', '#e8c39e', {});
  for (const k of Object.keys(WEAPONS)) {
    setHeldWeapon(m, k);
    if (k === 'fists') { assert.equal(m.userData.gunKey, null); assert.equal(m.userData.muzzle, null); continue; }
    assert.equal(m.userData.gunKey, k, k); assert.ok(m.userData.muzzle, k);
    assert.equal(m.userData.guns[k].visible, true, k);
  }
  setHeldWeapon(m, 'pistol'); assert.equal(m.userData.guns.pistol.visible, true);
  setHeldWeapon(m, null); assert.equal(m.userData.gunKey, null); assert.equal(m.userData.guns.pistol.visible, false);
});

console.log(`coopwapen_test: ${n}/${n} ok`);
