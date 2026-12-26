// Samen spelen (#439): het spel overdragen, van begin tot eind zonder Electron. Dezelfde koppeling als in het spel (coopnet.js, hub, sessies,
// coophostwisselnet.js) op een nep-wereld per speler, over een geheugentransport. De route (kamer openen, bij een kamer aansluiten) is hier een
// register in het geheugen: wat voor echt internet nog nodig is (rtcroom met echte brokers en STUN) staat in docs/COOP-OVERDRAGEN.md.
//   node scripts/coop/hostwissel_test.mjs
import '../node3d.mjs';
import { zetInloop } from '../../game/js/jnvraag.js'; zetInloop(0); // J en N tellen meteen: deze test antwoordt direct na het openen (B058, INLOOP_MS geldt in het spel)
import assert from 'node:assert/strict';
const {createLink } = await import('../../game/js/net/memtransport.js');
const N = await import('../../game/js/coopnet.js');
const W = await import('../../game/js/coophostwisselnet.js');
const HW = await import('../../game/js/coophostwissel.js');
const {createWeatherState, stepWeather } = await import('../../game/js/weatherstate.js');
const {weerEvent } = await import('../../game/js/coopweer.js');

let n = 0;
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, calendar: { day: 3 }, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });
const tekstIn = (w, re) => w.messages.some((m) => re.test(m));

// één avond: de gastheer (Tammo, wereld 0) en drie gasten, met een register van kamers voor de overdracht
function avond({ gasten = 3, weigerKamer = [], snel = null, zelfde = false, geenKamerBereik = [] } = {}) {
  const links = [], kamers = new Map(), codes = {}; let teller = 0, opv = 0;
  const weer = createWeatherState(7); for (let i = 0; i < 40; i++) stepWeather(weer, 5);
  const hw = mkWorld({ money: 1234, clock: 17.5, wanted: 2, calendar: { day: 12 }, weatherState: weer, mission: { phase: 'active', label: 'Het Loket', index: 3, t: 41, deel: 2, timeLeft: 95 }, kapot: ['kliko@3', 'bord@9', 'stoel@14'] });
  N.startHost(hw, INFO, { seed: 5, max: 6 });
  const werelden = [hw], deps = [];
  const mkDeps = (w, i) => ({
    info: () => INFO,
    onCode: (code) => { codes[i] = code; }, // #983: de laatste code die deze speler bewaart
    verbind: async (kamer) => { if (geenKamerBereik.includes(i) && kamer.startsWith('KAMER')) throw new Error('niet te bereiken'); const k = kamers.get(kamer); if (!k) throw new Error('geen kamer'); const l = createLink({ latency: 0.04, jitter: 0.01, seed: 31 + links.length }); links.push(l); k.aanvaard(l.a); return l.b; },
    maakKamer: () => 'OPVOLGER' + (++opv), // de kamercodes van de opvolgers (overname bij wegvallen)
    opKamer: async ({ aanvaard, kamer: gewenst }) => { if (weigerKamer.includes(i)) throw new Error('niet bereikbaar'); const kamer = gewenst || 'KAMER' + (++teller); kamers.set(kamer, { aanvaard, door: i }); return { kamer, stop() { kamers.delete(kamer); } }; },
    wacht: () => Promise.resolve(), pogingen: 4, rand: () => 0.31,
    // de opdrachtstand (#452): de stage en de tijd gaan mee, net als de wereldhaken dat in het spel doen
    leesOpdracht: (wd) => (wd.mission && wd.mission.phase === 'active' ? { id: wd.mission.label, stap: wd.mission.index, deel: wd.mission.deel || 0, tijd: wd.mission.timeLeft, staat: wd.mission.phase, t: wd.mission.t } : null),
    zetOpdracht: (wd, o) => { wd.mission = { phase: o.staat, label: o.id, index: o.stap, t: o.t, deel: o.deel, timeLeft: o.tijd }; },
    leesKapot: (wd) => wd.kapot || [], zetKapot: (wd, ids) => { wd.kapot = ids.slice(); },
  });
  const maakGast = (i, wens) => {
    const link = createLink({ latency: snel === i ? 0.004 : 0.04, jitter: zelfde ? 0 : 0.015, seed: 11 + i * 7 }); links.push(link);
    N.addGuest(hw, link.a);
    const gw = mkWorld({ player: { x: 50 + i, y: 60, angle: 0, character: 'anita', vx: 0, vy: 0 }, money: 100 + i * 10, clock: 3 + i, calendar: { day: 7 }, wanted: 0 });
    N.startClient(gw, link.b, INFO, { wens });
    W.zetWisselDeps(gw, mkDeps(gw, i + 1)); werelden.push(gw); return gw;
  };
  W.zetWisselDeps(hw, mkDeps(hw, 0));
  for (let i = 0; i < gasten; i++) maakGast(i, i === 1 ? 'bram' : i === 2 ? 'lotte' : undefined);
  const tick = () => { for (const wd of werelden) { if (wd.coopNet || wd.coopWissel) N.tickCoopNet(wd, 1 / 60); wd.time += 1 / 60; } for (const l of links) l.advance(1 / 60); };
  const step = async (secs, voorwaarde) => { const k = Math.round(60 * secs); for (let i = 0; i < k; i++) { tick(); if (i % 3 === 0) await new Promise((r) => setImmediate(r)); if (voorwaarde && voorwaarde()) return true; } return !voorwaarde; };
  // wie het spel opende valt weg zonder afscheid (geen BYE): zijn verbindingen vallen stil en hij tikt niet meer; `ook` valt tegelijk weg
  const valWeg = (ook = []) => { for (const l of links) l.cut(); for (const w of [hw, ...ook]) { const i = werelden.indexOf(w); if (i >= 0) werelden.splice(i, 1); } };
  return { hw, werelden, gs: werelden.slice(1), links, kamers, codes, step, valWeg };
}
const rol = (w) => (w.coopNet ? w.coopNet.role : null);
const geen = (...ws) => ws.every((w) => !w.coopHold);
const alsHost = (w) => rol(w) === 'host' && w.coopNet.hub.sessions.size;

async function t(naam, f) { await f(); n++; }
const t0 = (naam, f) => { f(); n++; };

await t('overdracht aan gast 2: de nieuwe host draait de wereld, de anderen verbinden vanzelf, en geld, gezocht, tijd, weer en opdracht blijven kloppen', async () => {
  const s = avond({ gasten: 3 }); const [g1, g2, g3] = s.gs;
  await s.step(3);
  assert.equal(s.hw.coopRoster.length, 4, 'vier spelers');
  const weerVoor = JSON.stringify(weerEvent(s.hw.weatherState)), klokVoor = s.hw.clock;
  const geld = s.werelden.map((w) => w.money);
  const plekVoor = { x: g2.player.x, y: g2.player.y };
  const r = W.biedOver(s.hw, 2); assert.ok(r.ok, 'bieden lukt: ' + JSON.stringify(r));
  assert.ok(s.hw.coopHold, 'wie het spel opende staat stil tot het antwoord er is');
  await s.step(1.5, () => g2.coopWisselUi && g2.coopWisselUi.vraag);
  assert.match(g2.coopWisselUi.vraag.tekst, /wil het spel overdragen.*{J} = ja, {N} = nee/, 'de J/N-vraag staat bij de gekozen speler');
  assert.ok(!g1.coopWisselUi || !g1.coopWisselUi.vraag, 'alleen de gekozen speler krijgt de vraag');
  g2.input.s.add('j'); // J
  await s.step(2, () => g1.coopHold && g3.coopHold);
  assert.ok(g1.coopHold && g3.coopHold && /neemt het spel over/.test(g1.coopWisselUi.pauze.tekst), 'bij de anderen staat het spel stil met een melding');
  const klaar = await s.step(25, () => rol(g2) === 'host' && g1.coopNet && g1.coopNet.role === 'client' && g3.coopNet && g3.coopNet.role === 'client' && rol(s.hw) === 'client' && [g1, g3, s.hw].every((w) => w.coopNet.joined));
  assert.ok(klaar, `iedereen is verbonden met de nieuwe host: ${s.werelden.map(rol)}`);
  await s.step(4);
  // wie is wie: gast 2 draait de wereld, de anderen (en wie het spel opende) zijn gast bij hem
  assert.equal(rol(g2), 'host'); assert.equal(g2.coopRole, 'host'); assert.equal(alsHost(g2), 3, 'drie gasten bij de nieuwe host');
  for (const w of [s.hw, g1, g3]) { assert.equal(rol(w), 'client'); assert.equal(w.coopNet.session.status, 'ok', 'sessie ok'); }
  assert.equal(g2.coopNet.hub.roster.spelers.length, 4);
  assert.ok(geen(...s.werelden), 'de pauze is bij iedereen weer weg: ' + s.werelden.map((w) => w.coopHold));
  // niets is verloren
  assert.deepEqual(s.werelden.map((w) => w.money), geld, 'ieders geld is van zichzelf en blijft gelijk');
  assert.equal(g2.wanted, 0, 'gezocht is per speler (audit 13-12): de nieuwe host houdt zijn eigen niveau (0), niet de 2 van de oude host'); assert.ok(g2.coopOverdracht.klaar);
  assert.equal(g2.calendar.day, 12, 'dezelfde dag');
  assert.ok(Math.abs(g2.clock - klokVoor) < 1.5, `dezelfde tijd van de dag (${g2.clock} tegen ${klokVoor})`);
  assert.ok(Math.hypot(g2.player.x - plekVoor.x, g2.player.y - plekVoor.y) < 5, `de nieuwe host blijft staan, geen sprong (${g2.player.x},${g2.player.y} tegen ${plekVoor.x},${plekVoor.y})`);
  assert.deepEqual(g2.mission, { phase: 'active', label: 'Het Loket', index: 3, t: 41, deel: 2, timeLeft: 95 }, 'de lopende opdracht, op dezelfde stage en met de tijd die nog over was');
  assert.deepEqual(g2.kapot, ['kliko@3', 'bord@9', 'stoel@14'], 'kapotte objecten');
  const wv = weerEvent(g2.weatherState); assert.equal(JSON.stringify(wv), weerVoor, 'hetzelfde weer');
  // de anderen zien de wereld van de nieuwe host: gezocht en klok volgen hem
  await s.step(4);
  for (const w of [s.hw, g1, g3]) { const sm = w.coopNet.session.world(); assert.ok(sm, 'snapshot'); assert.equal(sm.shared.wanted, 0, 'gezocht bij de gast: ' + w.coopNet.role); }
  assert.ok(tekstIn(g2, /overgenomen/), 'melding bij de nieuwe host'); assert.ok(g2.coopWisselUi.einde);
  // beloningen lopen nu via de nieuwe host naar ieders eigen portemonnee
  const slotVanOud = s.hw.coopNet.session.slot; assert.ok(slotVanOud >= 1, 'wie het spel opende heeft een plek als gast');
  const vooraf = s.hw.money; N.payGuest(g2, 50, slotVanOud); await s.step(1);
  assert.equal(s.hw.money, vooraf + 50, 'wie het spel eerst opende krijgt zijn beloning via de nieuwe host');
  // de wereld van de nieuwe host draait: de klok loopt door voor de nieuwe gasten
  const k0 = s.hw.coopNet.klok.last && s.hw.coopNet.klok.last.t; await s.step(3);
  assert.ok(s.hw.coopNet.klok.last.t > k0, 'de klok van de nieuwe host komt aan');
});

await t('#983: na een hostwissel bewaart elke gast de kamer van de nieuwe host als laatste code (hervatten zonder lijstbron)', async () => {
  const s = avond({ gasten: 2 }); const [g1, g2] = s.gs; await s.step(2);
  assert.ok(W.biedOver(s.hw, 1).ok); await s.step(1.5, () => g1.coopWisselUi && g1.coopWisselUi.vraag); g1.input.s.add('j');
  assert.ok(await s.step(25, () => rol(g1) === 'host' && rol(s.hw) === 'client' && s.hw.coopNet.joined && g2.coopNet && g2.coopNet.joined), 'overdracht klaar');
  assert.ok(/^KAMER\d+$/.test(s.codes[0]), 'de oude host bewaart de kamer van de nieuwe host: ' + s.codes[0]);
  assert.equal(s.codes[2], s.codes[0], 'de andere gast bewaart dezelfde kamer');
  assert.equal(g2.coopNet.code, s.codes[2], 'de sessie kent de code ook zelf');
  assert.equal(s.codes[1], undefined, 'de nieuwe host zelf hoeft niets te bewaren');
});

await t('overdracht kan twee keer achter elkaar (en weer terug)', async () => {
  const s = avond({ gasten: 2 }); const [g1, g2] = s.gs; await s.step(2);
  W.biedOver(s.hw, 1); await s.step(1.5, () => g1.coopWisselUi && g1.coopWisselUi.vraag); g1.input.s.add('j');
  assert.ok(await s.step(25, () => rol(g1) === 'host' && rol(s.hw) === 'client' && s.hw.coopNet.joined && g2.coopNet && g2.coopNet.joined), 'eerste overdracht');
  await s.step(3);
  const slotOud = s.hw.coopNet.session.slot;
  assert.ok(W.biedOver(g1, slotOud).ok, 'nu draagt de nieuwe host het weer over'); // wie eerst het spel had krijgt het terug
  await s.step(1.5, () => s.hw.coopWisselUi && s.hw.coopWisselUi.vraag); s.hw.input.s.add('j');
  assert.ok(await s.step(30, () => rol(s.hw) === 'host' && rol(g1) === 'client' && g1.coopNet.joined && g2.coopNet && g2.coopNet.joined), 'terug: ' + s.werelden.map(rol));
  assert.ok(geen(...s.werelden));
});

await t('geweigerd (N): wie het spel opende blijft host, niemand verliest iets en de pauze gaat weg', async () => {
  const s = avond({ gasten: 3 }); const [g1, g2] = s.gs; await s.step(3);
  const hub = s.hw.coopNet.hub;
  W.biedOver(s.hw, 2); await s.step(1.5, () => g2.coopWisselUi && g2.coopWisselUi.vraag);
  g2.input.s.add('n'); await s.step(3);
  assert.equal(rol(s.hw), 'host'); assert.equal(s.hw.coopNet.hub, hub, 'dezelfde hub'); assert.equal(hub.sessions.size, 3, 'alle gasten zijn er nog');
  assert.ok(geen(...s.werelden), 'geen pauze meer'); assert.equal(rol(g2), 'client');
  assert.ok(tekstIn(s.hw, /Jij houdt het spel/), 'melding bij wie het spel opende'); assert.ok(tekstIn(g2, /niet overgenomen/));
  assert.equal(s.hw.money, 1234); assert.equal(s.hw.wanted, 2);
  // opnieuw proberen kan gewoon
  assert.ok(W.biedOver(s.hw, 2).ok, 'daarna kan het opnieuw');
  await s.step(1.5, () => g2.coopWisselUi.vraag); g2.input.s.add('j');
  assert.ok(await s.step(25, () => rol(g2) === 'host' && rol(s.hw) === 'client' && s.hw.coopNet.joined), 'de tweede poging lukt');
});

await t('geen antwoord binnen 20 s: de overdracht mislukt en wie het spel opende blijft host', async () => {
  const s = avond({ gasten: 3 }); const g2 = s.gs[1]; await s.step(3);
  W.biedOver(s.hw, 2); await s.step(25);
  assert.equal(rol(s.hw), 'host'); assert.equal(s.hw.coopNet.hub.sessions.size, 3); assert.ok(geen(...s.werelden));
  assert.ok(tekstIn(s.hw, /duurde te lang/), 'time-out gemeld'); assert.ok(!g2.coopWisselUi.vraag, 'de vraag is weg');
  assert.equal(rol(g2), 'client'); assert.equal(g2.coopNet.session.status, 'ok');
});

await t('de nieuwe host is niet bereikbaar (kamer openen mislukt): de oude host blijft host, de rest gaat verder', async () => {
  const s = avond({ gasten: 3, weigerKamer: [2] }); const [g1, g2, g3] = s.gs; await s.step(3);
  W.biedOver(s.hw, 2); await s.step(1.5, () => g2.coopWisselUi && g2.coopWisselUi.vraag); g2.input.s.add('j');
  await s.step(8);
  assert.equal(rol(s.hw), 'host'); assert.equal(s.hw.coopNet.hub.sessions.size, 3); assert.ok(geen(...s.werelden), 'pauze weg: ' + s.werelden.map((w) => w.coopHold));
  assert.ok(tekstIn(s.hw, /niet bereikbaar/), 'melding bij wie het spel opende'); assert.ok(tekstIn(g2, /kunnen jou niet bereiken/));
  for (const w of [g1, g2, g3]) assert.equal(w.coopNet.session.status, 'ok', 'iedereen speelt door');
  assert.ok(tekstIn(g1, /Het spel gaat door/) || !g1.coopWisselUi.pauze, 'de rest hoort dat het doorgaat');
});

await t('de gekozen speler valt weg tijdens de overdracht: de oude host blijft host en de rest verder', async () => {
  const s = avond({ gasten: 3 }); const [g1, g2] = s.gs; await s.step(3);
  W.biedOver(s.hw, 2); await s.step(1.5, () => g2.coopWisselUi && g2.coopWisselUi.vraag); g2.input.s.add('j');
  await s.step(0.15); // pauze staat aan
  s.links[1].cut(); // de verbinding van gast 2 valt weg (de volgorde van links: gast 0, 1, 2)
  await s.step(25, () => !s.hw.coopHold && !(s.hw.coopWissel.oud && s.hw.coopWissel.oud.bezig));
  await s.step(1); assert.equal(rol(s.hw), 'host'); assert.ok(geen(s.hw, g1), 'de pauze is weg bij de anderen'); assert.ok(tekstIn(s.hw, /Jij houdt het spel/));
  assert.equal(g1.coopNet.session.status === 'ok' || g1.coopNet.session.status === 'lag', true);
});

await t('een speler in een voertuig of een filmpje: de overdracht wordt niet gestart', async () => {
  const s = avond({ gasten: 2 }); await s.step(2);
  s.hw.player.inVehicle = { x: 0, y: 0 };
  assert.equal(W.biedOver(s.hw, 1).ok, false); assert.ok(tekstIn(s.hw, /Stap eerst uit/)); s.hw.player.inVehicle = null;
  s.hw.coopNet.sceneNu = { filmpje: true };
  assert.equal(W.biedOver(s.hw, 1).ok, false); assert.ok(tekstIn(s.hw, /filmpje/)); s.hw.coopNet.sceneNu = { filmpje: false, pauze: true, regel: null, keuze: null };
  assert.equal(W.kanOverdragen(s.hw, 1).ok, true, 'de eigen pauze (de knop staat in het pauzemenu) houdt het overdragen niet tegen'); s.hw.coopNet.sceneNu = null;
  assert.equal(W.biedOver(s.hw, 0).ok, false, 'niet aan jezelf'); assert.equal(W.biedOver(s.hw, 9).ok, false, 'niet aan een onbekende plek');
  assert.equal(W.biedOver(s.gs[0], 0).ok, false, 'alleen wie het spel opende');
  assert.ok(!s.hw.coopHold && !s.hw.coopWissel.oud);
});

// 22-11 (Samen-sweep): hostwissel midden in een wedstrijd, bijbaan of filmpje
await t('midden in een race, wedstrijd of score: de overdracht wacht tot het voorbij is (de staat gaat niet mee in de momentopname)', async () => {
  const s = avond({ gasten: 1 }); await s.step(2);
  for (const veld of ['r', 'sc', 'lv']) {
    s.hw.coopNet.wed = { u: null, r: null, sc: null, lv: null, [veld]: { loopt: true } };
    const k = W.kanOverdragen(s.hw, 1);
    assert.equal(k.ok, false, 'wed.' + veld); assert.match(k.tekst, /wedstrijd voorbij/);
    assert.equal(W.biedOver(s.hw, 1).ok, false); assert.ok(tekstIn(s.hw, /wedstrijd voorbij/));
  }
  s.hw.coopNet.wed = { u: null, r: null, sc: null, lv: null };
  assert.equal(W.kanOverdragen(s.hw, 1).ok, true, 'zonder lopende wedstrijd kan het weer');
  assert.ok(!s.hw.coopHold && !s.hw.coopWissel.oud, 'niets is blijven hangen');
});
await t('overdracht met een lopende bijbaan: hij stopt netjes met een melding, geld en voortgang blijven van de speler', async () => {
  const s = avond({ gasten: 1 }); await s.step(2);
  const [g1] = s.gs; const geld = s.werelden.map((w) => w.money);
  s.hw.sideJob = { active: true }; // wie het spel opende doet een bijbaan als de overdracht begint
  assert.ok(W.biedOver(s.hw, 1).ok);
  await s.step(1.5, () => g1.coopWisselUi && g1.coopWisselUi.vraag); g1.input.s.add('j');
  const klaar = await s.step(25, () => rol(g1) === 'host' && rol(s.hw) === 'client' && s.hw.coopNet.joined);
  assert.ok(klaar, 'de wissel is gelukt');
  assert.ok(tekstIn(s.hw, /bijbaan is gestopt, want het spel wisselt van speler/), 'de oude host hoort waarom de baan stopt');
  assert.ok(!s.hw.messages.some((m) => /Je geld en je voortgang blijven van jezelf/.test(m) && /opdracht van de vorige/.test(m)), 'geen verwarring met de opdrachttekst');
  assert.deepEqual(s.werelden.map((w) => w.money), geld, 'geld ongewijzigd');
});
await t('een gast met een bijbaan van de groep: bij de overname na een wegvallende host stopt de baan met een melding', async () => {
  const s = avond({ gasten: 2 }); await s.step(2);
  const [g1, g2] = s.gs;
  g1.coopBijbaanGast = { id: 'taxi', deelt: true };
  s.valWeg();
  const ok = await s.step(30, () => (rol(g1) === 'host' || rol(g2) === 'host') && [g1, g2].every((w) => w.coopNet && w.coopNet.joined !== false));
  assert.ok(ok, 'een van de gasten neemt het over');
  assert.ok(tekstIn(g1, /bijbaan is gestopt, want het spel wisselt van speler/), 'de baan van de groep stopt hardop, niet stil');
});

// ---- variant 2: overname bij wegvallen
const gastRol = (w) => (w.coopNet ? w.coopNet.role : 'eigen');
// plekken worden toegewezen in de volgorde van aankomst, dus de gast met de snelste lijn is plek 1: zoek de wereld bij een plek
const opSlot = (s, slot) => s.gs.find((w) => w.coopNet && w.coopNet.session.slot === slot);
const verbondenMet = (g, host) => g.coopNet && g.coopNet.role === 'client' && g.coopNet.joined && host.coopNet && host.coopNet.role === 'host' && host.coopNet.hub.sessions.size > 0;

await t('de host valt weg met 3 gasten: de gast met de beste verbinding neemt het over, de anderen verbinden vanzelf en de wereld klopt', async () => {
  const s = avond({ gasten: 3, snel: 2 }); const [g1, g2, g3] = s.gs; // de derde gast heeft de snelste lijn
  await s.step(14); // een herstelmomentopname met gemeten pings is onderweg geweest
  assert.ok(g1.coopWissel.herstel && g1.coopWissel.herstel.laatst, 'de gasten hebben een herstelmomentopname');
  const rang1 = g1.coopWissel.herstel.laatst.rang.map((r) => r.slot);
  assert.equal(rang1[0], g3.coopNet.session.slot, 'de beste verbinding (laagste ping) eerst: ' + JSON.stringify(g1.coopWissel.herstel.laatst.rang));
  const klokVoor = g1.clock; s.valWeg();
  await s.step(8);
  assert.ok(!g1.coopWissel.val && gastRol(g1) === 'client', 'voor 12 s stilte blijft iedereen wachten');
  assert.ok(await s.step(40, () => rol(g3) === 'host' && verbondenMet(g1, g3) && verbondenMet(g2, g3)), 'de beste verbinding is host en de anderen zijn bij hem: ' + s.werelden.map(gastRol));
  await s.step(4);
  assert.equal(alsHost(g3), 2, 'twee gasten bij de nieuwe host'); assert.equal(g3.coopNet.hub.roster.spelers.length, 3);
  assert.ok(tekstIn(g1, /Wie het spel opende is weggevallen\. .* neemt het over/), 'melding bij de gasten: ' + g1.messages.join(' | '));
  assert.ok(tekstIn(g3, /Jij neemt het over/) && tekstIn(g1, /overgenomen\. Je speelt weer mee/), 'meldingen');
  assert.ok(geen(g1, g2, g3), 'geen pauze meer: ' + [g1, g2, g3].map((w) => w.coopHold));
  assert.equal(s.kamers.size, 1, 'precies één opvolger opende een kamer'); assert.equal([...s.kamers.values()][0].door, 3);
  // de wereld van wie het spel opende staat bij de nieuwe host
  assert.equal(g3.calendar.day, 12, 'dezelfde dag'); assert.equal(g3.wanted, 0, 'sterren zijn per speler (audit 13-12): de nieuwe host erft die van de weggevallen host niet');
  assert.ok(Math.abs(g3.clock - klokVoor) < 25, 'de klok loopt door vanaf de laatste stand (' + g3.clock + ' tegen ' + klokVoor + ')');
  assert.deepEqual(g3.mission, { phase: 'active', label: 'Het Loket', index: 3, t: 41, deel: 2, timeLeft: 95 }, 'de lopende opdracht is hervat, op dezelfde stage'); assert.deepEqual(g3.kapot, ['kliko@3', 'bord@9', 'stoel@14'], 'kapotte objecten');
  assert.equal(g3.coopOverdracht.spelers.length, 4, 'de spelerslijst van de momentopname'); assert.ok(g3.coopOverdracht.klaar);
  assert.equal(g1.money, 100, 'ieders eigen geld blijft'); assert.equal(g3.money, 120);
  // het spel loopt echt: snapshots van de nieuwe host, en hij zorgt zelf weer voor een herstelmomentopname
  for (const w of [g1, g2]) { const sm = w.coopNet.session.world(); assert.ok(sm, 'snapshot'); assert.equal(sm.shared.wanted, 0); }
  await s.step(14); assert.ok(g1.coopWissel.herstel.laatst && g1.coopWissel.herstel.net === g1.coopNet, 'de nieuwe host stuurt zelf weer herstelmomentopnames'); assert.ok(g3.coopWissel.hostHerstel.stuurde >= 2);
});

await t('de host stopt zelf netjes (BYE): geen overname, iedereen speelt weer in zijn eigen spel', async () => {
  const s = avond({ gasten: 2 }); const [g1, g2] = s.gs; await s.step(14);
  N.stopCoopNet(s.hw); await s.step(25);
  assert.ok(!g1.coopWissel.val && !g2.coopWissel.val, 'geen overname'); assert.equal(g1.coopNet, null); assert.equal(g2.coopNet, null);
  assert.equal(s.kamers.size, 0, 'er is geen kamer geopend'); assert.ok(tekstIn(g1, /heeft het spel gestopt/));
});

await t('twee kandidaten tegelijk met even goede verbindingen: de lijst beslist, er is één host en één kamer', async () => {
  const s = avond({ gasten: 3, zelfde: true }); const [g1, g2, g3] = s.gs; await s.step(14);
  const r = [g1, g2, g3].map((g) => JSON.stringify(g.coopWissel.herstel.laatst.rang.map((x) => x.slot)));
  assert.equal(new Set(r).size, 1, 'alle gasten hebben dezelfde lijst: ' + r);
  s.valWeg();
  const bij = (a, b, c) => verbondenMet(a, c) && verbondenMet(b, c);
  assert.ok(await s.step(60, () => bij(g2, g3, g1) || bij(g1, g3, g2) || bij(g1, g2, g3)), 'iedereen zit bij één host: ' + s.werelden.map(gastRol));
  await s.step(5);
  assert.equal(s.kamers.size, 1, 'maar één kamer: ' + [...s.kamers.values()].map((k) => k.door));
  assert.equal(s.werelden.filter((w) => rol(w) === 'host').length, 1, 'precies één host');
});

await t('mislukte overname: de eerste opvolger kan zijn kamer niet openen, de volgende neemt het na een beurt over', async () => {
  const s = avond({ gasten: 3, snel: 0, weigerKamer: [1] }); const [g1, g2, g3] = s.gs; await s.step(14); // g1 (wereld 1) is de beste opvolger maar kan geen kamer openen
  const rang = g2.coopWissel.herstel.laatst.rang.map((r) => r.slot);
  assert.equal(rang[0], g1.coopNet.session.slot); const tweede = opSlot(s, rang[1]), derde = opSlot(s, rang[2]);
  s.valWeg();
  assert.ok(await s.step(100, () => rol(tweede) === 'host' && verbondenMet(g1, tweede) && verbondenMet(derde, tweede)), 'de tweede opvolger is host en ook de eerste sluit aan: ' + s.werelden.map(gastRol));
  assert.equal([...s.kamers.values()].length, 1); assert.equal([...s.kamers.values()][0].door, s.gs.indexOf(tweede) + 1);
  assert.ok(tekstIn(g1, /overgenomen\. Je speelt weer mee/), 'melding bij wie het eerst zou overnemen'); assert.ok(geen(g1, g2, g3));
});

await t('een gast valt tegelijk met de host weg (en was de beste opvolger): de volgende neemt het over', async () => {
  const s = avond({ gasten: 3, snel: 0 }); const [g1, g2, g3] = s.gs; await s.step(14);
  const rang = g2.coopWissel.herstel.laatst.rang.map((r) => r.slot); assert.equal(rang[0], g1.coopNet.session.slot);
  const tweede = opSlot(s, rang[1]), derde = opSlot(s, rang[2]);
  s.valWeg([g1]); // de beste opvolger verdwijnt met de host
  assert.ok(await s.step(100, () => rol(tweede) === 'host' && verbondenMet(derde, tweede)), 'de volgende opvolger neemt het over: ' + s.werelden.map(gastRol));
  await s.step(3); assert.equal(tweede.coopNet.hub.sessions.size, 1, 'alleen wie er nog is'); assert.ok(geen(tweede, derde));
});

await t('niemand kan het overnemen: iedereen speelt weer in zijn eigen spel met een melding en zonder pauze', async () => {
  const s = avond({ gasten: 2, weigerKamer: [1, 2] }); const [g1, g2] = s.gs; await s.step(14);
  s.valWeg();
  assert.ok(await s.step(140, () => tekstIn(g1, /niemand kon het overnemen/) && tekstIn(g2, /niemand kon het overnemen/)), 'afgerond');
  assert.equal(g1.coopNet, null); assert.equal(g2.coopNet, null); assert.equal(s.kamers.size, 0); assert.ok(geen(g1, g2) && !g1.coopWissel.val); assert.equal(g1.coopRole, null);
});

await t('zonder gasten staat het herstel uit, met gasten blijft het binnen het bandbreedtebudget', async () => {
  const s0 = avond({ gasten: 0 }); await s0.step(25);
  assert.ok(!s0.hw.coopWissel.hostHerstel || s0.hw.coopWissel.hostHerstel.stuurde === 0, 'geen herstel zonder gasten');
  const s = avond({ gasten: 3 }); await s.step(35);
  const hh = s.hw.coopWissel.hostHerstel; assert.ok(hh.stuurde >= 4, 'er is herstel gestuurd: ' + hh.stuurde);
  const perGastPerS = hh.bytes / 3 / 35; assert.ok(perGastPerS < 1200, `binnen het budget: ${Math.round(perGastPerS)} tekens per gast per seconde`);
  s.hw.coopNet.route = 'direct'; const v0 = hh.stuurde; await s.step(25); assert.equal(hh.stuurde, v0, 'alleen met een kamercode');
});

await t('terugval: wie het spel opende kan niet aansluiten bij de nieuwe host, dus neemt hij het weer over en de nieuwe host stopt zijn hub', async () => {
  const s = avond({ gasten: 3, geenKamerBereik: [0] }); const [g1, g2, g3] = s.gs; await s.step(3);
  assert.ok(W.biedOver(s.hw, 2).ok); await s.step(1.5, () => g2.coopWisselUi && g2.coopWisselUi.vraag); g2.input.s.add('j');
  assert.ok(await s.step(15, () => rol(g2) === 'host'), 'de nieuwe host draait eerst');
  assert.ok(await s.step(200, () => rol(s.hw) === 'host' && s.hw.coopNet.hub.sessions.size === 3 && [g1, g2, g3].every((g) => verbondenMet(g, s.hw))), 'de oude host heeft het weer en iedereen is bij hem: ' + s.werelden.map(gastRol));
  await s.step(5);
  assert.ok(tekstIn(s.hw, /Jij houdt het spel weer/), 'melding bij wie het spel opende: ' + s.hw.messages.join(' | ')); assert.ok(geen(...s.werelden), 'geen pauze: ' + s.werelden.map((w) => w.coopHold));
  assert.equal(s.kamers.size, 1, 'alleen de terugvalkamer staat open: ' + [...s.kamers.keys()]); assert.ok([...s.kamers.keys()][0].startsWith('OPVOLGER'));
  assert.equal(g2.coopNet.role, 'client', 'de nieuwe host stopte zijn hub en sluit als gast aan'); assert.equal(s.hw.money, 1234); assert.equal(s.hw.wanted, 2);
  assert.ok(g1.coopNet.session.world(), 'de wereld loopt weer');
});

await t('terugval: ook de anderen kunnen de nieuwe host niet bereiken, ze komen bij wie het spel opende terecht', async () => {
  const s = avond({ gasten: 3, geenKamerBereik: [0, 1, 3] }); const [g1, g2, g3] = s.gs; await s.step(3);
  W.biedOver(s.hw, 2); await s.step(1.5, () => g2.coopWisselUi && g2.coopWisselUi.vraag); g2.input.s.add('j');
  assert.ok(await s.step(15, () => rol(g2) === 'host'), 'de nieuwe host draait eerst');
  assert.ok(await s.step(200, () => rol(s.hw) === 'host' && s.hw.coopNet.hub.sessions.size === 3 && [g1, g2, g3].every((g) => verbondenMet(g, s.hw))), 'iedereen bij wie het spel opende: ' + s.werelden.map(gastRol));
  await s.step(5); assert.ok(geen(...s.werelden), JSON.stringify(s.werelden.map((w) => [w.coopHold, !!w.coopWissel.pauze, !!w.coopWissel.val, w.coopWissel.hold, gastRol(w)])));
});

await t('als wie het spel opende wel aansluit, blijft de nieuwe host host en is er geen terugval', async () => {
  const s = avond({ gasten: 2 }); const [g1, g2] = s.gs; await s.step(3);
  W.biedOver(s.hw, 1); await s.step(1.5, () => g1.coopWisselUi && g1.coopWisselUi.vraag); g1.input.s.add('j');
  assert.ok(await s.step(25, () => rol(g1) === 'host' && verbondenMet(s.hw, g1) && verbondenMet(g2, g1)));
  await s.step(60); assert.equal(rol(g1), 'host'); assert.equal(g1.coopNet.hub.sessions.size, 2); assert.ok(!g1.coopWissel.aansluit, 'de wachttijd is voorbij'); assert.ok(geen(...s.werelden), JSON.stringify(s.werelden.map((w) => [w.coopHold, !!w.coopWissel.pauze, !!w.coopWissel.val, w.coopWissel.hold])));
});

await t('een gast die host wordt blijft op zijn eigen plek staan (de momentopname is niet zijn plek)', async () => {
  const { pasMomentopnameToe } = W;
  const { maakMomentopname } = await import('../../game/js/coophostwissel.js');
  const mom = maakMomentopname({ tijd: { dag: 12, uur: 17.5 }, spelers: [{ slot: 0, x: 0, y: 0 }, { slot: 2, x: 52, y: 60 }] });
  const plekken = []; const d = { zetPlek: (_w, x, y) => plekken.push([x, y]) };
  const a = mkWorld({ player: { x: 52, y: 60, angle: 0 }, calendar: { day: 1 }, police: {} });
  const ua = pasMomentopnameToe(a, mom, d, { slot: 2, eigenPlek: true, eigenKlokWeer: true });
  assert.equal(a.player.x, 52); assert.equal(a.player.y, 60); assert.equal(ua.plek, 'geen'); assert.equal(plekken.length, 0, 'eigen plek: niet verplaatst');
  const b = mkWorld({ player: { x: 0, y: 0, angle: 0 }, calendar: { day: 1 }, police: {} });
  const ub = pasMomentopnameToe(b, mom, d, { slot: 2, eigenKlokWeer: true });
  assert.deepEqual(plekken, [[52, 60]], 'zonder eigen plek komt hij op zijn plek uit de momentopname'); assert.equal(ub.plek, 'bron');
  const c = mkWorld({ player: { x: 52.5, y: 60.4, angle: 0 }, calendar: { day: 1 }, police: {} });
  const uc = pasMomentopnameToe(c, mom, d, { slot: 2, eigenKlokWeer: true });
  assert.equal(uc.plek, 'eigen'); assert.equal(plekken.length, 1, 'binnen 2 m: geen laadsprong');
});

await t('F3i: met één gast komt de BYE van de oude host vóór de bevestiging van hw-draait; de gast wordt toch host en de oude host sluit bij hem aan', async () => {
  const s = avond({ gasten: 1 }); const [g1] = s.gs; await s.step(2);
  assert.ok(W.biedOver(s.hw, 1).ok); await s.step(1.5, () => g1.coopWisselUi && g1.coopWisselUi.vraag); g1.input.s.add('j');
  assert.ok(await s.step(15, () => g1.coopWissel && g1.coopWissel.overname && g1.coopWissel.overname.fase === 'draait'), 'de gast opende zijn kamer');
  g1.coopNet.session.status = 'verbroken'; // de oude host verliet zijn hub: in de testbank (route kamer, 1 gast) kwam die BYE eerst
  assert.ok(await s.step(25, () => rol(g1) === 'host' && rol(s.hw) === 'client' && s.hw.coopNet.joined), `de wissel lukt met twee spelers: ${rol(s.hw)} / ${rol(g1)}`);
  assert.ok(!g1.messages.some((m) => /heeft het spel gestopt/.test(m)), 'geen melding dat het spel gestopt is');
  assert.ok(tekstIn(g1, /overgenomen/), 'de nieuwe host hoort dat hij het spel heeft');
});

await t("F3i: de oude host zegt iedereen 'weg' (spel gestopt) zodra hij zijn hub verlaat; wie het spel overneemt wordt daardoor toch host", async () => {
  const s = avond({ gasten: 1 }); const [g1] = s.gs; await s.step(2);
  assert.ok(W.biedOver(s.hw, 1).ok); await s.step(1.5, () => g1.coopWisselUi && g1.coopWisselUi.vraag); g1.input.s.add('j');
  assert.ok(await s.step(15, () => g1.coopWissel && g1.coopWissel.overname && g1.coopWissel.overname.fase === 'draait'), 'de gast opende zijn kamer');
  s.hw.coopNet.hub.announce({ k: 'weg', reden: 'spel gestopt' }, 1); // in de testbank (route kamer, 1 gast) kwam dit bericht vóór de eigen wissel
  assert.ok(await s.step(25, () => rol(g1) === 'host' && rol(s.hw) === 'client' && s.hw.coopNet.joined), `de wissel lukt: ${rol(s.hw)} / ${rol(g1)}`);
  assert.ok(!g1.messages.some((m) => /gestopt|verwijderd/.test(m)), 'geen melding dat het spel gestopt is: ' + g1.messages.slice(-3).join(' | '));
});

await t('#1566: een gast vraagt de host het spel over te dragen; de host krijgt een melding en beslist zelf, niets gaat vanzelf over', async () => {
  const s = avond({ gasten: 2 }); const [g1] = s.gs;
  await s.step(3);
  assert.equal(W.vraagOverdracht(s.hw).ok, false, 'de host zelf hoeft niet te vragen');
  const r = W.vraagOverdracht(g1); assert.ok(r.ok, 'de gast kan vragen');
  assert.ok(tekstIn(g1, /gevraagd het spel aan jou over te dragen/), 'de gast hoort dat de vraag weg is');
  assert.ok(await s.step(3, () => tekstIn(s.hw, /vraagt of jij het spel wilt overdragen/)), 'de host krijgt de vraag: ' + s.hw.messages.slice(-3).join(' | '));
  assert.equal(rol(s.hw), 'host', 'de host blijft host zolang hij niets kiest');
  assert.ok(!s.hw.coopHold && !g1.coopHold, 'niemand staat stil');
  const aantal = s.hw.messages.length; W.vraagOverdracht(g1); await s.step(1);
  assert.equal(s.hw.messages.length, aantal, 'een tweede vraag direct erna geeft geen tweede melding');
});

// ---- #1569 (ADR 0069): de host is niet onaantastbaar: een stemming tegen hem is een hostwissel naar de volgende speler en daarna is hij uit de sessie
await t('host weggestemd met 3 spelers: de twee gasten stemmen, de beste verbinding wordt host, de oude host speelt weer solo met zijn eigen geld', async () => {
  const s = avond({ gasten: 2, snel: 1 }); const [g1, g2] = s.gs;
  await s.step(14);
  const geldVoor = s.hw.money, eerste = g1.coopWissel.herstel.laatst.rang[0].slot;
  assert.equal(N.kickVoorstel(g1, 0), true, 'een gast mag de host voorstellen');
  await s.step(1);
  assert.ok(!s.hw.coopStem, 'de host is het doel en stemt niet mee');
  assert.ok(!g1.coopStem, 'de voorsteller telt als ja'); // #1701: voorsteller en een overige zijn 1-1, bij gelijk wint de voorsteller: de uitslag staat meteen vast
  assert.ok(await s.step(40, () => (rol(g1) === 'host' || rol(g2) === 'host') && geen(g1, g2)), 'een gast is host geworden: ' + [g1, g2].map(gastRol));
  await s.step(6);
  const nieuw = [g1, g2].find((w) => rol(w) === 'host'), ander = [g1, g2].find((w) => w !== nieuw);
  assert.equal(nieuw.coopNet.session ? 0 : nieuw.coopNet.hub.sessions.size, 1, 'de ander is bij de nieuwe host');
  assert.equal(nieuw.coopNet.hub.roster.spelers.length, 2, 'de nieuwe sessie heeft twee spelers; de oude host zit er niet in');
  assert.equal(gastRol(ander), 'client'); assert.ok(verbondenMet(ander, nieuw));
  assert.equal(s.hw.coopNet, null, 'de oude host heeft geen sessie meer'); assert.ok(tekstIn(s.hw, /je bent uit deze sessie gezet en het spel gaat verder zonder jou/), s.hw.messages.join(' | '));
  assert.equal(s.hw.money, geldVoor, 'hij verliest niets'); assert.equal(s.hw.coop.local, true, 'hij speelt weer in zijn eigen spel');
  assert.ok(tekstIn(g1, /weggestemd/) || tekstIn(g2, /weggestemd/), 'de gasten horen waarom'); assert.ok(eerste >= 1);
});
await t('host weggestemd met 2 spelers: de gast beslist alleen en neemt het spel over', async () => {
  const s = avond({ gasten: 1 }); const [g1] = s.gs;
  await s.step(14);
  { const nn = s.hw.coopNet; nn.hubTijd = 1000; for (const k of Object.keys(nn.sindsTijd || {})) nn.sindsTijd[k] = 0; } // twee spelers mogen elkaar pas na twee minuten wegstemmen (audit 13-12)
  assert.equal(N.kickVoorstel(g1, 0), true);
  assert.ok(await s.step(40, () => rol(g1) === 'host' && geen(g1)), 'de gast is host: ' + gastRol(g1));
  await s.step(3);
  assert.equal(s.hw.coopNet, null, 'de oude host is uit de sessie'); assert.ok(tekstIn(s.hw, /uit deze sessie gezet/));
  assert.equal(g1.coopNet.hub.roster.spelers.length, 1, 'de nieuwe host speelt nu zelf (de oude host zit er niet meer in)');
});
await t('een lopende stemming tegen een gast en dan valt de host weg (hostwissel-keten): de stemming verdwijnt, niemand wordt verwijderd, de nieuwe host begint schoon en kan zelf een voorstel krijgen', async () => {
  const s = avond({ gasten: 3, snel: 2 }); const [g1, g2, g3] = s.gs;
  await s.step(14);
  assert.equal(N.kickVoorstel(s.hw, 3), true); await s.step(0.5);
  assert.ok(s.hw.coopNet.kick, 'de stemming loopt'); assert.ok(g1.coopStem && g1.coopStem.soort === 'kick');
  s.valWeg(); // de host valt midden in de stemming hard weg
  assert.ok(await s.step(60, () => rol(g3) === 'host' && verbondenMet(g1, g3) && verbondenMet(g2, g3)), 'de snelste verbinding is host: ' + s.werelden.map(gastRol));
  await s.step(2);
  assert.ok(!g3.coopNet.kick, 'de nieuwe host begint zonder stemming'); assert.equal(g3.coopNet.hub.roster.spelers.length, 3, 'niemand is verwijderd');
  assert.equal(N.hostStem(g3, true), false, 'een late stem op het oude voorstel doet niets');
  g1.coopStem = null; // de oude kaart van gast 1 is verlopen of weg; een nieuwe stemming werkt gewoon (de cooldown begint na een hostwissel leeg)
  assert.equal(N.kickVoorstel(g3, 2), true); await s.step(0.5);
  await s.step(2); assert.equal(g3.coopNet.hub.roster.spelers.length, 2, 'bij de nieuwe host slaagt een nieuwe stemming meteen (1-1, de voorsteller wint, #1701)');
});
await t('tijdens een kickstemming kan het spel niet worden overgedragen; slaagt de stemming tegen de host, dan vallen de gasten niet uit de sessie', async () => {
  const s = avond({ gasten: 3 }); await s.step(14);
  const [g1, g2, g3] = [1, 2, 3].map((k) => opSlot(s, k));
  assert.equal(N.kickVoorstel(g3, 0), true); await s.step(0.5);
  const r = W.biedOver(s.hw, 1);
  assert.equal(r.ok, false); assert.match(r.tekst, /stemming/);
  g2.input.s.add('j'); // de tweede stem: meerderheid tegen de host
  assert.ok(await s.step(40, () => rol(g1) === 'host' && verbondenMet(g2, g1) && verbondenMet(g3, g1)), 'de volgende speler neemt het over: ' + [g1, g2, g3].map(gastRol));
  assert.ok(!tekstIn(g1, /geen opvolger bereikbaar/));
});
await t('tijdens een overdracht begint er geen kickstemming: ook met een trage kamer blijft wie het overneemt in de sessie', async () => {
  const s = avond({ gasten: 3 }); await s.step(14);
  const [g1, g2, g3] = [1, 2, 3].map((k) => opSlot(s, k));
  let open; const dicht = new Promise((r) => { open = r; });
  const deps = g1.coopWissel.deps, opKamer = deps.opKamer; deps.opKamer = async (o) => { await dicht; return opKamer(o); }; // in het echt duurt een kamer openen seconden
  assert.equal(W.biedOver(s.hw, 1).ok, true);
  await s.step(1.5, () => g1.coopWisselUi && g1.coopWisselUi.vraag); assert.equal(W.antwoordVraag(g1, true), true);
  assert.ok(await s.step(5, () => g1.coopWissel.overname), 'de nieuwe host is zijn kamer aan het openen');
  N.kickVoorstel(g3, 0); await s.step(0.5);
  assert.ok(!s.hw.coopNet.kick, 'geen stemming tijdens de overdracht'); assert.ok(tekstIn(g3, /net overgedragen/));
  open();
  assert.ok(await s.step(40, () => rol(g1) === 'host' && [s.hw, g2, g3].every((w) => verbondenMet(w, g1))), 'overdracht klaar: ' + s.werelden.map(gastRol));
  assert.equal(g1.coopNet.hub.roster.spelers.length, 4, 'niemand is verwijderd');
});

// audit toestandsmachines 13-12, nr. 8: het aanbod loopt nog en de sessie stopt. Het wachtscherm en de pauze mogen niet blijven staan
await t('een aanbod dat loopt terwijl de sessie stopt laat niets achter: geen wachtscherm, geen pauze, en alleen verder spelen mag weer', async () => {
  const s = avond({ gasten: 2 }); const [g1] = s.gs; await s.step(2);
  assert.ok(W.biedOver(s.hw, 1).ok); await s.step(1.5, () => g1.coopWisselUi && g1.coopWisselUi.vraag);
  assert.equal(s.hw.coopHold, true, 'tijdens het aanbod staat het spel van de aanbieder stil');
  assert.equal(HW.wisselBezig(s.hw.coopWissel), true);
  N.stopCoopNet(s.hw); await s.step(2);
  assert.equal(s.hw.coopNet, null);
  assert.ok(!s.hw.coopHold, 'het wachtscherm is weg');
  assert.ok(!(s.hw.coopWissel && s.hw.coopWissel.pauze), 'de pauze van de overdracht is weg');
  assert.equal(HW.wisselBezig(s.hw.coopWissel), false, 'geen overdracht meer bezig: het spel start weer alleen (coopsolo.js, main.js)');
  await s.step(3);
  assert.ok(!g1.coopHold && !(g1.coopWisselUi && g1.coopWisselUi.vraag), 'de gevraagde speler houdt geen vraag en geen stilstand over');
  assert.equal(HW.wisselBezig(g1.coopWissel), false);
});
t0('wisselBezig: een leeg of afgerond wisselobject telt niet als een lopende overdracht (het hield het alleen-spelen tegen)', () => {
  assert.equal(HW.wisselBezig(null), false); assert.equal(HW.wisselBezig({}), false); assert.equal(HW.wisselBezig({ nu: 12, oud: { bezig: false }, nieuw: null }), false);
  for (const w of [{ oud: { bezig: true } }, { nieuw: { bezig: true } }, { oudKlaar: {} }, { verbindt: true }, { val: {} }, { aansluit: {} }, { pauze: { tot: 9 } }, { overname: {} }]) assert.equal(HW.wisselBezig(w), true, JSON.stringify(w));
});

console.log(`hostwissel_test: ${n}/32 ok`);
process.exit(0);
