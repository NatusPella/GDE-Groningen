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

let cssDone = false;
export function createCabHud() {
  if (typeof document === 'undefined') return null;
  if (!cssDone) {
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


