// De vaste plek van een reisscène (regie H1 tot H3, #1406). Een reisstap speelt zijn scène waar de speler staat zodra hij binnen
// `r` van het doel komt; die plek was willekeurig (een weiland, een steeg, tegen een muur). Een spec met `place` zegt waar de scène
// echt staat: op de weg of het plein, op de echte kaart gecontroleerd (scripts/regie_plekken_test.mjs), met een kijkpunt waar het
// decor ligt. De scène staat daar ook als de speler 200 m verderop komt aanrijden; de cutscene-warmloper laadt de plek onder zwart.
//   place: { at: [lat, lon] | xy: [x, y],  look: [lat, lon] | lookXY: [x, y] }
// Puur (geen three, geen wereld): de wereld zoekt zelf de dichtstbijzijnde vrije grond (missionstory.js freeSpot, fit van de spec).
// Samen spelen: de plek hangt alleen van de spec af; een gast die de scène lokaal naspeelt ziet dezelfde plek.
import { wgsToWorld } from './rdnew.js';

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const pair = (p) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]);

// { at: {x, y}, lookTo: {x, y} | null } in wereldmeters, of null als de spec geen (geldige) plek heeft.
export function scenePlace(spec) {
  const pl = spec && spec.place;
  if (!pl) return null;
  let at = null, look = null;
  if (pair(pl.at)) { const [x, y] = wgsToWorld(pl.at[0], pl.at[1]); at = { x, y }; } else if (pair(pl.xy)) at = { x: pl.xy[0], y: pl.xy[1] };
  if (pair(pl.look)) { const [x, y] = wgsToWorld(pl.look[0], pl.look[1]); look = { x, y }; } else if (pair(pl.lookXY)) look = { x: pl.lookXY[0], y: pl.lookXY[1] };
  return at ? { at, lookTo: look } : null;
}
