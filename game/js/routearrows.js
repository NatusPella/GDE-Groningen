// Routepijlen bij afslagen (G41, besluit eigenaar 11-12): waar de route vóór je afslaat, en welke kant op. Puur: de routepunten
// erin (routing.js getRouteAhead, vanaf de speler), de afslagen eruit; scene3d/routearrows3d.js zet er kleine low-poly pijlen neer.
// Dezelfde afslagregel als de GPS-kaart (hudgps.js nextTurn), zodat pijl en "Over 200 m rechtsaf" altijd dezelfde bocht bedoelen.
// Samen spelen: lokaal, ieder ziet de pijlen van zijn eigen route. Test: scripts/routearrows_test.mjs.
import { nextTurn } from './hudgps.js';

export const ARROW_AHEAD_M = 160;  // pijlen voor afslagen tot zo ver vooruit
export const ARROW_MAX = 2;        // hoogstens zoveel tegelijk (de volgende en die erna)
export const ARROW_NEAR_M = 4;     // vlak voor de bocht verdwijnt de pijl: je ziet de bocht dan zelf
export const ARROW_BACK_M = 4;     // de pijl staat zoveel meter na het hoekpunt, op de weg waar je in moet
export const ARROW_HEIGHT_M = 1.7; // en zweeft zo hoog: boven auto's, onder lantaarns

// pts: [[x, y], ...] vanaf de speler. Geeft [{ x, y, heading, side, dist }] (heading: de richting na de bocht, atan2 in wereld-xy).
export function turnsAhead(pts, maxAhead = ARROW_AHEAD_M, max = ARROW_MAX) {
  const out = [];
  if (!Array.isArray(pts) || pts.length < 3) return out;
  // afstand langs de route tot elk punt, om na een bocht verder te zoeken
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let from = 0, base = 0, rest = pts;
  for (let guard = 0; guard < max * 3 && out.length < max; guard++) {
    const t = nextTurn(rest, maxAhead - base);
    if (!t) break;
    const dist = base + t.dist;
    if (dist > maxAhead) break;
    const heading = Math.atan2(t.after[1] - t.y, t.after[0] - t.x);
    if (!Number.isFinite(heading) || !Number.isFinite(t.x) || !Number.isFinite(t.y)) break;
    if (dist >= ARROW_NEAR_M) {
      out.push({ x: t.x + Math.cos(heading) * ARROW_BACK_M, y: t.y + Math.sin(heading) * ARROW_BACK_M, heading, side: t.side, dist });
    }
    // verder zoeken vanaf de bocht: het eerste routepunt voorbij het hoekpunt
    let k = from;
    while (k < pts.length && cum[k] <= dist + 0.5) k++;
    if (k >= pts.length - 1) break;
    from = k;
    base = dist;
    rest = [[t.x, t.y], ...pts.slice(k)];
  }
  return out;
}

// Een sleutel die alleen verandert als er een andere bocht in beeld komt (niet bij elke meter die je rijdt): de 3D-kant bouwt dan niets.
export const arrowsKey = (arrows) => arrows.map((a) => `${Math.round(a.x)}:${Math.round(a.y)}:${a.side}`).join('|');
