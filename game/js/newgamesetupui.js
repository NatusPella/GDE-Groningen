// Unified pre-boot new-game setup dialog: combines difficulty presets/options (difficultycard.js),
// starting apartment selection (startwoning.js), and character appearance/clothing with live 3D preview
// (karaktermaker.js) into one screen with safe defaults pre-selected. Uses #online-start / .os-overlay
// so the boot watchdog, loading screen, and main-menu backdrop rules apply automatically.
// Local only: no network, no direct storage access.
import { escapeHtml as esc } from './htmlescape.js';
import { trapTabInCard } from './listnav.js';
import { icoon } from './icons.js';
import { keyTextHtml } from './keycap.js';
import { DIFFICULTY_DEFAULT, cleanProfile, difficultySummary } from './difficulty.js';
import {
  CARD_TEXT,
  OPTION_DEFS,
  OPTION_GROUPS,
  levelCards,
  levelMeters,
  meterWoorden,
  stepDraft,
  draftLabel,
  draftLevel,
} from './difficultycard.js';
import { setMenuDifficulty } from './difficultyui.js';
import { STANDAARD as DEFAULT_APARTMENT, keuzeKaarten, kiesStartwoningNu, resetStartwoning } from './startwoning.js';
import {
  openMaker,
  rijenVoor,
  stapRij,
  willekeurig,
  standaard,
  voorbeeld,
  zetWachtend,
  wisselPersonage,
  DRAAI_STAPPEN,
} from './karaktermaker.js';
import { setMenuLookHandled } from './karaktermakerui.js';
import { CHAR_NAAM } from './uiterlijk.js';
import { devWarn } from './devwarn.js';

const SETUP_TEXT = Object.freeze({
  eyebrow: 'Nieuw spel',
  title: 'Stel je nieuwe spel in',
  subtitle: 'Alles staat al op standaard. Pas aan wat je wilt of start direct.',
  difficultyHeading: 'Moeilijkheid',
  apartmentHeading: 'Startwoning',
  apartmentNote: 'Alleen sfeer en huur, het verhaal blijft gelijk.',
  lookHeading: 'Uiterlijk en kleding',
  whoLabel: 'Wie pas je aan',
  appearance: 'Uiterlijk',
  clothing: 'Kleding',
  randomize: 'Willekeurig',
  resetLook: 'Standaard',
  customize: CARD_TEXT.aanpassen,
  hideCustomize: 'Opties verbergen',
  cancel: 'Terug',
  start: 'Spel starten',
  help: ['{ARROWS} kiezen en wijzigen', '{ESC} terug'],
});

const STYLE_ID = 'ng-stijl';
const CSS = `#online-start.ng-overlay{padding:12px}
.ng-overlay .ng-kaart{box-sizing:border-box;width:min(1260px,100%);height:min(820px,calc(100vh - 24px));max-height:none;padding:16px 20px;display:flex;flex-direction:column;gap:10px;overflow:hidden}
.ng-kop{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 18px;flex:none}
.ng-kop .os-eb{width:100%;margin:0;font-size:14px}
.ng-kop h2{margin:0;font-size:30px;line-height:1.05}
.ng-kop .os-uitleg{margin:0;font-size:16px}
.ng-binnen{flex:1;min-height:0;display:grid;grid-template-columns:minmax(220px,310px) minmax(0,1fr);gap:16px}
.ng-links{display:flex;flex-direction:column;gap:8px;min-height:0}
.ng-wie{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ng-fig{flex:1;min-height:140px;position:relative;border:var(--ds-lijn-zeef,3px) solid var(--ds-c-ink-inkt);border-radius:var(--ds-r);background:var(--ds-c-papier-2);background-image:radial-gradient(ellipse 36% 6% at 50% 93%,color-mix(in srgb,var(--ds-c-ink-inkt) 30%,transparent),transparent 100%)} /* ds3-effect: schaduwvlak onder het poppetje */
.ng-fig canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none}
.ng-beeld{display:flex;flex-direction:column;gap:6px}
.ng-rechts{min-height:0;overflow-y:auto;padding:2px 6px 8px 3px;display:flex;flex-direction:column;gap:14px}
.ng-sectie{display:flex;flex-direction:column;gap:8px}
.ng-sectie-kop{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px}
.ng-sectie-kop h3{margin:0;font-family:var(--ds-font-zeef-kop);font-size:18px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--ds-c-ink-bord)}
.ng-sectie-meta{font-size:14px;color:var(--ds-tx-zacht)}
.ng-sectie-acties{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.ng-mini-knop{padding:4px 12px;font-family:var(--ds-font-zeef-kop);font-size:15px;font-weight:800;letter-spacing:.04em;cursor:pointer;color:var(--ds-zeef-tx);background:var(--ds-zeef-bg);border:var(--ds-lijn) solid var(--ds-c-ink-inkt);border-radius:var(--ds-r);box-shadow:var(--ds-schaduw-hard-klein)}
.ng-mini-knop:hover{background:var(--ds-c-sel-vlak)}
.ng-mini-knop:focus,.ng-mini-knop:focus-visible{background:var(--ds-zeef-primair);color:var(--ds-primair-tx);outline:var(--ds-focus-dikte) solid var(--ds-c-ink-inkt);outline-offset:var(--ds-focus-afstand)}
.ng-mini-knop[aria-pressed="true"]{background:var(--ds-c-ink-inkt);color:var(--ds-c-papier)}
.ng-presets{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.ng-woningen{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.ng-keuze{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:10px 12px;text-align:left;cursor:pointer;font:inherit;color:var(--ds-zeef-tx);background:var(--ds-zeef-bg);border:var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt);border-radius:var(--ds-r);box-shadow:var(--ds-schaduw-hard-klein);transition:background var(--ds-m-snel,120ms) var(--ds-ease,ease-out)}
.ng-keuze:hover{background:var(--ds-c-sel-vlak)}
.ng-keuze[aria-pressed="true"]{background:var(--ds-zeef-primair);color:var(--ds-primair-tx)}
.ng-keuze:focus,.ng-keuze:focus-visible{outline:var(--ds-focus-dikte) solid var(--ds-c-ink-inkt);outline-offset:var(--ds-focus-afstand)}
.ng-keuze-kop{display:flex;flex-wrap:wrap;align-items:center;gap:6px;width:100%}
.ng-keuze-naam{font-family:var(--ds-font-zeef-kop);font-weight:800;font-size:21px;line-height:1.05;letter-spacing:.03em;text-transform:uppercase}
.ng-keuze-regel{font-size:13px;font-weight:700;line-height:1.25;opacity:.9}
.ng-keuze-uitleg{font-size:14px;line-height:1.25}
.ng-keuze[aria-pressed="true"] .dk-tag{background:var(--ds-zeef-bg);color:var(--ds-zeef-tx)}
.ng-keuze .dk-meters{padding-top:4px}
.ng-opties-box{display:flex;flex-direction:column;gap:5px;padding:8px 10px;border:var(--ds-lijn) solid var(--ds-c-ink-inkt);border-radius:var(--ds-r);background:var(--ds-c-papier-2)}
.ng-kolommen{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:6px 16px;align-items:start}
.ng-groep{display:flex;flex-direction:column;gap:5px;min-width:0}
.ng-groep>h4{margin:0;font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--ds-tx-zacht)}
.ng-paar{display:grid;grid-template-columns:minmax(0,1fr) 88px;gap:6px}
.ng-kaart .dk-rij{flex-direction:row;align-items:center;gap:8px;padding:5px 10px;min-height:38px;min-width:0}
.ng-kaart .dk-rij-naam{font-size:15px;flex:none}
.ng-kaart .dk-rij-waarde{font-size:15px;gap:4px;min-width:0;justify-content:flex-end}
.ng-kaart .dk-rij output{overflow:hidden;text-overflow:ellipsis;min-width:0}
.ng-kaart .dk-chev{flex:none;width:18px;height:18px}
.ng-kaart .ng-kleur{justify-content:center}
.ng-kaart .dk-rij[aria-disabled="true"]{opacity:.55}
.ng-stip{display:inline-block;flex:none;width:18px;height:18px;border-radius:50%;border:2px solid var(--ds-c-ink-inkt)}
.ng-stip[data-leeg]{background:transparent;border-style:dashed}
.ng-kaart .os-knop{font-size:20px;padding:7px 18px}
.ng-kaart .ng-wie .os-knop{font-size:18px;padding:6px 10px}
.ng-kaart .ng-wie .os-knop[aria-pressed="true"]{background:var(--ds-c-ink-inkt);color:var(--ds-c-papier)}
.ng-voet{flex:none;display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;padding-top:8px;border-top:var(--ds-lijn) solid var(--ds-c-ink-inkt)}
.ng-voet .sk-hulp{margin:0 auto 0 0;font-size:14px}
.ng-start{font-size:22px;padding:8px 24px}
@media (max-width:1060px){.ng-kolommen{grid-template-columns:minmax(0,1fr)}.ng-presets{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:700px){.ng-binnen{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:10px}.ng-fig{flex:none;min-height:110px;height:18vh}.ng-beeld{display:grid;grid-template-columns:1fr 1fr;gap:6px}.ng-kaart .ng-beeld .dk-rij{padding:4px 8px;min-height:34px}.ng-kaart .ng-beeld .dk-rij-naam{display:none}.ng-kaart .ng-beeld .dk-rij-waarde{width:100%;justify-content:space-between}.ng-presets,.ng-woningen{grid-template-columns:minmax(0,1fr)}.ng-voet .sk-hulp{display:none}.ng-voet{justify-content:flex-end}}
@media (max-height:640px){.ng-kop .os-eb,.ng-kop .os-uitleg{display:none}}
@media (prefers-reduced-motion:reduce){.ng-keuze{transition:none}}
html.reduce-motion .ng-keuze{transition:none}`;

const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
const chev = (dir) => `<span class="dk-chev" data-stap="${dir === 'terug' ? -1 : 1}">${icoon(dir)}</span>`;
const dotHtml = (row) =>
  row.stip === undefined
    ? ''
    : row.stip === null
      ? '<i class="ng-stip" data-leeg></i>'
      : `<i class="ng-stip" style="background:${hex(row.stip)}"></i>`;

function metersHtml(level) {
  const row = (m) =>
    `<span class="dk-meter" data-n="${m.n}" title="${esc(m.label)}: ${esc(m.woord)}">${icoon(m.icoon)}<span class="dk-blok" aria-hidden="true"><i></i><i></i><i></i></span></span>`;
  return `<span class="dk-meters" role="img" aria-label="${esc(meterWoorden(level))}">${levelMeters(level).map(row).join('')}</span>`;
}

function lookRowHtml(row, ownHair) {
  if (row.id === 'haarkleur' && row.stip === null && ownHair != null) row = { ...row, stip: ownHair };
  const dis = row.opties.length ? '' : ' aria-disabled="true"';
  if (row.type === 'kleur') {
    return `<button type="button" class="dk-rij ng-kleur" data-ng-k="row:${esc(row.id)}" data-rij="${esc(row.id)}" aria-label="${esc(row.label)}: ${esc(row.tekst)}" title="${esc(row.tekst)}"${dis}><span class="dk-rij-waarde">${chev('terug')}${dotHtml(row)}${chev('volgende')}</span></button>`;
  }
  return `<button type="button" class="dk-rij" data-ng-k="row:${esc(row.id)}" data-rij="${esc(row.id)}"${dis}><span class="dk-rij-naam">${esc(row.label)}</span><span class="dk-rij-waarde">${chev('terug')}${dotHtml(row)}<output>${esc(String(row.tekst))}</output>${chev('volgende')}</span></button>`;
}

function difficultySectionHtml(profile, showOptions) {
  const p = cleanProfile(profile);
  const presets = levelCards()
    .map((c) => {
      const selected = c.id === p.level;
      return `<button type="button" class="ng-keuze" data-ng-k="diff:${esc(c.id)}" data-ng-group="diff" data-niveau="${esc(c.id)}" aria-pressed="${selected}" aria-describedby="ng-du-${esc(c.id)}">
      <span class="ng-keuze-kop"><span class="ng-keuze-naam">${esc(c.label)}</span>${c.aanbevolen ? `<span class="dk-tag">${esc(CARD_TEXT.aanbevolen)}</span>` : ''}</span>
      <span class="ng-keuze-uitleg" id="ng-du-${esc(c.id)}">${esc(c.kort)}</span>
      ${metersHtml(c.id)}
    </button>`;
    })
    .join('');

  let optionsHtml = '';
  if (showOptions) {
    const groups = OPTION_GROUPS.map(([id, name]) => {
      const rows = OPTION_DEFS.filter((d) => d.groep === id)
        .map((d) => {
          const custom = Object.hasOwn(p.custom, d.key);
          return `<button type="button" class="dk-rij" data-ng-k="opt:${esc(d.key)}" data-optie="${esc(d.key)}"${custom ? ' data-custom' : ''} aria-describedby="ng-ou-${esc(d.key)}">
          <span class="dk-rij-naam">${esc(d.label)}<span class="dk-rij-u" id="ng-ou-${esc(d.key)}">${esc(d.uitleg)}</span></span>
          <span class="dk-rij-waarde">${chev('terug')}<output>${esc(draftLabel(p, d.key))}</output>${chev('volgende')}</span>
        </button>`;
        })
        .join('');
      return rows ? `<p class="dk-groep">${esc(name)}</p>${rows}` : '';
    }).join('');
    optionsHtml = `<div class="ng-opties-box" role="group" aria-label="${esc(CARD_TEXT.optiesTitel)}">${groups}</div>`;
  }

  return `<div class="ng-sectie" role="group" aria-label="${esc(SETUP_TEXT.difficultyHeading)}">
    <div class="ng-sectie-kop">
      <h3>${esc(SETUP_TEXT.difficultyHeading)}</h3>
      <div class="ng-sectie-acties">
        <span class="ng-sectie-meta">${esc(difficultySummary(p))}</span>
        <button type="button" class="ng-mini-knop" data-ng-k="act:custom" data-ng-act="custom" aria-pressed="${!!showOptions}">${esc(showOptions ? SETUP_TEXT.hideCustomize : SETUP_TEXT.customize)}</button>
      </div>
    </div>
    <div class="ng-presets">${presets}</div>
    ${optionsHtml}
  </div>`;
}

function apartmentSectionHtml(selectedId) {
  const cards = keuzeKaarten(undefined)
    .map((k) => {
      const selected = k.id === selectedId;
      return `<button type="button" class="ng-keuze" data-ng-k="apt:${esc(k.id)}" data-ng-group="apt" data-woning="${esc(k.id)}" aria-pressed="${selected}" aria-describedby="ng-au-${esc(k.id)}">
      <span class="ng-keuze-kop"><span class="ng-keuze-naam">${esc(k.naam)}</span>${k.standaard ? `<span class="dk-tag">${esc(CARD_TEXT.aanbevolen)}</span>` : ''}</span>
      <span class="ng-keuze-regel">${esc(k.regel)}</span>
      <span class="ng-keuze-uitleg" id="ng-au-${esc(k.id)}">${esc(k.sfeer)}</span>
    </button>`;
    })
    .join('');
  return `<div class="ng-sectie" role="group" aria-label="${esc(SETUP_TEXT.apartmentHeading)}">
    <div class="ng-sectie-kop">
      <h3>${esc(SETUP_TEXT.apartmentHeading)}</h3>
      <span class="ng-sectie-meta">${esc(SETUP_TEXT.apartmentNote)}</span>
    </div>
    <div class="ng-woningen">${cards}</div>
  </div>`;
}

function lookSectionHtml(rows, ownHair) {
  const ofGroup = (g) => rows.filter((r) => r.groep === g);
  const clothing = ofGroup('kleding');
  const pairs = [];
  for (let i = 0; i < clothing.length; i++) {
    if (clothing[i].type === 'stuk' && clothing[i + 1] && clothing[i + 1].type === 'kleur') {
      pairs.push(`<div class="ng-paar">${lookRowHtml(clothing[i])}${lookRowHtml(clothing[i + 1])}</div>`);
      i++;
    } else {
      pairs.push(lookRowHtml(clothing[i]));
    }
  }
  return `<div class="ng-sectie" role="group" aria-label="${esc(SETUP_TEXT.lookHeading)}">
    <div class="ng-sectie-kop">
      <h3>${esc(SETUP_TEXT.lookHeading)}</h3>
      <div class="ng-sectie-acties">
        <button type="button" class="ng-mini-knop" data-ng-k="act:randomize" data-ng-group="lookact" data-ng-act="randomize">${esc(SETUP_TEXT.randomize)}</button>
        <button type="button" class="ng-mini-knop" data-ng-k="act:resetLook" data-ng-group="lookact" data-ng-act="resetLook">${esc(SETUP_TEXT.resetLook)}</button>
      </div>
    </div>
    <div class="ng-kolommen">
      <div class="ng-groep" role="group" aria-label="${esc(SETUP_TEXT.appearance)}"><h4>${esc(SETUP_TEXT.appearance)}</h4>${ofGroup(
        'uiterlijk',
      )
        .map((r) => lookRowHtml(r, ownHair))
        .join('')}</div>
      <div class="ng-groep" role="group" aria-label="${esc(SETUP_TEXT.clothing)}"><h4>${esc(SETUP_TEXT.clothing)}</h4>${pairs.join('')}</div>
    </div>
  </div>`;
}

export function newGameSetupHtml({
  difficulty,
  apartment = DEFAULT_APARTMENT,
  makerState,
  showOptions = false,
  ownHair = null,
} = {}) {
  const st = makerState || openMaker('begin');
  const rows = rijenVoor(st);
  const viewRows = rows.filter((r) => r.groep === 'beeld');
  const whoHtml =
    st.chars.length > 1
      ? `<div class="ng-wie" role="group" aria-label="${esc(SETUP_TEXT.whoLabel)}">${st.chars.map((c) => `<button type="button" class="os-knop os-alleen" data-ng-k="wie:${esc(c)}" data-ng-group="wie" data-ng-act="wie:${esc(c)}" aria-pressed="${c === st.ch}">${esc(CHAR_NAAM[c])}</button>`).join('')}</div>`
      : '';
  return `<section class="os-kaart sk-kaart dk-kaart ng-kaart" role="dialog" aria-modal="true" aria-labelledby="ng-titel" aria-describedby="ng-intro">
    <header class="ng-kop">
      <p class="os-eb">${esc(SETUP_TEXT.eyebrow)}</p>
      <h2 id="ng-titel">${esc(SETUP_TEXT.title)}</h2>
      <p class="os-uitleg" id="ng-intro">${esc(SETUP_TEXT.subtitle)}</p>
    </header>
    <div class="ng-binnen">
      <div class="ng-links">
        ${whoHtml}
        <div class="ng-fig" aria-hidden="true"></div>
        <div class="ng-beeld">${viewRows.map((r) => lookRowHtml(r)).join('')}</div>
      </div>
      <div class="ng-rechts">
        ${difficultySectionHtml(difficulty || { level: DIFFICULTY_DEFAULT }, showOptions)}
        ${apartmentSectionHtml(apartment)}
        ${lookSectionHtml(rows, ownHair)}
      </div>
    </div>
    <footer class="ng-voet">
      <p class="sk-hulp">${SETUP_TEXT.help.map((h) => `<span>${keyTextHtml(esc(h))}</span>`).join('')}</p>
      <button type="button" class="os-knop os-alleen" data-ng-k="act:cancel" data-ng-group="foot" data-ng-act="cancel" aria-keyshortcuts="Escape">${esc(SETUP_TEXT.cancel)}</button>
      <button type="button" class="os-knop os-doorgaan ng-start" data-ng-k="act:start" data-ng-group="foot" data-ng-act="start" aria-keyshortcuts="Enter">${esc(SETUP_TEXT.start)}</button>
    </footer>
  </section>`;
}

function figureSpec(st, M) {
  const { TAMMO_APPEARANCE, ANITA_APPEARANCE } = M.people;
  const { outfitToLook } = M.clothing;
  const app = st.ch === 'anita' ? ANITA_APPEARANCE : TAMMO_APPEARANCE;
  const v = voorbeeld(st, st.ch);
  const o = outfitToLook({ ...v.kledingNu }, app);
  return {
    kind: 'person',
    frame: 'vol',
    look: {
      ...app,
      ...o,
      skin: v.appearance.skin,
      look: { ...(o.look || {}), heightScale: v.look.heightScale, eyeColor: v.look.eyeColor },
      walk: st.anim === 'lopen' ? 1.3 : 0,
    },
  };
}

function commitSelections({ difficulty, apartment, makerState }) {
  const cleanDiff = cleanProfile(difficulty);
  setMenuDifficulty(cleanDiff);
  resetStartwoning();
  const aptRes = kiesStartwoningNu(apartment);
  const committedApt = aptRes.ok ? apartment : DEFAULT_APARTMENT;
  zetWachtend(makerState);
  setMenuLookHandled(true);
  return { difficulty: cleanDiff, apartment: committedApt, look: makerState };
}

let activeDialog = null;

// Opens the unified pre-boot setup dialog. Resolves with { difficulty, apartment, look } when confirmed,
// or null when the player cancels (Escape / Terug).
export function openNewGameSetup({ moeilijkheid = null, overMenu = false } = {}) {
  if (activeDialog) return activeDialog.promise;
  const initialLevel = moeilijkheid && moeilijkheid.level ? moeilijkheid.level : DIFFICULTY_DEFAULT;
  let difficulty = cleanProfile({ level: initialLevel });
  let apartment = DEFAULT_APARTMENT;
  let makerState = openMaker('begin');
  let showOptions = false;

  if (typeof document === 'undefined' || !document.body) {
    return Promise.resolve(commitSelections({ difficulty, apartment, makerState }));
  }

  const el = document.createElement('div');
  el.id = 'online-start';
  el.className = overMenu ? 'os-overlay dk-over-menu ng-overlay' : 'os-overlay ng-overlay';
  if (document.head && !document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  document.body.appendChild(el);

  let resolvePromise = () => {};
  const promise = new Promise((r) => {
    resolvePromise = r;
  });
  let preview = null;
  let canvas = null;
  let M = null;

  const items = () => [...el.querySelectorAll('[data-ng-k]')];
  const currentIndex = () => {
    const idx = items().indexOf(document.activeElement);
    return idx < 0 ? 0 : idx;
  };
  const focusItem = (keyOrIdx) => {
    const list = items();
    const target = typeof keyOrIdx === 'number' ? list[keyOrIdx] : list.find((x) => x.dataset.ngK === keyOrIdx);
    if (target) target.focus({ preventScroll: false });
  };

  function drawPreview() {
    const box = el.querySelector('.ng-fig');
    if (!M || !box) return;
    if (!preview) {
      canvas = document.createElement('canvas');
      box.appendChild(canvas);
      preview = M.vp.createSharedPreview(canvas, { interactive: true, angle: M.vp.PORTRAIT_ANGLE, speed: 0 });
    } else if (canvas.parentNode !== box) {
      box.appendChild(canvas);
    }
    try {
      preview.show(figureSpec(makerState, M));
    } catch (e) {
      devWarn('newgamesetupui: 3D preview', e);
    }
  }

  const render = (focusKey) => {
    const scroll = el.querySelector('.ng-rechts');
    const top = scroll ? scroll.scrollTop : 0;
    const app = M && (makerState.ch === 'anita' ? M.people.ANITA_APPEARANCE : M.people.TAMMO_APPEARANCE);
    el.innerHTML = newGameSetupHtml({ difficulty, apartment, makerState, showOptions, ownHair: app ? app.hair : null });
    const nextScroll = el.querySelector('.ng-rechts');
    if (nextScroll) nextScroll.scrollTop = top;
    if (focusKey != null) focusItem(focusKey);
    drawPreview();
  };

  const close = (result) => {
    window.removeEventListener('keydown', onKey, true);
    activeDialog = null;
    if (preview) {
      try {
        preview.dispose();
      } catch (e) {
        devWarn('newgamesetupui: dispose', e);
      }
    }
    try {
      el.remove();
    } catch (e) {
      devWarn('newgamesetupui: remove', e);
    }
    resolvePromise(result);
  };

  const stepLookRow = (id, dir) => {
    const row = rijenVoor(makerState).find((r) => r.id === id);
    if (!row) return;
    makerState = stapRij(makerState, row, dir);
    if (row.type === 'draai' && preview) preview.turn((dir * Math.PI * 2) / DRAAI_STAPPEN);
    render('row:' + id);
  };

  const stepDiffOption = (key, dir) => {
    difficulty = stepDraft(difficulty, key, dir);
    render('opt:' + key);
  };

  const activate = (node, stepDir = 1) => {
    if (!node) return;
    const key = node.dataset.ngK;
    if (node.dataset.niveau) {
      difficulty = draftLevel(difficulty, node.dataset.niveau);
      render(key);
      return;
    }
    if (node.dataset.woning) {
      apartment = node.dataset.woning;
      render(key);
      return;
    }
    if (node.dataset.rij) {
      stepLookRow(node.dataset.rij, stepDir);
      return;
    }
    if (node.dataset.optie) {
      stepDiffOption(node.dataset.optie, stepDir === 'rond' ? 'rond' : stepDir);
      return;
    }
    const act = node.dataset.ngAct;
    if (!act) return;
    if (act.startsWith('wie:')) {
      makerState = wisselPersonage(makerState, act.slice(4));
      render(key);
    } else if (act === 'custom') {
      showOptions = !showOptions;
      render(key);
    } else if (act === 'randomize') {
      makerState = willekeurig(makerState);
      render(key);
    } else if (act === 'resetLook') {
      makerState = standaard(makerState);
      render(key);
    } else if (act === 'cancel') {
      close(null);
    } else if (act === 'start') {
      close(commitSelections({ difficulty, apartment, makerState }));
    }
  };

  function moveHorizontal(node, dir) {
    if (!node) return;
    if (node.dataset.rij) {
      stepLookRow(node.dataset.rij, dir);
      return;
    }
    if (node.dataset.optie) {
      stepDiffOption(node.dataset.optie, dir);
      return;
    }
    const grp = node.dataset.ngGroup;
    if (!grp) return;
    const peers = items().filter((x) => x.dataset.ngGroup === grp);
    const idx = peers.indexOf(node);
    if (idx < 0 || peers.length < 2) return;
    const next = peers[(idx + dir + peers.length) % peers.length];
    if (grp === 'wie' && next.dataset.ngAct) activate(next);
    else next.focus({ preventScroll: false });
  }

  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Tab') {
      const v = trapTabInCard(items(), document.activeElement, e.shiftKey);
      if (v) {
        e.preventDefault();
        e.stopPropagation();
        v.focus();
      }
      return;
    }
    if (e.key === 'Escape' || e.key === 'Backspace') {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) close(null);
      return;
    }
    const list = items();
    if (!list.length) return;
    const idx = currentIndex();
    const cur = list[idx];
    let handled = true;
    if (e.key === 'ArrowDown') focusItem((idx + 1) % list.length);
    else if (e.key === 'ArrowUp') focusItem((idx - 1 + list.length) % list.length);
    else if (e.key === 'ArrowLeft') moveHorizontal(cur, -1);
    else if (e.key === 'ArrowRight') moveHorizontal(cur, 1);
    else if (e.key === 'Enter' || e.key === ' ') {
      if (!e.repeat) activate(cur, cur && cur.dataset.optie ? 'rond' : 1);
    } else {
      handled = false;
    }
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => {
    const target = e.target && e.target.closest ? e.target.closest('[data-ng-k]') : null;
    if (!target) return;
    const arrow = e.target.closest ? e.target.closest('[data-stap]') : null;
    const dir = arrow ? Number(arrow.dataset.stap) : target.dataset.optie ? 'rond' : 1;
    activate(target, dir);
  });

  activeDialog = { promise, el };
  render('act:start');

  Promise.all([import('./vehiclepreview.js'), import('./models3d_people.js'), import('./clothing.js')])
    .then(([vp, people, clothing]) => {
      M = { vp, people, clothing };
      if (activeDialog && activeDialog.el === el) {
        const curKey =
          document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.ngK : 'act:start';
        render(curKey);
      }
    })
    .catch(() => {
      /* without 3D preview: keep setup controls functional */
    });

  return promise;
}
