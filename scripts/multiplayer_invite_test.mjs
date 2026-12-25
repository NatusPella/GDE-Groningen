// Uitnodigingslinks, desktop-deeplinks (gde://) en auto-join:
//   node scripts/multiplayer_invite_test.mjs
// Dekt: FLAGS.kamer + clearKamerParam, buildInviteLink (web/desktop, geen IP/GDE2),
// classifyInput URL-herkenning, Serverbrowser lange URL-invoer, launchPlan & askLaunchChoice
// (met/zonder naam en toestemming, ongeldige link, verlopen kamer, testmodus/benchmark),
// lobbyui kopieer-link, en desktop/deeplink.cjs strenge URI-validatie.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

// Mock globals without touching real storage or network
const netLog = { ws: 0, pc: 0, fetch: 0 };
globalThis.WebSocket = class { constructor() { netLog.ws++; } send() {} close() {} };
globalThis.RTCPeerConnection = class { constructor() { netLog.pc++; } };
globalThis.fetch = () => { netLog.fetch++; return Promise.reject(new Error('nep')); };
globalThis.window = globalThis;
const opslag = new Map();
globalThis.localStorage = {
  getItem: (k) => (k === 'gde-settings' && opslag.has(k) ? opslag.get(k) : null),
  setItem: (k, v) => { if (k !== 'gde-settings') throw new Error(`test schreef naar ${k}`); opslag.set(k, String(v)); },
  removeItem: (k) => opslag.delete(k),
};
globalThis.document = { addEventListener() {}, removeEventListener() {}, hidden: false, body: null, head: null, activeElement: null };

// Simulate ?kamer=K3J9D-8F2MN at startup before importing devflags.js
let currentLocation = { origin: 'https://natuspella.github.io', pathname: '/GDE-Groningen/', search: '?kamer=K3J9D-8F2MN&stil=0', hash: '#top' };
globalThis.location = currentLocation;

const { FLAGS, FLAG_DOCS, clearKamerParam } = await import('../game/js/devflags.js');
const { buildInviteLink, classifyInput, createLobby, reduce, view, ROLES, ROUTES } = await import('../game/js/lobby.js');
const { createBrowser, reduceBrowser, leesCode } = await import('../game/js/serverbrowser.js');
const S = await import('../game/js/settings.js');
const C = await import('../game/js/onlineconsent.js');
const K = await import('../game/js/launchchoice.js');
const KUI = await import('../game/js/launchchoiceui.js');
const { mountLobby } = await import('../game/js/lobbyui.js');
const { wizardHtml } = await import('../game/js/multiplayerwizardui.js');
const { createWizard } = await import('../game/js/multiplayerwizard.js');
const deeplink = require('../desktop/deeplink.cjs');

let n = 0;
const t = async (naam, fn) => {
  try { await fn(); n++; } catch (e) { e.message = `${naam}: ${e.message}`; throw e; }
};

const zetProfiel = (naam, meedoen, keuze = null) => {
  S.setSetting('onlineNaam', naam);
  S.setSetting('onlineMeedoen', meedoen);
  S.setSetting('startKeuze', keuze);
};

// --- 1. FLAGS.kamer & clearKamerParam ----------------------------------------
await t('FLAGS.kamer leest ?kamer= eenmalig bij opstarten en staat in FLAG_DOCS', () => {
  assert.equal(FLAGS.kamer, 'K3J9D-8F2MN');
  assert.ok(typeof FLAG_DOCS.kamer === 'string' && FLAG_DOCS.kamer.length > 10);
});

await t('clearKamerParam verwijdert ?kamer= uit de geschiedenis en behoudt overige parameters en hash', () => {
  const replaced = [];
  const fakeHistory = { state: { s: 1 }, replaceState: (st, title, url) => replaced.push({ st, title, url }) };
  assert.equal(clearKamerParam(currentLocation, fakeHistory), true);
  assert.equal(replaced.length, 1);
  assert.equal(replaced[0].url, '/GDE-Groningen/?stil=0#top');
  // Calling when kamer is absent is a no-op
  assert.equal(clearKamerParam({ pathname: '/GDE-Groningen/', search: '?stil=0', hash: '' }, fakeHistory), false);
});

// --- 2. buildInviteLink & IP exclusion ---------------------------------------
await t('buildInviteLink maakt web-URL en desktop gde://-URI, maar weigert GDE2 en IP-adressen', () => {
  assert.equal(
    buildInviteLink('K3J9D8F2MN', { isDesktop: false, origin: 'https://natuspella.github.io', pathname: '/GDE-Groningen/' }),
    'https://natuspella.github.io/GDE-Groningen/?kamer=K3J9D-8F2MN',
  );
  assert.equal(
    buildInviteLink('K3J9D-8F2MN', { isDesktop: true }),
    'gde://join?kamer=K3J9D-8F2MN',
  );
  assert.equal(buildInviteLink('GDE2-192.168.1.5:4000-abcdef-1234', { isDesktop: true }), '');
  assert.equal(buildInviteLink('GDE2-192.168.1.5:4000-abcdef-1234', { isDesktop: false, origin: 'https://example.com', pathname: '/' }), '');
  assert.equal(buildInviteLink('192.168.1.5:4000', { isDesktop: true }), '');
  assert.equal(buildInviteLink('INVALID', { isDesktop: true }), '');
  assert.equal(buildInviteLink('', { isDesktop: false, origin: 'https://example.com', pathname: '/' }), '');
});

// --- 3. lobby.js view() & multiplayerwizardui.js kopieer-link button ---------
await t('lobby view toont kopieer-link naast kopieer voor kamercodes, maar nooit bij directe IP-route', () => {
  let s = createLobby({ direct: true, rtc: true, consented: true });
  s = reduce(s, { t: 'route', route: ROUTES.KAMER });
  s = reduce(s, { t: 'code', code: 'K3J9D-8F2MN' });
  const vKamer = view(s);
  assert.ok(vKamer.buttons.some((b) => b.act === 'kopieer'));
  assert.ok(vKamer.buttons.some((b) => b.act === 'kopieer-link'));

  // Wizard rendering in pre-lobby (startGate: true) puts both buttons in sw-codebon
  let sg = createLobby({ direct: true, rtc: true, consented: true, startGate: true });
  sg = reduce(sg, { t: 'route', route: ROUTES.KAMER });
  sg = reduce(sg, { t: 'code', code: 'K3J9D-8F2MN' });
  const vg = view(sg);
  const html = wizardHtml({
    v: vg,
    state: sg,
    wz: createWizard({ rtc: true, direct: true, wieKlaar: true }),
    icoon: () => '',
    keyTextHtml: (k) => k,
    kleurKlasse: () => '',
    VORM_TEKEN: {},
    EXTRA_CHARS: [],
    PROFIEL_KLEUREN: [],
    stukken: { code: '<pre class="coop-code">K3J9D-8F2MN</pre>', chips: '', startHint: '', sessies: '', ww: '', toestemming: '', invoer: '', profielFout: '', uitleg: [] },
  });
  assert.match(html, /data-act="kopieer"/);
  assert.match(html, /data-act="kopieer-link"/);

  // Direct route with GDE2 and lanCode must NEVER show kopieer-link
  let sd = createLobby({ direct: true, rtc: true, consented: true });
  sd = reduce(sd, { t: 'route', route: ROUTES.DIRECT });
  sd = reduce(sd, { t: 'code', code: 'GDE2-10.0.0.5:4000-abc-123', lanCode: 'GDE2-192.168.1.5:4000-abc-123' });
  const vDirect = view(sd);
  assert.ok(vDirect.buttons.some((b) => b.act === 'kopieer'));
  assert.ok(vDirect.buttons.some((b) => b.act === 'kopieer-lan'));
  assert.ok(!vDirect.buttons.some((b) => b.act === 'kopieer-link'), 'directe route mag nooit een uitnodigingslink tonen');
});

// --- 4. classifyInput URL extraction & Serverbrowser long URLs ---------------
await t('classifyInput haalt ?kamer= uit web-URL en gde://-link, en weigert ongeldige links', () => {
  assert.deepEqual(
    classifyInput('https://natuspella.github.io/GDE-Groningen/?kamer=K3J9D-8F2MN'),
    { ok: true, route: ROUTES.KAMER, room: 'K3J9D8F2MN' },
  );
  assert.deepEqual(
    classifyInput('gde://join?kamer=K3J9D-8F2MN'),
    { ok: true, route: ROUTES.KAMER, room: 'K3J9D8F2MN' },
  );
  assert.deepEqual(
    classifyInput('Kom spelen: https://natuspella.github.io/GDE-Groningen/?kamer=K3J9D-8F2MN!'),
    { ok: true, route: ROUTES.KAMER, room: 'K3J9D8F2MN' },
  );
  const badWeb = classifyInput('https://natuspella.github.io/GDE-Groningen/?kamer=FOUT');
  assert.equal(badWeb.ok, false);
  assert.match(badWeb.reason, /kamercode/i);
  const badDesktop = classifyInput('gde://open?kamer=K3J9D-8F2MN');
  assert.equal(badDesktop.ok, false);
  assert.match(badDesktop.reason, /ongeldig/i);
});

await t('Serverbrowser accepteert volledige lange uitnodigings-URL in codeveld', () => {
  const longUrl = 'https://natuspella.github.io/GDE-Groningen/speel/index.html?lang=nl&kamer=K3J9D-8F2MN';
  assert.ok(longUrl.length > 80, 'test-URL is langer dan de oude limiet van 80');
  let b = createBrowser({ rtc: true });
  b = reduceBrowser(b, { t: 'code-typ', tekst: longUrl });
  b = reduceBrowser(b, { t: 'code-ga' });
  assert.equal(b.codeFout, '');
  assert.deepEqual(b.keuze, { soort: 'code', invoer: { ok: true, route: 'kamer', room: 'K3J9D8F2MN' } });
  assert.equal(leesCode('gde://join?kamer=K3J9D-8F2MN', { rtc: true }).ok, true);
});

// --- 5. launchPlan, askLaunchChoice & askRunningInvite -----------------------
function maakStroom(plan, opts = {}) {
  const gevraagd = [];
  const opslagCalls = [];
  const samenCalls = [];
  const inviteErrors = [];
  const bevestigCodes = [];
  const a = { keuzes: [], toestemming: [], sessie: [], opslag: [], samen: [], bevestig: [true], ...opts };
  const deps = {
    plan,
    settings: () => S.getSettings(),
    naam: async () => { gevraagd.push('naam'); if (a.naamTerug && a.naamTerug.shift()) return false; C.kiesNaam(a.naam || 'Bouwer'); return true; },
    keuze: async (index) => { gevraagd.push(`keuze:${index}`); return a.keuzes.shift(); },
    toestemming: async () => { gevraagd.push('toestemming'); const ja = a.toestemming.shift(); if (ja) C.geefToestemming(); return ja; },
    sessie: async () => { gevraagd.push('sessie'); return a.sessie.shift(); },
    opslag: async (rol, keuze) => { gevraagd.push('opslag'); opslagCalls.push({ rol, keuze }); return a.opslag.length ? a.opslag.shift() : true; },
    samen: async (rol, keuze) => { gevraagd.push('samen'); samenCalls.push({ rol, keuze }); return a.samen.length ? a.samen.shift() : true; },
    onInviteError: (msg) => { gevraagd.push('invite-error'); inviteErrors.push(msg); },
    bewaar: (m) => K.bewaarKeuze(m),
    bewaarRol: (r) => K.bewaarRol(r),
  };
  if (a.bevestig !== null) {
    deps.bevestigInvite = async (code) => {
      gevraagd.push(`bevestig:${code}`);
      bevestigCodes.push(code);
      return a.bevestig.length ? a.bevestig.shift() : false;
    };
  }
  return { deps, gevraagd, opslagCalls, samenCalls, inviteErrors, bevestigCodes };
}

await t('invite: terugkerende gast met naam en toestemming krijgt eerst bevestiging en slaat daarna keuze en Serverbrowser over', async () => {
  zetProfiel('Bouwer', true, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  assert.equal(plan.reden, 'invite');
  assert.equal(plan.invite.ok, true);
  assert.equal(plan.invite.room, 'K3J9D8F2MN');

  const st = maakStroom(plan, { bevestig: [true] });
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'samen');
  assert.deepEqual(st.gevraagd, ['bevestig:K3J9D-8F2MN', 'opslag', 'samen']);
  assert.deepEqual(st.opslagCalls[0], { rol: 'gast', keuze: { soort: 'code', invoer: { ok: true, route: 'kamer', room: 'K3J9D8F2MN' } } });
  assert.deepEqual(st.samenCalls[0], { rol: 'gast', keuze: { soort: 'code', invoer: { ok: true, route: 'kamer', room: 'K3J9D8F2MN' } } });
});

await t('invite: weigeren of ontbreken van bevestigInvite verbindt nooit en valt terug op keuzekaart', async () => {
  zetProfiel('Bouwer', true, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  const stDecline = maakStroom(plan, { bevestig: [false], keuzes: ['alleen'] });
  const m1 = await K.askLaunchChoice(stDecline.deps);
  assert.equal(m1, 'alleen');
  assert.deepEqual(stDecline.gevraagd, ['bevestig:K3J9D-8F2MN', 'keuze:0']);
  assert.deepEqual(stDecline.samenCalls, []);
  assert.deepEqual([netLog.ws, netLog.pc, netLog.fetch], [0, 0, 0]);

  // Fail closed when bevestigInvite is omitted
  const stOmitted = maakStroom(plan, { bevestig: null, keuzes: ['alleen'] });
  const m2 = await K.askLaunchChoice(stOmitted.deps);
  assert.equal(m2, 'alleen');
  assert.deepEqual(stOmitted.gevraagd, ['keuze:0']);
  assert.deepEqual(stOmitted.samenCalls, []);
});

await t('invite: nieuwe gast zonder naam bevestigt eerst en moet daarna naam en akkoord geven (geen netwerk ervoor)', async () => {
  zetProfiel('', null, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  const st = maakStroom(plan, { bevestig: [true] });
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'samen');
  assert.deepEqual(st.gevraagd, ['bevestig:K3J9D-8F2MN', 'naam', 'opslag', 'samen']);
  assert.deepEqual([netLog.ws, netLog.pc, netLog.fetch], [0, 0, 0]);
});

await t('invite: gast met naam maar zonder toestemming krijgt eerst bevestiging en daarna toestemmingskaart', async () => {
  zetProfiel('Bouwer', false, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  const st = maakStroom(plan, { bevestig: [true], toestemming: [true] });
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'samen');
  assert.deepEqual(st.gevraagd, ['bevestig:K3J9D-8F2MN', 'toestemming', 'opslag', 'samen']);
  assert.equal(S.getSettings().onlineMeedoen, true);
});

await t('invite: toestemming weigeren valt terug op keuzekaart zonder netwerk', async () => {
  zetProfiel('Bouwer', null, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  const st = maakStroom(plan, { bevestig: [true], toestemming: [false], keuzes: ['alleen'] });
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'alleen');
  assert.deepEqual(st.gevraagd, ['bevestig:K3J9D-8F2MN', 'toestemming', 'keuze:0']);
  assert.deepEqual(st.samenCalls, []);
  assert.deepEqual([netLog.ws, netLog.pc, netLog.fetch], [0, 0, 0]);
});

await t('ongeldige invite-link valt terug op Serverbrowser met Nederlandse foutmelding', async () => {
  zetProfiel('Bouwer', true, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'NIET-GELDIG' });
  assert.equal(plan.reden, 'invite-invalid');
  assert.equal(plan.invite.ok, false);
  const st = maakStroom(plan, { sessie: [{ soort: 'code', invoer: { ok: true, route: 'kamer', room: 'K3J9D8F2MN' } }] });
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'samen');
  assert.deepEqual(st.gevraagd, ['invite-error', 'sessie', 'opslag', 'samen']);
  assert.match(st.inviteErrors[0], /uitnodigingslink/i);
});

await t('verlopen kamer (voorlobby geeft false) valt terug op Serverbrowser', async () => {
  zetProfiel('Bouwer', true, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  const st = maakStroom(plan, {
    bevestig: [true],
    samen: [false, true],
    sessie: [{ soort: 'host', host: { naam: 'Nieuw', openbaar: false, max: 8 } }],
  });
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'samen');
  assert.deepEqual(st.gevraagd, ['bevestig:K3J9D-8F2MN', 'opslag', 'samen', 'sessie', 'opslag', 'samen']);
});

await t('askRunningInvite: vraagt altijd eerst om bevestiging vanuit een lopend spel en raakt spel niet aan bij weigeren', async () => {
  zetProfiel('Bouwer', true, null);
  // Declining in a running game returns false with zero network or menu calls
  const stDecline = maakStroom(null, { bevestig: [false] });
  assert.equal(await K.askRunningInvite({ ...stDecline.deps, invite: 'K3J9D-8F2MN' }), false);
  assert.deepEqual(stDecline.gevraagd, ['bevestig:K3J9D-8F2MN']);
  assert.deepEqual(stDecline.samenCalls, []);
  assert.deepEqual([netLog.ws, netLog.pc, netLog.fetch], [0, 0, 0]);

  // Omitting bevestigInvite fails closed
  const stOmitted = maakStroom(null, { bevestig: null });
  assert.equal(await K.askRunningInvite({ ...stOmitted.deps, invite: 'K3J9D-8F2MN' }), false);
  assert.deepEqual(stOmitted.gevraagd, []);
  assert.deepEqual(stOmitted.samenCalls, []);

  // Invalid code does not prompt or connect
  const stInvalid = maakStroom(null, { bevestig: [true] });
  assert.equal(await K.askRunningInvite({ ...stInvalid.deps, invite: 'FOUT' }), false);
  assert.deepEqual(stInvalid.gevraagd, []);

  // Confirming enforces consent if missing, then joins
  zetProfiel('Bouwer', false, null);
  const stConfirm = maakStroom(null, { bevestig: [true], toestemming: [true] });
  assert.equal(await K.askRunningInvite({ ...stConfirm.deps, invite: 'K3J9D-8F2MN' }), true);
  assert.deepEqual(stConfirm.gevraagd, ['bevestig:K3J9D-8F2MN', 'toestemming', 'opslag', 'samen']);
  assert.deepEqual(stConfirm.samenCalls[0], { rol: 'gast', keuze: { soort: 'code', invoer: { ok: true, route: 'kamer', room: 'K3J9D8F2MN' } } });
});

await t('inviteConfirmHtml toont kamercode, Nederlandse uitleg en in-spel-waarschuwing', () => {
  const htmlCold = KUI.inviteConfirmHtml({ code: 'K3J9D-8F2MN', inGame: false });
  assert.match(htmlCold, /K3J9D-8F2MN/);
  assert.match(htmlCold, /data-meedoen/);
  assert.match(htmlCold, /data-annuleren/);
  assert.doesNotMatch(htmlCold, /Je bent nu in een spel/);

  const htmlInGame = KUI.inviteConfirmHtml({ code: 'K3J9D-8F2MN', inGame: true });
  assert.match(htmlInGame, /K3J9D-8F2MN/);
  assert.match(htmlInGame, /Je bent nu in een spel/);
});

await t('testmodus en benchmark blijven onaangetast door invite', () => {
  zetProfiel('Bouwer', true, null);
  assert.deepEqual(K.launchPlan(S.getSettings(), { testmodus: true, invite: 'K3J9D-8F2MN' }), { naam: false, keuze: false, modus: null, reden: 'testmodus' });
  assert.deepEqual(K.launchPlan(S.getSettings(), { benchmark: true, invite: 'K3J9D-8F2MN' }), { naam: false, keuze: false, modus: 'alleen', reden: 'benchmark' });
  assert.deepEqual(K.launchPlan(S.getSettings(), { vlag: 'alleen', invite: 'K3J9D-8F2MN' }), { naam: false, keuze: false, modus: 'alleen', reden: 'vlag' });
});

// --- 6. lobbyui.js kopieer-link clipboard behavior (web & desktop) -----------
await t('lobbyui kopieer-link kopieert web-URL op web en gde://-link op desktop', async () => {
  const copied = [];
  const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const origDesktop = globalThis.gdeDesktop;
  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { clipboard: { writeText: async (text) => { copied.push(text); } }, platform: 'test' },
    });
    const listeners = {};
    const labelMap = { kopieer: { textContent: 'Kopieer de code', isConnected: false }, 'kopieer-link': { textContent: 'Kopieer uitnodigingslink', isConnected: false } };
    const rootEl = {
      innerHTML: '',
      contains: () => true,
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      querySelector: (sel) => {
        const m = sel.match(/data-act="([^"]+)"/);
        return m ? labelMap[m[1]] || null : null;
      },
      querySelectorAll: () => [],
    };
    const click = async (actName) => {
      const btn = { dataset: { act: actName }, closest: () => btn };
      for (const fn of listeners.click || []) fn({ target: btn });
      await new Promise((r) => setTimeout(r, 10));
    };

    // Web mode
    globalThis.gdeDesktop = undefined;
    let ui = mountLobby(rootEl, {}, { adopt: { code: 'K3J9D-8F2MN', route: ROUTES.KAMER }, rol: ROLES.HOST, hub: { roster: { max: 8, spelers: [] } } });
    await click('kopieer-link');
    assert.equal(copied.at(-1), 'https://natuspella.github.io/GDE-Groningen/?kamer=K3J9D-8F2MN');
    assert.equal(labelMap['kopieer-link'].textContent, 'Link gekopieerd');
    await click('kopieer');
    assert.equal(copied.at(-1), 'K3J9D-8F2MN');
    ui.close();

    // Desktop mode
    globalThis.gdeDesktop = { isDesktop: true, clipboard: { writeText: async (text) => { copied.push(text); return true; } } };
    ui = mountLobby(rootEl, {}, { adopt: { code: 'K3J9D-8F2MN', route: ROUTES.KAMER }, rol: ROLES.HOST, hub: { roster: { max: 8, spelers: [] } } });
    await click('kopieer-link');
    assert.equal(copied.at(-1), 'gde://join?kamer=K3J9D-8F2MN');
    await click('kopieer');
    assert.equal(copied.at(-1), 'K3J9D-8F2MN');
    ui.close();
  } finally {
    if (origNav) Object.defineProperty(globalThis, 'navigator', origNav);
    globalThis.gdeDesktop = origDesktop;
  }
});

// --- 7. desktop/deeplink.cjs strict URI validation ---------------------------
await t('desktop/deeplink.cjs valideert gde:// URI strikt op host, pad en sigcrypto-alfabet', () => {
  assert.equal(deeplink.parseInviteUri('gde://join?kamer=K3J9D-8F2MN'), 'K3J9D-8F2MN');
  assert.equal(deeplink.parseInviteUri('gde://join/?kamer=k3j9d8f2mn'), 'K3J9D-8F2MN');
  assert.equal(deeplink.parseInviteUri('GDE://JOIN?kamer=K3J9D-8F2MN'), 'K3J9D-8F2MN');

  // Reject invalid schemes, hosts, paths, credentials, ports, alphabet chars, lengths
  const invalid = [
    '',
    null,
    'https://join?kamer=K3J9D-8F2MN',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'gde://open?kamer=K3J9D-8F2MN',
    'gde://join/extra?kamer=K3J9D-8F2MN',
    'gde://user:pass@join?kamer=K3J9D-8F2MN',
    'gde://join:8080?kamer=K3J9D-8F2MN',
    'gde://join',
    'gde://join?kamer=',
    'gde://join?kamer=K3J9D-8F2M',       // too short
    'gde://join?kamer=K3J9D-8F2MNX',     // too long
    'gde://join?kamer=O0I1A-BCDEF',      // O, 0, I, 1 are not in sigcrypto ALPHABET
    'gde://join?kamer=K3J9D_8F2MN',      // underscore not allowed
    'gde://join?kamer=K3J9-D8F2MN',      // hyphen in wrong spot
    'gde://join?kamer=K3J9D-8F2MN&x=' + 'a'.repeat(300), // oversized
  ];
  for (const uri of invalid) {
    assert.equal(deeplink.parseInviteUri(uri), null, `moet weigeren: ${String(uri).slice(0, 60)}`);
  }

  // extractInviteFromArgv
  assert.equal(deeplink.extractInviteFromArgv(['electron', '.', '--windowed', 'gde://join?kamer=K3J9D-8F2MN']), 'K3J9D-8F2MN');
  assert.equal(deeplink.extractInviteFromArgv(['electron', '.', 'gde://evil?kamer=K3J9D-8F2MN']), null);
  assert.equal(deeplink.extractInviteFromArgv([]), null);
});

await t('desktop/package.json registreert gde-protocol en preload.js biedt alleen-lezen onInvite', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'desktop', 'package.json'), 'utf8'));
  assert.ok(Array.isArray(pkg.build.protocols));
  assert.ok(pkg.build.protocols.some((p) => Array.isArray(p.schemes) && p.schemes.includes('gde')));
  assert.ok(pkg.build.files.includes('deeplink.cjs'));
  const preload = fs.readFileSync(path.join(root, 'desktop', 'preload.js'), 'utf8');
  assert.match(preload, /onInvite:\s*\(/);
  assert.match(preload, /ipcRenderer\.on\('gde:invite'/);
});

await t('gde:// wordt op Windows alleen geregistreerd door de geïnstalleerde app (setup), nooit door portable, zip of ontwikkelstart', () => {
  assert.equal(deeplink.shouldRegisterInviteProtocol({ platform: 'win32', packaged: true, distro: 'setup' }), true);
  assert.equal(deeplink.shouldRegisterInviteProtocol({ platform: 'win32', packaged: true, distro: 'portable' }), false);
  assert.equal(deeplink.shouldRegisterInviteProtocol({ platform: 'win32', packaged: true, distro: 'zip' }), false);
  assert.equal(deeplink.shouldRegisterInviteProtocol({ platform: 'win32', packaged: false, distro: null }), false);
  assert.equal(deeplink.shouldRegisterInviteProtocol({ platform: 'win32', packaged: false, distro: 'setup' }), false);
  assert.equal(deeplink.shouldRegisterInviteProtocol({ platform: 'darwin', packaged: true, distro: null }), true);
  assert.equal(deeplink.shouldRegisterInviteProtocol({ platform: 'darwin', packaged: false, distro: null }), false);
  assert.equal(deeplink.shouldRegisterInviteProtocol({ platform: 'linux', packaged: true, distro: null }), true);
  assert.equal(deeplink.shouldRegisterInviteProtocol({ platform: 'linux', packaged: false, distro: null }), false);

  const mainSrc = fs.readFileSync(path.join(root, 'desktop', 'main.js'), 'utf8');
  assert.match(mainSrc, /shouldRegisterInviteProtocol/);
  assert.doesNotMatch(mainSrc, /process\.defaultApp/);
});

console.log(`multiplayer_invite_test: ${n}/${n} ok`);
