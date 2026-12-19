// Gidslijn (#1633): een lichte lijn op de grond langs het midden van de rij die je nu moet rijden, zodat je recht blijft zonder naar de cellen te turen.
// Pure meetkunde, zonder THREE of klok: de aanroeper geeft de rijen van het veld (bietenrules.akkerRijen) en de plek en richting van het werkpunt.
// Per speler en alleen op het eigen scherm; het is beeld, een gast ziet de gidslijn van zijn eigen machine in zijn eigen spel.
import { rijPositie } from './bietenrules.js';

const GIDS_ZIJ = 4.5;        // m: verder dan dit van het midden van een rij toont de gids niets (je bent niet bij een rij)
const GIDS_ACHTER = 8;       // m voor het begin van de rij: de gids verschijnt al bij het aanrijden
const MIN_LEN = 3;                  // een stukje korter dan dit is geen gids meer (je bent aan het eind)

// rijen: [{ ax, ay, ux, uy, len }]. punt: { x, y }. hoek: de rijrichting van de machine (rad). Uitkomst of null:
// { rij, van: {x,y}, naar: {x,y}, across (m, rechts positief), fout (rad tussen jouw richting en de rij), lengte }.
export function gidsLijn(rijen, punt, hoek) {
  if (!Array.isArray(rijen) || !punt || !Number.isFinite(punt.x) || !Number.isFinite(punt.y)) return null;
  const hx = Math.cos(hoek || 0), hy = Math.sin(hoek || 0);
  let best = null;
  for (let i = 0; i < rijen.length; i++) {
    const r = rijen[i];
    if (hx * r.ux + hy * r.uy <= 0.3) continue;              // alleen de rijen die in jouw richting lopen
    const p = rijPositie(r, punt.x, punt.y);
    if (Math.abs(p.across) > GIDS_ZIJ || p.along < -GIDS_ACHTER || p.along > r.len - MIN_LEN) continue;
    if (!best || Math.abs(p.across) < Math.abs(best.p.across)) best = { i, r, p };
  }
  if (!best) return null;
  const { r, p } = best;
  const van = Math.max(0, p.along);
  const fout = Math.atan2(hx * r.uy - hy * r.ux, hx * r.ux + hy * r.uy);
  return {
    rij: best.i, across: p.across, fout, lengte: r.len - van,
    van: { x: r.ax + r.ux * van, y: r.ay + r.uy * van },
    naar: { x: r.ax + r.ux * r.len, y: r.ay + r.uy * r.len },
  };
}

// De kleur zegt hoe je erbij ligt: groen is in de rij, geel iets ernaast, rood verder weg (kleurenblind: ook de breedte wisselt, zie werkgids3d.js).
export function gidsToon(across, tol = 2.4) {
  const a = Math.abs(across);
  return a <= tol * 0.5 ? 'goed' : a <= tol ? 'bijna' : 'ernaast';
}
