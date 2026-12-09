// De plek van het containerlabyrint (M13) in de Eemshaven (#928, #1035). De missie
// zocht container 4471 op een punt 260 m van de kade, in het gras; er stond
// niets. Daarna stond de kraan in een weiland en de container op de weg, omdat de
// plekken losse offsets van een gok waren. Nu hangt alles aan één anker: de oostkade
// van het havenbekken (de tegels hebben daar water tot x = 18930 en een kaderweg 40 m
// landinwaarts). De kraan staat op de strook tussen water en kaderweg, het containerveld
// op het open terrein achter die weg. Hier staat waar de kade, de kraan, de container en
// Lammert liggen, als één bron voor de missiestappen (missions_nieuw.js) en de rekwisieten
// (containerterminal.js). Puur: geen THREE, geen DOM, zodat de missietests hem zonder
// wereld kunnen lezen. scripts/world/mission_prop_audit.mjs meet de plekken tegen de tegels.
import { wgsToWorld } from './rdnew.js';
import { spotClear } from './missionplace.js';

// Het anker: op de oever van de oostkade (53,4432 N; 6,8562 O), zonder weg, water of gebouw eromheen.
export const M13_ANCHOR_WGS = Object.freeze([53.4432, 6.8562]);
const [BX, BY] = wgsToWorld(M13_ANCHOR_WGS[0], M13_ANCHOR_WGS[1]);
const plek = (dx, dy) => ({ x: BX + dx, y: BY + dy, road: null });

// Alles ligt op de strook tussen het water en de kaderweg, op de verharding van de terminal (containerterminal.js legt die
// onder de kraan en onder het containerveld). Het plan van 29-11 zette het startpunt 80 m en de container 85 m van de kraan,
// achter de kaderweg: daar is de grond in de tegels gras en zag de speler een weiland.
// Kwaliteitsronde 0.70 (#1485): alles lag binnen 20 m van elkaar en M13 was in 20 s klaar, zonder één bewaker op de terugweg.
// De strook is ruim 30 m breed en loopt meer dan 150 m langs het water; het plan gebruikt nu die lengte. Van zuid naar noord:
// de start bij de vrachtwagen, de kraan, Lammert aan de kade, en daarachter het omheinde containerveld: vier rijen stapels met
// steeds een gat aan een andere kant (een labyrint) en container 4471 in de achterste rij. Lammert staat dus aan de andere
// kant van de stapels: de terugweg gaat weer door het labyrint.
// De kade bij de vrachtwagen (het startpunt van de missie): op de kadevloer, ten zuiden van de kraan.
export const M13_QUAY = plek(6, 44);
// De kraankooi waar je stil moet blijven staan: op de strook tussen water en kaderweg.
export const M13_CRANE = plek(11, 18);
// Container 4471, de blauwe in de achterste rij: het midden van de bak (de rekwisieten).
export const M13_CONTAINER = plek(18.8, -40);
// De deur van container 4471 met het papierenvak, aan de oostkant van de bak: het doel van de zoekstap en van het
// verwisselen van de papieren (de bak zelf staat in de weg; vanaf de deur sta je er vlak naast).
export const M13_PAPERS = plek(26.8, -40);
// Lammert, aan de kade tussen de kraan en het containerveld, voor de terugweg.
export const M13_LAMMERT = plek(6, 4);
// Hoe ver het hele plan van het anker af mag staan, ook na een verschuiving (de test en de audit).
export const M13_MAX_ANCHOR_DIST = 160;
// Hoe ver start, container en Lammert van de kraan af mogen staan (de test en de audit).
export const M13_MAX_CRANE_DIST = 62;
// Het midden van het containerveld; het veld en de kadevloer onder de kraan als [breedte, diepte] in meters (de verharding
// en de voetafdrukken). Het veld is smaller dan de strook: aan de westkant ligt het water, aan de oostkant de kaderweg.
export const M13_FIELD = plek(21.5, -25);
export const M13_FIELD_SIZE = Object.freeze([17, 38]);
// de kadevloer loopt van Lammert tot voorbij de start (de kraan staat erop)
export const M13_CRANE_FLOOR_CENTER = plek(8, 24);
export const M13_CRANE_FLOOR_SIZE = Object.freeze([16, 48]);

// de randen van het containerveld (x0 west, x1 oost, y0 noord): de rijen lopen van hek tot hek
const FX0 = M13_FIELD.x - M13_FIELD_SIZE[0] / 2, FX1 = M13_FIELD.x + M13_FIELD_SIZE[0] / 2;
const FY0 = M13_FIELD.y - M13_FIELD_SIZE[1] / 2;
const RAND = 0.3; // de rij loopt 0,3 m voorbij de veldrand, tot tegen het hek: er glipt niemand langs
const veld = (x, y, lengte, kleur, stapel = 0) => ({ x, y, lengte, kleur, stapel });
const west = (y, lengte, kleur, stapel = 0) => veld(FX0 - RAND + lengte / 2, y, lengte, kleur, stapel);
const oost = (y, lengte, kleur, stapel = 0) => veld(FX1 + RAND - lengte / 2, y, lengte, kleur, stapel);

// De stapels, in rijen dwars over het veld (de bakken liggen oost-west). Elke rij laat één gat van bijna 6 m, steeds op een
// andere plek: oost, west, midden, oost. Daartussen gangen van ruim 4,5 m waar de bewakers met hun lamp staan. Een bak op een
// andere is hoger dan je kunt kijken; de bewakers kijken niet door containers heen (m13SightBlocked). Alles in de low-poly
// kleuren van de haven (DESIGN_SYSTEM.md), geen echte rederij.
export const M13_ROWS_Y = Object.freeze([M13_FIELD.y + 15, M13_FIELD.y + 8, M13_FIELD.y + 1, M13_FIELD.y - 6]);
const [R1, R2, R3, R4] = M13_ROWS_Y;
export const CONTAINER_STACKS = Object.freeze([
  veld(M13_CONTAINER.x, M13_CONTAINER.y, 12.2, '#2d6a86'),               // de blauwe van 4471
  veld(M13_CONTAINER.x, M13_CONTAINER.y - 3.0, 12.2, '#d55e00'),         // de rode ernaast
  veld(M13_CONTAINER.x - 2.5, M13_CONTAINER.y - 0.4, 6.1, '#34562c', 1), // groene, op de blauwe
  west(R1, 12.2, '#b8703a'),                     // rij 1: het gat aan de oostkant
  west(R1, 6.1, '#7a8c3a', 1),
  oost(R2, 12.2, '#8f2f2a'),                     // rij 2: het gat aan de westkant
  oost(R2, 12.2, '#5d6f7a', 1),
  west(R3, 6.1, '#c99a3a'),                      // rij 3: het gat in het midden
  oost(R3, 6.1, '#3f6d5a'),
  west(R4, 12.2, '#7a8c3a'),                     // rij 4: het gat aan de oostkant
  west(R4, 12.2, '#8f2f2a', 1),
]);
// het hek om het containerveld: west, noord en oost dicht, de zuidkant open (de ingang van het labyrint)
export const M13_FENCE = { x0: FX0 - RAND - 0.3, x1: FX1 + RAND + 0.3, y0: FY0 - 0.5 };

// Het gat van een rij: het midden en de halve breedte tussen de bakken (of tussen bak en hek), uit de stapels zelf. Een bak botst als
// capsule (containerterminal.js): 1,22 m voorbij elke kop; dat telt hier mee.
export function m13RowGap(y) {
  const rij = CONTAINER_STACKS.filter((c) => !c.stapel && Math.abs(c.y - y) < 0.01).map((c) => [c.x - c.lengte / 2 - 1.22, c.x + c.lengte / 2 + 1.22]).sort((a, b) => a[0] - b[0]);
  const randen = [M13_FENCE.x0 + 0.3, ...rij.flat(), M13_FENCE.x1 - 0.3];
  let best = null;
  for (let i = 0; i < randen.length; i += 2) {
    const w = randen[i + 1] - randen[i];
    if (w <= 0) continue;
    if (!best || w > best.half * 2) best = { x: (randen[i] + randen[i + 1]) / 2, half: w / 2 };
  }
  return best;
}

// Waar wijst de doelmarker heen in het labyrint? Een marker recht op het doel staat achter een rij containers: de speler (en de
// spelbot) loopt dan tegen de stapel. Daarom wijst hij naar het gat van de eerstvolgende rij tussen de speler en het doel: eerst
// voor het gat in je eigen gang, dan net erdoor. Buiten het omheinde veld wijst hij naar de ingang aan de zuidkant. Geeft het doel
// zelf als er geen rij meer tussen ligt. `to` houdt zijn label.
export function m13Waypoint(from, to) {
  if (!from || !to) return to;
  const F = M13_FENCE, y1 = M13_FIELD.y + M13_FIELD_SIZE[1] / 2;
  const binnen = (p) => p.x > F.x0 && p.x < F.x1 && p.y > F.y0 && p.y < y1 + 1;
  const binnenIn = binnen(to), binnenUit = binnen(from);
  if (!binnenIn && !binnenUit) return to;
  // buiten het hek naar binnen: eerst om het hek heen naar de ingang (zuidkant)
  const opZuid = from.y >= y1 - 0.5;
  if (binnenIn && !binnenUit && !opZuid) {
    const zijkant = from.x <= F.x0 ? F.x0 - 2.5 : from.x >= F.x1 ? F.x1 + 2.5 : M13_FIELD.x;
    return Math.abs(from.x - zijkant) > 1.5 && from.y < y1 ? { ...to, x: zijkant, y: from.y } : { ...to, x: zijkant, y: y1 + 3 };
  }
  // de rijen tussen speler en doel, de dichtstbijzijnde eerst
  const lo = Math.min(from.y, to.y), hi = Math.max(from.y, to.y), dir = Math.sign(to.y - from.y) || 1;
  const rijen = M13_ROWS_Y.filter((y) => y > lo && y < hi).sort((a, b) => (a - b) * dir);
  if (!rijen.length) return to;
  const y = rijen[0], gat = m13RowGap(y);
  if (!gat) return to;
  // nog niet bij het gat: naar de plek voor het gat in je eigen gang; wel (in de lijn van het gat of binnen 2,2 m van die plek): er
  // net doorheen. Een marker raak je al op een paar meter (de spelbot bleef 2 m ervoor staan en de marker sprong niet door).
  const voor = { x: gat.x, y: y - dir * 2.6 };
  const bijGat = Math.abs(from.x - gat.x) < Math.max(0.6, gat.half - 0.4) || Math.hypot(from.x - voor.x, from.y - voor.y) < 2.2;
  return bijGat ? { ...to, x: gat.x, y: y + dir * 3.2 } : { ...to, ...voor };
}

const CONTAINER_HALF_W = 1.22; // een zeecontainer is 2,44 m breed
// Ligt (x, y) in een bak (de onderste laag), met marge m? Voor de plek van een bewaker of een camera (heist.js).
export function m13InStack(x, y, m = 0) {
  for (const c of CONTAINER_STACKS) {
    if (c.stapel) continue;
    if (Math.abs(x - c.x) <= c.lengte / 2 + m && Math.abs(y - c.y) <= CONTAINER_HALF_W + m) return true;
  }
  return false;
}
// Snijdt het zicht van (ax, ay) naar (bx, by) een bak? Een bewaker met een zaklamp kijkt niet door een container (heist.js
// losClear). De bakken liggen recht (de paar graden scheefstand van de rekwisieten tellen niet): de slab-methode per bak.
export function m13SightBlocked(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  for (const c of CONTAINER_STACKS) {
    if (c.stapel) continue;
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[ax, dx, c.x - c.lengte / 2, c.x + c.lengte / 2], [ay, dy, c.y - CONTAINER_HALF_W, c.y + CONTAINER_HALF_W]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { t0 = 2; break; } continue; }
      let a = (lo - p) / d, b = (hi - p) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) break;
    }
    if (t0 <= t1) return true;
  }
  return false;
}

// De kabelrollen en de kraan horen bij het beeld van de kade; de kooi is de
// plek waar de missie je laat wachten.
export const CABLE_REELS = Object.freeze([
  { x: M13_CRANE.x + 5.5, y: M13_CRANE.y - 3.2, r: 1.6 },
  { x: M13_CRANE.x + 8.0, y: M13_CRANE.y - 6.5, r: 1.2 },
]);

// Ligt (x, y) op de verharding van de terminal (het containerveld of de kadevloer onder de kraan)? De plek van de missie
// (start, container, Lammert) hoort daarop: de tegels hebben hier geen verharding, de terminal legt hem zelf (containerterminal.js).
export function m13OnPavement(x, y) {
  const inRect = (c, [w, d], m = 0) => Math.abs(x - c.x) <= w / 2 - m && Math.abs(y - c.y) <= d / 2 - m;
  return inRect(M13_FIELD, M13_FIELD_SIZE) || inRect(M13_CRANE_FLOOR_CENTER, M13_CRANE_FLOOR_SIZE);
}

// Alle plekken van het plan met de ruimte die ze nodig hebben: [naam, x, y, straal]. De stapel telt met
// zijn lengte mee; de kraankooi met zijn voet en de kabelrollen met hun straal.
export function m13Footprints() {
  const out = [['kade', M13_QUAY.x, M13_QUAY.y, 3], ['Lammert', M13_LAMMERT.x, M13_LAMMERT.y, 3], ['kraan', M13_CRANE.x, M13_CRANE.y, 3]];
  for (const r of CABLE_REELS) out.push(['kabelrol', r.x, r.y, r.r + 0.5]);
  for (const c of CONTAINER_STACKS) {
    // het midden en de vier hoeken van de bak, een halve meter ruim
    const hl = c.lengte / 2 + 0.5, hw = 1.75;
    for (const [dx, dy] of [[0, 0], [-hl, -hw], [hl, -hw], [-hl, hw], [hl, hw]]) out.push(['container', c.x + dx, c.y + dy, 0]);
  }
  // de verharding onder het containerveld en de kadevloer onder de kraan: de hoeken en de randen (met de uitloop van 3 m)
  const [fw, fd] = M13_FIELD_SIZE, [cw, cd] = M13_CRANE_FLOOR_SIZE;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    out.push(['pad', M13_FIELD.x + dx * (fw / 2 + 2), M13_FIELD.y + dy * (fd / 2 + 2), 0]);
    out.push(['kadevloer', M13_CRANE_FLOOR_CENTER.x + dx * (cw / 2 + 1), M13_CRANE_FLOOR_CENTER.y + dy * (cd / 2 + 1), 0]);
  }
  // de lange zijden nog eens op een kwart en driekwart: het veld en de vloer zijn langer dan breed (de kaderweg loopt schuin)
  for (const s of [-1, 1]) for (const k of [-0.25, 0.25]) {
    out.push(['pad', M13_FIELD.x + s * (fw / 2 + 2), M13_FIELD.y + k * fd, 0]);
    out.push(['kadevloer', M13_CRANE_FLOOR_CENTER.x + s * (cw / 2 + 1), M13_CRANE_FLOOR_CENTER.y + k * cd, 0]);
  }
  out.push(['papieren', M13_PAPERS.x, M13_PAPERS.y, 1.5]);
  return out;
}

// Klopt het plan met deze map? Lijst van [naam, x, y] die niet vrij zijn (leeg = geldig).
export function m13Problems(map) {
  return m13Footprints().filter(([, x, y, r]) => !spotClear(map, x, y, r)).map(([n, x, y]) => [n, x, y]);
}

// Het plan als één groep verschuiven naar de dichtstbijzijnde plek waar alles vrij is. Deterministisch:
// dezelfde wereld geeft dezelfde verschuiving, ook voor de gasten van Samen spelen (vaste ringen, vaste
// volgorde). Null als het plan al klopt, of als er binnen maxD niets is.
export function shiftM13Plan(map, { maxD = 120, step = 6 } = {}) {
  if (!m13Problems(map).length) return null;
  const fp = m13Footprints();
  const ok = (dx, dy) => fp.every(([, x, y, r]) => spotClear(map, x + dx, y + dy, r));
  for (let d = step; d <= maxD; d += step) {
    const n = Math.max(8, Math.round((2 * Math.PI * d) / step));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI;
      const dx = Math.round(Math.sin(a) * d), dy = Math.round(-Math.cos(a) * d);
      if (ok(dx, dy)) return { dx, dy };
    }
  }
  return null;
}

// Mag het plan nu over een verschuiving beslissen? Pas als de rijen van ALLE tegels rond het plan in de rasters zitten (niet alleen
// "in het geheugen": resident staat al aan zodra de eerste rijen binnengaan) en over de hele zoekstraal van shiftM13Plan (maxD 120 +
// de grootste voetafdruk) in plaats van een kleine +-40 m. Zo beslist een host of een gast die later laadt op dezelfde gegevens,
// en nooit op een half gevulde kaart (code-review 21-11). `tileIndexOf(x, y)` geeft [i, j]; map.tileRowsDone(i, j) of resident.
export const M13_DECIDE_RADIUS_M = 150;
export function m13DecisionReady(map, center, tileIndexOf, radius = M13_DECIDE_RADIUS_M) {
  if (!map || !center) return false;
  const done = (x, y) => { const [i, j] = tileIndexOf(x, y); return map.tileRowsDone ? map.tileRowsDone(i, j) : !!(map.resident && map.resident.has(`${i},${j}`)); };
  for (const dx of [-radius, 0, radius]) for (const dy of [-radius, 0, radius]) if (!done(center.x + dx, center.y + dy)) return false;
  return true;
}

// Past de verschuiving toe op de plekken zelf; de rekwisieten en de missiestappen lezen dezelfde objecten.
export function applyM13Shift({ dx, dy }) {
  const all = [M13_QUAY, M13_CRANE, M13_CONTAINER, M13_PAPERS, M13_LAMMERT, M13_FIELD, M13_CRANE_FLOOR_CENTER, ...CONTAINER_STACKS, ...CABLE_REELS];
  for (const p of all) { p.x += dx; p.y += dy; }
  M13_FENCE.x0 += dx; M13_FENCE.x1 += dx; M13_FENCE.y0 += dy;
}
