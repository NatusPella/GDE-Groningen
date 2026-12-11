// Samen spelen (G46, #1499): de stadsdressing van wie het spel opende bij een gast. Puur: geen THREE en geen DOM, getest door
// scripts/multiplayerdressing_test.mjs.
//
// De dressing (citystate.js zichtbareDressing: een poster, bord, kraam, bankje, bloembak of buurtfeest) hoort bij de wereld en de wereld
// is van de gastheer: zijn verhaal bepaalt wat er in de stad staat. Een gast bouwt dezelfde props op dezelfde plekken
// (citydressing3d.js, dezelfde kaart en dezelfde plekzoeker). Over het net gaat alleen WELKE veranderingen zichtbaar zijn: een bitmasker
// over de wereldveranderingen van citystate.js (WERELD_DRESSING, in de volgorde van VERANDERINGEN; nieuwe veranderingen alleen achteraan,
// want de index gaat over de draad). Een eigen stukje in het EXTRA-bericht (coopextra.js, MISC_DRESSING): 1 + n/8 bytes, alleen bij een
// verandering en ter controle elke MISC_EVERY s, dus een gast die later aansluit heeft het binnen anderhalve seconde.
//
// De stand van de gast zelf (zijn eigen aankondigingen en dagboek, citystate.js) verandert hierdoor niet: voortgang per speler (#429).
import { VERANDERINGEN } from './citystate.js';

// De veranderingen die in de wereld staan (een prop of bevolking, niet het eigen huis en niet alleen een zin).
export const WERELD_DRESSING = VERANDERINGEN.filter((v) => v.dressing && !v.dressing.thuis && (v.dressing.prop || v.dressing.bevolking));
const INDEX = new Map(WERELD_DRESSING.map((v, i) => [v.id, i]));
export const MAX_DRESSING = 255;

// Hoeveel wereldveranderingen deze lijst (world.stadDressing) zichtbaar heeft.
export const telDressing = (lijst) => (Array.isArray(lijst) ? lijst : []).filter((d) => d && INDEX.has(d.id)).length;

// world.stadDressing van de gastheer -> u8 n (het aantal bekende wereldveranderingen), dan ceil(n/8) bytes bitmasker.
export function codeerDressing(lijst) {
  const n = Math.min(WERELD_DRESSING.length, MAX_DRESSING);
  const b = new Uint8Array(1 + Math.ceil(n / 8));
  b[0] = n;
  for (const d of Array.isArray(lijst) ? lijst : []) {
    const i = d ? INDEX.get(d.id) : undefined;
    if (i !== undefined && i < n) b[1 + (i >> 3)] |= 1 << (i & 7);
  }
  return b;
}

// -> [{ id, soort, prop | bevolking, plek, tekst }] in de vorm van citystate.zichtbareDressing, of null bij een kapot stukje.
// Een leeg stukje (alleen n = 0, zo ruimt de gastheer op) is een lege lijst. Een gastheer met een nieuwere versie (meer veranderingen)
// mag: wat deze gast niet kent, slaat hij over.
export function leesDressing(b) {
  if (!(b instanceof Uint8Array) || b.length < 1) return null;
  const n = b[0];
  if (b.length !== 1 + Math.ceil(n / 8)) return null;
  const uit = [];
  for (let i = 0; i < Math.min(n, WERELD_DRESSING.length); i++) {
    if (!(b[1 + (i >> 3)] & (1 << (i & 7)))) continue;
    const v = WERELD_DRESSING[i];
    uit.push({ id: v.id, soort: v.soort, ...v.dressing });
  }
  return uit;
}
