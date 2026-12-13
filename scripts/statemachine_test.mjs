// De gedeelde bouwstenen uit de audit toestandsmachines (13-12, docs/STATEMACHINE-FIXES-13-12.md), alle vier puur:
// statemachine.js (tabel, verplichte uitweg, validateMachine met bereikbaarheid), lifecycle.js (het register voor laden,
// respawn, sessie-einde en vastgelopen), holds.js (benoemde houders) en invariants.js (de regels voor de dev-checker en
// de fuzz-test van de QA-squad). Geen DOM, geen THREE, geen opslag.
//   node scripts/statemachine_test.mjs
import assert from 'node:assert/strict';
import { defineMachine, validateMachine, overLimit, trackedMachines } from '../game/js/statemachine.js';
import { onReset, runReset, resetNames, RESET_KINDS } from '../game/js/lifecycle.js';
import { setCoopHold, coopHolders, coopHeldBy, clearCoopHolds, pauseHolders, modalOpen, radialMoetDicht } from '../game/js/holds.js';
import { INVARIANTS, brokenNow, createInvariantChecker, createThrottle } from '../game/js/invariants.js';
import { setLoadHold } from '../game/js/loadlogic.js';

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };

// ---------------------------------------------------------------- statemachine.js
const BEROVING = () => ({
  name: 'beroving', initial: 'rust',
  states: { rust: { waitsForPlayer: true }, approach: { maxS: 7, onTimeout: 'rust' }, chase: { maxS: 30, onTimeout: 'rust' } },
  transitions: [['rust', 'start', 'approach'], ['approach', 'snatch', 'chase'], ['approach', 'abort', 'rust'], ['chase', 'caught', 'rust'], ['*', 'reset', 'rust']],
});

t('een gezonde tabel heeft geen bevindingen', () => assert.deepEqual(validateMachine(BEROVING()), []));

t('een toestand zonder uitweg wordt afgekeurd (maxS met onTimeout, of waitsForPlayer)', () => {
  const d = BEROVING(); d.states.chase = {};
  assert.ok(validateMachine(d).some((p) => /chase.*geen uitweg/.test(p)), validateMachine(d).join(' | '));
  d.states.chase = { waitsForPlayer: true };
  assert.deepEqual(validateMachine(d), []);
});

t('maxS zonder geldige onTimeout, en andersom, wordt afgekeurd', () => {
  const d = BEROVING(); d.states.chase = { maxS: 30 };
  assert.ok(validateMachine(d).some((p) => /maxS without a valid onTimeout/.test(p)));
  const e = BEROVING(); e.states.chase = { onTimeout: 'rust', waitsForPlayer: true };
  assert.ok(validateMachine(e).some((p) => /onTimeout without a maxS/.test(p)));
  const f = BEROVING(); f.states.chase = { maxS: -1, onTimeout: 'rust' };
  assert.ok(validateMachine(f).some((p) => /geen positief getal/.test(p)));
});

t('bereikbaarheid: een toestand waar niets naartoe gaat wordt gemeld', () => {
  const d = BEROVING(); d.states.los = { waitsForPlayer: true }; d.transitions.push(['los', 'x', 'rust']);
  assert.ok(validateMachine(d).some((p) => /'los' is unreachable/.test(p)), validateMachine(d).join(' | '));
});

t('geen weg terug naar rust: een toestand die alleen naar zichzelf of verder kan wordt gemeld', () => {
  // de vorm van audit nr. 33 (animstate 'enter' zonder uitweg als het voertuig wegvalt): er is wel een uitgaande regel, maar geen pad terug
  const d = { name: 'instap', initial: 'idle', states: { idle: { waitsForPlayer: true }, enter: { waitsForPlayer: true }, drive: { waitsForPlayer: true } }, transitions: [['idle', 'in', 'enter'], ['enter', 'zit', 'drive'], ['drive', 'door', 'enter']] };
  const p = validateMachine(d);
  assert.ok(p.some((x) => /'enter' heeft geen weg terug naar 'idle'/.test(x)) && p.some((x) => /'drive' heeft geen weg terug/.test(x)), p.join(' | '));
  d.transitions.push(['*', 'reset', 'idle']);
  assert.deepEqual(validateMachine(d), [], 'een reset-regel voor elke toestand lost het op');
});

t('onbekende toestanden, dubbele regels en een onbekende begintoestand worden gemeld', () => {
  const d = BEROVING(); d.transitions.push(['chase', 'x', 'weg'], ['rust', 'start', 'chase']); d.initial = 'niks';
  const p = validateMachine(d);
  assert.ok(p.some((x) => /unknown state 'weg'/.test(x)) && p.some((x) => /two transitions for 'start'/.test(x)) && p.some((x) => /initial state 'niks'/.test(x)), p.join(' | '));
  assert.throws(() => defineMachine(d), /statemachine:/);
});

t('send volgt de tabel; een onbekende overgang wordt genegeerd en gemeld, het spel loopt door', () => {
  const warn = [];
  const m = defineMachine({ ...BEROVING(), warn: (x) => warn.push(x) });
  assert.equal(m.state, 'rust');
  assert.equal(m.send('snatch'), false, 'vanuit rust kan er niets gegrist worden');
  assert.equal(m.state, 'rust'); assert.equal(warn.length, 1); assert.match(warn[0], /no transition 'snatch' from 'rust'/);
  assert.equal(m.send('start'), true); assert.equal(m.state, 'approach');
  assert.equal(m.can('snatch'), true); assert.equal(m.can('caught'), false); assert.equal(m.can('reset'), true, 'de *-regel geldt overal');
  m.send('snatch'); assert.equal(m.state, 'chase');
  m.send('reset'); assert.equal(m.state, 'rust');
});

t('tick: voorbij maxS neemt de machine onTimeout, en enter/exit lopen mee met de context', () => {
  const log = [];
  const d = BEROVING();
  d.states.chase.exit = (ctx, to, ev) => log.push(`exit chase -> ${to} (${ev}) ${ctx.naam}`);
  d.states.rust.enter = (ctx, from) => log.push(`enter rust <- ${from}`);
  const m = defineMachine(d);
  m.send('start'); m.send('snatch');
  for (let i = 0; i < 29; i++) assert.equal(m.tick(1, { naam: 'w' }), false);
  assert.equal(m.state, 'chase'); assert.equal(overLimit(m), false);
  assert.equal(m.tick(2, { naam: 'w' }), true, 'voorbij de limiet');
  assert.equal(m.state, 'rust'); assert.equal(m.since, 0);
  assert.deepEqual(log, ['exit chase -> rust (timeout) w', 'enter rust <- chase']);
  assert.equal(m.tick(1000), false, 'rust wacht op de speler: geen limiet');
});

t('een fout in enter of exit houdt de overgang niet tegen', () => {
  const d = BEROVING(); d.states.approach.exit = () => { throw new Error('kapot'); };
  const warn = []; d.warn = (x) => warn.push(x);
  const m = defineMachine(d); m.send('start'); m.send('snatch');
  assert.equal(m.state, 'chase'); assert.ok(warn.some((x) => /exit of 'approach' failed/.test(x)));
});

t('track: true zet de machine in de lijst voor de invariantenchecker', () => {
  const voor = trackedMachines().length;
  const m = defineMachine({ ...BEROVING(), name: 'gevolgd', track: true });
  assert.equal(trackedMachines().length, voor + 1); assert.ok(trackedMachines().includes(m));
  defineMachine(BEROVING()); assert.equal(trackedMachines().length, voor + 1, 'zonder track niet');
});

// ---------------------------------------------------------------- lifecycle.js
t('runReset roept elke aangemelde functie aan, in volgorde, met de wereld; één fout houdt de rest niet tegen', () => {
  const log = [], fouten = [];
  const af1 = onReset('load', 't-een', (w) => log.push('een:' + w.id));
  const af2 = onReset('load', 't-kapot', () => { throw new Error('boem'); });
  const af3 = onReset(['load', 'stuck'], 't-drie', (w, info) => log.push('drie:' + (info && info.x)));
  const r = runReset('load', { id: 7 }, { x: 1 }, (naam, e, soort) => fouten.push(`${naam}:${soort}:${e.message}`));
  assert.deepEqual(log, ['een:7', 'drie:1']);
  assert.ok(r.ran.includes('t-een') && r.ran.includes('t-drie')); assert.deepEqual(r.failed, ['t-kapot']); assert.deepEqual(fouten, ['t-kapot:load:boem']);
  assert.ok(resetNames('stuck').includes('t-drie') && !resetNames('stuck').includes('t-een'));
  af1(); af2(); af3();
  assert.ok(!resetNames('load').includes('t-een') && !resetNames('stuck').includes('t-drie'), 'afmelden haalt hem weg');
});

t('dezelfde naam twee keer aanmelden vervangt (een module die twee keer start), en een onbekende soort is een fout', () => {
  let a = 0, b = 0;
  onReset('respawn', 't-zelfde', () => a++);
  const af = onReset('respawn', 't-zelfde', () => b++);
  runReset('respawn', {});
  assert.deepEqual([a, b], [0, 1]); af();
  assert.throws(() => onReset('herstart', 'x', () => {}), /unknown reset kind/);
  assert.throws(() => onReset('load', '', () => {}), /needs a name/);
  assert.deepEqual([...RESET_KINDS], ['load', 'respawn', 'sessionEnd', 'stuck']);
});

// ---------------------------------------------------------------- holds.js
t('coopHold met houders: twee bronnen wissen elkaars vlag niet (audit nr. 37)', () => {
  const w = {};
  setCoopHold(w, 'wachtscherm', true); setCoopHold(w, 'overdracht', true);
  assert.equal(w.coopHold, true);
  setCoopHold(w, 'overdracht', false);
  assert.equal(w.coopHold, true, 'het wachtscherm houdt nog vast'); assert.deepEqual(coopHolders(w), ['wachtscherm']); assert.equal(coopHeldBy(w, 'overdracht'), false);
  setCoopHold(w, 'wachtscherm', false);
  assert.equal(w.coopHold, false);
  setCoopHold(w, 'wachtscherm', true); setCoopHold(w, 'overdracht', true); clearCoopHolds(w, ['overdracht']);
  assert.deepEqual(coopHolders(w), ['overdracht']); clearCoopHolds(w); assert.equal(w.coopHold, false);
});

t('modalOpen: het wachtscherm van Samen spelen telt als menu (audit nr. 10); radialMoetDicht sluit een wiel onder een scherm (nr. 21)', () => {
  const dicht = { pauzemenu: false, kaart: false, telefoon: false, winkel: false, techinfo: false };
  assert.equal(modalOpen({}, dicht), false);
  assert.equal(modalOpen({ coopHold: true }, dicht), true, 'de muis komt vrij en Escape opent geen pauzemenu erbovenop');
  assert.equal(modalOpen({ devPanelOpen: true }, dicht), true);
  assert.equal(modalOpen({}, { ...dicht, kaart: true }), true);
  assert.equal(radialMoetDicht({ pauzemenu: false, kaart: false }), false); assert.equal(radialMoetDicht({ pauzemenu: false, kaart: true }), true);
});

t('pauseHolders noemt wie de wereld stilhoudt', () => {
  const w = {};
  setLoadHold(w, 'fotomodus', true); w.uiZacht = { fotomodus: true }; w.uiHard = true; setCoopHold(w, 'wachtscherm', true);
  assert.deepEqual(pauseHolders(w, { pauzemenu: true, kaart: false }), ['laden:fotomodus', 'zacht:fotomodus', 'film', 'samen:wachtscherm', 'pauzemenu']);
  assert.deepEqual(pauseHolders({ coopHold: true }), ['samen:?'], 'een vlag zonder houder (oude schrijver) heeft geen naam');
});

// ---------------------------------------------------------------- invariants.js
const gezond = () => ({ health: 100, paused: false, uiPaused: false, vehicles: [], player: { inVehicle: null }, walletInFlight: 0 });
const ids = (w, ctx) => brokenNow(w, ctx).map((b) => b.id);

t('een gezonde wereld breekt geen regel; elke regel heeft een id en een test', () => {
  assert.deepEqual(ids(gezond()), []);
  assert.ok(INVARIANTS.length >= 12);
  for (const r of INVARIANTS) assert.ok(typeof r.id === 'string' && typeof r.test === 'function');
  assert.equal(new Set(INVARIANTS.map((r) => r.id)).size, INVARIANTS.length, 'unieke ids');
});

t('elke bevinding uit de audit breekt haar regel', () => {
  const w1 = gezond(); w1.walletInFlight = 40; // nr. 1: geld onderweg zonder dief
  assert.deepEqual(ids(w1), ['geld-onderweg-zonder-jacht']);
  w1.muggerChase = { x: 1, y: 2 }; assert.deepEqual(ids(w1), []);
  const w2 = gezond(); w2.coopNet = { role: 'host', stem: { st: { rest: 10 } }, hub: { roster: { spelers: [{ slot: 0 }] } } }; // nr. 3
  assert.deepEqual(ids(w2), ['stemming-zonder-gasten']);
  w2.coopNet.hub.roster.spelers.push({ slot: 1, verbinding: 'ok' }); assert.deepEqual(ids(w2), []);
  const w3 = gezond(); w3.paused = true; // nr. 7 en 37: een pauze zonder eigenaar
  assert.deepEqual(ids(w3), ['pauze-zonder-houder']);
  assert.deepEqual(ids(w3, { screens: { kaart: true } }), []);
  const w4 = gezond(); w4.coopHold = true; w4.paused = true; // nr. 8 en 28
  assert.deepEqual(ids(w4), ['wachtscherm-zonder-sessie']);
  assert.deepEqual(ids(w4, { wisselBezig: true }), [], 'tijdens een overdracht is er even geen sessie');
  const w5 = gezond(); w5.health = 0; // nr. 11
  assert.deepEqual(ids(w5), ['dood-zonder-respawn']);
  w5.pendingRespawn = {}; assert.deepEqual(ids(w5), []);
  const w6 = gezond(); w6.activityGame = 'hengelen'; w6.pendingRespawn = {}; // nr. 13
  assert.deepEqual(ids(w6), ['activiteit-en-neer']);
  assert.deepEqual(ids(gezond(), { screens: { pauzemenu: true, wiel: true } }), ['twee-schermen']); // nr. 21
  const w7 = gezond(); w7.coopWachtOp = { slot: 1 }; // nr. 28
  assert.deepEqual(ids(w7), ['sessieresten']);
  const w8 = gezond(); const v = { driver: 'player' }; w8.vehicles = [v]; // nr. 37: bestuurder zonder stoel
  assert.deepEqual(ids(w8), ['bestuurder-en-stoel']);
  w8.player.inVehicle = v; assert.deepEqual(ids(w8), []);
  const w9 = gezond(); w9.coopStem = { host: true, id: 3 }; w9.coopNet = { role: 'host', hub: { roster: { spelers: [] } } };
  assert.deepEqual(ids(w9), ['stemvraag-zonder-stemming']);
});

t('een machine voorbij haar limiet breekt de regel (statemachine.js)', () => {
  const m = defineMachine(BEROVING()); m.send('start'); m.since = 99;
  assert.deepEqual(ids(gezond(), { machines: [m] }), ['machine-over-tijd']);
  m.since = 1; assert.deepEqual(ids(gezond(), { machines: [m] }), []);
});

t('de checker meldt pas na de grace, en noemt de houders van de pauze', () => {
  const c = createInvariantChecker();
  const w = gezond(); w.walletInFlight = 40; // grace 4: het geld gaat één beeld voor de markering
  for (let i = 0; i < 3; i++) assert.deepEqual(c.check(w), []);
  const r = c.check(w);
  assert.equal(r.length, 1); assert.equal(r[0].id, 'geld-onderweg-zonder-jacht'); assert.deepEqual(r[0].holders, []);
  w.walletInFlight = 0; assert.deepEqual(c.check(w), []);
  w.walletInFlight = 40; assert.deepEqual(c.check(w), [], 'de teller begon opnieuw');
});

t('een regel die zelf gooit geeft een bevinding in plaats van een fout', () => {
  const r = brokenNow({}, null, [{ id: 'kapot', test: () => { throw new Error('x'); } }]);
  assert.equal(r.length, 1); assert.match(r[0].detail, /de regel zelf gooide/);
});

t('createThrottle: hoogstens één melding per seconde per regel', () => {
  const due = createThrottle(1);
  assert.equal(due('a', 0), true); assert.equal(due('a', 0.5), false); assert.equal(due('b', 0.5), true); assert.equal(due('a', 1.01), true);
});

console.log(fails ? `statemachine_test: ${fails} van ${n} fout` : `statemachine_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
