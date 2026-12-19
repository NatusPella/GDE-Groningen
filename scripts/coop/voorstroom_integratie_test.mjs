// Samen spelen (#1709, #1711): de hele keten als pure simulatie, zonder DOM, Electron of echte brokers (net/memtransport.js):
// Hosten -> een gast joint terwijl de host nog laadt -> iedereen klaar en Spel starten -> laden (voortgang per speler) -> de wereld van de host
// neemt dezelfde hub over -> de gast gaat met zijn eigen sessie mee -> de opening begint voor beiden, pas als de gast geladen heeft.
// Plus: opening overslaan per speler, de host valt weg tijdens het laden (terug met een melding), late join na de start.
//   node scripts/coop/voorstroom_integratie_test.mjs
import assert from 'node:assert/strict';
import { createLink, makeRng } from '../../game/js/net/memtransport.js';
import { maakVoorStroom } from '../../game/js/multiplayerprelobbyflow.js';
import { FASE } from '../../game/js/multiplayerprelobby.js';
import { laadBlokkade, geladenEvent, openingVoorIedereenOver, LAAD_REDEN } from '../../game/js/multiplayerloadsync.js';
import { openingBlockers, groepInSpel } from '../../game/js/openingstart.js';

let n = 0, fails = 0;
const t = async (naam, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.stack || e.message).split('\n').slice(0, 7).join('\n  ')); } };
const INFO = { game: 'gde', proto: 2, version: 'x', tiles: '-', story: 'nieuw' };
const rustig = { started: true, client: false, dataReady: true, sinceCinematicS: 99 };

function opzet() {
  let klok = 0;
  const host = maakVoorStroom({ info: INFO, naam: 'Anne', nu: () => klok, rand: makeRng(3) });
  const hubUitzicht = host.hooks.startHost('kamer', () => {}); // zoals lobbyui.js bij Hosten
  const gasten = [], links = [];
  const join = (naam = 'Bram', seed = 30 + gasten.length) => {
    const l = createLink({ latency: 0.03, seed }); host.hooks.addGuest(l.a);
    const g = maakVoorStroom({ info: INFO, naam, nu: () => klok, rand: makeRng(seed) });
    g.hooks.startClient(l.b, 'kamer', undefined); gasten.push(g); links.push(l); return g;
  };
  const wereld = { hubTicks: false, events: [] }; // de wereld van de host na de overdracht
  const stap = (sec, dt = 1 / 30) => {
    for (let i = 0; i < sec / dt; i++) {
      klok += dt; host.tick(dt);
      if (wereld.hubTicks) hubUitzicht.tick(dt); // na de overdracht tikt de wereld de hub, niet meer de stroom
      for (const g of gasten) g.tick(dt);
      for (const l of links) l.advance(dt);
    }
  };
  return { host, hub: hubUitzicht, gasten, links, join, stap, wereld, klok: () => klok };
}

await t('Hosten maakt meteen een sessie zonder wereld; een gast joint terwijl de host nog laadt en ziet de lijst', async () => {
  const r = opzet();
  assert.equal(r.host.rol(), 'host'); assert.equal(r.host.fase(), FASE.WACHT); assert.equal(r.hub.openbaar, null, 'standaard privé');
  r.host.meldVoortgang(35); // de host is nog aan het laden
  const g = r.join('Bram'); r.stap(2);
  assert.equal(g.st.gast.ses.status, 'ok'); assert.equal(g.staat().spelers.length, 2);
  assert.equal(r.host.staat().spelers.find((s) => s.slot === 0).pct, 35);
});
await t('Spel starten door een gast: het laden begint voor iedereen, de beloften lossen op, "wachten op" verschijnt en verdwijnt', async () => {
  const r = opzet(); const g = r.join('Bram'); r.stap(2);
  let aanvang = null; r.host.gestart.then((v) => { aanvang = v; });
  g.hooks.vraagStart(); r.stap(1); // een gast vraagt te starten: de host hoeft niets te doen, behalve klaar te zijn
  assert.equal(r.host.fase(), FASE.WACHT, 'de host is nog niet klaar');
  r.host.hooks.startSpel(); r.stap(1);
  assert.equal(r.host.fase(), FASE.LADEN); assert.equal(g.fase(), FASE.LADEN);
  assert.equal(await Promise.race([r.host.gestart, g.gestart]), true);
  g.meldVoortgang(40); r.stap(1);
  assert.match(r.host.staat().wachtRegel, /Bram \(40%\)/);
  g.meldVoortgang(100); g.bootKlaar(); r.host.bootKlaar(); r.stap(1);
  assert.equal(r.host.staat().spelers.find((s) => s.slot === 1).pct, 100);
});
await t('de volledige keten: overdracht aan de wereld, de gast gaat met dezelfde sessie mee, de opening begint voor beiden pas als de gast geladen heeft', async () => {
  const r = opzet(); const g = r.join('Bram'); r.stap(2);
  r.host.hooks.startSpel(); g.hooks.vraagStart(); r.stap(1);
  assert.equal(r.host.fase(), FASE.LADEN);
  // de host is eerst klaar met laden en neemt zijn hub mee naar de wereld (startHost met voorHub)
  r.host.bootKlaar();
  const sessieId = r.hub.id; const joinsInWereld = []; let laadSync = null;
  const hubBinnen = r.host.neemOverHost((o) => {
    laadSync = o.laadSync;
    const echt = { applyInput() {}, snapshot: () => ({ players: [], shared: { money: 0, wanted: 0, clock: 0 }, mission: { stage: 0, state: 'none', present: 0 }, entities: [] }), fullState: () => ({}) };
    o.hub.neemOver({ sim: echt, onJoin: (s) => joinsInWereld.push(s), onEvent: (slot, b) => { if (b && (b.k === 'geladen' || b.k === 'laadvoortgang')) laadSync.ontvang(slot, b); if (b && b.k === 'wereld') o.hub.bevestigWereld(slot); } });
    o.hub.meldBestaandeGasten(); r.wereld.hubTicks = true; return o.hub;
  });
  assert.equal(hubBinnen, r.hub, 'dezelfde hub'); assert.equal(hubBinnen.id, sessieId, 'dezelfde sessie'); assert.deepEqual(joinsInWereld, [], 'de gast laadt nog: zijn figuur komt pas als hij in zijn wereld staat (#1719)');
  r.stap(1);
  assert.equal(g.fase(), FASE.SPELEN, 'de gast hoort dat de sessie speelt');
  assert.equal(g.kanOvernemenGast(), false, 'maar zijn eigen wereld is nog niet gebouwd: hij valt niet in een half geladen wereld');
  // de opening van de host wil nu beginnen, maar de gast laadt nog
  const roster = () => hubBinnen.roster.spelers.map((s) => ({ slot: s.slot, naam: s.slot ? 'Bram' : 'Anne', verbinding: s.verbinding }));
  const bl = () => openingBlockers({ ...rustig, groep: groepInSpel({ coopNet: { role: 'host', hub: hubBinnen } }, { startSamen: true }), laden: laadBlokkade(laadSync, roster(), r.klok()).blockers.length > 0 });
  assert.deepEqual(bl(), [LAAD_REDEN], 'de host wacht op de gast');
  r.stap(5); assert.deepEqual(bl(), [LAAD_REDEN]);
  // de gast bouwt zijn wereld, gaat met dezelfde sessie de wereld in (startClient met voorSessie) en meldt geladen als zijn tegel er is
  g.bootKlaar(); assert.equal(g.kanOvernemenGast(), true);
  const ses = g.st.gast.ses, tok = ses.token, slot = ses.slot;
  const ontvangen = []; let gebruikte = null;
  g.neemOverGast((o) => { gebruikte = o; assert.equal(o.session, ses); ses.onevent = (b) => ontvangen.push([r.klok(), b]); });
  r.stap(1); assert.deepEqual(joinsInWereld, [1], 'na zijn bevestiging krijgt hij zijn figuur, één keer');
  assert.equal(gebruikte.token, tok); assert.equal(gebruikte.slot, slot); assert.equal(ses.status, 'ok'); assert.ok(ses.joined, 'geen nieuwe kennismaking nodig');
  r.stap(2); assert.deepEqual(bl(), [LAAD_REDEN], 'wereld gebouwd, maar zijn tegels zijn er nog niet');
  ses.sendEvent(geladenEvent()); r.stap(1);
  assert.deepEqual(bl(), [], 'nu begint de opening: voor de host...');
  const tStart = r.klok(); hubBinnen.announce({ k: 'scene', id: 'opening', i: 0 }); r.stap(1);
  const sc = ontvangen.find(([, b]) => b.k === 'scene');
  assert.ok(sc, '...en de gast krijgt dezelfde scène, nadat hij zelf geladen had'); assert.ok(sc[0] >= tStart);
  assert.equal(hubBinnen.roster.spelers.length, 2, 'geen tweede plek');
});
await t('de wachttijd is begrensd: een gast die niet klaar komt houdt de opening na 25 s niet meer tegen', async () => {
  const r = opzet(); const g = r.join('Bram'); r.stap(2);
  r.host.hooks.startSpel(); g.hooks.vraagStart(); r.stap(1); r.host.bootKlaar();
  let ls = null; r.host.neemOverHost((o) => { ls = o.laadSync; r.wereld.hubTicks = true; return o.hub; });
  const rl = r.hub.roster.spelers.map((s) => ({ slot: s.slot, naam: 'x', verbinding: s.verbinding }));
  assert.equal(laadBlokkade(ls, rl, 0).blockers.length, 1); assert.equal(laadBlokkade(ls, rl, 24).blockers.length, 1); assert.equal(laadBlokkade(ls, rl, 25).blockers.length, 0);
});
await t('opening overslaan per speler: de gast die overslaat wordt niet afgewacht; de host speelt hem niet pas als iedereen overslaat', async () => {
  const r = opzet(); const g = r.join('Bram'); r.stap(2);
  g.zetOpeningOverslaan(true); r.stap(1);
  assert.equal(g.openingOverslaan(), true); assert.equal(r.host.openingOverslaan(), false);
  assert.equal(r.host.staat().spelers.find((s) => s.slot === 1).openingOverslaan, true);
  r.host.hooks.startSpel(); g.hooks.vraagStart(); r.stap(1); r.host.bootKlaar();
  let ls = null; r.host.neemOverHost((o) => { ls = o.laadSync; r.wereld.hubTicks = true; return o.hub; });
  const rl = r.hub.roster.spelers.map((s) => ({ slot: s.slot, naam: 'x', verbinding: s.verbinding }));
  assert.deepEqual(laadBlokkade(ls, rl, 0).blockers, [], 'wie de opening overslaat wordt niet afgewacht');
  assert.equal(openingVoorIedereenOver(ls, rl), false, 'de host wil hem zien: hij speelt');
  r.host.zetOpeningOverslaan(true);
});
await t('opening overslaan door iedereen (host en gast): de opening speelt voor niemand', async () => {
  const r = opzet(); const g = r.join('Bram'); r.stap(2);
  g.zetOpeningOverslaan(true); r.host.zetOpeningOverslaan(true); r.stap(1);
  r.host.hooks.startSpel(); g.hooks.vraagStart(); r.stap(1); r.host.bootKlaar();
  let ls = null; r.host.neemOverHost((o) => { ls = o.laadSync; return o.hub; });
  const rl = r.hub.roster.spelers.map((s) => ({ slot: s.slot, naam: 'x', verbinding: s.verbinding }));
  assert.equal(openingVoorIedereenOver(ls, rl), true);
});
await t('de host valt weg tijdens het laden: de gast krijgt een duidelijke melding en gaat terug (gestart = false)', async () => {
  const r = opzet(); const g = r.join('Bram'); r.stap(2);
  r.host.hooks.startSpel(); g.hooks.vraagStart(); r.stap(1);
  assert.equal(g.fase(), FASE.LADEN);
  r.links[0].cut(); r.stap(26, 1 / 10);
  assert.ok(g.st.verloren && /wie het spel opende is weggevallen/.test(g.st.verloren), 'melding: ' + g.st.verloren); assert.equal(g.actief(), false);
});
await t('de host stopt zelf tijdens het laden: de gast hoort de reden en gaat meteen terug', async () => {
  const r = opzet(); const g = r.join('Bram'); r.stap(2);
  let uitkomst = 'open'; g.gestart.then((v) => { uitkomst = v; });
  r.host.stop('Anne stopte de sessie.'); r.stap(2);
  assert.equal(g.st.verloren, 'Anne stopte de sessie.'); assert.equal(await g.gestart, false); assert.equal(uitkomst, false);
});
await t('late join na de start: een nieuwe speler komt binnen in een spelende sessie, wordt niet afgewacht en neemt dezelfde sessie over', async () => {
  const r = opzet(); const a = r.join('Bram'); r.stap(2);
  r.host.hooks.startSpel(); a.hooks.vraagStart(); r.stap(1); r.host.bootKlaar();
  let ls = null; r.host.neemOverHost((o) => { ls = o.laadSync; o.hub.neemOver({ sim: { applyInput() {}, snapshot: () => ({ players: [], shared: { money: 0, wanted: 0, clock: 0 }, mission: { stage: 0, state: 'none', present: 0 }, entities: [] }), fullState: () => ({}) } }); r.wereld.hubTicks = true; return o.hub; });
  const rl0 = () => r.hub.roster.spelers.map((s) => ({ slot: s.slot, naam: 'x', verbinding: s.verbinding }));
  laadBlokkade(ls, rl0(), r.klok()); // de gezamenlijke wachttijd loopt
  const laat = r.join('Cas'); r.stap(3);
  assert.equal(laat.st.gast.ses.status, 'ok'); assert.equal(laat.fase(), FASE.SPELEN);
  const bl = laadBlokkade(ls, rl0(), r.klok() + 1);
  assert.ok(!bl.stand.wachtOp.some((w) => w.slot === 2), 'de late speler houdt niets tegen');
});
console.log(`voorstroom_integratie_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
