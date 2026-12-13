// Het taxibord op het dak van een taxi van een bijbaan (sidejob_taxi.js en de nachttaxi van sidejob_rideworld.js), voor de gasten
// van Samen spelen (kwaliteitsronde 0.70 S4b, #1481). De host zet het bord met decorateVehicle op zijn eigen auto; een gast ziet de
// auto via de voertuigsync maar niet de versiering, dus gaat het bord als tijdelijk rekwisiet mee (coopbronnen.js, soort 'taxibord').
// Puur: geen THREE. Elke lopende taxirit meldt zich hier aan (taxiAan) en af (taxiUit).
export const TAXIBORD = { voor: -0.25, hoogte: 1.55, kleur: 0xf2b705 }; // de plek op het dak, zoals roofSign en taxiBord hem zetten
const lopend = new Set();
export const taxiAan = (c) => { if (c) lopend.add(c); };
export const taxiUit = (c) => { lopend.delete(c); };
export const lopendeTaxiRitten = () => lopend; // taxipassagier3d.js: de klant op de achterbank gaat op dezelfde manier mee (#1535)
// [{ soort: 'taxibord', id, x, y, z, hoek }] voor elke lopende taxirit met een auto; ids per speler zodat twee taxi's elkaar niet raken.
export function taxiBordRekwisieten() {
  const uit = [];
  for (const c of lopend) {
    if (!c || c.ended) { lopend.delete(c); continue; }
    const v = c.vehicle;
    if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y)) continue;
    const a = Number.isFinite(v.angle) ? v.angle : 0;
    uit.push({ soort: 'taxibord', id: (300 + (c.owner | 0) * 4096 + (c.job && c.job.id === 'taxinacht' ? 1 : 0)) & 0xffff, x: v.x + Math.cos(a) * TAXIBORD.voor, y: v.y + Math.sin(a) * TAXIBORD.voor, z: TAXIBORD.hoogte, hoek: a });
  }
  return uit;
}
