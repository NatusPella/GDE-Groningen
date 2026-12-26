// #1610: het eerste bezoek na een uitgave mag oude en nieuwe bestanden niet mengen. web/web.js vraagt op een pagina die al onder een
// worker staat eerst de update op; is er een nieuwe bouw, dan neemt die over en herlaadt de pagina één keer vóór het spel start.
//   node scripts/web_update_reload_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bron = fs
  .readFileSync(path.join(ROOT, 'web/web.js'), 'utf8')
  .replace('__GDE_CACHE__', 'gde-oud')
  .replace('__GDE_SIZES__', '{}')
  .replace('__GDE_COUNTER__', "''")
  .replace('__GDE_HOME__', "''")
  .replace('__GDE_SILENT__', 'false')
  .replace("import('./js/boot.js')", "__importeer('./js/boot.js')");

async function draai({ controller = {}, nieuw = false, offline = false, al = null }) {
  const log = { start: 0, herladen: 0, updates: 0 },
    luisteraars = [],
    opslag = new Map(al ? [['gde-update-reload', al]] : []),
    toegevoegd = [];
  const status = { textContent: '', classList: { add() {}, contains: () => false } };
  const el = () => ({
    style: {},
    setAttribute() {},
    addEventListener() {},
    remove() {},
    canPlayType: () => 'probably',
    getContext: () => ({}),
  });
  const reg = {
    installing: null,
    waiting: null,
    async update() {
      log.updates++;
      if (offline) throw new Error('offline');
      if (nieuw) {
        reg.installing = {};
        setTimeout(
          () =>
            luisteraars
              .filter(([t]) => t === 'controllerchange')
              .forEach(([, f]) => {
                f();
              }),
          5,
        );
      }
    },
  };
  const sandbox = {
    Element: class {},
    HTMLMediaElement: class {},
    Response: class {},
    ReadableStream: class {},
    Headers: class {},
    DOMException: class extends Error {},
    URL,
    console: { log() {}, warn() {} },
    Promise,
    isSecureContext: true,
    // lange wachttijden krijgen een kort echt timertje dat het proces niet openhoudt
    setTimeout: (f, ms) => {
      const t = setTimeout(f, Math.min(ms, 200));
      t.unref();
      return t;
    },
    clearTimeout,
    sessionStorage: { getItem: (k) => opslag.get(k) ?? null, setItem: (k, v) => opslag.set(k, v) },
    location: {
      search: '',
      hostname: 'localhost',
      href: 'http://localhost/',
      reload: () => {
        log.herladen++;
      },
    },
    navigator: {
      serviceWorker: {
        controller,
        addEventListener: (t, f) => luisteraars.push([t, f]),
        getRegistration: async () => reg,
        register: async () => reg,
      },
    },
    document: {
      baseURI: 'http://localhost/',
      createElement: el,
      querySelector: (sel) => (/ld-status/.test(sel) ? status : null),
      querySelectorAll: () => [],
      body: { appendChild: (e) => toegevoegd.push(e) },
    },
    __importeer: () => {
      log.start++;
      return Promise.resolve({});
    },
  };
  sandbox.window = sandbox;
  sandbox.fetch = () => Promise.reject(new Error('geen netwerk in de test'));
  sandbox.Audio = () => {};
  vm.runInNewContext(bron, sandbox);
  await new Promise((r) => setTimeout(r, 60));
  return {
    ...log,
    merk: opslag.get('gde-update-reload'),
    melding: toegevoegd.some((e) => e.id === 'gde-nieuwe-versie'),
  };
}

let r = await draai({ nieuw: true });
assert.deepEqual(
  [r.herladen, r.start, r.merk, r.melding],
  [1, 0, 'gde-oud', false],
  'nieuwe bouw: herladen vóór het spel start, zonder melding',
);
r = await draai({});
assert.deepEqual([r.herladen, r.start], [0, 1], 'geen nieuwe bouw: gewoon starten');
r = await draai({ offline: true });
assert.deepEqual([r.herladen, r.start], [0, 1], 'offline: gewoon starten');
r = await draai({ nieuw: true, al: 'gde-oud' });
assert.deepEqual([r.herladen, r.start], [0, 1], 'al een keer herladen voor deze oude bouw: geen lus');
r = await draai({ controller: null });
assert.deepEqual([r.herladen, r.start], [0, 1], 'eerste bezoek: meteen starten');
console.log('web_update_reload_test: ok');
