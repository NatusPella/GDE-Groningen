// Wereld levend: de prestatie voor wie de dagelijkse evenementen van de stad ook echt ziet (#1181). Puur en klein: welke evenementen lopen er nu
// binnen kijkafstand van deze speler, en een tikker die ze (hooguit elke twee seconden) in de verzameling 'wereldleven' van de speler zet.
// Samen spelen: elke speler telt voor zichzelf (recordUnique schrijft in zijn eigen levensvoortgang); host en gast rekenen met dezelfde dag en klok,
// dus ze zien en tellen dezelfde markt, maar niemand krijgt iets via de ander en er gaat geen bericht over het net.
import { lifeEvents, LIFE_PLACES } from './worldlife.js';
import { recordUnique } from './achievements.js';

export const LIFE_SEEN_SET = 'wereldleven';
export const LIFE_SEEN_MARGIN_M = 14; // net buiten de rand van de plek tel je het nog mee: je ziet het van de straat
export const LIFE_SEEN_EVERY_S = 2;

// De mensen-evenementen (markt, artiest, feest, kermis, wandelgroep, hardlopers, toeristen) die nu lopen en waar (px, py) binnen kijkafstand van ligt.
export function eventsInReach(day, hour, px, py) {
  const out = [];
  if (!Number.isFinite(px) || !Number.isFinite(py)) return out;
  for (const e of lifeEvents(day, hour)) {
    if (e.kind !== 'people') continue;
    const place = Object.values(LIFE_PLACES).find((p) => p.name === e.place);
    if (!place) continue;
    if (Math.hypot(px - place.x, py - place.y) <= place.r + LIFE_SEEN_MARGIN_M) out.push(e.id);
  }
  return out;
}

let acc = 0;
export function resetLifeSeen() { acc = 0; }
// Elk beeld aanroepen (worldlife3d.js updateWorldLife); werkt zelf af naar een telling per twee seconden. Geeft de nieuw getelde ids terug.
export function tickLifeSeen(world, day, hour, px, py, dt) {
  acc += dt;
  if (acc < LIFE_SEEN_EVERY_S) return [];
  acc = 0;
  const nieuw = [];
  for (const id of eventsInReach(day, hour, px, py)) if (recordUnique(world, LIFE_SEEN_SET, id)) nieuw.push(id);
  return nieuw;
}
