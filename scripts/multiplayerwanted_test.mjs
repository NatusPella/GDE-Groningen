// G45 (#1498, #1500): de gezochtheid van een gast in zijn eigen spel. Andere kleren en overspuiten halen sterren van zijn eigen niveau
// (bij de host, coopgezocht.js) met de regels van de opener; de politiedruk van zijn eigen reputatie telt mee bij zijn vergrijpen.
// Pure regels (multiplayerwanted.js) en de echte koppeling over een geheugentransport (coopnet.js). Schrijft nooit naar echte opslag.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLink } from '../game/js/net/memtransport.js';
import * as N from '../game/js/coopnet.js';
import * as M from '../game/js/multiplayerwanted.js';
import { reportCrime } from '../game/js/crime.js';
import { paintCost } from '../game/js/economy.js';
import { setReputationStorage } from '../game/js/reputationlive.js';
import { HEAT_MAX, saveReputation } from '../game/js/reputation.js';

// een eigen opslag in het geheugen: de reputatie leest hieruit, nooit uit localStorage
const mem = new Map();
const opslag = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
setReputationStorage(opslag);

let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FOUT: ' + name); throw e; } };
const figuur = (slot, extra = {}) => ({ slot, x: 0, y: 0, angle: 0, ...extra });
const wereld = (extra = {}) => ({ time: 100, coopWanted: { 1: 3 }, coopFigures: { 1: figuur(1) }, vehicles: [], pedestrians: [], messages: [], addMessage(m) { this.messages.push(m); }, ...extra });

// ------------------------------------------------------------------ kleren
t('andere kleren: zonder sterren niets, met de politie erbij niets, anders sterren eraf en dan de afkoeltijd', () => {
  const meldingen = [];
  const w = wereld({ coopWanted: { 1: 0 }, coopWantedMeld: (...a) => meldingen.push(a) });
  assert.equal(M.hostOutfitShake(w, 1, 1, () => false).reason, 'none');
  w.coopWanted[1] = 3;
  assert.equal(M.hostOutfitShake(w, 1, 1, () => true).reason, 'seen');
  assert.equal(w.coopWanted[1], 3);
  const r = M.hostOutfitShake(w, 1, 2, () => false);
  assert.ok(r.ok); assert.equal(r.level, 1); assert.equal(w.coopWanted[1], 1);
  assert.deepEqual(meldingen, [], 'stil: het antwoord zegt het, niet ook "je bent de politie kwijt"');
  w.time += 30;
  const wacht = M.hostOutfitShake(w, 1, 1, () => false);
  assert.equal(wacht.reason, 'wait'); assert.ok(wacht.rest > 29 && wacht.rest <= 30);
  w.time += M.OUTFIT_COOLDOWN_S;
  assert.equal(M.hostOutfitShake(w, 1, 1, () => false).level, 0);
  assert.equal(M.hostOutfitShake({ ...wereld(), coopWanted: { 2: 2 } }, 2, 9, () => false).level, 0, 'hoogstens vijf eraf, nooit onder nul');
});
t('de afkoeltijd is per speler: gast 2 wacht niet op gast 1', () => {
  const w = wereld({ coopWanted: { 1: 2, 2: 2 } });
  assert.ok(M.hostOutfitShake(w, 1, 1, () => false).ok);
  assert.ok(M.hostOutfitShake(w, 2, 1, () => false).ok);
});

// ------------------------------------------------------------------ overspuiten
const wagen = (extra = {}) => ({ id: 7, x: 0, y: 0, speed: 0, model: { color: '#a11f1f' }, coopBestuurder: 1, ...extra });
const haken = (extra = {}) => ({ inBay: () => true, sees: () => false, repaint: (w, v) => { v.model = { ...v.model, color: 'nieuw' }; }, ...extra });
t('overspuiten: de host toetst rijden, werkplaats, sterren, eigenaar, politie, afkoeltijd en geld; daarna lak en sterren weg', () => {
  const w = wereld();
  assert.equal(M.hostPaint(w, 1, { geld: 999 }, haken()).reason, 'notHere', 'te voet');
  const v = wagen({ coopBestuurder: 2 }); w.coopFigures[1].inVeh = v;
  assert.equal(M.hostPaint(w, 1, { geld: 999 }, haken()).reason, 'driver');
  v.coopBestuurder = 1; v.speed = 4;
  assert.equal(M.hostPaint(w, 1, { geld: 999 }, haken()).reason, 'notHere', 'eerst stilstaan');
  v.speed = 0;
  assert.equal(M.hostPaint(w, 1, { geld: 999 }, haken({ inBay: () => false })).reason, 'notHere', 'buiten de werkplaats');
  w.coopWanted[1] = 0;
  const zonderSterren = M.hostPaint(w, 1, { geld: 999 }, haken()); // #1560: ook zonder sterren mag een gast overspuiten, voor het basisbedrag
  assert.ok(zonderSterren.ok); assert.equal(zonderSterren.price, paintCost(0)); w.time += 1000;
  w.coopWanted[1] = 3;
  for (const eigen of [{ isHeroCar: true }, { playerOwned: true }, { missionCar: true }, { isPolice: true }, { coopBezit: { slot: 2 } }]) {
    Object.assign(v, eigen);
    assert.equal(M.hostPaint(w, 1, { geld: 999 }, haken()).reason, 'notYours', JSON.stringify(eigen));
    for (const k of Object.keys(eigen)) delete v[k];
  }
  assert.equal(M.hostPaint(w, 1, { geld: 999 }, haken({ sees: () => true })).reason, 'seen');
  const prijs = paintCost(3);
  const arm = M.hostPaint(w, 1, { geld: prijs - 1 }, haken());
  assert.equal(arm.reason, 'money'); assert.equal(arm.price, prijs);
  assert.equal(w.coopWanted[1], 3, 'niets veranderd zolang er nee is');
  v.coopBezit = { slot: 1 }; // zijn eigen bezorgde wagen mag wel
  const r = M.hostPaint(w, 1, { geld: prijs }, haken());
  assert.ok(r.ok); assert.equal(r.price, prijs); assert.equal(v.model.color, 'nieuw'); assert.equal(w.coopWanted[1], 0);
  w.coopWanted[1] = 2; w.time += 10;
  const wacht = M.hostPaint(w, 1, { geld: 999 }, haken());
  assert.equal(wacht.reason, 'wait'); assert.ok(wacht.rest > 100);
});
t('lak van een gast (#1560): wist alleen zijn eigen niveau, het gezocht-niveau van de host en van een andere gast blijven staan', () => {
  const w = wereld({ wanted: 4, coopWanted: { 1: 3, 2: 2 }, coopFigures: { 1: figuur(1), 2: figuur(2) } });
  w.coopFigures[1].inVeh = wagen({ coopBezit: { slot: 1 } });
  const r = M.hostPaint(w, 1, { geld: 999 }, haken());
  assert.ok(r.ok);
  assert.equal(w.coopWanted[1], 0, 'zijn eigen sterren zijn weg');
  assert.equal(w.wanted, 4, 'de sterren van wie het spel opende blijven');
  assert.equal(w.coopWanted[2], 2, 'een andere gast houdt zijn sterren');
});
t('een gast kiest zijn lak (#1560): alleen een kleur van de spuiterij, niet de huidige, niet een verzamellak; anders de volgende', () => {
  const lak = [{ color: '#111111' }, { color: '#222222' }, { color: '#333333', reward: true }, { color: '#444444' }];
  assert.equal(M.pickPaintColor(lak, '#111111', '#444444'), '#444444');
  assert.equal(M.pickPaintColor(lak, '#111111', '#333333'), '#222222', 'een verzamellak is niet te koop');
  assert.equal(M.pickPaintColor(lak, '#111111', '#111111'), '#222222', 'de huidige kleur telt niet');
  assert.equal(M.pickPaintColor(lak, '#111111', 'rood'), '#222222');
  assert.equal(M.pickPaintColor(lak, '#111111', null), '#222222');
  const w = wereld(); w.coopWanted[1] = 2;
  const v = wagen({ coopBezit: { slot: 1 } }); w.coopFigures[1].inVeh = v;
  let gekozen = null;
  const r = M.hostPaint(w, 1, { geld: 999, kleur: '#444444' }, haken({ repaint: (_w, _v, k) => { gekozen = k; } }));
  assert.ok(r.ok); assert.equal(gekozen, '#444444', 'de gekozen kleur gaat naar de spuiterij');
});
t('de volgende kleur van de spuiterij: nooit de huidige, nooit een verzamellak', () => {
  const lak = [{ color: '#111' }, { color: '#222' }, { color: '#333', reward: true }];
  assert.equal(M.nextPaintColor(lak, '#111'), '#222');
  assert.equal(M.nextPaintColor(lak, '#222'), '#111');
  assert.equal(M.nextPaintColor(lak, '#999'), '#111');
  assert.equal(M.nextPaintColor([], '#111'), null);
});
t('het antwoord bij de gast: bij ja betaalt hij de lak uit zijn eigen geld, bij nee niets en een uitleg', () => {
  const w = { money: 500, messages: [], addMessage(m) { this.messages.push(m); } }, boek = [];
  assert.equal(M.guestPaintAnswer(w, { ok: true, prijs: 180 }, (c) => boek.push(c)), 180);
  assert.equal(w.money, 320); assert.deepEqual(boek, ['Winkels']); assert.ok(/Nieuwe lak voor €180/.test(w.messages[0]));
  assert.equal(M.guestPaintAnswer(w, { ok: false, reden: 'seen' }), 0); assert.equal(w.money, 320);
  assert.equal(w.messages[1], M.WANTED_GUEST_TEXT.seen);
  M.guestPaintAnswer(w, { ok: false, reden: 'wait', rest: 42 }); assert.ok(/42 s/.test(w.messages[2]));
});

// ------------------------------------------------------------------ politiedruk
t('politiedruk: alleen een factor tussen 1 en 1,5, standaard 1; de gast stuurt hem bij een wijziging en af en toe opnieuw', () => {
  assert.equal(M.clampPressure(3), HEAT_MAX); assert.equal(M.clampPressure(0.2), 1); assert.equal(M.clampPressure(NaN), 1);
  assert.equal(M.readPressure({ k: 'politiedruk', f: 1.25 }), 1.25); assert.equal(M.readPressure({ k: 'politiedruk', f: 'x' }), null); assert.equal(M.readPressure({ k: 'anders', f: 1 }), null);
  const w = {};
  assert.equal(M.guestPressure(w, 1), 1);
  assert.ok(M.setGuestPressure(w, 1, 1.4)); assert.equal(M.guestPressure(w, 1), 1.4); assert.equal(M.guestPressure(w, 2), 1);
  assert.equal(M.setGuestPressure(w, 0, 1.4), false, 'de opener heeft zijn eigen reputatie al');
  const g = {}, sent = [];
  M.guestPressureTick(g, 0.1, 1.2, (ev) => sent.push(ev));
  M.guestPressureTick(g, 0.1, 1.2, (ev) => sent.push(ev));
  assert.equal(sent.length, 1);
  M.guestPressureTick(g, 0.1, 1.5, (ev) => sent.push(ev));
  assert.equal(sent.length, 2, 'een wijziging gaat meteen');
  M.guestPressureTick(g, M.PRESSURE_RESEND_S, 1.5, (ev) => sent.push(ev));
  assert.equal(sent.length, 3, 'en af en toe opnieuw');
  assert.deepEqual(Object.keys(sent[0]).sort(), ['f', 'k'], 'alleen de factor: geen score');
});
t('crime.js: een vergrijp van een gast met een slechte naam telt zwaarder (x de factor van zijn reputatie)', () => {
  const warmte = (f) => {
    const w = wereld({ coopHeat: {} });
    if (f) M.setGuestPressure(w, 1, f);
    reportCrime(w, 'pedHit', { dader: 1, seen: false });
    return w.coopHeat[1].heat;
  };
  const gewoon = warmte(null), slecht = warmte(1.5);
  assert.ok(gewoon > 0);
  assert.ok(Math.abs(slecht - gewoon * 1.5) < 1e-9, `${slecht} = 1,5 x ${gewoon}`);
});

// ------------------------------------------------------------------ de echte koppeling: host en gast
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => ({ wasPressed: () => false, isDown: () => false, axis: () => [0, 0], consume: () => false });
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), vehicles: [], pedestrians: [], ...extra });
function sessie() {
  const hw = mkWorld();
  N.startHost(hw, INFO, { seed: 5, max: 4 });
  const link = createLink({ latency: 0.03, jitter: 0.01, seed: 3 });
  N.addGuest(hw, link.a);
  const gw = mkWorld({ money: 2000, health: 100, player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 } });
  N.startClient(gw, link.b, INFO, {});
  // elkVoor: een haak voor elk beeld (de test zet de gast achter het stuur zonder de echte instaphaken van main.js)
  const step = (secs, elkVoor = null) => { for (let k = 0; k < Math.round(60 * secs); k++) { if (elkVoor) elkVoor(); N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); gw.time += 1 / 60; hw.time += 1 / 60; } };
  step(2);
  return { hw, gw, step };
}

t('over het net: andere kleren bij de gast halen een ster van zijn niveau bij de host, met een melding bij de gast', () => {
  const { hw, gw, step } = sessie();
  hw.coopWanted[1] = 2;
  assert.ok(gw.coopVermom(1), 'het verzoek gaat weg');
  step(0.3);
  assert.equal(hw.coopWanted[1], 1);
  assert.ok(gw.messages.some((m) => m === M.WANTED_GUEST_TEXT.outfit(1)), gw.messages.join(' | '));
});
t('over het net: de reputatie van de gast (onder 40) komt als factor bij de host; de score zelf niet', () => {
  mem.clear(); saveReputation(opslag, { v: 2, score: 0, day: null }); setReputationStorage(opslag);
  const { hw, step } = sessie();
  step(0.5);
  assert.equal(M.guestPressure(hw, 1), HEAT_MAX, JSON.stringify(hw.coopPolitiedruk));
  mem.clear(); setReputationStorage(opslag);
});
t('over het net: overspuiten in de werkplaats; de host spuit de wagen, de gast betaalt de prijs van zijn sterren', () => {
  M.setPaintHooks(haken());
  const { hw, gw, step } = sessie();
  const v = wagen({ x: 0, y: 0 }); hw.vehicles.push(v);
  const achterHetStuur = () => { hw.coopFigures[1].inVeh = v; hw.coopFigures[1].coopBestuurt = true; }; // zoals coopbestuur.js stapIn
  hw.coopWanted[1] = 2;
  assert.ok(N.gastOverspuit(gw));
  step(0.4, achterHetStuur);
  assert.equal(hw.coopWanted[1], 0, gw.messages.join(" | ")); assert.equal(v.model.color, "nieuw");
  assert.equal(gw.money, 2000 - paintCost(2));
  assert.ok(gw.messages.some((m) => /Nieuwe lak voor/.test(m)));
  hw.coopWanted[1] = 1; step(0.1, achterHetStuur);
  N.gastOverspuit(gw); step(0.4, achterHetStuur);
  assert.equal(hw.coopWanted[1], 1, 'de spuitcabine is nog afgekoeld');
  assert.equal(gw.money, 2000 - paintCost(2), 'nee kost niets');
});

// ------------------------------------------------------------------ de kant van de gast in de winkel
t('shops.js: een gast die zich omkleedt vraagt het de host (geen eigen world.wanted aanpassen)', () => {
  const src = fs.readFileSync(new URL('../game/js/shops.js', import.meta.url), 'utf8');
  const i = src.indexOf('function shakeWanted(world, stars) {');
  assert.ok(i > 0);
  assert.ok(/if \(world\.coopRole === 'client'\) return typeof world\.coopVermom === 'function'/.test(src.slice(i, i + 400)));
});

console.log(`multiplayerwanted_test: ${n} tests ok`);
