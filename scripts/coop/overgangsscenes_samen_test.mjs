// Samen spelen-testbank (22-11, epic Verhaal): een overgangsscene (storybridge.js, storybridgerun.js) is van wie het spel opende en speelt lokaal, nooit in een sessie en nooit bij
// een meespeler; een gast loopt daardoor niet vast in de scene van de host. Pure regels, plus de echte updatefunctie op werelden in een echte sessie (host en twee gasten over een
// geheugentransport): twee minuten rustig spelen laat geen enkele scene starten, geen vlag zetten, geen bericht tonen en geen gast pauzeren.
//   node scripts/coop/overgangsscenes_samen_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { installeerOpslag, startMem } from './netsessie.mjs';

installeerOpslag();
const SB = await import('../../game/js/storybridge.js');
const RUN = await import('../../game/js/storybridgerun.js');
const { STEPS, BRIDGES } = await import('../../game/js/storyarc.js');
const { setStoryData } = await import('../../game/js/storytext.js');
setStoryData(JSON.parse(fs.readFileSync(new URL('../../game/storydata/script.json', import.meta.url), 'utf8'))); // de verhaaldata is geladen, anders blokkeert 'verhaaldata nog niet geladen' elke scene

let n = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n   ')); process.exit(1); } };

// een rustige speler: alles wat een scene tegenhoudt staat uit; wat overblijft zijn de Samen-redenen
const rustig = { started: true, loading: false, client: false, session: false, openingDue: false, missionActive: false, cinematicActive: false, sinceCinematicS: null, pigeon: false, activity: false, respawn: false, wanted: 0, sinceDeathS: null, menuOpen: false, recapOpen: false, dataReady: true };

await t('de regels: een meespeler en wie in een sessie speelt krijgt nooit een overgangsscene; een rustige solospeler wel (de controle)', () => {
  assert.deepEqual(SB.bridgeBlockers(rustig), []);
  assert.equal(SB.bridgeMay(rustig), true, 'controle: solo en rustig mag');
  assert.deepEqual(SB.bridgeBlockers({ ...rustig, client: true }), ['meespeler']);
  assert.deepEqual(SB.bridgeBlockers({ ...rustig, session: true }), ['Samen spelen']);
  for (const via of SB.BRIDGE_VIAS) {
    const solo = SB.bridgeDecide({ via, blockers: SB.bridgeBlockers(rustig), calmS: 99, waitedS: 99, inVehicle: true });
    assert.equal(solo, 'speel', 'controle: ' + via + ' speelt solo');
    for (const s of [{ client: true }, { session: true }, { client: true, session: true }]) {
      for (const calmS of [0, 2.5, 600]) for (const waitedS of [0, 45, 6000]) for (const inVehicle of [false, true]) {
        assert.equal(SB.bridgeDecide({ via, blockers: SB.bridgeBlockers({ ...rustig, ...s }), calmS, waitedS, inVehicle }), 'wacht', `${via} ${JSON.stringify(s)} ${calmS}/${waitedS}/${inVehicle}`);
      }
    }
  }
});

await t('er zit nooit voortgang of netwerk in een scene: de bron raakt de sessie niet en het verhaal heeft aan de scene niets nodig', () => {
  const src = fs.readFileSync(new URL('../../game/js/storybridgerun.js', import.meta.url), 'utf8');
  assert.ok(!/coopScene|hub\.announce|sendEvent|coopHost|coopFigures|coopHold|\.money\s*[+-]?=/.test(src), 'storybridgerun.js stuurt niets over het net, pauzeert niemand en betaalt niets');
  assert.ok(/client: w\.coopRole === 'client'/.test(src) && /session: !!\(w\.coopNet && !w\.coopSolo\)/.test(src), 'de momentopname kent beide Samen-redenen');
  // elke scene hangt aan een missie en de volgende stap noemt het doel ook zelf (de scene is nooit nodig om door te kunnen)
  for (const b of BRIDGES) assert.equal(STEPS.find((s) => s.id === b.after).kind, 'mission', b.id);
});

await t('in een echte sessie (host en twee gasten) start er in twee minuten geen enkele scene, ook niet als het verhaal er een klaar heeft staan', async () => {
  const s = await startMem({ gasten: 2 });
  const [g1, g2] = s.gasten, hw = s.host;
  await s.step(3);
  // zonder game-started blokkeert 'spel nog niet gestart' al; we willen alleen de Samen-redenen testen
  document.body = { classList: { contains: (k) => k === 'game-started', add() {}, remove() {}, toggle() {} }, style: {}, appendChild() {} };
  if (document.getElementById('load-screen')) document.getElementById = () => null;
  const b = BRIDGES[0], na = STEPS.findIndex((x) => x.id === b.after);
  const view = () => ({ done: new Set(STEPS.slice(0, na + 1).map((x) => x.id)), flags: new Set(), currentId: STEPS[na + 1].id });
  assert.equal(SB.bridgeDue(view()).id, b.id, 'controle: het verhaal heeft deze scene klaar staan');
  const views = new Map([[hw, view()], [g1, view()], [g2, view()]]);
  for (const w of s.werelden) { w.health = 100; w.uiPaused = false; w.paused = false; w.wanted = 0; }
  const meldingen = (w) => w.messages.filter((m) => /slaat over/.test(m)).length;
  const druk = []; const hoger = (w) => !!w.coopHold || !!(w.coopScene && (w.coopScene.filmpje || w.coopScene.pauze));
  for (let i = 0; i < 240; i++) { // 240 x 0,5 s
    for (const w of s.werelden) { RUN.updateStoryBridge(0.5, w, views.get(w), () => false); if (RUN.bridgeActive()) druk.push(i); }
    await s.step(0.5);
    if (druk.length) break;
  }
  assert.deepEqual(druk, [], 'bridgeActive werd nooit waar');
  for (const w of s.werelden) { assert.equal(meldingen(w), 0, 'geen "slaat over"-melding'); assert.equal(views.get(w).flags.size, 0, 'geen vlag gezet: de scene is nog te zien'); assert.equal(hoger(w), false, 'niemand pauzeert of ziet een filmlaag'); }
  for (const g of [g1, g2]) assert.equal(g.coopRole, 'client', 'een gast blijft een gast: hij kijkt niet vast in de scene van de host');
  assert.ok(s.werelden.every((w) => (w.coopRoster || []).length === 3), 'iedereen blijft in de lijst');
  // een gast die alleen speelt (zonder sessie) krijgt hem wel: de controle dat de test niet leeg is
  const solo = { health: 100, wanted: 0, uiPaused: false, paused: false, messages: [], addMessage(m) { this.messages.push(m); }, player: { x: 0, y: 0, inVehicle: null }, pedestrians: [], money: 5 };
  const sv = view(); let gestart = false;
  try { for (let i = 0; i < 40 && !gestart; i++) { RUN.updateStoryBridge(0.5, solo, sv, () => false); gestart = RUN.bridgeActive() || sv.flags.size > 0 || solo.messages.some((m) => /slaat over/.test(m)); } } catch (e) { gestart = 'fout: ' + e.message; }
  assert.equal(gestart, true, 'controle: zonder sessie komt de scene wel op gang');
});

console.log(`overgangsscenes_samen_test: ${n}/3 ok`);
process.exit(0);
