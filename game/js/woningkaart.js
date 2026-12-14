// De kaartlaag Woningen (#1409, golf 13): woningen te koop of te huur als markers op het kaartscherm, plus de woningen van de speler zelf.
// Puur: geen DOM, geen canvas, geen wereld, geen klok (scripts/woningkaart_test.mjs); mapview.js tekent wat dit teruggeeft (woningkaartdraw.js).
// Samen spelen: het aanbod volgt uit de OSM-id (iedere speler ziet dezelfde markers); "van jou" komt uit de EIGEN markt van de speler. Een medespeler
// krijgt hier geen marker: woningen zijn per speler (#429), er is geen hostrecht en niets wordt gedeeld.
import { bordRond } from './woningaanbod.js';
import { woningMarkers, kaartRijen } from './bezitwoningen.js';
import { readMarkt } from './woningmarkt.js';
import { euro } from './geldtekst.js';

export const KAART_STRAAL = 1800;   // meter rond het midden van het beeld
export const KAART_MAX = 60;        // hoogstens zoveel markers van het aanbod
export const MIN_SCALE = 0.06;      // px per meter: verder uitgezoomd is het een wolk, dan geen markers
export const STANDEN = {
  tekoop: { label: 'Te koop', letter: 'K' },
  tehuur: { label: 'Te huur', letter: 'H' },
  eigen: { label: 'Van jou', letter: 'W' },
  woon: { label: 'Hoofdwoning', letter: 'W' },
};

// De markers rond (x, y). rows: kaartRijen; st: de eigen markt; wijkVan(x, y) -> wijknaam. Eigen woningen krijgen stand eigen of woon en vervangen het aanbod van dezelfde id.
export function woningKaartMarkers({ rows = [], x = 0, y = 0, wijkVan = () => '', st = null, straal = KAART_STRAAL, max = KAART_MAX } = {}) {
  const markt = readMarkt(st);
  const eigen = new Map();
  for (const m of woningMarkers(markt)) eigen.set(String(m.id), { id: String(m.id), x: m.x, y: m.y, state: m.label === 'Hoofdwoning' ? 'woon' : 'eigen', label: m.label, sub: m.sub });
  const uit = [...eigen.values()];
  for (const o of bordRond(rows, x, y, { straal, max, wijkVan })) {
    if (eigen.has(String(o.id))) continue;
    uit.push({ id: String(o.id), x: o.x, y: o.y, state: o.modus === 'huur' ? 'tehuur' : 'tekoop', label: o.naam, sub: o.modus === 'huur' ? `${euro(o.huurPerDag)} per dag` : euro(o.prijs) });
  }
  return uit;
}

// Het beeld voor de kaart: alleen binnen rect ([x0, y0, x1, y1] in meters) en alleen ingezoomd. Geeft { mode: 'none'|'markers', markers }.
export function woningKaartView(markers, rect, scale) {
  if (!Array.isArray(markers) || !(scale >= MIN_SCALE) || !Array.isArray(rect)) return { mode: 'none', markers: [] };
  const [x0, y0, x1, y1] = rect, m = 40 / scale;
  return { mode: 'markers', markers: markers.filter((k) => k.x >= x0 - m && k.x <= x1 + m && k.y >= y0 - m && k.y <= y1 + m) };
}

// De cache voor mapview.js: de rijen worden maar opnieuw uit de kaart gelezen als het midden van het beeld meer dan 400 m is verschoven, de markers als de markt verandert.
// deps: { st(), wijkVan(map) }. get(rect, map) -> markers; een andere kaart (nieuw spel) leegt de cache. De sleutel van de markt is de opgeslagen vorm, zodat een koop of opzegging direct zichtbaar is.
export function woningKaartCache(deps) {
  let sleutelRijen = null, rows = [], sleutelMarkers = null, markers = [], laatsteMap = null;
  return {
    get(rect, map) {
      if (map !== laatsteMap) { laatsteMap = map; sleutelRijen = null; sleutelMarkers = null; }
      const cx = (rect[0] + rect[2]) / 2, cy = (rect[1] + rect[3]) / 2;
      const kx = Math.round(cx / 400), ky = Math.round(cy / 400);
      const kr = kx + ',' + ky;
      if (kr !== sleutelRijen) { rows = kaartRijen(map, kx * 400, ky * 400, KAART_STRAAL + 600, 1200); sleutelRijen = kr; sleutelMarkers = null; }
      const st = deps.st();
      const km = kr + '|' + JSON.stringify(readMarkt(st));
      if (km !== sleutelMarkers) { markers = woningKaartMarkers({ rows, x: kx * 400, y: ky * 400, wijkVan: deps.wijkVan(map), st }); sleutelMarkers = km; }
      return markers;
    },
  };
}
