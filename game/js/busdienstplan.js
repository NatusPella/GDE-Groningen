// De dienstplanner van de buschauffeur (#1631, G14): bij de halte staat per dienst wat je kunt verwachten, zodat je kiest in plaats van gokt.
// Pure regels zonder DOM, THREE of klok (scripts/busdienstplan_test.mjs); de drukte komt uit drukteFactor (busservice.js, per tijdstip).
//  - elke dienst krijgt een drukteklasse (Spits, Gewoon, Rustig, Nacht) en een verwachte opbrengst per halte: meer wachtenden, meer kaartgeld, maar ook meer halteertijd;
//  - de beste dienst nu is de langste dienst in de drukste klasse (Aanbevolen): dat is een tip, geen verplichting en geen extra loon (geldnorm #1648: het loon blijft dat van de rit);
//  - de volgende spits: hoeveel speeluren tot de ochtend- of middagspits, zodat je kunt plannen.
// Samen spelen: het plan is per speler en lokaal (je eigen kijk op de lijn bij je eigen halte); niets in de snapshot, geen hostrecht. Elke speler start zijn eigen dienst.
import { drukteFactor } from './busservice.js';

export const SPITSEN = Object.freeze([{ naam: 'ochtendspits', van: 6.5, tot: 9 }, { naam: 'middagspits', van: 15, tot: 18.5 }]);

export function drukteKlasse(uur) {
  const f = drukteFactor(uur);
  return f >= 1.4 ? 'Spits' : f >= 0.9 ? 'Gewoon' : f >= 0.5 ? 'Rustig' : 'Nacht';
}

// Speeluren tot het begin van de volgende spits (0 als je er middenin zit), met de naam.
export function volgendeSpits(uur) {
  const h = Number.isFinite(uur) ? ((uur % 24) + 24) % 24 : 12;
  let best = null;
  for (const s of SPITSEN) {
    const wacht = h >= s.van && h < s.tot ? 0 : (s.van - h + 24) % 24;
    if (!best || wacht < best.uren) best = { naam: s.naam, uren: Math.round(wacht * 10) / 10 };
  }
  return best;
}

// opties: de uitkomst van halteOpties (ovmissie.js); uur: de speeluren. Geeft per dienst { optie, klasse, drukte, verwacht (euro), aanbevolen, tekst } in de volgorde van de opties,
// met één aanbevolen dienst (de meeste halten bij de grootste drukte; bij gelijkspel de eerste).
export function dienstPlan(opties, uur) {
  const lijst = Array.isArray(opties) ? opties.filter((o) => o && Number.isFinite(o.haltes)) : [];
  const f = drukteFactor(uur), klasse = drukteKlasse(uur);
  const regels = lijst.map((optie) => {
    const verwacht = Math.round(optie.haltes * 1.6 * f * 10) / 10;   // 1,6 euro kaartgeld per halte bij gewone drukte (busbestuur.js rekent met 0,80 per reiziger)
    return { optie, klasse, drukte: f, verwacht, aanbevolen: false, tekst: `${klasse}: ${optie.haltes} halte${optie.haltes === 1 ? '' : 's'}, verwacht ca. €${String(Math.round(verwacht)).replace('.', ',')}` };
  });
  let best = null;
  for (const r of regels) if (!best || r.verwacht > best.verwacht) best = r;
  if (best && regels.length > 1) { best.aanbevolen = true; best.tekst += ' (aanbevolen)'; }
  return regels;
}

export function planKop(uur) {
  const s = volgendeSpits(uur);
  const k = drukteKlasse(uur);
  if (k === 'Spits') return 'Het is nu spits: veel reizigers, strakke dienst.';
  if (!s) return '';
  return `Nu ${k.toLowerCase()}; de ${s.naam} begint over ${s.uren >= 1 ? Math.round(s.uren) + ' uur' : 'minder dan een uur'}.`;
}
