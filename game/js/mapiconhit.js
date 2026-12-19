// Hit-test en magneet voor kaarticonen (kaart en minikaart): welk icoon is "onder" de muis, de vinger of het kruis van de controller,
// en waar ligt het icoonmidden waar de aanwijzer naartoe snapt. Pure functies, geen DOM (node-veilig); mapview.js en hud_panel.js
// koppelen ze aan pointermove, tik en de kaartcursor.
// Kosten: een lineaire scan met een boxtest vooraf, alleen bij pointermove (een paar honderd iconen hooguit); geen werk per frame.
import { mapCategory, mapPriority } from './mapicons.js';

// Straal in schermpixels per soort aanwijzer: een vinger is grover dan een muis, het kruis van de controller ruimer omdat hij nooit exact mikt.
export const HIT_RADIUS = { mouse: 14, pen: 18, touch: 28, pad: 32 };
// Een groter icoon (halve breedte r) is minstens zo groot aanwijsbaar als zijn eigen lijf, plus een rand.
const HIT_BODY_SLOP = 4;
// Bij overlap telt prioriteit (mapicons.js CATS) als een voorsprong in pixels: het belangrijkste icoon wint binnen ongeveer deze afstand.
const PRIORITY_BONUS_PX = 7;

export const hitRadius = (pointerType) => HIT_RADIUS[pointerType] || HIT_RADIUS.mouse;

// Het icoon dat bij (px, py) hoort, of null. list: [{ sx, sy, kind?, pri?, r? }] (schermcoordinaten); opts: { type, radius, priOf }.
// Binnen de straal wint de laagste score: afstand min een bonus naar prioriteit, zodat bij overlappende iconen het belangrijkste
// gekozen wordt en anders het dichtstbijzijnde. Geen icoon in de straal: null (dus geen snap).
export function pickIcon(list, px, py, opts = {}) {
  if (!list || !list.length) return null;
  const base = opts.radius != null ? opts.radius : hitRadius(opts.type);
  const priOf = opts.priOf || defaultPri;
  let best = null, bestScore = Infinity;
  for (let i = 0; i < list.length; i++) {
    const h = list[i];
    const reach = Math.max(base, (h.r || 0) + HIT_BODY_SLOP);
    const dx = h.sx - px;
    if (dx > reach || dx < -reach) continue;
    const dy = h.sy - py;
    if (dy > reach || dy < -reach) continue;
    const d = Math.hypot(dx, dy);
    if (d > reach) continue;
    const score = d - PRIORITY_BONUS_PX * Math.min(1, Math.max(0, priOf(h)) / 1000);
    if (score < bestScore) { bestScore = score; best = h; }
  }
  return best;
}

function defaultPri(h) {
  if (typeof h.pri === 'number') return h.pri;
  return typeof h.kind === 'string' ? mapPriority(h.kind) : 0;
}

// Eerst de eerste lijst (de dynamische iconen), pas als daar niets in de straal zit de volgende (de vaste namen): zoals de kaart het altijd deed.
export function pickIconLayered(lists, px, py, opts) {
  for (const list of lists) {
    const h = pickIcon(list, px, py, opts);
    if (h) return h;
  }
  return null;
}

// Het punt waar een klik of tik op dit icoon landt: het midden van het icoon (de aanwijzer "snapt" erheen).
export const snapPoint = (h) => (h ? { x: h.sx, y: h.sy } : null);

// Magneet voor een kaartcursor die niet te verplaatsen is (de controller, een stilstaand kruis): hoeveel schermpixels de kaart moet
// schuiven om het icoon onder het kruis (cx, cy) in het midden te zetten. step 0..1 is het deel van de afstand per beurt; onder
// SNAP_DONE_PX springt hij er helemaal heen. { dx, dy, h, klaar }: dx/dy is de verschuiving van de KAART (het icoon beweegt mee).
export const SNAP_DONE_PX = 0.75;
export function magnetStep(list, cx, cy, opts = {}) {
  const h = pickIcon(list, cx, cy, { type: 'pad', ...opts });
  if (!h) return null;
  const ex = cx - h.sx, ey = cy - h.sy;
  const d = Math.hypot(ex, ey);
  if (d <= SNAP_DONE_PX) return { dx: 0, dy: 0, h, klaar: true };
  const step = opts.step != null ? opts.step : 0.3;
  return { dx: d <= SNAP_DONE_PX * 2 ? ex : ex * step, dy: d <= SNAP_DONE_PX * 2 ? ey : ey * step, h, klaar: false };
}

// De naam bij een icoon op de minikaart, per categorie (de grote kaart heeft per plek een eigen naam).
const CATEGORY_NAME = {
  player: 'Jij', partner: 'Medespeler', goal: 'Doel', mission: 'Missie', police: 'Politie', gevaar: 'Gevaar', rival: 'Rivaal',
  halte: 'Halte', subdoel: 'Onderdeel van de missie', home: 'Thuis', own: 'Van jou', station: 'Station of halte', zorg: 'Ziekenhuis',
  politiebureau: 'Politiebureau', garage: 'Garage', job: 'Bijbaan', fun: 'Minigame of vondst', shop: 'Winkel', ommeland: 'Plek in het Ommeland',
  companion: 'Maatje', tip: 'Tip', horeca: 'Horeca', flitspaal: 'Flitspaal', other: 'Plek',
};
const KIND_NAME = {
  hospital: 'Ziekenhuis', politiebureau: 'Politiebureau', garage: 'Garage', station: 'Station', livebus: 'Bus', roosterbus: 'Bus', kaapbus: 'Bus', horeca: 'Horeca',
  landmark: 'Bezienswaardigheid', uitkijkpunt: 'Uitkijkpunt', monument: 'Monument', pigeon: 'Duiven', heli: 'Heli', padel: 'Padel',
  flitspaal: 'Flitspaal', beppe: 'Bankje van Beppe', home: 'Thuis', homeGarage: 'Je garage', homeMooring: 'Je aanlegplek', homeHelipad: 'Je heliplatform',
};
export function kindTitle(kind) {
  if (typeof kind !== 'string') return 'Plek';
  if (KIND_NAME[kind]) return KIND_NAME[kind];
  if (kind.startsWith('shop-')) return 'Winkel';
  if (kind.startsWith('sj-')) return 'Bijbaan';
  if (kind.startsWith('perceel-')) return 'Perceel';
  return CATEGORY_NAME[mapCategory(kind)] || 'Plek';
}

// Een platte lijst [soort, sx, sy, soort, sx, sy, ...] (zoals de minikaart zijn iconen bijhoudt) als hit-lijst; hergebruikt een buffer.
export function flatToHits(flat, out = []) {
  let n = 0;
  for (let i = 0; i + 2 < flat.length; i += 3, n++) {
    const e = out[n] || (out[n] = { sx: 0, sy: 0, kind: '' });
    e.kind = flat[i]; e.sx = flat[i + 1]; e.sy = flat[i + 2];
  }
  out.length = n;
  return out;
}
