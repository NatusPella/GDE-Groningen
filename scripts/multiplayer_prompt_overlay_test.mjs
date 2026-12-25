// Prioritized multiplayer prompt queue, exclusive J/N input, coopVraag(verhaalNodig),
// .sb-scherm overlay registration, and vrachtschermen.js gating.
//   node scripts/multiplayer_prompt_overlay_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { activeCoopPrompt, COOP_PROMPT_PRIORITY, zetInloop } from '../game/js/jnvraag.js';
import { coopVraag, VRAAG_INLOOP_MS, vraagOverlay } from '../game/js/controls.js';
import { heldOverlays, mayStartOverlay } from '../game/js/overlayrules.js';
import { SURFACES, mayShowSurface } from '../game/js/hudbus.js';
import { registerNarrative, resetNarrative, setNarrativeClock } from '../game/js/narrative.js';
import { setPauseMenuOpen } from '../game/js/pausestate.js';
import { ritKaartje } from '../game/js/freighthud.js';
import { toonRitkaartje, tikVrachtschermen, ruimVrachtschermen } from '../game/js/vrachtschermen.js';
import { tickCoopNet } from '../game/js/coopnet.js';
import { uitnodigingTik } from '../game/js/storygroupsnet.js';

// Stub sibling UI modules imported by coophud.js so this unit test runs standalone without 3D/DOM world setup.
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === './coopspelersui.js')
      return { url: 'data:text/javascript,export function updateSpelersOverlay() {}', shortCircuit: true };
    if (spec === './multiplayerphrasesradial.js')
      return { url: 'data:text/javascript,export function updatePhrasesRadial() {}', shortCircuit: true };
    if (spec === './contexthints.js')
      return { url: 'data:text/javascript,export function updateSamenHints() {}', shortCircuit: true };
    return next(spec, ctx);
  },
});
const { updatePartnerChip, toonBeloningKaart, toonHervatKaart } = await import('../game/js/coophud.js');

zetInloop(0);

let n = 0;
const test = (name, fn) => {
  fn();
  n++;
  console.log('ok ' + name);
};

// Minimal DOM stub with classList, dataset, and selector matching for coophud + vrachtschermen + overlayhold.
function makeDom() {
  function el(tag) {
    const classes = new Set();
    const node = {
      tag,
      id: '',
      children: [],
      style: {},
      dataset: {},
      attrs: {},
      _text: '',
      _html: '',
      removed: false,
      parentNode: null,
      listeners: {},
      classList: {
        add(...cs) {
          // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
          cs.forEach((c) => classes.add(c));
        },
        remove(...cs) {
          // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
          cs.forEach((c) => classes.delete(c));
        },
        toggle(c, force) {
          if (force === undefined) {
            if (classes.has(c)) classes.delete(c);
            else classes.add(c);
          } else if (force) classes.add(c);
          else classes.delete(c);
        },
        contains(c) {
          return classes.has(c);
        },
      },
      appendChild(c) {
        c.parentNode = this;
        this.children.push(c);
        return c;
      },
      append(...cs) {
        for (const c of cs)
          if (typeof c === 'string') this._text += c;
          else this.appendChild(c);
      },
      after(c) {
        this.next = c;
      },
      remove() {
        this.removed = true;
        if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((x) => x !== this);
      },
      setAttribute(k, v) {
        this.attrs[k] = v;
      },
      addEventListener(ev, fn) {
        // biome-ignore lint/suspicious/noAssignInExpressions: compacte nepomgeving in de test
        (this.listeners[ev] ||= []).push(fn);
      },
      querySelector(sel) {
        return queryAll(this, sel)[0] || null;
      },
      querySelectorAll(sel) {
        return queryAll(this, sel);
      },
    };
    Object.defineProperty(node, 'className', {
      get() {
        return [...classes].join(' ');
      },
      set(v) {
        classes.clear();
        String(v || '')
          .split(/\s+/)
          .filter(Boolean)
          // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
          .forEach((c) => classes.add(c));
      },
    });
    Object.defineProperty(node, 'textContent', {
      get() {
        return this._text + this.children.map((c) => c.textContent).join('');
      },
      set(v) {
        this._text = String(v);
        if (v === '') this.children = [];
      },
    });
    Object.defineProperty(node, 'innerHTML', {
      get() {
        return this._html;
      },
      set(v) {
        this._html = String(v);
      },
    });
    return node;
  }
  function matchesSimple(node, sel) {
    for (const part of sel.split(',').map((s) => s.trim())) {
      if (part === '.cp-meedoen' && node.classList.contains('cp-meedoen')) return true;
      if (part === '.sb-scherm' && node.classList.contains('sb-scherm')) return true;
      if (part === '.vracht-kaartje.on' && node.classList.contains('vracht-kaartje') && node.classList.contains('on'))
        return true;
      if (part === '.vracht-kaartje' && node.classList.contains('vracht-kaartje')) return true;
      if (
        part === '.cp-meedoen-tijd b' &&
        node.tag === 'b' &&
        node.parentNode &&
        node.parentNode.classList.contains('cp-meedoen-tijd')
      )
        return true;
      if (part === '#tune-menu.visible' && node.id === 'tune-menu' && node.classList.contains('visible')) return true;
    }
    return false;
  }
  function queryAll(root, sel, out = []) {
    for (const c of root.children) {
      if (matchesSimple(c, sel)) out.push(c);
      queryAll(c, sel, out);
    }
    return out;
  }
  const body = el('body');
  const hud = el('div');
  hud.id = 'hud';
  body.appendChild(hud);
  const listeners = {};
  const doc = {
    body,
    hud,
    documentElement: { classList: { contains: () => false } },
    createElement: el,
    getElementById: (id) => (id === 'hud' ? hud : null),
    querySelector: (sel) => queryAll(body, sel)[0] || null,
    querySelectorAll: (sel) => queryAll(body, sel),
    addEventListener(ev, fn) {
      // biome-ignore lint/suspicious/noAssignInExpressions: compacte nepomgeving in de test
      (listeners[ev] ||= []).push(fn);
    },
    removeEventListener(ev, fn) {
      listeners[ev] = (listeners[ev] || []).filter((x) => x !== fn);
    },
  };
  return doc;
}

test('activeCoopPrompt: wat verloopt gaat voor, stem > nodig > wacht > meedoen', () => {
  assert.deepEqual(COOP_PROMPT_PRIORITY, ['stem', 'nodig', 'wacht', 'meedoen']);
  const w = {
    coopWachtOp: { slot: 1, naam: 'Rik' },
    coopStem: { id: 1, soort: 'slaap', tekst: 'Slapen?', rest: 10 },
    coopUitnodiging: { label: 'Bezorgen', rest: 15 },
    verhaalNodig: { van: 2, naam: 'Sanne', sec: 20, rest: 15 },
  };
  assert.equal(activeCoopPrompt(w), 'stem');
  w.coopStem = null;
  assert.equal(activeCoopPrompt(w), 'nodig');
  w.verhaalNodig = null;
  assert.equal(activeCoopPrompt(w), 'wacht');
  w.coopWachtOp = null;
  assert.equal(activeCoopPrompt(w), 'meedoen');
  w.coopUitnodiging = null;
  assert.equal(activeCoopPrompt(w), null);
});

test('coophud renders at most one visible .cp-meedoen card in priority order', () => {
  const doc = makeDom();
  globalThis.document = doc;
  const w = {
    coopWachtOp: { slot: 1, naam: 'Rik' },
    coopStem: { id: 7, soort: 'slaap', tekst: 'Rik wil slapen', rest: 12 },
    coopUitnodiging: { label: 'Bezorgen', rest: 15 },
    verhaalNodig: { van: 2, naam: 'Sanne', sec: 20, rest: 15 },
  };
  updatePartnerChip(w);
  const cards = doc.querySelectorAll('.cp-meedoen');
  assert.equal(cards.length, 1, 'only one .cp-meedoen node exists in DOM');
  assert.equal(cards[0].dataset.prompt, 'stem');
  assert.match(cards[0].textContent, /Rik wil slapen/);
  w.coopStem = null;
  updatePartnerChip(w);
  assert.equal(cards[0].dataset.prompt, 'nodig');
  assert.match(cards[0].textContent, /Sanne wil samen met je spelen/);
  w.verhaalNodig = null;
  updatePartnerChip(w);
  assert.equal(cards[0].dataset.prompt, 'wacht');
  assert.match(cards[0].textContent, /Wachten op Rik/);
  w.coopWachtOp = null;
  updatePartnerChip(w);
  assert.equal(cards[0].dataset.prompt, 'meedoen');
  assert.match(cards[0].textContent, /Meedoen met Bezorgen\?/);
  assert.equal(doc.querySelectorAll('.cp-meedoen').length, 1);
  w.coopUitnodiging = null;
  updatePartnerChip(w);
  assert.equal(cards[0].style.display, 'none');
});

test('een uitnodiging die achter een andere vraag verloopt wordt gemeld (niet stil weg)', () => {
  const gezegd = [];
  const w = {
    verhaalNodig: { van: 2, naam: 'Sanne', sec: 20, rest: 0.01 },
    addMessage: (t) => gezegd.push(t),
    coopNet: { role: 'client', joined: true, session: { slot: 1, sendEvent: () => true } },
  };
  uitnodigingTik(w, 1, null);
  assert.equal(w.verhaalNodig, null);
  assert.ok(
    gezegd.some((t) => /Sanne is verlopen/.test(t)),
    JSON.stringify(gezegd),
  );
});

test('coopnet binds J/N input exclusively to the active prompt and leaves queued prompts untouched', () => {
  const sent = [];
  let pressed = new Set();
  const input = {
    wasPressed: (k) => pressed.has(k),
    consume: (k) => pressed.delete(k),
    isDown: () => false,
    axis: () => [0, 0],
  };
  const world = {
    time: 10,
    paused: false,
    uiPaused: false,
    input,
    coopNet: {
      role: 'client',
      joined: true,
      fixed: true,
      lokaal: 0,
      tSpelers: 0,
      klok: {},
      session: {
        slot: 1,
        status: 'ok',
        rtt: 0,
        joined: true,
        tick() {},
        setInput() {},
        world: () => null,
        sendEvent: (ev) => {
          sent.push(ev);
          return true;
        },
      },
    },
    coopWachtOp: { slot: 2, naam: 'Bram' },
    coopStem: { id: 9, soort: 'slaap', tekst: 'Slapen?', rest: 10 },
    coopUitnodiging: { label: 'Bezorgen', rest: 15 },
    verhaalNodig: { van: 2, naam: 'Sanne', sec: 20, rest: 15 },
  };

  const promptEvents = () => sent.filter((e) => e && ['stemantwoord', 'meedoenantwoord', 'vgvraag'].includes(e.k));

  // Eén J beantwoordt alleen de stemming, ook terwijl er iemand weg is
  pressed = new Set(['j']);
  tickCoopNet(world, 1 / 60);
  assert.equal(world.coopStem, null);
  assert.ok(world.coopUitnodiging && world.verhaalNodig);
  assert.equal(promptEvents().length, 1);
  assert.equal(promptEvents()[0].k, 'stemantwoord');

  // N: alleen de verhaalgroep-uitnodiging
  pressed = new Set(['n']);
  tickCoopNet(world, 1 / 60);
  assert.equal(world.verhaalNodig, null);
  assert.ok(world.coopUitnodiging);
  assert.equal(promptEvents()[1].k, 'vgvraag');
  assert.equal(promptEvents()[1].ja, false);

  // De wachtkaart heeft geen J/N: Meedoen? blijft staan
  pressed = new Set(['j']);
  tickCoopNet(world, 1 / 60);
  assert.ok(world.coopUitnodiging);
  assert.equal(promptEvents().length, 2);

  world.coopWachtOp = null;
  pressed = new Set(['j']);
  tickCoopNet(world, 1 / 60);
  assert.equal(world.coopUitnodiging, null);
  assert.equal(promptEvents()[2].k, 'meedoenantwoord');
});

test('coopVraag(w) detects world.verhaalNodig and preserves VRAAG_INLOOP_MS and vehicle overlay', () => {
  assert.equal(coopVraag({}), false);
  assert.equal(coopVraag({ verhaalNodig: { van: 1, naam: 'Sanne', sec: 20, rest: 18 } }), true);
  assert.equal(VRAAG_INLOOP_MS, 500);
  assert.deepEqual(vraagOverlay('vehicle'), { right: 'j', left: 'n' });
});

test('overlayrules and samenspelen.css register .sb-scherm and use --ds-laag-* token', () => {
  assert.deepEqual(
    [
      ...heldOverlays([
        'samenscherm',
        'keuze',
        'duelbalk',
        'prestatie',
        'vrachtkaart',
        'wijkkaart',
        'naamkaart',
        'locatie',
      ]),
    ].sort(),
    ['duelbalk', 'keuze', 'locatie', 'naamkaart', 'prestatie', 'vrachtkaart', 'wijkkaart'],
  );
  assert.ok(!mayStartOverlay('samenscherm', ['scherm']), 'pause menu holds .sb-scherm');
  assert.ok(!mayStartOverlay('samenscherm', ['resultaat']), 'mission result holds .sb-scherm');
  assert.ok(!mayStartOverlay('samenscherm', ['filmkaart']), 'cutscene card holds .sb-scherm');
  assert.ok(!mayStartOverlay('vrachtkaart', ['scherm']));
  assert.ok(!mayStartOverlay('vrachtkaart', ['resultaat']));
  assert.ok(!mayStartOverlay('vrachtkaart', ['filmkaart']));
  assert.ok(!mayStartOverlay('vrachtkaart', ['samenscherm']));
  const css = fs.readFileSync(new URL('../game/js/samenspelen.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /z-index:\s*7100/, 'raw z-index 7100 removed from samenspelen.css');
  assert.match(css, /\.sb-scherm\s*\{[^}]*z-index:\s*var\(--ds-laag-[a-z-]+\)/, '.sb-scherm uses a --ds-laag-* token');
});

test('vrachtschermen gates toonRitkaartje during cutscenes, menus, and .sb-scherm modals, and uses tokens', () => {
  const doc = makeDom();
  globalThis.document = doc;
  ruimVrachtschermen();
  resetNarrative();
  let clock = 100;
  let sceneOn = true;
  setNarrativeClock(() => clock);
  registerNarrative('scene', { active: () => sceneOn });
  setPauseMenuOpen(false);

  const k = ritKaartje({ what: 'bieten', tons: 20, client: 'Suikerhoek', km: 40, deadlineS: 3600, price: 900 });

  // Active cutscene defers card
  assert.equal(toonRitkaartje(k), false, 'deferred during cutscene');
  assert.equal(doc.querySelectorAll('.vracht-kaartje').length, 0);

  // Cutscene ends -> after TOAST_AFTER_SCENE, tikVrachtschermen displays deferred card inside #hud
  sceneOn = false;
  clock = 100;
  tikVrachtschermen(0.1, 0, 0); // registers scene end at t=100
  clock = 102;
  tikVrachtschermen(0.1, 0, 0);
  const kaart = doc.hud.querySelector('.vracht-kaartje');
  assert.ok(kaart, 'card mounts in #hud when present');
  assert.equal(kaart.style.display, '', 'deferred card appears once cutscene ends');
  assert.equal(kaart.style.cssText, undefined, 'no hardcoded inline cssText positioning');

  // Opening pause menu hides visible card and pauses countdown
  setPauseMenuOpen(true);
  tikVrachtschermen(5, 0, 0);
  assert.equal(kaart.style.display, 'none', 'hidden while pause menu is open');

  // Closing pause menu restores card
  setPauseMenuOpen(false);
  tikVrachtschermen(0.1, 0, 0);
  assert.equal(kaart.style.display, '', 'restored after pause menu closes');

  // Showing .sb-scherm reconnect dialog also holds freight card
  toonHervatKaart({ seconden: 12, naam: 'Rik' });
  tikVrachtschermen(0.1, 0, 0);
  assert.equal(kaart.style.display, 'none', 'hidden while .sb-scherm modal is open');

  // Cleanup
  for (const m of doc.querySelectorAll('.sb-scherm')) m.remove();
  ruimVrachtschermen();
  resetNarrative();
  setPauseMenuOpen(false);
  // Also verify toonBeloningKaart mounts .sb-scherm cleanly
  assert.equal(
    toonBeloningKaart({
      titel: 'Race',
      uitslag: [],
      kijkers: [],
      mijnSlot: 0,
      basis: 100,
      totaal: 100,
      bonus: 0,
      factor: 1,
      meedoen: true,
    }),
    true,
  );
  assert.equal(doc.querySelectorAll('.sb-scherm').length, 1);
  for (const m of doc.querySelectorAll('.sb-scherm')) m.remove();
});

test('SURFACES replaces own: exemptions for samen and vrachtschermen with explicit gates', () => {
  assert.equal(SURFACES.vrachtschermen.own, undefined);
  assert.ok(Array.isArray(SURFACES.vrachtschermen.gates) && SURFACES.vrachtschermen.gates.length >= 2);
  assert.equal(SURFACES.samen.own, undefined);
  assert.ok(Array.isArray(SURFACES.samen.gates) && SURFACES.samen.gates.length >= 1);
  assert.equal(mayShowSurface('vrachtschermen', { overlay: { active: ['scherm'] } }), false);
  assert.equal(mayShowSurface('samen', { overlay: { active: ['scherm'] } }), false);
  assert.equal(mayShowSurface('samen', { overlay: { active: ['locatie'] } }), true);
});

console.log(`multiplayer_prompt_overlay_test: ${n} tests ok`);
