// Het herkenningspunten-album (#820): de stand per soort en het dichtstbijzijnde
// nog niet geziene punt. Puur, zonder DOM; de HUD-tracker en "Te doen" lezen dit.
import { HERKENNINGSPUNTEN, HERKENNINGSPUNTEN_SOORTEN } from './herkenningspunten.js';

const alsSet = (gezien) => (gezien instanceof Set ? gezien : new Set(gezien || []));

// { totaal, gezien, perSoort: [{ soort, totaal, gezien }] } in een vaste volgorde.
export function albumStand(gezien = new Set(), punten = HERKENNINGSPUNTEN) {
  const set = alsSet(gezien);
  const per = new Map();
  let totaal = 0;
  let gevonden = 0;
  for (const pt of punten) {
    totaal++;
    const rij = per.get(pt.soort) || { soort: pt.soort, totaal: 0, gezien: 0 };
    rij.totaal++;
    if (set.has(pt.id)) { rij.gezien++; gevonden++; }
    per.set(pt.soort, rij);
  }
  const volgorde = (s) => (HERKENNINGSPUNTEN_SOORTEN.includes(s) ? HERKENNINGSPUNTEN_SOORTEN.indexOf(s) : HERKENNINGSPUNTEN_SOORTEN.length);
  return { totaal, gezien: gevonden, perSoort: [...per.values()].sort((a, b) => volgorde(a.soort) - volgorde(b.soort)) };
}

// Het dichtstbijzijnde punt dat nog niet in `gezien` staat; optioneel binnen
// een straal (max, meters) en/of beperkt tot één of meer soorten.
export function dichtstbijzijnde(x, y, { gezien = new Set(), max = Infinity, soorten = null, punten = HERKENNINGSPUNTEN } = {}) {
  const set = alsSet(gezien);
  const filter = soorten ? new Set(Array.isArray(soorten) ? soorten : [soorten]) : null;
  let best = null;
  let bd = max;
  for (const pt of punten) {
    if (set.has(pt.id)) continue;
    if (filter && !filter.has(pt.soort)) continue;
    const d = Math.hypot(pt.x - x, pt.y - y);
    if (d <= bd) { bd = d; best = pt; }
  }
  return best;
}

// Hoeveel punten er per soort zijn (voor de Te-doen-teller en docs).
export function soortTotalen(punten = HERKENNINGSPUNTEN) {
  const per = new Map();
  for (const pt of punten) per.set(pt.soort, (per.get(pt.soort) || 0) + 1);
  return [...per.entries()].sort((a, b) => (HERKENNINGSPUNTEN_SOORTEN.indexOf(a[0]) - HERKENNINGSPUNTEN_SOORTEN.indexOf(b[0])));
}
