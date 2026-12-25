// Touch controls for phones and tablets: a floating stick on the left half,
// camera swipes on the right half and buttons for the situation. It feeds
// input.js the way gamepad.js does (padAxis, padHold, mouse), so every
// action works unchanged. Does nothing on a desktop; ?touch=1 forces it on
// and ?touch=0 off. Menus and the phone stay plain taps.
import { detectTouch, touchMode, touchLayout, touchScale, touchGrootteFactor, touchDoorzichtAlpha, touchBar, stickVector, knobOffset, lookDelta, stickKeys, leftOffset, leftStrip, safeUnits, keyboardInset, touchContext, brakeLabel, vehicleForwardSpeed, stickless, stickSteers, touchUiActive, iconFor, phIconFor, STICK_RADIUS } from './touchlogic.js';
import { icoon } from './icons.js';
import { FAALHULP_KAART, HENGEL_HINT } from './controls.js';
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

const CSS = `
#touch-ui { position: fixed; inset: 0; z-index: 20; pointer-events: none; display: none; touch-action: none; -webkit-user-select: none; user-select: none; }
html.touch-play #touch-ui { display: block; }
#touch-ui .t-zone { position: absolute; top: 0; bottom: 0; pointer-events: auto; touch-action: none; }
#touch-ui .t-left { left: 0; width: 45%; }
#touch-ui .t-right { right: 0; width: 55%; }
#touch-ui .t-ring { position: absolute; width: 112px; height: 112px; margin: -56px 0 0 -56px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--ds-c-creme) 45%, transparent); background: color-mix(in srgb, var(--ds-c-glas) 25%, transparent); display: none; }
#touch-ui .t-knob { position: absolute; left: 50%; top: 50%; width: 52px; height: 52px; margin: -26px 0 0 -26px; border-radius: 50%; background: color-mix(in srgb, var(--ds-c-licht-groen) 70%, transparent); }
#touch-ui .t-btn { position: absolute; pointer-events: auto; touch-action: none; min-width: 64px; height: 64px; padding: 0 8px; box-sizing: border-box; border-radius: 32px; border: 2px solid color-mix(in srgb, var(--ds-c-creme) 55%, transparent);
  background: color-mix(in srgb, var(--ds-c-glas) 50%, transparent); color: var(--ds-c-creme); font: 17px var(--ds-font-kop); letter-spacing: 1px; display: flex; align-items: center; justify-content: center; }
#touch-ui .t-btn.on { background: color-mix(in srgb, var(--ds-c-licht-groen) 75%, transparent); color: var(--ds-c-glas); }
#touch-ui .t-btn { opacity: var(--t-doorzicht, 1); }
#touch-ui .t-more { right: calc(74px + var(--t-sr, 0px)); top: calc(10px + var(--t-st, 0px)); min-width: 64px; height: 64px; font-size: 15px; }
#touch-ui .t-panel { position: absolute; right: calc(146px + var(--t-sr, 0px)); top: calc(10px + var(--t-st, 0px)); display: none; flex-wrap: wrap; gap: 8px; max-width: 60%; justify-content: flex-end; pointer-events: auto; }
#touch-ui .t-panel.open { display: flex; }
#touch-ui .t-panel .t-btn { position: static; }
/* 29-11: de wenk staat links van Pauze en Meer (die nemen rechtsboven ~150 px in) en onder de notch, niet erover */
#touch-ui .t-turn { box-sizing: border-box; position: absolute; left: calc(12px + var(--t-sl-px, 0px)); top: calc(12px + var(--t-st-px, 0px)); padding: 8px 14px; border-radius: 18px; background: color-mix(in srgb, var(--ds-c-glas) 80%, transparent); color: var(--ds-c-creme); font: 15px var(--ds-font-tekst); display: none; pointer-events: none; text-align: center; max-width: calc(100% - 24px - 160px * var(--t-scale, 1) - var(--t-sl-px, 0px) - var(--t-sr-px, 0px)); }
html.touch-portrait #touch-ui .t-turn { display: block; top: max(calc(12px + var(--t-st-px, 0px)), calc(var(--hud-b-bottom-px, 0px) + 8px)); } /* #1442: onder het doel, niet eroverheen (S6) */
/* 29-11: een wenk, geen vaste balk: hij verdwijnt na 8 s en wijkt voor het Meer-paneel dat op dezelfde plek opent */
html.touch-portrait #touch-ui .t-turn { animation: t-turn-away 0.5s ease 8s forwards; }
@keyframes t-turn-away { to { opacity: 0; visibility: hidden; } }
#touch-ui:has(.t-panel.open) .t-turn { display: none !important; }
/* #463: de draaibanner is een wenk, geen melding. Op de beelden van #463 lag hij
   over "AANGEREDEN DOOR DE TREIN!" (een berichtkaart van zone A), over de
   plaatsnaam "GROTE MARKT" en over de kop van het pauzemenu. Een melding en een
   menu-kop gaan voor, dus de banner wijkt zolang die in beeld staan en komt
   terug zodra het scherm weer vrij is. Zo hoeft hij geen strook van de
   meldingen af te snoepen. */
html.touch-portrait body.hud-card-on #touch-ui .t-turn,
html.touch-portrait body.hud-call-on #touch-ui .t-turn,
html.touch-portrait body:has(#hud .phonefeed .pf-card.on) #touch-ui .t-turn,
html.touch-portrait body:has(#hud .ach-toast.on) #touch-ui .t-turn,
html.touch-portrait body:has(#hud .hud-place.on) #touch-ui .t-turn,
html.touch-portrait body:has(#pause-menu.visible) #touch-ui .t-turn { display: none; }
#touch-ui .t-pause { top: calc(10px + var(--t-st, 0px)); right: calc(10px + var(--t-sr, 0px)); min-width: 64px; height: 64px; border-radius: 32px; font-size: 20px; }
/* every action button shows a HUD-style line icon above its Dutch label (#427) */
#touch-ui .t-btn:not(.t-num) { flex-direction: column; gap: 1px; }
#touch-ui .t-btn .t-ic { flex: none; width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
#touch-ui .t-btn .t-lb { line-height: 1; white-space: nowrap; font-size: max(1em, calc(13px / var(--t-scale, 1))); }
#touch-ui .t-btn.t-num { font-size: 24px; }
/* a narrow phone gets smaller icons and a smaller caption, so the labels stay on one line */
@media (max-width: 700px) {
  #touch-ui .t-btn { font-size: 15px; }
  #touch-ui .t-btn .t-ic { width: 18px; height: 18px; }
  #touch-ui .t-btn.t-num { font-size: 21px; }
}

/* Zomerse zeefdruk (ADR 0040): de aanraakknoppen als papieren toetsen met inktrand en harde schaduw. */
#touch-ui .t-ring { border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); background: transparent; box-shadow: 0 0 0 2px var(--ds-c-ink-papier), inset 0 0 0 2px var(--ds-c-ink-papier); }
#touch-ui .t-knob { background: var(--ds-c-ink-papier); border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); box-sizing: border-box; box-shadow: var(--ds-schaduw-hard-klein); }
#touch-ui .t-btn { border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); border-radius: 16px; background: var(--ds-c-ink-papier); color: var(--ds-c-ink-inkt); box-shadow: var(--ds-schaduw-hard-klein); font: 800 17px var(--ds-font-zeef-kop); }
#touch-ui .t-btn.on { background: var(--ds-c-ink-geel); color: var(--ds-c-ink-inkt); transform: translate(var(--ds-hard-klein), var(--ds-hard-klein)); box-shadow: none; }
#touch-ui .t-pause { border-radius: 16px; }
#touch-ui .t-turn { background: var(--ds-c-ink-papier); color: var(--ds-c-ink-inkt); border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); border-radius: 8px; box-shadow: var(--ds-schaduw-hard-klein); font-family: var(--ds-font-zeef-tekst); }
html.touch-device, html.touch-device body { overscroll-behavior: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
html.touch-device body { touch-action: manipulation; }
html.touch-device button, html.touch-device [role="button"], html.touch-device select { min-height: 48px; }
html.touch-device input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), html.touch-device textarea { min-height: 48px; font-size: max(16px, 1em); }
/* een tekstveld blijft boven het schermtoetsenbord (touch.js zet --kb-inset) */
html.touch-device body.kb-open { padding-bottom: var(--kb-inset, 0px); }
html.touch-device #touch-ui .t-btn { min-height: 0; }
/* the HUD around the touch layer (#96): zone C (clock, stars) left of pause and Meer, the speedometer between the thumbs, the street name above the minimap */
html.touch-device #hud .hud-top-right { right: calc(var(--hud-edge) + 128px / var(--ui, 1)); }
html.touch-device #hud .hud-speedo, html.touch-device #hud .hud-heli, html.touch-device #hud .hud-instr { right: auto; left: 50%; transform: translateX(-50%); }
/* #850/#881: het vliegtuigpaneel is hoger dan de knoppenrij; in portret zakt het
   boven de rechterknoppen. Het staat daar ook boven de linkerkolom (straatnaam,
   gezondheid), waarvan hud_panel.js de bovenkant meet in --hud-f-top. */
html.touch-device.touch-portrait #hud .hud-instr { right: var(--hud-edge); left: auto; transform: none; bottom: calc(var(--hud-f-top, 430px) + 12px); }
html.touch-device #hud .hud-vehname, html.touch-device #hud .hud-race { right: calc(var(--hud-edge) + 120px / var(--ui, 1)); }
html.touch-device #hud .hud-weapon-text { font-size: max(18px, calc(12px / var(--ui, 1))); }
/* #828: de voertuignaam wijkt in landschap boven de rechterknoppen in plaats van eronder. */
html.touch-device:not(.touch-portrait) #hud .hud-vehname { right: calc(var(--hud-edge) + 150px / var(--ui, 1)); bottom: calc(var(--hud-edge) + 200px); }

/* the key-hint rows (Kaart, Radio, ...) lay under the right thumb: the buttons carry those labels; keyboard hints mean nothing, a map has a close button */
html.touch-device #hud .hud-ctx { display: none; }
/* the stunt evening's score card lay under the gas and horn buttons: it moves left of the button block */
html.touch-device #hud .stunt-hud { right: calc(var(--hud-edge) + 260px / var(--ui, 1)); }
html.touch-device .mv-close { display: inline-flex !important; }
html.touch-device .m-hint, html.touch-device #start-screen .ss-foot { display: none; }
html.touch-device #hud .hud-fcol { left: var(--hud-edge); bottom: calc(var(--mm-bottom) + var(--mm-size) + 6px + var(--hud-pil-h, 0px)); }
/* In landschap staat de balk naast de minimap en reikt de straatnaam (breder dan
   de kaart) tot in de kolom van de linkerknoppen; 20 px houdt de onderkant van
   die tekst vrij van de bovenste knop (#463). */
html.touch-device:not(.touch-portrait) #hud .hud-fcol { bottom: calc(var(--mm-bottom) + var(--mm-size) + 20px + var(--hud-pil-h, 0px)); } /* S13: boven de strook van de Spelers-pil (live boerentest: de pil lag op de plaatsnaam) */
/* De linkerbalk van de aanraakbediening staat in portret boven de minimap; de
   straatnaam en de prestatiekaart van de linkerkolom schuiven dan boven die
   strook langs in plaats van eronder (#463: RENNEN lag op BINNENSTAD). --t-left-top
   is de bovenkant van de balk in schermpixels (touch.js); gedeeld door --ui omdat
   de zoom van #hud meetelt. Zonder de variabele blijft de oude plek boven de kaart. */
html.touch-device.touch-portrait #hud .hud-fcol { bottom: calc(max(calc(var(--mm-bottom) + var(--mm-size) + 6px), calc(var(--t-left-top, 0px) / var(--ui, 1) + 6px)) + var(--hud-pil-h, 0px)); }
/* S13: staand staat de Spelers-pil boven de knoppenstrook links, niet erop */
html.touch-device.touch-portrait #hud .cs-hint.cs-in-hud { bottom: max(calc(var(--mm-bottom) + var(--mm-size) + 8px), calc(var(--t-left-top, 0px) / var(--ui, 1) + 8px)); }
html.touch-device.touch-portrait #hud .hud-cards-e { bottom: calc(max(calc(var(--mm-bottom) + var(--mm-size) + 14px), calc(var(--t-left-top, 0px) / var(--ui, 1) + 14px)) + var(--hud-pil-h, 0px)); }
/* F4o: de zenderkaart (radiocardui.js) staat net als de E-kaarten boven de minimap; staand lag ze op Vuur en Achteruit. Ze schuift boven de linkerbalk. */
html.touch-device.touch-portrait #hud #radio-kaart { bottom: max(calc(var(--mm-bottom) + var(--mm-size) + 14px), calc(var(--t-left-top, 0px) / var(--ui, 1) + 14px)); }
/* #805: staand zakt de plaatsnaam onder de knoppenrij (Pauze/Meer) en wordt hij smaller, zodat
   hij niet onder de knoppen of over de minimap valt; in landschap blijft de bestaande plaats. */
html.touch-device.touch-portrait #hud .hud-place { top: max(calc(var(--hud-top) + 132px), calc(var(--hud-a-bottom, 0px) + 12px), calc(var(--hud-b-bottom, 0px) + 12px)); padding: 0 12px; }
html.touch-device.touch-portrait #hud .pl-name { font-size: clamp(34px, 10vw, 56px); }
/* S7 (#1479, #1442): staand valt het doel niet meer onder Meer en Pauze rechtsboven: zone B eindigt 8 px voor die knoppen */
html.touch-device.touch-portrait #hud .hud-zone-b { right: max(var(--hud-edge), calc((100vw - var(--t-tr-left, 100vw)) / var(--ui, 1) + 8px)); }
html.touch-device.touch-portrait #hud .pl-kick { gap: 10px; font-size: 16px; }
html.touch-device.touch-portrait #hud .pl-kick i { width: 42px; }
/* De pause-rail is op een korte telefoon scrollbaar; een dunne scrollbar maakt dat zichtbaar. */
html.touch-device #pause-menu .pm-inner.pm-game { scrollbar-width: thin; scrollbar-color: var(--ds-scroll-duim) var(--ds-scroll-spoor); }

/* #826: HUD-blokken niet onder de aanraakknoppen; tekst in de nowplaying >= 12 px. */
/* #850/#877/#985: het doel hangt bovenin (zone B), dus het vliegtuigpaneel onderin raakt het niet meer; staat het les-/minigamebord
   (body.mg-on) er ook, dan wijkt het doel (het bord hangt op dezelfde plek). */
@media (max-height: 640px) {
  html.touch-device body.plane-flying.mg-on #hud .hud-mission { display: none; }
}
/* #881: in portret is er tussen paneel, kolom en doel geen hoogte voor een
   ondertitel; de radio speelt door en nowplaying noemt de zender. Het doel houdt
   één regel over, zodat het niet tegen de linkerkolom aan schuift. */
@media (orientation: portrait) {
  html.touch-device body.plane-flying #hud .hud-mission :is(.hud-mission-progress, .hud-obj-keys, .hud-obj-dist) { display: none; }
  html.touch-device body.plane-flying #hud .hud-mission .hud-mission-label { -webkit-line-clamp: 1; line-clamp: 1; }
}
html.touch-device #hud .ach-toast { top: calc(var(--hud-top, 34px) + 72px) !important; bottom: auto !important; left: 50% !important; transform: translateX(-50%); }
html.touch-device #hud .hud-nowplaying { max-width: min(64vw, 300px); }
html.touch-device #hud .hud-nowplaying small, html.touch-device #hud .hud-nowplaying b, html.touch-device #hud .np-artist, html.touch-device #hud .np-title { font-size: max(18px, calc(12px / var(--ui, 1))); }
/* Op een telefoon was de kaart 132 px breed: "PROAT IN DE OCHTEND" werd "PROAT IN …".
   Iets breder en twee regels, zodat de titel en de omschrijving leesbaar blijven. */
html.touch-device #hud .hud-nowplaying b,
html.touch-device #hud .hud-nowplaying span:not(.np-ic) {
  white-space: normal; display: -webkit-box; -webkit-box-orient: vertical;
  -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden;
}
html.touch-device #hud .wp-text b { font-size: max(18px, calc(12px / var(--ui, 1))) !important; }
/* S13 (#1486): liggend hangt de plaatskaart in de middenkolom, rechts van de linkerkolom (nieuwskaart bovenin, straatnaam erboven de
   minimap) en links van zone C; de naam is kleiner, zodat hij niet tot op de straatnaam reikt. */
html.touch-device:not(.touch-portrait) #hud .hud-place { left: calc(var(--hud-edge) + min(300px, calc(40vw / var(--ui, 1))) + 12px); right: 300px; }
html.touch-device:not(.touch-portrait) #hud .pl-name { font-size: clamp(28px, calc(5vw / var(--ui, 1)), 48px); }
/* S13 (#1486): de ondertitel in zijn aanraakzone (touch.js markSubtitleZone); de films (#cine, intro) houden hun eigen plek */
html.touch-device.touch-subzone .ds-sub:not(#cine .ds-sub):not(#intro-montage .ds-sub):not(#trailer .ds-sub) {
  left: var(--t-sub-left); right: var(--t-sub-right); bottom: max(var(--t-sub-bottom), calc(env(safe-area-inset-bottom, 0px) + 8px));
  transform: none; margin: 0 auto; max-width: calc(100vw - var(--t-sub-left) - var(--t-sub-right));
}
/* small HUD texts stay at 12 px on screen after the phone's HUD scale (0.62-0.8) */
html.touch-device #hud :is(small, .hud-key, .ach-kicker, .ach-desc, .ach-pct, .pf-time, .pf-more, .nl-sub, .hud-mission-progress,
  .hud-district, .hud-instr small, .hud-instr .hi-keys, .hud-instr .hi-st, .hud-instr .hi-row, .hud-instr .hi-num span,
  .hud-instr .hi-lamp, .hud-instr .hi-keys .hud-key, .hud-busnext small, .hud-busnext span, .hud-busnext em,
  .pf-from, .pf-body, .pf-state, .mg-sfeer, .mg-help) { font-size: max(13px, calc(13px / var(--ui, 1))); }
/* #868: de aanraakknoppen zelf staan buiten #hud en schalen met de knopzoom; hun
   labels zakten in portret naar 11 px. 16 px in knopeenheden houdt ze op 12 px. */
@media (max-width: 700px) { #touch-ui .t-btn .t-lb { font-size: max(17px, calc(13px / var(--t-scale, 1))); } }
/* #854/#877: het les-/minigamebord staat op een telefoon linksboven (zone C zit
   rechtsboven). De toetsenbord-hulpregel in dat bord (W/S/SPATIE/…) is op aanraak
   betekenisloos en maakt het bord zo hoog dat het de minimap raakt; verbergen. */
html.touch-device #hud .mg-board .mg-help { display: none; }
@media (max-height: 640px) { #hud .mg-board { padding: 6px 10px 6px 8px; } }
/* De pauzemenu heeft in portret een eigen smalle indeling (pausemenu.css). Geen
   "Draai je toestel"-banner meer: die bedekte juist de rail bovenaan (#805). */
#touch-ui .t-left-btns, #touch-ui .t-right-btns { position: absolute; bottom: env(safe-area-inset-bottom); }
#touch-ui .t-left-btns { left: env(safe-area-inset-left); width: 0; height: 0; }
#touch-ui .t-right-btns { right: env(safe-area-inset-right); width: 0; height: 0; }
`;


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

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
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
    const hudSet = getSettings();
    off = leftOffset({ width: window.innerWidth, height: window.innerHeight, marge: hudSet.hudMarge, auto: hudSet.hudAutoBreed !== false });
    safe = safeUnits(readSafe(), s);
    root.style.setProperty('--t-sr', safe.right + 'px');
    root.style.setProperty('--t-st', safe.top + 'px');
    root.style.setProperty('--t-sl-px', Math.ceil(readSafe().left) + 'px');
    root.style.setProperty('--t-st-px', Math.ceil(readSafe().top) + 'px');
    root.style.setProperty('--t-sr-px', Math.ceil(readSafe().right) + 'px');
    // de strook die de balk in portret inneemt (schermpixels): de HUD-tekst van
    // de linkerkolom schuift er in hud_panel.css bovenlangs
    document.documentElement.style.setProperty('--t-left-top', leftStrip({ width: window.innerWidth, height: window.innerHeight, marge: hudSet.hudMarge, auto: hudSet.hudAutoBreed !== false }) + 'px');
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
    else if (a === '@etenwiel') { if (down) runRadialAction('etenwiel'); }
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

  let hulpKaart = false;
  function build() {
    brakeBtn = null; brakeNow = 'Rem';
    btnHost.textContent = '';
    // touchBar: in de menu-situatie (het wachtscherm van Samen spelen) geen spellabels; Pauze blijft
    const { plan, more: basis } = touchBar(ctx);
    // #1845: zolang de faalkaart Lichte hulp aanbiedt, staat die achter Meer (in een voertuig doet de H-knop het al)
    const heeftH = plan.some(({ b }) => b.action === 'h') || basis.some((b) => b.action === 'h');
    const more = hulpKaart && !heeftH ? [{ action: 'h', label: 'Lichte hulp' }, ...basis] : basis;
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
    const hulp = !!document.querySelector?.(FAALHULP_KAART);
    const hulpAnders = hulp !== hulpKaart;
    hulpKaart = hulp;
    if (active !== shown) {
      shown = active;
      document.documentElement.classList.toggle('touch-play', active);
      if (active && getDevice() === 'kb') noteDevice('touch');
      input.padLook = active;
      releaseAll();
      if (active) { ctx = nctx; build(); }
      document.documentElement.dataset.touchCtx = ctx; refreshGlyphs();
    } else if (active && (nctx !== ctx || hulpAnders)) {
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
