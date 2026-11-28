// De vaste plek van een reisscène (regie H11 tot H16, #1404, #1406). Een reisstap speelt zijn scène waar de speler staat zodra hij binnen
// `r` van het doel komt, en dat was een willekeurige plek (een weiland, een steeg, tegen een muur). Een spec met `place` zegt waar de
// scène echt staat: op de weg of het plein, op de echte kaart gecontroleerd (scripts/h11h16_plekken_test.mjs).
//   place: { at: [lat, lon] | lat, lon,  heading }     een plek op de kaart; heading = kijkrichting in graden van het noorden, met de klok mee
//   place: { spot: 'tuinbankje', fallback: { ... } }    een plek die het spel zelf bepaalt (het tuinbankje van Beppe volgt de wegen en de grens);
//                                                        `spots` geeft { x, y, a } per naam; zonder die plek geldt `fallback`
// Puur (geen three, geen wereld): storyfun.js haalt de plekken van het spel op en geeft ze mee.
// Samen spelen: de plek hangt alleen van de spec en de wereld af; een gast die de scène lokaal naspeelt ziet dezelfde plek.
import { wgsToWorld } from './rdnew.js';

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

// de wereldhoek (rad, x naar het oosten, y naar het zuiden) bij een kompaskoers in graden
export const headingToFacing = (deg) => Math.atan2(-Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180));

function fromLatLon(pl) {
  const lat = Array.isArray(pl.at) ? pl.at[0] : pl.lat, lon = Array.isArray(pl.at) ? pl.at[1] : pl.lon;
  if (!isNum(lat) || !isNum(lon)) return null;
  const [x, y] = wgsToWorld(lat, lon);
  return { x, y, facing: isNum(pl.heading) ? headingToFacing(pl.heading) : null };
}

// { x, y, facing | null } in wereldmeters, of null als de spec geen (geldige) plek heeft.
export function scenePlace(spec, spots = {}) {
  const pl = spec && spec.place;
  if (!pl) return null;
  if (pl.spot) {
    const s = spots[pl.spot];
    if (s && isNum(s.x) && isNum(s.y)) return { x: s.x, y: s.y, facing: isNum(s.a) ? s.a : null };
    return pl.fallback ? fromLatLon(pl.fallback) : null;
  }
  return fromLatLon(pl);
}
