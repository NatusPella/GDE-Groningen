// P28 (robuustheidsaudit B1): één plaatsing die weet dat de tegels er misschien nog niet zijn.
//
// findOpenSpawn, escapeBuilding en openSpotNear (mapdata.js) kijken in de gebouw- en wegrasters, en die worden door de streaming
// gevuld. Staat het punt in een tegel die nog niet binnen is, dan heeft het geen gebouwen en is het dus "vrij": na een verre
// sprong, een lading of een reis stond de speler, een metgezel of een doel zo in een gevel of op een veld (#1506, #1444, #1430,
// #1514). story.js loste het op twee plekken zelf op (plaatsen, withTiles, opnieuw kijken); dit is dezelfde reparatie op één plek.
//
//   const spot = placeNear(map, x, y, { kind: 'spawn', radius: 80, settled: (nieuw, eerste) => ... });
//
// Geeft de voorlopige plek direct terug (zoals de kale aanroep) en, als de tegels er nog niet zijn, wacht daarna op de tegels
// rond het punt (withTiles, urgent), rekent opnieuw en roept `settled(nieuw, eerste)` aan als de plek dan anders blijkt.
// De aanroeper beslist in `settled` of dat nog van toepassing is (bijvoorbeeld herplaats(): alleen als het lichaam nog bij de
// eerste plek staat). Zonder `settled` is het gewoon de kale aanroep. Een kaart zonder tegelwinkel is altijd klaar.
import { tilesIn, withTiles } from './tileplace.js';
import { devWarn } from './devwarn.js';

export const SETTLE_RADIUS = 300;   // m rond het punt waarvan de tegels binnen moeten zijn
const MOVED_M = 0.3;                // een plek die minder verschuift telt als dezelfde

function vind(map, x, y, o) {
  if (o.kind === 'escape') { const [ex, ey] = map.escapeBuilding(x, y, o.margin); return { x: ex, y: ey, road: null }; }
  if (o.kind === 'open') { const s = map.openSpotNear(x, y, !!o.drivableOnly); return s ? { x: s.x, y: s.y, road: s.road || null } : { x, y, road: null }; }
  const radii = Array.isArray(o.radius) ? o.radius : [o.radius];
  for (const r of radii) {
    const s = map.findOpenSpawn(x, y, r, !!o.drivableOnly);
    if (s) return { x: s.x, y: s.y, road: s.road || null };
  }
  return { x, y, road: null };
}

export function placeNear(map, x, y, opts = {}) {
  const o = { kind: 'spawn', radius: 80, margin: undefined, drivableOnly: false, tileRadius: SETTLE_RADIUS, token: 'plaatsing', urgent: true, settled: null, ...opts };
  const first = vind(map, x, y, o);
  const klaar = !map || !map.store || tilesIn(map, [[x, y]], o.tileRadius);
  first.provisional = !klaar;
  first.settle = null;
  if (klaar || typeof o.settled !== 'function') return first;
  first.settle = withTiles(map, [[x, y]], () => {
    const next = vind(map, x, y, o);
    if (Math.hypot(next.x - first.x, next.y - first.y) > MOVED_M) o.settled(next, first);
  }, { radius: o.tileRadius, token: o.token, urgent: o.urgent }).catch((e) => { devWarn('placenear', e); });
  return first;
}

// De gebruikelijke `settled`: zet een lichaam (speler, metgezel, doel met x en y) op de nieuwe plek zolang het nog bij de eerste
// plek staat (het is niet intussen verplaatst door de speler of een volgende gebeurtenis). Een voertuig gaat mee.
export function herplaats(body, maxDrift = 8) {
  return (next, first) => {
    if (!body || Math.hypot(body.x - first.x, body.y - first.y) > maxDrift) return false;
    body.x = next.x; body.y = next.y;
    if (body.inVehicle) { body.inVehicle.x = next.x; body.inVehicle.y = next.y; body.inVehicle.speed = 0; }
    return true;
  };
}
