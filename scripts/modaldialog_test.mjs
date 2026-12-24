// Unit and integration tests for the shared modal lifecycle controller (game/js/modaldialog.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

class FakeElement {
  constructor(tagName, doc, attrs = {}) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = doc;
    this.parentElement = null;
    this.children = [];
    this.attrs = new Map();
    this.inert = false;
    this.hidden = false;
    this.disabled = false;
    this.id = '';
    this.className = '';
    this.focusCount = 0;
    this.blurCount = 0;
    for (const [k, v] of Object.entries(attrs)) {
      this.setAttribute(k, v);
    }
  }

  get isConnected() {
    let curr = this;
    while (curr) {
      if (curr === this.ownerDocument.documentElement) return true;
      curr = curr.parentElement;
    }
    return false;
  }

  setAttribute(name, value) {
    const str = String(value);
    this.attrs.set(name, str);
    if (name === 'id') this.id = str;
    if (name === 'class') this.className = str;
  }

  getAttribute(name) {
    return this.attrs.has(name) ? this.attrs.get(name) : null;
  }

  removeAttribute(name) {
    this.attrs.delete(name);
    if (name === 'id') this.id = '';
    if (name === 'class') this.className = '';
  }

  appendChild(child) {
    if (child.parentElement) child.parentElement.removeChild(child);
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
    }
    return child;
  }

  remove() {
    if (this.parentElement) this.parentElement.removeChild(this);
  }

  contains(node) {
    let curr = node;
    while (curr) {
      if (curr === this) return true;
      curr = curr.parentElement;
    }
    return false;
  }

  focus() {
    this.focusCount += 1;
    this.ownerDocument.activeElement = this;
  }

  blur() {
    this.blurCount += 1;
    if (this.ownerDocument.activeElement === this) {
      this.ownerDocument.activeElement = this.ownerDocument.body;
    }
  }

  getClientRects() {
    return this.hidden ? [] : [{ width: 100, height: 32 }];
  }

  matchesSingle(sel) {
    const s = sel.trim();
    if (s === '[hidden]') return this.hidden || this.getAttribute('hidden') !== null;
    if (s === '[inert]') return Boolean(this.inert) || this.getAttribute('inert') !== null;
    if (s === 'details:not([open])') return this.tagName === 'DETAILS' && this.getAttribute('open') === null;
    if (s === 'a[href]') return this.tagName === 'A' && this.getAttribute('href') !== null;
    if (s === 'area[href]') return this.tagName === 'AREA' && this.getAttribute('href') !== null;
    if (s === 'button:not([disabled])') return this.tagName === 'BUTTON' && !this.disabled;
    if (s === 'input:not([disabled]):not([type="hidden"])') {
      return this.tagName === 'INPUT' && !this.disabled && this.getAttribute('type') !== 'hidden';
    }
    if (s === 'select:not([disabled])') return this.tagName === 'SELECT' && !this.disabled;
    if (s === 'textarea:not([disabled])') return this.tagName === 'TEXTAREA' && !this.disabled;
    if (s === 'summary') return this.tagName === 'SUMMARY';
    if (s === '[tabindex]:not([tabindex="-1"])') {
      const ti = this.getAttribute('tabindex');
      return ti !== null && ti !== '-1';
    }
    if (s === '[contenteditable="true"]') return this.getAttribute('contenteditable') === 'true';
    if (s === '[role="dialog"]') return this.getAttribute('role') === 'dialog';
    if (s === '[role="alertdialog"]') return this.getAttribute('role') === 'alertdialog';
    if (s.startsWith('#')) return this.id === s.slice(1);
    if (s.startsWith('.')) return this.className.split(/\s+/).includes(s.slice(1));
    return this.tagName === s.toUpperCase();
  }

  matches(selector) {
    return selector.split(',').some((part) => this.matchesSingle(part));
  }

  closest(selector) {
    let curr = this;
    while (curr) {
      if (curr.matches(selector)) return curr;
      curr = curr.parentElement;
    }
    return null;
  }

  querySelectorAll(selector) {
    const out = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (child.matches(selector)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

function createFakeDom() {
  const listeners = [];
  const win = {
    listeners,
    addEventListener(type, fn, capture) {
      listeners.push({ type, fn, capture: Boolean(capture) });
    },
    removeEventListener(type, fn, capture) {
      const idx = listeners.findIndex((l) => l.type === type && l.fn === fn && l.capture === Boolean(capture));
      if (idx >= 0) listeners.splice(idx, 1);
    },
    getComputedStyle() {
      return { display: 'block', visibility: 'visible' };
    },
    dispatchKey(key, opts = {}) {
      let prevented = false;
      let stopped = false;
      const evt = {
        key,
        shiftKey: Boolean(opts.shiftKey),
        ctrlKey: Boolean(opts.ctrlKey),
        metaKey: Boolean(opts.metaKey),
        altKey: Boolean(opts.altKey),
        repeat: Boolean(opts.repeat),
        target: opts.target || doc.activeElement,
        preventDefault() { prevented = true; },
        stopPropagation() { stopped = true; },
        stopImmediatePropagation() { stopped = true; },
      };
      for (const l of [...listeners]) {
        if (l.type === 'keydown') l.fn(evt);
      }
      return { prevented, stopped };
    },
  };

  const doc = {
    defaultView: win,
    documentElement: null,
    body: null,
    activeElement: null,
    createElement(tag, attrs) {
      return new FakeElement(tag, doc, attrs);
    },
    querySelector(sel) {
      return doc.documentElement.querySelector(sel);
    },
    querySelectorAll(sel) {
      return doc.documentElement.querySelectorAll(sel);
    },
  };
  doc.documentElement = new FakeElement('html', doc);
  doc.body = new FakeElement('body', doc);
  doc.documentElement.appendChild(doc.body);
  doc.activeElement = doc.body;
  return { doc, win };
}

const { doc, win } = createFakeDom();
globalThis.window = win;
globalThis.document = doc;

const modal = await import('../game/js/modaldialog.js');

// Build representative page tree matching game/index.html.
const startScreen = doc.createElement('div', { id: 'start-screen' });
const stage = doc.createElement('div', { class: 'gm-stage' });
const triggerBtn = doc.createElement('button', { id: 'open-news-btn' });
const newsModal = doc.createElement('div', { class: 'ss-news' });
const newsLink = doc.createElement('a', { href: 'https://example.com' });
const newsClose = doc.createElement('button', { class: 'ss-news-sluit' });
newsModal.appendChild(newsLink);
newsModal.appendChild(newsClose);
stage.appendChild(triggerBtn);
stage.appendChild(newsModal);
startScreen.appendChild(stage);

const game3d = doc.createElement('canvas', { id: 'game3d' });
const hud = doc.createElement('div', { id: 'hud' });
const scriptTag = doc.createElement('script');
doc.body.appendChild(startScreen);
doc.body.appendChild(game3d);
doc.body.appendChild(hud);
doc.body.appendChild(scriptTag);

// 1. Nested modal inside #start-screen > .gm-stage (.ss-news)
triggerBtn.focus();
let newsDismissed = 0;
const newsHandle = modal.openModal(newsModal, {
  role: 'dialog',
  dismissible: true,
  onDismiss: () => {
    newsDismissed += 1;
    newsHandle.close();
  },
  initialFocus: newsClose,
});

assert.equal(newsModal.getAttribute('role'), 'dialog');
assert.equal(newsModal.getAttribute('aria-modal'), 'true');
assert.equal(modal.getTopModal(), newsModal);
assert.equal(modal.isModalTop(newsModal), true);
assert.equal(doc.activeElement, newsClose, 'initialFocus should receive focus');
assert.equal(triggerBtn.inert, true, 'sibling inside .gm-stage should be inert');
assert.equal(triggerBtn.getAttribute('aria-hidden'), 'true');
assert.equal(game3d.inert, true, '#game3d should be inert');
assert.equal(hud.inert, true, '#hud should be inert');
assert.equal(startScreen.inert, false, 'ancestor #start-screen must not be inert');
assert.equal(scriptTag.inert, false, 'script tags must not be marked inert');
assert.equal(win.listeners.length, 1, 'global keydown listener should be attached once');

// Tab wraps strictly inside .ss-news (newsClose -> newsLink -> newsClose).
let res = win.dispatchKey('Tab');
assert.equal(res.prevented, true);
assert.equal(doc.activeElement, newsLink, 'Tab should wrap from last button to first link');
res = win.dispatchKey('Tab', { shiftKey: true });
assert.equal(res.prevented, true);
assert.equal(doc.activeElement, newsClose, 'Shift+Tab should wrap back to last button');

// Escape dismisses .ss-news and restores focus to triggerBtn.
res = win.dispatchKey('Escape');
assert.equal(res.prevented, true);
assert.equal(newsDismissed, 1);
assert.equal(modal.getTopModal(), null);
assert.equal(doc.activeElement, triggerBtn, 'closing modal should restore focus to opener');
assert.equal(triggerBtn.inert, false);
assert.equal(triggerBtn.getAttribute('aria-hidden'), null);
assert.equal(game3d.inert, false);
assert.equal(hud.inert, false);
assert.equal(win.listeners.length, 0, 'global keydown listener should be removed when stack is empty');

// 2. Stacked modal with nested alertdialog (#saveslots -> .ssl-over)
const saveSlots = doc.createElement('div', { id: 'saveslots', role: 'dialog' });
const slotsBody = doc.createElement('div', { class: 'ssl-body' });
const slotBtn1 = doc.createElement('button', { id: 'slot-1' });
const slotDelBtn = doc.createElement('button', { id: 'slot-del' });
slotsBody.appendChild(slotBtn1);
slotsBody.appendChild(slotDelBtn);
saveSlots.appendChild(slotsBody);
doc.body.appendChild(saveSlots);

const slotsHandle = modal.openModal(saveSlots, {
  role: 'dialog',
  dismissible: false,
  initialFocus: slotBtn1,
});
assert.equal(saveSlots.getAttribute('aria-modal'), 'true');
assert.equal(startScreen.inert, true);
assert.equal(game3d.inert, true);
assert.equal(hud.inert, true);

// Non-dismissible modal ignores Escape.
res = win.dispatchKey('Escape');
assert.equal(res.prevented, false);
assert.equal(modal.getTopModal(), saveSlots);

// Push nested alertdialog inside #saveslots.
slotDelBtn.focus();
const confirmOverlay = doc.createElement('div', { class: 'ssl-over', role: 'alertdialog' });
const confirmCancel = doc.createElement('button', { id: 'confirm-cancel' });
const confirmOk = doc.createElement('button', { id: 'confirm-ok' });
confirmOverlay.appendChild(confirmCancel);
confirmOverlay.appendChild(confirmOk);
saveSlots.appendChild(confirmOverlay);

let confirmClosed = 0;
const confirmHandle = modal.openModal(confirmOverlay, {
  role: 'alertdialog',
  dismissible: true,
  onDismiss: () => {
    confirmClosed += 1;
    confirmOverlay.remove();
    confirmHandle.close();
  },
  initialFocus: confirmCancel,
});

assert.equal(confirmOverlay.getAttribute('aria-modal'), 'true');
assert.equal(modal.getModalStack().length, 2);
assert.equal(modal.isModalTop(confirmOverlay), true);
assert.equal(modal.hasModalAbove(saveSlots), true);
assert.equal(slotsBody.inert, true, 'parent modal content should be inert while nested alertdialog is open');
assert.equal(slotsBody.getAttribute('aria-hidden'), 'true');
assert.equal(saveSlots.inert, false, 'ancestor #saveslots must remain non-inert');
assert.equal(doc.activeElement, confirmCancel);

// Tab stays inside confirmOverlay.
win.dispatchKey('Tab');
assert.equal(doc.activeElement, confirmOk);
win.dispatchKey('Tab');
assert.equal(doc.activeElement, confirmCancel);

// Escape closes only the nested alertdialog and restores parent interactivity & focus.
win.dispatchKey('Escape');
assert.equal(confirmClosed, 1);
assert.equal(modal.getTopModal(), saveSlots);
assert.equal(modal.hasModalAbove(saveSlots), false);
assert.equal(slotsBody.inert, false, 'parent modal content should be interactive again');
assert.equal(slotsBody.getAttribute('aria-hidden'), null);
assert.equal(startScreen.inert, true, 'background must remain inert while #saveslots is still open');
assert.equal(doc.activeElement, slotDelBtn, 'focus should return to the button that opened the alertdialog');

// 3. Fallback focus when original opener is detached before modal closes.
const tempOpener = doc.createElement('button', { id: 'temp-opener' });
doc.body.appendChild(tempOpener);
const fallbackBtn = doc.createElement('button', { id: 'fallback-btn' });
doc.body.appendChild(fallbackBtn);
slotsHandle.close();
saveSlots.remove();

tempOpener.focus();
const tempModal = doc.createElement('div', { id: 'temp-modal' });
const tempBtn = doc.createElement('button', { id: 'temp-btn' });
tempModal.appendChild(tempBtn);
doc.body.appendChild(tempModal);

const tempHandle = modal.openModal(tempModal, {
  fallbackFocus: () => fallbackBtn,
});
assert.equal(doc.activeElement, tempBtn);
tempOpener.remove();
tempHandle.close();
tempModal.remove();
assert.equal(doc.activeElement, fallbackBtn, 'should use fallbackFocus when original trigger is disconnected');
assert.equal(win.listeners.length, 0);

// 4. Static integration checks across all adopted modal modules.
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const adoptedModules = [
  'game/js/startscreen.js',
  'game/js/coopoverlay.js',
  'game/js/career_choice_ui.js',
  'game/js/coophud.js',
  'game/js/gfxprofile.js',
  'game/js/saveslotsui.js',
  'game/js/spelbevestig.js',
  'game/js/multiplayerprelobbyui.js',
  'game/js/quitconfirmui.js',
  'game/js/onlineconsentui.js',
  'game/js/launchchoiceui.js',
  'game/js/pausemenu.js',
  'game/js/shopui.js',
  'game/js/bezitui.js',
  'game/js/spullen.js',
  'game/js/mapview.js',
  'game/js/actionradialui.js',
  'game/js/multiplayerphrasesradial.js',
];

for (const mod of adoptedModules) {
  const src = read(mod);
  assert.match(src, /from\s+['"]\.\/modaldialog\.js['"]/, `${mod} must import modaldialog.js`);
  assert.match(src, /\bopenModal\(/, `${mod} must register its modal via openModal(...)`);
}

// index.html .ss-news has aria-modal="true"
const indexHtml = read('game/index.html');
assert.match(indexHtml, /class="ss-news"[^>]*role="dialog"[^>]*aria-modal="true"/);

// startscreen.js does not swallow Enter on links or buttons inside .ss-news
const startscreenSrc = read('game/js/startscreen.js');
assert.match(startscreenSrc, /closest\(['"]a\[href\], button, summary, input, select, textarea['"]\)/);

// saveslotsui.js marks every alertdialog element with aria-modal="true"
const saveslotsSrc = read('game/js/saveslotsui.js');
const alertDialogTags = saveslotsSrc.match(/<[^>]*role="alertdialog"[^>]*>/g) || [];
assert.ok(alertDialogTags.length >= 5, 'expected at least 5 alertdialogs in saveslotsui.js');
for (const tag of alertDialogTags) {
  assert.match(tag, /aria-modal="true"/, `alertdialog missing aria-modal="true": ${tag}`);
}

// pausemenu.js and shopui.js no longer call document.activeElement.blur()
assert.doesNotMatch(read('game/js/pausemenu.js'), /document\.activeElement\?\.blur\(\)/);
assert.doesNotMatch(read('game/js/shopui.js'), /document\.activeElement\?\.blur\(\)/);

// bezitkoop.js and spullen.js include aria-modal="true"
assert.match(read('game/js/bezitkoop.js'), /role="dialog"[^>]*aria-modal="true"/);
assert.match(read('game/js/spullen.js'), /role="alertdialog"[^>]*aria-modal="true"/);

console.log('modaldialog_test: OK');
