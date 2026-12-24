// Shared bits of the Minigames batch 1 (discgolf.js, pitchputt.js,
// skatepark.js, kartbaan.js). Everything fixed in the world is given as
// WGS84 and goes through the shared projection (rdnew.js), never as
// coordinates of an older frame. No THREE here, so the pure rule files and
// their node tests can import it.
import { wgsToWorld } from './rdnew.js';
import { keyTextHtml, boundKeyText } from './keycap.js';
import { GOLF_VORM } from './golficons.js';
import { zetContext, contextVan } from './ctxidentiteit.js';
import { STOP_DIRECT, STOP_VRAAG, STOP_BEVESTIG, STOP_DOORGAAN, stopUitkomst } from './stopconventie.js';
import { deviceText } from './touchui.js';

// Scene, banner and card of the running game, set by activities.js: a minigame that imports them
// itself would sit in the big import cycle through scene3d/cinematics/hudcards (#108).
export const gameUi = { getScene: () => null, showBanner: () => {}, showCard: () => {} };

export const geo = (lat, lon) => {
  const [x, y] = wgsToWorld(lat, lon);
  return { x, y };
};

// A local frame: u along `rot` from the origin, v square to it. The map's y runs
// south, so seen on screen (and on the map) +v lies to the RIGHT of +u.
export function frame(origin, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return {
    origin,
    rot,
    toW: (u, v) => ({ x: origin.x + c * u - s * v, y: origin.y + s * u + c * v }),
    toL: (x, y) => ({ u: (x - origin.x) * c + (y - origin.y) * s, v: -(x - origin.x) * s + (y - origin.y) * c }),
  };
}

// Medal 0..3 for a value against [bronze, silver, gold]; `lower`: smaller is better.
export function medalFrom(value, at, lower = false) {
  let m = 0;
  for (let i = 0; i < at.length; i++) if (lower ? value <= at[i] : value >= at[i]) m = i + 1;
  return m;
}

export function fmtTime(s) {
  if (!Number.isFinite(s)) return '-:--.--';
  // eerst op honderdsten afronden, dan splitsen: 59,999 s is 1:00.00 en nooit 0:60.00
  const cs = Math.max(0, Math.round(s * 100));
  const m = Math.floor(cs / 6000);
  const r = (cs - m * 6000) / 100;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`;
}

export const angDiff = (a, b) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Wind as the shared little struct: speed m/s and the direction it blows to (rad).
export function windText(wind) {
  const sp = wind && Number.isFinite(wind.speed) ? wind.speed : 0;
  const bft = Math.round(Math.sqrt(Math.max(0, sp)) * 1.1);
  return bft < 1 ? 'Windstil' : `Wind ${bft} Bft`;
}

// De windrichting als kompasletter (#616): de richting waar de wind naartoe waait, 0 = noord.
// Zo leest "Wind 3 Bft NO" op de regatta, waar de wind de hele sport bepaalt.
export function windDirection(wind) {
  const labels = ['N', 'NO', 'O', 'ZO', 'Z', 'ZW', 'W', 'NW'];
  const d = Number(wind && wind.dir);
  if (!Number.isFinite(d)) return '';
  const i = Math.round((((d % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return labels[i];
}

export function newWind(rand = Math.random, max = 5) {
  return { speed: rand() * max, dir: rand() * Math.PI * 2 };
}

// De bordmaat die uit de CSS volgt (#596): zo kan een test 1280x720, 1920x1080 en 390x844 natrekken
// zonder browser. De waarden komen uit de regels in CSS hieronder (zelfde formule, één bron).
export function boardBox(vw, ui = 1) {
  const edge = 46;
  if (!(vw > 0)) return { max: 0, min: 0, mobile: false };
  if (vw <= 480) return { max: Math.max(0, vw - 32), min: 0, mobile: true };
  const basis = Math.min(760, vw / (ui || 1) - 2 * (edge + 310), vw - 32);
  const smal = vw <= 1500 ? vw / (ui || 1) - edge - 372 - 330 : Infinity;
  return { max: Math.max(0, Math.min(basis, smal)), min: 360, mobile: false };
}

// #877/#881: op een korte telefoon (liggend) en op een smalle telefoon (staand)
// is er geen ruime strook voor het les-/minigamebord: daar wordt het één regel.
export function compactBoard(width, height) {
  return (width <= 1000 && height <= 520) || width <= 480;
}

// --- HUD board ----------------------------------------------------------------------------------

// De sfeer van een activiteit (#595, #596): de gedeelde balk is de drager. Bordvorm, sfeernaam en tint
// komen uit de ene sfeertabel; een bord zonder sfeer houdt de neutrale balk.
import { sfeerVan } from './activiteitensfeer.js';
import { escapeHtml as esc } from './htmlescape.js';
export { esc };


let cssDone = false;
let inputMod = null;

// 11-12: de toets waar de actie nu op staat (een aangepaste toets toont zijn eigen letter); een HTML-teken als &larr; blijft zoals het is
export const key = (t) => `<span class="ds-z-toets">${/^&/.test(String(t)) ? t : esc(boundKeyText(t))}</span>`;

// --- Per-game HUD theme (#453) -------------------------------------------------------------------
// One table for the HUD of every minigame: its title, its accent (the board's border, title and meters) and its icon.
// The icons are flat low-poly SVG shapes in the design tokens (cream, the greens, the one red) with their own form
// next to the colour, and hidden from screen readers because the title already names the game. No new imagery: a game
// takes an icon that is already there, so the four of this board sit next to the golf set (golficons.js) and games
// that share a kind of play (the water sports) share its icon. A game without a row here keeps the neutral board:
// createBoard(title, accent) still works as before.
const MG_ICONEN = {
  // discgolf: een hoekige schijf (de basket staat op de baan, niet in het bord)
  disc: `<polygon points="4,17 11,14 18,17 12,20" style="fill:var(--ds-c-ink-inkt)"/><polygon points="11,5 18,8.5 18,15.5 11,19 4,15.5 4,8.5" style="fill:var(--ds-c-ink-bord)"/><polygon points="11,5 18,8.5 11,12" style="fill:var(--ds-c-ink-papier)"/><polygon points="11,12 18,15.5 11,19" style="fill:var(--ds-c-inkt-zacht)"/><polygon points="11,12 4,15.5 4,8.5" style="fill:var(--ds-c-inkt-zacht)"/>`,
  // golf: de vlag in de hole
  vlag: `<ellipse cx="12" cy="20.5" rx="6" ry="2" style="fill:var(--ds-c-ink-inkt)"/><polygon points="12,3 12,20 13.2,20 13.2,3" style="fill:var(--ds-c-ink-bord)"/><polygon points="13.2,3.5 21,6.8 13.2,10.2" style="fill:var(--ds-c-ink-roze)"/><polygon points="13.2,3.5 21,6.8 13.2,6.8" style="fill:var(--ds-c-ink-roze)"/>`,
  // skatepark: een deck met twee wielen
  skate: `<polygon points="3,10 20,7.5 21.5,11.5 4.5,14" style="fill:var(--ds-c-ink-bord)"/><polygon points="4.5,14 21.5,11.5 21.5,12.8 4.5,15.3" style="fill:var(--ds-c-inkt-zacht)"/><polygon points="7,15.3 9.4,15 9.4,18 7,18.3" style="fill:var(--ds-c-ink-inkt)"/><polygon points="16,13.6 18.4,13.3 18.4,16.3 16,16.6" style="fill:var(--ds-c-ink-inkt)"/>`,
  // karten: de geblokte finishvlag
  kart: `<polygon points="3,2.5 4.6,2.5 4.6,21.5 3,21.5" style="fill:var(--ds-c-inkt-zacht)"/><polygon points="4.6,3 21,3 21,13.5 4.6,13.5" style="fill:var(--ds-c-ink-bord)"/><polygon points="4.6,3 8.7,3 8.7,8.2 4.6,8.2" style="fill:var(--ds-c-ink-inkt)"/><polygon points="12.8,3 16.9,3 16.9,8.2 12.8,8.2" style="fill:var(--ds-c-ink-inkt)"/><polygon points="8.7,8.2 12.8,8.2 12.8,13.5 8.7,13.5" style="fill:var(--ds-c-ink-inkt)"/><polygon points="16.9,8.2 21,8.2 21,13.5 16.9,13.5" style="fill:var(--ds-c-ink-inkt)"/>`,
  // de golfset (golficons.js): bal, wedge, putter, zand, water, beurt, oog en winnaar
  ...GOLF_VORM,
  // #627: drie vlaggetjes (de kermis) en de gondel van het rad
  vlaggen: `<polygon points="3,5 3,20 4.5,20 4.5,5" style="fill:var(--ds-c-inkt-zacht)"/><polygon points="4.5,5 12,7 4.5,10" style="fill:var(--ds-c-ink-roze)"/><polygon points="12,3 12,18 13.5,18 13.5,3" style="fill:var(--ds-c-inkt-zacht)"/><polygon points="13.5,3 21,5 13.5,8" style="fill:var(--ds-c-ink-geel)"/>`,
  gondel: `<polygon points="9,3 15,3 15,5 9,5" style="fill:var(--ds-c-inkt-zacht)"/><polygon points="11.4,5 12.6,5 12.6,15 11.4,15" style="fill:var(--ds-c-inkt-zacht)"/><polygon points="5,16 19,16 16.5,21 7.5,21" style="fill:var(--ds-c-ink-bord)"/><polygon points="7.5,17.5 16.5,17.5 16.5,19 7.5,19" style="fill:var(--ds-c-inkt-zacht)"/>`,
  // #630: de duif van de duivenmelker
  duif: `<polygon points="4,8 7,6 10,4 14,5 16,7 20,6 17,10 19,13 15,13 14,17 11,15 8,16 7,13 4,12 6,10" style="fill:var(--ds-c-ink-bord)"/><polygon points="6,10 9,8 12,9 10,12" style="fill:var(--ds-c-inkt-zacht)"/><polygon points="15,7 17,9 16,11 14,9" style="fill:var(--ds-c-inkt-zacht)"/><ellipse cx="7" cy="10" rx="2.4" ry="1.6" style="fill:var(--ds-c-ink-bord)"/><polygon points="22,11 19,9 19,13" style="fill:var(--ds-c-ink-roze)"/>`,
};

// Zeefdruk (ADR 0040, #1000): het bord en het stopvenster dragen de identiteit van een spel met het embleem (`icoon`) en de
// bordvorm uit de sfeertabel, in de vijf inkten; `accent` kleurt geen scherm meer en wordt alleen nog door de wereld gelezen
// (markeringen en 3D-details van het spel zelf). De proefset golf en farming (#1004) krijgt een eigen embleemtabel.
export const MG_THEMA = {
  discgolf: { titel: 'DISCGOLF STADSPARK', accent: '#f08a2e', icoon: 'disc' },
  pitchputt: { titel: 'PITCH & PUTT', accent: '#46b36a', icoon: 'vlag' },
  skatepark: { titel: 'SKATEPARK STADSPARK', accent: '#e8523a', icoon: 'skate' },
  penalty: { titel: 'PENALTYSERIE EUROBORG', accent: '#5fae52', icoon: 'bal' },
  voetbal: { titel: 'VOETBAL EUROBORG', accent: '#2f9e5b', icoon: 'bal' },
  kartbaan: { titel: 'KARTEN IN ULRUM', accent: '#f2b82a', icoon: 'kart' },
  // de toren: wie boven is wint (kroon)
  klimtoren: { titel: 'KLIMTOREN ZERNIKE', accent: '#d9455f', icoon: 'vlag' }, // #620: de vlag op de top zegt klimmen, niet 'winnaar'
  // het water: baantjes, skiën, hengelen, zeilen en de rondvaart delen het golf-icoon van de golven
  zwembad: { titel: 'ZWEMBAD HET NATTE PAPIER', accent: '#2fc4c9', icoon: 'water' },
  waterski: { titel: 'WATERSKIBAAN GRUNOPARK', accent: '#1f9e86', icoon: 'water' },
  hengelen: { titel: 'HENGELEN', accent: '#7aa63a', icoon: 'water' },
  regatta: { titel: 'ZEILREGATTA', accent: '#3f8fa0', icoon: 'water' },
  vaardienst: { titel: 'KADEDIENST', accent: '#cf7f5a', icoon: 'water' },
  // de pan: een ronde koek (de bal)
  pannenkoek: { titel: 'PANNENKOEKENSCHIP DE GOUDEN PAN', accent: '#b8792a', icoon: 'bal' },
  // op weg: de wandeling en het carillon gaan om de beurt verder (de pijl)
  wandeling: { titel: 'WANDELING WINSUM', accent: '#a3c94a', icoon: 'beurt' },
  carillon: { titel: 'CARILLON MARTINITOREN', accent: '#c9a227', icoon: 'beurt' },
  // het luchtruim: de school en de rondvlucht kijken van boven (het oog)
  vliegschool: { titel: 'VLIEGSCHOOL DE WINDWIJZER', accent: '#d9d4be', icoon: 'oog' },
  vluchtdienst: { titel: 'VLUCHT', accent: '#8fb04a', icoon: 'vlag' }, // #623: eigen vaan, niet het oog van de vliegschool
  // de ring: een rondje stad tegen de klok, de richting-pijl in het groen van de startlampen (#618)
  ringrace: { titel: 'RINGRACE', accent: '#1e9e56', icoon: 'beurt' },
  // padel (#599): geen eigen blauw meer; het accent komt uit de bestaande a11y-paletten, het icoon is de bal
  padel: { titel: 'PADEL', accent: '#cf6fb0', icoon: 'bal' },
  // de arena en de machinist: een wedstrijd met een uitslag (de kroon) en een dienst met een perron (de pijl, #625)
  pvparena: { titel: 'PVP-ARENA', accent: '#c9568a', icoon: 'winnaar' },
  machinist: { titel: 'MACHINIST', accent: '#b3b3a2', icoon: 'beurt' },
  // #596: de twee borden die buiten de tabel vielen: boerenwerk (het weiland) en het vertrekbord.
  boeren: { titel: 'BOERENWERK', accent: '#8fae45', icoon: 'beurt' },
  station: { titel: 'VERTREKBORD', accent: '#a6a695', icoon: 'beurt' },
  // #627/#628/#630: kermis, reuzenrad, carbid en de duif stonden buiten de tabel; nu hebben ze één
  // accent, titel en icoon, zodat hun eigen bord-CSS kon verdwijnen.
  kermis: { titel: "BOTSAUTO'S", accent: '#d45c86', icoon: 'vlaggen' },
  hoogvlieger: { titel: 'HOOGVLIEGER', accent: '#b9a27a', icoon: 'gondel' },
  carbid: { titel: 'CARBID', accent: '#d9662e', icoon: 'disc' },
  duivenmelker: { titel: 'DUIVENMELKER', accent: '#8a9aa6', icoon: 'duif' },
};

export function mgIcoon(naam, px = 16) {
  const v = MG_ICONEN[naam];
  if (!v) return '';
  return `<svg class="mg-ic" width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${v}</svg>`;
}

// The HUD theme of an activity, or null for one that has none (yet).
export const mgThema = (id) => MG_THEMA[id] || null;

// A board at the top centre for one game: title, a row of figures, optional
// cells (a scorecard) and meter, a flash line and one line of key hints.
// Leave `accent` out and pass an id from MG_THEMA for the game's own title, colour and icon.
// Het vormvlak als HTML voor borden die hun eigen DOM hebben (#595, #599): dezelfde sfeertabel en
// hetzelfde patroon als createBoard, zodat er geen tweede sfeersysteem ontstaat.
export function sfeerVlakHtml(id) {
  const sfeer = sfeerVan(id);
  if (!sfeer) return '';
  const vlak = !!sfeer.vorm;
  return vlak ? `<span class="mg-vorm" aria-hidden="true"></span>` : '';
}

export function createBoard(title, accent) {
  const thema = MG_THEMA[title];
  const titel = thema ? thema.titel : title;
  const kleur = thema ? thema.accent : accent;
  // #595/#596: de sfeer van de activiteit (als dit bord bij een activiteit-id hoort) draagt de balk:
  // sfeernaam naast de titel, één watermark in de marge en de bordvorm als data-attribuut.
  const sfeer = sfeerVan(title);
  if (!cssDone && typeof document !== 'undefined') {
        cssDone = true;
  }
  const root = document.createElement('div');
  root.className = 'mg-board';
  // de identiteit van het spel is het embleem plus de bordvorm; de kleur (kleur/accent) leest alleen de wereld nog (markeringen, 3D)
  root.style.setProperty('--mg-acc', 'var(--ds-c-ink-bord)');
  if (thema) root.dataset.mg = title;
  zetContext(root, contextVan(title)); // #1004: de proefset golf en farming draagt een eigen band en stempel
  if (sfeer) { root.dataset.sfeer = title; root.dataset.sfeerbord = sfeer.bordvorm; }
  // #596: het vormvlak van de sfeer, uit dezelfde patroontabel als de loopbaanbanden
  const vlak = !!(sfeer && sfeer.vorm);
  root.hidden = true;
  root.innerHTML = `${vlak ? `<span class="mg-vorm" aria-hidden="true"></span>` : ''}<small>${thema ? mgIcoon(thema.icoon) : ''}<span>${titel}</span>${sfeer ? `<em class="mg-sfeer">${sfeer.naam}</em>` : ''}</small>${sfeer ? `<b class="mg-watermark" aria-hidden="true">${sfeer.naam}</b>` : ''}<div class="mg-row"></div><div class="mg-cells" hidden></div><div class="mg-extra" hidden></div><div class="mg-meter" hidden><span class="mg-bar"><i></i><em></em></span><span class="mg-meter-t"></span></div><div class="mg-flash"></div><div class="mg-help"></div>`;
  (document.getElementById('hud') || document.body).appendChild(root);
  // #854/#877/#881: op een korte telefoon (liggend) en op een smalle telefoon
  // (staand) kan het bord niet op de gewone hoogte gecentreerd staan zonder zone C
  // (klok/datum links van Pauze en Meer) te raken. De CSS-mediaregel bleek in de
  // praktijk niet aan te slaan op dit bord; daarom hier de positie inline (wint van
  // elke stylesheet): onder de zone C-rij, horizontaal gecentreerd en niet breder
  // dan tussen de randen. De compacte éénregelstand zelf is CSS onder
  // body.plane-flying, zodat het bord in de lesmenu's gewoon zijn tekst houdt en
  // pas tijdens de vlucht inklapt.
  if (typeof window !== 'undefined' && compactBoard(window.innerWidth, window.innerHeight)) {
    const uiS = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;
    const hudEl = document.getElementById('hud');
    const edge = (hudEl && parseFloat(getComputedStyle(hudEl).getPropertyValue('--hud-edge'))) || 46;
    root.style.left = '50%';
    root.style.transform = 'translateX(-50%)';
    root.style.top = '170px'; // net onder de zone C-rij, boven de paneeltop (153 px op 800x360)
    root.style.maxWidth = `${Math.min(560, window.innerWidth / uiS - 2 * edge)}px`;
  }
  const q = (s) => root.querySelector(s);
  const el = { row: q('.mg-row'), cells: q('.mg-cells'), extra: q('.mg-extra'), meter: q('.mg-meter'), bar: q('.mg-meter i'), mark: q('.mg-meter em'), meterT: q('.mg-meter-t'), flash: q('.mg-flash'), help: q('.mg-help') };
  let last = '';
  // a cell with `key` sends that key while touched
  const tapFor = (e, type) => {
    const c = e.target.closest && e.target.closest('i[data-k]');
    if (!c) return;
    e.preventDefault();
    // input.js only loads in the browser (the rule tests import this file)
    inputMod = inputMod || import('./input.js');
    inputMod.then((m) => m.sendKey(type, c.dataset.k, 'touch'));
  };
  el.cells.addEventListener('pointerdown', (e) => tapFor(e, 'keydown'));
  el.cells.addEventListener('pointerup', (e) => tapFor(e, 'keyup'));
  el.cells.addEventListener('pointercancel', (e) => tapFor(e, 'keyup'));
  return {
    root,
    show() { root.hidden = false; document.body.classList.add('mg-on', 'mg-board'); last = ''; },
    hide() {
      root.hidden = true;
      document.body.classList.remove('mg-board');
      if (typeof document !== 'undefined' && !document.querySelector('#hud .cw-panel:not([hidden])')) {
        document.body.classList.remove('mg-on');
      }
      cancelStopAsk();
    },
    // { row: html, cells: [{ t, cls }], extra: html (een blok onder de cellen, bv. een scorebord), meter: { v, mark, color, text }, flash, bad, help: html }
    set(s) {
      const sig = JSON.stringify([s.row, s.cells, s.extra, s.meter && [Math.round(s.meter.v * 100), s.meter.mark != null ? Math.round(s.meter.mark * 100) : -1, s.meter.color, s.meter.text], s.flash, !!s.bad, s.help]);
      if (sig === last) return;
      last = sig;
      el.row.innerHTML = s.row || '';
      if (s.cells) {
        el.cells.hidden = false;
        el.cells.innerHTML = s.cells.map((c) => `<i class="${c.cls || ''}"${c.key ? ` data-k="${c.key}"` : ''}>${c.t}</i>`).join('');
      } else { el.cells.hidden = true; el.cells.innerHTML = ''; } // .mg-cells heeft display:flex: hidden alleen verbergt niets, dus ook leegmaken
      if (s.extra) { el.extra.hidden = false; el.extra.innerHTML = s.extra; } else { el.extra.hidden = true; el.extra.innerHTML = ''; }
      if (s.meter) {
        el.meter.hidden = false;
        el.meterT.textContent = s.meter.text || '';
        el.meterT.style.display = s.meter.text ? '' : 'none';
        el.bar.style.width = `${Math.round(clamp(s.meter.v, 0, 1) * 100)}%`;
        el.bar.style.background = s.meter.color || '';
        el.mark.style.display = s.meter.mark == null ? 'none' : '';
        if (s.meter.mark != null) el.mark.style.left = `${Math.round(clamp(s.meter.mark, 0, 1) * 100)}%`;
      } else el.meter.hidden = true;
      el.flash.textContent = s.flash || '';
      el.flash.classList.toggle('bad', !!s.bad);
      el.help.innerHTML = s.help || '';
    },
  };
}

// A text bubble over somebody (no voice): replaces their earlier one.
export function bubble(w, { x, y, name, text, female = false, h = 2.1, ttl = 0, follow = null, tag = 'mg' }) {
  const sp = w.extraSpeakers || (w.extraSpeakers = []);
  for (let i = sp.length - 1; i >= 0; i--) if (sp[i].mgTag === tag && sp[i].speechName === name) sp.splice(i, 1);
  sp.push({ x, y, h, follow: follow || undefined, female, speechName: name, speechText: text, speechUntil: w.time + (ttl || Math.max(2.6, 1.2 + text.length * 0.06)), mgTag: tag });
}

export function clearBubbles(w, tag) {
  if (w.extraSpeakers) w.extraSpeakers = w.extraSpeakers.filter((e) => e.mgTag !== tag);
}

export const pick = (list, rand = Math.random) => list[Math.floor(rand() * list.length)];

// Backspace or the pad's B stops any of the games at once; Esc asks "Stoppen?"
// first (a second Esc or Enter confirms, Space carries on).
let stopAsk = null;
function cancelStopAsk() {
  if (!stopAsk) return;
  clearTimeout(stopAsk.timer);
  if (typeof window !== 'undefined' && stopAsk.onKey) window.removeEventListener('keydown', stopAsk.onKey, true);
  const pf = stopAsk.prevFocus;
  stopAsk.el.remove();
  stopAsk = null;
  if (pf && pf.isConnected && pf.focus) pf.focus({ preventScroll: true });
}
// Staat de vraag "Stoppen?" open? Een spel alleen op deze machine kan zolang stilstaan (de voetbalklok, kwaliteitsronde 0.70); in Samen spelen loopt alles door.
export const stopVraagOpen = () => !!stopAsk;
export function stopPressed(input) {
  // #688: één stopconventie, ook voor de pad-B (die komt als backspace binnen) en touch (de knoppen).
  const direct = STOP_DIRECT.some((k) => input.wasPressed(k));
  const start = input.wasPressed(STOP_VRAAG);
  const bevestig = STOP_BEVESTIG.some((k) => input.wasPressed(k));
  const doorgaan = STOP_DOORGAAN.some((k) => input.wasPressed(k));
  const uitkomst = stopUitkomst({ direct, vraagOpen: !!stopAsk, bevestig, doorgaan, start });
  if (uitkomst === 'stop') {
    for (const k of [...STOP_DIRECT, ...STOP_BEVESTIG]) if (input.wasPressed(k)) input.consume(k);
    cancelStopAsk();
    return true;
  }
  if (uitkomst === 'door') {
    for (const k of STOP_DOORGAAN) if (input.wasPressed(k)) input.consume(k);
    cancelStopAsk();
    return false;
  }
  if (uitkomst === 'vraag' && typeof document !== 'undefined') {
    input.consume(STOP_VRAAG);
    const prevFocus = document.activeElement;
    const el = document.createElement('div');
    el.className = 'mg-stopask';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Stoppen?');
    // #596: het venster staat in de HUD-stijl, met echte knoppen zodat touch ook een uitweg heeft.
    el.innerHTML = '<b>Stoppen?</b><div class="mg-stopbtns" role="group" aria-label="Stoppen?">' +
      '<button type="button" data-do="door"><span class="mg-bt">Doorgaan</span>' + keyTextHtml('{SPACE}') + '</button>' +
      '<button type="button" data-do="stop"><span class="mg-bt">Stoppen</span>' + keyTextHtml('{ESC}') + '</button></div>' +
      '<small>' + deviceText('', 'Tik op Stoppen of Doorgaan') + '</small>';
    const kies = (k) => {
      // dezelfde toetsweg als de rest van het spel: keydown + keyup via input.js
      inputMod = inputMod || import('./input.js');
      inputMod.then((m) => { m.sendKey('keydown', k, 'touch'); m.sendKey('keyup', k, 'touch'); });
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('button[data-do]');
      if (!b) return;
      kies(b.dataset.do === 'stop' ? 'enter' : ' ');
    });
    const onKey = (e) => {
      // only Tab is taken (the dialog is modal); the arrow keys go on to the game, which keeps running under the question (a player who steers with the arrows keeps the steering)
      if (e.key === 'Tab') {
        const btns = [...el.querySelectorAll('button[data-do]')];
        if (!btns.length) return;
        e.preventDefault(); e.stopPropagation();
        const i = btns.indexOf(document.activeElement);
        const dir = e.shiftKey ? -1 : 1;
        btns[i < 0 ? 0 : (i + dir + btns.length) % btns.length].focus({ preventScroll: true });
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && document.activeElement && el.contains(document.activeElement)) {
        const b = document.activeElement.closest && document.activeElement.closest('button[data-do]');
        if (b) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) b.click(); }
      }
    };
    if (typeof window !== 'undefined') window.addEventListener('keydown', onKey, true);
    document.body.appendChild(el);
    const door = el.querySelector('button[data-do="door"]');
    if (door && door.focus) door.focus({ preventScroll: true });
    stopAsk = { el, timer: setTimeout(cancelStopAsk, 8000), onKey, prevFocus };
  }
  return false;
}

// How much of the remaining distance one frame covers: `k` is the fraction at
// 60 frames per second, scaled to `dt` seconds. A pause or a hitch counts for
// at most a quarter second, so the camera glides on instead of jumping; the
// same elapsed time gives the same pose on a fast and a slow screen (#436).
// Tekst veilig in innerHTML (een naam van een medespeler in het bord): de naam is al gefilterd door de host, maar de veiligheid hangt niet aan andere bestanden (review 21-11).

// Een tussenstand als tabel (#1000, Samen spelen): een rij per deelnemer, de eigen rij gemarkeerd. Wie wegvalt blijft staan met
// het woord "weg" in de laatste cel (nooit alleen een kleur of een streep), zodat iedereen ziet dat hij er niet meer bij is.
// kop: de kolomnamen met '#' en de naam vooraan; rijen: [{ naam, cellen: ['..'], eigen, weg }]; de plek is de volgorde.
export function standTabel(kop, rijen) {
  const kolommen = kop.map((k) => `<th scope="col">${esc(k)}</th>`).join('');
  if (!rijen || !rijen.length) return `<table class="mg-stand"><thead><tr>${kolommen}</tr></thead><tbody><tr><td colspan="${kop.length + 1}">Nog niemand</td></tr></tbody></table>`;
  const body = rijen.map((r, i) => {
    r = { ...r, cellen: r.cellen || [] };
    const cellen = r.cellen.map((c, k) => (r.weg ? (k === r.cellen.length - 1 ? 'weg' : '-') : c));
    return `<tr class="${[r.eigen ? 'on' : '', r.weg ? 'weg' : ''].filter(Boolean).join(' ')}"><td>${i + 1}</td><th scope="row">${esc(r.naam)}</th>${cellen.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`;
  }).join('');
  return `<table class="mg-stand"><thead><tr>${kolommen}</tr></thead><tbody>${body}</tbody></table>`;
}

export function easeStep(k, dt = 1 / 60) {
  const d = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 1 / 60;
  return 1 - Math.pow(1 - clamp(k, 0.001, 0.999), d * 60);
}

// Ease a camera pose onto a target one. `k` is the fraction per frame at 60 fps
// and the step is scaled to the frame time in `state.dt` (the game stores it in
// its update), so the camera follows per second instead of per frame.
export function easeCamera(state, pos, at, k = 0.12) {
  if (!state.cam) state.cam = { pos: { ...pos }, at: { ...at } };
  const f = easeStep(k, state.dt);
  for (const key2 of ['x', 'y', 'z']) {
    state.cam.pos[key2] += (pos[key2] - state.cam.pos[key2]) * f;
    state.cam.at[key2] += (at[key2] - state.cam.at[key2]) * f;
  }
  return { position: { ...state.cam.pos }, lookAt: { ...state.cam.at } };
}

// Deterministic random for the rule tests.
export function makeRng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}


