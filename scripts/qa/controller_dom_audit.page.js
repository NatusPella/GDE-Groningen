// Paginascript voor scripts/qa/controller_dom_audit.mjs (29-11): de echte menucode in een echte DOM, bediend via de echte gamepad-laag
// (gamepad.js leest een nagebootste navigator.getGamepads). Per scherm: interactieve elementen, bereikbare met D-pad en stick, onbereikbare met naam.
// Dit bestand is de BODY van een async functie (geen import-statements bovenaan, wel dynamic import).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PM = await import('/js/pausemenu.js');
const ST = await import('/js/settings.js');
const pad = { buttons: Array.from({ length: 17 }, () => 0), axes: [0, 0, 0, 0] };
const IDX = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
navigator.getGamepads = () => [{ index: 0, id: 'Xbox 360 Controller (STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: pad.axes, buttons: pad.buttons.map((v) => ({ pressed: v > 0.5, value: v })), timestamp: performance.now() }];
window.dispatchEvent(new Event('gamepadconnected'));
const press = async (name, hold = 60) => { pad.buttons[IDX[name]] = 1; await sleep(hold); pad.buttons[IDX[name]] = 0; await sleep(hold); };
const stick = async (dx, dy, hold = 90) => { pad.axes[0] = dx; pad.axes[1] = dy; await sleep(hold); pad.axes[0] = 0; pad.axes[1] = 0; await sleep(hold); };
await press('a', 80); // activeert de pad (eerste druk)

const root = () => document.getElementById('pause-menu');
const visible = (el) => !!el && el.getClientRects().length > 0 && !el.closest('[hidden]') && getComputedStyle(el).visibility !== 'hidden';
const NATIVE = 'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
const nm = (el) => {
  const t = (el.getAttribute('aria-label') || el.textContent || el.value || el.title || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const d = [...el.attributes].filter((a) => /^data-/.test(a.name)).slice(0, 2).map((a) => a.name + (a.value ? '=' + a.value.slice(0, 20) : '')).join(' ');
  return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 2).join('.') : '') + ' "' + t + '"' + (d ? ' [' + d + ']' : '');
};
// de interactieve elementen van een scope: native focusbaar, plus alles wat een klikdoel lijkt (cursor:pointer, rol) maar niet focusbaar is
function collect(scope) {
  const nat = [...scope.querySelectorAll(NATIVE)].filter(visible).filter((e) => !(e.tagName === 'INPUT' && e.type === 'radio' && false));
  const natSet = new Set(nat);
  const klik = [];
  for (const e of scope.querySelectorAll('*')) {
    if (natSet.has(e) || !visible(e)) continue;
    if (e.tagName === 'CANVAS' || e.tagName === 'OPTION' || e.tagName === 'BODY') continue;
    const rol = e.getAttribute('role');
    const ptr = getComputedStyle(e).cursor === 'pointer';
    if (!(ptr || /^(button|tab|radio|menuitem|checkbox|switch|option|slider)$/.test(rol || ''))) continue;
    if (e.closest(NATIVE) && !natSet.has(e.closest(NATIVE)) === false) continue; // binnen een focusbare ouder (knop, label met invoer)
    if (e.closest('button, a[href], summary, select')) continue;
    if (e.tagName === 'LABEL' && e.querySelector('input, select, textarea, button')) continue;
    if (e.closest('label') && e.closest('label').querySelector('input, select, textarea')) continue;
    if (e.parentElement && e.parentElement.closest('[data-klik-doel]')) continue;
    // een ouder die al zo'n klikdoel is telt één keer
    if (klik.some((k) => k.contains(e))) continue;
    klik.push(e);
  }
  return { nat, klik };
}
const ringOf = (el) => { const s = getComputedStyle(el); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== 'none'); };
function inView(el) {
  const r = el.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p);
    if (/(auto|scroll|hidden)/.test(o.overflowY) && p.scrollHeight > p.clientHeight + 2) { const pr = p.getBoundingClientRect(); if (r.bottom < pr.top + 1 || r.top > pr.bottom - 1) return false; }
  }
  return true;
}

// loopt de D-pad (en de stick) vanaf de beginfocus; geeft bereikte elementen, ringen en uit-beeld-focus
async function verken(scope, nTarget) {
  const gezien = new Set(); const geenRing = new Set(); const uitBeeld = new Set();
  const note = () => { const a = document.activeElement; if (a && a !== document.body && scope.contains(a)) { gezien.add(a); if (!ringOf(a)) geenRing.add(a); if (!inView(a)) uitBeeld.add(a); } };
  note();
  const stappen = Math.min(140, nTarget * 2 + 10);
  for (const d of ['down', 'right', 'up', 'left']) { for (let i = 0; i < stappen; i++) { await press(d, 45); note(); if (gezien.size >= nTarget + 2 && i > nTarget) break; } }
  // en nog eens met de linkerstick (omlaag), om de stickroute te bewijzen
  for (let i = 0; i < Math.min(12, nTarget); i++) { await stick(0, 1, 70); note(); }
  return { gezien, geenRing, uitBeeld };
}

const uit = { schermen: [], fouten: [] };
async function scherm(id, open, { scopeSel = '#pause-menu', extra } = {}) {
  const rec = { id };
  try {
    await open(); await sleep(700);
    for (let i = 0; i < 30 && !visible(document.querySelector(scopeSel)); i++) await sleep(300);
    const scope = document.querySelector(scopeSel);
    if (!scope || !visible(scope)) { rec.fout = 'scope niet zichtbaar'; uit.schermen.push(rec); return; }
    // alleen het zichtbare paneel telt (rail en voet horen erbij: dat is het menu)
    const { nat, klik } = collect(scope);
    const r = await verken(scope, nat.length);
    const mist = nat.filter((e) => !r.gezien.has(e) && !e.closest('[inert]'));
    rec.interactief = nat.length + klik.length; rec.native = nat.length; rec.bereikbaar = nat.length - mist.length;
    rec.onbereikbaar = mist.map(nm);
    rec.klikzonderfocus = klik.map(nm);
    rec.geenRing = [...r.geenRing].filter((e) => !(e.tagName === 'CANVAS')).map(nm).slice(0, 8);
    rec.uitBeeld = [...r.uitBeeld].map(nm).slice(0, 8);
    if (extra) rec.extra = await extra(scope, r);
  } catch (e) { rec.fout = String((e && e.stack) || e).slice(0, 400); }
  uit.schermen.push(rec);
}
window.__audit = { scherm, press, stick, collect, verken, sleep, PM, ST, uit, nm, visible, root };
return 'klaar';
