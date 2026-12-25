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
globalThis.WebSocket = class {
  constructor() {
    netLog.ws++;
  }
  send() {}
  close() {}
};
globalThis.RTCPeerConnection = class {
  constructor() {
    netLog.pc++;
  }
};
globalThis.fetch = () => {
  netLog.fetch++;
  return Promise.reject(new Error('nep'));
};
globalThis.window = globalThis;
const opslag = new Map();
globalThis.localStorage = {
  getItem: (k) => (k === 'gde-settings' && opslag.has(k) ? opslag.get(k) : null),
  setItem: (k, v) => {
    if (k !== 'gde-settings') throw new Error(`test schreef naar ${k}`);
    opslag.set(k, String(v));
  },
  removeItem: (k) => opslag.delete(k),
};
globalThis.document = {
  addEventListener() {},
  removeEventListener() {},
  hidden: false,
  body: null,
  head: null,
  activeElement: null,
};

// Simulate ?kamer=K3J9D-8F2MN at startup before importing devflags.js
const currentLocation = {
  origin: 'https://natuspella.github.io',
  pathname: '/GDE-Groningen/',
  search: '?kamer=K3J9D-8F2MN&stil=0',
  hash: '#top',
};
globalThis.location = currentLocation;

const { FLAGS, FLAG_DOCS, clearKamerParam } = await import('../game/js/devflags.js');
const { buildInviteLink, classifyInput, createLobby, reduce, view, ROLES, ROUTES } = await import(
  '../game/js/lobby.js'
);
const { createBrowser, reduceBrowser, leesCode } = await import('../game/js/serverbrowser.js');
const S = await import('../game/js/settings.js');
const C = await import('../game/js/onlineconsent.js');
const K = await import('../game/js/launchchoice.js');
const { mountLobby } = await import('../game/js/lobbyui.js');
const { wizardHtml } = await import('../game/js/multiplayerwizardui.js');
const { createWizard } = await import('../game/js/multiplayerwizard.js');
const deeplink = require('../desktop/deeplink.cjs');

let n = 0;
const t = async (naam, fn) => {
  try {
    await fn();
    n++;
  } catch (e) {
    e.message = `${naam}: ${e.message}`;
    throw e;
  }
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
    buildInviteLink('K3J9D8F2MN', {
      isDesktop: false,
      origin: 'https://natuspella.github.io',
      pathname: '/GDE-Groningen/',
    }),
    'https://natuspella.github.io/GDE-Groningen/#kamer=K3J9D-8F2MN',
  );
  for (const origin of ['http://192.168.1.5:8080', 'http://localhost:8080', 'http://[::1]:80'])
    assert.equal(buildInviteLink('K3J9D-8F2MN', { origin }), '');
  assert.equal(classifyInput('https://natuspella.github.io/GDE-Groningen/#kamer=K3J9D-8F2MN').room, 'K3J9D8F2MN');
  assert.equal(buildInviteLink('K3J9D-8F2MN', { isDesktop: true }), 'gde://join?kamer=K3J9D-8F2MN');
  assert.equal(buildInviteLink('GDE2-192.168.1.5:4000-abcdef-1234', { isDesktop: true }), '');
  assert.equal(
    buildInviteLink('GDE2-192.168.1.5:4000-abcdef-1234', {
      isDesktop: false,
      origin: 'https://example.com',
      pathname: '/',
    }),
    '',
  );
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
    stukken: {
      code: '<pre class="coop-code">K3J9D-8F2MN</pre>',
      chips: '',
      startHint: '',
      sessies: '',
      ww: '',
      toestemming: '',
      invoer: '',
      profielFout: '',
      uitleg: [],
    },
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
  assert.ok(
    !vDirect.buttons.some((b) => b.act === 'kopieer-link'),
    'directe route mag nooit een uitnodigingslink tonen',
  );
});

// --- 4. classifyInput URL extraction & Serverbrowser long URLs ---------------
await t('classifyInput haalt ?kamer= uit web-URL en gde://-link, en weigert ongeldige links', () => {
  assert.deepEqual(classifyInput('https://natuspella.github.io/GDE-Groningen/?kamer=K3J9D-8F2MN'), {
    ok: true,
    route: ROUTES.KAMER,
    room: 'K3J9D8F2MN',
  });
  assert.deepEqual(classifyInput('gde://join?kamer=K3J9D-8F2MN'), {
    ok: true,
    route: ROUTES.KAMER,
    room: 'K3J9D8F2MN',
  });
  assert.deepEqual(classifyInput('Kom spelen: https://natuspella.github.io/GDE-Groningen/?kamer=K3J9D-8F2MN!'), {
    ok: true,
    route: ROUTES.KAMER,
    room: 'K3J9D8F2MN',
  });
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

// --- 5. launchPlan & askLaunchChoice invite bypass ---------------------------
function maakStroom(plan, opts = {}) {
  const gevraagd = [];
  const opslagCalls = [];
  const samenCalls = [];
  const inviteErrors = [];
  const a = { keuzes: [], toestemming: [], sessie: [], opslag: [], samen: [], ...opts };
  const deps = {
    plan,
    settings: () => S.getSettings(),
    naam: async () => {
      gevraagd.push('naam');
      if (a.naamTerug && a.naamTerug.shift()) return false;
      C.kiesNaam(a.naam || 'Bouwer');
      return true;
    },
    keuze: async (index) => {
      gevraagd.push(`keuze:${index}`);
      return a.keuzes.shift();
    },
    uitnodiging: async (inv) => {
      gevraagd.push('uitnodiging');
      inviteErrors.push(inv.reason || '');
      return a.ja !== false;
    },
    toestemming: async () => {
      gevraagd.push('toestemming');
      const ja = a.toestemming.shift();
      if (ja) C.geefToestemming();
      return ja;
    },
    sessie: async () => {
      gevraagd.push('sessie');
      return a.sessie.shift();
    },
    opslag: async (rol, keuze) => {
      gevraagd.push('opslag');
      opslagCalls.push({ rol, keuze });
      return a.opslag.length ? a.opslag.shift() : true;
    },
    samen: async (rol, keuze) => {
      gevraagd.push('samen');
      samenCalls.push({ rol, keuze });
      return a.samen.length ? a.samen.shift() : true;
    },
    bewaar: (m) => K.bewaarKeuze(m),
    bewaarRol: (r) => K.bewaarRol(r),
  };
  return { deps, gevraagd, opslagCalls, samenCalls, inviteErrors };
}

await t('invite bypass: terugkerende gast met naam en toestemming slaat keuze en Serverbrowser over', async () => {
  zetProfiel('Bouwer', true, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  assert.equal(plan.reden, 'invite');
  assert.equal(plan.invite.ok, true);
  assert.equal(plan.invite.room, 'K3J9D8F2MN');

  const st = maakStroom(plan);
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'samen');
  assert.deepEqual(st.gevraagd, ['uitnodiging', 'opslag', 'samen']);
  assert.deepEqual(st.opslagCalls[0], {
    rol: 'gast',
    keuze: { soort: 'code', invoer: { ok: true, route: 'kamer', room: 'K3J9D8F2MN' } },
  });
  assert.deepEqual(st.samenCalls[0], {
    rol: 'gast',
    keuze: { soort: 'code', invoer: { ok: true, route: 'kamer', room: 'K3J9D8F2MN' } },
  });
});

await t('invite bypass: nieuwe gast zonder naam moet eerst naam en akkoord geven (geen netwerk ervoor)', async () => {
  zetProfiel('', null, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  const st = maakStroom(plan);
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'samen');
  assert.deepEqual(st.gevraagd, ['uitnodiging', 'naam', 'opslag', 'samen']);
  assert.deepEqual([netLog.ws, netLog.pc, netLog.fetch], [0, 0, 0]);
});

await t('invite bypass: gast met naam maar zonder toestemming krijgt eerst toestemmingskaart', async () => {
  zetProfiel('Bouwer', false, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  const st = maakStroom(plan, { toestemming: [true] });
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'samen');
  assert.deepEqual(st.gevraagd, ['uitnodiging', 'toestemming', 'opslag', 'samen']);
  assert.equal(S.getSettings().onlineMeedoen, true);
});

await t('invite bypass: toestemming weigeren valt terug op keuzekaart zonder netwerk', async () => {
  zetProfiel('Bouwer', null, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  const st = maakStroom(plan, { toestemming: [false], keuzes: ['alleen'] });
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'alleen');
  assert.deepEqual(st.gevraagd, ['uitnodiging', 'toestemming', 'keuze:0']);
  assert.deepEqual(st.samenCalls, []);
  assert.deepEqual([netLog.ws, netLog.pc, netLog.fetch], [0, 0, 0]);
});

await t(
  'een link verbindt nooit zonder ja: nee, geen vraagfunctie of een vreemd antwoord geeft de gewone keuzekaart',
  async () => {
    for (const [ja, vraag] of [
      [false, true],
      [true, false],
    ]) {
      zetProfiel('Bouwer', true, null);
      const st = maakStroom(K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' }), { ja, keuzes: ['alleen'] });
      if (!vraag) delete st.deps.uitnodiging;
      assert.equal(await K.askLaunchChoice(st.deps), 'alleen');
      assert.deepEqual([st.samenCalls.length, st.opslagCalls.length], [0, 0]);
      assert.ok(st.gevraagd.includes('keuze:0'));
    }
    assert.deepEqual([netLog.ws, netLog.pc, netLog.fetch], [0, 0, 0]);
  },
);

await t('ongeldige invite-link meldt het en geeft de gewone keuzekaart, zonder netwerk', async () => {
  zetProfiel('Bouwer', true, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'NIET-GELDIG' });
  assert.equal(plan.reden, 'invite-invalid');
  assert.equal(plan.invite.ok, false);
  const st = maakStroom(plan, { keuzes: ['alleen'] });
  assert.equal(await K.askLaunchChoice(st.deps), 'alleen');
  assert.deepEqual(st.gevraagd, ['uitnodiging', 'keuze:0']);
  assert.match(st.inviteErrors[0], /uitnodigingslink/i);
});

await t('verlopen kamer (voorlobby geeft false) valt terug op Serverbrowser', async () => {
  zetProfiel('Bouwer', true, null);
  const plan = K.launchPlan(S.getSettings(), { invite: 'K3J9D-8F2MN' });
  const st = maakStroom(plan, {
    samen: [false, true],
    sessie: [{ soort: 'host', host: { naam: 'Nieuw', openbaar: false, max: 8 } }],
  });
  const modus = await K.askLaunchChoice(st.deps);
  assert.equal(modus, 'samen');
  assert.deepEqual(st.gevraagd, ['uitnodiging', 'opslag', 'samen', 'sessie', 'opslag', 'samen']);
});

await t('testmodus en benchmark blijven onaangetast door invite', () => {
  zetProfiel('Bouwer', true, null);
  assert.deepEqual(K.launchPlan(S.getSettings(), { testmodus: true, invite: 'K3J9D-8F2MN' }), {
    naam: false,
    keuze: false,
    modus: null,
    reden: 'testmodus',
  });
  assert.deepEqual(K.launchPlan(S.getSettings(), { benchmark: true, invite: 'K3J9D-8F2MN' }), {
    naam: false,
    keuze: false,
    modus: 'alleen',
    reden: 'benchmark',
  });
  assert.deepEqual(K.launchPlan(S.getSettings(), { vlag: 'alleen', invite: 'K3J9D-8F2MN' }), {
    naam: false,
    keuze: false,
    modus: 'alleen',
    reden: 'vlag',
  });
});

// --- 6. lobbyui.js kopieer-link clipboard behavior (web & desktop) -----------
await t('lobbyui kopieer-link kopieert web-URL op web en gde://-link op desktop', async () => {
  const copied = [];
  const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const origDesktop = globalThis.gdeDesktop;
  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        clipboard: {
          writeText: async (text) => {
            copied.push(text);
          },
        },
        platform: 'test',
      },
    });
    const listeners = {};
    const labelMap = {
      kopieer: { textContent: 'Kopieer de code', isConnected: false },
      'kopieer-link': { textContent: 'Kopieer uitnodigingslink', isConnected: false },
    };
    const rootEl = {
      innerHTML: '',
      contains: () => true,
      addEventListener: (ev, fn) => {
        // biome-ignore lint/suspicious/noAssignInExpressions: compacte nepomgeving in de test
        (listeners[ev] ||= []).push(fn);
      },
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
    let ui = mountLobby(
      rootEl,
      {},
      {
        adopt: { code: 'K3J9D-8F2MN', route: ROUTES.KAMER },
        rol: ROLES.HOST,
        hub: { roster: { max: 8, spelers: [] } },
      },
    );
    await click('kopieer-link');
    assert.equal(copied.at(-1), 'https://natuspella.github.io/GDE-Groningen/#kamer=K3J9D-8F2MN');
    assert.equal(labelMap['kopieer-link'].textContent, 'Link gekopieerd');
    await click('kopieer');
    assert.equal(copied.at(-1), 'K3J9D-8F2MN');
    ui.close();

    // Desktop mode
    globalThis.gdeDesktop = {
      isDesktop: true,
      clipboard: {
        writeText: async (text) => {
          copied.push(text);
          return true;
        },
      },
    };
    ui = mountLobby(
      rootEl,
      {},
      {
        adopt: { code: 'K3J9D-8F2MN', route: ROUTES.KAMER },
        rol: ROLES.HOST,
        hub: { roster: { max: 8, spelers: [] } },
      },
    );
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

await t('een link tijdens het spelen: pauze en vraag; alleen na ja wordt er meegedaan', async () => {
  const invite = { ok: true, room: 'K3J9D8F2MN', code: 'K3J9D-8F2MN' };
  const proef = async (o = {}) => {
    const log = [];
    const uit = await K.liveUitnodiging(o.invite === undefined ? invite : o.invite, {
      kanNu: () => o.kanNu !== false,
      pauze: () => log.push('pauze'),
      vraag: async () => {
        log.push('vraag');
        return o.ja;
      },
      profiel: async () => o.profiel !== false,
      bezet: () => !!o.bezet,
      ga: (k) => log.push(`ga:${k.invoer.room}`),
      meld: (c) => log.push(`meld:${c}`),
    });
    return [uit, ...log];
  };
  assert.deepEqual(await proef({ ja: true }), ['meedoen', 'pauze', 'vraag', 'ga:K3J9D8F2MN']);
  assert.deepEqual(await proef({ ja: false }), ['nee', 'pauze', 'vraag']);
  assert.deepEqual(await proef({ ja: true, profiel: false }), ['nee', 'pauze', 'vraag']);
  assert.deepEqual(await proef({ ja: true, bezet: true }), ['gemeld', 'pauze', 'vraag', 'meld:K3J9D-8F2MN']);
  assert.deepEqual(await proef({ kanNu: false }), ['gemeld', 'meld:K3J9D-8F2MN']);
  assert.deepEqual(await proef({ invite: { ok: false } }), ['niets']);
});

// --- 6b. de vraagkaart --------------------------------------------------------
const UI = await import('../game/js/launchchoiceui.js');
await t('de vraagkaart noemt de code en het IP-adres; bij een ongeldige link is er geen Meedoen', () => {
  const goed = UI.uitnodigingHtml({ ok: true, code: 'K3J9D-8F2MN' });
  assert.match(goed, /K3J9D-8F2MN/);
  assert.match(goed, /IP-adres/);
  assert.match(goed, /data-ja/);
  assert.match(goed, /data-nee/);
  assert.doesNotMatch(UI.uitnodigingHtml({ ok: false, reason: 'fout' }), /data-ja/);
  const main = fs.readFileSync(path.join(root, 'game/js/main.js'), 'utf8');
  const live = main.slice(main.indexOf('window.gdeDesktop.onInvite('), main.indexOf('// #749'));
  assert.doesNotMatch(
    live,
    /askLaunchChoice|openVoorLobby/,
    'een live link zet nooit het startmenu over een lopend spel',
  );
  assert.match(live, /liveUitnodiging\(/, 'een live link loopt via de vraag');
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
    'gde://join?kamer=K3J9D-8F2M', // too short
    'gde://join?kamer=K3J9D-8F2MNX', // too long
    'gde://join?kamer=O0I1A-BCDEF', // O, 0, I, 1 are not in sigcrypto ALPHABET
    'gde://join?kamer=K3J9D_8F2MN', // underscore not allowed
    'gde://join?kamer=K3J9-D8F2MN', // hyphen in wrong spot
    'gde://join?kamer=K3J9D-8F2MN&x=' + 'a'.repeat(300), // oversized
  ];
  for (const uri of invalid) {
    assert.equal(deeplink.parseInviteUri(uri), null, `moet weigeren: ${String(uri).slice(0, 60)}`);
  }

  // extractInviteFromArgv
  assert.equal(
    deeplink.extractInviteFromArgv(['electron', '.', '--windowed', 'gde://join?kamer=K3J9D-8F2MN']),
    'K3J9D-8F2MN',
  );
  assert.equal(deeplink.extractInviteFromArgv(['electron', '.', 'gde://evil?kamer=K3J9D-8F2MN']), null);
  assert.equal(deeplink.extractInviteFromArgv([]), null);
  assert.equal(deeplink.extractInviteFromArgv(['GDE.exe', '--', 'gde://join?kamer=K3J9D-8F2MN']), 'K3J9D-8F2MN');
  const m = deeplink.mayRegisterProtocol;
  assert.equal(m({ packaged: true, platform: 'win32', distro: 'setup' }), true);
  for (const g of [
    { packaged: false },
    { packaged: true, devtools: true, distro: 'setup' },
    { packaged: true, platform: 'win32', distro: 'zip' },
    { packaged: true, platform: 'win32', distro: 'portable' },
  ])
    assert.equal(m(g), false, JSON.stringify(g));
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

console.log(`multiplayer_invite_test: ${n}/${n} ok`);
