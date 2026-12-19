// De vijf vaste zoomniveaus van de kaart (playtest 19-12, docs/KAART-ONTWERP.md): provincie, regio, stad, wijk, straat. Per niveau
// staat hier wat de kaart toont en hoeveel: welke namen, welke soorten pictogrammen, hoe groot de letters zijn en het harde
// elementenbudget (namen plus pictogrammen per scherm). Het principe is MINIMALISTISCH: weinig elementen met veel betekenis per
// element; de speler, zijn medespelers en het actieve doel tellen niet mee en staan er altijd. Puur en Node-safe: mapview.js
// vraagt het niveau en de keuze, scripts/maptiers_test.mjs dwingt de grenzen af op een steekproef uit de echte wereld-data.

// zoom: de kaartzoom van mapview.js (1 = de stad past in beeld; de hele provincie is ongeveer 0,2). Een niveau geldt vanaf zijn
// minZoom. budget: het maximum aantal namen + pictogrammen per scherm; pins: daarvan hooguit zoveel pictogrammen.
// labels: welke namen. px: de drie lettergrootten (groot, middel, klein) in css-px bij Tekstgrootte normaal (nooit onder 12).
export const TIERS = Object.freeze([
  { id: 'provincie', naam: 'Provincie', minZoom: 0, budget: 12, pins: 5,
    labels: { provincie: true, steden: true, dorpen: false, gehuchten: false, wijken: false, straten: false, streken: true, buren: true, water: true }, px: [18, 14, 12] },
  { id: 'regio', naam: 'Regio', minZoom: 0.45, budget: 22, pins: 10,
    labels: { provincie: false, steden: true, dorpen: true, gehuchten: false, wijken: false, straten: false, streken: true, buren: false, water: true }, px: [18, 14, 12] },
  { id: 'stad', naam: 'Stad en dorp', minZoom: 1.0, budget: 32, pins: 14,
    labels: { provincie: false, steden: true, dorpen: true, gehuchten: true, wijken: true, straten: false, streken: false, buren: false, water: false }, px: [18, 14, 12] },
  { id: 'wijk', naam: 'Wijk', minZoom: 2.0, budget: 45, pins: 22,
    labels: { provincie: false, steden: false, dorpen: true, gehuchten: true, wijken: true, straten: true, streken: false, buren: false, water: false }, px: [18, 14, 12] },
  { id: 'straat', naam: 'Straat', minZoom: 4.0, budget: 55, pins: 30,
    labels: { provincie: false, steden: false, dorpen: false, gehuchten: true, wijken: true, straten: true, streken: false, buren: false, water: false }, px: [18, 14, 12] },
]);
export const TIER_IDS = Object.freeze(TIERS.map((t) => t.id));

// Welke wegen de basiskaart per niveau toont (hiërarchie: alleen hoofdwegen ver uitgezoomd, wijkwegen pas bij wijk en straat) en of
// gebouwcontouren er staan (niet op de lage niveaus).
export const ROAD_TIERS = Object.freeze({ provincie: ['major'], regio: ['major'], stad: ['major', 'normal'], wijk: ['major', 'normal', 'minor'], straat: ['major', 'normal', 'minor', 'cycle', 'foot'] });
export const BUILDINGS_FROM = 'wijk';

// Het niveau bij een zoom (index 0 tot 4).
export function tierIndex(zoom) {
  const z = Number.isFinite(zoom) ? zoom : 1;
  let k = 0;
  for (let i = 0; i < TIERS.length; i++) if (z >= TIERS[i].minZoom) k = i;
  return k;
}
export const tierFor = (zoom) => TIERS[tierIndex(zoom)];

// De overgang tussen twee niveaus: de namen van het oude niveau vervagen en die van het nieuwe komen op in FADE_MS (150 tot 250 ms).
export const FADE_MS = 200;
export function tierFade(now, changedAt, ms = FADE_MS) {
  if (!Number.isFinite(now) || !Number.isFinite(changedAt) || !(ms > 0)) return 1;
  const t = Math.max(0, Math.min(1, (now - changedAt) / ms));
  return t * t * (3 - 2 * t);
}

// Het budget van één scherm, als teller die de kaart tijdens het tekenen afboekt. Wat altijd staat (speler, medespelers, het actieve
// doel) gaat er niet af. take(kind): true als er nog plek is (en boekt hem af).
export function makeBudget(tier, { pinsPlaced = 0 } = {}) {
  let left = Math.max(0, tier.budget - pinsPlaced);
  return {
    take() { if (left <= 0) return false; left--; return true; },
    get left() { return left; },
  };
}

// Een telbolletje alleen als het getal iets zegt: een groep van drie of meer activiteiten. Een losse plek of een paar heeft geen getal
// nodig (het pictogram zegt het al), en ruwe cijfers (tegels, coördinaten, schaal) komen nooit op de kaart.
export const CLUSTER_MIN = 3;
export const clusterCountText = (n) => (Number.isInteger(n) && n >= CLUSTER_MIN ? String(n > 99 ? '99+' : n) : '');

// Elementen kiezen voor één scherm (de pure kern van de labelkeuze): kandidaten in volgorde van belang, zonder overlap, binnen het
// budget en het pictogrammaximum van het niveau. cands: [{ id, soort: 'label'|'pin', prio, box: [x0, y0, x1, y1], altijd }].
// Wat 'altijd' is (speler, medespelers, doel) staat er en telt niet mee, maar houdt wel zijn plek vrij. Geeft de gekozen lijst.
export function selectElements(cands, tier, { margin = 2 } = {}) {
  const fixed = [], rest = [];
  for (const c of cands || []) (c.altijd ? fixed : rest).push(c);
  const order = rest.map((c, i) => ({ c, i })).sort((a, b) => b.c.prio - a.c.prio || a.i - b.i);
  const taken = fixed.map((c) => grow(c.box, margin));
  const out = [...fixed];
  let n = 0, pins = 0;
  for (const { c } of order) {
    if (n >= tier.budget) break;
    if (c.soort === 'pin' && pins >= tier.pins) continue;
    const b = grow(c.box, margin);
    if (taken.some((o) => overlap(o, b))) continue;
    taken.push(b);
    out.push(c);
    n++;
    if (c.soort === 'pin') pins++;
  }
  return out;
}
const grow = (b, m) => [b[0] - m, b[1] - m, b[2] + m, b[3] + m];
export const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

// --- drukte meetbaar ----------------------------------------------------------------------------------------
// De "inkt" van een kaartbeeld: welk deel van het scherm door namen, pictogrammen en lijnen bedekt is, op een raster van cell px.
// Elk element is een doos; lijnen (wegen, grenzen) gaan mee als dozen langs hun lengte. Geeft 0 tot 1.
export function inkCoverage(boxes, w, h, cell = 8) {
  const cw = Math.ceil(w / cell), ch = Math.ceil(h / cell);
  const grid = new Uint8Array(cw * ch);
  for (const b of boxes || []) {
    const i0 = Math.max(0, Math.floor(b[0] / cell)), i1 = Math.min(cw - 1, Math.floor((b[2] - 0.001) / cell));
    const j0 = Math.max(0, Math.floor(b[1] / cell)), j1 = Math.min(ch - 1, Math.floor((b[3] - 0.001) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) grid[j * cw + i] = 1;
  }
  let n = 0;
  for (let i = 0; i < grid.length; i++) n += grid[i];
  return grid.length ? n / grid.length : 0;
}
// De grens per niveau: zoveel van het scherm mag inkt zijn (de test dwingt hem af).
export const INK_MAX = Object.freeze({ provincie: 0.04, regio: 0.04, stad: 0.04, wijk: 0.06, straat: 0.06 });

// Een kaartlabel kort houden: lange namen kappen af op een woordgrens met een weglatingsteken; nooit cijfers erbij (een afstand tot
// het doel staat bij het doel zelf).
export function shortLabel(name, max = 22) {
  const s = String(name || '').trim();
  if (s.length <= max) return s;
  const cut = s.lastIndexOf(' ', max - 1);
  return (cut > 8 ? s.slice(0, cut) : s.slice(0, max - 1)) + '…';
}
