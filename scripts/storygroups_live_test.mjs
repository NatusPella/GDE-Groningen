// Parallelle verhalen op de live laag (#1708, #1710): host + 3 spelers in 2 groepen over de echte netcode (geheugentransport), plus de aansluitingen
// afzonderlijk: J/N-kaart, pauze per groep, verzoekBlok, tags van missie-entiteiten, klok in de HUD, hernummering bij een hostwissel.
// node scripts/storygroups_live_test.mjs
import assert from 'node:assert/strict';
import { createLink } from '../game/js/net/memtransport.js';
import * as N from '../game/js/coopnet.js';
import * as sg from '../game/js/storygroups.js';
import * as nt from '../game/js/storygroupsnet.js';
import * as live from '../game/js/storygroupslive.js';
import * as gs from '../game/js/groupscene.js';
import { cutHostStart, cutHostEnd } from '../game/js/coopcut.js';
import { verzoekBlok } from '../game/js/coopmissie.js';
import { getClockText } from '../game/js/clocktext.js';
import { wieSpeeltWat, overzichtRegels, groepsKeuzes, uitnodigingKaart, KEUZE_TEKST } from '../game/js/samenoverzicht.js';
import { maakMomentopname, leesMomentopname } from '../game/js/coophostwissel.js';
import { registerMissionQueries } from '../game/js/missionquery.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.stack || e.message).split('\n').slice(0, 6).join('\n  ')); } };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 3, vy: 3 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0.5, time: 0, messages: [], addMessage(m) { this.messages.push(m); }, input: { axis: () => [1, 0], isDown: () => false }, ...extra });
function sessie(gasten) {
  const hw = mkWorld();
  N.startHost(hw, INFO, { seed: 5, fade: () => {}, onHold: () => {} });
  const gs_ = [];
  for (let i = 0; i < gasten; i++) {
    const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 + i });
    N.addGuest(hw, link.a);
    const gw = mkWorld();
    N.startClient(gw, link.b, INFO, { fade: () => {}, onHold: () => {} });
    gs_.push({ gw, link });
  }
  const step = (secs, f) => { for (let k = 0; k < 60 * secs; k++) { if (f) f(k); N.tickCoopNet(hw, 1 / 60); for (const g of gs_) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; } hw.time += 1 / 60; } };
  return { hw, gs: gs_, step };
}
const eind = (s) => { N.stopCoopNet(s.hw); for (const g of s.gs) if (g.gw.coopNet) N.stopCoopNet(g.gw); };

t('host + 3 spelers: standaard één groep; gasten vormen {0,1} en {2,3} met J/N; alleen de eigen groep krijgt een filmpje', () => {
  const s = sessie(3);
  s.step(3);
  const reg = s.hw.verhaalGroepen;
  assert.ok(reg, 'de host heeft een register'); assert.equal(sg.groups(reg).length, 1, 'de standaard: iedereen samen, het gedrag is dat van voor de groepen');
  assert.deepEqual(sg.groups(reg)[0].members, [0, 1, 2, 3]);
  s.gs.forEach((g) => assert.ok(g.gw.verhaalGroepen, 'elke speler heeft het register'));
  // gast 3 (plek 3) en gast 2 gaan hun eigen weg; 2 nodigt 3 uit: J/N-kaart bij 3
  const [g1, g2, g3] = s.gs.map((g) => g.gw);
  assert.equal(nt.eigenVerhaal(g1), true); assert.equal(nt.eigenVerhaal(g2), true); s.step(1);
  assert.equal(sg.groups(reg).length, 3, 'de host (0,3), 1 en 2');
  assert.equal(nt.uitnodigen(g2, 3), true); s.step(1);
  assert.ok(g3.verhaalNodig && g3.verhaalNodig.van === 2, 'gast 3 krijgt de kaart');
  const kaart = uitnodigingKaart(g3.verhaalNodig); assert.equal(kaart.knoppen.map((k) => k.toets).join(), 'j,n'); assert.ok(kaart.tekst.includes('wil samen met je spelen'));
  assert.equal(nt.uitnodigingTik(g3, 0.1, () => 'j'), true); s.step(1);
  assert.equal(g3.verhaalNodig, null); assert.ok(sg.sameGroup(reg, 2, 3), 'J: 3 komt bij 2');
  // host (0) en gast 1 worden samen
  assert.equal(nt.uitnodigen(g1, 0), true); s.step(1);
  assert.ok(s.hw.verhaalNodig, 'de host kreeg de kaart rechtstreeks'); nt.uitnodigingTik(s.hw, 0.1, () => 'j'); s.step(1);
  assert.ok(sg.sameGroup(reg, 0, 1)); assert.equal(sg.groups(reg).length, 2);
  s.gs.forEach((g) => assert.deepEqual(sg.snapshot(g.gw.verhaalGroepen).g.map((x) => x.m), sg.snapshot(reg).g.map((x) => x.m), 'iedereen ziet dezelfde groepen'));
  // het filmpje van de host: alleen groep {0,1}
  const heeft = (g) => (g.coopCutSpoor || []).some((r) => r.includes('gast-stuk0'));
  assert.equal(cutHostStart(s.hw, 41, { def: {}, lines: [], duration: 3, anchor: null, cine: {} }), true);
  assert.ok(reg.groups[sg.groupIdOf(reg, 0)].scene, 'de groep heeft een scene'); s.step(1);
  assert.equal(heeft(g1), true, 'gast 1 (zelfde groep) krijgt het filmpje'); assert.equal(heeft(g2), false, 'gast 2 (andere groep) niet'); assert.equal(heeft(g3), false, 'gast 3 niet');
  assert.equal(verzoekBlok(s.hw, 2), null, 'gast 2 kan zijn eigen opdracht starten terwijl het filmpje van een andere groep loopt');
  assert.ok(N.groepPauzeLokaal(s.hw), 'de wereld loopt door voor de andere groep');
  cutHostEnd(s.hw, 41, false); assert.equal(reg.groups[sg.groupIdOf(reg, 0)].scene, null);
  // Mijn eigen verhaal bij een gast; geen antwoord is nee
  assert.equal(nt.uitnodigen(g1, 2), true); s.step(1); assert.ok(g2.verhaalNodig);
  nt.uitnodigingTik(g2, 25, () => null); s.step(1); assert.equal(g2.verhaalNodig, null); assert.ok(!sg.sameGroup(reg, 1, 2), 'geen antwoord is nee');
  eind(s);
});

t('pauze per groep: de wereld van de host loopt door als iemand buiten zijn groep zit, en niet als iedereen in zijn groep zit', () => {
  const s = sessie(2); s.step(2);
  s.hw.paused = true; s.hw.uiPaused = true; s.hw.uiHard = true;
  assert.equal(N.coopWereldDoorloop(s.hw, false), false, 'allemaal samen: een filmpje pauzeert iedereen, zoals voorheen');
  nt.eigenVerhaal(s.gs[1].gw); s.step(1);
  assert.equal(N.coopWereldDoorloop(s.hw, false), true, 'gast 2 zit buiten de groep van de host: de wereld loopt door');
  eind(s);
});

t('verzoekBlok: een filmpje van de eigen groep houdt de vrager tegen, dat van een andere groep niet', () => {
  const reg = sg.createRegistry(); for (const x of [0, 1, 2]) sg.join(reg, x, null, 0);
  const w = { verhaalGroepen: reg, coopGroepen: null, time: 0 };
  assert.equal(verzoekBlok(w, 1), null);
  gs.startScene(reg, sg.groupIdOf(reg, 0), { id: 1 }, 0);
  assert.equal(verzoekBlok(w, 1), null, 'filmpje van groep 0');
  gs.startScene(reg, sg.groupIdOf(reg, 1), { id: 2 }, 0);
  assert.match(verzoekBlok(w, 1), /filmpje/i);
});

t('missies: NPC en voertuig krijgen de groep en de run; de klok van een missie zet de wereld niet met anderen erbij; de HUD toont het groepsuur', () => {
  const s = sessie(2); s.step(2);
  const reg = s.hw.verhaalGroepen;
  assert.equal(live.missionHour(s.hw, 23.5, 0), true, 'iedereen in één groep: de wereldklok mag gezet worden, zoals altijd');
  nt.eigenVerhaal(s.gs[1].gw); s.step(1);
  const g0 = sg.groupOf(reg, 0);
  const v = live.tagEntity(s.hw, { id: 'taxi' }, 0);
  assert.equal(v.storyGroup, g0.id); assert.equal(v.storyRun, g0.story.run);
  assert.equal(gs.visibility(reg, { group: v.storyGroup, run: v.storyRun }, 2).solid, false, 'de auto van groep 0 botst niet met groep 2');
  s.hw.clock = 14;
  assert.equal(live.missionHour(s.hw, 23.5, 0), false, 'er zijn spelers buiten de groep: de wereldklok blijft');
  s.hw.dayNight = { hour: 14 };
  assert.equal(getClockText(s.hw), '23:30', 'de HUD van groep 0 toont 23:30');
  const gw2 = s.gs[1].gw; gw2.dayNight = { hour: 14 }; gw2.verhaalGroepen = reg; assert.equal(getClockText(gw2), '14:00', 'de speler buiten de groep ziet de wereldklok');
  assert.equal(getClockText({ dayNight: { hour: 9.5 } }), '09:30', 'zonder sessie ongewijzigd');
  // een groepsketen: de starter vindt zijn groep ook als de opdracht nog niet bijgewerkt is
  assert.equal(live.groupForChain(s.hw, 'groep:9|iets', 2).id, sg.groupIdOf(reg, 2));
  eind(s);
});

t('hostwissel: de groepen reizen mee in de momentopname en worden op naam hernummerd', () => {
  const reg = sg.createRegistry(); for (const x of [0, 1, 2, 3]) sg.join(reg, x, null, 0);
  sg.joinGroup(reg, 1, sg.groupIdOf(reg, 0)); sg.joinGroup(reg, 3, sg.groupIdOf(reg, 2));
  sg.setStory(reg, sg.groupIdOf(reg, 0), { mission: 'X', label: 'Missie X', step: 3 }, 1); sg.setStory(reg, sg.groupIdOf(reg, 2), { mission: 'Y', label: 'Missie Y', step: 8 }, 1);
  const spelers = [{ slot: 0, wie: 'Anke' }, { slot: 1, wie: 'Bram' }, { slot: 2, wie: 'Cor' }, { slot: 3, wie: 'Dirk' }];
  const mo = leesMomentopname(JSON.stringify(maakMomentopname({ groepen: sg.snapshot(reg), spelers: spelers.map((p) => ({ ...p, naam: p.wie })), tijd: {}, wanted: {}, ver: {} })));
  const w = {}; assert.equal(nt.adoptSnapshot(w, mo.groepen, { spelers, nieuweHost: 2, nu: 0 }), true);
  // Cor (oud 2) is de nieuwe host (0); Anke valt weg; Bram komt als 1 terug, Dirk als 2
  const namen = { 1: 'Bram', 2: 'Dirk' };
  const net = { roster: [{ slot: 0, verbinding: 'ok' }, { slot: 1, verbinding: 'ok' }, { slot: 2, verbinding: 'ok' }], announce() { return true; }, nameOf: (x) => namen[x] || 'Cor' };
  const mg = [{ id: 'X', label: 'Missie X', index: 3, deelnemers: [1], leider: 1 }, { id: 'Y', label: 'Missie Y', index: 8, deelnemers: [0, 2], leider: 0 }];
  nt.hostTick(w, net, 1, mg); assert.ok(w.vgRenummer, 'Anke is er nog niet: eerst wachten, niets aanmaken met oude nummers');
  nt.hostTick(w, net, 14, mg); nt.hostTick(w, net, 15, mg);
  const r = w.verhaalGroepen;
  assert.equal(sg.groupOf(r, 0).story.mission, 'Y'); assert.deepEqual(sg.groupOf(r, 0).members, [0, 2], 'Cor en Dirk spelen Y door');
  assert.equal(sg.groupOf(r, 1).story.mission, 'X'); assert.deepEqual(sg.groupOf(r, 1).members, [1], 'Bram speelt X door, Anke is weg');
  assert.equal(sg.groupOf(r, 0).story.run, sg.groupOf(reg, 2).story.run, 'dezelfde missie-instantie: geen nieuwe spawn');
  assert.equal(w.vgRenummer, null, 'de hernummering is klaar');
  assert.equal(r.hub, 0);
  // een oude host stuurt geen groepen: iedereen begint samen
  assert.equal(nt.adoptSnapshot({}, null), false);
});

t('J/N-kaart en keuzes: pure vormen', () => {
  const reg = sg.createRegistry(); for (const x of [0, 1, 2]) sg.join(reg, x, null, 0, { together: true });
  const rijen = [{ slot: 0, naam: 'Anke', jij: true, verbinding: 'ok' }, { slot: 1, naam: 'Bram', verbinding: 'ok' }, { slot: 2, naam: 'Cor', verbinding: 'lost' }];
  assert.deepEqual(groepsKeuzes({ rijen, registry: reg, mijSlot: 0 }).map((k) => k.tekst), [KEUZE_TEKST.eigen], 'allemaal samen: alleen Mijn eigen verhaal');
  sg.goOwn(reg, 0, 1);
  assert.deepEqual(groepsKeuzes({ rijen, registry: reg, mijSlot: 0 }).map((k) => k.tekst), ['Samen met Bram'], 'wie weg is staat er niet bij');
  assert.deepEqual(groepsKeuzes({ rijen, registry: null, mijSlot: 0 }), []);
  assert.equal(uitnodigingKaart(null), null);
  assert.equal(overzichtRegels(wieSpeeltWat({ rijen, registry: reg })).length, 2);
});

registerMissionQueries({ activeStage: () => null });
console.log(`storygroups_live_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
