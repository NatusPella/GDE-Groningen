// Gevel- en dakdetails per bouwjaar en soort (#1353, de BAG-velden van #1504): de dakgoot met regenpijp en de erker.
// Pure keuzes zonder THREE: models3d_buildings.js tekent ze; scripts/gevelextras_test.mjs bewaakt de regels.
// Dezelfde pand geeft altijd dezelfde keuze (de aanroeper geeft zijn eigen deterministische r(k)), dus elke speler ziet dezelfde wereld.
// era: 0 onbekend, 1 voor 1900, 2 1900-44, 3 1945-69, 4 1970-89, 5 vanaf 1990 (eraOf in models3d_buildings.js).

const GOOT_VOOR_1945 = 0x6f767b;   // zink, een hanggoot
const GOOT_NA_1945 = 0xb8bcbf;     // aluminium
const GOOT_MODERN = 0x4a4e52;      // antraciet kunststof of gecoat staal

// De dakgoot en de regenpijp aan de lange dakranden van een schuin dak. null: geen (industrie, kerk, woonboot).
export function gootPlan({ era = 0, archetype = 'house', hist = false } = {}) {
  if (archetype === 'industrial' || archetype === 'church' || archetype === 'houseboat') return null;
  if (hist || era === 1 || era === 2) return { h: 0.15, d: 0.12, color: GOOT_VOOR_1945, pijp: 0.09, pijpColor: GOOT_VOOR_1945 };
  if (era === 3 || era === 4) return { h: 0.11, d: 0.09, color: GOOT_NA_1945, pijp: 0.07, pijpColor: GOOT_NA_1945 };
  return { h: 0.11, d: 0.09, color: GOOT_MODERN, pijp: 0.07, pijpColor: GOOT_MODERN };
}

// Waar de regenpijp zit op de dakrand: aan de kant van het begin of van het einde van de nok, met 12 cm afstand tot de hoek.
export function pijpKant(r) { return r < 0.5 ? -1 : 1; }

// Een erker (uitgebouwd raam) in de straatgevel van een woning van voor 1945, of in een monumentgebied.
// n: aantal traveeen op de straatgevel, doorBay: de travee van de voordeur, bw: breedte van een travee, w: raambreedte.
// Geeft null of { bay, hw, uit }: de travee, de halve breedte en hoeveel de erker uitsteekt (m).
export function erkerPlan({ era = 0, archetype = 'house', hist = false, n = 1, doorBay = 0, bw = 2.4, w = 1.0, floorH = 3, floorCount = 2, shop = false, party = false, r = 1 } = {}) {
  if (shop || party || n < 3 || floorH < 2.6 || floorCount > 3) return null;
  if (archetype !== 'house' && archetype !== 'apartments') return null;
  if (!(hist || era === 1 || era === 2)) return null;
  if (r > (hist ? 0.5 : 0.35)) return null;
  // de travee het dichtst bij het midden die niet de deurtravee is
  let bay = -1, best = Infinity;
  for (let i = 0; i < n; i++) {
    if (i === doorBay) continue;
    const d = Math.abs(i - (n - 1) / 2);
    if (d < best) { best = d; bay = i; }
  }
  if (bay < 0) return null;
  const hw = Math.min(1.3, bw / 2 - 0.12);
  if (hw < w / 2 + 0.2) return null;
  return { bay, hw, uit: 0.55 };
}
