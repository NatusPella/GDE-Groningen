// Parallelle verhalen (#1708, #1710): simulatie op pure niveau. node scripts/storygroups_test.mjs
// Speler A (slot 0, opende de sessie) in missie X, B (1) in missie Y, C (2) vrij; daarna twee groepen {A,B} en {C}; de host valt weg; een groep splitst.
import assert from 'node:assert/strict';
import * as sg from '../game/js/storygroups.js';
import * as gs from '../game/js/groupscene.js';
import * as gc from '../game/js/groupclock.js';
import * as nt from '../game/js/storygroupsnet.js';
import { maakMomentopname, leesMomentopname } from '../game/js/coophostwissel.js';
import { cutOntvangers } from '../game/js/coopcut.js';
import { wieSpeeltWat, overzichtRegels } from '../game/js/samenoverzicht.js';
let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.stack || e.message).split('\n').slice(0, 5).join('\n  ')); } };
const rij = (slot, naam, extra = {}) => ({ slot, naam, kleur: '#000', vorm: 'cirkel', jij: false, doet: 'te voet', verbinding: 'ok', ...extra });
const rijen = [rij(0, 'Anke'), rij(1, 'Bram'), rij(2, 'Cor')];
const alle = [0, 1, 2];
const start = () => { const r = sg.createRegistry(); for (const s of alle) sg.join(r, s, null, 0); return r; };

t('iedereen begint met zijn eigen verhaal (Mijn eigen verhaal), met eigen voortgang', () => {
  const reg = start();
  assert.equal(sg.groups(reg).length, 3);
  assert.ok(alle.every((s) => sg.isSolo(reg, s)));
  const r2 = sg.createRegistry(); sg.join(r2, 5, { step: 7 }); assert.equal(sg.groupOf(r2, 5).story.step, 7);
  assert.equal(r2.own[5].step, 7);
});

t('A speelt X, B speelt Y, C is vrij: elk eigen stand, geen gedeelde blokkade, geen dubbele spawn', () => {
  const reg = start();
  const a = sg.groupIdOf(reg, 0), b = sg.groupIdOf(reg, 1), c = sg.groupIdOf(reg, 2);
  sg.setStory(reg, a, { mission: 'X', label: 'Missie X', step: 3 }, 1);
  sg.setStory(reg, b, { mission: 'Y', label: 'Missie Y', step: 5 }, 1);
  assert.equal(sg.groupOf(reg, 0).story.mission, 'X'); assert.equal(sg.groupOf(reg, 1).story.mission, 'Y'); assert.equal(sg.groupOf(reg, 2).story.mission, null);
  assert.equal(gs.mayStartMission(reg, 2).ok, true, 'C kan starten terwijl X en Y lopen');
  assert.equal(gs.mayStartMission(reg, 0).ok, false, 'A zit al in X');
  // dezelfde missie in twee groepen: elk een eigen exemplaar; dezelfde groep twee keer: hetzelfde exemplaar
  sg.setStory(reg, c, { mission: 'X', label: 'Missie X', step: 3 }, 2);
  const sr = gs.createSpawnRegister();
  const ga = sg.groupOf(reg, 0), gcc = sg.groupOf(reg, 2);
  const e1 = gs.claim(sr, gs.makeEntity(a, ga.story.run, 'npc', 'Jelle'));
  const e2 = gs.claim(sr, gs.makeEntity(a, ga.story.run, 'npc', 'Jelle'));
  const e3 = gs.claim(sr, gs.makeEntity(c, gcc.story.run, 'npc', 'Jelle'));
  assert.equal(e1.fresh, true); assert.equal(e2.fresh, false, 'geen dubbele spawn in dezelfde groep'); assert.equal(e3.fresh, true, 'andere groep heeft een eigen exemplaar');
  const v = gs.visibility(reg, e1.entity, 1);
  assert.equal(v.visible, true); assert.equal(v.solid, false, 'de NPC van A blokkeert B niet'); assert.equal(v.interact, false);
  assert.equal(gs.visibility(reg, e1.entity, 0).solid, true);
  assert.equal(gs.visibility(reg, { group: null }, 1).solid, true, 'wereldobjecten zijn voor iedereen gelijk');
  const ev = gs.entitiesFor(reg, sr, 0); assert.equal(ev.own.length, 1); assert.equal(ev.other.length, 1);
  assert.equal(gs.releaseRun(sr, a, ga.story.run).length, 1); assert.equal(sr.keys.size, 1);
});

t('beloning en voortgang alleen voor de eigen groep (#429)', () => {
  const reg = start();
  const a = sg.groupIdOf(reg, 0), b = sg.groupIdOf(reg, 1);
  sg.setStory(reg, a, { mission: 'X', step: 3 }, 1); sg.setStory(reg, b, { mission: 'Y', step: 5 }, 1);
  const r = sg.finishStep(reg, a, 9);
  assert.deepEqual(r.pay, [0]); assert.equal(r.step, 4);
  assert.equal(sg.groupOf(reg, 1).story.mission, 'Y', 'Y loopt door'); assert.equal(sg.groupOf(reg, 1).story.step, 5);
  assert.equal(reg.own[0].step, 4); assert.equal(reg.own[1].step, 5);
  assert.equal(sg.finishStep(reg, a, 10), null, 'zonder lopende missie is er niets af te ronden');
});

t('Samen met ...: uitnodiging J/N, geen antwoord is nee, eigen stand wordt geparkeerd', () => {
  const reg = start();
  sg.setStory(reg, sg.groupIdOf(reg, 1), { mission: 'Y', step: 5 }, 1);
  assert.ok(sg.invite(reg, 0, 1, 10)); assert.equal(sg.invite(reg, 0, 1, 11), null, 'geen dubbele uitnodiging'); assert.equal(sg.invite(reg, 0, 0), null);
  assert.equal(sg.invitesFor(reg, 1).length, 1);
  const r = sg.answer(reg, 1, true, 0, 12);
  assert.equal(r.joined, true); assert.ok(sg.sameGroup(reg, 0, 1));
  assert.equal(reg.parked[1].step, 5); assert.equal(reg.parked[1].mission, 'Y', 'zijn eigen missie is geparkeerd, niet kwijt');
  assert.equal(sg.groups(reg).length, 2, 'de oude solo-groep van B is weg');
  // nee en verlopen
  assert.ok(sg.invite(reg, 2, 0, 20)); assert.equal(sg.answer(reg, 0, false, 2).joined, false); assert.ok(!sg.sameGroup(reg, 0, 2));
  sg.invite(reg, 2, 1, 30); assert.equal(sg.tickInvites(reg, 49).length, 0); assert.equal(sg.tickInvites(reg, 51).length, 1); assert.equal(sg.invitesFor(reg, 1).length, 0);
  assert.equal(sg.answer(reg, 1, true).ok, false);
});

t('twee groepen {A,B} en {C}: verschillende missies, scene van {A,B} houdt C niet vast, de wereld pauzeert niet globaal', () => {
  const reg = start();
  sg.invite(reg, 0, 1, 0); sg.answer(reg, 1, true, 0, 1);
  const ab = sg.groupIdOf(reg, 0), c = sg.groupIdOf(reg, 2);
  assert.notEqual(ab, c);
  sg.setStory(reg, ab, { mission: 'X', label: 'Missie X', step: 3 }, 2); sg.setStory(reg, c, { mission: 'Z', label: 'Missie Z', step: 8 }, 2);
  assert.equal(gs.startScene(reg, ab, { id: 7, kind: 'cutscene' }, 3), true);
  assert.equal(gs.startScene(reg, ab, { id: 8, kind: 'cutscene' }, 3), false, 'één scene tegelijk per groep');
  assert.equal(gs.recipientsFor(reg, 0, alle).join(), '0,1', 'de scene gaat alleen naar de leden');
  assert.equal(gs.recipientsFor(reg, 0, alle, 0).join(), '1', 'zonder de afzender');
  assert.equal(gs.pausedFor(reg, 0), true); assert.equal(gs.pausedFor(reg, 1), true); assert.equal(gs.pausedFor(reg, 2), false, 'C speelt door');
  assert.equal(gs.busyForSlot(reg, 2, ['cinematic']).busy, false); assert.equal(gs.busyForSlot(reg, 0, ['cinematic']).busy, true);
  assert.equal(gs.worldMayPause(reg, alle, ab), false);
  assert.equal(gs.mayStartMission(reg, 2).ok, false, 'C zit zelf in een missie');
  // C zijn eigen scene in dezelfde tijd
  assert.equal(gs.startScene(reg, c, { id: 9, kind: 'dialogue' }, 3), true);
  assert.equal(gs.recipientsFor(reg, 2, alle).join(), '2');
  assert.equal(gs.endScene(reg, ab, 99), false); assert.equal(gs.endScene(reg, ab, 7), true); assert.equal(gs.pausedFor(reg, 0), false); assert.equal(gs.pausedFor(reg, 2), true);
  // zitten alle spelers in één groep, dan is het oude gedrag terug
  const reg2 = start(); sg.joinGroup(reg2, 1, sg.groupIdOf(reg2, 0)); sg.joinGroup(reg2, 2, sg.groupIdOf(reg2, 0));
  gs.startScene(reg2, sg.groupIdOf(reg2, 0), { id: 1 }, 0);
  assert.equal(gs.recipientsFor(reg2, 0, alle), null, 'null = naar iedereen'); assert.equal(gs.worldMayPause(reg2, alle, sg.groupIdOf(reg2, 0)), true);
});

t('een scene die nooit eindigt (afzender viel weg) vervalt', () => {
  const reg = start(); const a = sg.groupIdOf(reg, 0);
  gs.startScene(reg, a, { id: 1 }, 0);
  assert.equal(gs.expireScenes(reg, 100).length, 0); assert.equal(gs.expireScenes(reg, 700).length, 1); assert.equal(gs.pausedFor(reg, 0), false);
});

t('tijd: sprong is een stem van alle spelers, wie in een scene zit telt niet mee; een missieklok zet de wereld niet met anderen erbij', () => {
  const reg = start(); const a = sg.groupIdOf(reg, 0), b = sg.groupIdOf(reg, 1);
  let j = gc.jumpVoters(reg, 0, alle); assert.deepEqual(j.voters, [1, 2]); assert.equal(j.route, 'vote');
  gs.startScene(reg, b, { id: 1 }, 0);
  j = gc.jumpVoters(reg, 0, alle); assert.deepEqual(j.voters, [2]); assert.deepEqual(j.absent, [1]);
  gs.startScene(reg, sg.groupIdOf(reg, 2), { id: 2 }, 0);
  j = gc.jumpVoters(reg, 0, alle); assert.equal(j.route, 'direct', 'niemand kan antwoorden: de vrager beslist');
  assert.equal(gc.jumpVoters(reg, 0, [0]).route, 'direct');
  // missie met eigen klok 23:30 terwijl de wereld op 14:00 staat
  const m = gc.startMissionClock(reg, a, 23.5, 14, alle);
  assert.equal(m.world, false); assert.equal(m.offset, 9.5);
  assert.equal(gc.displayHour(reg, 0, 14), 23.5); assert.equal(gc.displayHour(reg, 1, 14), 14, 'B ziet de wereldklok');
  assert.equal(gc.displayHour(reg, 0, 15), 0.5);
  assert.equal(gc.groupClocks(reg).length, 1);
  assert.equal(gc.displayFrozen(reg, 1), true); assert.equal(gc.sceneMayFreezeWorld(reg, b, alle), false);
  // alleen in de sessie: de missie mag de wereldklok zetten
  const solo = sg.createRegistry(); sg.join(solo, 0); const sa = sg.groupIdOf(solo, 0);
  assert.deepEqual(gc.startMissionClock(solo, sa, 23.5, 14, [0]), { world: true, offset: 0 });
  assert.equal(gc.displayHour(solo, 0, 14), 14);
  // afronden ruimt de klok op
  sg.setStory(reg, a, { mission: 'X' }, 1); sg.finishStep(reg, a, 2); assert.equal(gc.displayHour(reg, 0, 14), 14);
});

t('groep splitst midden in een missie: beide helften spelen door, eigen run, eigen beloning', () => {
  const reg = start();
  sg.joinGroup(reg, 1, sg.groupIdOf(reg, 0)); sg.joinGroup(reg, 2, sg.groupIdOf(reg, 0));
  const g = sg.groupIdOf(reg, 0);
  sg.setStory(reg, g, { mission: 'X', label: 'Missie X', step: 3 }, 1);
  const run0 = sg.groupOf(reg, 0).story.run;
  gs.startScene(reg, g, { id: 1 }, 2);
  const s = sg.split(reg, g, [2], 3);
  assert.deepEqual(s.left, [2]); assert.notEqual(sg.groupIdOf(reg, 2), g);
  assert.equal(sg.groupOf(reg, 2).story.mission, 'X', 'C speelt X door waar de groep was'); assert.equal(sg.groupOf(reg, 2).story.step, 3);
  assert.notEqual(sg.groupOf(reg, 2).story.run, run0, 'eigen exemplaar van NPC en voertuigen'); assert.equal(sg.groupOf(reg, 0).story.run, run0);
  assert.equal(sg.groupOf(reg, 2).scene, null, 'de scene van de achterblijvers raakt de vertrekker niet');
  assert.deepEqual(sg.finishStep(reg, sg.groupIdOf(reg, 2), 4).pay, [2]);
  assert.deepEqual(sg.finishStep(reg, g, 5).pay, [0, 1]);
  assert.equal(sg.split(reg, g, [0, 1], 6).group, null, 'iedereen laten vertrekken is geen splitsing');
  assert.equal(sg.split(reg, g, [9], 6).group, null);
  // Mijn eigen verhaal midden in een missie
  const reg2 = start(); sg.joinGroup(reg2, 1, sg.groupIdOf(reg2, 0)); sg.setStory(reg2, sg.groupIdOf(reg2, 0), { mission: 'X', step: 2 }, 1);
  sg.goOwn(reg2, 1, 2); assert.ok(sg.isSolo(reg2, 1)); assert.equal(sg.groupOf(reg2, 1).story.mission, 'X');
  assert.equal(sg.goOwn(reg2, 1, 3).members.join(), '1', 'al alleen: niets verandert');
});

t('twee groepen worden één midden in een missie: de run van de ander eindigt, geparkeerde stand blijft', () => {
  const reg = start(); const a = sg.groupIdOf(reg, 0), c = sg.groupIdOf(reg, 2);
  sg.setStory(reg, a, { mission: 'X', step: 3 }, 1); sg.setStory(reg, c, { mission: 'Z', step: 8 }, 1);
  const runC = sg.groupOf(reg, 2).story.run;
  const sr = gs.createSpawnRegister(); gs.claim(sr, gs.makeEntity(c, runC, 'voertuig', 'taxi'));
  const m = sg.merge(reg, a, c, 5);
  assert.equal(m.endedRun, runC); assert.equal(gs.releaseRunAnyGroup(sr, m.endedRun).length, 1, 'het voertuig van Z verdwijnt voor iedereen');
  assert.ok(sg.sameGroup(reg, 0, 2)); assert.equal(sg.groupOf(reg, 2).story.mission, 'X');
  assert.deepEqual(reg.parked[2], { step: 8, mission: 'Z', label: '' }, 'de eigen voortgang van C gaat niet verloren (#429)');
  assert.deepEqual(sg.finishStep(reg, a, 6).pay.sort(), [0, 2], 'de samengevoegde groep betaalt wie meespeelt');
});

t('een late deelnemer krijgt de beloning mee, wie vertrekt niet', () => {
  const reg = start(); const a = sg.groupIdOf(reg, 0);
  sg.setStory(reg, a, { mission: 'X' }, 1);
  sg.joinGroup(reg, 1, a); sg.joinGroup(reg, 2, a); sg.leave(reg, 2);
  assert.deepEqual(sg.finishStep(reg, a, 3).pay, [0, 1]);
});

t('de host valt weg: de verhalen gaan ongestoord door, het register verhuist als momentopname (hernummerd)', () => {
  const reg = start();
  sg.invite(reg, 0, 1, 0); sg.answer(reg, 1, true, 0, 1); // {A,B} en {C}
  const ab = sg.groupIdOf(reg, 0), c = sg.groupIdOf(reg, 2);
  sg.setStory(reg, ab, { mission: 'X', label: 'Missie X', step: 3 }, 2); sg.setStory(reg, c, { mission: 'Z', label: 'Missie Z', step: 8 }, 2);
  gs.startScene(reg, ab, { id: 7, kind: 'cutscene' }, 3);
  gc.startMissionClock(reg, c, 23.5, 14, alle);
  // slot 0 (de host, A) valt weg; B (1) wordt het knooppunt en neemt slot 0 over, C (2) wordt 1 (hernummering)
  const wire = JSON.parse(JSON.stringify(sg.snapshot(reg))); // ging als momentopname over de draad
  const nieuw = sg.restore(wire);
  assert.ok(nieuw);
  const A_runX = nieuw.groups[ab].story.run;
  sg.setAway(nieuw, 0, true);
  const ended = sg.prune(nieuw, [1, 2]); // A is definitief weg
  assert.deepEqual(ended, [], 'de groep {A,B} heeft nog B: zijn run eindigt niet');
  sg.renumber(nieuw, { 1: 0, 2: 1 }); sg.setHub(nieuw, 0);
  const gAB = nieuw.groups[ab], gC = nieuw.groups[c];
  assert.deepEqual(gAB.members, [0]); assert.deepEqual(gC.members, [1]);
  assert.equal(gAB.story.mission, 'X'); assert.equal(gAB.story.step, 3); assert.equal(gAB.story.run, A_runX, 'dezelfde missie-instantie, dus geen respawn');
  assert.equal(gC.story.mission, 'Z'); assert.equal(gC.story.step, 8);
  assert.equal(gAB.scene.id, 7, 'de scene van de groep loopt door'); assert.ok(gC.clock, 'de groepsklok van C blijft');
  assert.equal(nieuw.own[0].step, 3); assert.equal(nieuw.own[1].step, 8);
  assert.equal(gs.recipientsFor(nieuw, 0, [0, 1]).join(), '0', 'scenes blijven per groep na de wissel');
  assert.deepEqual(sg.finishStep(nieuw, c, 20).pay, [1], 'beloning van C klopt na de wissel');
  assert.equal(nieuw.hub, 0);
  // elk register is in zichzelf consistent
  for (const gr of sg.groups(nieuw)) for (const s of gr.members) assert.equal(nieuw.of[s], gr.id);
});

t('de laatste van een groep valt weg: zijn run eindigt en de andere groep merkt niets', () => {
  const reg = start(); const c = sg.groupIdOf(reg, 2), a = sg.groupIdOf(reg, 0);
  sg.setStory(reg, c, { mission: 'Z' }, 1); sg.setStory(reg, a, { mission: 'X' }, 1);
  const runC = sg.groupOf(reg, 2).story.run;
  assert.equal(sg.leave(reg, 2).endedRun, runC); assert.equal(sg.groupOf(reg, 0).story.mission, 'X'); assert.equal(sg.groups(reg).length, 2);
  assert.equal(sg.setAway(reg, 1, true), true); assert.equal(sg.groupOf(reg, 1).members.length, 1); assert.equal(sg.setAway(reg, 1, false), true);
});

t('protocol: versieveld, achterwaarts consistent, begrensd en niet te vertrouwen', () => {
  const reg = start(); sg.setStory(reg, sg.groupIdOf(reg, 0), { mission: 'X', label: 'Missie X' }, 1);
  const ev = sg.registryEvent(reg);
  assert.equal(ev.k, 'vgroepen'); assert.equal(ev.v, sg.SG_VERSION);
  const gelezen = sg.readRegistryEvent(JSON.parse(JSON.stringify(ev)), null);
  assert.equal(gelezen.groups[ev.g[0].id].story.mission, 'X');
  assert.equal(sg.readRegistryEvent({ ...ev, rev: ev.rev - 1 }, gelezen), gelezen, 'een ouder bericht wint niet');
  assert.equal(sg.readRegistryEvent({ k: 'ander' }, gelezen), gelezen);
  assert.equal(sg.restore({ ...ev, v: 99 }), null, 'onbekende versie: negeren (een oude momentopname zonder groepen geeft ook null)');
  assert.equal(sg.restore(null), null); assert.equal(sg.restore({ v: 1, g: [{ id: 'x', m: [0], s: [] }, { id: 'x', m: [1], s: [] }] }), null, 'dubbele id');
  assert.equal(sg.restore({ v: 1, g: [{ id: 'a', m: [0], s: [] }, { id: 'b', m: [0], s: [] }] }), null, 'een speler in twee groepen');
  const vol = sg.createRegistry(); for (let s = 0; s < 8; s++) { sg.join(vol, s, null, 0); sg.setStory(vol, sg.groupIdOf(vol, s), { mission: 'Missie-' + s, label: 'Een behoorlijk lang label voor missie ' + s }, 1); }
  assert.ok(sg.snapshotBytes(vol) < 1900, `een vol register past in één bericht (${sg.snapshotBytes(vol)} bytes)`);
  assert.equal(sg.join(vol, 9, null, 0), null); assert.equal(sg.groups(vol).length, 8, 'hoogstens 8 groepen');
});

t('opdrachtgroepen (#452) en verhaalgroepen blijven in de pas; kijkers blijven in de groep, twee opdrachten tegelijk worden twee verhalen', () => {
  const reg = start();
  sg.followMissionGroups(reg, [{ id: '3|Rondje', label: 'Rondje', index: 3, deelnemers: [0, 1], leider: 0 }, { id: '8|Taxi', label: 'Taxi', index: 8, deelnemers: [2], leider: 2 }], 1);
  assert.ok(sg.sameGroup(reg, 0, 1)); assert.ok(!sg.sameGroup(reg, 0, 2));
  assert.equal(sg.groupOf(reg, 0).story.label, 'Rondje'); assert.equal(sg.groupOf(reg, 2).story.mission, '8|Taxi');
  const ended = sg.followMissionGroups(reg, [{ id: '3|Rondje', label: 'Rondje', index: 3, deelnemers: [0], leider: 0 }], 2);
  assert.equal(ended.length, 1, 'de Taxi-opdracht is voorbij'); assert.equal(sg.groupOf(reg, 2).story.mission, null);
  assert.ok(sg.sameGroup(reg, 0, 1), 'B zei N en kijkt mee: hij blijft in de groep, zoals voorheen');
  // standaard samen: iedereen in één groep; twee opdrachten tegelijk maken er twee verhalen van, en daarna keert het terug
  const samen = sg.createRegistry(); for (const s of alle) sg.join(samen, s, null, 0, { together: true });
  assert.equal(sg.groups(samen).length, 1, 'de standaard: alles in één groep');
  sg.followMissionGroups(samen, [{ id: '3|Rondje', label: 'Rondje', index: 3, deelnemers: [0], leider: 0 }], 1);
  assert.equal(sg.groups(samen).length, 1, 'één opdracht met kijkers splitst niets');
  sg.followMissionGroups(samen, [{ id: '3|Rondje', label: 'Rondje', index: 3, deelnemers: [0], leider: 0 }, { id: '5|Taxi', label: 'Taxi', index: 5, deelnemers: [1], leider: 1 }], 2);
  assert.equal(sg.groups(samen).length, 2, 'twee opdrachten tegelijk: twee verhalen');
  assert.equal(sg.groupOf(samen, 0).story.mission, '3|Rondje'); assert.equal(sg.groupOf(samen, 1).story.mission, '5|Taxi'); assert.ok(sg.sameGroup(samen, 1, 2));
  sg.followMissionGroups(samen, [], 3);
  assert.equal(sg.groups(samen).length, 1, 'na de opdrachten keert de losgemaakte groep terug (iedereen weer samen)');
  // een bewuste keuze blijft staan
  sg.followMissionGroups(samen, [{ id: '3|Rondje', deelnemers: [0], leider: 0 }, { id: '5|Taxi', deelnemers: [1], leider: 1 }], 4);
  sg.goOwn(samen, 2, 5); sg.followMissionGroups(samen, [], 6);
  assert.deepEqual(sg.groups(samen).map((g) => g.members.join()).sort(), ['0,1', '2'], 'de losgemaakte groep keert terug, wie bewust een eigen verhaal koos blijft alleen');
});

t('wie speelt wat: groepen, eigen verhaal en wie in een filmpje zit', () => {
  const reg = start(); sg.joinGroup(reg, 1, sg.groupIdOf(reg, 0));
  sg.setStory(reg, sg.groupIdOf(reg, 0), { mission: 'X', label: 'Rondje Martinitoren' }, 1); sg.setStory(reg, sg.groupIdOf(reg, 2), { mission: 'Z', label: 'Taxirit' }, 1);
  gs.startScene(reg, sg.groupIdOf(reg, 2), { id: 1 }, 2);
  const o = wieSpeeltWat({ rijen, registry: reg });
  assert.deepEqual(overzichtRegels(o), ['Anke, Bram: Rondje Martinitoren', 'Cor: eigen verhaal, Taxirit (in een filmpje)']);
  assert.equal(o.parallel, true); assert.equal(o.groepen[0].kop, 'Samen met Anke, Bram');
  assert.equal(wieSpeeltWat({ rijen, registry: sg.createRegistry() }).eigen.length, 3, 'wie nog in geen groep zit speelt zijn eigen verhaal');
  assert.equal(wieSpeeltWat({ rijen, groepen: [] }).eigen.length, 3, 'zonder registry zoals voorheen');
});


// ---- netwerk: een nagebootste hub met drie spelers
const hub = () => {
  const sent = [];
  return { sent, roster: alle.map((slot) => ({ slot, verbinding: 'ok' })), announce: (b, s) => { sent.push({ b, s }); return true; }, nameOf: (s) => rijen[s].naam };
};
t('netwerk: knooppunt houdt een kopie en stuurt alleen bij een wijziging; elke speler nodigt uit zonder hostrecht', () => {
  const w = {}, net = hub();
  assert.equal(nt.hostTick(w, net, 0), true); assert.equal(net.sent.filter((x) => x.b.k === 'vgroepen').length, 2, 'naar de gasten 1 en 2, niet naar zichzelf');
  net.sent.length = 0; assert.equal(nt.hostTick(w, net, 1), false); assert.equal(net.sent.length, 0, 'geen wijziging, geen verkeer');
  assert.equal(sg.groups(w.verhaalGroepen).length, 1, 'de standaard van een sessie: iedereen in één groep');
  assert.equal(nt.hostMessage(w, net, { k: 'vgvraag', a: 'eigen' }, 2, 1), true); assert.equal(sg.groups(w.verhaalGroepen).length, 2);
  // gast C (2) nodigt gast B (1) uit: de host voert uit maar beslist niets
  assert.equal(nt.hostMessage(w, net, { k: 'vgvraag', a: 'nodig', naar: 1 }, 2, 2), true);
  assert.deepEqual(net.sent.find((x) => x.b.k === 'vgnodig').s, 1);
  assert.equal(nt.hostMessage(w, net, { k: 'vgvraag', a: 'antwoord', ja: true, van: 2 }, 1, 3), true);
  assert.ok(sg.sameGroup(w.verhaalGroepen, 1, 2)); assert.ok(!sg.sameGroup(w.verhaalGroepen, 0, 1), 'B verliet de groep van A voor die van C');
  assert.equal(nt.hostMessage(w, net, { k: 'vgvraag', a: 'nodig', naar: 9 }, 2, 3), false, 'onbekende speler');
  assert.equal(nt.hostMessage(w, net, { k: 'vgvraag', a: 'eigen' }, 1, 4), true); assert.ok(sg.isSolo(w.verhaalGroepen, 1));
  // een gast leest het bericht en krijgt hetzelfde register
  const gast = {}; nt.hostTick(w, net, 5);
  const laatste = net.sent.filter((x) => x.b.k === 'vgroepen').pop().b;
  assert.equal(nt.readEvent(gast, JSON.parse(JSON.stringify(laatste))), true); assert.deepEqual(sg.snapshot(gast.verhaalGroepen), sg.snapshot(w.verhaalGroepen));
  assert.equal(nt.readEvent(gast, JSON.parse(JSON.stringify(laatste))), false, 'hetzelfde bericht twee keer verandert niets');
});
t('netwerk: wie wegvalt houdt zijn plek, wie vertrekt gaat eruit; de host kan wisselen zonder dat een groep het merkt', () => {
  const w = {}, net = hub(); nt.hostTick(w, net, 0);
  const reg = w.verhaalGroepen; const mg = [{ id: 'Y', label: 'Missie Y', index: 5, deelnemers: [1], leider: 1 }];
  nt.hostTick(w, net, 0.5, mg);
  net.roster[1].verbinding = 'lost'; nt.hostTick(w, net, 1, mg); assert.ok(sg.groupOf(reg, 1).away.includes(1)); assert.equal(sg.groupOf(reg, 1).story.mission, 'Y');
  net.roster[1].verbinding = 'ok'; nt.hostTick(w, net, 2, mg); assert.equal(sg.groupOf(reg, 1).away.length, 0);
  // de host (slot 0) valt weg; de momentopname gaat over een nieuwe host die de lijst heeft
  const mo = leesMomentopname(JSON.stringify(maakMomentopname({ groepen: sg.snapshot(reg), spelers: [], tijd: {}, wanted: {}, ver: {} })));
  assert.ok(mo && mo.groepen, 'de verhaalgroepen zitten in de momentopname');
  const nieuw = {}; assert.equal(nt.adoptSnapshot(nieuw, mo.groepen), true);
  const net2 = hub(); net2.roster = [{ slot: 1, verbinding: 'ok' }, { slot: 2, verbinding: 'ok' }];
  nt.hostTick(nieuw, net2, 10); nt.hostTick(nieuw, net2, 12);
  assert.equal(sg.groupOf(nieuw.verhaalGroepen, 1).story.mission, 'Y'); assert.equal(sg.groupOf(nieuw.verhaalGroepen, 1).story.step, 5);
  assert.equal(sg.groupOf(nieuw.verhaalGroepen, 0), null, 'de oude host staat niet meer in de lijst');
  assert.equal(maakMomentopname({ groepen: { v: 99 } }).groepen, null); assert.equal(maakMomentopname({}).groepen, null, 'een oude host heeft geen groepen');
});
t('scene: de netwerklaag stuurt alleen naar de groep van de speler die hem speelt (cutOntvangers)', () => {
  const reg = start(); sg.joinGroup(reg, 1, sg.groupIdOf(reg, 0));
  const w = { verhaalGroepen: reg }, n = { hub: { roster: { spelers: alle.map((slot) => ({ slot, verbinding: 'ok' })) } } };
  assert.deepEqual(cutOntvangers(w, n, 0), [0, 1]); assert.deepEqual(cutOntvangers(w, n, 1, 1), [0]); assert.deepEqual(cutOntvangers(w, n, 2), [2]);
  assert.equal(cutOntvangers({}, n, 0), null, 'zonder register: iedereen, zoals voorheen');
  sg.joinGroup(reg, 2, sg.groupIdOf(reg, 0)); assert.equal(cutOntvangers(w, n, 0), null, 'alles in één groep: ook iedereen');
});

console.log(`storygroups_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
