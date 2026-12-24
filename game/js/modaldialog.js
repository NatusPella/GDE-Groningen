// Shared modal dialog lifecycle controller with ordered stack and inert sibling management.
// Reuses trapTabInCard and bewaarFocus from listnav.js so every top-level and nested modal
// dialog shares consistent ARIA roles, inert isolation, Tab wrapping, Escape dismissal, and
// trigger focus restoration (WCAG 2.2 SC 2.1.1, 2.1.2, 2.4.3, 4.1.2).
import { trapTabInCard, bewaarFocus } from './listnav.js';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

const SKIP_INERT_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT', 'TEMPLATE']);

const stack = [];
const managedInert = new Map();
let globalKeyBound = false;

function getDoc(el) {
  if (el && el.ownerDocument) return el.ownerDocument;
  return typeof document !== 'undefined' ? document : null;
}

function getWin(doc) {
  if (doc && doc.defaultView) return doc.defaultView;
  return typeof window !== 'undefined' ? window : null;
}

function isConnectedNode(el) {
  return Boolean(el && el.isConnected !== false);
}

function isElementVisible(el, doc) {
  if (!el || !isConnectedNode(el)) return false;
  if (el.hidden || el.inert) return false;
  if (typeof el.closest === 'function') {
    if (el.closest('[hidden], [inert]')) return false;
    const closedDetails = el.closest('details:not([open])');
    if (closedDetails) {
      const firstSummary = typeof closedDetails.querySelector === 'function'
        ? closedDetails.querySelector(':scope > summary') || closedDetails.querySelector('summary')
        : null;
      if (el !== firstSummary) return false;
    }
  }
  const win = getWin(doc);
  if (win && typeof win.getComputedStyle === 'function') {
    try {
      const style = win.getComputedStyle(el);
      if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    } catch {
      // Ignore mock DOM nodes that are not real Element instances.
    }
  }
  if (typeof el.getClientRects === 'function') {
    try {
      if (el.getClientRects().length === 0) return false;
    } catch {
      // Ignore mock DOM errors.
    }
  }
  return true;
}

/**
 * Returns visible, enabled focusable descendants inside `container`.
 */
export function getFocusableElements(container) {
  if (!container || typeof container.querySelectorAll !== 'function') return [];
  const doc = getDoc(container);
  let candidates;
  try {
    candidates = [...container.querySelectorAll(FOCUSABLE_SELECTOR)];
  } catch {
    return [];
  }
  return candidates.filter((el) => !el.disabled && isElementVisible(el, doc));
}

function ensureDialogSemantics(el, role, ariaModal) {
  if (!el || typeof el.setAttribute !== 'function') return;
  const hasRole = typeof el.getAttribute === 'function' && Boolean(el.getAttribute('role'));
  if (!hasRole && role) el.setAttribute('role', role);
  if (ariaModal) {
    el.setAttribute('aria-modal', 'true');
    if (typeof el.querySelectorAll === 'function') {
      try {
        for (const inner of el.querySelectorAll('[role="dialog"], [role="alertdialog"]')) {
          if (typeof inner.setAttribute === 'function' && (!inner.getAttribute || !inner.getAttribute('aria-modal'))) {
            inner.setAttribute('aria-modal', 'true');
          }
        }
      } catch {
        // Ignore mock DOM selector limitations.
      }
    }
  }
}

function restoreElementInert(el, prev) {
  try {
    el.inert = prev.inert;
  } catch {
    // Ignore read-only or mock properties.
  }
  if (typeof el.setAttribute === 'function' && typeof el.removeAttribute === 'function') {
    if (prev.ariaHidden === null) el.removeAttribute('aria-hidden');
    else el.setAttribute('aria-hidden', prev.ariaHidden);
  }
}

function collectInertSiblings(topElement, doc) {
  const desired = new Set();
  if (!topElement || !doc) return desired;
  let curr = topElement;
  while (curr && curr.parentElement) {
    const parent = curr.parentElement;
    const children = parent.children ? [...parent.children] : [];
    for (const sib of children) {
      if (sib === curr) continue;
      if (sib.tagName && SKIP_INERT_TAGS.has(String(sib.tagName).toUpperCase())) continue;
      desired.add(sib);
    }
    if (parent === doc.body || parent === doc.documentElement) break;
    curr = parent;
  }
  return desired;
}

function pruneDisconnected() {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (!isConnectedNode(stack[i].element)) stack.splice(i, 1);
  }
}

/**
 * Recomputes inert and aria-hidden state for all siblings outside the topmost modal.
 */
export function syncModalStack() {
  pruneDisconnected();
  const top = stack.length ? stack[stack.length - 1] : null;
  const doc = top ? getDoc(top.element) : null;
  const desired = top && top.inert !== false ? collectInertSiblings(top.element, doc) : new Set();

  for (const [el, prev] of [...managedInert.entries()]) {
    if (!desired.has(el)) {
      restoreElementInert(el, prev);
      managedInert.delete(el);
    }
  }

  for (const el of desired) {
    if (!managedInert.has(el)) {
      const prevAriaHidden = typeof el.getAttribute === 'function' ? el.getAttribute('aria-hidden') : null;
      managedInert.set(el, { inert: Boolean(el.inert), ariaHidden: prevAriaHidden });
      try {
        el.inert = true;
      } catch {
        // Ignore mock elements where inert cannot be assigned.
      }
      if (typeof el.setAttribute === 'function') el.setAttribute('aria-hidden', 'true');
    }
  }

  syncGlobalKeyListener();
}

function resolveFocusTarget(target, container) {
  if (target === false) return null;
  if (typeof target === 'function') return target(container);
  if (typeof target === 'string' && container && typeof container.querySelector === 'function') {
    return container.querySelector(target);
  }
  if (target && typeof target.focus === 'function') return target;
  return null;
}

function focusElementSafely(el) {
  if (!el || !isConnectedNode(el) || typeof el.focus !== 'function') return false;
  try {
    el.focus({ preventScroll: true });
    return true;
  } catch {
    try {
      el.focus();
      return true;
    } catch {
      return false;
    }
  }
}

function moveInitialFocus(entry) {
  if (entry.initialFocus === false) return;
  const explicit = resolveFocusTarget(entry.initialFocus, entry.element);
  if (explicit && focusElementSafely(explicit)) return;

  const focusables = typeof entry.getFocusables === 'function'
    ? entry.getFocusables(entry.element)
    : getFocusableElements(entry.element);
  if (focusables.length && focusElementSafely(focusables[0])) return;

  if (entry.element && typeof entry.element.focus === 'function') {
    if (typeof entry.element.getAttribute === 'function' && entry.element.getAttribute('tabindex') === null && typeof entry.element.setAttribute === 'function') {
      entry.element.setAttribute('tabindex', '-1');
    }
    focusElementSafely(entry.element);
  }
}

function onGlobalKeyDown(e) {
  if (!stack.length) return;
  pruneDisconnected();
  if (!stack.length) {
    syncModalStack();
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  const top = stack[stack.length - 1];
  if (!top) return;

  if (e.key === 'Tab' && top.trapTab !== false) {
    if (typeof top.shouldTrapTab === 'function' && !top.shouldTrapTab(e, top.element)) return;
    const list = typeof top.getFocusables === 'function'
      ? top.getFocusables(top.element)
      : getFocusableElements(top.element);
    const doc = getDoc(top.element);
    const active = doc ? doc.activeElement : null;
    const next = trapTabInCard(list, active, Boolean(e.shiftKey));
    e.preventDefault();
    if (typeof e.stopPropagation === 'function') e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
    if (next) focusElementSafely(next);
    else if (top.element) focusElementSafely(top.element);
    return;
  }

  if (e.key === 'Escape' && top.dismissible) {
    if (e.repeat) return;
    if (typeof top.onDismiss === 'function') {
      e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      top.onDismiss(e);
    }
  }
}

function syncGlobalKeyListener() {
  const win = typeof window !== 'undefined' ? window : null;
  if (!win || typeof win.addEventListener !== 'function' || typeof win.removeEventListener !== 'function') return;
  if (stack.length > 0 && !globalKeyBound) {
    win.addEventListener('keydown', onGlobalKeyDown, true);
    globalKeyBound = true;
  } else if (stack.length === 0 && globalKeyBound) {
    win.removeEventListener('keydown', onGlobalKeyDown, true);
    globalKeyBound = false;
  }
}

/**
 * Registers a modal element on the ordered modal stack, sets ARIA attributes,
 * marks sibling containers inert, traps Tab/Shift+Tab, handles Escape dismissal,
 * and restores focus on close.
 */
export function openModal(element, options = {}) {
  if (!element) {
    return {
      element: null,
      close() {},
      update() {},
      isTop: () => false,
    };
  }

  const doc = getDoc(element);
  const existingIdx = stack.findIndex((item) => item.element === element);
  if (existingIdx >= 0) {
    const existing = stack[existingIdx];
    Object.assign(existing, options);
    ensureDialogSemantics(element, existing.role, existing.ariaModal !== false);
    if (existingIdx !== stack.length - 1) {
      stack.splice(existingIdx, 1);
      stack.push(existing);
    }
    syncModalStack();
    return existing.handle;
  }

  const savedFocus = options.restoreFocus === false ? null : bewaarFocus(doc);
  const entry = {
    element,
    role: options.role || 'dialog',
    ariaModal: options.ariaModal !== false,
    dismissible: options.dismissible !== false,
    onDismiss: options.onDismiss || null,
    trapTab: options.trapTab !== false,
    shouldTrapTab: options.shouldTrapTab || null,
    getFocusables: options.getFocusables || null,
    initialFocus: options.initialFocus,
    restoreFocus: options.restoreFocus !== false,
    fallbackFocus: options.fallbackFocus || null,
    inert: options.inert !== false,
    savedFocus,
    closed: false,
    handle: null,
  };

  const close = (closeOpts = {}) => {
    if (entry.closed) return;
    entry.closed = true;
    const idx = stack.indexOf(entry);
    if (idx >= 0) stack.splice(idx, 1);
    syncModalStack();

    const shouldRestore = closeOpts.restoreFocus !== undefined ? closeOpts.restoreFocus : entry.restoreFocus;
    if (shouldRestore) {
      const before = doc ? doc.activeElement : null;
      if (entry.savedFocus) {
        try {
          entry.savedFocus();
        } catch {
          // Ignore focus errors on detached elements.
        }
      }
      const after = doc ? doc.activeElement : null;
      const stillInsideClosed = Boolean(
        after && entry.element && typeof entry.element.contains === 'function' && entry.element.contains(after)
      );
      if (!after || after === doc.body || stillInsideClosed || (before === after && stillInsideClosed)) {
        const fallback = resolveFocusTarget(closeOpts.fallbackFocus !== undefined ? closeOpts.fallbackFocus : entry.fallbackFocus, doc);
        if (fallback && focusElementSafely(fallback)) return;
        if (stillInsideClosed && after && typeof after.blur === 'function') {
          try {
            after.blur();
          } catch {
            // Ignore blur errors.
          }
        }
      }
    }
  };

  if (entry.dismissible && !entry.onDismiss) {
    entry.onDismiss = () => close();
  }

  const handle = {
    element,
    close,
    update(nextOpts = {}) {
      if (entry.closed) return;
      Object.assign(entry, nextOpts);
      if (entry.dismissible && !entry.onDismiss) entry.onDismiss = () => close();
      ensureDialogSemantics(element, entry.role, entry.ariaModal !== false);
      syncModalStack();
    },
    isTop: () => !entry.closed && stack.length > 0 && stack[stack.length - 1] === entry,
  };
  entry.handle = handle;

  ensureDialogSemantics(element, entry.role, entry.ariaModal !== false);
  stack.push(entry);
  syncModalStack();
  moveInitialFocus(entry);
  return handle;
}

export function closeModal(target, closeOpts) {
  if (!target) return;
  if (typeof target.close === 'function') {
    target.close(closeOpts);
    return;
  }
  const entry = stack.find((item) => item.element === target);
  if (entry) entry.handle.close(closeOpts);
}

export function getTopModal() {
  pruneDisconnected();
  return stack.length ? stack[stack.length - 1].element : null;
}

export function getModalStack() {
  pruneDisconnected();
  return stack.map((item) => item.element);
}

export function isModalTop(element) {
  pruneDisconnected();
  return stack.length > 0 && stack[stack.length - 1].element === element;
}

export function hasModalAbove(element) {
  pruneDisconnected();
  const idx = stack.findIndex((item) => item.element === element);
  return idx >= 0 && idx < stack.length - 1;
}
