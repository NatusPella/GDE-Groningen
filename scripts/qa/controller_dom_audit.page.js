// Paginascript voor scripts/qa/controller_dom_audit.mjs (29-11): de echte menucode in een echte DOM, bediend via de echte gamepad-laag
// (gamepad.js leest een nagebootste navigator.getGamepads). Per scherm: interactieve elementen, bereikbare met D-pad en stick, onbereikbare met naam.
// Dit bestand is de BODY van een async functie (geen import-statements bovenaan, wel dynamic import).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PM = await import('/js/pausemenu.js');
const ST = await import('/js/settings.js');
const OSKM = await import('/js/onscreenkeyboard.js');
const IDV = await import('/js/inputdevice.js');
const GP = await import('/js/gamepad.js');
// de audit stuurt zelf pijlen: scrollBy van het menu is soepel, maar de graaf wacht niet (een speler drukt herhaald)
const sb0 = Element.prototype.scrollBy; Element.prototype.scrollBy = function (a, b) { return a && typeof a === 'object' ? sb0.call(this, { ...a, behavior: 'instant' }) : sb0.call(this, a, b); };
const pad = { buttons: Array.from({ length: 17 }, () => 0), axes: [0, 0, 0, 0] };
const IDX = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
navigator.getGamepads = () => [{ index: 0, id: 'Xbox 360 Controller (STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: pad.axes, buttons: pad.buttons.map((v) => ({ pressed: v > 0.5, value: v })), timestamp: performance.now() }];
window.dispatchEvent(new Event('gamepadconnected'));
// de pad wordt per animatiebeeld gelezen (gamepad.js poll): houd elke druk minstens twee beelden vast, anders mist een trage render hem
const frames = (n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const press = async (name) => { pad.buttons[IDX[name]] = 1; await frames(2); pad.buttons[IDX[name]] = 0; await frames(2); };
const stick = async (dx, dy) => { pad.axes[0] = dx; pad.axes[1] = dy; await frames(2); pad.axes[0] = 0; pad.axes[1] = 0; await frames(2); };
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

// een tekstveld met de pad geeft het schermtoetsenbord (gamepad.js): dat telt als bruikbare invoer; sluit het met View zodat het geen volgende stap vangt
let oskGezien = 0;
function sluitOsk() { if (document.documentElement.classList.contains('osk-open')) { oskGezien++; pad.buttons[IDX.view] = 1; setTimeout(() => { pad.buttons[IDX.view] = 0; }, 300); } }
// loopt de D-pad (en de stick) vanaf de beginfocus; geeft bereikte elementen, ringen en uit-beeld-focus
// Bereikbaarheid als graaf: vanaf elk element de vier richtingen als echte pad-toets (keydown met __gde='pad', zoals gamepad.js ze verstuurt, plus de
// terugval stepFocus van gamepad.js als niemand de toets opeet), daarna BFS vanaf de beginfocus. Snel (geen animatiebeelden) en volledig: het vindt ook
// wat een willekeurige wandeling mist. De echte pad-wandeling (verken) blijft de steekproef die bewijst dat de pad-laag dezelfde toetsen stuurt.
const kaartOpent = new Set(); // elementen waarvan een pijl een kaart opent (Samen spelen op de tabrij)
const PADKEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
// Een pijl op een subtab wisselt van subtab (zoals de speler het ziet): zet de gekozen subtabs na elke stap terug, anders verdwijnt de inhoud waar de
// graaf nog langs moet (de eerste meting vond daardoor alleen rail en tabs: 25 van 47).
function zonderOsk() { if (document.documentElement.classList.contains('osk-open')) { oskGezien++; OSKM.closeOsk('keep'); } }
const gekozenTabs =(scope) => [...scope.querySelectorAll('[role="tab"][aria-selected="true"]')];
function stap(el, dir, scope) {
  const tabs0 = gekozenTabs(scope);
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); // zoals focusEl van het menu bij aankomst: de stand van het blad hoort bij de focus
  zonderOsk(); // een tekstveld opent met het pad het schermtoetsenbord: dat is bedoeld, maar de graaf loopt door
  const ev = new KeyboardEvent('keydown', { key: PADKEY[dir] || dir, code: PADKEY[dir] || dir, bubbles: true, cancelable: true }); ev.__gde = 'pad';
  if (PADKEY[dir]) IDV.notePadArrow(); // zoals sendKey (input.js) doet: het toetsenbord opent niet voor een veld waar het D-pad langs loopt
  el.dispatchEvent(ev);
  if (PADKEY[dir]) GP._menuFallback(PADKEY[dir].toLowerCase(), ev); // niemand at de pijl: de terugval van gamepad.js (menuFallback)
  zonderOsk();
  const na = document.activeElement;
  for (const t of tabs0) if (t.getAttribute('aria-selected') !== 'true') t.click();
  if (na && na.isConnected && visible(na)) na.focus({ preventScroll: true });
  const kaart = document.getElementById('online-start');
  // alleen de Samen-naamkaart (de niveaukaart heeft hetzelfde id)
  if (kaart && kaart.querySelector('.os-naam') && !scope.contains(kaart) && !kaart.contains(scope)) { kaartOpent.add(nm(el).slice(0, 50) + ' ' + dir); const v = kaart.querySelector('.os-naam'); if (v) v.focus(); v && v.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); const k2 = document.getElementById('online-start'); if (k2) k2.remove(); }
  return document.activeElement;
}
// Panelen tekenen zich opnieuw (overzicht, verhaal, prestaties): een element is daarom een handtekening (nm), geen object. De graaf zoekt het element
// bij elke stap vers op; anders telde een opnieuw getekende knop als onbereikbaar terwijl de speler er gewoon heen kon (eerste meting 29-11: 566 missers).
const sigBasis = (e) => (e.tagName === 'CANVAS' ? 'canvas' : nm(e)).replace(/[0-9]+/g, '#');
function versElementen(scope) {
  const m = new Map(); const n = new Map();
  for (const e of [...scope.querySelectorAll(NATIVE), ...scope.querySelectorAll('canvas.mapview-canvas')]) {
    if (!visible(e)) continue;
    const b = sigBasis(e); const k = n.get(b) || 0; n.set(b, k + 1); const s = b + '~' + k;
    if (!m.has(s)) m.set(s, e);
  }
  return m;
}
const sigVan = (scope, el) => { for (const [s, e] of versElementen(scope)) if (e === el) return s; return null; };
// een momentopname van de elementen met handtekening, opnieuw gemaakt zodra het blad verandert (MutationObserver): zonder dit kostte elke stap een dozijn
// volledige zichtmetingen en bleef de start-pagina (honderden knoppen) minutenlang hangen
function maakVers(scope) {
  let m = null; let rev = null;
  const obs = new MutationObserver(() => {}); obs.observe(scope, { subtree: true, childList: true, attributes: true, characterData: true });
  const get = () => { if (!m || obs.takeRecords().length) { m = versElementen(scope); rev = new Map(); for (const [sg, el] of m) rev.set(el, sg); } return { m, rev }; };
  return { get, stop: () => obs.disconnect() };
}
const BUDGET_MS = 160000; // per scherm: de graaf stopt daarna en meldt 'afgebroken' (het scherm telt dan als fout, niet als stilte)
function graaf(scope, start, nat) {
  const bezocht = new Set(); const rij = [];
  const edges = new Map();
  const vs = maakVers(scope); const t0 = Date.now(); let afgebroken = false;
  const doe = (el) => { if (!el || !scope.contains(el)) return; const sg = vs.get().rev.get(el); if (!sg || bezocht.has(sg)) return; bezocht.add(sg); rij.push(sg); };
  doe(start);
  // the farm's sheets (Velden, Percelen, ...) switch as soon as the focus passes their button: put the first one back before every step,
  // or the graph loses the content it still has to visit (37 false misses, 23-12)
  const blad = scope.querySelector('[role="radio"][data-bd][aria-checked="true"]'); const bladId = blad && blad.dataset.bd;
  const zelfdeBlad = () => { const b = bladId && scope.querySelector(`[role="radio"][data-bd="${bladId}"]`); if (b && b.getAttribute('aria-checked') !== 'true') b.click(); };
  while (rij.length && bezocht.size < 400) {
    if (Date.now() - t0 > BUDGET_MS) { afgebroken = true; break; }
    const sg = rij.shift();
    // L3 (Tab, van het pad) is op de kaart de route naar de kaartknoppen (padmapnav.js); alleen vanaf het doek of een kaartknop
    zelfdeBlad();
    const e0 = vs.get().m.get(sg); if (!e0) continue;
    const opKaart = !!e0.closest('.mapview-overlay') || e0.matches('.mapview-canvas');
    for (const d of opKaart ? ['down', 'up', 'right', 'left', 'Tab'] : ['down', 'up', 'right', 'left']) {
      zelfdeBlad();
      const el = vs.get().m.get(sg); if (!el) break;
      const a = stap(el, d, scope); const sa = a && vs.get().rev.get(a); if (sa && sa !== sg) { (edges.get(sg) || edges.set(sg, []).get(sg)).push(sa); doe(a); }
    }
  }
  vs.stop();
  return { bezocht, edges, afgebroken };
}
async function verken(scope, nTarget) {
  const gezien = new Set(); const geenRing = new Set(); const uitBeeld = new Set();
  const note = () => { sluitOsk(); const a = document.activeElement; if (a && a !== document.body && scope.contains(a)) { gezien.add(a); if (!ringOf(a)) geenRing.add(a); if (!inView(a)) uitBeeld.add(a); } };
  note();
  const stappen = Math.min(140, nTarget * 2 + 10);
  for (const d of ['down', 'right', 'up', 'left']) {
    if (d !== 'down' && gezien.size >= nTarget) break; // alles al bereikt: de overige richtingen zijn overbodig
    let stil = 0;
    for (let i = 0; i < stappen && stil < 6; i++) { const n0 = gezien.size; await press(d, 35); note(); stil = gezien.size === n0 ? stil + 1 : 0; if (gezien.size >= nTarget + 2 && i > nTarget) break; }
  }
  // en nog eens met de linkerstick (omlaag), om de stickroute te bewijzen
  for (let i = 0; i < Math.min(6, nTarget); i++) { await stick(0, 1, 70); note(); }
  return { gezien, geenRing, uitBeeld };
}

const uit = { schermen: [], fouten: [] };
async function meet(id, scope, extra) {
  const rec = { id };
  try {
    const { nat, klik } = collect(scope);
    const start0 = document.activeElement && scope.contains(document.activeElement) ? document.activeElement : (nat[0] || null);
    const g = graaf(scope, start0, nat); if (g.afgebroken) rec.fout = 'graaf afgebroken na ' + BUDGET_MS / 1000 + ' s (' + g.bezocht.size + ' elementen bezocht)'; if (window.__debugEdges) rec.edges = [...g.edges].map(([k, v]) => k + " => " + v.join(" | ")).join(" ;; ");
    const r = { gezien: g.bezocht, geenRing: new Set(), uitBeeld: new Set() };
    { const b = scope.querySelector('[role="radio"][data-bd="velden"]'); if (b && b.getAttribute('aria-checked') !== 'true') b.click(); }
    const vers = versElementen(scope);
    for (const sg of g.bezocht) { const el = vers.get(sg); if (!el) continue; el.focus({ preventScroll: true }); if (!ringOf(el)) r.geenRing.add(el); }
    if (start0) start0.focus({ preventScroll: true });
    // een picker (.m-pk) wordt met links en rechts bediend op de knop die de focus heeft: één bereikte knop per picker is genoeg
    const sigs = new Map(); for (const [sg, el] of versElementen(scope)) sigs.set(el, sg);
    const gezienEl0 = (e) => { const sg = sigs.get(e); if (sg) return r.gezien.has(sg); const b = sigBasis(e); return [...r.gezien].some((x) => x.startsWith(b + '~')); };
    // een tab is ook bereikbaar met LB en RB (Q en E: cycleVisibleTabs in pausemenu.js, de voettekst zegt 'tabblad'): is een andere tab van dezelfde rij bereikt, dan telt de rij
    const gezienEl = (e) => gezienEl0(e) || (e.matches('[role="tab"]') && !!e.closest('[role="tablist"]') && [...e.closest('[role="tablist"]').querySelectorAll('[role="tab"]')].some((t) => t !== e && gezienEl0(t)));
    const natNu = collect(scope).nat; // het blad kan zich opnieuw getekend hebben: de verse elementen tellen
    const mist = natNu.filter((e) => !gezienEl(e) && !e.closest('[inert]') && !(e.closest('.m-pk') && [...e.closest('.m-pk').querySelectorAll('button')].some((k) => gezienEl(k))));
    rec.interactief = natNu.length + klik.length; rec.native = natNu.length; rec.bereikbaar = natNu.length - mist.length;
    rec.onbereikbaar = mist.map(nm);
    rec.klikzonderfocus = klik.map(nm);
    rec.geenRing = [...r.geenRing].filter((e) => !(e.tagName === 'CANVAS')).map(nm).slice(0, 8);
    rec.osk = oskGezien; rec.kaartOpent = [...kaartOpent]; kaartOpent.clear();
    rec.uitBeeld = [...r.uitBeeld].map(nm).slice(0, 8);
    if (extra) rec.extra = await extra(scope, r);
  } catch (e) { rec.fout = String((e && e.stack) || e).slice(0, 400); }
  uit.schermen.push(rec);
}
const dialogen = () => [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], .os-overlay')].filter((d) => visible(d) && !d.closest('#pause-menu'));
let kaartGemeten = 0;
async function sluitDialogen(id) {
  // een kaart die vanzelf opent (toestemming, naamkaart, melding) is zelf een scherm: eerst meten, dan met B weg
  for (let i = 0; i < 3; i++) {
    // een naamveld opent het schermtoetsenbord vanzelf: dat is de bedoelde eerste invoer; View sluit het en laat de kaart eronder zien
    for (let k = 0; k < 4 && document.documentElement.classList.contains('osk-open'); k++) { oskGezien++; await press('view'); await sleep(200); }
    const d = dialogen().pop(); if (!d) return;
    const kop = (d.querySelector('h1, h2, h3, [class*="titel"], [class*="title"]') || d).textContent.replace(/\s+/g, ' ').trim().slice(0, 30);
    kaartGemeten++;
    await meet('kaart-bij-' + id + ': ' + kop, d);
    for (let k = 0; k < 3 && dialogen().includes(d); k++) { await press('b', 90); await sleep(300); }
    if (dialogen().includes(d)) { uit.fouten.push('kaart ' + kop + ' sluit niet met B'); return; }
  }
}
// elk scherm krijgt een harde grens (240 s, ruim boven het budget van de graaf): een hangend scherm wordt een bevinding en blokkeert de run niet
async function scherm(id, open, opts = {}) {
  let t; const grens = new Promise((r) => { t = setTimeout(() => r('timeout'), 240000); });
  const uitkomst = await Promise.race([schermBinnen(id, open, opts).then(() => 'klaar'), grens]);
  clearTimeout(t);
  if (uitkomst === 'timeout') uit.schermen.push({ id, fout: 'timeout na 240 s' });
}
async function schermBinnen(id, open, { scopeSel = '#pause-menu', extra } = {}) {
  try {
    await open(); await sleep(700);
    for (let i = 0; i < 100 && !visible(document.querySelector(scopeSel)); i++) await sleep(300);
    const k0 = kaartGemeten;
    await sluitDialogen(id);
    const scope = document.querySelector(scopeSel);
    if ((!scope || !visible(scope)) && kaartGemeten > k0) return; // het scherm stond achter een kaart die zelf gemeten is
    if (!scope || !visible(scope)) { uit.schermen.push({ id, fout: 'scope niet zichtbaar' }); return; }
    // de beginfocus: zet hem in het scherm als hij ergens anders staat (zoals een speler die het menu opent)
    for (let i = 0; i < 4 && document.documentElement.classList.contains('osk-open'); i++) await press('view', 90); // een achtergebleven schermtoetsenbord
    await meet(id, scope, extra);
    const laatste = uit.schermen[uit.schermen.length - 1];
    if (laatste && laatste.bereikbaar <= 1) laatste.diag = { html: document.documentElement.className, ctx: document.documentElement.dataset.padCtx, actief: document.activeElement && nm(document.activeElement), pm: !!document.querySelector('#pause-menu') };
  } catch (e) { uit.schermen.push({ id, fout: String((e && e.stack) || e).slice(0, 400) }); }
}
// de wereld tekenen kost in een software-GL honderden ms per beeld en de pad wordt per beeld gelezen: een bijna lege drawing buffer maakt elke druk goedkoop
async function lichtRender() {
  const S3 = await import('/js/scene3d.js');
  const zet = () => { try { S3.getRenderer().setPixelRatio(0.05); document.querySelectorAll('canvas').forEach((c) => { if (!c.closest('#pause-menu')) c.style.visibility = 'hidden'; }); } catch { /* nog geen renderer */ } };
  zet(); setInterval(zet, 700);
}
window.__audit = { graaf, versElementen, sigVan, stap, collect, lichtRender, oskGezien: () => oskGezien, scherm, press, stick, collect, verken, sleep, PM, ST, uit, nm, visible, root };
return 'klaar';
