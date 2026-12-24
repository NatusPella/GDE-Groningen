// Touch controls for phones and tablets: a floating stick on the left half,
// camera swipes on the right half and buttons for the situation. It feeds
// input.js the way gamepad.js does (padAxis, padHold, mouse), so every
// action works unchanged. Does nothing on a desktop; ?touch=1 forces it on
// and ?touch=0 off. Menus and the phone stay plain taps.
import { detectTouch, touchMode, touchLayout, touchScale, touchGrootteFactor, touchDoorzichtAlpha, touchBar, stickVector, knobOffset, lookDelta, stickKeys, leftOffset, leftStrip, safeUnits, keyboardInset, touchContext, brakeLabel, vehicleForwardSpeed, stickless, stickSteers, touchUiActive, iconFor, phIconFor, STICK_RADIUS } from './touchlogic.js';
import { icoon } from './icons.js';
import { HENGEL_HINT } from './controls.js';
import { refreshGlyphs } from './glyphs.js';
import { getSettings, onSettingsChange } from './settings.js';
import { FLAGS } from './devflags.js';
import { sendKey } from './input.js';
import { hapticScale, phoneVibration, playPhoneVibration, drainHapticEvents } from './haptics.js';
import { reducedMotion } from './motion.js';
import { getDevice, noteDevice } from './inputdevice.js';
import { createSituationFilter, ctxAlive } from './controlsituation.js';
import { applyMobileProfile, applyMobileInput } from './gfxprofile.js';
import { setVisibleInterval } from './visibletimer.js';
import { touchSubtitleZone } from './promptplace.js';
import { runRadialAction } from './actionradial.js';



export function initTouch(input, world, hooks = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const mm = (s) => !!(window.matchMedia && window.matchMedia(s).matches);
  const detected = detectTouch({
    maxTouchPoints: navigator.maxTouchPoints || 0,
    coarse: mm('(pointer: coarse)'), fine: mm('(any-pointer: fine)'), hover: mm('(hover: hover)'),
    forced: FLAGS.touch !== null ? FLAGS.touch !== '0' : null,
  });
  const on = FLAGS.touch !== null ? detected : touchMode(getSettings().touchControls, detected);
  if (!on) return false;

  // lighter graphics on the first start (only while the settings are untouched)
  if (applyMobileProfile({ width: window.innerWidth, height: window.innerHeight, cores: navigator.hardwareConcurrency || 0, memory: navigator.deviceMemory || 0 })) applyMobileInput();

  // the notch and the home bar stay clear, and the page doesn't zoom or bounce
  const vp = document.querySelector('meta[name="viewport"]');
  if (vp && !/viewport-fit/.test(vp.content)) vp.content += ', viewport-fit=cover, maximum-scale=1, user-scalable=no';

    document.documentElement.classList.add('touch-device');
  window.dispatchEvent(new Event('touchmode')); // uiscale.js: a phone gets a smaller HUD

  const root = document.createElement('div');
  root.id = 'touch-ui';
  root.innerHTML = '<div class="t-zone t-left"></div><div class="t-zone t-right"></div><div class="t-ring"><div class="t-knob"></div></div>';
  document.body.appendChild(root);
  const left = root.querySelector('.t-left'), right = root.querySelector('.t-right');
  const ring = root.querySelector('.t-ring'), knob = root.querySelector('.t-knob');
  const btnHost = document.createElement('div');
  root.appendChild(btnHost);
  const turn = document.createElement('div');
  turn.className = 't-turn';
  root.appendChild(turn);

  // Waar de linkerknoppen beginnen, in knopeenheden: naast de minimap op een
  // breed scherm, erboven in portret (#463). touchRects rekent hier al mee,
  // touch.js zette de knoppen op hun kale plek en legde RENNEN/VUUR/HEF/REM op
  // 800x360 bovenop de kaart. Eén bron (leftOffset), zodat beeld en model niet
  // uit elkaar kunnen lopen.
  let off = { right: 0, up: 0 };
  // De veilige randen (notch, thuisbalk) in schermpixels, gemeten met een onzichtbare sonde (env() is alleen in CSS te lezen).
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  root.appendChild(probe);
  let safe = safeUnits(null);
  const readSafe = () => {
    const cs = getComputedStyle(probe);
    return { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
  };

  // screen class and orientation: button scale, zone widths, the turn-device hint
  function layout() {
    const L = touchLayout({ width: window.innerWidth, height: window.innerHeight });
    const s = touchScale({ width: window.innerWidth, height: window.innerHeight });
    // #1656: Grootte en Doorzichtigheid van de knoppen (Instellingen > Besturing) als CSS-variabelen; de zoom volgt de grootte
    const gr = touchGrootteFactor(getSettings().touchGrootte);
    root.style.setProperty('--t-scale', String(s * gr));
    root.style.setProperty('--t-grootte', String(gr));
    root.style.setProperty('--t-doorzicht', String(touchDoorzichtAlpha(getSettings().touchDoorzicht)));
    btnHost.style.zoom = String(s * gr);
    left.style.width = Math.round(L.leftShare * 100) + '%';
    right.style.width = Math.round((1 - L.leftShare) * 100) + '%';
    turn.textContent = L.hint;
    const h = document.documentElement;
    h.classList.toggle('touch-portrait', L.portrait);
    h.classList.toggle('touch-tablet', L.cls === 'tablet');
    h.dataset.touchClass = L.cls;
    // de minimap hangt aan de HUD-schaal en de schermmaat: na een draai of een
    // ander venster kan de wijkplek dus opschuiven
    off = leftOffset({ width: window.innerWidth, height: window.innerHeight });
    safe = safeUnits(readSafe(), s);
    root.style.setProperty('--t-sr', safe.right + 'px');
    root.style.setProperty('--t-st', safe.top + 'px');
    root.style.setProperty('--t-sl-px', Math.ceil(readSafe().left) + 'px');
    root.style.setProperty('--t-st-px', Math.ceil(readSafe().top) + 'px');
    root.style.setProperty('--t-sr-px', Math.ceil(readSafe().right) + 'px');
    // de strook die de balk in portret inneemt (schermpixels): de HUD-tekst van
    // de linkerkolom schuift er in hud_panel.css bovenlangs
    document.documentElement.style.setProperty('--t-left-top', leftStrip({ width: window.innerWidth, height: window.innerHeight }) + 'px');
  }
  // een draai vraagt een nieuwe balk: de knoppen staan met left/bottom in
  // knopeenheden, dus de oude plek zou na een draai niet meer kloppen
  const relayout = () => { layout(); if (shown) { releaseAll(); build(); } };
  layout();
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', relayout);

  let ctx = 'foot';
  let shown = false;
  let stick = null; // { id, origin }
  let look = null; // { id, last }
  // #1656: een nieuwe grootte of doorzichtigheid werkt meteen (na `shown`: de aanmelding roept dit direct aan)
  onSettingsChange((st, key) => { if (key === 'touchGrootte' || key === 'touchDoorzicht') relayout(); });
  let held = new Set(); // stick keys held
  const pressed = new Map(); // pointerId -> { b, el }
  let brakeBtn = null; // #1435: de Rem-knop heet Achteruit zolang het voertuig stilstaat of achteruit rijdt
  let brakeNow = 'Rem';

  const hold = (k, v) => input.padHold(k, v);
  // Trillen (navigator.vibrate): een kort tikje per knop en de gebeurtenissen van haptics.js; uit bij Trillen uit en bij
  // Beweging beperken, net als de controller. iOS en een desktop hebben geen vibrate: dan gebeurt er niets.
  const vibeScale = () => hapticScale({ ...getSettings(), reduceMotion: reducedMotion() });
  const tick = () => playPhoneVibration(phoneVibration('tick', 0.5, vibeScale()));
  // gamepad.js leegt de wachtrij zelf zolang er een pad is; zonder pad doet de telefoon het
  const padConnected = () => { try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).some(Boolean); } catch (e) { return false; } };
  const drainVibes = () => {
    if (!shown || padConnected()) return;
    const sc = vibeScale();
    drainHapticEvents((name, k) => { if (sc > 0) playPhoneVibration(phoneVibration(name, k, sc)); });
  };
  const act = (b, down) => {
    const a = b.action;
    // cinematics.js counts the Space it sees (a real key event) for hold-to-skip; padHold alone never reaches it
    if (ctx === 'cutscene') sendKey(down ? 'keydown' : 'keyup', a, 'pad');
    else if (a === '@fire') input.mouse.down = down;
    else if (a === '@aim') (input.setAim ? input.setAim(down) : (input.mouse.rightDown = down));
    else if (a.startsWith('@wheel')) { if (down) input.mouse.wheel += a === '@wheel+' ? 100 : -100; }
    else if (a === '@radiowiel') { if (down) runRadialAction('radiowiel'); } // Zenders achter Meer: het zenderwiel (radio.js), tikken kiest
    else if (a === '@gas') hold('w', down);
    else if (a === '@brake') hold('s', down);
    else hold(a, down);
  };

  function releaseAll() {
    for (const { b, el } of pressed.values()) { act(b, false); el.classList.remove('on'); }
    pressed.clear();
    for (const k of held) hold(k, false);
    held = new Set();
    input.padAxis = [0, 0];
    stick = look = null;
    ring.style.display = 'none';
  }

  // the face of a button (#427): its icon above the Dutch label, both from the
  // same line-art as the HUD symbols. Without an icon (the pan numbers) the
  // label stands alone. The label is always the aria-label; text stays visible
  // unless the button is one of the small top-row squares.
  function face(el, label, { text = true } = {}) {
    el.setAttribute('aria-label', label);
    el.setAttribute('role', 'button');
    const ph = phIconFor(label);
    const icon = ph || iconFor(label);
    if (!icon) {
      el.classList.add('t-num');
      if (text) { const s = document.createElement('span'); s.className = 't-lb'; s.textContent = label; el.appendChild(s); }
      return;
    }
    if (ph) {
      el.insertAdjacentHTML('beforeend', icoon(ph, { cls: 't-ic' }));
      if (text) { const s = document.createElement('span'); s.className = 't-lb'; s.textContent = label; el.appendChild(s); }
      return;
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 't-ic');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = icon;
    el.appendChild(svg);
    if (text) { const s = document.createElement('span'); s.className = 't-lb'; s.textContent = label; el.appendChild(s); }
  }

  function addButton(b, spot, side) {
    const el = document.createElement('div');
    el.className = 't-btn';
    el.dataset.side = side; // S13: de ondertitelzone meet de linker- en rechterknoppen apart
    face(el, b.label);
    if (b.action === '@brake') brakeBtn = el;
    // de linkerkolom (Rennen, Vuur, Hef, Rem) schuift langs de minimap; de
    // rechterkolom houdt de rand van het scherm
    const dx = side === 'left' ? off.right : 0, dy = side === 'left' ? off.up : 0;
    el.style[side] = (spot[0] + dx + (side === 'left' ? safe.left : safe.right)) + 'px';
    el.style.bottom = (spot[1] + dy + safe.bottom) + 'px';
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      pressed.set(e.pointerId, { b, el });
      el.classList.add('on');
      tick();
      act(b, true);
    });
    const up = (e) => {
      const p = pressed.get(e.pointerId);
      if (!p) return;
      pressed.delete(e.pointerId);
      el.classList.remove('on');
      act(b, false);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    btnHost.appendChild(el);
  }

  function refreshBrake() {
    if (!brakeBtn || !brakeBtn.isConnected) { brakeBtn = null; return; }
    const sp = vehicleForwardSpeed(world);
    const next = sp == null ? 'Rem' : brakeLabel(sp, brakeNow);
    if (next !== brakeNow) { brakeNow = next; brakeBtn.textContent = ''; face(brakeBtn, next); }
  }

  function build() {
    brakeBtn = null; brakeNow = 'Rem';
    btnHost.textContent = '';
    // touchBar: in de menu-situatie (het wachtscherm van Samen spelen) geen spellabels; Pauze blijft
    const { plan, more } = touchBar(ctx);
    for (const { b, spot, side } of plan) addButton(b, spot, side);
    if (more.length) {
      const panel = document.createElement('div');
      panel.className = 't-panel';
      const toggle = document.createElement('div');
      toggle.className = 't-btn t-more';
      face(toggle, 'Meer', { text: false });
      toggle.addEventListener('pointerdown', (e) => { e.preventDefault(); panel.classList.toggle('open'); });
      for (const m of more) {
        const el = document.createElement('div');
        el.className = 't-btn';
        face(el, m.label);
        // a tap is a short press; the panel closes after it
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          el.classList.add('on');
          tick();
          act(m, true);
          setTimeout(() => { act(m, false); el.classList.remove('on'); panel.classList.remove('open'); }, 90);
        });
        panel.appendChild(el);
      }
      btnHost.appendChild(toggle);
      btnHost.appendChild(panel);
    }
    const pause = document.createElement('div');
    pause.className = 't-btn t-pause';
    face(pause, 'Pauze', { text: false });
    pause.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      tick();
      sendKey('keydown', 'escape', 'pad');
      sendKey('keyup', 'escape', 'pad');
    });
    btnHost.appendChild(pause);
    requestAnimationFrame(markTopRight);
  }
  // S7 (#1479, #1442): de knoppen rechtsboven (Meer, Pauze) zijn een eigen zone; het doel en de routekaart (zone B) houden die
  // hoek vrij. --t-tr-left is de linkerrand van die knoppen in schermpixels (hud_panel.css deelt door --ui).
  function markTopRight() {
    let left = window.innerWidth;
    for (const b of btnHost.querySelectorAll('.t-more, .t-pause')) { const r = b.getBoundingClientRect(); if (r.width > 0) left = Math.min(left, r.left); }
    document.documentElement.style.setProperty('--t-tr-left', Math.floor(left) + 'px');
  }

  const pt = (e) => ({ x: e.clientX, y: e.clientY });

  left.addEventListener('pointerdown', (e) => {
    if (stick) return;
    e.preventDefault();
    left.setPointerCapture && left.setPointerCapture(e.pointerId);
    stick = { id: e.pointerId, origin: pt(e) };
    ring.style.left = e.clientX + 'px';
    ring.style.top = e.clientY + 'px';
    ring.style.display = 'block';
    knob.style.transform = 'none';
  });
  left.addEventListener('pointermove', (e) => {
    if (!stick || stick.id !== e.pointerId) return;
    const v = stickVector(stick.origin, pt(e), STICK_RADIUS);
    const o = knobOffset(stick.origin, pt(e), STICK_RADIUS);
    knob.style.transform = `translate(${o.x}px, ${o.y}px)`;
    // steering keeps only the sideways part; gas and brake are buttons
    const steer = stickSteers(ctx);
    input.padAxis = steer ? [v[0], 0] : v;
    const next = stickless(ctx) ? new Set() : stickKeys(steer ? [v[0], 0] : v, held);
    for (const k of held) if (!next.has(k)) hold(k, false);
    for (const k of next) if (!held.has(k)) hold(k, true);
    held = next;
  });
  const stickEnd = (e) => {
    if (!stick || stick.id !== e.pointerId) return;
    for (const k of held) hold(k, false);
    held = new Set();
    input.padAxis = [0, 0];
    stick = null;
    ring.style.display = 'none';
  };
  left.addEventListener('pointerup', stickEnd);
  left.addEventListener('pointercancel', stickEnd);
  // a stick whose release never arrived (capture lost) would block every later touch on this side
  left.addEventListener('lostpointercapture', stickEnd);

  right.addEventListener('pointerdown', (e) => {
    if (look) return;
    e.preventDefault();
    right.setPointerCapture && right.setPointerCapture(e.pointerId);
    look = { id: e.pointerId, last: pt(e) };
  });
  right.addEventListener('pointermove', (e) => {
    if (!look || look.id !== e.pointerId) return;
    const [dx, dy] = lookDelta(look.last, pt(e), getSettings().padLookSensitivity || 1);
    look.last = pt(e);
    input.mouse.dx += dx;
    input.mouse.dy += dy;
  });
  const lookEnd = (e) => { if (look && look.id === e.pointerId) look = null; };
  right.addEventListener('pointerup', lookEnd);
  right.addEventListener('pointercancel', lookEnd);
  right.addEventListener('lostpointercapture', lookEnd);

  // a cutscene (cinematics.js) owns the screen: the buttons give way to one Overslaan
  const cineActive = () => { const c = document.getElementById('cine'); return !!c && c.classList.contains('active'); };

  // Staat de hengelhint van prompts.js onderin (aan de waterkant, met niets anders te doen)? Dan hengelt de
  // X-knop, net als op het pad (#151). Dezelfde selector als gamepad.js, uit controls.js, zodat de twee
  // bedieningen hetzelfde moment kiezen.
  const hengelHint = () => !!(document.querySelector && document.querySelector(HENGEL_HINT));

  // follows the game: shown while playing, rebuilt when the situation changes
  const situation = createSituationFilter({ settleMs: 400, menuMs: 200 }); // tijdens een treinrit pas na een korte rust (controlsituation.js)
  // S13 (#1486): de ondertitel heeft op aanraak een eigen zone (promptplace.js touchSubtitleZone): liggend de baan onderin tussen de
  // linkerkolom en de rechterknoppen, staand boven alles wat onderin staat. Gemeten zolang de knoppen er zijn; zonder knoppen geldt subtitle.css.
  let subZoneKey = '';
  function markSubtitleZone() {
    const h = document.documentElement;
    if (!shown) { if (subZoneKey) { subZoneKey = ''; for (const k of ['--t-sub-left', '--t-sub-right', '--t-sub-bottom']) h.style.removeProperty(k); h.classList.remove('touch-subzone'); } return; }
    const W = window.innerWidth, H = window.innerHeight, rect = (e) => e && e.getBoundingClientRect();
    const zicht = (r) => r && r.width > 0 && r.height > 0;
    const knoppen = [...btnHost.querySelectorAll('.t-btn[data-side]')].map((e) => [e.dataset.side, rect(e)]).filter(([, r]) => zicht(r) && r.top > H * 0.25);
    const hudL = ['#hud .hud-minimap-wrap', '#hud .hud-fcol'].map((s) => rect(document.querySelector(s))).filter((r) => zicht(r) && r.top > H * 0.25);
    const z = touchSubtitleZone({ width: W, height: H, left: [...hudL, ...knoppen.filter(([s]) => s === 'left').map(([, r]) => r)], right: knoppen.filter(([s]) => s === 'right').map(([, r]) => r) });
    const key = z.left + '|' + z.right + '|' + z.bottom;
    if (key === subZoneKey) return;
    subZoneKey = key;
    h.style.setProperty('--t-sub-left', z.left + 'px'); h.style.setProperty('--t-sub-right', z.right + 'px'); h.style.setProperty('--t-sub-bottom', z.bottom + 'px');
    h.classList.add('touch-subzone');
  }
  setVisibleInterval(markSubtitleZone, 400);
  setVisibleInterval(() => {
    refreshBrake();
    drainVibes();
    const rawActive = touchUiActive({ started: document.body.classList.contains('game-started'), menuOpen: hooks.menuOpen ? hooks.menuOpen() : false });
    // 'uit' = de aanraaklaag is weg (een menu ligt erboven); het filter ontdendert ook dat bij een treinrit
    const seen = situation.update(rawActive ? touchContext(world, { started: true, menuOpen: false, shiftMode: getSettings().shiftMode, cine: cineActive(), hengel: hengelHint() }) : 'uit', performance.now(), (c) => ctxAlive(world, c));
    const active = seen !== 'uit';
    const nctx = active ? seen : 'menu';
    if (active !== shown) {
      shown = active;
      document.documentElement.classList.toggle('touch-play', active);
      if (active && getDevice() === 'kb') noteDevice('touch');
      input.padLook = active;
      releaseAll();
      if (active) { ctx = nctx; build(); }
      document.documentElement.dataset.touchCtx = ctx; refreshGlyphs();
    } else if (active && nctx !== ctx) {
      releaseAll();
      ctx = nctx;
      build();
      document.documentElement.dataset.touchCtx = ctx; refreshGlyphs();
    }
  }, 200);
  window.addEventListener('blur', releaseAll);
  // lang indrukken opent geen contextmenu, selecteert geen tekst en sleept geen beeld; alleen tijdens het spelen en nooit
  // in tekstvelden (daar moet plakken en selecteren werken)
  const inField = (t) => !!(t && t.closest && t.closest('input, textarea, [contenteditable="true"]'));
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
    document.addEventListener(type, (e) => { if (shown && !inField(e.target)) e.preventDefault(); });
  }
  // het schermtoetsenbord: tekstvelden blijven erboven (de pagina krijgt onderruimte en het veld schuift in beeld)
  const vv = window.visualViewport;
  if (vv) {
    const kb = () => {
      const px = keyboardInset({ innerHeight: window.innerHeight, vvHeight: vv.height, vvOffsetTop: vv.offsetTop });
      document.documentElement.style.setProperty('--kb-inset', px + 'px');
      document.body.classList.toggle('kb-open', px > 0);
      const a = document.activeElement;
      if (px > 0 && inField(a) && a.scrollIntoView) a.scrollIntoView({ block: 'center' });
    };
    vv.addEventListener('resize', kb);
    vv.addEventListener('scroll', kb);
  }
  return true;
}
