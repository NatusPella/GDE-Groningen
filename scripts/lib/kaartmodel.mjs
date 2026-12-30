// Het kaartmodel voor de drukte-meting (playtest 19-12, docs/KAART-ONTWERP.md): wat de kaart op een scherm van 1920 x 1080 zou
// tekenen, uit de echte wereld-data die in git staat (game/grenzen.json, horecazaken.json, facilities.json, shopplaces.json,
// menuplekken.js). Twee regelsets: 'oud' benadert de kaart van vóór deze ronde (de zoomregels van worldplaces.js en mapstyle.js,
// pins tot poiRules().maxPins, alle wijknamen onder zoom 6), 'nieuw' volgt maptiers.js en activitytypes.js. Puur en deterministisch.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { MENU_PLEKKEN } from '../../game/js/menuplekken.js';
import { TIERS, tierIndex, selectElements, inkCoverage, shortLabel, overlap } from '../../game/js/maptiers.js';
import { typeVisible, TYPE_BY_ID } from '../../game/js/activitytypes.js';
import { poiRules } from '../../game/js/mapdeclutter.js';
import { ICON_MIN_ZOOM } from '../../game/js/mapstyle.js';
import { gameFile } from './gamedata.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const J = (f) => JSON.parse(fs.readFileSync(gameFile(f), 'utf8'));

export const SCREEN = { w: 1920, h: 1080 };
// De kaartzoom: 1 = de stad in beeld. Op een scherm van 1920 breed is dat ongeveer 0,1 px per meter (de stad met zijn rand is
// zo'n 17 km breed); de schaal volgt lineair met de zoom.
export const PX_PER_M_AT_1 = 0.1;

// De representatieve schermen: vijf niveaus op vier plekken (stad, een havenstad, het oosten, de kust).
export const PLEKKEN = Object.freeze([
  { id: 'stad', naam: 'Groningen-centrum', x: 0, y: 0 },
  { id: 'delfzijl', naam: 'Delfzijl', ...xy(53.33, 6.92) },
  { id: 'oosten', naam: 'Stadskanaal', ...xy(52.99, 6.95) },
  { id: 'kust', naam: 'Lauwersoog', ...xy(53.40, 6.21) },
]);
export const ZOOMS = Object.freeze({ provincie: 0.22, regio: 0.6, stad: 1.4, wijk: 2.8, straat: 6 });
function xy(lat, lon) { const [x, y] = wgsToWorld(lat, lon); return { x, y }; }

let DATA = null;
// De plekken en namen, één keer ingelezen.
export function loadData() {
  if (DATA) return DATA;
  const g = J('grenzen.json');
  const horeca = J('horecazaken.json').zaken.map((z) => ({ x: z[0], y: z[1], kind: z[2] === 3 ? 'shop-kapper' : 'horeca' }));
  const fac = J('facilities.json');
  const FAC_KIND = {
    fuel: 'garage', car_repair: 'garage', car: 'garage', tyres: 'garage', carwash: 'garage', car_parts: 'garage',
    hospital: 'hospital', doctors: 'hospital', pharmacy: 'hospital', police: 'politiebureau', ambulance: 'hospital', fire: 'politiebureau',
    busstation: 'station', supermarket: 'shop-super', convenience: 'shop-super', bakery: 'shop-bakker', butcher: 'shop-slager', clothes: 'shop-kleding',
    shoes: 'shop-kleding', bicycle: 'shop-fietsen', bicycle_rental: 'shop-fietsen', variety_store: 'shop-super', newsagent: 'shop-krant', kiosk: 'shop-krant',
    hairdresser: 'shop-kapper', pawnbroker: 'shop-pandjes', second_hand: 'shop-super', furniture: 'shop-super', outdoor: 'shop-super', paint: 'shop-super',
  };
  const facilities = [];
  for (const r of fac.f) {
    const k = FAC_KIND[fac.kinds[r[0]]];
    if (!k || !Number.isFinite(r[1])) continue;
    const [x, y] = wgsToWorld(r[1], r[2]);
    facilities.push({ x, y, kind: k });
  }
  const shops = [];
  const sp = J('shopplaces.json');
  for (const rows of Object.values(sp.tiles)) for (const r of rows) { const [x, y] = wgsToWorld(r[0], r[1]); shops.push({ x, y, kind: 'shop-kleding' }); }
  // het verhaal, de bijbanen, minigames en uitkijkpunten: de vaste menuplekken als stand-in (één per plek, deterministisch)
  const special = MENU_PLEKKEN.map((p, i) => ({ x: p.x, y: p.y, kind: ['missionIdle', 'sj-taxi', 'padel', 'uitkijkpunt', 'station', 'home', 'streekuitdaging'][i % 7] }));
  // namen: steden, dorpen en gehuchten uit de woonplaatsen (grootte uit het aantal horecazaken in de buurt), de wijken
  const near = (c, r) => horeca.reduce((n, h) => n + (Math.abs(h.x - c[0]) < r && Math.abs(h.y - c[1]) < r ? 1 : 0), 0);
  const places = g.woonplaatsen.map((w) => { const n = near(w.c, 1500); return { name: w.naam, x: w.c[0], y: w.c[1], kind: w.naam === 'Groningen' ? 'city' : n >= 25 ? 'town' : n >= 3 ? 'village' : 'hamlet', pop: n }; });
  const wijken = g.wijken.map((w) => ({ name: w.naam, x: w.c[0], y: w.c[1] }));
  const prov = { name: g.provincie.naam || 'Groningen', x: g.provincie.c[0], y: g.provincie.c[1] };
  const buurten = g.buurten.map((w) => ({ name: w.naam, x: w.c[0], y: w.c[1] }));
  // grenslijnen: de ringen zijn verschillen (eerste punt absoluut)
  const rings = (gb) => (gb.p || []).map((poly) => { const r = poly[0], out = []; let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; out.push([x, y]); } return out; });
  const wijkGrenzen = g.wijken.flatMap(rings), gemeenteGrenzen = (g.gemeenten || []).flatMap(rings), provGrens = rings(g.provincie);
  DATA = { pois: [...horeca, ...facilities, ...shops, ...special], places, wijken, buurten, prov, wijkGrenzen, gemeenteGrenzen, provGrens };
  return DATA;
}

// De doos van een tekst (benadering van de kaartletter: 0,56 em per teken, met een halo van 2 px).
const textBox = (sx, sy, text, px) => { const w = text.length * px * 0.56 + 4; return [sx - w / 2, sy - px / 2 - 2, sx + w / 2, sy + px / 2 + 2]; };
const pinBox = (sx, sy, r = 9) => [sx - r, sy - r, sx + r, sy + r];

// Wat een scherm toont. mode 'oud' of 'nieuw'; opts: { alleenBelangrijk (nieuw, standaard true), fog: (x, y) => verborgen }.
export function screenModel(center, zoom, mode = 'nieuw', opts = {}) {
  const d = loadData();
  const s = PX_PER_M_AT_1 * zoom;
  const { w, h } = SCREEN;
  const toS = (x, y) => [w / 2 + (x - center.x) * s, h / 2 + (y - center.y) * s];
  const inView = (sx, sy, m = 0) => sx > -m && sy > -m && sx < w + m && sy < h + m;
  const fog = opts.fog || (() => false);
  const tier = TIERS[tierIndex(zoom)];
  const cands = [];
  // de speler en het doel: altijd, tellen niet mee
  cands.push({ id: 'speler', soort: 'pin', prio: 1000, box: pinBox(w / 2, h / 2), altijd: true, px: 0 });
  if (mode === 'oud') return oldModel(d, zoom, toS, inView, cands);
  const L = tier.labels, [big, mid, small] = tier.px;
  const label = (id, text, x, y, px, prio) => {
    if (fog(x, y)) return;
    const [sx, sy] = toS(x, y);
    if (!inView(sx, sy, -10)) return;
    const t = shortLabel(text);
    cands.push({ id, soort: 'label', prio, box: textBox(sx, sy, t, px), px, text: t });
  };
  if (L.provincie) label('prov', d.prov.name.toUpperCase(), d.prov.x, d.prov.y, big, 900);
  for (const p of d.places) {
    if (p.kind === 'city' && L.steden) label('p:' + p.name, p.name.toUpperCase(), p.x, p.y, big, 800);
    else if (p.kind === 'town' && L.steden) label('p:' + p.name, p.name.toUpperCase(), p.x, p.y, mid, 600 + p.pop);
    else if (p.kind === 'village' && L.dorpen) label('p:' + p.name, p.name, p.x, p.y, mid, 300 + p.pop);
    else if (p.kind === 'hamlet' && L.gehuchten) label('p:' + p.name, p.name, p.x, p.y, small, 120);
  }
  if (L.wijken) for (const q of d.wijken) label('w:' + q.name, q.name, q.x, q.y, small, 250);
  if (L.straten) for (const q of d.buurten) label('b:' + q.name, q.name, q.x, q.y, small, 150);
  // de basis: alleen de provinciegrens, dun en alleen op ontdekt gebied (geen wijk- of gemeentegrenzen)
  const lijnen = lineBoxes(d.provGrens, toS, 1, fog);
  for (const p of d.pois) {
    const type = activityKind(p.kind);
    if (!typeVisible(type, { alleenBelangrijk: opts.alleenBelangrijk !== false, tier: tierIndex(zoom) })) continue;
    if (fog(p.x, p.y) && type !== 'verhaal') continue;
    const [sx, sy] = toS(p.x, p.y);
    if (!inView(sx, sy, -10)) continue;
    const prio = { verhaal: 700, huis: 600, reispunt: 550, verzamel: 500, bijbaan: 450, zijverhaal: 440, garage: 300, dienst: 300, minigame: 260, wedstrijd: 250, winkel: 200, horeca: 100, livebus: 90 }[type] || 50;
    cands.push({ id: p.kind + ':' + Math.round(p.x) + ',' + Math.round(p.y), soort: 'pin', prio, box: pinBox(sx, sy), px: 0, type });
  }
  return [...selectElements(cands, tier), ...lijnen];
}
const activityKind = (kind) => {
  if (kind === 'missionIdle') return 'verhaal';
  if (kind === 'sj-taxi') return 'bijbaan';
  if (kind === 'padel') return 'minigame';
  if (kind === 'streekuitdaging') return 'wedstrijd';
  if (kind === 'uitkijkpunt') return 'verzamel';
  if (kind === 'station') return 'reispunt';
  if (kind === 'home') return 'huis';
  if (kind === 'horeca') return 'horeca';
  if (kind === 'garage') return 'garage';
  if (kind === 'hospital' || kind === 'politiebureau') return 'dienst';
  return TYPE_BY_ID.winkel.id;
};

// De oude regels (benadering): namen volgens hun eigen zoom (worldplaces.js LABEL), wijknamen onder zoom 6, pins per categorie
// vanaf ICON_MIN_ZOOM tot poiRules().maxPins, horeca vanaf zoom 6; alleen botsing, geen budget.
function oldModel(d, zoom, toS, inView, cands) {
  const LBL = { city: 0, town: 0, village: 0.8, hamlet: 2.4 };
  // de oude basis: de grenzen van gemeenten en wijken en de provinciegrens, overal (ook in onbekend gebied)
  const out = [...cands, ...lineBoxes([...d.provGrens, ...d.gemeenteGrenzen, ...d.wijkGrenzen], toS, 1.5)];
  const taken = cands.map((c) => c.box);
  const put = (c) => { if (taken.some((o) => overlap(o, c.box))) return false; taken.push(c.box); out.push(c); return true; };
  // regionamen (Friesland, Drenthe, Duitsland, de zeeën) ver uitgezoomd: vier grote namen langs de randen
  if (zoom < 6) for (const [i, nm] of ['F R I E S L A N D', 'D R E N T H E', 'D U I T S L A N D', 'W A D D E N Z E E'].entries()) { const sx = [140, 960, 1780, 960][i], sy = [540, 1020, 540, 60][i]; put({ id: 'r' + i, soort: 'label', prio: 0, box: textBox(sx, sy, nm, 28), px: 28 }); }
  for (const p of [...d.places].sort((a, b) => b.pop - a.pop)) {
    if (zoom < LBL[p.kind]) continue;
    const [sx, sy] = toS(p.x, p.y);
    if (!inView(sx, sy, -10)) continue;
    const px = p.kind === 'city' || p.kind === 'town' ? 16 : zoom < 2 ? 12 : 14;
    put({ id: 'p', soort: 'label', prio: 0, box: textBox(sx, sy, p.name.toUpperCase(), px), px });
  }
  if (zoom < 6) for (const q of d.wijken) { const [sx, sy] = toS(q.x, q.y); if (inView(sx, sy, -10)) put({ id: 'w', soort: 'label', prio: 0, box: textBox(sx, sy, q.name.toUpperCase(), zoom < 2 ? 12 : 15), px: 12 }); }
  const cat = (k) => (k === 'horeca' ? 'horeca' : k === 'garage' ? 'garage' : k === 'hospital' ? 'zorg' : k === 'politiebureau' ? 'politiebureau' : k === 'station' ? 'station' : k === 'home' ? 'home' : k === 'missionIdle' ? 'mission' : k === 'sj-taxi' ? 'job' : k === 'padel' || k === 'streekuitdaging' ? 'fun' : k === 'uitkijkpunt' ? 'ommeland' : 'shop');
  let pins = 0;
  const max = poiRules(zoom).maxPins;
  for (const p of d.pois) {
    if (pins >= max) break;
    if (zoom < ICON_MIN_ZOOM[cat(p.kind)]) continue;
    const [sx, sy] = toS(p.x, p.y);
    if (!inView(sx, sy, -10)) continue;
    if (put({ id: 'pin', soort: 'pin', prio: 0, box: pinBox(sx, sy, 8), px: 0 })) pins++;
  }
  return out;
}

// Lijnen als dozen van een paar px langs hun lengte (stappen van 6 px), alleen wat in beeld is; ze tellen als inkt maar niet als
// element (altijd: true, lijn: true).
function lineBoxes(rings, toS, half, fog = () => false) {
  const out = [];
  for (const r of rings) {
    for (let i = 1; i < r.length; i++) {
      const [ax, ay] = toS(r[i - 1][0], r[i - 1][1]), [bx, by] = toS(r[i][0], r[i][1]);
      if ((ax < 0 && bx < 0) || (ay < 0 && by < 0) || (ax > SCREEN.w && bx > SCREEN.w) || (ay > SCREEN.h && by > SCREEN.h)) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
      for (let k = 0; k <= n; k++) {
        const t = k / n, sx = ax + (bx - ax) * t, sy = ay + (by - ay) * t;
        if (fog(r[i - 1][0] + (r[i][0] - r[i - 1][0]) * t, r[i - 1][1] + (r[i][1] - r[i - 1][1]) * t)) continue;
        out.push({ id: 'lijn', soort: 'lijn', prio: 0, box: [sx - half, sy - half, sx + half, sy + half], altijd: true, lijn: true });
      }
    }
  }
  return out;
}

// De drukte van een gekozen lijst: inkt (0 tot 1) en het aantal elementen dat meetelt.
export function measure(sel) {
  const telt = sel.filter((c) => !c.altijd && !c.lijn);
  return { n: telt.length, labels: telt.filter((c) => c.soort === 'label').length, pins: telt.filter((c) => c.soort === 'pin').length, ink: inkCoverage(sel.map((c) => c.box), SCREEN.w, SCREEN.h) };
}
