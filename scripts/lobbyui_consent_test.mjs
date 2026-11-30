// Samen spelen (#95): de uitnodiging maakt pas verbinding met openbare servers (STUN, brokers)
// nadat de speler akkoord is gegaan. Alle "netwerk" is hier een teller; er wordt niets echt
// verbonden. De WebSocket en RTCPeerConnection zijn dubbelgangers.
import assert from 'node:assert/strict';

const log = { ws: [], pc: [] };
globalThis.WebSocket = class { constructor(url) { log.ws.push(url); this.url = url; setTimeout(() => this.onerror && this.onerror(new Error('nep')), 0); } send() {} close() {} };
globalThis.RTCPeerConnection = class {
  constructor(cfg) { log.pc.push(cfg); this.localDescription = null; }
  createDataChannel() { return { close() {} }; }
  async createOffer() { return { type: 'offer', sdp: 'v=0' }; }
  async setLocalDescription() {}
  addEventListener() {} removeEventListener() {} close() {}
};
globalThis.window = globalThis;
globalThis.navigator ??= {};

const { mountLobby, koppelHandler } = await import('../game/js/lobbyui.js');
const { makeRoom, formatRoom } = await import('../game/js/net/sigcrypto.js');

let n = 0;
const t = async (name, f) => { await f(); n++; };
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function fakeRoot() {
  const r = { innerHTML: '', handlers: [], querySelector: () => null, contains: () => true, addEventListener(ev, f) { this.handlers.push(f); } };
  r.click = (act) => r.handlers.forEach((h) => h({ target: { closest: () => ({ dataset: { act } }) } }));
  // het vinkje "Niet meer vragen" (#526): een change zoals de browser hem geeft
  r.check = (aan) => r.handlers.forEach((h) => h({ target: { checked: aan, classList: { contains: (c) => c === 'coop-consent-vink' } } }));
  return r;
}
const hooks = (extra = {}) => ({ startHost: () => ({ roster: { max: 4, spelers: [] }, vrijePlekken: true }), addGuest() {}, startClient() {}, setMax: (m) => m, ...extra });

await t('geen WebSocket en geen RTCPeerConnection bij openen, kiezen en de route kiezen', async () => {
  const root = fakeRoot(); const lobby = mountLobby(root, hooks());
  root.click('kies-host'); root.click('route-kamer'); await tick();
  assert.equal(lobby.state().step, 'toestemming');
  assert.deepEqual([log.ws.length, log.pc.length], [0, 0], 'niets verstuurd voor het akkoord');
  assert.match(root.innerHTML, /STUN|server/i, 'de toestemmingstekst noemt de externe servers');
  lobby.close();
});
await t('terug uit het toestemmingsscherm: nog steeds niets verstuurd', async () => {
  const root = fakeRoot(); const lobby = mountLobby(root, hooks());
  root.click('kies-host'); root.click('route-kamer'); root.click('terug'); await tick();
  assert.deepEqual([log.ws.length, log.pc.length], [0, 0]);
  lobby.close();
});
await t('na akkoord gaat de signalering via de brokers en het STUN-pad van de configuratie', async () => {
  const root = fakeRoot(); const lobby = mountLobby(root, hooks());
  root.click('kies-host'); root.click('route-kamer'); root.click('akkoord'); await tick(60);
  assert.ok(log.ws.length > 0 || log.pc.length > 0, 'pas nu wordt er verbonden');
  for (const u of log.ws) assert.match(u, /^wss:\/\//, 'alleen versleutelde websockets');
  for (const c of log.pc) assert.ok(c.iceServers.every((s) => /^stun:/.test(s.urls)), 'alleen STUN, geen TURN-relay');
  lobby.close();
});
// (#526) één toestemming per sessie: de tweede route in dezelfde sessie komt niet meer op het scherm, maar er
// gaat ook niets naar buiten vóór die eerste toestemming. Dat is dezelfde eigenschap, in de nieuwe vorm.
await t('één toestemming per sessie: de tweede route vraagt niets meer en verstuurt nog steeds niets zonder akkoord (#526)', async () => {
  const w0 = log.ws.length, p0 = log.pc.length;
  const root = fakeRoot(); const lobby = mountLobby(root, hooks());
  root.click('kies-host'); await tick();
  assert.equal(lobby.state().step, 'methode');
  assert.deepEqual([log.ws.length, log.pc.length], [w0, p0], 'nog niets verstuurd');
  root.click('route-kamer'); await tick();
  assert.equal(lobby.state().step, 'toestemming');
  assert.equal(lobby.state().consented, false);
  assert.deepEqual([log.ws.length, log.pc.length], [w0, p0], 'de eerste route wacht op het akkoord');
  root.click('akkoord'); await tick(60);
  const na = log.ws.length + log.pc.length;
  assert.ok(na > w0 + p0, 'na het akkoord begint de eerste route');
  // terug naar het beginscherm en een tweede route in dezelfde sessie: geen scherm en geen wachttijd
  lobby.event({ t: 'verbreek' });
  root.click('kies-host'); root.click('route-direct'); await tick(80);
  assert.notEqual(lobby.state().step, 'toestemming', 'de tweede route vraagt het niet nog een keer');
  lobby.close();
});
await t('"Niet meer vragen" (#526): het vinkje plus akkoord bewaart de keuze op dit apparaat, en alleen dan', async () => {
  const geheugen = new Map();
  globalThis.localStorage = { getItem: (k) => (geheugen.has(k) ? geheugen.get(k) : null), setItem: (k, v) => geheugen.set(k, String(v)), removeItem: (k) => geheugen.delete(k) };
  const { getSettings, setSetting } = await import('../game/js/settings.js');
  // zonder vinkje: het scherm komt één keer per sessie en er wordt niets bewaard
  const r1 = fakeRoot(); const l1 = mountLobby(r1, hooks());
  r1.click('kies-host'); r1.click('route-kamer'); assert.match(r1.innerHTML, /coop-consent-vink/);
  assert.match(r1.innerHTML, /Niet meer vragen/);
  r1.click('akkoord'); await tick(40);
  assert.equal(getSettings().multiplayerConsentRemembered, false, 'zonder vinkje niets bewaard');
  l1.close();
  // met vinkje: de keuze gaat naar de gewone instellingen (gde-settings), pas na het akkoord
  const r2 = fakeRoot(); const l2 = mountLobby(r2, hooks());
  r2.click('kies-host'); r2.click('route-kamer');
  assert.equal(getSettings().multiplayerConsentRemembered, false, 'het vinkje alleen bewaart nog niets');
  r2.check(true); assert.equal(l2.state().consentRemember, true);
  r2.click('akkoord'); await tick(40);
  assert.equal(getSettings().multiplayerConsentRemembered, true, 'na het akkoord bewaard');
  assert.match(geheugen.get('gde-settings') || '', /multiplayerConsentRemembered/);
  l2.close();
  // een volgende sessie op dit apparaat slaat het scherm over en gaat meteen door, zonder iets te versturen vooraf
  setSetting('multiplayerConsentRemembered', true);
  const w0 = log.ws.length, p0 = log.pc.length;
  const r3 = fakeRoot(); const l3 = mountLobby(r3, hooks());
  assert.equal(l3.state().consentSaved, true, 'de lobby leest de keuze uit de gewone instellingen');
  r3.click('kies-host'); r3.click('route-kamer'); await tick(60);
  assert.notEqual(l3.state().step, 'toestemming', 'geen scherm meer op dit apparaat');
  assert.ok(log.ws.length + log.pc.length > w0 + p0, 'en de route begint, want de speler ging hier al eens akkoord');
  l3.close();
  setSetting('multiplayerConsentRemembered', false); // de test laat geen keuze achter
  delete globalThis.localStorage;
});
// (#526) Het toestemmingsgat: een scherm openen en weer sluiten is geen keuze. Alleen een expliciete
// "Akkoord"- of "Niet meer vragen"-keuze op dat scherm mag de opgeslagen toestemming zetten; een geweigerde
// of weggeklikte vraag laat de opslag ongemoeid (constitutie 4).
await t('toestemmingsgat (#526): openen en sluiten zonder keuze bewaart niets, akkoord en "Niet meer vragen" wel', async () => {
  const geheugen = new Map();
  globalThis.localStorage = { getItem: (k) => (geheugen.has(k) ? geheugen.get(k) : null), setItem: (k, v) => geheugen.set(k, String(v)), removeItem: (k) => geheugen.delete(k) };
  const { getSettings, setSetting } = await import('../game/js/settings.js');
  const schoon = () => { setSetting('multiplayerConsentRemembered', false); geheugen.delete('gde-settings'); };
  // het vinkje zoals de browser het toont: alleen aangevinkt als de getekende HTML het zegt
  const aangevinkt = (r) => /class="coop-consent-vink"[^>]*\schecked/.test(r.innerHTML);

  // (a) scherm openen en sluiten zonder keuze: niets opgeslagen, op elk van de drie schermen en met het vinkje aan
  for (const [scherm, stappen] of [['route', ['kies-host', 'route-kamer']], ['lijst', ['lijst']], ['test', ['diag']]]) {
    schoon();
    const r = fakeRoot(); const l = mountLobby(r, hooks());
    for (const s of stappen) { r.click(s); await tick(20); }
    assert.match(r.innerHTML, /coop-consent-vink/, `${scherm}: het vinkje staat op het scherm`);
    r.check(true); await tick(); // de speler vinkt aan...
    r.click(scherm === 'test' ? 'diag-terug' : scherm === 'lijst' ? 'lijst-terug' : 'terug'); await tick(30); // ...en annuleert
    assert.equal(getSettings().multiplayerConsentRemembered, false, `${scherm}: annuleren bewaart niets`);
    // en daarna in dezelfde lobby een andere weg naar het akkoord: het vinkje van het geannuleerde scherm is weg,
    // dus dat akkoord bewaart niets. Dit is het lek van #526: het vinkje van de lijst of de test hing aan het
    // toestemmingsscherm van een route, zonder dat de speler daar "Niet meer vragen" koos.
    r.click('kies-host'); r.click('route-kamer'); await tick(20);
    assert.equal(l.state().step, 'toestemming', `${scherm}: daarna komt de route weer op het toestemmingsscherm`);
    assert.equal(aangevinkt(r), false, `${scherm}: het vinkje van het geannuleerde scherm staat niet meer aan`);
    r.click('akkoord'); await tick(40);
    assert.equal(getSettings().multiplayerConsentRemembered, false, `${scherm}: akkoord zonder zelf aangevinkt te hebben bewaart niets`);
    l.close();
  }
  // (b) expliciet Akkoord met het vinkje: wel opgeslagen
  schoon();
  const rb = fakeRoot(); const lb = mountLobby(rb, hooks());
  rb.click('kies-host'); rb.click('route-kamer'); await tick(20);
  rb.check(true); await tick(); rb.click('akkoord'); await tick(40);
  assert.equal(getSettings().multiplayerConsentRemembered, true, 'akkoord met het vinkje bewaart de keuze');
  assert.match(geheugen.get('gde-settings') || '', /multiplayerConsentRemembered/);
  lb.close();
  // (c) expliciet "Niet meer vragen" via de lijst: bewaard, en de vraag komt niet terug
  schoon();
  const rc = fakeRoot(); const lc = mountLobby(rc, hooks());
  rc.click('lijst'); await tick(20); rc.check(true); await tick(); rc.click('lijst-go'); await tick(60);
  assert.equal(getSettings().multiplayerConsentRemembered, true, '"Niet meer vragen" op de lijst bewaart de keuze');
  assert.equal(lc.state().step, 'lijst');
  lc.close();
  const rd = fakeRoot(); const ld = mountLobby(rd, hooks());
  assert.equal(ld.state().consentSaved, true, 'een volgende sessie leest de keuze');
  rd.click('kies-host'); rd.click('route-kamer'); await tick(40);
  assert.notEqual(ld.state().step, 'toestemming', 'de vraag komt niet terug op dit apparaat');
  ld.close();
  setSetting('multiplayerConsentRemembered', false);
  delete globalThis.localStorage;
});
await t('wachtscherm van een gast: komt de verbinding van zelf terug, dan sluit het scherm (anders bleef het spel voor altijd op pauze)', async () => {
  const root = fakeRoot(); let hervat = 0;
  const session = { slot: 1, onstatus: null, onevent: null, welcome: null, rejected: null };
  const lobby = mountLobby(root, { resumed: () => { hervat++; }, disconnect() {} }, { start: 'verbroken', rol: 'gast', route: 'direct', session });
  assert.equal(typeof session.onstatus, 'function', 'het wachtscherm luistert naar de sessie');
  session.onstatus('lost'); assert.equal(lobby.state().step, 'verbroken'); assert.equal(hervat, 0);
  session.onstatus('ok'); assert.equal(hervat, 1, 'terug: het scherm sluit zich');
  lobby.close();
});
await t('Spel verlaten (IP-route): eerst afmelden bij de anderen, dan pas de poort en de verbinding sluiten', async () => {
  const order = [];
  const api = { host: async () => ({ ok: true, online: false, code: 'GDE2-127.0.0.1:41000-AAAAAAAA-0000', lanCode: '' }), join: async () => ({ ok: true }), send() {}, close() {}, setMax: (n) => n, stop: () => { order.push('poort dicht'); }, onEvent: () => () => {} };
  window.gdeDesktop = { coop: api };
  const root = fakeRoot(); const lobby = mountLobby(root, hooks({ disconnect: (a) => order.push('afmelden ' + a) }));
  root.click('kies-host'); root.click('route-direct'); root.click('akkoord'); await tick(60);
  root.click('verbreek'); await tick();
  delete window.gdeDesktop;
  assert.deepEqual(order, ['afmelden verbreek', 'poort dicht'], 'volgorde: ' + order.join(' > '));
  lobby.close();
});
await t('Verbinding testen: vóór "Test starten" geen verkeer; daarna een uitslag in gewone taal, een rapport zonder adressen en terug naar het scherm waar je was', async () => {
  const w0 = log.ws.length, p0 = log.pc.length;
  const root = fakeRoot(); const lobby = mountLobby(root, hooks(), { diagMs: 30 });
  root.click('kies-gast'); root.click('diag'); await tick();
  assert.equal(lobby.state().step, 'diag-vraag'); assert.match(root.innerHTML, /openbare servers/);
  assert.equal(log.ws.length, w0, 'geen WebSocket voor de toestemming'); assert.equal(log.pc.length, p0, 'geen RTCPeerConnection voor de toestemming');
  root.click('diag-terug'); assert.equal(lobby.state().step, 'gast-typt');
  root.click('diag'); root.click('diag-go'); await tick(150);
  assert.equal(lobby.state().step, 'diag-uit'); assert.ok(log.ws.length > w0, 'nu pas contact met de brokers');
  assert.match(root.innerHTML, /Servers voor de kamercode/); assert.match(root.innerHTML, /Foutrapport kopiëren/);
  let gekopieerd = '';
  Object.defineProperty(globalThis.navigator, 'clipboard', { value: { writeText: async (t) => { gekopieerd = t; } }, configurable: true });
  root.click('rapport'); await tick();
  assert.match(gekopieerd, /verbindingsrapport/); assert.ok(!/\d+\.\d+\.\d+\.\d+/.test(gekopieerd), 'geen IP-adressen in het rapport');
  root.click('diag-terug'); assert.equal(lobby.state().step, 'gast-typt');
  lobby.close();
});
await t('automatisch herstel (kamercode): de gast en de gastheer proberen het zelf opnieuw, zonder klik', async () => {
  const gast = mountLobby(fakeRoot(), hooks({ laatsteCode: formatRoom(makeRoom()) }), { start: 'verbroken', rol: 'gast', route: 'kamer', auto: { eerste: 15, tussen: 40, max: 3 } });
  const wGast0 = log.ws.length;
  assert.equal(gast.state().step, 'verbroken');
  await tick(120);
  assert.notEqual(gast.state().step, 'verbroken', 'de gast probeert zelf opnieuw te verbinden'); assert.ok(log.ws.length > wGast0, 'er is een nieuwe signalering gestart');
  gast.close();
  let nieuw = 0;
  const host = mountLobby(fakeRoot(), hooks({ startHost: () => { nieuw++; return { roster: { max: 4, spelers: [] }, vrijePlekken: true }; } }), { start: 'verbroken', rol: 'host', route: 'kamer', hub: { roster: { max: 4, spelers: [] }, vrijePlekken: true }, auto: { eerste: 15, tussen: 40, max: 3 } });
  await tick(120);
  assert.notEqual(host.state().step, 'verbroken', 'de gastheer zet zelf een nieuw aanbod klaar');
  host.close();
});
await t('automatisch herstel doet niets bij de IP-route (de code verandert dan) en stopt na sluiten', async () => {
  const gast = mountLobby(fakeRoot(), hooks({ laatsteCode: 'GDE2-127.0.0.1:41000-AAAAAAAA-0000' }), { start: 'verbroken', rol: 'gast', route: 'direct', auto: { eerste: 10, tussen: 20, max: 3 } });
  await tick(80); assert.equal(gast.state().step, 'verbroken'); gast.close();
  const g2 = mountLobby(fakeRoot(), hooks({ laatsteCode: formatRoom(makeRoom()) }), { start: 'verbroken', rol: 'gast', route: 'kamer', auto: { eerste: 60, tussen: 60, max: 3 } });
  g2.close(); await tick(120); assert.equal(g2.state().step, 'verbroken', 'na sluiten geen poging meer');
});
await t('opnieuw bewaken van dezelfde sessie (hervatten via de lijst) stapelt geen handlers: de statuswissel draait een keer (AI-review 30-11)', async () => {
  const sess = { onstatus: null }, eigen = {}, extern = [];
  const buitenste = (st) => extern.push(st);
  sess.onstatus = buitenste;
  const tel = { a: 0, b: 0, c: 0 };
  const a = (st) => { tel.a++; a.lobbyPrev && a.lobbyPrev(st); };
  const b = (st) => { tel.b++; b.lobbyPrev && b.lobbyPrev(st); };
  const k1 = koppelHandler(sess, 'onstatus', a, eigen); assert.equal(k1.prev, buitenste);
  const k2 = koppelHandler(sess, 'onstatus', b, eigen); assert.equal(k2.prev, buitenste, 'de oude handler van deze lobby valt weg; de externe blijft');
  sess.onstatus('ok');
  assert.deepEqual(tel, { a: 0, b: 1, c: 0 }, 'alleen de nieuwste handler van de lobby draait');
  assert.deepEqual(extern, ['ok'], 'de handler eronder krijgt de wissel precies een keer');
  // een andere lobby op dezelfde sessie hangt er gewoon bovenop
  const c = (st) => { tel.c++; c.lobbyPrev && c.lobbyPrev(st); };
  koppelHandler(sess, 'onstatus', c, {}); sess.onstatus('ok');
  assert.deepEqual(tel, { a: 0, b: 2, c: 1 }); assert.equal(extern.length, 2);
  k2.restore(); // de oude restore is een no-op omdat c bovenop hangt
  assert.equal(typeof sess.onstatus, 'function');
  const s2 = { onstatus: buitenste }; const x = koppelHandler(s2, 'onstatus', () => {}, eigen); x.restore();
  assert.equal(s2.onstatus, buitenste, 'sluiten zet de oorspronkelijke handler terug');
});
console.log(`lobbyui_consent_test: ${n}/${n} ok`);
process.exit(0); // timers van de signaler niet afwachten
