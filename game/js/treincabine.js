// De cabine van de machinist (#444, #442): een tractiehendel in plaats van gas, de waakzaamheidsknop (dodemansknop),
// en het cabinebord onderin beeld (snelheid, snelheidsbord, hendel, volgend station, deuren, storingen, eindstand).
// Het eerste deel is puur (geen DOM, geen THREE: scripts/treincabine_test.mjs); het bord onderaan tekent met DOM.
// traindrive.js leest de toetsen in een cab-stand, machinist.js voedt het bord met de dienst.
import { key } from './minigamekit.js';
import { escapeHtml } from './htmlescape.js';

// --- de hendel -----------------------------------------------------------------------------------
export const LEVER_MIN = -3;   // Rem 3: volle bedrijfsrem
export const LEVER_MAX = 4;    // Tractie 4: vol vermogen
export const REPEAT_FIRST = 0.45; // s houden voor de hendel verder schuift
export const REPEAT = 0.28;
export const DM_AFTER = 35;    // s zonder iets aan te raken terwijl je rijdt: de waakzaamheid vraagt om een knop
export const DM_GRACE = 8;     // s om te reageren; daarna remt de trein vanzelf
export const DM_MIN_V = 1.5;   // m/s: stilstaand vraagt niemand iets

export const clampLever = (n) => Math.max(LEVER_MIN, Math.min(LEVER_MAX, n));
export const leverLabel = (n) => (n === 0 ? 'Rollen' : n > 0 ? `Tractie ${n}` : `Rem ${-n}`);
// de hendel als de natuurkunde hem leest (railway.js stepDriven: ctl.power, ctl.brakeF)
export const leverCtl = (n) => ({ power: n > 0 ? n / LEVER_MAX : 0, brakeF: n < 0 ? -n / -LEVER_MIN : 0 });

export function newCab() {
  return { lever: 0, hold: 0, dir: 0, dm: 0, warn: false, brake: false, count: 0, since: 0 };
}

// Een beeld. inp: { up, down (ingedrukt), upP, downP (net gedrukt), ack (waakzaamheidsknop net gedrukt), doorsOpen }.
// v: snelheid in m/s. Geeft de gebeurtenissen: 'hendel', 'waak-vraag', 'waak-ok', 'waak-rem'.
export function stepCab(cab, dt, inp, v) {
  const ev = [];
  let moved = false;
  const step = (d) => {
    if (cab.brake) return; // de waakzaamheidsrem houdt de hendel vast tot de trein staat
    const n = clampLever(cab.lever + d);
    if (n !== cab.lever) { cab.lever = n; moved = true; ev.push({ kind: 'hendel', lever: n }); }
  };
  const press = (inp.upP ? 1 : 0) - (inp.downP ? 1 : 0);
  const want = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
  if (press) { step(press); cab.dir = press; cab.hold = REPEAT_FIRST; moved = true; }
  else if (!want) { cab.dir = 0; cab.hold = 0; }
  else if (want !== cab.dir) { step(want); cab.dir = want; cab.hold = REPEAT_FIRST; moved = true; }
  else {
    cab.hold -= dt;
    if (cab.hold <= 0) { step(want); cab.hold = REPEAT; moved = true; }
  }
  // deuren open: de trein staat en trekt niet op
  if (inp.doorsOpen && cab.lever > 0) { cab.lever = 0; ev.push({ kind: 'hendel', lever: 0 }); }

  // waakzaamheid
  if (v < DM_MIN_V && !cab.brake) { cab.dm = 0; cab.warn = false; }
  else if (moved || inp.ack) {
    if (cab.warn && !cab.brake) ev.push({ kind: 'waak-ok' });
    if (!cab.brake) { cab.dm = 0; cab.warn = false; }
  } else cab.dm += dt;
  if (!cab.brake && !cab.warn && cab.dm > DM_AFTER) { cab.warn = true; ev.push({ kind: 'waak-vraag' }); }
  if (!cab.brake && cab.warn && cab.dm > DM_AFTER + DM_GRACE) {
    cab.brake = true; cab.count++; cab.lever = 0;
    ev.push({ kind: 'waak-rem' });
  }
  if (cab.brake && v < 0.3) { cab.brake = false; cab.warn = false; cab.dm = 0; }
  return ev;
}

// De snelheidsbewaking (golf4-g1, audit bus en trein T3, G7): te hard rijden kostte alleen punten en er greep niets in. Nu: drie
// seconden boven de limiet geeft een bel en een melding, nog drie seconden later remt de bewaking zelf tot je onder de limiet zit (en dat
// is een veiligheidsfout). Het pad van de waakzaamheidsrem, maar zonder de trein helemaal stil te zetten. limit in m/s (0: geen limiet).
export const BEW_MARGE = 1;   // m/s boven de limiet voor het telt
export const BEW_BEL_S = 3;
export const BEW_REM_S = 6;
export function stepBewaking(cab, dt, v, limit) {
  const ev = [];
  if (!(limit > 0)) { cab.bewT = 0; cab.bewBel = false; cab.bewRem = false; return ev; }
  if (v > limit + BEW_MARGE) {
    cab.bewT = (cab.bewT || 0) + dt;
    if (!cab.bewBel && cab.bewT >= BEW_BEL_S) { cab.bewBel = true; ev.push({ kind: 'bew-bel' }); }
    if (!cab.bewRem && cab.bewT >= BEW_REM_S) { cab.bewRem = true; cab.lever = Math.min(0, cab.lever); cab.count++; ev.push({ kind: 'bew-rem' }); }
  } else {
    if (cab.bewRem && v <= limit) { cab.bewRem = false; ev.push({ kind: 'bew-los' }); }
    if (!cab.bewRem) { cab.bewT = 0; cab.bewBel = false; }
  }
  return ev;
}

// #1632 (G8): de remkracht bouwt op. Een rem die op het moment van de hendel vol staat voelt als een knop; echte remmen hebben
// een seconde of twee nodig en laten sneller los. De bewakingsrem en de noodrem (spatie, waakzaamheid) staan meteen vol.
export const REM_OPBOUW_S = 1.5; // s van niets tot vol
export const REM_LOS_S = 0.5;    // s van vol tot niets
export function stepRemopbouw(cab, dt) {
  const doel = leverCtl(cab.lever).brakeF;
  const nu = Number.isFinite(cab.remF) ? cab.remF : 0;
  const d = Math.max(0, dt) / (doel > nu ? REM_OPBOUW_S : REM_LOS_S);
  cab.remF = doel > nu ? Math.min(doel, nu + d) : Math.max(doel, nu - d);
  return cab.remF;
}

// Wat de trein van de cabine krijgt: { power, brakeF, emergency }.
export function cabCtl(cab, emergencyKey) {
  const c = leverCtl(cab.lever);
  const rem = Number.isFinite(cab.remF) ? cab.remF : c.brakeF; // zonder opbouw-stap (een oude test of een gast) geldt de hendel direct
  return { power: cab.brake || cab.bewRem ? 0 : c.power, brakeF: cab.bewRem ? 1 : rem, emergency: !!emergencyKey || cab.brake };
}

// Seconden tot de waakzaamheid ingrijpt (alleen als er gevraagd wordt).
export const dmLeft = (cab) => (cab.warn && !cab.brake ? Math.max(0, Math.ceil(DM_AFTER + DM_GRACE - cab.dm)) : null);

export const mmss = (s) => {
  const a = Math.abs(Math.round(s));
  return `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
};

// --- wat het bord toont ----------------------------------------------------------------------------
// bv: boardView van de dienst (of null zonder dienst); cab; v in m/s.
export function cabView(cab, v, bv, vmaxV) {
  const out = {
    kmh: Math.round(v * 3.6), maxKmh: Math.round(vmaxV * 3.6), lever: cab.lever, leverText: leverLabel(cab.lever),
    brakeF: leverCtl(cab.lever).brakeF, power: leverCtl(cab.lever).power, emergency: cab.brake,
    dm: dmLeft(cab), limitKmh: null, next: null, doors: false, storing: null, service: false, faults: 0,
  };
  if (bv && !bv.done) {
    out.service = true;
    out.limitKmh = bv.limitKmh;
    out.doors = bv.doors;
    out.storing = bv.storing || null;
    out.faults = bv.faults || 0;
    out.next = {
      name: bv.name, toStop: bv.toStop, dueIn: bv.dueIn, depIn: bv.depIn, delay: bv.delay, tooFast: bv.tooFast,
      brakeFrac: bv.brakeFrac, index: bv.stopIndex + 1, count: bv.stopCount, late: bv.delayS,
    };
  }
  return out;
}

export const distText = (m) => (m < 0 ? 'voorbij' : m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`);

// --- het bord (DOM) ------------------------------------------------------------------------------------
const CSS = `
#hud .tc-cab[hidden], #hud .tc-result[hidden] { display: none; }
#hud .tc-cab { position: absolute; bottom: var(--hud-bottom, 22px); left: max(300px, calc(50% - 350px)); display: grid; grid-template-columns: auto auto auto minmax(190px, 1fr); gap: 4px 18px; align-items: center; width: min(700px, calc(100vw - 316px)); padding: 10px 18px 8px 14px; color: var(--ds-c-creme); text-shadow: var(--hud-shadow); pointer-events: none; z-index: 4;
  background: linear-gradient(0deg, color-mix(in srgb, var(--ds-c-glas) 96%, transparent), color-mix(in srgb, var(--ds-c-glas-2) 90%, transparent)); border-bottom: 3px solid var(--ds-c-licht-groen); }
#hud .tc-cab .tc-sign { width: 58px; height: 58px; border-radius: 50%; background: var(--ink, #f0ede4); border: 6px solid var(--mk-danger, #d93f3f); color: var(--gd, #0f5c30); font: bold 22px var(--ds-font-tekst); display: flex; align-items: center; justify-content: center; text-shadow: none; }
#hud .tc-cab .tc-sign.none { background: color-mix(in srgb, var(--ds-c-creme) 12%, transparent); border-color: color-mix(in srgb, var(--ds-c-creme) 30%, transparent); color: color-mix(in srgb, var(--ds-c-creme) 50%, transparent); font-size: 14px; }
#hud .tc-cab .tc-speed { text-align: center; line-height: 1; }
#hud .tc-cab .tc-speed b { display: block; font-weight: normal; font-size: 46px; letter-spacing: 1px; color: var(--mk-mission, #e8c93a); }
#hud .tc-cab .tc-speed b.over { color: var(--mk-job, #ff9a3c); }
#hud .tc-cab .tc-speed small { font-size: 13px; letter-spacing: 2px; color: color-mix(in srgb, var(--ds-c-creme) 75%, transparent); }
#hud .tc-cab .tc-lever { display: flex; flex-direction: column; gap: 1px; width: 122px; }
#hud .tc-cab .tc-lever i { display: block; height: 14px; font-style: normal; font-size: 13px; line-height: 14px; padding-left: 5px; background: color-mix(in srgb, var(--ds-c-creme) 10%, transparent); color: color-mix(in srgb, var(--ds-c-creme) 55%, transparent); }
#hud .tc-cab .tc-lever i.pw { border-left: 4px solid var(--mk-ok, #3fc97a); }
#hud .tc-cab .tc-lever i.br { border-left: 4px solid var(--mk-danger, #d93f3f); }
#hud .tc-cab .tc-lever i.zero { border-left: 4px solid var(--mut, rgba(240,237,228,0.5)); }
#hud .tc-cab .tc-lever i.on { background: color-mix(in srgb, var(--mk-mission, #e8c93a) 40%, transparent); color: var(--ink, #fff); }
#hud .tc-cab .tc-next { min-width: 0; }
#hud .tc-cab .tc-next small { display: block; font-size: 13px; letter-spacing: 3px; color: var(--ds-c-licht-groen); filter: brightness(1.35); }
#hud .tc-cab .tc-next b { display: block; font-weight: normal; font-size: 21px; letter-spacing: 1px; color: var(--ds-c-creme); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#hud .tc-cab .tc-next > span { display: block; font-size: 15px; color: color-mix(in srgb, var(--ds-c-creme) 85%, transparent); }
#hud .tc-cab .tc-next em { font-style: normal; color: var(--mk-mission, #e8c93a); }
#hud .tc-cab .tc-next .bad { color: var(--mk-job, #ff9a3c); }
#hud .tc-cab .tc-row { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 3px 16px; align-items: center; font-size: 14px; color: color-mix(in srgb, var(--ds-c-creme) 80%, transparent); font-family: var(--ds-font-tekst); }
#hud .tc-cab .tc-row .tc-door { padding: 1px 8px; background: color-mix(in srgb, var(--ds-c-creme) 12%, transparent); font-size: 14px; }
#hud .tc-cab .tc-row .tc-door.open { background: color-mix(in srgb, var(--mk-ok, #3fc97a) 25%, transparent); color: var(--ink, #f0ede4); }
#hud .tc-cab .tc-row .tc-storing { color: var(--mk-job, #ff9a3c); font-size: 16px; letter-spacing: 1px; }
#hud .tc-cab .tc-row .tc-storing::before { content: '\\26A0\\a0'; }
#hud .tc-cab .tc-alert { grid-column: 1 / -1; padding: 5px 10px; background: color-mix(in srgb, var(--mk-danger, #d93f3f) 90%, transparent); color: var(--ink, #fff); font-size: 20px; letter-spacing: 2px; text-align: center; animation: tcblink var(--ds-m-max) steps(2) 2; }
#hud .tc-cab .tc-alert[hidden] { display: none; }
@keyframes tcblink { 50% { background: color-mix(in srgb, var(--mk-danger, #d93f3f) 55%, var(--ds-c-glas)); } }
#hud .tc-intro { position: absolute; bottom: calc(var(--hud-bottom, 22px) + 190px); left: 50%; transform: translateX(-50%); width: min(560px, calc(100vw - 32px)); padding: 10px 16px; color: var(--ds-c-creme); font-size: 15px; line-height: 1.6; background: color-mix(in srgb, var(--ds-c-glas) 88%, transparent); border-left: 3px solid var(--mk-mission, #e8c93a); pointer-events: none; z-index: 4; text-shadow: var(--hud-shadow); }
#hud .tc-intro[hidden] { display: none; }
#hud .tc-intro b { font-weight: normal; color: var(--mk-mission, #e8c93a); letter-spacing: 2px; font-size: 13px; display: block; }
#hud .tc-result { position: absolute; top: 18%; left: 50%; transform: translateX(-50%); min-width: 340px; padding: 14px 22px 12px; color: var(--ds-c-creme); background: color-mix(in srgb, var(--ds-c-glas) 93%, transparent); border-top: 3px solid var(--ds-c-licht-groen); pointer-events: none; z-index: 5; text-shadow: var(--hud-shadow); }
#hud .tc-result small { display: block; font-size: 13px; letter-spacing: 3px; color: var(--g, #3fc97a); }
#hud .tc-result h3 { margin: 2px 0 8px; font-weight: normal; font-size: 30px; letter-spacing: 2px; color: var(--mk-mission, #e8c93a); }
#hud .tc-result .tc-score { display: flex; justify-content: space-between; gap: 24px; font-size: 18px; padding: 2px 0; border-bottom: 1px solid color-mix(in srgb, var(--ds-c-creme) 12%, transparent); }
#hud .tc-result .tc-score b { font-weight: normal; }
#hud .tc-result .tc-score b.good { color: var(--mk-ok, #3fc97a); }
#hud .tc-result .tc-score b.mid { color: var(--mk-mission, #e8c93a); }
#hud .tc-result .tc-score b.low { color: var(--mk-job, #ff9a3c); }
#hud .tc-result p { margin: 8px 0 0; font-size: 15px; color: color-mix(in srgb, var(--ds-c-creme) 82%, transparent); }
body.tc-on #hud .hud-speedo, body.tc-on #hud .hud-route, body.tc-on #hud .hud-place { display: none !important; }
@media (prefers-reduced-motion: reduce) { #hud .tc-cab .tc-alert { animation: none; } }
html.reduce-motion #hud .tc-cab .tc-alert, html.reduce-flash #hud .tc-cab .tc-alert { animation: none !important; }
@media (max-width: 760px) { #hud .tc-cab { left: 8px; width: calc(100vw - 16px); } }
@media (max-width: 560px) { #hud .tc-cab { grid-template-columns: auto auto 1fr; } #hud .tc-cab .tc-next { grid-column: 1 / -1; } }
/* een smalle telefoon (390 px): met de gewone tussenruimte werd het bord 410 px breed en liep het 28 px het scherm uit (gemeten) */
@media (max-width: 560px) { #hud .tc-cab { column-gap: 10px; padding: 8px 10px 6px; box-sizing: border-box; } #hud .tc-cab .tc-sign { width: 48px; height: 48px; border-width: 5px; font-size: 18px; } #hud .tc-cab .tc-speed b { font-size: 38px; } #hud .tc-cab .tc-lever { width: 104px; } #hud .tc-cab .tc-row { gap: 3px 10px; } #hud .tc-intro { bottom: calc(var(--hud-bottom, 22px) + 320px); } }
/* Zomerse zeefdruk (ADR 0040): de cabine, de uitleg en de eindstand als papier met inktrand en harde schaduw. */
#hud .tc-cab, #hud .tc-intro, #hud .tc-result { background: var(--ds-c-ink-papier); color: var(--ds-c-ink-inkt); text-shadow: none; font-family: var(--ds-font-zeef-tekst); border: var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt); border-radius: 8px; box-shadow: var(--ds-schaduw-hard); }
#hud .tc-cab .tc-sign { background: var(--ds-c-ink-papier); color: var(--ds-c-ink-inkt); font-family: var(--ds-font-zeef-kop); font-weight: 800; }
#hud .tc-cab .tc-sign.none { background: var(--ds-c-sel-vlak); border-color: var(--ds-c-inkt-zacht); color: var(--ds-c-inkt-zacht); }
#hud .tc-cab .tc-speed b { font-family: var(--ds-font-zeef-kop); font-weight: 800; color: var(--ds-c-ink-inkt); }
#hud .tc-cab .tc-speed b.over { color: var(--ds-c-rood-tx); text-shadow: var(--ds-misdruk); }
#hud .tc-cab .tc-speed small { font-family: var(--ds-font-zeef-kop); font-weight: 600; font-size: max(13px, calc(13px / var(--ui, 1))); color: var(--ds-c-inkt-zacht); }
#hud .tc-cab .tc-lever i { font-family: var(--ds-font-zeef-kop); font-weight: 600; font-size: max(13px, calc(13px / var(--ui, 1))); height: 16px; line-height: 16px; background: var(--ds-c-sel-vlak); color: var(--ds-c-inkt-zacht); }
#hud .tc-cab .tc-lever i.on { background: var(--ds-c-ink-geel); color: var(--ds-c-ink-inkt); box-shadow: inset 0 0 0 2px var(--ds-c-ink-inkt); }
#hud .tc-cab .tc-lever i.zero { border-left-color: var(--ds-c-inkt-zacht); }
#hud .tc-cab .tc-lever i.pw { border-left-color: var(--ds-c-ink-bord); }
#hud .tc-cab .tc-lever i.br { border-left-color: var(--ds-c-rood); }
#hud .tc-cab .tc-next small { font-family: var(--ds-font-zeef-kop); font-weight: 800; font-size: max(13px, calc(13px / var(--ui, 1))); color: var(--ds-c-ink-bord); filter: none; }
#hud .tc-cab .tc-next b { font-family: var(--ds-font-zeef-kop); font-weight: 800; color: var(--ds-c-ink-inkt); }
#hud .tc-cab .tc-next > span { color: var(--ds-c-ink-inkt); }
#hud .tc-cab .tc-next em { color: var(--ds-c-ink-bord); font-weight: 700; }
#hud .tc-cab .tc-next .bad { color: var(--ds-c-rood-tx); }
#hud .tc-cab .tc-row { color: var(--ds-c-inkt-zacht); font-family: var(--ds-font-zeef-tekst); }
#hud .tc-cab .tc-row b { color: var(--ds-c-ink-inkt); font-weight: 800; font-family: var(--ds-font-zeef-kop); }
#hud .tc-cab .tc-row .tc-door { background: var(--ds-c-sel-vlak); border: 2px dashed var(--ds-c-ink-inkt); font-family: var(--ds-font-zeef-kop); font-weight: 600; }
#hud .tc-cab .tc-row .tc-door.open { background: var(--ds-c-groen-vlak); color: var(--ds-c-groen-tx); border-style: solid; }
#hud .tc-cab .tc-row .tc-storing { color: var(--ds-c-rood-tx); font-family: var(--ds-font-zeef-kop); font-weight: 800; }
#hud .tc-cab .tc-alert { background: var(--ds-c-rood-vlak); color: var(--ds-c-rood-tx); border: 2px solid var(--ds-c-rood); font-family: var(--ds-font-zeef-kop); font-weight: 800; }
@keyframes tcblink { 50% { background: var(--ds-c-ink-papier); } }
#hud .tc-intro b, #hud .tc-result small { font-family: var(--ds-font-zeef-kop); font-weight: 800; font-size: max(13px, calc(13px / var(--ui, 1))); color: var(--ds-c-ink-bord); }
#hud .tc-result h3 { font-family: var(--ds-font-zeef-kop); font-weight: 800; color: var(--ds-c-ink-inkt); text-shadow: var(--ds-misdruk); }
#hud .tc-result .tc-score { font-family: var(--ds-font-zeef-kop); font-weight: 600; border-bottom: 2px dashed var(--ds-c-inkt-zacht); }
#hud .tc-result .tc-score b { font-weight: 800; }
#hud .tc-result .tc-score b.good { color: var(--ds-c-groen-tx); }
#hud .tc-result .tc-score b.mid { color: var(--ds-c-ink-inkt); }
#hud .tc-result .tc-score b.low { color: var(--ds-c-rood-tx); }
#hud .tc-result p { color: var(--ds-c-inkt-zacht); }
`;

let cssDone = false;
export function createCabHud() {
  if (typeof document === 'undefined') return null;
  if (!cssDone) {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    cssDone = true;
  }
  const hud = document.getElementById('hud') || document.body;
  const root = document.createElement('div');
  root.className = 'tc-cab';
  root.hidden = true;
  const intro = document.createElement('div');
  intro.className = 'tc-intro';
  intro.hidden = true;
  const res = document.createElement('div');
  res.className = 'tc-result';
  res.hidden = true;
  hud.appendChild(root); hud.appendChild(intro); hud.appendChild(res);
  let last = '', lastRes = '', lastIntro = '';
  const notches = [];
  for (let n = LEVER_MAX; n >= LEVER_MIN; n--) notches.push(n);
  return {
    root,
    show() { root.hidden = false; document.body.classList.add('tc-on'); last = ''; },
    hide() { root.hidden = true; intro.hidden = true; res.hidden = true; document.body.classList.remove('tc-on'); last = ''; lastRes = ''; },
    // v: cabView; helpHtml: de toetsenregel
    set(v, helpHtml) {
      const sig = JSON.stringify([v, helpHtml]);
      if (sig === last) return;
      last = sig;
      const over = v.limitKmh != null && v.kmh > v.limitKmh + 3;
      const lever = notches.map((n) => `<i class="${n > 0 ? 'pw' : n < 0 ? 'br' : 'zero'}${n === v.lever ? ' on' : ''}">${leverLabel(n)}</i>`).join('');
      const nx = v.next;
      const nextHtml = nx
        ? `<small>VOLGEND STATION ${nx.index}/${nx.count}</small><b>${escapeHtml(nx.name)}</b><span><em>${distText(nx.toStop)}</em> &middot; ${nx.depIn != null ? `vertrek over ${mmss(nx.depIn)}` : `aankomst ${nx.dueIn >= 0 ? `over ${mmss(nx.dueIn)}` : `${mmss(-nx.dueIn)} te laat`}`}</span><span class="${nx.tooFast || nx.late > 10 ? 'bad' : ''}">${nx.late > 10 ? `${mmss(nx.late)} te laat` : nx.late < -10 ? `${mmss(nx.late)} voor op schema` : 'op tijd'}${nx.tooFast ? ' &middot; te hard' : ''}</span>`
        : `<small>GEEN DIENST</small><b>Vrij rijden</b><span>${key('G')} dienst rijden vanaf de halte</span>`;
      root.innerHTML = `<div class="tc-sign${v.limitKmh == null ? ' none' : ''}" title="snelheidsbord">${v.limitKmh == null ? 'vrij' : v.limitKmh}</div>`
        + `<div class="tc-speed"><b class="${over ? 'over' : ''}">${v.kmh}</b><small>KM/U${v.maxKmh ? ` (MAX ${v.maxKmh})` : ''}</small></div>`
        + `<div class="tc-lever" title="tractiehendel">${lever}</div><div class="tc-next">${nextHtml}</div>`
        + `<div class="tc-alert" ${v.dm != null || v.emergency ? '' : 'hidden'}>${v.emergency ? 'WAAKZAAMHEIDSREM: de trein remt vanzelf' : `WAAKZAAM? Druk ${key('K')} binnen ${v.dm} s`}</div>`
        + `<div class="tc-row"><span>Hendel: <b>${v.leverText}</b></span>`
        + `<span class="tc-door${v.doors ? ' open' : ''}">Deuren ${v.doors ? 'open' : 'dicht'}</span>`
        + `${v.storing ? `<span class="tc-storing">${escapeHtml(v.storing)}</span>` : ''}`
        + `<span>${helpHtml || ''}</span></div>`;
    },
    // De uitleg bij het instappen: een paar seconden, alleen als de speler nog niets heeft aangeraakt.
    intro(html) {
      if (html === lastIntro) return;
      lastIntro = html;
      intro.hidden = !html;
      intro.innerHTML = html || '';
    },
    // De eindstand na een dienst: r = result van machinistrules, pay in euro's.
    result(r, pay, abandoned, helpHtml) {
      if (!r) { res.hidden = true; lastRes = ''; return; }
      const sig = JSON.stringify([r, pay, abandoned]);
      if (sig === lastRes) { res.hidden = false; return; }
      lastRes = sig;
      const cls = (p) => (p >= 85 ? 'good' : p >= 60 ? 'mid' : 'low');
      res.hidden = false;
      res.innerHTML = `<small>${abandoned ? 'DIENST GESTOPT' : 'EINDSTAND VAN DE DIENST'}</small><h3>${r.medalName} &middot; ${r.score} punten</h3>`
        + `<div class="tc-score"><span>Halten gehaald</span><b>${r.made} van ${r.stops}</b></div>`
        + `<div class="tc-score"><span>Punctualiteit</span><b class="${cls(r.punct)}">${r.punct}%</b></div>`
        + `<div class="tc-score"><span>Comfort</span><b class="${cls(r.comfort)}">${r.comfort}%</b></div>`
        + `<div class="tc-score"><span>Veiligheid</span><b class="${cls(r.veilig)}">${r.veilig}%</b></div>`
        + `<div class="tc-score"><span>Beloning</span><b class="good">${pay > 0 ? `€${pay}` : 'niets'}${r.faultless ? ' (rit zonder fouten)' : ''}</b></div>`
        + `<p>${helpHtml || ''}</p>`;
    },
  };
}


