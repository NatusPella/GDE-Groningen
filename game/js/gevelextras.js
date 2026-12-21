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

// --- wederopbouwflats (#1504, #1353; stijl van de jaren 1945-69, eigen uitwerking) --------------------------------------------
// Een flat uit de wederopbouw (era 3) heeft een rustige, herhaalde gevel: trappenhuiskolommen die het hele pand omhoog lopen, witte
// balkonbalustrades per verdieping, een donkere dakrand en blinde kopgevels. Het plan is data; models3d_buildings.js tekent het.
// Beeldneutraal tot een beeldcheck (#1761): zonder de stand (zetWederopbouwGevel(true) of globalThis.__gevelWederopbouw) tekent de
// generator niets extra.
export const WEDEROPBOUW = {
  balustradeColor: 0xf2f1ec, balustradeH: 0.95, balustradeOut: 0.28,
  kolomEvery: 14, kolomW: 0.5, kolomOut: 0.1,
  dakrandColor: 0x2f3235, dakrandH: 0.4, dakrandOut: 0.12,
  kopRatio: 0.6,   // een gevel korter dan dit deel van de langste gevel is een kopgevel: blind
  minFloors: 3,
};
let wederopbouwStand = false;
export function zetWederopbouwGevel(aan) { wederopbouwStand = !!aan; }
export function wederopbouwGevelAan() { return wederopbouwStand || (typeof globalThis !== 'undefined' && globalThis.__gevelWederopbouw === true); }

// Het plan voor een flat; null als het pand er niet voor in aanmerking komt. longest: de langste open gevel (m).
export function wederopbouwPlan({ era = 0, archetype = 'house', floorCount = 1, hist = false, longest = 0 } = {}) {
  if (!wederopbouwGevelAan()) return null;
  if (era !== 3 || archetype !== 'apartments' || hist || floorCount < WEDEROPBOUW.minFloors || longest < 10) return null;
  return { ...WEDEROPBOUW, longest };
}
// Een kopgevel: korter dan kopRatio van de langste gevel en niet de gevel met de voordeur.
export const isKopgevel = (plan, len, isMain) => !!plan && !isMain && len < plan.longest * plan.kopRatio;
// De plekken (m langs de gevel) van de trappenhuiskolommen: gelijk verdeeld, nooit in de hoeken. Korte gevels krijgen er geen.
export function kolomPlekken(plan, len) {
  if (!plan || len < plan.kolomEvery * 0.8) return [];
  const n = Math.max(1, Math.round(len / plan.kolomEvery));
  const out = [];
  for (let i = 0; i < n; i++) out.push((len * (i + 0.5)) / n);
  return out;
}
