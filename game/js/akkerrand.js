// De rand van je eigen akker (#1633): een graskant rondom en lage hekpalen langs de lange kanten, zodat het land geen kale strook op het gras is.
// Pure meetkunde, zonder THREE: de aanroeper (boerderijwereld.js bouwVeldMesh) maakt er vlakken en palen van. pos: { x, y, a } het midden en de hoek van
// het veld; maat: { rijen, len } (werkgang.veldMaat); afstand: de rijafstand. De rand ligt buiten de rijen, dus de trekker rijdt er niet door (de keer aan de kop
// gebeurt op de graskant). Samen spelen: de rand hoort bij het veld dat een gast via de veldlijst ziet (MISC_VELDEN), dus iedereen ziet dezelfde rand.
export const RAND_BREED = 2.4;      // m graskant
export const RAND_TUSSEN = 0.3;     // m tussen de buitenste rij en de kant
export const PAAL_AFSTAND = 12;     // m tussen twee hekpalen

export function akkerRand(pos, maat, afstand = 7) {
  if (!pos || !maat || !(maat.len > 0) || !(maat.rijen > 0)) return { stroken: [], palen: [] };
  const a = Number.isFinite(pos.a) ? pos.a : 0, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
  const halfL = maat.len / 2, halfB = (maat.rijen - 1) / 2 * afstand + afstand / 2 + RAND_TUSSEN;
  const at = (u, v) => ({ x: pos.x + ux * u + nx * v, y: pos.y + uy * u + ny * v });
  const stroken = [];
  // twee lange kanten (langs de rijen) en twee koppen (dwars op de rijen, over de volle breedte inclusief de hoeken)
  for (const z of [-1, 1]) {
    const m = at(0, z * (halfB + RAND_BREED / 2));
    stroken.push({ x: m.x, y: m.y, hoek: a, lengte: maat.len + 2 * RAND_BREED, breedte: RAND_BREED, soort: 'lang' });
    const k = at(z * (halfL + RAND_BREED / 2), 0);
    stroken.push({ x: k.x, y: k.y, hoek: a, lengte: RAND_BREED, breedte: 2 * halfB, soort: 'kop' });
  }
  const palen = [];
  const per = Math.max(1, Math.floor(maat.len / PAAL_AFSTAND));
  for (const z of [-1, 1]) for (let i = 0; i <= per; i++) { const p = at(-halfL + (maat.len * i) / per, z * (halfB + RAND_BREED + 0.2)); palen.push({ x: p.x, y: p.y }); }
  return { stroken, palen };
}
