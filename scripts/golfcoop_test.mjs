// Golf samen spelen (#453): deelnemers via J/N, geen late instap, besturing, de slag van een gast en de stand voor de gasten
// (golfcoop.js, coopextra.js MISC_GOLF, coopnet.js, pitchputt.js). Over het geheugennet, geen echte verbinding.
//   node scripts/golfcoop_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as C from '../game/js/golfcoop.js';
import * as X from '../game/js/coopextra.js';
import * as N from '../game/js/coopnet.js';
import { createLink } from '../game/js/net/memtransport.js';
import { nieuwGeheugen } from '../game/js/coopextra.js';
import { nieuweBeurt, beginBaan, slaan, uitslag } from '../game/js/golfbeurt.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let n = 0;
const t = (name, f) => { f(); n++; };

const roster = [{ slot: 0, naam: 'Tammo' }, { slot: 1, naam: 'Tessa' }, { slot: 2, naam: 'Tessa' }, { slot: 3, naam: '' }, { slot: 4, naam: 'Vijf' }];

t('deelnemers: de host en wie J zei, op volgorde van plek, hoogstens vier, gelijke namen krijgen een nummer', () => {
  assert.deepEqual(C.kiesDeelnemers(roster, []), [{ slot: 0, naam: 'Tammo' }], 'alleen de host');
  assert.deepEqual(C.kiesDeelnemers(roster, [1]).map((d) => d.slot), [0, 1]);
  const vier = C.kiesDeelnemers(roster, [4, 3, 1, 2]);
  assert.deepEqual(vier.map((d) => d.slot), [0, 1, 2, 3], 'hoogstens vier: plek 4 kijkt mee');
  assert.equal(vier[1].naam, 'Tessa 2'); assert.equal(vier[2].naam, 'Tessa 3', 'dezelfde naam, twee spelers');
  assert.equal(vier[3].naam, 'Speler 4', 'zonder naam: Speler n');
  assert.deepEqual(C.kiesDeelnemers(roster, [1, 1, 0, -2, 1.5, 'x']).map((d) => d.slot), [0, 1], 'rommel telt niet');
  assert.equal(C.slotVanId(C.idVanSlot(3)), 3); assert.equal(C.slotVanId('s1'), -1);
});

t('geen late instap: na het begin van de ronde kijkt iedereen mee', () => {
  const r = C.maakRonde(C.kiesDeelnemers(roster, [1]));
  assert.equal(C.instap(r, 2), 'wacht', 'voor de eerste slag wordt er nog gewacht');
  assert.equal(C.instap(r, 0), 'speelt');
  C.begintRonde(r);
  assert.equal(C.instap(r, 2), 'kijkt'); assert.equal(C.instap(r, 2), 'kijkt'); assert.deepEqual(r.kijkers, [2], 'één keer');
  assert.equal(C.instap(r, 1), 'speelt'); assert.equal(C.speeltMee(r, 2), false); assert.equal(C.speeltMee(r, 1), true);
  assert.equal(C.speeltMee(null, 1), false);
});

t('besturing: dezelfde regels als de oude toetsen (richten, laden, loslaten)', () => {
  const st = { yaw: 0, charge: 0, charging: false };
  assert.equal(C.bestuur(st, 0.1, { ax: 1, fijn: false, laden: false }, false), null);
  assert.ok(Math.abs(st.yaw - 0.05) < 1e-12, 'pitch: 0,5 rad/s');
  C.bestuur(st, 1, { ax: -1, fijn: true, laden: false }, true);
  assert.ok(Math.abs(st.yaw - (0.05 - 0.32 * 0.25)) < 1e-12, 'putt, fijn: een kwart');
  let p = null;
  for (let i = 0; i < 30; i++) C.bestuur(st, 0.05, { laden: true }, false);
  assert.ok(Math.abs(st.charge - 1.5 / 1.5) < 1e-9 || st.charge > 0.99, 'na 1,5 s vol');
  p = C.bestuur(st, 0.05, { laden: false }, false);
  assert.ok(p > 0.99 && st.charge === 0 && !st.charging, 'loslaten geeft de kracht');
  C.bestuur(st, 0.001, { laden: true }, false);
  assert.equal(C.bestuur(st, 0.001, { laden: false }, false), C.MIN_KRACHT, 'een tikje is toch een slag');
  assert.equal(C.bestuur(st, 0.1, { laden: false }, false), null, 'zonder laden geen slag');
});

t('het bericht van een gast: gecontroleerd, begrensd, alleen van wie aan de beurt is, één keer per beurt', () => {
  const b = C.slagBericht(0.123456789, 0.5);
  assert.deepEqual(b, { k: 'golfslag', yaw: 0.1235, power: 0.5 });
  assert.ok(JSON.stringify(b).length < 60, 'klein bericht');
  assert.deepEqual(C.leesSlag({ k: 'golfslag', yaw: 7, power: 5 }), { yaw: 7 - Math.PI * 2, power: 1 }, 'draaiing en kracht begrensd');
  assert.equal(C.leesSlag({ k: 'golfslag', yaw: 0, power: -3 }).power, C.MIN_KRACHT);
  for (const slecht of [null, {}, { k: 'golfslag' }, { k: 'golfslag', yaw: 'x', power: 1 }, { k: 'golfslag', yaw: NaN, power: 1 }, { k: 'golfslag', yaw: 0, power: Infinity }, { k: 'golfstand', yaw: 0, power: 1 }]) assert.equal(C.leesSlag(slecht), null);
  assert.equal(C.slagToegestaan({ fase: 'aim', aanSlot: 2, slagBinnen: false }, 2), true);
  assert.equal(C.slagToegestaan({ fase: 'aim', aanSlot: 2, slagBinnen: false }, 1), false, 'niet aan de beurt');
  assert.equal(C.slagToegestaan({ fase: 'bal', aanSlot: 2, slagBinnen: false }, 2), false, 'de bal rolt al');
  assert.equal(C.slagToegestaan({ fase: 'aim', aanSlot: 2, slagBinnen: true }, 2), false, 'één per beurt');
  assert.equal(C.slagToegestaan({ fase: 'aim', aanSlot: 0, slagBinnen: false }, 0), false, 'de host slaat zelf, niet via een bericht');
  assert.equal(C.slagToegestaan(null, 1), false);
  assert.equal(C.beurtVerlopen(10, true), false); assert.equal(C.beurtVerlopen(C.BEURT_MAX_S, true), true);
  assert.equal(C.beurtVerlopen(C.BEURT_WEG_S, false), true, 'een gast die weg is hoeft niet 40 s te wachten');
});

// ---- de stand voor de gasten
const stand = () => ({
  fase: 'aim', baan: 2, banen: 6, par: 3, aanSlot: 1, putt: false, kracht: 0.4, mark: 0.7, yaw: -1.2,
  bal: { x: -1325.5, y: 1601.25, h: 2.5 }, lie: { x: -1330, y: 1600 }, cup: { x: -1300, y: 1590 }, pars: [2, 3, 3, 3, 2, 3],
  spelers: [{ slot: 0, klaar: true, slagen: 3, kaart: [2, 3, 0, 0, 0, 0] }, { slot: 1, klaar: false, slagen: 1, kaart: [3, 4, 0, 0, 0, 0] }, { slot: 3, klaar: false, slagen: 0, kaart: [2, 2, 0, 0, 0, 0] }],
});

t('de stand: heen en terug, met de juiste getallen', () => {
  const b = C.codeerGolf(stand());
  assert.ok(b instanceof Uint8Array && b.length < 255, `past in één stukje (${b.length} bytes)`);
  const s = C.leesGolf(b);
  assert.equal(s.fase, 'aim'); assert.equal(s.baan, 2); assert.equal(s.banen, 6); assert.equal(s.par, 3); assert.equal(s.aanSlot, 1); assert.equal(s.putt, false);
  assert.ok(Math.abs(s.kracht - 0.4) < 0.005 && Math.abs(s.mark - 0.7) < 0.005 && Math.abs(s.yaw + 1.2) < 1e-4, 'kracht en richting');
  assert.ok(Math.abs(s.bal.x + 1325.5) < 0.01 && Math.abs(s.bal.y - 1601.25) < 0.01 && Math.abs(s.bal.h - 2.5) < 0.006, 'de bal');
  assert.deepEqual(s.cup, { x: -1300, y: 1590 }); assert.deepEqual(s.pars, [2, 3, 3, 3, 2, 3]);
  assert.deepEqual(s.spelers.map((p) => [p.slot, p.klaar, p.slagen, p.kaart.join('')]), [[0, true, 3, '230000'], [1, false, 1, '340000'], [3, false, 0, '220000']]);
  assert.equal(C.relatief(s, s.spelers[0]), 0); assert.equal(C.relatief(s, s.spelers[1]), 1 + 1, '+1 en +1 over twee banen');
  assert.deepEqual(C.kaartRijen(s, s.spelers[1])[0], { n: 1, par: 2, strokes: 3, done: true });
  assert.equal(C.codeerGolf({ ...stand(), aanSlot: -1 }) && C.leesGolf(C.codeerGolf({ ...stand(), aanSlot: -1 })).aanSlot, -1, 'niemand aan de beurt');
  const putt = C.leesGolf(C.codeerGolf({ ...stand(), putt: true, fase: 'bal' }));
  assert.equal(putt.putt, true); assert.equal(putt.fase, 'bal');
  const vier = { ...stand(), spelers: [0, 1, 2, 3].map((slot) => ({ slot, klaar: false, slagen: 0, kaart: [0, 0, 0, 0, 0, 0] })) };
  assert.equal(C.leesGolf(C.codeerGolf(vier)).spelers.length, 4);
  assert.equal(C.leesGolf(C.codeerGolf({ ...vier, banen: 18, pars: new Array(18).fill(3), spelers: vier.spelers.map((s2) => ({ ...s2, kaart: new Array(18).fill(4) })) })).banen, 18);
  assert.ok(C.codeerGolf({ ...vier, banen: 18, pars: new Array(18).fill(3), spelers: vier.spelers.map((s2) => ({ ...s2, kaart: new Array(18).fill(4) })) }).length < 255, 'ook 18 banen met 4 spelers past');
});

t('de stand: onzin, afgekapt of een nieuwere versie wordt genegeerd (nooit een uitzondering)', () => {
  const b = C.codeerGolf(stand());
  assert.equal(C.leesGolf(b.slice(0, b.length - 1)), null, 'afgekapt');
  assert.equal(C.leesGolf(new Uint8Array([...b, 0])), null, 'te lang');
  const v2 = b.slice(); v2[0] = 2; assert.equal(C.leesGolf(v2), null, 'nieuwere versie');
  const f = b.slice(); f[1] = 99; assert.equal(C.leesGolf(f), null, 'onbekende fase');
  const nul = b.slice(); nul[11] = 0; assert.equal(C.leesGolf(nul), null, 'geen spelers');
  const vijf = b.slice(); vijf[11] = 9; assert.equal(C.leesGolf(vijf), null, 'te veel spelers');
  const nan = b.slice(); new DataView(nan.buffer).setFloat32(12, NaN); assert.equal(C.leesGolf(nan), null, 'NaN');
  assert.equal(C.leesGolf(null), null); assert.equal(C.leesGolf(new Uint8Array(0)), null); assert.equal(C.leesGolf([1, 2, 3]), null);
  assert.equal(C.codeerGolf(null), null); assert.equal(C.codeerGolf({ ...stand(), banen: 0 }), null); assert.equal(C.codeerGolf({ ...stand(), spelers: [] }), null);
  let r = 12345; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 400; i++) { const c = b.slice(); for (let k = 0; k < 4; k++) c[Math.floor(rnd() * c.length)] = Math.floor(rnd() * 256); C.leesGolf(c); }
});

t('de stand gaat als misc-tag 8 mee in het EXTRA-bericht (geen nieuwe PROTO of CODEC_VERSION)', () => {
  assert.equal(X.MISC_GOLF, 8); assert.equal(C.MISC_GOLF, 8);
  const uit = X.maakMisc({ kermis: false, stunt: null, punten: null, golf: stand() }, nieuwGeheugen(), 0);
  const g = uit.find((m) => m.tag === 8);
  assert.ok(g, 'tag 8 staat erbij'); assert.equal(C.leesGolf(g.data).baan, 2);
  const geheugen = nieuwGeheugen();
  assert.ok(X.maakMisc({ golf: stand() }, geheugen, 0).some((m) => m.tag === 8), 'de eerste keer');
  assert.ok(!X.maakMisc({ golf: stand() }, geheugen, 0.5).some((m) => m.tag === 8), 'niet vaker dan nodig');
  assert.ok(X.maakMisc({ golf: { ...stand(), bal: { x: 1, y: 2, h: 0 } } }, geheugen, 0.6).some((m) => m.tag === 8), 'meteen als de bal beweegt');
  assert.ok(X.maakMisc({ golf: stand() }, geheugen, 3).some((m) => m.tag === 8), 'en na MISC_EVERY s weer, zodat hij niet vervalt');
  assert.ok(!X.maakMisc({ golf: null }, nieuwGeheugen(), 0).some((m) => m.tag === 8), 'zonder ronde geen stuk');
  const net = read('game/js/net/protocol.js') + read('game/js/net/codec.js');
  assert.ok(/PROTO = 2/.test(net) && /CODEC_VERSION = 2/.test(net), 'PROTO en CODEC_VERSION zijn niet verhoogd');
});

// ---- over het net: uitnodigen, J en N, de slag van een gast, de stand bij de gast
const INFO = { game: 'GDE', proto: 1, version: '1', tiles: '-', story: 'nieuw' };
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, messages: [], addMessage(m) { this.messages.push(m); }, input: { axis: () => [0, 0], isDown: () => false, wasPressed: () => false }, ...extra });
function host() {
  const hw = mkWorld(); N.startHost(hw, INFO, { seed: 3 });
  const links = [], gasten = [];
  const voegToe = () => { const link = createLink({ latency: 0.02, seed: 7 + links.length }); links.push(link); N.addGuest(hw, link.a); const gw = mkWorld(); N.startClient(gw, link.b, INFO, {}); gasten.push(gw); return gw; };
  const step = (s) => { for (let k = 0; k < 60 * s; k++) { N.tickCoopNet(hw, 1 / 60); for (const g of gasten) N.tickCoopNet(g, 1 / 60); for (const l of links) l.advance(1 / 60); hw.time += 1 / 60; for (const g of gasten) g.time += 1 / 60; } };
  return { hw, voegToe, step, gasten };
}

t('uitnodigen: elke gast krijgt Meedoen? (J of N); alleen een ja speelt mee; wie niet antwoordt doet na 10 s mee; geen late instap', () => {
  const { hw, voegToe, step } = host();
  const g1 = voegToe(), g2 = voegToe(), g3 = voegToe(); step(2);
  assert.ok(hw.coopMinigame, 'de host heeft de haak voor minigames');
  assert.equal(hw.coopMinigame.uitnodigen('golf', 'Pitch & putt'), 3, 'drie gasten uitgenodigd');
  step(1);
  for (const g of [g1, g2, g3]) assert.ok(g.coopUitnodiging && /Pitch & putt/.test(g.coopUitnodiging.label) && !g.coopUitnodiging.verplicht, 'de gast ziet de uitnodiging');
  assert.ok(g1.messages.some((m) => /Meedoen met Pitch & putt\? J = ja, N = nee/.test(m)), 'met de tekst van het J/N-mechanisme: ' + JSON.stringify(g1.messages));
  const w0 = hw.coopMinigame.stand('golf');
  assert.ok(w0.wacht === 3 && w0.ja.length === 0 && w0.rest > 8 && w0.rest <= 10, 'drie wachten: ' + JSON.stringify(w0));
  assert.equal(N.gastMeedoen(g1, true), true); assert.equal(N.gastMeedoen(g2, false), true);
  step(1);
  let s = hw.coopMinigame.stand('golf');
  assert.equal(s.wacht, 1, 'nog één antwoord te gaan'); assert.deepEqual(s.ja, [1]);
  step(10);
  s = hw.coopMinigame.stand('golf');
  assert.equal(s.wacht, 0, 'na 10 s is iedereen klaar'); assert.deepEqual(s.ja, [1, 3], 'zonder antwoord doe je mee (het bestaande gedrag)');
  const deel = C.kiesDeelnemers([{ slot: 0, naam: 'Tammo' }, { slot: 1, naam: 'Tessa' }, { slot: 2, naam: 'Anita' }, { slot: 3, naam: 'Bram' }], s.ja);
  assert.deepEqual(deel.map((d) => d.slot), [0, 1, 3], 'wie nee zei kijkt mee');
  // een gast die na het begin aansluit wordt niet gevraagd en doet niet mee
  const g4 = voegToe(); step(3);
  assert.ok(!g4.coopUitnodiging, 'geen uitnodiging voor een late gast');
  assert.deepEqual(hw.coopMinigame.stand('golf').ja, [1, 3]);
  assert.equal(hw.coopMinigame.uitnodigen('golf', 'Pitch & putt') > 0, true, 'een nieuwe ronde nodigt weer uit');
  hw.coopMinigame.einde(); assert.deepEqual(hw.coopMinigame.stand('golf'), { wacht: 0, ja: [], rest: 0 });
  assert.equal(hw.coopMinigame.melding('Pitch & putt: gelijkspel'), true); step(1);
  assert.ok(g1.messages.some((m) => /gelijkspel/.test(m)), 'de uitslag komt bij de gasten');
});

t('zonder gasten of buiten een sessie: geen uitnodiging en geen haak', () => {
  const { hw, step } = host(); step(1);
  assert.equal(hw.coopMinigame.uitnodigen('golf', 'Pitch & putt'), 0, 'geen gasten');
  assert.deepEqual(hw.coopMinigame.stand('golf'), { wacht: 0, ja: [], rest: 0 });
  N.stopCoopNet(hw); assert.equal(hw.coopMinigame, null, 'na het spel is de haak weg');
});

t('de slag van een gast komt bij de host aan, alleen als golfHost hem toestaat', () => {
  const { hw, voegToe, step } = host();
  const g1 = voegToe(); step(2);
  const ontvangen = [];
  hw.golfHost = { slag: (slot, b) => { ontvangen.push([slot, b]); return slot === 1; } };
  assert.equal(N.golfSlagVerzenden(g1, 0.5, 0.75), true); step(1);
  assert.equal(ontvangen.length, 1); assert.equal(ontvangen[0][0], 1); assert.deepEqual(C.leesSlag(ontvangen[0][1]), { yaw: 0.5, power: 0.75 });
  assert.equal(N.handleEvent(hw, { k: 'golfslag', yaw: 0, power: 1 }, 0), false, 'de host stuurt zichzelf geen slag');
  assert.equal(N.handleEvent(g1, { k: 'golfslag', yaw: 0, power: 1 }, 0), false, 'een gast luistert er niet naar');
  const zonder = mkWorld(); assert.equal(N.golfSlagVerzenden(zonder, 0, 1), false, 'zonder sessie geen bericht');
  hw.golfHost = null; assert.equal(N.handleEvent(hw, { k: 'golfslag', yaw: 0, power: 1 }, 1), false, 'geen ronde, geen slag');
});

t('de stand van de host komt bij de gast aan (misc-tag, EXTRA-bericht) en vervalt als de ronde stopt', () => {
  const { hw, voegToe, step } = host();
  const g1 = voegToe(); step(2);
  let huidig = stand();
  hw.golfStand = () => huidig;
  hw.coopExtraDeps = { misc: (bij, g, nu) => X.maakMisc({ golf: hw.golfStand() }, g, nu) };
  step(2);
  const s = C.golfStandVan(g1);
  assert.ok(s, 'de gast heeft de stand: ' + JSON.stringify(g1.coopExtra && [...g1.coopExtra.misc.keys()]));
  assert.equal(s.baan, 2); assert.equal(s.aanSlot, 1); assert.deepEqual(s.spelers.map((p) => p.slot), [0, 1, 3]);
  huidig = { ...stand(), fase: 'bal', aanSlot: 3, bal: { x: -1320, y: 1600, h: 4 } }; step(1);
  const b = C.golfStandVan(g1); assert.equal(b.fase, 'bal'); assert.equal(b.aanSlot, 3); assert.ok(Math.abs(b.bal.h - 4) < 0.01, 'de bal beweegt mee');
  assert.equal(C.golfStandVan(mkWorld()), null, 'zonder sessie niets');
  huidig = null; step(6);
  assert.equal(C.golfStandVan(g1), null, 'na de ronde vervalt het stuk');
});

// ---- de speellus van de host: beurt en uitslag met gasten, dezelfde regels als pass-and-play
t('beurten met drie deelnemers: de verste bal slaat, de uitslag per speler', () => {
  const ids = [0, 1, 3].map(C.idVanSlot);
  const b = nieuweBeurt(ids);
  const cup = { x: 100, y: 0 };
  assert.equal(beginBaan(b, { x: 0, y: 0 }), 'p0', 'de host heeft de eer');
  let aan = slaan(b, 'p0', { x: 60, y: 0 }, cup);
  assert.equal(aan, 'p1', 'de volgende ligt nog op de tee, dus het verst');
  aan = slaan(b, 'p1', { x: 90, y: 0 }, cup); assert.equal(aan, 'p3');
  aan = slaan(b, 'p3', { x: 100, y: 0 }, cup, { inHol: true }); assert.equal(aan, 'p0', 'wie het verst ligt (60 m) slaat');
  aan = slaan(b, 'p0', { x: 99, y: 0 }, cup); assert.equal(aan, 'p1');
  aan = slaan(b, 'p1', { x: 100, y: 0 }, cup, { inHol: true }); aan = slaan(b, 'p0', { x: 100, y: 0 }, cup, { inHol: true });
  assert.equal(aan, null, 'de baan is klaar als iedereen klaar is');
  const u = uitslag(b);
  assert.deepEqual(u.rijen.map((r) => [r.id, r.totaal]), [['p3', 1], ['p1', 2], ['p0', 3]]);
  assert.equal(u.winnaars[0], 'p3'); assert.equal(u.gelijk, false);
  // een strafslag (water) telt mee en de bal ligt weer waar hij lag
  const w = nieuweBeurt(['p0']); beginBaan(w, { x: 0, y: 0 });
  slaan(w, 'p0', { x: 0, y: 0 }, cup, { strafslag: 1 });
  assert.equal(w.spelers[0].slagen, 2, 'slag plus strafslag'); assert.deepEqual(w.spelers[0].lie, { x: 0, y: 0 });
});

// ---- de code
t('de code: host en gast spreken dezelfde taal, geen stem, geen opslag buiten de regels', () => {
  const pp = read('game/js/pitchputt.js'), gg = read('game/js/golfgast.js'), cn = read('game/js/coopnet.js'), gl = read('game/js/coopgastlokaal.js'), mn = read('game/js/main.js');
  assert.ok(/w\.golfStand = \(\) => golfStand\(\)/.test(pp) && /w\.golfHost = \{ slag:/.test(pp), 'pitchputt.js hangt de haken aan de wereld');
  assert.ok(/mg\.uitnodigen\('golf', 'Pitch & putt'\)/.test(pp) && /w\.coopMinigame\.stand\('golf'\)/.test(pp), 'de ronde nodigt uit via J/N');
  assert.ok(/!g\.coop && g\.b\.spelers\.every/.test(pp), 'met gasten geen pass-and-play-toetsen erbij');
  assert.ok(/bestuur\(g, dt,/.test(pp) && /bestuur\(gast, dt,/.test(gg), 'host en gast sturen met dezelfde functie');
  assert.ok(/golf: world\.golfStand \? world\.golfStand\(\) : null/.test(mn), 'main.js geeft de stand mee aan de gasten');
  assert.ok(/case 'golfslag'/.test(cn) && /updateGolfGast\(world, dt\)/.test(gl), 'het bericht en de gast-update zijn aangesloten');
  assert.ok(/gastTick: true/.test(pp), 'een gast bouwt de baan ook');
  assert.ok(!/localStorage|speechSynthesis|new Audio\(/.test(gg + read('game/js/golfcoop.js')), 'geen opslag en geen stem');
  assert.ok(!/from '\.\/coopnet\.js'/.test(pp), 'pitchputt.js importeert coopnet niet (import-cirkel)');
});

console.log(`golfcoop_test ok (${n} blokken)`);
