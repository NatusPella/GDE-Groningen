// De bekende modelplaatsen (scripts/lib/gebouwregister_bekende_modellen.json) als bronnen voor het gebouwregister (game/js/gebouwregister.js,
// ADR 0090). Alleen voor de test en het rapport: het spel zelf registreert zijn bronnen in de code die het model bouwt (zie het
// migratieplan in docs/GEBOUWREGISTER-INVENTARIS.md). De snapshot kent per model alleen een naam en een punt, geen sleutel.
import fs from 'node:fs';

// snapshot-bron -> { soort, prio, tag }: de nieuwe hero-branches zijn hero; wat met de hand is geplaatst of in landmarks3d.js staat is ook
// 'hero' maar met een lagere prio (het oude model wordt reserve onder de nieuwe, ADR 0090 punt 3); de kits zijn kit; thuis3d.js is gameplay.
export const SNAPSHOT_SOORT = {
  stad3: { soort: 'hero', prio: 0 }, erfgoed: { soort: 'hero', prio: 0 }, prov: { soort: 'hero', prio: 0 }, h17: { soort: 'hero', prio: 0 }, steden: { soort: 'hero', prio: 0 },
  landmarkkits: { soort: 'kit', prio: 0 },
  'stad.json': { soort: 'hero', prio: -10, tag: 'handmatig' },
  'landmarks3d.js': { soort: 'hero', prio: -10, tag: 'handmatig' },
  'thuis3d.js (b.model, home.js)': { soort: 'gameplay', prio: 0, tag: 'thuis3d' },
  'thuis3d.js (b.model)': { soort: 'gameplay', prio: 0, tag: 'thuis3d' },
};
export const snapshotItems = (pad = new URL('./gebouwregister_bekende_modellen.json', import.meta.url)) => JSON.parse(fs.readFileSync(pad, 'utf8')).items;

// Een stabiele id per item: bron, naam en plek (twee modellen van dezelfde naam op een andere plek zijn andere items).
export const itemId = (it) => `${it.src}:${it.name || '-'}@${Math.round(it.x)},${Math.round(it.y)}`;

// Registreert de hele snapshot. oplos(item) mag een sleutel ({ sleutel }) of een plek ({ plek }) teruggeven; standaard een plek van 15 m
// (een punt: voor dubbel({ puntNabij: true })).
export function registreerSnapshot(register, items = snapshotItems(), oplos = (it) => ({ plek: { x: it.x, y: it.y, r: 15 } })) {
  let n = 0;
  for (const it of items) {
    const s = SNAPSHOT_SOORT[it.src];
    if (!s) throw new Error(`onbekende snapshotbron: ${it.src}`);
    const herkenning = oplos(it);
    if (!herkenning) continue;
    register.registreer({ soort: s.soort, id: itemId(it), prio: s.prio, builder: `${it.src}:${it.name}`, tags: s.tag ? [s.tag] : [], ...herkenning });
    n++;
  }
  return n;
}
