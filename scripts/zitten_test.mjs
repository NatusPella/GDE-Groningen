// Zitten op stoelen, banken en bankjes (#1400): het register van zitplekken, de bezet-regel, gaan zitten en opstaan (met de plek ervoor),
// de verboden toestanden, rusten en T, de interieurs, de gast bij de gastheer en het veld `sit` in het snapshot (achterwaarts veilig).
import './node3d.mjs';
import assert from 'node:assert/strict';
import * as S from '../game/js/sitspots.js';
import * as A from '../game/js/sitactions.js';
import { interiorSeatsOf, interiorSeatProvider } from '../game/js/interiorseats.js';
import { seatFree, zetZitKlok, zitterLive, ZIT_LEVEND_S } from '../game/js/terraceseats.js';
import * as K from '../game/js/net/codec.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const near = (a, b, e, m) => { assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} ≉ ${b}`); n++; };

const maakWereld = (o = {}) => {
  const msgs = [], keys = new Set();
  const w = {
    time: 100, health: 60, wanted: 0, msgs, keys, clock: 12,
    addMessage: (t) => msgs.push(t),
    player: { x: 10, y: 19.6, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 },
    input: { wasPressed: (k) => keys.has(k), consume: (k) => keys.delete(k), axis: () => [0, 0], isDown: () => false },
    ...o,
  };
  return w;
};
const fig = (slot, x, y, o = {}) => ({ slot, x, y, vx: 0, vy: 0, angle: 0, gz: 0, z: 0, health: 70, ...o });
const reset = () => { S.clearOutdoorSeats(); S.clearSeatProviders(); A.setSitEnv({ freeFor: () => () => true, warp: () => {}, padActive: () => false }); };

// ---- het register: bankjes en terrasstoelen
reset();
{
  const [a, b] = S.benchSeats(10, 20, 0, 'k');
  near(a.x, 10.04, 1e-9); near(a.y, 19.58, 1e-9); near(b.y, 20.42, 1e-9);
  eq([a.kind, a.h, a.angle], ['bench', S.SEAT_H.bench, 0], 'een bankje: twee plekken naast elkaar, kijkrichting van de voorkant');
  ok(a.id !== b.id, 'elke plek een eigen id');
  const [c] = S.benchSeats(0, 0, Math.PI / 2, 'q');
  near(c.x, 0.42, 1e-9, 'de breedte loopt langs de hoek + 90 graden'); // face 90: de breedte-as is -x
}
const slotT = { kind: 'terrace', x: 14, y: 20, angle: Math.PI, pose: 'sit', occ: 0.1, propKey: 'chair:14:20' };
const items = [{ prop: { kind: 'bench', x: 10, y: 20, face: 0 } }, { prop: { kind: 'bin', x: 5, y: 5, face: 0 } }, { prop: { kind: 'bench', x: NaN, y: 1, face: 0 } }];
{
  const seats = S.seatsOfCell(items, [slotT, { kind: 'vendor', x: 1, y: 1 }], null, (k, x, y) => `${k}:${x}:${y}`);
  eq(seats.map((s) => s.kind), ['bench', 'bench', 'terrace'], 'alleen bankjes en terrasstoelen, geen afvalbak, geen kapotte invoer');
  S.registerOutdoorSeats('1,1', seats);
  eq(S.outdoorSeatCount(), 3, 'het register heeft de plekken van de cel');
  eq(S.seatsNear(10, 20, 5).length, 3, 'binnen bereik');
  eq(S.seatsNear(100, 100, 5).length, 0, 'ver weg niets');
  S.unregisterOutdoorSeats('1,1');
  eq(S.outdoorSeatCount(), 0, 'een cel die weggaat neemt zijn plekken mee');
  S.registerOutdoorSeats('1,1', seats);
}
// een aanbieder (de bankjes van de kaart, de interieurs) vult aan en een falende aanbieder laat de rest staan
S.registerSeatProvider(() => { throw new Error('stuk'); });
S.registerSeatProvider((x, y) => (Math.hypot(x - 50, y - 50) < 3 ? [{ id: 'p', kind: 'chair', x: 50, y: 50, angle: 0, h: 0.46 }] : []));
eq(S.seatsNear(50, 50, 2).map((s) => s.id), ['p'], 'een aanbieder levert, een falende wordt overgeslagen');

// ---- gaan zitten: de dichtstbijzijnde vrije plek, de plek zelf, de houding
{
  const w = maakWereld();
  const p = w.player;
  const s = S.nearestFreeSeat(w, p);
  eq(s && s.kind, 'bench'); near(s.y, 19.58, 1e-9, 'de dichtstbijzijnde van de twee plekken');
  ok(!S.sitBlock(w, p), 'op een rustig moment mag het');
  const pr = A.sitPrompt(w);
  ok(pr && pr.label === 'Gaan zitten' && pr.key === 'E' && pr.sub.startsWith('Even uitrusten'), 'toetstip Gaan zitten, Nederlands');
  ok(A.sitPrompt(w, true) === null, 'de vroege tip (Opstaan) is er niet als je staat');
  w.keys.add('e');
  ok(A.trySit(w), 'E zet je op de plek');
  ok(!w.keys.has('e'), 'de toets is verbruikt');
  eq([p.zit.kind, p.sofaSeat], ['bench', 0.46], 'zit-houding via sofaSeat, hoogte van de zitting');
  near(p.x, 10.04, 1e-9); near(p.y, 19.58, 1e-9); eq(p.angle, 0, 'op de plek en gedraaid naar de voorkant');
  const op = A.sitPrompt(w, true);
  ok(op && op.label === 'Opstaan' && /\{T\}/.test(op.sub), 'tip Opstaan met de T-tip als je alleen speelt');
  ok(A.sitPrompt(w, false) === null, 'wie zit krijgt geen tweede tip');
  A.setSitEnv({ padActive: () => true });
  ok(!/\{T\}/.test(A.sitPrompt(w, true).sub), 'met een controller geen T-tip');
  A.setSitEnv({ padActive: () => false });
  w.keys.add('e'); ok(!A.trySit(w), 'E tijdens het zitten zet je niet nog een keer neer');
}

// ---- de bezet-regel: één bezetter per plek (twee op een bankje, de derde niets), ook voor een gast
{
  const w = maakWereld();
  w.player.x = 10; w.player.y = 20; // precies midden voor het bankje
  const p = w.player;
  ok(S.nearestFreeSeat(w, p), 'er is plek');
  const g1 = fig(2, 10, 20.1), g2 = fig(3, 10, 20.0);
  w.coopFigures = { 2: g1, 3: g2 };
  ok(S.figureSit(w, g1, 'zit'), 'gast 1 zit');
  ok(!S.figureSit(w, g1, 'zit'), 'wie al zit, zit niet nog een keer');
  ok(S.figureSit(w, g2, 'zit'), 'gast 2 pakt de andere helft van het bankje');
  ok(g1.zit.id !== g2.zit.id, 'twee verschillende plekken');
  const meld = [];
  ok(S.nearestFreeSeat(w, p) === null || S.nearestFreeSeat(w, p).kind !== 'bench', 'het bankje is vol');
  w.keys.add('e');
  ok(!A.trySit(w), 'de gastheer kan er niet bij: de beide plekken zijn bezet');
  ok(!A.sitDown(w) && w.msgs.some((m) => /al bezet/.test(m)), 'wie het toch probeert (een oude toets) krijgt een melding');
  ok(A.sitPrompt(w) === null, 'bij een bezet bankje geen tip Gaan zitten');
  const g3 = fig(4, 10, 20);
  ok(!S.figureSit(w, g3, 'zit', { meld: (t) => meld.push(t) }), 'de derde krijgt niets');
  ok(meld.includes(S.SIT_TEXT.bezet), 'met een Nederlandse melding');
  // een gast die wegvalt (zijn lichaam verdwijnt) laat zijn plek vrij: niemand zit er meer
  delete w.coopFigures[2];
  const vrij = S.nearestFreeSeat(w, g3);
  ok(vrij && vrij.id === g1.zit.id, 'een weggevallen gast houdt zijn plek niet vast');
  // een host-failover of terugkeer: opstaan geeft de plek vrij
  S.figureSit(w, g2, 'op');
  ok(!g2.zit && g2.sofaSeat === null, 'opstaan laat de plek los');
  ok(!S.figureSit(w, g2, 'op'), 'opstaan zonder te zitten doet niets');
}

// ---- een terrasstoel: wandelaars en scènefiguren zien hem als bezet, en een stoel waar een wandelaar op zit is voor jou bezet
{
  const slot = { kind: 'terrace', x: 30, y: 30, angle: 0, propKey: 'chair:30:30', occ: 0.1 };
  S.clearOutdoorSeats();
  S.registerOutdoorSeats('t', S.seatsOfCell([], [slot]));
  const w = maakWereld({ player: { x: 30.5, y: 30, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 } });
  ok(seatFree(slot), 'vrij voor een wandelaar');
  slot.ped = { state: 'idle' };
  ok(!S.nearestFreeSeat(w, w.player), 'een wandelaar of scènefiguur op de stoel: bezet voor de speler');
  slot.ped = null;
  const st = S.nearestFreeSeat(w, w.player);
  ok(st && st.kind === 'terrace', 'vrije terrasstoel');
  S.startSit(w, w.player, st);
  ok(!seatFree(slot), 'wie zit houdt de stoel bezet: een wandelaar pakt hem niet (terraceseats.js)');
  ok(zitterLive(slot), 'de zitter leeft');
  zetZitKlok(w.time + ZIT_LEVEND_S + 1);
  ok(!zitterLive(slot) && seatFree(slot), 'een zitter die niets meer van zich laat horen (weggevallen gast) laat de stoel los');
  zetZitKlok(w.time);
  S.stopSit(w, w.player, () => true);
  ok(!slot.zitter && seatFree(slot), 'opstaan geeft de stoel terug');
}
S.clearOutdoorSeats(); S.registerOutdoorSeats('1,1', S.seatsOfCell(items, [slotT]));

// ---- opstaan: de plek ervoor, geen botsing-glitch
{
  const w = maakWereld({ player: { x: 10, y: 20, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 } });
  const p = w.player;
  const seat = S.nearestFreeSeat(w, p);
  S.startSit(w, p, seat);
  const front = S.standSpot(seat, () => true);
  near(front.x, seat.x + 1.0, 1e-9, 'opstaan zet je een stap vooruit (voor de bank), vrij');
  const spot = S.standSpot(seat, (x, y) => !(x > seat.x + 0.5)); // niets voor de bank
  ok(spot.x <= seat.x + 0.5, 'staat voor je neus iets (muur, tafel), dan opzij of achter');
  eq(S.standSpot(seat, () => false), { x: seat.x, y: seat.y }, 'alles bezet: dan de zitplek zelf en de botsing duwt je uit');
  eq(S.standSpot({ ...seat, ap: { x: 1, y: 2 } }, () => false), { x: 1, y: 2 }, 'binnen is de aanloop van het anker al gecontroleerd');
  // E
  A.setSitEnv({ freeFor: () => (x) => x < seat.x + 0.8 }); // voor je neus is iets in de weg
  w.keys.add('e');
  ok(A.tryStandUp(w), 'E laat je opstaan');
  ok(!p.zit && p.sofaSeat === null, 'niet meer zittend');
  ok(p.x < seat.x + 0.8, 'op een vrije plek, niet in het obstakel');
  A.setSitEnv({ freeFor: () => () => true });
  ok(!A.tryStandUp(w), 'E doet niets als je niet zit');
}

// ---- opstaan met een bewegingstoets, een sprong, of als er iets gebeurt; rusten; T
{
  const w = maakWereld({ player: { x: 10, y: 20, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 } });
  const p = w.player;
  w.health = 30;
  S.startSit(w, p, S.nearestFreeSeat(w, p));
  for (let i = 0; i < 600; i++) { w.time += 1 / 60; A.updateSit(1 / 60, w); }
  ok(p.zit, 'rustig blijven zitten');
  near(w.health, 40, 0.3, 'in tien seconden rust herstel je 10 gezondheid, langzaam');
  for (let i = 0; i < 1800; i++) { w.time += 1 / 60; A.updateSit(1 / 60, w); }
  near(w.health, S.SIT_HEAL_MAX, 1e-6, 'S1 (#1475): een bankje lapt je op tot de helft, niet verder');
  eq(S.SIT_HEAL_MAX, 50, 'de helft');
  ok(w.msgs.some((m) => m.includes('herstelt langzaam')), 'één keer een uitleg');
  eq(w.msgs.filter((m) => m.includes('herstelt langzaam')).length, 1, 'niet elke tik');
  w.health = 100; A.updateSit(1 / 60, w); eq(w.health, 100, 'nooit boven 100');
  // klok: T alleen alleen
  let warped = 0; A.setSitEnv({ warp: (ww, dt) => { warped += dt; } });
  w.input.isDown = (k) => k === 't';
  A.updateSit(0.1, w);
  near(warped, 0.1 * (S.SIT_WARP - 1), 1e-9, 'T versnelt de klok');
  warped = 0; w.coopRole = 'client'; A.updateSit(0.1, w); eq(warped, 0, 'in Samen spelen geen T: tijd is van iedereen');
  delete w.coopRole; w.coopNet = {}; A.updateSit(0.1, w); eq(warped, 0, 'ook niet voor de host');
  delete w.coopNet; w.input.isDown = () => false;
  w.paused = true; w.input.isDown = (k) => k === 't'; A.updateSit(0.1, w); eq(warped, 0, 'niet in een pauze'); w.paused = false; w.input.isDown = () => false;
  // bewegen
  w.input.axis = () => [0.1, 0]; A.updateSit(1 / 60, w); ok(p.zit, 'een zacht tikje van de stick laat je zitten');
  w.input.axis = () => [0.8, 0]; A.updateSit(1 / 60, w); ok(!p.zit, 'een bewegingstoets laat je opstaan');
  w.input.axis = () => [0, 0];
  // sprong
  S.startSit(w, p, S.nearestFreeSeat(w, p)); w.keys.add(' '); A.updateSit(1 / 60, w); ok(!p.zit, 'een sprong laat je opstaan');
  // pijn: opstaan en een tijdje niet meer zitten
  S.startSit(w, p, S.nearestFreeSeat(w, p)); w.health = 90; A.updateSit(1 / 60, w); w.health = 70; w.time += 0.1; A.updateSit(1 / 60, w);
  ok(!p.zit, 'geraakt worden laat je opstaan');
  ok(S.sitBlock(w, p) === 'pijn', 'en meteen weer zitten kan niet');
  w.time += S.SIT_HURT_BLOCK_S + 1; ok(S.sitBlock(w, p) === null, 'na een tijdje wel weer');
}

// ---- iets anders verplaatst je (laden, teleport): je staat daar op, je wordt niet teruggetrokken
{
  const w = maakWereld({ player: { x: 10, y: 20, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 } });
  const p = w.player;
  S.startSit(w, p, S.nearestFreeSeat(w, p));
  p.x = 300; p.y = 300; A.updateSit(1 / 60, w);
  ok(!p.zit && p.x === 300 && p.y === 300 && p.sofaSeat === null, 'na een teleport sta je op de nieuwe plek');
  ok(S.nearestFreeSeat(w, { x: 10, y: 20, slot: 9 }), 'en de plek is weer vrij');
}

// ---- verboden toestanden: geen zitten tijdens gevecht, achtervolging, missie, voertuig, water, pauze
{
  const base = () => maakWereld({ player: { x: 10, y: 20, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 } });
  const kan = (w) => !S.sitBlock(w, w.player) && !!S.nearestFreeSeat(w, w.player);
  ok(kan(base()), 'uitgangspunt: het kan');
  const geen = (naam, fn, why) => { const w = base(); fn(w); eq(S.sitBlock(w, w.player), why, naam); ok(A.sitPrompt(w) === null, naam + ': geen toetstip'); w.keys.add('e'); ok(!A.trySit(w) && !w.player.zit, naam + ': E zet je niet neer'); };
  geen('achtervolging', (w) => { w.wanted = 2; }, 'druk');
  geen('in een voertuig', (w) => { w.player.inVehicle = { id: 1 }; }, 'voertuig');
  geen('zwemmen', (w) => { w.player.swimming = true; }, 'water');
  geen('pauze', (w) => { w.paused = true; }, 'pauze');
  geen('missie', (w) => { w.mission = { phase: 'active' }; }, 'missionPhase');
  geen('bijbaan', (w) => { w.sideJob = { active: true }; }, 'sideJob');
  geen('minigame', (w) => { w.activityGame = { id: 'x' }; }, 'activityGame');
  geen('dood', (w) => { w.player.dead = true; }, 'neer');
  geen('in de lucht', (w) => { w.player.z = 1; }, 'lucht');
  geen('filmpje', (w) => { w.cinematicHidePlayers = true; }, 'bezig');
  { const w = base(); w.time = 100; S.trackHurt(w, 100); w.time = 101; S.trackHurt(w, 80); eq(S.sitBlock(w, w.player), 'pijn', 'net geraakt'); }
  // een rustige missiestap (alleen ergens heen lopen, geen klok) belet het zitten niet; een stap met klok of een andere soort wel
  { const wm = base(); wm.mission = { phase: 'active', timeLeft: null };
    S.setMissionCalm(() => true); ok(!S.sitBlock(wm, wm.player), 'een rustige missiestap: zitten mag'); ok(!!A.sitPrompt(wm), 'met toetstip');
    wm.mission.timeLeft = 90; S.setMissionCalm((ww) => ww.mission.timeLeft == null); eq(S.sitBlock(wm, wm.player), 'missionPhase', 'met een klok: niet');
    wm.mission.timeLeft = null; wm.wanted = 1; eq(S.sitBlock(wm, wm.player), 'druk', 'met sterren niet, ook niet in een rustige stap');
    wm.wanted = 0; wm.sideJob = { active: true }; eq(S.sitBlock(wm, wm.player), 'sideJob', 'een bijbaan blijft altijd een reden');
    S.setMissionCalm(null); wm.sideJob = null; eq(S.sitBlock(wm, wm.player), 'missionPhase', 'zonder koppeling geldt elke missie'); }
  // wie zit en een achtervolging krijgt, staat op
  const w = base(); const p = w.player; S.startSit(w, p, S.nearestFreeSeat(w, p));
  w.wanted = 1; A.updateSit(1 / 60, w); ok(!p.zit, 'sterren tijdens het zitten: je staat op');
  S.startSit(w, p, S.nearestFreeSeat(w, p)); w.wanted = 0; w.mission = { phase: 'active' }; A.updateSit(1 / 60, w); ok(!p.zit, 'een missie die begint: je staat op');
  w.mission = null; S.startSit(w, p, S.nearestFreeSeat(w, p)); w.paused = true; A.updateSit(1 / 60, w); ok(p.zit, 'een pauze laat je zitten'); w.paused = false;
  w.health = 0; A.updateSit(1 / 60, w); ok(!p.zit, 'dood: je staat niet meer');
  // een gast: dezelfde regels
  const wg = base(); const g = fig(2, 10, 20); wg.coopFigures = { 2: g };
  wg.wanted = 1; ok(!S.figureSit(wg, g, 'zit', { meld: (t) => wg.msgs.push(t) }) && wg.msgs.includes(S.SIT_TEXT.druk), 'een gast zit niet tijdens een achtervolging');
  wg.wanted = 0; g.inVeh = { id: 3 }; ok(!S.figureSit(wg, g, 'zit'), 'een gast in een voertuig zit niet');
  g.inVeh = null; g.coopDown = true; ok(!S.figureSit(wg, g, 'zit'), 'een neergeslagen gast zit niet');
  g.coopDown = false; wg.coopHold = true; ok(!S.figureSit(wg, g, 'zit'), 'bij een wachtscherm niet'); wg.coopHold = false;
  const verSpeler = fig(5, 400, 400); wg.coopFigures[5] = verSpeler; const mm = [];
  ok(!S.figureSit(wg, verSpeler, 'zit', { meld: (t) => mm.push(t) }) && mm[0] === S.SIT_TEXT.geen, 'ver van elke plek: er is geen plek');
}

// ---- Samen spelen: de gast volgt zijn eigen keuze ('zit' of 'op'), de gastheer rekent met zijn eigen register
{
  const w = maakWereld({ player: { x: 10, y: 20, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 }, coopRole: 'client' });
  eq(A.gastZitKeuze(w), 'zit', 'de gast ziet een vrije plek: E vraagt de gastheer');
  ok(A.gastZitKeuze(w, true) === null, 'maar alleen-op zegt niets als hij niet zit');
  S.applySitRecord(w.player, { sit: true, sitH: 0.46, inVeh: false });
  eq(A.gastZitKeuze(w), 'op', 'zittend (uit het snapshot): E vraagt om op te staan');
  ok(A.sitPrompt(w, true).label === 'Opstaan', 'ook voor de gast de tip Opstaan');
  eq([w.player.zit.remote, w.player.sofaSeat], [true, 0.46], 'de zit-houding komt uit het snapshot');
  ok(!S.stepSit(w, w.player, 0.1, { ax: 0, ay: 0 }, {}), 'een lichaam uit een snapshot stapt de gast zelf niet (de gastheer beslist)');
  S.applySitRecord(w.player, { sit: false });
  ok(!w.player.zit && w.player.sofaSeat === null, 'het snapshot laat hem weer staan');
  // een zit-record zet nooit een eigen bank-in-de-flat vast
  const flat = { sofaSeat: 0.42, zit: null }; S.applySitRecord(flat, { sit: false }); eq(flat.sofaSeat, 0.42, 'de bank in de flat blijft ongemoeid');
  // een gast die staat vraagt de gastheer niets over een plek bij een bezette plek
  const w2 = maakWereld({ coopRole: 'client', player: { x: 10, y: 20, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 } });
  w2.coopFigures = { 3: fig(3, 10.04, 19.58, { sofaSeat: 0.46, zit: { remote: true, h: 0.46 } }), 4: fig(4, 10.04, 20.42, { sofaSeat: 0.46, zit: { remote: true, h: 0.46 } }) };
  eq(A.gastZitKeuze(w2), null, 'beide helften bezet (twee medespelers): de gast ziet niets vrij');
}
// de gastheer zelf zit als speler en geeft geen hostrecht: figureSit werkt voor elk lichaam
{
  const w = maakWereld({ player: { x: 10, y: 20, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 } });
  const g = fig(2, 10.0, 20.1); w.coopFigures = { 2: g };
  ok(S.figureSit(w, g, 'zit'), 'de gast zit eerst');
  w.keys.add('e'); ok(A.trySit(w), 'en de gastheer pakt de andere helft van hetzelfde bankje');
  ok(w.player.zit.id !== g.zit.id, 'verschillende plekken');
  // de gastheer-record: sitRecord
  eq(S.sitRecord(w.player), { sit: true, sitH: 0.46 }); eq(S.sitRecord({ zit: null }), { sit: false, sitH: 0 });
  eq(S.sitRecord({ zit: { h: 0.46 }, inVehicle: {} }), { sit: false, sitH: 0 }, 'in een voertuig nooit zit');
}

// ---- het snapshot: veld `sit` achterwaarts compatibel
{
  const players = [
    { slot: 0, x: 100, y: 200, z: 0, angle: 1, alive: true, inVeh: false, driver: false, run: false, health: 90, vehicle: null, seat: 0, sit: true, sitH: 0.46 },
    { slot: 1, x: 5, y: 6, z: 0, angle: 0, alive: true, inVeh: false, driver: false, run: false, health: 80, vehicle: null, seat: 2 },
    { slot: 2, x: 7, y: 8, z: 0, angle: 0, alive: true, inVeh: true, driver: false, run: false, health: 80, vehicle: 4, seat: 3, sit: true, sitH: 0.46 },
    { slot: 3, x: 9, y: 9, z: 0, angle: 0, alive: true, inVeh: false, driver: false, run: false, health: 50, vehicle: null, seat: 0, sit: true, sitH: 0.68, crouch: true },
  ];
  const snap = { players, shared: { money: 1, wanted: 0, clock: 12 }, mission: { stage: 0, state: 'none', present: 3 }, entities: [] };
  const d = K.decodeSnapshot(K.encodeSnapshot(1, 2, 3, snap));
  eq(d.players.map((p) => !!p.sit), [true, false, false, true], 'sit komt aan, behalve in een voertuig');
  near(d.players[0].sitH, 0.46, 1e-9); near(d.players[3].sitH, 0.68, 1e-9, 'zithoogte per speler');
  eq(d.players[0].seat, 0, 'de stoelbyte is dan de hoogte, geen voertuigstoel');
  eq(d.players[1].seat, 2, 'een gewone speler houdt zijn stoel');
  eq(d.players[2].seat, 3, 'een zitter in een voertuig houdt zijn stoel');
  ok(d.players[3].crouch, 'de andere vlaggen blijven naast bit 64');
  // een oude zender (zonder het veld) geeft sit false
  const oud = K.decodeSnapshot(K.encodeSnapshot(1, 2, 3, { ...snap, players: [{ ...players[1] }] }));
  eq([oud.players[0].sit, oud.players[0].seat], [false, 2], 'een zender zonder sit: iedereen staat');
  // een oude ontvanger leest de vlaggen met zijn eigen maskers: bit 64 verandert geen van de bestaande vlaggen
  const buf = K.encodeSnapshot(1, 2, 3, { ...snap, players: [players[0]] });
  const flagByte = buf[11 + 1 + 1 + 12 + 2];
  eq([flagByte & 1, flagByte & 2, flagByte & 4, flagByte & 8, flagByte & 16, flagByte & 32, flagByte & 64], [1, 0, 0, 0, 0, 0, 64], 'alleen bit 64 komt erbij');
}

// ---- de interieurs: dezelfde ankers als de mensen van het pand, met dezelfde bezetting
{
  const frame = { ox: 100, oy: 200, tx: 1, ty: 0, nx: 0, ny: -1 }; // de hal ligt naar +y (v loopt tegen de normaal in)
  const taken = new Map();
  const mk = (type, u, v, key) => ({ at: 'seat', u, v, ap: { u, v: v + 1 }, hu: 0, hv: 1, sit: true, key, item: { type } });
  const ls = { plan: { frame, layout: {} }, ground: 0, grid: true, reach: true, stage: { anchors: { seat: [mk('chair', 1, 1, 'i1'), mk('pew', 2, 3, 'i2'), mk('table', 0, 0, 'i3')] }, taken }, walk: { resolve: () => true }, b: { id: 7 } };
  const seats = interiorSeatsOf(ls, 101, 201, 4);
  eq(seats.map((s) => s.kind), ['chair', 'pew'], 'stoelen, kerkbanken, krukken en banken; een tafel is geen zitplek');
  near(seats[0].x, 101, 1e-9); near(seats[0].y, 201, 1e-9); // toWorld: y = oy - ny*v = 200 + 1
  const prov = interiorSeatProvider(() => [ls]);
  const w = maakWereld({ player: { x: 101, y: 201, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 } });
  S.clearOutdoorSeats(); S.clearSeatProviders(); S.registerSeatProvider(prov);
  const s0 = S.nearestFreeSeat(w, w.player, 3);
  ok(s0, 'een stoel in een pand');
  taken.set('i1', 7); // een wandelaar van het pand zit of loopt erheen
  const s1 = S.nearestFreeSeat(w, w.player, 3);
  ok(!s1 || s1.id !== s0.id, 'bezet door iemand van het pand: voor jou niet vrij');
  taken.delete('i1');
  S.startSit(w, w.player, S.nearestFreeSeat(w, w.player, 3));
  eq(taken.get('i1') || taken.get('i2'), 'speler', 'jij houdt de plek bezet: de wandelaars van het pand kiezen hem niet meer');
  const z = w.player.zit;
  const seat = z.seat;
  S.stopSit(w, w.player, () => false);
  ok(!taken.has('i1') && !taken.has('i2'), 'opstaan geeft hem vrij');
  ok(Number.isFinite(w.player.x) && w.player.x === seat.ap.x && w.player.y === seat.ap.y, 'binnen sta je op de aanloop van het anker');
  // een gast die wegviel in het pand: de bezetting ruimt zichzelf op
  taken.set('i1', 'speler'); w.player.x = 500;
  ok(S.nearestFreeSeat({ ...w, player: { x: 101, y: 201 }, coopFigures: {} }, { x: 101, y: 201 }, 3), 'een bezetting door een speler die er niet meer zit, vervalt');
  ok(!taken.has('i1'), 'opgeruimd');
  // een lange kerkbank: je zit waar je bij staat, niet in het midden
  {
    const taken2 = new Map();
    const pew = { at: 'seat', u: 2, v: 3, ap: { u: 2, v: 2 }, hu: 0, hv: 1, sit: true, key: 'p1', item: { type: 'pew', face: 2, w: 4, d: 0.7, u: 2, v: 3 } };
    const lp = { plan: { frame, layout: {} }, ground: 0, grid: true, reach: true, stage: { anchors: { seat: [pew] }, taken: taken2 }, walk: { resolve: () => true } };
    S.clearSeatProviders(); S.registerSeatProvider(interiorSeatProvider(() => [lp]));
    const wp = maakWereld({ player: { x: 104.5, y: 202.3, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 } });
    const sp = S.nearestFreeSeat(wp, wp.player);
    ok(sp && sp.kind === 'pew', 'een kerkbank is te pakken vanaf het uiteinde, ook als het midden te ver weg is');
    near(sp.x, 103.65, 1e-6, 'je zit op het punt dat het dichtst bij je ligt (met een rand van 0,35 m)'); near(sp.y, 203, 1e-6);
    ok(sp.ap === null, 'de aanloop van het midden geldt dan niet; opstaan zoekt een vrije plek ernaast');
    S.startSit(wp, wp.player, sp);
    eq(taken2.get('p1'), 'speler', 'de hele bank is bezet voor de wandelaars van het pand');
    wp.player.x = 102.2; S.stepSit(wp, wp.player, 0.1, { ax: 0, ay: 0 }, {}); near(wp.player.x, 103.65, 1e-6, 'en je zit vast op die plek');
    S.stopSit(wp, wp.player, () => true); ok(!taken2.has('p1'), 'opstaan geeft hem vrij');
    S.clearSeatProviders();
  }
  // op de bovenverdieping geen zitplek beneden
  const prov2 = interiorSeatProvider(() => [{ ...ls, ground: 0 }]);
  eq(prov2(101, 201, 4, { b: { gz: 3.2 } }).length, 0, 'op de verdieping niet');
  eq(prov2(101, 201, 4, { b: { gz: 0.05 } }).length > 0, true, 'beneden wel');
  eq(prov2(900, 900, 4, { b: { gz: 0 } }).length, 0, 'een ander pand ver weg doet niet mee');
}
// ---- de koppeling in coopnet.js: het event 'zit' van een gast, de stap van een zittende figuur, het record van het snapshot
{
  const { handleEvent, stepFigures, spelerRecord } = await import('../game/js/coopnet.js');
  reset();
  S.registerOutdoorSeats('1,1', S.seatsOfCell(items, []));
  const g = fig(2, 10, 20.1, { health: 40 }), h = fig(3, 10, 20.0);
  const w = maakWereld({ coopNet: { role: 'host' }, coopFigures: { 2: g, 3: h }, coopMeld: (slot, t) => w.msgs.push(slot + ':' + t) });
  w.player = { x: 400, y: 400, vx: 0, vy: 0, angle: 0, gz: 0, z: 0 };
  ok(handleEvent(w, { k: 'zit', a: 'zit' }, 2), 'de gastheer zet de gast op het bankje');
  ok(g.zit && g.sofaSeat === 0.46, 'zittend met de zithoogte');
  ok(handleEvent(w, { k: 'zit', a: 'zit' }, 3) && h.zit && h.zit.id !== g.zit.id, 'een tweede gast pakt de andere helft');
  const x0 = g.x, y0 = g.y;
  g.input = { mx: 0, my: 0, buttons: 0, yaw: 0 };
  stepFigures(w, 1 / 30);
  ok(g.zit && g.x === x0 && g.y === y0 && g.vx === 0, 'een zittende figuur blijft staan zolang hij niet beweegt');
  ok(g.health > 40, 'en rust uit');
  const rec = spelerRecord(w, g, 2);
  ok(rec.sit === true && Math.abs(rec.sitH - 0.46) < 1e-9, 'het record van het snapshot draagt sit en de hoogte');
  const rec3 = spelerRecord(w, fig(4, 0, 0), 4);
  ok(rec3.sit === false, 'wie staat, heeft sit false');
  g.input = { mx: 1, my: 0, buttons: 0, yaw: 0 };
  stepFigures(w, 1 / 30);
  ok(!g.zit && g.sofaSeat === null, 'een bewegingsinvoer laat de figuur opstaan');
  ok(handleEvent(w, { k: 'zit', a: 'zit' }, 2), 'en hij kan weer zitten (de plek is vrij)'); ok(handleEvent(w, { k: 'zit', a: 'op' }, 2) && !g.zit, "event 'op' laat hem opstaan");
  w.coopNet.role = 'client'; ok(!handleEvent(w, { k: 'zit', a: 'zit' }, 2), 'een gast verwerkt het verzoek niet: alleen de gastheer beslist');
  w.coopNet.role = 'host'; ok(!handleEvent(w, { k: 'zit', a: 'zit' }, 0), 'en slot 0 is niet een gast');
  g.sprong = null; g.zit = null; g.sofaSeat = null; g.x = 400; g.y = 400;
  ok(!handleEvent(w, { k: 'zit', a: 'zit' }, 2) && w.msgs.some((m) => m.startsWith('2:') && m.includes('geen vrije zitplek')), 'te ver weg: een melding voor de gast');
}
reset();

console.log(`zitten_test: ${n} controles ok`);
