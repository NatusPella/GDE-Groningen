// De catalogus van de Nederlandse verkeerstekens (RVV 1990, bijlage 1) plus de bewegwijzering, de onderborden, de
// spoorwegtekens en de snelwegtekens die het spel neerzet (docs/VERKEERSBORDEN.md). Puur: geen THREE, geen DOM.
// Elk bord heeft een vorm, een maat in mm, een achtergrond, een rand en een pictogram als kleine lijst tekenopdrachten
// in een vak van 100 breed (hoogte 100 * h / w); draw.js tekent die lijst naar SVG (de galerij) of naar een canvas (de atlas).
//
//   SIGNS               [{ id, series, name, shape, w, h, bg, rim, rimW, g }]  in vaste volgorde (de index is het type)
//   SIGN_INDEX          Map id -> index
//   signById(id)        het bord of null
//   RVV                 de kleuren (RAL-tinten van de borden, iets verzadigd voor de retroreflectie)
//   MOUNT, POLE, BACK   montage: onderrand, zijafstand, paal, achterkant
//   roundSizeMm(ctx)    de diameter voor een rond bord: 400 / 600 / 900 / 1200 mm
//   arrowPath(...)      een pijl onder een willekeurige hoek (ook voor de bewegwijzering)
//
// Tekenopdrachten: ['f', kleur, pad] vult een SVG-pad, ['s', kleur, breedte, pad] trekt het, ['t', kleur, tekst, x, y,
// grootte, 'b'|'n', 'm'|'s'|'e'] zet tekst (midden, begin, eind). De codes volgen het RVV 1990 (A snelheid, B voorrang,
// C gesloten verklaring, D rijrichting, E parkeren, F overige geboden en verboden, G verkeersregels, H bebouwde kom,
// J waarschuwing, K bewegwijzering, L informatie); onderborden (OB) en de bijzondere tekens hebben een beschrijvende code.

// De kleuren: RAL 3020 verkeersrood, 5017 verkeersblauw, 1023 verkeersgeel, 9016 verkeerswit, 9017 verkeerszwart,
// 6024 verkeersgroen, 2009 verkeersoranje; de rug en de paal zijn grijs (verzinkt).
export const RVV = {
  red: '#c8161d', blue: '#0b4f9c', yellow: '#f6b600', white: '#f6f6f1', black: '#1d1d1b',
  green: '#00805a', orange: '#e2611a', grey: '#8d9297', led: '#101214', ledw: '#f2f2e6', ledr: '#ff3b2f',
};
export const BACK = '#8d9297';
export const POLE = { d: 0.076, colour: '#9aa0a4' };
// onderrand van het bord: 2,2 m boven een voetpad of fietspad, 1,5 m in een berm zonder voetpad; 0,6 m zijdelings van de rijbaan
export const MOUNT = { clearFoot: 2.2, clearVerge: 1.5, lateral: 0.6, stack: 0.05 };

export function roundSizeMm({ motorway = false, kom = true, small = false } = {}) {
  if (motorway) return 1200;
  if (small) return 400;
  return kom ? 600 : 900;
}

// ---- tekenhulpen (alles in de eenheden van het vak) ----
const n1 = (v) => Math.round(v * 10) / 10;
const P = (pts) => 'M' + pts.map(([x, y]) => n1(x) + ' ' + n1(y)).join('L') + 'Z';
const C = (cx, cy, r) => `M${n1(cx - r)} ${n1(cy)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;
const R = (x, y, w, h) => P([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
// een dikke lijn van a naar b als vlak
function bar(ax, ay, bx, by, w) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
  return P([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]]);
}
const rot = (x, y, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a); return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]; };

// Een pijl met de punt in richting `deg` (0 omhoog = rechtdoor, + met de klok mee = naar rechts), van (cx, cy) uit met lengte len.
export function arrowPath(cx, cy, len, w, deg, head = 2.2) {
  const a = deg * Math.PI / 180, hw = w * head / 2, hl = w * head * 0.9;
  const pts = [[-w / 2, 0], [-w / 2, -len + hl], [-hw, -len + hl], [0, -len], [hw, -len + hl], [w / 2, -len + hl], [w / 2, 0]];
  return P(pts.map(([x, y]) => rot(cx + x, cy + y, cx, cy, a)));
}

// ---- silhouetten (zijaanzicht), schaal s rond (x, y); een ['s', w, d] is een lijn ----
const L = (s, w, d) => ['s', s * w, d];
const G = {
  car: (x, y, s) => [P([[x - s * .5, y + s * .1], [x - s * .5, y - s * .05], [x - s * .3, y - s * .08], [x - s * .18, y - s * .25], [x + s * .2, y - s * .25], [x + s * .32, y - s * .08], [x + s * .5, y - s * .05], [x + s * .5, y + s * .1]]),
    C(x - s * .3, y + s * .12, s * .1), C(x + s * .3, y + s * .12, s * .1)],
  truck: (x, y, s) => [R(x - s * .2, y - s * .3, s * .7, s * .38), P([[x - s * .5, y + s * .08], [x - s * .5, y - s * .1], [x - s * .4, y - s * .25], [x - s * .23, y - s * .25], [x - s * .23, y + s * .08]]),
    C(x - s * .35, y + s * .12, s * .1), C(x + s * .25, y + s * .12, s * .1), C(x + s * .4, y + s * .12, s * .1)],
  bus: (x, y, s) => [R(x - s * .55, y - s * .28, s * 1.1, s * .38), C(x - s * .35, y + s * .12, s * .1), C(x + s * .35, y + s * .12, s * .1)],
  bike: (x, y, s) => [L(s, .07, C(x - s * .3, y + s * .1, s * .18) + C(x + s * .3, y + s * .1, s * .18) + `M${n1(x - s * .3)} ${n1(y + s * .1)}L${n1(x - s * .05)} ${n1(y - s * .2)}L${n1(x + s * .2)} ${n1(y - s * .2)}L${n1(x + s * .3)} ${n1(y + s * .1)}M${n1(x - s * .3)} ${n1(y + s * .1)}L${n1(x + s * .02)} ${n1(y + s * .1)}L${n1(x + s * .2)} ${n1(y - s * .2)}M${n1(x - s * .05)} ${n1(y - s * .2)}L${n1(x - s * .1)} ${n1(y - s * .3)}`)],
  moped: (x, y, s) => [...G.bike(x, y, s), R(x - s * .12, y - s * .02, s * .22, s * .12)],
  moto: (x, y, s) => [C(x - s * .32, y + s * .1, s * .15), C(x + s * .32, y + s * .1, s * .15), P([[x - s * .3, y + s * .05], [x - s * .1, y - s * .15], [x + s * .2, y - s * .15], [x + s * .35, y + s * .05]]), C(x + s * .02, y - s * .3, s * .07)],
  ped: (x, y, s) => [C(x, y - s * .38, s * .08), P([[x - s * .07, y - s * .28], [x + s * .07, y - s * .28], [x + s * .09, y - s * .02], [x + s * .2, y + s * .35], [x + s * .1, y + s * .37], [x, y + s * .05], [x - s * .1, y + s * .37], [x - s * .2, y + s * .35], [x - s * .09, y - s * .02]])],
  horse: (x, y, s) => [P([[x - s * .4, y - s * .1], [x - s * .5, y - s * .3], [x - s * .42, y - s * .35], [x - s * .25, y - s * .12], [x + s * .3, y - s * .12], [x + s * .4, y], [x + s * .35, y + s * .3], [x + s * .28, y + s * .3], [x + s * .25, y + s * .05], [x - s * .2, y + s * .05], [x - s * .22, y + s * .3], [x - s * .3, y + s * .3], [x - s * .3, y]])],
  cow: (x, y, s) => [P([[x - s * .45, y - s * .15], [x - s * .5, y - s * .05], [x - s * .35, y - s * .05], [x - s * .3, y - s * .15], [x + s * .4, y - s * .15], [x + s * .4, y + s * .3], [x + s * .3, y + s * .3], [x + s * .3, y + s * .08], [x - s * .2, y + s * .08], [x - s * .2, y + s * .3], [x - s * .3, y + s * .3], [x - s * .3, y + s * .05]])],
  deer: (x, y, s) => [P([[x + s * .3, y - s * .45], [x + s * .35, y - s * .3], [x + s * .42, y - s * .2], [x + s * .3, y - s * .15], [x + s * .22, y - s * .05], [x - s * .3, y - s * .05], [x - s * .35, y + s * .35], [x - s * .25, y + s * .35], [x - s * .18, y + s * .1], [x + s * .12, y + s * .1], [x + s * .18, y + s * .35], [x + s * .28, y + s * .35], [x + s * .25, y - s * .15], [x + s * .2, y - s * .4]])],
  tractor: (x, y, s) => [C(x + s * .25, y + s * .05, s * .22), C(x - s * .3, y + s * .15, s * .12), R(x - s * .4, y - s * .1, s * .5, s * .15), R(x - s * .05, y - s * .4, s * .25, s * .3)],
  plane: (x, y, s) => [P([[x - s * .5, y], [x + s * .35, y - s * .05], [x + s * .5, y - s * .22], [x + s * .55, y - s * .02], [x + s * .4, y + s * .05], [x - s * .5, y + s * .05]]), P([[x - s * .05, y], [x + s * .1, y + s * .3], [x + s * .2, y + s * .3], [x + s * .12, y]])],
  tram: (x, y, s) => [R(x - s * .45, y - s * .25, s * .9, s * .35), bar(x, y - s * .25, x, y - s * .45, s * .04), bar(x - s * .25, y - s * .45, x + s * .25, y - s * .45, s * .04), C(x - s * .3, y + s * .14, s * .07), C(x + s * .3, y + s * .14, s * .07)],
  train: (x, y, s) => [P([[x - s * .5, y + s * .1], [x - s * .5, y - s * .1], [x - s * .35, y - s * .3], [x + s * .5, y - s * .3], [x + s * .5, y + s * .1]]), C(x - s * .25, y + s * .15, s * .08), C(x + s * .25, y + s * .15, s * .08)],
  wheelchair: (x, y, s) => [C(x - s * .05, y - s * .38, s * .08), L(s, .07, C(x - s * .02, y + s * .18, s * .22) + `M${n1(x - s * .05)} ${n1(y - s * .28)}L${n1(x - s * .05)} ${n1(y + s * .02)}L${n1(x + s * .2)} ${n1(y + s * .02)}L${n1(x + s * .3)} ${n1(y + s * .3)}`)],
  phone: (x, y, s) => [P([[x - s * .35, y - s * .1], [x - s * .25, y - s * .25], [x + s * .25, y - s * .25], [x + s * .35, y - s * .1], [x + s * .15, y - s * .05], [x + s * .15, y - s * .15], [x - s * .15, y - s * .15], [x - s * .15, y - s * .05]]), R(x - s * .25, y, s * .5, s * .28)],
};
// een glyph in één kleur: de paden vullen, de lijnen trekken
function glyph(kind, x, y, s, col) {
  return G[kind](x, y, s).map((p) => (Array.isArray(p) ? ['s', col, n1(p[1]), p[2]] : ['f', col, p]));
}

// ---- de vormen ----
// round: rond; tri: driehoek met de punt omhoog; tridown: punt omlaag; oct: achthoek; diamond: ruit; rect: rechthoek;
// andreas: Andreaskruis (alleen de armen); post: paaltje (hectometer).
const B = (o) => ({ rimW: 0, rim: null, g: [], ...o });

const SPEEDS = [5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 130];
const red = RVV.red, blue = RVV.blue, wh = RVV.white, bk = RVV.black, ye = RVV.yellow;
const num = (v, x = 50, y = 51, size = 46, col = bk) => ['t', col, String(v), x, y, size, 'b', 'm'];
const endBars = (col = bk) => [['f', col, bar(20, 86, 86, 20, 3)], ['f', col, bar(14, 80, 80, 14, 3)], ['f', col, bar(26, 92, 92, 26, 3)]];

function aSeries() {
  const out = [];
  for (const v of SPEEDS) out.push(B({ id: 'A1-' + v, series: 'A', name: `Maximumsnelheid ${v} km/h`, shape: 'round', w: 600, h: 600, bg: wh, rim: red, rimW: 11, g: [num(v, 50, 52, v >= 100 ? 38 : 46)] }));
  for (const v of [30, 60]) out.push(B({ id: `A1-${v}-ZB`, series: 'A', name: `Begin zone maximumsnelheid ${v} km/h`, shape: 'rect', w: 600, h: 900, bg: wh, rim: bk, rimW: 1.5,
    g: [['f', red, C(50, 52, 34)], ['f', wh, C(50, 52, 27)], num(v, 50, 54, 30), ['t', bk, 'ZONE', 50, 122, 24, 'b', 'm']] }));
  for (const v of [30, 60]) out.push(B({ id: `A2-${v}-ZE`, series: 'A', name: `Einde zone maximumsnelheid ${v} km/h`, shape: 'rect', w: 600, h: 900, bg: wh, rim: bk, rimW: 1.5,
    g: [['f', RVV.grey, C(50, 52, 34)], ['f', wh, C(50, 52, 29)], num(v, 50, 54, 30, RVV.grey), ['f', bk, bar(26, 78, 74, 26, 4)], ['t', RVV.grey, 'ZONE', 50, 122, 24, 'b', 'm'], ['f', bk, bar(10, 140, 90, 100, 4)]] }));
  for (const v of [30, 50, 60, 70, 80, 90, 100, 120]) out.push(B({ id: 'A2-' + v, series: 'A', name: `Einde maximumsnelheid ${v} km/h`, shape: 'round', w: 600, h: 600, bg: wh, rim: RVV.grey, rimW: 3, g: [num(v, 50, 52, v >= 100 ? 38 : 46, RVV.grey), ...endBars()] }));
  for (const v of [30, 40, 50, 60, 70, 80, 90]) out.push(B({ id: 'A4-' + v, series: 'A', name: `Adviessnelheid ${v} km/h`, shape: 'rect', w: 600, h: 600, bg: blue, rim: wh, rimW: 2.5, g: [num(v, 50, 52, 52, wh)] }));
  for (const v of [30, 50, 70]) out.push(B({ id: 'A5-' + v, series: 'A', name: `Einde adviessnelheid ${v} km/h`, shape: 'rect', w: 600, h: 600, bg: blue, rim: wh, rimW: 2.5, g: [num(v, 50, 52, 52, wh), ['f', red, bar(14, 86, 86, 14, 7)]] }));
  return out;
}

function bSeries() {
  const tri = (id, name, g) => B({ id, series: 'B', name, shape: 'tri', w: 900, h: 780, bg: wh, rim: red, rimW: 11, g });
  const side = (d) => [['f', bk, bar(50, 76, 50, 34, 8)], ['f', bk, bar(50, 56, 50 + d * 22, 56, 5)]];
  const ruit = [['f', ye, P([[50, 18], [82, 50], [50, 82], [18, 50]])]];
  return [
    B({ id: 'B1', series: 'B', name: 'Voorrangsweg', shape: 'diamond', w: 600, h: 600, bg: wh, rim: bk, rimW: 1.2, g: ruit }),
    B({ id: 'B2', series: 'B', name: 'Einde voorrangsweg', shape: 'diamond', w: 600, h: 600, bg: wh, rim: bk, rimW: 1.2, g: [...ruit, ['f', bk, bar(28, 72, 72, 28, 5)]] }),
    tri('B3', 'Voorrangskruispunt', [['f', bk, bar(50, 76, 50, 34, 8)], ['f', bk, bar(28, 56, 72, 56, 5)]]),
    tri('B4', 'Voorrangskruispunt, zijweg links', side(-1)),
    tri('B5', 'Voorrangskruispunt, zijweg rechts', side(1)),
    B({ id: 'B6', series: 'B', name: 'Verleen voorrang aan bestuurders op de kruisende weg', shape: 'tridown', w: 900, h: 780, bg: wh, rim: red, rimW: 11 }),
    B({ id: 'B7', series: 'B', name: 'Stop, verleen voorrang', shape: 'oct', w: 900, h: 900, bg: red, rim: wh, rimW: 2.5, g: [['t', wh, 'STOP', 50, 52, 30, 'b', 'm']] }),
  ];
}

function cSeries() {
  const ring = (id, name, g) => B({ id, series: 'C', name, shape: 'round', w: 600, h: 600, bg: wh, rim: red, rimW: 11, g });
  const val = (id, name, text, extra) => ring(id, name, [...extra, ['t', bk, text, 50, 60, 22, 'b', 'm']]);
  const ends = (vert) => (vert ? [['f', bk, P([[50, 18], [44, 28], [56, 28]])], ['f', bk, P([[50, 82], [44, 72], [56, 72]])]] : [['f', bk, P([[18, 50], [28, 44], [28, 56]])], ['f', bk, P([[82, 50], [72, 44], [72, 56]])]]);
  const out = [
    ring('C1', 'Gesloten in beide richtingen voor voertuigen, ruiters en geleiders van rij- of trekdieren of vee', []),
    B({ id: 'C2', series: 'C', name: 'Gesloten in deze richting (inrijden verboden)', shape: 'round', w: 600, h: 600, bg: red, rim: wh, rimW: 1.5, g: [['f', wh, R(18, 42, 64, 16)]] }),
    B({ id: 'C3', series: 'C', name: 'Eenrichtingsweg', shape: 'rect', w: 400, h: 600, bg: blue, rim: wh, rimW: 2, g: [['f', wh, arrowPath(50, 128, 100, 18, 0, 2)]] }),
    B({ id: 'C4-L', series: 'C', name: 'Eenrichtingsweg, pijl naar links', shape: 'rect', w: 900, h: 300, bg: blue, rim: wh, rimW: 2, g: [['f', wh, arrowPath(88, 16.7, 76, 10, -90, 2)]] }),
    B({ id: 'C4-R', series: 'C', name: 'Eenrichtingsweg, pijl naar rechts', shape: 'rect', w: 900, h: 300, bg: blue, rim: wh, rimW: 2, g: [['f', wh, arrowPath(12, 16.7, 76, 10, 90, 2)]] }),
    B({ id: 'C5', series: 'C', name: 'Inrijden toegestaan', shape: 'rect', w: 600, h: 600, bg: blue, rim: wh, rimW: 2, g: [['f', wh, R(42, 18, 16, 64)]] }),
    ring('C6', 'Gesloten voor alle motorvoertuigen op meer dan twee wielen', glyph('car', 50, 52, 52, bk)),
    ring('C7', 'Gesloten voor vrachtauto\'s', glyph('truck', 50, 52, 52, bk)),
    ring('C7-A', 'Gesloten voor autobussen', glyph('bus', 50, 52, 50, bk)),
    ring('C7-B', 'Gesloten voor vrachtauto\'s en autobussen', [...glyph('truck', 50, 38, 40, bk), ...glyph('bus', 50, 66, 40, bk)]),
    ring('C8', 'Gesloten voor motorvoertuigen die niet harder dan 25 km/u kunnen of mogen', glyph('tractor', 50, 52, 52, bk)),
    ring('C9', 'Gesloten voor bromfietsen', glyph('moped', 50, 52, 52, bk)),
    ring('C10', 'Gesloten voor aanhangwagens achter motorvoertuigen', [...glyph('car', 36, 52, 34, bk), ['f', bk, R(56, 42, 24, 14)], ['f', bk, C(68, 60, 4)]]),
    ring('C11', 'Gesloten voor motorfietsen', glyph('moto', 50, 54, 52, bk)),
    ring('C12', 'Gesloten voor alle motorvoertuigen', [...glyph('car', 50, 40, 40, bk), ...glyph('moto', 50, 66, 34, bk)]),
    ring('C13', 'Gesloten voor bromfietsen en snorfietsen met draaiende motor', glyph('moped', 50, 52, 52, bk)),
    ring('C14', 'Gesloten voor fietsen en gehandicaptenvoertuigen zonder motor', glyph('bike', 50, 52, 52, bk)),
    ring('C15', 'Gesloten voor fietsen, bromfietsen en gehandicaptenvoertuigen', [...glyph('bike', 50, 38, 40, bk), ...glyph('moped', 50, 66, 40, bk)]),
    ring('C16', 'Gesloten voor voetgangers', glyph('ped', 50, 52, 56, bk)),
  ];
  for (const m of [10, 12, 15, 18]) out.push(val('C17-' + m, `Gesloten voor voertuigen langer dan ${m} m`, `${m} m`, [...ends(false), ...glyph('truck', 50, 38, 34, bk)]));
  for (const m of ['2,2', '2,5']) out.push(val('C18-' + m, `Gesloten voor voertuigen breder dan ${m} m`, `${m} m`, ends(false)));
  for (const m of ['2,2', '2,6', '3,0', '3,5', '4,0']) out.push(val('C19-' + m, `Gesloten voor voertuigen hoger dan ${m} m`, `${m} m`, ends(true)));
  for (const t of ['5', '10']) out.push(val('C20-' + t, `Gesloten voor voertuigen met een aslast boven ${t} t`, `${t} t`, []));
  for (const t of ['3,5', '7,5', '12', '30']) out.push(val('C21-' + t, `Gesloten voor voertuigen met een totaalgewicht boven ${t} t`, `${t} t`, []));
  out.push(ring('C22', 'Gesloten voor voertuigen met gevaarlijke stoffen', [['f', RVV.orange, R(28, 34, 44, 30)], ['f', bk, R(28, 47, 44, 3)]]));
  out.push(B({ id: 'C22-E', series: 'C', name: 'Milieuzone, gesloten voor voertuigen die niet aan de emissie-eisen voldoen', shape: 'rect', w: 600, h: 900, bg: wh, rim: bk, rimW: 1.5,
    g: [['f', red, C(50, 52, 34)], ['f', wh, C(50, 52, 27)], ...glyph('truck', 50, 54, 34, bk), ['t', bk, 'milieuzone', 50, 118, 15, 'b', 'm']] }));
  out.push(ring('C23', 'Gesloten voor snorfietsen', [...glyph('moped', 50, 54, 50, bk), ['t', bk, 'snor', 50, 28, 11, 'b', 'm']]));
  return out;
}

function dSeries() {
  const disc = (id, name, g) => B({ id, series: 'D', name, shape: 'round', w: 600, h: 600, bg: blue, rim: wh, rimW: 2, g });
  // de rotonde: drie pijlen tegen de klok in (van boven gezien), zoals het verkeer er rijdt
  const rotonde = [0, 120, 240].map((a) => ['f', wh, arrowPath(...rot(50, 26, 50, 50, a * Math.PI / 180), 22, 7, a - 90, 2)]);
  return [
    disc('D1', 'Rotonde: rijrichting volgen', rotonde),
    disc('D2-L', 'Gebod het bord links voorbij te gaan', [['f', wh, arrowPath(62, 66, 40, 9, -135, 2)]]),
    disc('D2-R', 'Gebod het bord rechts voorbij te gaan', [['f', wh, arrowPath(38, 66, 40, 9, 135, 2)]]),
    disc('D3', 'Gebod het bord aan een van beide zijden voorbij te gaan', [['f', wh, arrowPath(50, 54, 30, 8, -135, 2)], ['f', wh, arrowPath(50, 54, 30, 8, 135, 2)]]),
    disc('D4', 'Rijrichting volgen (rechtdoor)', [['f', wh, arrowPath(50, 82, 62, 12, 0, 2)]]),
    disc('D5-L', 'Rijrichting volgen (links)', [['f', wh, arrowPath(82, 50, 62, 12, -90, 2)]]),
    disc('D5-R', 'Rijrichting volgen (rechts)', [['f', wh, arrowPath(18, 50, 62, 12, 90, 2)]]),
    disc('D6-L', 'Een van de aangegeven rijrichtingen volgen (rechtdoor of links)', [['f', wh, arrowPath(56, 82, 60, 10, 0, 2)], ['f', wh, arrowPath(56, 58, 30, 10, -90, 2)]]),
    disc('D6-R', 'Een van de aangegeven rijrichtingen volgen (rechtdoor of rechts)', [['f', wh, arrowPath(44, 82, 60, 10, 0, 2)], ['f', wh, arrowPath(44, 58, 30, 10, 90, 2)]]),
    disc('D7', 'Een van de aangegeven rijrichtingen volgen (links of rechts)', [['f', wh, bar(50, 82, 50, 50, 10)], ['f', wh, arrowPath(50, 50, 34, 10, -90, 2)], ['f', wh, arrowPath(50, 50, 34, 10, 90, 2)]]),
  ];
}

function eSeries() {
  const ring = (id, name, g, bg = blue) => B({ id, series: 'E', name, shape: 'round', w: 600, h: 600, bg, rim: red, rimW: 11, g });
  const p = (id, name, extra = [], letter = 'P') => B({ id, series: 'E', name, shape: 'rect', w: 600, h: 600, bg: blue, rim: wh, rimW: 2.5, g: [['t', wh, letter, 50, 46, 62, 'b', 'm'], ...extra] });
  const sub = (txt) => ['t', wh, txt, 50, 86, 13, 'b', 'm'];
  const zone = (id, name, lines, endSign) => B({ id, series: 'E', name, shape: 'rect', w: 600, h: 900, bg: wh, rim: bk, rimW: 1.5,
    g: [['f', endSign ? RVV.grey : blue, R(18, 18, 64, 64)], ['t', wh, 'P', 50, 52, 56, 'b', 'm'], ...lines.map((t, i) => ['t', endSign ? RVV.grey : bk, t, 50, 104 + i * 22, i ? 13 : 18, 'b', 'm']), ...(endSign ? [['f', bk, bar(10, 140, 90, 10, 4)]] : [])] });
  return [
    ring('E1', 'Parkeerverbod', [['f', red, bar(22, 22, 78, 78, 10)]]),
    ring('E2', 'Verbod stil te staan', [['f', red, bar(22, 22, 78, 78, 10)], ['f', red, bar(22, 78, 78, 22, 10)]]),
    ring('E3', 'Verbod fietsen en bromfietsen te plaatsen', [...glyph('bike', 50, 52, 44, bk), ['f', red, bar(22, 22, 78, 78, 8)]], wh),
    p('E4', 'Parkeergelegenheid'),
    p('E5', 'Taxistandplaats', [['t', wh, 'TAXI', 50, 50, 28, 'b', 'm']], ''),
    p('E6', 'Gehandicaptenparkeerplaats', glyph('wheelchair', 74, 72, 30, wh)),
    p('E7', 'Gelegenheid voor onmiddellijk laden en lossen', [sub('laden en lossen')]),
    p('E8', 'Parkeergelegenheid alleen voor de aangegeven voertuigcategorie', glyph('car', 50, 82, 30, wh)),
    p('E8-6', 'Parkeergelegenheid alleen voor motorfietsen', glyph('moto', 50, 82, 26, wh)),
    p('E8-9', 'Parkeergelegenheid alleen voor fietsen', glyph('bike', 50, 82, 26, wh)),
    p('E9', 'Parkeergelegenheid alleen voor vergunninghouders', [sub('vergunninghouders')]),
    zone('E10-ZB', 'Parkeerschijfzone (blauwe zone), begin', ['ZONE', 'parkeerschijf max. 2 uur'], false),
    zone('E10-ZE', 'Einde parkeerschijfzone', ['ZONE'], true),
    p('E11', 'Parkeergelegenheid voor carpoolers', [sub('carpool')]),
    p('E12', 'Parkeergelegenheid voor overstappers op het openbaar vervoer', [sub('P+R')]),
    p('E13', 'Parkeergelegenheid voor reizigers met de bus', [sub('bus')]),
    zone('E-betaald-ZB', 'Zone betaald parkeren, begin', ['ZONE', 'betaald parkeren'], false),
    zone('E-betaald-ZE', 'Einde zone betaald parkeren', ['ZONE'], true),
  ];
}

function fSeries() {
  const ring = (id, name, g) => B({ id, series: 'F', name, shape: 'round', w: 600, h: 600, bg: wh, rim: red, rimW: 11, g });
  const end = (id, name, g) => B({ id, series: 'F', name, shape: 'round', w: 600, h: 600, bg: wh, rim: RVV.grey, rimW: 3, g: [...g, ...endBars()] });
  const sq = (id, name, g, bg = blue) => B({ id, series: 'F', name, shape: 'rect', w: 600, h: 600, bg, rim: wh, rimW: 2.5, g });
  const lane = (txt, cross = false) => [['f', wh, R(40, 14, 20, 72)], ['t', blue, txt, 50, 52, 9, 'b', 'm'], ...(cross ? [['f', red, bar(16, 84, 84, 16, 6)]] : [])];
  return [
    ring('F1', 'Inhaalverbod voor motorvoertuigen', [...glyph('car', 34, 52, 30, red), ...glyph('car', 66, 52, 30, bk)]),
    end('F2', 'Einde inhaalverbod voor motorvoertuigen', [...glyph('car', 34, 52, 30, RVV.grey), ...glyph('car', 66, 52, 30, RVV.grey)]),
    ring('F3', 'Inhaalverbod voor vrachtauto\'s', [...glyph('truck', 34, 52, 30, red), ...glyph('car', 66, 52, 30, bk)]),
    end('F4', 'Einde inhaalverbod voor vrachtauto\'s', [...glyph('truck', 34, 52, 30, RVV.grey), ...glyph('car', 66, 52, 30, RVV.grey)]),
    ring('F5', 'Verbod door te rijden bij tegemoetkomend verkeer', [['f', red, arrowPath(36, 22, 50, 7, 180, 2)], ['f', bk, arrowPath(64, 78, 50, 7, 0, 2)]]),
    sq('F6', 'Voorrang ten opzichte van tegemoetkomend verkeer', [['f', red, arrowPath(36, 22, 50, 7, 180, 2)], ['f', wh, arrowPath(64, 78, 50, 7, 0, 2)]]),
    ring('F7', 'Keerverbod', [['s', bk, 7, 'M40 76L40 40A12 12 0 0 1 64 40L64 56'], ['f', bk, P([[56, 54], [72, 54], [64, 68]])], ['f', red, bar(22, 22, 78, 78, 8)]]),
    end('F8', 'Einde van alle door verkeersborden aangegeven verboden', []),
    B({ id: 'F9', series: 'F', name: 'Einde van alle verboden aangegeven op een elektronisch bord', shape: 'rect', w: 900, h: 900, bg: RVV.led, rim: null, g: endBars(RVV.ledw) }),
    ring('F10', 'Stop', [['t', bk, 'STOP', 50, 52, 24, 'b', 'm']]),
    sq('F11', 'Verkeersbrigadier', glyph('ped', 50, 52, 50, wh)),
    sq('F12', 'Passeerstrook voor langzaam verkeer', glyph('tractor', 50, 52, 46, wh)),
    sq('F13', 'Einde passeerstrook voor langzaam verkeer', [...glyph('tractor', 50, 52, 46, wh), ['f', red, bar(16, 84, 84, 16, 6)]]),
    sq('F14', 'Busbaan of busstrook', lane('BUS')),
    sq('F15', 'Einde busbaan of busstrook', lane('BUS', true)),
    sq('F16', 'Trambaan of tramstrook', lane('TRAM')),
    sq('F17', 'Einde trambaan of tramstrook', lane('TRAM', true)),
    sq('F18', 'Bus- en trambaan', lane('BUS/TRAM')),
    sq('F19', 'Einde bus- en trambaan', lane('BUS/TRAM', true)),
    sq('F20', 'Rijbaan voor vrachtauto\'s en lijnbussen', lane('VRACHT')),
    sq('F21', 'Einde rijbaan voor vrachtauto\'s en lijnbussen', lane('VRACHT', true)),
    sq('F22', 'Rijbaan uitsluitend voor vrachtauto\'s', glyph('truck', 50, 52, 50, wh)),
    sq('F23', 'Einde rijbaan uitsluitend voor vrachtauto\'s', [...glyph('truck', 50, 52, 50, wh), ['f', red, bar(16, 84, 84, 16, 6)]]),
  ];
}

function gSeries() {
  const cross = [['f', red, bar(14, 86, 86, 14, 6)]];
  const sq = (id, name, g, endSign = false) => B({ id, series: 'G', name, shape: 'rect', w: 600, h: 600, bg: blue, rim: wh, rimW: 2.5, g: endSign ? [...g, ...cross] : g });
  const disc = (id, name, g, endSign = false) => B({ id, series: 'G', name, shape: 'round', w: 600, h: 600, bg: blue, rim: wh, rimW: 2, g: endSign ? [...g, ['f', red, bar(18, 82, 82, 18, 6)]] : g });
  const motorway = [['f', wh, P([[30, 84], [44, 34], [48, 34], [42, 84]])], ['f', wh, P([[70, 84], [56, 34], [52, 34], [58, 84]])], ['f', wh, R(20, 22, 60, 9)], ['f', wh, R(24, 31, 6, 9)], ['f', wh, R(70, 31, 6, 9)]];
  const autoweg = glyph('car', 50, 52, 56, wh);
  const erf = [['f', wh, P([[18, 76], [50, 52], [82, 76]])], ['f', wh, P([[30, 50], [38, 30], [46, 50]])], ...glyph('ped', 66, 46, 26, wh), ...glyph('car', 32, 76, 22, wh)];
  const black = (id, name, endSign) => B({ id, series: 'G', name, shape: 'rect', w: 600, h: 400, bg: bk, rim: wh, rimW: 2, g: [['t', wh, 'fietspad', 50, 34, 20, 'b', 'm'], ...(endSign ? [['f', red, bar(10, 60, 90, 8, 5)]] : [])] });
  return [
    sq('G1', 'Autosnelweg', motorway), sq('G2', 'Einde autosnelweg', motorway, true),
    sq('G3', 'Autoweg', autoweg), sq('G4', 'Einde autoweg', autoweg, true),
    sq('G5', 'Erf', erf), sq('G6', 'Einde erf', erf, true),
    disc('G7', 'Voetpad', glyph('ped', 50, 52, 56, wh)), disc('G8', 'Einde voetpad', glyph('ped', 50, 52, 56, wh), true),
    disc('G9', 'Ruiterpad', glyph('horse', 50, 54, 56, wh)), disc('G10', 'Einde ruiterpad', glyph('horse', 50, 54, 56, wh), true),
    disc('G11', 'Verplicht fietspad', glyph('bike', 50, 52, 56, wh)), disc('G12', 'Einde verplicht fietspad', glyph('bike', 50, 52, 56, wh), true),
    disc('G12A', 'Verplicht fiets/bromfietspad', [...glyph('bike', 50, 38, 40, wh), ...glyph('moped', 50, 66, 40, wh)]),
    disc('G12B', 'Einde verplicht fiets/bromfietspad', [...glyph('bike', 50, 38, 40, wh), ...glyph('moped', 50, 66, 40, wh)], true),
    black('G13', 'Onverplicht fietspad', false), black('G14', 'Einde onverplicht fietspad', true),
  ];
}

// H: bebouwde kom, blauw met witte letters; de plaatsnaam is de tekst van het bord zelf (draw.js zet hem erin)
function hSeries() {
  return [
    B({ id: 'H1', series: 'H', name: 'Begin bebouwde kom (plaatsnaam)', shape: 'rect', w: 1600, h: 800, bg: blue, rim: wh, rimW: 1.5, text: 'place', ink: wh, g: [] }),
    B({ id: 'H2', series: 'H', name: 'Einde bebouwde kom (plaatsnaam doorgestreept)', shape: 'rect', w: 1600, h: 800, bg: blue, rim: wh, rimW: 1.5, text: 'place', ink: wh, g: [], post: [['f', red, bar(8, 44, 92, 6, 4)]] }),
    B({ id: 'H3', series: 'H', name: 'Buurtschap (plaatsnaam)', shape: 'rect', w: 1200, h: 400, bg: wh, rim: bk, rimW: 1.5, text: 'place', ink: bk, g: [] }),
  ];
}

function jSeries() {
  const tri = (id, name, g) => B({ id, series: 'J', name, shape: 'tri', w: 900, h: 780, bg: wh, rim: red, rimW: 11, g });
  const curve = (s) => [['s', bk, 7, s > 0 ? 'M42 76L42 50Q42 36 60 34' : 'M58 76L58 50Q58 36 40 34'], ['f', bk, P(s > 0 ? [[58, 26], [70, 34], [58, 42]] : [[42, 26], [30, 34], [42, 42]])]];
  const sbend = (s) => [['s', bk, 6, s > 0 ? 'M44 78Q44 64 54 58Q64 52 54 44Q44 38 52 30' : 'M56 78Q56 64 46 58Q36 52 46 44Q56 38 48 30'], ['f', bk, P(s > 0 ? [[46, 30], [56, 22], [58, 32]] : [[54, 30], [44, 22], [42, 32]])]];
  const narrow = (l, r) => [['f', bk, P([[l ? 34 : 40, 78], [40, 78], [l ? 46 : 40, 52], [l ? 46 : 40, 34], [l ? 40 : 34, 34], [l ? 40 : 34, 52]])], ['f', bk, P([[r ? 66 : 60, 78], [60, 78], [r ? 54 : 60, 52], [r ? 54 : 60, 34], [r ? 60 : 66, 34], [r ? 60 : 66, 52]])]];
  const lights = [['f', bk, R(42, 28, 16, 48)], ['f', red, C(50, 36, 5)], ['f', RVV.yellow, C(50, 52, 5)], ['f', RVV.green, C(50, 68, 5)]];
  const gate = [['f', bk, R(26, 58, 6, 22)], ['f', bk, bar(29, 58, 76, 46, 4)], ['f', red, bar(42, 54.5, 50, 52.5, 4.4)], ['f', red, bar(58, 50.5, 66, 48.5, 4.4)]];
  const loco = glyph('train', 50, 58, 50, bk);
  return [
    tri('J1', 'Slecht wegdek', [['s', bk, 6, 'M24 72Q32 58 40 72Q48 58 56 72Q64 58 72 72'], ['f', bk, R(22, 72, 56, 5)]]),
    tri('J2', 'Gevaarlijke bocht naar rechts', curve(1)), tri('J3', 'Gevaarlijke bocht naar links', curve(-1)),
    tri('J4', 'Gevaarlijke bochten, eerst naar rechts', sbend(1)), tri('J5', 'Gevaarlijke bochten, eerst naar links', sbend(-1)),
    tri('J6', 'Steile helling', [['f', bk, P([[24, 76], [76, 76], [76, 46]])], ['t', wh, '10%', 64, 70, 10, 'b', 'm']]),
    tri('J7', 'Gevaarlijke daling', [['f', bk, P([[24, 76], [76, 76], [24, 46]])], ['t', wh, '10%', 36, 70, 10, 'b', 'm']]),
    tri('J8', 'Gevaarlijk kruispunt', [['f', bk, bar(50, 78, 50, 32, 7)], ['f', bk, bar(30, 56, 70, 56, 7)]]),
    tri('J9', 'Rotonde', [0, 120, 240].map((a) => ['f', bk, arrowPath(...rot(50, 44, 50, 58, a * Math.PI / 180), 14, 5, a - 90, 2)])),
    tri('J10', 'Overweg met slagbomen', gate), tri('J11', 'Overweg zonder slagbomen', loco),
    tri('J12', 'Overweg zonder slagbomen, enkel spoor', [...loco, ['f', red, bar(40, 78, 60, 70, 3)]]),
    tri('J13', 'Overweg zonder slagbomen, meer sporen', [...loco, ['f', red, bar(36, 78, 56, 70, 3)], ['f', red, bar(46, 78, 66, 70, 3)]]),
    tri('J14', 'Kruising met een tramweg', glyph('tram', 50, 60, 50, bk)),
    tri('J15', 'Beweegbare brug', [['f', bk, R(22, 74, 56, 5)], ['f', bk, P([[30, 72], [48, 50], [52, 54], [36, 72]])], ['f', bk, P([[70, 72], [52, 50], [48, 54], [64, 72]])], ['s', blue, 3, 'M24 80Q34 76 44 80Q54 84 64 80Q72 77 76 80']]),
    tri('J16', 'Werk in uitvoering', [...glyph('ped', 46, 58, 40, bk), ['f', bk, P([[54, 76], [74, 76], [64, 66]])]]),
    tri('J17', 'Rijbaanversmalling', narrow(true, true)), tri('J18', 'Rijbaanversmalling rechts', narrow(false, true)), tri('J19', 'Rijbaanversmalling links', narrow(true, false)),
    tri('J20', 'Slipgevaar', [...glyph('car', 50, 50, 34, bk), ['s', bk, 3, 'M34 78Q40 66 46 78M54 78Q60 66 66 78']]),
    tri('J21', 'Kinderen', [...glyph('ped', 42, 60, 36, bk), ...glyph('ped', 58, 62, 30, bk)]),
    tri('J22', 'Voetgangersoversteekplaats', [...glyph('ped', 50, 56, 34, bk), ['f', bk, R(30, 72, 40, 4)]]),
    tri('J23', 'Voetgangers', glyph('ped', 50, 58, 42, bk)),
    tri('J24', 'Fietsers en bromfietsers', glyph('bike', 50, 60, 40, bk)),
    tri('J25', 'Losliggende stenen', [...glyph('car', 50, 50, 32, bk), ['f', bk, C(36, 72, 3)], ['f', bk, C(48, 74, 2.5)], ['f', bk, C(60, 71, 3)]]),
    tri('J26', 'Kade of rivieroever', [...glyph('car', 50, 54, 30, bk), ['f', bk, R(24, 66, 30, 4)], ['s', blue, 3, 'M56 76Q62 72 68 76Q72 79 76 76']]),
    tri('J27', 'Overstekend wild', glyph('deer', 50, 58, 40, bk)),
    tri('J28', 'Vee', glyph('cow', 50, 60, 40, bk)),
    tri('J29', 'Tegenliggers', [['f', bk, arrowPath(42, 76, 40, 6, 0, 2)], ['f', red, arrowPath(58, 36, 40, 6, 180, 2)]]),
    tri('J30', 'Laagvliegende vliegtuigen', glyph('plane', 50, 58, 44, bk)),
    tri('J31', 'Zijwind', [['f', bk, P([[30, 50], [66, 44], [66, 66], [30, 60]])], ['f', bk, R(26, 46, 4, 32)]]),
    tri('J32', 'Verkeerslichten', lights),
    tri('J33', 'File', [...glyph('car', 50, 44, 26, bk), ...glyph('car', 50, 62, 30, bk)]),
    tri('J34', 'Ongeval', [...glyph('car', 42, 62, 26, bk), ...glyph('car', 60, 52, 26, bk)]),
    tri('J35', 'Slecht zicht door mist of regen', [['s', bk, 3, 'M30 52L70 52M28 60L72 60M30 68L70 68']]),
    tri('J37', 'Gevaar (aard op het onderbord)', [['f', bk, R(46, 34, 8, 30)], ['f', bk, C(50, 72, 4.5)]]),
    tri('J38', 'Verkeersdrempel', [['f', bk, P([[24, 76], [40, 76], [50, 66], [60, 76], [76, 76], [76, 79], [24, 79]])]]),
    tri('J39', 'Elektrisch in- en uitschuifbare paal', [['f', bk, R(44, 46, 12, 32)], ['f', red, R(44, 52, 12, 5)]]),
  ];
}

// K: de bewegwijzering. De tekst en de pijlen komen uit de wegwijzer (wayfinding.js); de catalogus geeft vorm en kleuren.
// In Nederland is de bewegwijzering blauw met witte letters, langs de autosnelweg en daarbuiten; wijkwegwijzers zijn wit
// met zwart, de fietsbewegwijzering wit met rode letters. Groen is alleen het E-wegnummer.
function kSeries() {
  const k = (id, name, bg, ink, w, h) => B({ id, series: 'K', name, shape: 'rect', w, h, bg, rim: ink, rimW: 1, ink, text: 'board', g: [] });
  return [
    k('K1', 'Beslissingswegwijzer langs een autosnelweg (portaal)', blue, wh, 4500, 2500),
    k('K2', 'Voorwegwijzer langs een autosnelweg', blue, wh, 4500, 3000),
    k('K3', 'Verzorgingsplaats of parkeerplaats langs de autosnelweg', blue, wh, 3000, 2000),
    k('K4', 'Rijstrookwegwijzer (portaal, pijl per rijstrook)', blue, wh, 6000, 2500),
    k('K6', 'Voorwegwijzer langs een weg die geen autosnelweg is', blue, wh, 2400, 2000),
    k('K7', 'Beslissingswegwijzer (handwijzer)', blue, wh, 1800, 400),
    k('K7-bevestiging', 'Bevestigingsbord met afstanden na het kruispunt', blue, wh, 1600, 900),
    k('K10', 'Voorwegwijzer binnen de bebouwde kom', blue, wh, 1600, 1200),
    k('K11', 'Voorsorteren op een weg die geen autosnelweg is', blue, wh, 2400, 1400),
    k('K12', 'Wijkwegwijzer met wijknamen', wh, bk, 1200, 300),
    k('K14', 'Route voor gevaarlijke stoffen', RVV.orange, bk, 800, 400),
    k('K-fiets', 'Fietswegwijzer (wit met rode letters)', wh, red, 1000, 250),
    k('K-plattegrond', 'Voorwegwijzer met plattegrond van de rotonde', blue, wh, 2400, 2400),
  ];
}

function lSeries() {
  const sq = (id, name, g, bg = blue) => B({ id, series: 'L', name, shape: 'rect', w: 600, h: 600, bg, rim: wh, rimW: 2.5, g });
  const tall = (id, name, g) => B({ id, series: 'L', name, shape: 'rect', w: 600, h: 900, bg: blue, rim: wh, rimW: 2, g });
  const lanes = (n, mark) => { const g = []; for (let i = 0; i < n; i++) g.push(['f', wh, arrowPath(30 + i * (40 / Math.max(1, n - 1)), 125, 70, 7, mark && mark[i] !== undefined ? mark[i] : 0, 2)]); return g; };
  const txt = (id, name, lines, bg = wh, ink = bk) => B({ id, series: 'L', name, shape: 'rect', w: 900, h: 600, bg, rim: ink, rimW: 1.5, g: lines.map((t, i) => ['t', ink, t, 50, 66.7 / (lines.length + 1) * (i + 1), 13, 'b', 'm']) });
  const fietsstraat = (id, name, endSign) => B({ id, series: 'L', name, shape: 'rect', w: 600, h: 900, bg: red, rim: null,
    g: [['f', wh, R(6, 6, 88, 138)], ['t', red, 'fietsstraat', 50, 30, 15, 'b', 'm'], ...glyph('bike', 50, 72, 40, red), ['t', bk, 'auto te gast', 50, 118, 12, 'b', 'm'], ...(endSign ? [['f', bk, bar(12, 136, 88, 14, 4)]] : [])] });
  return [
    sq('L1', 'Hoogte van een onderdoorgang', [['f', wh, R(18, 26, 64, 8)], ['f', wh, P([[50, 38], [44, 46], [56, 46]])], ['f', wh, P([[50, 82], [44, 74], [56, 74]])], ['t', wh, '3,8 m', 50, 62, 18, 'b', 'm']]),
    sq('L2', 'Voetgangersoversteekplaats', [['f', wh, P([[50, 14], [86, 80], [14, 80]])], ...glyph('ped', 50, 58, 34, bk), ['f', bk, R(30, 72, 40, 3)]]),
    sq('L3', 'Bus- of tramhalte', glyph('bus', 50, 52, 56, wh)),
    tall('L4', 'Doorgaande rijstroken met splitsing en voorsorteren', lanes(3, [-20, 0, 0])),
    tall('L5', 'Doorgaande rijstroken, einde rijstrook', lanes(3, [0, 0, -20])),
    tall('L6', 'Doorgaande rijstroken met splitsing', lanes(3, [0, 0, 20])),
    tall('L7', 'Doorgaande rijstroken', lanes(3)),
    sq('L8', 'Doodlopende weg', [['f', wh, R(42, 30, 16, 52)], ['f', red, R(26, 18, 48, 14)]]),
    sq('L9', 'Vooraanduiding doodlopende weg', [['f', wh, R(42, 50, 16, 34)], ['f', wh, R(18, 34, 64, 16)], ['f', red, R(18, 34, 14, 16)]]),
    sq('L13', 'Verkeerstunnel', [['f', wh, P([[18, 82], [18, 44], [50, 22], [82, 44], [82, 82], [70, 82], [70, 48], [50, 34], [30, 48], [30, 82]])], ...glyph('car', 50, 72, 26, wh)]),
    sq('L14', 'Vluchthaven', [['t', wh, 'SOS', 50, 52, 26, 'b', 'm']]),
    sq('L16', 'Noodtelefoon', glyph('phone', 50, 52, 54, wh)),
    sq('L17', 'Brandblusapparaat', [['f', red, R(38, 30, 24, 50)], ['f', red, R(34, 22, 16, 8)]]),
    sq('L19', 'Dichtstbijzijnde nooduitgang', [['t', wh, 'UITGANG', 50, 34, 14, 'b', 'm'], ['f', wh, arrowPath(20, 62, 56, 8, 90, 2)], ['t', wh, '150 m', 50, 84, 12, 'b', 'm']], RVV.green),
    sq('L20', 'Uitwijkplaats rechts', [['f', wh, R(30, 18, 16, 64)], ['f', wh, R(46, 36, 24, 28)]]),
    sq('L21', 'Uitwijkplaats links', [['f', wh, R(54, 18, 16, 64)], ['f', wh, R(30, 36, 24, 28)]]),
    txt('L202', 'Ontsteek uw lichten', ['ontsteek', 'uw lichten']),
    txt('L215', 'Snelheidscontrole', ['snelheids-', 'controle']),
    txt('L217', 'Trajectcontrole', ['traject-', 'controle']),
    txt('L-1-auto-per-groen', 'Toeritdosering: 1 auto per groen', ['1 auto', 'per groen']),
    txt('L-tankstation', 'Tankstation (verzorgingsplaats)', ['tankstation'], blue, wh),
    fietsstraat('L1002-A', 'Fietsstraat, auto te gast', false),
    fietsstraat('L1002-B', 'Einde fietsstraat', true),
  ];
}

// Onderborden: wit met zwarte rand en tekst of pijlen
function obSeries() {
  const ob = (id, name, g, h = 300) => B({ id, series: 'OB', name, shape: 'rect', w: 600, h, bg: wh, rim: bk, rimW: 2, g });
  const t = (s, size = 16) => ['t', bk, s, 50, 26, size, 'b', 'm'];
  return [
    ob('OB-afstand-100', 'Onderbord: afstand 100 m', [t('100 m', 20)]),
    ob('OB-afstand-200', 'Onderbord: afstand 200 m', [t('200 m', 20)]),
    ob('OB-over', 'Onderbord: over een lengte van', [['f', bk, arrowPath(26, 44, 36, 4, 0, 2.5)], ['f', bk, arrowPath(26, 6, 36, 4, 180, 2.5)], ['t', bk, '300 m', 66, 26, 14, 'b', 'm']]),
    ob('OB-pijl-links', 'Onderbord: geldt naar links', [['f', bk, arrowPath(80, 25, 60, 6, -90, 2)]]),
    ob('OB-pijl-rechts', 'Onderbord: geldt naar rechts', [['f', bk, arrowPath(20, 25, 60, 6, 90, 2)]]),
    ob('OB-pijl-beide', 'Onderbord: geldt naar beide kanten', [['f', bk, arrowPath(50, 25, 34, 6, -90, 2)], ['f', bk, arrowPath(50, 25, 34, 6, 90, 2)]]),
    ob('OB-tijden', 'Onderbord: tijden', [t('7-19 h', 18)]),
    ob('OB-uitgezonderd-fiets', 'Onderbord: uitgezonderd fietsers', [['t', bk, 'uitgezonderd', 36, 26, 11, 'b', 'm'], ...glyph('bike', 80, 26, 22, bk)]),
    ob('OB-uitgezonderd-bus', 'Onderbord: uitgezonderd lijnbussen', [['t', bk, 'uitgezonderd', 36, 26, 11, 'b', 'm'], ...glyph('bus', 80, 26, 22, bk)]),
    ob('OB-uitgezonderd-vergunning', 'Onderbord: uitgezonderd vergunninghouders', [t('uitgezonderd vergunninghouders', 8)]),
    ob('OB-voorrangsweg-links', 'Onderbord: afbuigende voorrangsweg naar links', [['f', bk, bar(50, 76, 50, 42, 8)], ['f', bk, bar(54, 42, 18, 42, 8)], ['f', bk, bar(50, 42, 50, 10, 3)], ['f', bk, bar(50, 42, 82, 42, 3)]], 500),
    ob('OB-voorrangsweg-rechts', 'Onderbord: afbuigende voorrangsweg naar rechts', [['f', bk, bar(50, 76, 50, 42, 8)], ['f', bk, bar(46, 42, 82, 42, 8)], ['f', bk, bar(50, 42, 50, 10, 3)], ['f', bk, bar(50, 42, 18, 42, 3)]], 500),
    ob('OB-fietsers-twee-richtingen', 'Onderbord: fietsers uit twee richtingen', [...glyph('bike', 30, 26, 24, bk), ['f', bk, arrowPath(66, 25, 24, 4, -90, 2)], ['f', bk, arrowPath(66, 25, 24, 4, 90, 2)]]),
    ob('OB-zone', 'Onderbord: zone', [t('ZONE', 20)]),
  ];
}

// De spoorwegtekens: het Andreaskruis (een en meer sporen) en de aftelbakens (3, 2, 1 rode banen) voor een overweg
function railSeries() {
  const arms = (two) => {
    const g = [['f', red, bar(8, 8, 92, 92, 18)], ['f', red, bar(8, 92, 92, 8, 18)], ['f', wh, bar(11, 11, 89, 89, 12)], ['f', wh, bar(11, 89, 89, 11, 12)]];
    if (two) g.push(['f', red, bar(28, 106, 72, 106, 14)], ['f', wh, bar(31, 106, 69, 106, 8)]);
    return g;
  };
  const baken = (n) => { const g = []; for (let i = 0; i < n; i++) g.push(['f', red, P([[0, 300 - i * 90], [100, 250 - i * 90], [100, 280 - i * 90], [0, 330 - i * 90]])]); return g; };
  return [
    B({ id: 'SPOOR-andreas', series: 'SPOOR', name: 'Andreaskruis, overweg met één spoor', shape: 'andreas', w: 1200, h: 1200, bg: null, g: arms(false) }),
    B({ id: 'SPOOR-andreas-2', series: 'SPOOR', name: 'Andreaskruis, overweg met meer sporen', shape: 'andreas', w: 1200, h: 1400, bg: null, g: arms(true) }),
    ...[3, 2, 1].map((n) => B({ id: 'SPOOR-baken-' + n, series: 'SPOOR', name: `Aftelbaken ${n} voor een overweg`, shape: 'rect', w: 400, h: 1400, bg: wh, rim: red, rimW: 1, g: baken(n) })),
  ];
}

// Wegnummers en de borden langs de autosnelweg: wegnummerschild A (rood, wit), N (geel, zwart), E (groen, wit), afritnummer,
// knooppunt, hectometerpaaltje, kilometerbord, matrixbeelden (MSI), het tekstbord (DRIP) en het fietsknooppunt.
function roadSeries() {
  const shield = (id, name, bg, ink, txt) => B({ id, series: 'NUM', name, shape: 'rect', w: 600, h: 400, bg, rim: ink === bk ? bk : wh, rimW: 2, text: 'ref', ink, g: [['t', ink, txt, 50, 34, 30, 'b', 'm']] });
  const msi = (id, name, g) => B({ id, series: 'MSI', name, shape: 'rect', w: 1000, h: 1000, bg: RVV.led, rim: '#2a2d30', rimW: 3, g });
  const ring = (v) => [['s', RVV.ledr, 6, 'M14 50a36 36 0 1 0 72 0a36 36 0 1 0 -72 0'], ['t', RVV.ledw, String(v), 50, 52, v >= 100 ? 30 : 36, 'b', 'm']];
  return [
    shield('NUM-A', 'Wegnummer autosnelweg (A)', red, wh, 'A7'),
    shield('NUM-N', 'Wegnummer niet-autosnelweg (N)', ye, bk, 'N46'),
    shield('NUM-E', 'Europees wegnummer (E)', RVV.green, wh, 'E22'),
    B({ id: 'NUM-afrit', series: 'NUM', name: 'Afritnummer', shape: 'rect', w: 500, h: 400, bg: wh, rim: bk, rimW: 2, text: 'ref', ink: bk, g: [['t', bk, '36', 50, 40, 40, 'b', 'm']] }),
    B({ id: 'NUM-knooppunt', series: 'NUM', name: 'Knooppuntnaam', shape: 'rect', w: 2000, h: 400, bg: blue, rim: wh, rimW: 1, text: 'board', ink: wh, g: [] }),
    B({ id: 'HECTO', series: 'NUM', name: 'Hectometerpaaltje (wegnummer en hectometer)', shape: 'post', w: 200, h: 400, bg: RVV.green, rim: null, text: 'ref', ink: wh, g: [['f', red, R(14, 10, 72, 50)], ['t', wh, 'A7', 50, 36, 30, 'b', 'm'], ['t', wh, '183,4', 50, 120, 30, 'b', 'm']] }),
    B({ id: 'KM-bord', series: 'NUM', name: 'Kilometerbord in de berm (wegnummer en kilometer)', shape: 'rect', w: 800, h: 600, bg: wh, rim: bk, rimW: 1.5, text: 'ref', ink: bk, g: [['f', red, R(14, 10, 72, 26)], ['t', wh, 'A7', 50, 23, 18, 'b', 'm'], ['t', bk, '183', 50, 54, 22, 'b', 'm']] }),
    B({ id: 'FIETS-knooppunt', series: 'NUM', name: 'Fietsknooppunt (nummer uit de kaartdata)', shape: 'rect', w: 300, h: 300, bg: wh, rim: RVV.green, rimW: 4, text: 'ref', ink: RVV.green, g: [['f', RVV.green, C(50, 42, 30)], ['f', wh, C(50, 42, 25)], ['t', RVV.green, '42', 50, 44, 26, 'b', 'm'], ['f', red, R(10, 80, 80, 8)]] }),
    ...[50, 60, 70, 80, 90, 100, 120].map((v) => msi('MSI-' + v, `Matrixbord: maximumsnelheid ${v} km/h`, ring(v))),
    msi('MSI-kruis', 'Matrixbord: rood kruis (rijstrook gesloten)', [['f', RVV.ledr, bar(22, 22, 78, 78, 9)], ['f', RVV.ledr, bar(22, 78, 78, 22, 9)]]),
    msi('MSI-pijl-links', 'Matrixbord: schuine pijl naar links omlaag (strook verlaten)', [['f', RVV.ledw, arrowPath(70, 30, 52, 8, -135, 2)]]),
    msi('MSI-pijl-rechts', 'Matrixbord: schuine pijl naar rechts omlaag (strook verlaten)', [['f', RVV.ledw, arrowPath(30, 30, 52, 8, 135, 2)]]),
    msi('MSI-open', 'Matrixbord: groene pijl omlaag (rijstrook open)', [['f', RVV.green, arrowPath(50, 24, 56, 9, 180, 2.2)]]),
    msi('MSI-einde', 'Matrixbord: einde snelheidsbeperking', endBars(RVV.ledw)),
    msi('MSI-leeg', 'Matrixbord: leeg (systeem uit of niets aan de hand)', []),
    B({ id: 'DRIP', series: 'MSI', name: 'Route-informatiepaneel met wisselende tekst (tekstbord)', shape: 'rect', w: 4000, h: 1600, bg: RVV.led, rim: '#2a2d30', rimW: 1, text: 'board', ink: '#ffcc33', g: [] }),
  ];
}

export const SIGNS = [...aSeries(), ...bSeries(), ...cSeries(), ...dSeries(), ...eSeries(), ...fSeries(), ...gSeries(), ...hSeries(), ...jSeries(), ...kSeries(), ...lSeries(), ...obSeries(), ...railSeries(), ...roadSeries()];
export const SIGN_INDEX = new Map(SIGNS.map((s, i) => [s.id, i]));
export const signById = (id) => SIGNS[SIGN_INDEX.get(id)] || null;
export const SERIES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'OB', 'SPOOR', 'NUM', 'MSI'];

// De kleur van het bord op afstand (de LOD: een effen vlak in de hoofdkleur)
export function farColour(s) {
  if (s.shape === 'andreas') return RVV.red;
  if (s.bg === RVV.white && s.rim && s.rimW >= 3) return s.rim === RVV.grey ? RVV.white : s.rim;
  return s.bg || RVV.white;
}

// Het bord bij een limiet (A1), of null als er voor die waarde geen bord bestaat
export const SPEED_VALUES = SPEEDS;
export const speedSignId = (kmh) => (SPEEDS.includes(kmh) ? 'A1-' + kmh : null);
