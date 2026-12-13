// De hintregistratie (29-11, melding eigenaar: "sommige controllerhints worden niet getoond"): per scherm welke acties er zijn,
// met een prioriteit, en wat de speler er per invoersoort van ziet. Puur: geen DOM, geen opslag. Eén plek die zegt
//   1. welke acties een scherm heeft (SCREENS), met de toets op het toetsenbord en de situatie van het pad (controls.js PAD_MAPS);
//   2. hoe een actie er voor een invoersoort uitziet (resolveAction: toets, knop, aanraaklabel, of een eerlijke tekstterugval);
//   3. hoe de balk inkort als er te weinig ruimte is (fitHints: eerst de tekst weg, dan de laagste prioriteit; skip, bevestigen
//      en terug blijven altijd staan).
// De tests (scripts/hint_coverage_test.mjs) lopen alle schermen en invoersoorten door; de standalone pagina .scr/hints-skip/ toont ze.
import { padSlotFor, padWheelFor } from './controls.js';
import { touchLabelForToken } from './touchlogic.js';

export const DEVICES = ['kb', 'pad', 'touch'];
// prioriteit: lager is belangrijker. De drie hoofdacties (skip, bevestigen, terug) vallen nooit weg.
export const PRIO = Object.freeze({ skip: 0, confirm: 1, back: 2, choose: 3, extra: 4, info: 5 });
export const MUST_KEEP = Object.freeze(['skip', 'confirm', 'back']);
export const MIN_FONT_PX = 14;

const A = (role, token, label, prio = PRIO[role] ?? PRIO.extra) => ({ role, token, label, prio });
const SKIP = A('skip', 'SPATIE', 'overslaan');
const OK = (label = 'ok') => A('confirm', 'ENTER', label);
const TERUG = (label = 'terug') => A('back', 'ESC', label);
const KIES = A('choose', 'WASD', 'bladeren');

// id -> { ctx: de situatie van het pad (controls.js PAD_MAPS), touchCtx: de aanraaksituatie, actions, skippable }
export const SCREENS = Object.freeze({
  cutscene: { ctx: 'film', touchCtx: 'cutscene', skippable: true, actions: [SKIP] },
  openingfilm: { ctx: 'film', touchCtx: 'cutscene', skippable: true, actions: [SKIP] },
  titelintro: { ctx: 'menu', touchCtx: 'menu', skippable: true, actions: [SKIP] },
  reisrit: { ctx: 'film', touchCtx: 'cutscene', skippable: true, actions: [SKIP] },
  hoofdmenu: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK(), TERUG('afsluiten')] },
  pauzemenu: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK(), TERUG('verder'), A('extra', 'E', 'volgend tabblad')] },
  keuzekaart: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('kiezen'), TERUG()] },
  // de keuzekaart (career_choice_ui.js): 1 is nu beginnen, 2 of Esc of B is straks (#1531); het Overzicht (career_hub.js): A op Verdiep, B terug naar het menu
  loopbaankeuze: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('kiezen'), TERUG('later beslissen'), A('extra', '1', 'verder')] },
  loopbaanoverzicht: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('verdiepen'), TERUG('terug')] },
  dialoog: { ctx: 'foot', touchCtx: 'foot', actions: [A('confirm', 'E', 'verder')] },
  kaart: { ctx: 'menu', touchCtx: 'menu', actions: [A('confirm', 'ENTER', 'bestemming'), TERUG('sluiten'), A('extra', 'WHEEL', 'zoomen')] },
  winkel: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('kopen'), TERUG('sluiten'), A('extra', 'E', 'volgende afdeling')] },
  kiosk: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK(), TERUG()] },
  telefoon: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK(), TERUG()] },
  instappen: { ctx: 'foot', touchCtx: 'foot', actions: [A('confirm', 'E', 'instappen')] },
  uitstappen: { ctx: 'vehicle', touchCtx: 'vehicle', actions: [A('confirm', 'E', 'uitstappen')] },
  missie: { ctx: 'foot', touchCtx: 'foot', actions: [A('confirm', 'E', 'gebruiken'), A('extra', 'M', 'kaart')] },
  missieoverslaan: { ctx: 'foot', touchCtx: 'foot', actions: [A('skip', 'O', 'missie overslaan (twee keer)')] },
  minigame: { ctx: 'minigame', touchCtx: 'minigame', actions: [A('back', 'BACKSPACE', 'stoppen'), A('confirm', 'SPATIE', 'doen')] },
  // het vliegtuig (29-11, ontspannen modus): gas en bochten op de linkerstick, neus op en neer op de knoppen; kleppen en gestel
  // regelt de kist zelf. Skip is hier de uitleg van de eerste vlucht (planeassist.js).
  vliegen: { ctx: 'plane', touchCtx: 'plane', actions: [A('extra', 'WASD', 'gas en bochten'), A('extra', 'SPATIE', 'neus omhoog'), A('extra', 'CTRL', 'neus omlaag'), A('extra', 'SHIFT', 'remmen op de baan'), A('info', 'BACKSPACE', 'uitleg overslaan')] },
  // de machinist-cabine (29-11, melding eigenaar: de besturing wisselde steeds): dezelfde acht acties op elke invoersoort, in één vaste
  // situatie ('train') tot uitstappen (controlsituation.js). Uitstappen is bevestigen, de dienst stoppen is terug.
  treinrit: { ctx: 'train', touchCtx: 'train', actions: [A('extra', 'W', 'gas'), A('extra', 'S', 'rem'), A('extra', 'SPATIE', 'noodrem'), A('extra', 'K', 'waak'), A('extra', 'O', 'deuren'), A('extra', 'H', 'claxon'), A('confirm', 'E', 'uitstappen')] },
  // voetbal in de Euroborg (29-11, melding eigenaar: de controls wisselden steeds tussen pad en toetsenbord): één vaste situatie ('voetbal') tot het eindsignaal
  voetbal: { ctx: 'voetbal', touchCtx: 'voetbal', actions: [A('extra', 'SPATIE', 'schiet'), A('extra', 'F', 'pass'), A('extra', 'E', 'lang'), A('extra', 'CTRL', 'tackle'), A('extra', 'SHIFT', 'sprint'), A('extra', 'Q', 'wissel'), A('back', 'BACKSPACE', 'stop')] },
  samenvraag: { ctx: 'coopvraag', touchCtx: 'coopvraag', actions: [A('confirm', 'J', 'ja'), A('back', 'N', 'nee')] },
  eindkaart: { ctx: 'menu', touchCtx: 'menu', actions: [OK('verder')] },
  // controller-audit 29-11 (scripts/qa/controller_dom_audit.mjs): de overige menu's en schermen met een eigen bedieningsregel
  instellingen: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('kiezen'), TERUG(), A('extra', 'E', 'volgend tabblad')] },
  technischeinfo: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('kopiëren'), TERUG()] },
  downloadmenu: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('kiezen'), TERUG('sluiten')] },
  meldlink: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('melden'), TERUG()] },
  prestaties: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK(), TERUG(), A('extra', 'E', 'volgend tabblad')] },
  loket: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('bevestigen'), TERUG('sluiten')] },
  clubscherm: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK(), TERUG()] },
  outfit: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('aantrekken'), TERUG('sluiten'), A('extra', 'E', 'volgende rubriek')] },
  sessielijst: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('meedoen'), TERUG()] },
  dialoogkeuze: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('kiezen')] },
  reispopup: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('reizen'), TERUG('annuleren')] },
  minigamemenu: { ctx: 'menu', touchCtx: 'menu', actions: [KIES, OK('starten'), TERUG('stoppen')] },
});

// Wat de speler van één actie ziet: { kind: 'key'|'pad'|'wheel'|'touch'|'text', glyph, label }.
// 'text' is de eerlijke terugval: de actie heeft op dit apparaat geen knop, dus de balk noemt hem in woorden (en de test zegt het).
export function resolveAction(action, device, ctx, touchCtx = 'foot') {
  const base = { role: action.role, prio: action.prio, label: action.label, token: action.token };
  if (device === 'pad') {
    const slot = padSlotFor(action.token, ctx);
    if (slot) return { ...base, kind: 'pad', glyph: slot };
    if (padWheelFor(action.token, ctx)) return { ...base, kind: 'wheel', glyph: 'view' };
    return { ...base, kind: 'text', glyph: '' };
  }
  if (device === 'touch') {
    const t = touchLabelForToken(action.token, touchCtx);
    if (t) return { ...base, kind: 'touch', glyph: t };
    // een menu of kaart tik je zelf aan: geen aparte knop nodig, de hint is dan de tik op het ding zelf
    return { ...base, kind: touchCtx === 'menu' ? 'tap' : 'text', glyph: '' };
  }
  return { ...base, kind: 'key', glyph: action.token };
}

// De hints van een scherm voor een invoersoort, in de volgorde van SCREENS.
export function hintsFor(screenId, device, { ctx } = {}) {
  const s = SCREENS[screenId];
  if (!s) return [];
  return s.actions.map((a) => resolveAction(a, device, ctx || s.ctx, s.touchCtx));
}

// Ruimte: één hint is glyph + tekst. Past alles niet, dan eerst de tekst weg bij wat een glyph heeft, dan de laagste
// prioriteit weg. Skip, bevestigen en terug blijven altijd, ook als de balk dan breder wordt dan `width`
// (liever iets te breed dan een skip die ontbreekt). px: tekengrootte van de balk (minimaal MIN_FONT_PX).
export function hintWidth(h, { px = MIN_FONT_PX, withText = true } = {}) {
  const cap = h.kind === 'text' ? 0 : px * 2.2;
  const text = withText || h.kind === 'text' ? (h.label.length + 1) * px * 0.55 : 0;
  return cap + text + px * 0.8;
}

export function fitHints(hints, width, { px = MIN_FONT_PX } = {}) {
  const items = hints.map((h) => ({ ...h, short: false, drop: false }));
  const total = () => items.filter((h) => !h.drop).reduce((n, h) => n + hintWidth(h, { px, withText: !h.short }), 0);
  const order = [...items].sort((a, b) => b.prio - a.prio); // minst belangrijk eerst
  for (const h of order) { if (total() <= width) break; if (h.kind !== 'text') h.short = true; }
  for (const h of order) { if (total() <= width) break; if (!MUST_KEEP.includes(h.role)) h.drop = true; }
  const kept = items.filter((h) => !h.drop);
  return { items: kept, width: total(), dropped: items.filter((h) => h.drop).map((h) => h.label) };
}
