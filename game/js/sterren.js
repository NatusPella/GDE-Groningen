// Sterren op je auto (golf5-h3-racen): de opvallendheid van je uiterlijk (vehiclelook.flashiness, 0..1) als nul tot vijf sterren
// in halve stappen, met een kleine eenmalige beloning bij elke volle ster vanaf twee. Puur: geen DOM, geen wereld, geen opslag.
// Samen spelen: lokaal per speler; wie rijdt, boekt zijn eigen sterren en beloning (de stand zit in zijn eigen levensstatistieken).
import { flashiness } from './vehiclelook.js';

export const MAX_STERREN = 5;
// Eenmalig per speler (de hoogste stand die hij ooit haalde): drie keer klein, de vijfde ster is een echte opsteker.
export const STER_BELONING = { 2: 25, 3: 50, 4: 100, 5: 200 };

// Flashiness 0..1 naar halve sterren (0, 0,5 ... 5). Afgerond op de dichtstbijzijnde halve ster; een kale auto heeft er geen.
export function sterrenVan(flash) {
  const f = Math.max(0, Math.min(1, Number(flash) || 0));
  return Math.round(f * MAX_STERREN * 2) / 2;
}
export const sterrenVanLook = (look) => sterrenVan(look ? flashiness(look) : 0);

// "3 sterren", "3,5 sterren", "1 ster"
export function sterTekst(n) {
  const s = Math.max(0, Math.min(MAX_STERREN, Number(n) || 0));
  return `${String(s).replace('.', ',')} ${s === 1 ? 'ster' : 'sterren'}`;
}
// Het plaatje: volle, halve en lege sterren, altijd vijf tekens.
export function sterPlaatje(n) {
  const s = Math.max(0, Math.min(MAX_STERREN, Number(n) || 0));
  const vol = Math.floor(s), half = s - vol >= 0.5 ? 1 : 0;
  return '★'.repeat(vol) + (half ? '½' : '') + '☆'.repeat(MAX_STERREN - vol - half);
}

// De beloningen die er bijkomen als de hoogste stand van vorig naar nu gaat. { geld, ster: [...], hoogste }
export function sterBeloningen(vorigHoogste, nu) {
  const was = Math.floor(Math.max(0, Number(vorigHoogste) || 0)), is = Math.floor(Math.max(0, Math.min(MAX_STERREN, Number(nu) || 0)));
  const ster = [];
  for (let k = was + 1; k <= is; k++) if (STER_BELONING[k]) ster.push(k);
  return { geld: ster.reduce((a, k) => a + STER_BELONING[k], 0), ster, hoogste: Math.max(was, is) };
}
