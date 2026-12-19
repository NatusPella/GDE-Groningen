// De Kunstroute (v077-x-kunst): het verzamelboekje van de speler met de kunstwerken die hij ontdekte. Een eerste bezoek (binnen ONTDEK_M van het beeld, kunstplan.js)
// zet het werk in de eigen set 'kunstwerken' van de prestaties (recordUnique: per speler, los van de savegame, ook bij Samen spelen, #429) en toont één korte,
// neutrale regel. Geen geld en geen XP: ontdekken is de beloning; de prestaties Kunstkenner komen bij 25, 50 en 100 (kunst_25, kunst_50, kunst_100).
// Samen spelen: per speler en lokaal; wie een beeld ziet, ontdekt het in zijn eigen boekje; niets gaat over het net en een gast of latere aansluiter verliest niets.
import { recordUnique, lifetimeSnapshot } from '../achievements.js';
import { showCard } from '../hudcards.js';
import { boekRegel, kunstPins } from './kunstplan.js';

export const gevondenIds = () => new Set(((lifetimeSnapshot().sets || {}).kunstwerken) || []);

// Een eerste bezoek: geeft true als het werk nieuw was.
export function ontdek(world, rij) {
  if (!recordUnique(world, 'kunstwerken', rij.id)) return false;
  const r = boekRegel(rij);
  const n = gevondenIds().size;
  showCard(world, { kind: 'tip', kicker: 'Kunstroute', title: r.titel, body: `${r.tekst} (${n} van de 100)`, duration: 7, key: 'kunst-' + rij.id, voice: false });
  return true;
}

// Het boekje als lijst regels (voor een scherm of de console): ontdekt eerst, de rest als 'nog niet ontdekt'.
export function boekje(rijen) {
  const g = gevondenIds();
  return rijen.map((r) => (g.has(r.id) ? { ...boekRegel(r), ontdekt: true } : { id: r.id, titel: 'Nog niet ontdekt', tekst: '', plaats: '', ontdekt: false }));
}

// De kaartpictogrammen van de ontdekte werken (alleen na ontdekking; de kaart tekent ze met de bestaande pinlaag).
export const kaartPins = (rijen) => kunstPins(rijen, gevondenIds());
