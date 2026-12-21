// Een ambulance rijdt naar een echte plek (#1684): een melding bij een busstation, een parkeerplaats, een pomp, een apotheek of een huisartsenpraktijk
// in de buurt, in plaats van een willekeurig punt op een weg. Pure keuze uit de plekken van facilities.js; startEmergencyCall (emergency.js) zoekt
// daar de dichtstbijzijnde bruikbare weg bij. Alleen een plek en een regel, geen schade en niets over het net: het voertuig is van wie het spel opende.
export const MELDING_GEWICHT = Object.freeze({ busstation: 3, parking: 2, fuel: 1, pharmacy: 1, doctors: 1 });
export const MELDING_TEKST = Object.freeze({
  busstation: 'Een reiziger onwel op het busstation',
  parking: 'Een val op de parkeerplaats',
  fuel: 'Een klein ongeluk bij de pomp',
  pharmacy: 'Iemand onwel bij de apotheek',
  doctors: 'Een spoedgeval bij de huisartsenpraktijk',
});
export const MELDING_BEREIK = Object.freeze({ min: 250, max: 650 });

// plekken: [{ kind, x, y, name? }], vanaf: { x, y }, roll 0..1. Geeft { x, y, kind, naam, tekst } of null als er niets op de afstand ligt.
export function kiesMeldingsdoel(plekken, vanaf, roll = 0.5, bereik = MELDING_BEREIK) {
  if (!Array.isArray(plekken) || !vanaf) return null;
  const kand = [];
  let totaal = 0;
  for (const p of plekken) {
    const w = MELDING_GEWICHT[p && p.kind];
    if (!w || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const d = Math.hypot(p.x - vanaf.x, p.y - vanaf.y);
    if (d < bereik.min || d > bereik.max) continue;
    kand.push({ p, w });
    totaal += w;
  }
  if (!kand.length) return null;
  let r = Math.max(0, Math.min(0.999999, Number.isFinite(roll) ? roll : 0.5)) * totaal;
  for (const k of kand) {
    r -= k.w;
    if (r < 0) return { x: k.p.x, y: k.p.y, kind: k.p.kind, naam: k.p.name || '', tekst: MELDING_TEKST[k.p.kind] };
  }
  const l = kand[kand.length - 1].p;
  return { x: l.x, y: l.y, kind: l.kind, naam: l.name || '', tekst: MELDING_TEKST[l.kind] };
}
