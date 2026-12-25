// Instellingen vanuit het hoofdmenu (28-11, eigenaar: "gaat niet goed"): het pauzemenu (prestart) lag onder het hoofdmenu en de rail
// had een Spel-onderdeel dat een leeg paneel en een fout gaf. Deze test legt de twee vast; het beeld staat in de voor/na-pagina (.scr).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { PRESTART_SECTIONS, keuzekaartBlokkeertMenu } from '../game/js/pausestate.js';

// openHoofdmenu importeert savegame.js/saveslotsui.js (die three.js meenemen); deze test draait lichtgewicht zonder three.js
registerHooks({
  load(url, ctx, next) {
    if (/\/game\/js\/savegame\.js$/.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source:
          'export const hasSave = () => false; export const getSaveSummary = () => null; export const startNewSlot = () => true; export const ensureLatestSlot = () => {}; export const isFreshStart = () => true;',
      };
    }
    if (/\/game\/js\/saveslots\.js$/.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source:
          'export const listSlots = () => []; export const freeSlot = () => 1; export const readThumb = () => ""; export const markStay = () => {}; export const clearFresh = () => {};',
      };
    }
    if (/\/game\/js\/saveslotsui\.js$/.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const openSaveSlots = () => {};',
      };
    }
    return next(url, ctx);
  },
});
let n = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  n++;
};
const css = (f) => fs.readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');
// de z-index van de eerste regel met precies deze kiezer
const zVan = (bron, kiezer) => {
  const kop = kiezer.replace(/[.#]/g, (c) => `\\${c}`);
  const m = bron.match(new RegExp(`(?:^|\\n)${kop}\\s*\\{[^}]*?z-index:\\s*(\\d+|var\\(--ds-laag-[a-z-]+\\))`));
  if (!m) return null;
  if (/^\d+$/.test(m[1])) return Number(m[1]);
  // een laag uit het register (ds-tokens.css)
  const laag = m[1].match(/--ds-laag-([a-z-]+)/)[1];
  const t = css('ds-tokens.css').match(new RegExp(`--ds-laag-${laag}:\\s*(\\d+)`));
  return t ? Number(t[1]) : null;
};

// 1. het onderdeel Spel hoort niet in het menu boven het hoofdmenu: elk tabblad ervan is voor een lopend spel
ok(PRESTART_SECTIONS.includes('settings'), 'Instellingen staat in het menu boven het hoofdmenu');
ok(!PRESTART_SECTIONS.includes('spel'), 'Spel staat er niet in (alle tabbladen ervan zijn voor een lopend spel)');
ok(PRESTART_SECTIONS[0] === 'settings', 'Instellingen is het eerste onderdeel (de rail opent erop)');

// 2. de lagen: het pauzemenu in het hoofdmenu ligt boven het hoofdmenu (#online-start, .os-overlay)
const hoofdmenuZ = zVan(css('onlineconsent.css'), '.os-overlay');
const menuZ = zVan(css('pausemenu.css'), '#pause-menu.prestart');
ok(hoofdmenuZ > 0, 'het hoofdmenu heeft een laag');
ok(menuZ > hoofdmenuZ, `Instellingen (z ${menuZ}) ligt boven het hoofdmenu (z ${hoofdmenuZ})`);

// 3. het hoofdmenu wijkt zolang Instellingen open is (de kaart, niet de achtergrond)
ok(
  /body:has\(#pause-menu\.prestart\.visible\) #online-start\.sp-hm \.sp-hm-wrap\s*\{\s*visibility:\s*hidden/.test(
    css('ds-spel.css'),
  ),
  'de kaart van het hoofdmenu is verborgen zolang Instellingen open is',
);
// 4. de toetsen: een keuzekaart blokkeert het pauzemenu, behalve Instellingen die het hoofdmenu zelf opende (anders waren Escape en de pijlen daar dood)
ok(keuzekaartBlokkeertMenu(true, false) === true, 'een keuzekaart zonder Instellingen houdt de toetsen');
ok(keuzekaartBlokkeertMenu(true, true) === false, 'Instellingen vanuit het hoofdmenu krijgt de toetsen');
ok(keuzekaartBlokkeertMenu(false, false) === false, 'zonder keuzekaart blokkeert niets');

// 5. de voet van het laadscherm (#loading .bt-foot) lekt niet door #online-start heen; het logo blijft op hoge schermen zichtbaar
const ocCss = css('onlineconsent.css');
ok(
  /body:has\(#online-start\) #loading \.bt-foot[\s\S]*?\{[^}]*visibility:\s*hidden/.test(ocCss),
  'onlineconsent.css verbergt #loading .bt-foot zolang #online-start open staat',
);
ok(
  /@media \(max-height: 860px\) \{\s*body:has\(#online-start\) #loading \.bt-logo \{\s*visibility:\s*hidden;\s*\}\s*\}/.test(
    ocCss,
  ),
  'het logo van het laadscherm blijft op hoge schermen zichtbaar',
);
ok(
  /\.sp-hm-melding\[data-busy\]\s*\{\s*color:\s*var\(--ds-c-inkt-zacht\)/.test(css('ds-spel.css')),
  'ds-spel.css kleurt de laadmelding neutraal met --ds-c-inkt-zacht',
);

// 6. runtime: tijdens het laden van pausemenu.js blokkeert het hoofdmenu dubbele klikken, toetsen en hover, en herstelt het bij fout of sluiten
function maakNepDom() {
  const keyListeners = [];
  class NepEl {
    constructor(tag, attrs = {}) {
      this.tagName = tag.toUpperCase();
      this.attrs = new Map(Object.entries(attrs));
      this.dataset = {};
      for (const [k, v] of this.attrs) {
        if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
      }
      this.listeners = new Map();
      this.children = [];
      this.textContent = '';
      this.id = attrs.id || '';
      this.isConnected = false;
      this.classList = {
        set: new Set(),
        add(...cs) {
          // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
          cs.forEach((c) => this.set.add(c));
        },
        remove(...cs) {
          // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
          cs.forEach((c) => this.set.delete(c));
        },
        toggle(c, force) {
          const on = force === undefined ? !this.set.has(c) : !!force;
          if (on) this.set.add(c);
          else this.set.delete(c);
          return on;
        },
        contains(c) {
          return this.set.has(c);
        },
      };
    }
    set innerHTML(html) {
      this._html = html;
      this.children = [];
      for (const m of html.matchAll(/<button\b([^>]*)>/g)) {
        const raw = m[1];
        const attrs = {};
        for (const a of raw.matchAll(/([a-z0-9-]+)(?:="([^"]*)")?/gi)) attrs[a[1]] = a[2] ?? '';
        const btn = new NepEl('button', attrs);
        btn.isConnected = this.isConnected;
        this.children.push(btn);
      }
      if (/data-hm-melding/.test(html)) {
        const p = new NepEl('p', { 'data-hm-melding': '' });
        p.isConnected = this.isConnected;
        this.children.push(p);
      }
    }
    get innerHTML() {
      return this._html || '';
    }
    setAttribute(k, v) {
      this.attrs.set(k, String(v));
    }
    getAttribute(k) {
      return this.attrs.has(k) ? this.attrs.get(k) : null;
    }
    hasAttribute(k) {
      return this.attrs.has(k);
    }
    removeAttribute(k) {
      this.attrs.delete(k);
    }
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, []);
      this.listeners.get(ev).push(fn);
    }
    dispatch(ev, e = {}) {
      // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
      (this.listeners.get(ev) || []).forEach((fn) => fn(e));
    }
    closest(sel) {
      if (sel === '[data-hm]' && this.hasAttribute('data-hm')) return this;
      return null;
    }
    focus() {
      globalThis.document.activeElement = this;
    }
    querySelectorAll(sel) {
      if (sel === '[data-hm]') return this.children.filter((c) => c.hasAttribute('data-hm'));
      return [];
    }
    querySelector(sel) {
      if (sel === '[data-hm-melding]') return this.children.find((c) => c.hasAttribute('data-hm-melding')) || null;
      const hm = sel.match(/^\[data-hm="([^"]+)"\]$/);
      if (hm) return this.children.find((c) => c.getAttribute('data-hm') === hm[1]) || null;
      return null;
    }
    remove() {
      this.isConnected = false;
      this.children.forEach((c) => {
        c.isConnected = false;
      });
      const i = body.children.indexOf(this);
      if (i >= 0) body.children.splice(i, 1);
    }
  }
  const body = new NepEl('body');
  body.isConnected = true;
  body.appendChild = (el) => {
    el.isConnected = true;
    el.children.forEach((c) => {
      c.isConnected = true;
    });
    body.children.push(el);
    return el;
  };
  const opslag = new Map();
  globalThis.localStorage = {
    getItem: (k) => (opslag.has(k) ? opslag.get(k) : null),
    setItem: (k, v) => opslag.set(k, String(v)),
    removeItem: (k) => opslag.delete(k),
  };
  globalThis.window = globalThis;
  const origSetInterval = globalThis.setInterval;
  globalThis.setInterval = (...args) => {
    const id = origSetInterval(...args);
    if (id && typeof id.unref === 'function') id.unref();
    return id;
  };
  globalThis.addEventListener = (ev, fn) => {
    if (ev === 'keydown') keyListeners.push(fn);
  };
  globalThis.removeEventListener = (ev, fn) => {
    const i = keyListeners.indexOf(fn);
    if (i >= 0) keyListeners.splice(i, 1);
  };
  globalThis.document = {
    body,
    activeElement: null,
    createElement: (tag) => new NepEl(tag),
    getElementById: (id) => body.children.find((c) => c.id === id) || null,
    addEventListener() {},
    removeEventListener() {},
  };
  return {
    body,
    fireKey: (key) => {
      const ev = {
        key,
        preventDefault() {
          this.prevented = true;
        },
        stopPropagation() {
          this.stopped = true;
        },
      };
      // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
      [...keyListeners].forEach((fn) => fn(ev));
      return ev;
    },
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const dom = maakNepDom();
const { openHoofdmenu } = await import('../game/js/launchchoiceui.js');

// 6a. gelukt: dubbele klikken, andere knoppen, toetsen en hover worden tijdens het laden geblokkeerd
{
  let resolveImport;
  let loadCalls = 0;
  let pauseCalls = 0;
  let lastPauseArgs = null;
  const menuPromise = openHoofdmenu({
    loadPauseMenu: () => {
      loadCalls++;
      return new Promise((r) => {
        resolveImport = r;
      });
    },
  });
  await flush();
  const el = dom.body.children.find((c) => c.id === 'online-start');
  ok(!!el, 'hoofdmenu mount #online-start');
  const instBtn = el.querySelector('[data-hm="instellingen"]');
  const samenBtn = el.querySelector('[data-hm="samen"]');
  const melding = el.querySelector('[data-hm-melding]');
  ok(!!instBtn && !!samenBtn && !!melding, 'hoofdmenu heeft instellingen-, samen- en meldingelementen');

  el.dispatch('click', { target: instBtn });
  ok(loadCalls === 1, 'klik op Instellingen start één import van pausemenu.js');
  ok(
    instBtn.getAttribute('aria-busy') === 'true' && instBtn.getAttribute('aria-disabled') === 'true',
    'knop Instellingen toont aria-busy en aria-disabled tijdens laden',
  );
  ok(
    melding.textContent === 'Instellingen laden…' && melding.hasAttribute('data-busy'),
    'melding toont laadtekst met data-busy',
  );

  // overlappende klikken, toetsen en hover doen niets zolang de import loopt
  el.dispatch('click', { target: instBtn });
  el.dispatch('click', { target: samenBtn });
  dom.fireKey('ArrowDown');
  dom.fireKey('Enter');
  samenBtn.dispatch('mouseenter');
  ok(loadCalls === 1, 'tweede klik tijdens laden start geen tweede import');
  ok(
    instBtn.getAttribute('aria-current') === 'true' && samenBtn.getAttribute('aria-current') === 'false',
    'focus/hover verschuift niet tijdens laden',
  );
  ok(el.isConnected, 'klik op Samen sluit het menu niet zolang Instellingen laadt');

  resolveImport({
    openPauseMenu: (...args) => {
      pauseCalls++;
      lastPauseArgs = args;
    },
  });
  await flush();
  ok(
    pauseCalls === 1 && lastPauseArgs[0] === 'settings' && lastPauseArgs[1].prestart === true,
    'na het laden opent openPauseMenu eenmalig met settings/prestart',
  );
  ok(
    !instBtn.hasAttribute('aria-busy') && !instBtn.hasAttribute('aria-disabled'),
    'aria-busy en aria-disabled worden in finally opgeruimd',
  );
  ok(
    melding.textContent === '' && !melding.hasAttribute('data-busy'),
    'laadmelding en data-busy zijn weg na het laden',
  );

  el.dispatch('click', { target: samenBtn });
  ok((await menuPromise) === 'samen', 'na het laden reageert het hoofdmenu weer op keuzes');
}

// 6b. fout: bij een mislukte import worden vlag en attributen gereset, staat de foutmelding zonder data-busy en komt de focus terug
{
  let rejectImport;
  const origWarn = console.warn;
  console.warn = () => {};
  try {
    const menuPromise = openHoofdmenu({
      loadPauseMenu: () =>
        new Promise((_, rej) => {
          rejectImport = rej;
        }),
    });
    await flush();
    const el = dom.body.children.find((c) => c.id === 'online-start');
    const instBtn = el.querySelector('[data-hm="instellingen"]');
    const samenBtn = el.querySelector('[data-hm="samen"]');
    const melding = el.querySelector('[data-hm-melding]');

    el.dispatch('click', { target: instBtn });
    globalThis.document.activeElement = null;
    rejectImport(new Error('netwerkfout'));
    await flush();

    ok(
      !instBtn.hasAttribute('aria-busy') && !instBtn.hasAttribute('aria-disabled'),
      'bij fout worden aria-busy en aria-disabled gereset',
    );
    ok(
      melding.textContent === 'Instellingen openen lukte niet.' && !melding.hasAttribute('data-busy'),
      'bij fout toont de melding rood zonder data-busy',
    );
    ok(globalThis.document.activeElement === instBtn, 'bij fout herstelt zet(nu) de focus op de gekozen knop');

    el.dispatch('click', { target: samenBtn });
    ok((await menuPromise) === 'samen', 'na een fout is het hoofdmenu weer ontgrendeld');
  } finally {
    console.warn = origWarn;
  }
}

// 6c. gesloten voor resolve: als #online-start al weg is voordat pausemenu.js binnenkomt, opent openPauseMenu niet over het spel
{
  let resolveImport;
  let pauseCalls = 0;
  openHoofdmenu({
    loadPauseMenu: () =>
      new Promise((r) => {
        resolveImport = r;
      }),
  });
  await flush();
  const el = dom.body.children.find((c) => c.id === 'online-start');
  const instBtn = el.querySelector('[data-hm="instellingen"]');
  const melding = el.querySelector('[data-hm-melding]');

  el.dispatch('click', { target: instBtn });
  el.remove(); // #online-start unmounts before import resolves
  resolveImport({
    openPauseMenu: () => {
      pauseCalls++;
    },
  });
  await flush();

  ok(pauseCalls === 0, 'openPauseMenu wordt overgeslagen als #online-start al is gesloten');
  ok(
    !instBtn.hasAttribute('aria-busy') && !instBtn.hasAttribute('aria-disabled') && !melding.hasAttribute('data-busy'),
    'finally ruimt attributen ook op na unmount',
  );
}

console.log(`hoofdmenu_instellingen_test: ${n} controles ok`);
