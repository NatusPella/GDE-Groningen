// De hoeve en het museum als thuis (#1372, #1373 B10): thuis groeit mee (homegrowth.js) en de speler MAG een van de nieuwe huizen als thuis kiezen, nooit verplicht.
// De flat blijft altijd bezoekbaar en blijft het thuis tot de speler zelf kiest: een schenking of een verhaalstap overschrijft nooit je thuis (besluit v077, docs/BESLUITEN-0.72.md).
// Dit is de zuivere laag tussen homegrowth.js (wat er open is), homebase.js (het register en het vastpinnen) en het scherm; geen DOM, geen wereld, geen opslag (scripts/thuiskeuze_test.mjs).
// Samen spelen: elke speler heeft zijn eigen thuis (#429); wat een medespeler thuis noemt verandert niets aan jouw bed of opslag, en geen thuis geeft geld, voortgang of een hostrecht.
import { registerHome, unregisterHome, pinHome, readHomeState, homeOf } from './homebase.js';
import { homeGrowth } from './homegrowth.js';
import { HOEVE_INTERIOR, MUSEUM_INTERIOR } from './homeplans.js';

export const HOEVE_THUIS = 'hoeve-zeldenrust';
export const MUSEUM_THUIS = 'museum-thuis';
const KEUZES = [
  { id: HOEVE_THUIS, naam: 'De hoeve bij Warffum', interior: HOEVE_INTERIOR, kind: 'pand', open: (g) => !!g.tweedeHuis, anker: { spot: 'hoeve' },
    why: 'Het tweede huis, de hoeve Zeldenrust: je slaapt er en bewaart er je spullen.', hint: 'De hoeve Zeldenrust.' },
  { id: MUSEUM_THUIS, naam: 'Het museum van wat je deed', interior: MUSEUM_INTERIOR, kind: 'pand', open: (g) => g.stand === 'museum', anker: { spot: 'museum' },
    why: 'Het museum dat je flat werd: alles wat je deed hangt aan de muur.', hint: 'Het museum.' },
];

// Wat de speler nu kan kiezen: de flat altijd, de hoeve en het museum zodra homeGrowth ze opent (snap: de verhaalmomentopname van homegrowth.js).
// Geeft [{ id, naam, open, actief }] in vaste volgorde (flat, hoeve, museum); actief is het huidige thuis (state.active).
export function thuisKeuzes(snap, homeState = null) {
  const g = homeGrowth(snap || {});
  const st = readHomeState(homeState);
  const actief = st.pinned ? st.active : null;
  return [{ id: 'paddepoel', naam: 'De flat in Paddepoel', open: true, actief: !actief || actief === 'paddepoel' }, ...KEUZES.map((k) => ({ id: k.id, naam: k.naam, open: !!k.open(g), actief: actief === k.id }))];
}

// Zet het register gelijk aan wat open is: een huis dat open is staat erin, een huis dat (nog) niet open is staat er niet in. Geeft de ids die er nu in staan.
export function syncThuisKeuze(snap) {
  const g = homeGrowth(snap || {});
  const uit = [];
  for (const k of KEUZES) {
    if (k.open(g)) { registerHome({ id: k.id, name: k.naam, kind: k.kind, interior: k.interior, anchor: k.anker, sleeps: true, closet: false, garage: false, why: k.why, hint: k.hint }); uit.push(k.id); }
    else if (homeOf(k.id)) unregisterHome(k.id);
  }
  return uit;
}

// De speler kiest een thuis: 'paddepoel' of een open huis. Pint het vast (het verhaal verhuist je dan niet meer); een huis dat niet open is verandert niets.
// Geeft { ok, state } of { ok: false, reden, state }.
export function kiesThuis(homeState, snap, id, stepId = null) {
  const cur = readHomeState(homeState);
  const open = syncThuisKeuze(snap);
  if (id === 'paddepoel') return { ok: true, state: pinHome(cur, 'paddepoel', stepId) };
  if (!open.includes(id)) return { ok: false, reden: 'dicht', state: cur };
  return { ok: true, state: pinHome({ ...cur, unlocked: cur.unlocked.includes(id) ? cur.unlocked : [...cur.unlocked, id] }, id, stepId) };
}
// Laat het verhaal weer kiezen (de speler haalt de pin weg).
export const laatVerhaalKiezen = (homeState, stepId = null) => pinHome(readHomeState(homeState), null, stepId);
