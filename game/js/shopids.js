// Stabiele winkel-ids (#1184): tot nu telt shops.js nameBranches de winkels per type op in de volgorde van plaatsing (`type-0`, `type-1`, ...). Elke
// wijziging in die volgorde (een winkel die later of eerder wordt geplaatst, zoals bij streaming of het verplaatsen van het plaatsen naar een
// achtergrondvenster, #1052) hernoemt dan alle winkels erna. Dit zuivere model geeft een id uit de plek: `type@x,y` op hele meters (RD New in het
// spel). Het oude id blijft als alias (`legacyId`) zodat alles wat ernaar verwijst blijft werken; er staat niets in een save, en voor het geval er ooit
// wel iets in staat, vertaalt `resolveShopId` een oud id met de huidige volgorde terug. Puur: geen DOM, geen wereld, geen opslag (scripts/shopids_test.mjs).

const wholeM = (v) => (Number.isFinite(v) ? Math.round(v) : 0);

// Het stabiele id uit type en plek. Twee winkels van hetzelfde type op dezelfde hele meter krijgen een teller (`#2`), in de volgorde van aanroep.
export function stableShopId(type, x, y) { return `${type}@${wholeM(x)},${wholeM(y)}`; }

// Geeft elke winkel in de lijst `sid` (stabiel id) en `legacyId` (het oude `type-index`), zonder `id` aan te raken. De lijst blijft in volgorde.
export function assignShopIds(list) {
  const byType = new Map(), seen = new Map();
  for (const s of list) {
    const i = byType.get(s.type) || 0;
    byType.set(s.type, i + 1);
    s.legacyId = `${s.type}-${i}`;
    const base = stableShopId(s.type, s.x, s.y);
    const k = (seen.get(base) || 0) + 1;
    seen.set(base, k);
    s.sid = k === 1 ? base : `${base}#${k}`;
  }
  return list;
}

// Een opgeslagen of verwezen id (oud of nieuw) naar de winkel van nu, of null.
export function resolveShopId(list, id) {
  if (typeof id !== 'string') return null;
  return list.find((s) => s.sid === id || s.legacyId === id || s.id === id) || null;
}

// De vertaaltabel oud -> nieuw voor een lijst, om mee te leveren of te controleren.
export const migrationTable = (list) => Object.fromEntries(list.map((s) => [s.legacyId, s.sid]));
