// De horecazaken van de wereld als gegevens (game/horecazaken.json, scripts/world/build_horecazaken.mjs): laden, zoeken en de verzonnen naam bij een plek.
// Pure kant, geen DOM en geen THREE: horeca.js vraagt hier de naam van de zaak waar je bestelt, horecazaak3d.js de lijst om te tekenen.
// Zonder bestand (nog niet geladen of mislukt) geven de functies null terug en kiest de aanroeper zelf een naam uit het register (horecanamen.js).
import { NAMEN, soortVan, kiesNaam, soortUitBron } from './horecanamen.js';

let zaken = [];
let raster = new Map();
const CEL = 50;

export function zetHorecazaken(lijst) {
  zaken = Array.isArray(lijst) ? lijst.filter((z) => Array.isArray(z) && z.length >= 7 && Number.isFinite(z[0]) && Number.isFinite(z[1]) && z[5] >= 0 && z[5] < NAMEN.length) : [];
  raster = new Map();
  for (const z of zaken) { const k = Math.floor(z[0] / CEL) + ',' + Math.floor(z[1] / CEL); (raster.get(k) || raster.set(k, []).get(k)).push(z); }
}
export const horecazakenLijst = () => zaken;

export async function loadHorecazaken() {
  try {
    const res = await fetch(new URL('horecazaken.json', location.href).href);
    zetHorecazaken(res.ok ? (await res.json()).zaken : []);
  } catch (e) { zetHorecazaken([]); }
  return zaken;
}

// De dichtstbijzijnde zaak binnen r meter van een plek, of null.
export function zaakBij(x, y, r = 40) {
  let best = null, bd = r;
  const n = Math.ceil(r / CEL);
  const cx = Math.floor(x / CEL), cy = Math.floor(y / CEL);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const z of raster.get((cx + i) + ',' + (cy + j)) || []) { const d = Math.hypot(z[0] - x, z[1] - y); if (d < bd) { bd = d; best = z; } }
  return best;
}

// De naam van de zaak bij een plek (de plek van het bestelpunt): de zaak in de wereld, anders een vaste keuze uit het register.
export function horecaNaamBij(x, y, bron = 'horeca') {
  const z = zaakBij(x, y, 45);
  return NAMEN[z ? z[5] : kiesNaam(soortUitBron(bron, x, y), x, y)];
}
export const zaakSoort = (z) => soortVan(z[5]);
