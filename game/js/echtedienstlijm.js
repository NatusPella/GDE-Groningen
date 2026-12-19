// De lijm tussen de echte dienstregeling (echtedienst.js, puur) en de wereld: de speltijd, de lijnen van de wereld en de plekken waar het spel
// de dienstregeling gebruikt (de bussen die verschijnen, de haltenamen, de wachttijd in de reisplanner, de regel "Volgende bus 18: 14:27" bij een halte).
// Zonder bestand, met ?perfoff=dienstregeling of voor een lijn zonder echte tegenhanger rijdt alles zoals voorheen (de eigen, verzonnen dienst).
// Tests: scripts/echtedienst_test.mjs.
//
// Samen spelen: de tijd komt uit de gedeelde speelklok (world.clock) en de speldag (world.coopDag bij een gast, anders de kalender); iedere speler
// rekent met hetzelfde bestand, dus dezelfde bussen en tijden zonder extra bericht. Alleen de host zet bussen neer (de wereld is van de host); de
// gasten zien ze via de snapshot, zoals voorheen.
import { weekdayOf } from './calendar.js';
import { wgsToWorld } from './rdnew.js';
import {
  dagsoortVan, dienstregelingAan, getDienstregeling, koppelLijn, koppelVan, actieveRitten, vertrekkenAanLijnHalte, klokTekst,
} from './echtedienst.js';

let dagBron = null;
// main.js geeft de speldag (calendarday.js today); een gast leest de dag van de gezamenlijke klok (coopDag).
export const zetDagBron = (f) => { dagBron = typeof f === 'function' ? f : null; };

// De tijd van de dienstregeling: { dagsoort, volgendeDag, nu (s na middernacht) } uit de speltijd.
export function dienstTijd(world) {
  const dag = world && Number.isInteger(world.coopDag) ? world.coopDag : dagBron ? dagBron(world) : 1;
  const wd = weekdayOf(Number.isFinite(dag) ? dag : 1);
  const uur = (((world && world.clock) || 0) % 24 + 24) % 24;
  return { dagsoort: dagsoortVan(wd), volgendeDag: dagsoortVan((wd + 1) % 7), nu: uur * 3600 };
}

// De koppeling van een lijn van de wereld aan de echte patronen (lui, één keer per lijn; ook een mislukte koppeling wordt onthouden).
const GEEN = new WeakSet();
export function koppelingVan(line) {
  if (!dienstregelingAan() || !line) return null;
  const k = koppelVan(line);
  if (k) return k;
  if (GEEN.has(line)) return null;
  const nieuw = koppelLijn(getDienstregeling(), line, wgsToWorld);
  if (!nieuw) { GEEN.add(line); return null; }
  line.echteNamen = nieuw.namen;     // busservice.js stopName gebruikt ze
  return nieuw;
}

// De ritten die nu rijden op deze lijn, voor de bussen die verschijnen (buspop.js setBusDienst); null: deze lijn heeft geen echte dienst (oude gedrag).
export const busDienstBron = {
  actief(world, line) {
    const k = koppelingVan(line);
    if (!k) return null;
    const t = dienstTijd(world);
    return actieveRitten(getDienstregeling(), k, t.dagsoort, t.nu);
  },
};

// De wachttijd (s) op halte i van een lijn in een richting (+1 of -1 langs de boogafstand), of null zonder echte dienst of zonder rit.
export function wachtOpHalte(world, line, i, dir = 1) {
  const v = vertrekHalte(world, line, i, dir, 1)[0];
  if (!v) return null;
  return Math.max(0, v.tijd - dienstTijd(world).nu);
}
// De eerstvolgende vertrekken aan halte i van een lijn.
export function vertrekHalte(world, line, i, dir = 1, aantal = 3) {
  const k = koppelingVan(line);
  if (!k || !line.stops[i]) return [];
  const t = dienstTijd(world);
  return vertrekkenAanLijnHalte(getDienstregeling(), k, line.stops[i].s, dir, t.dagsoort, t.nu, { aantal, volgendeDag: t.volgendeDag });
}
// "Volgende bus 18: 14:27" bij halte i van een lijn, of null.
export function volgendeBusRegel(world, line, i, dir = 1) {
  const v = vertrekHalte(world, line, i, dir, 1)[0];
  return v ? `Volgende bus ${v.lijn}: ${klokTekst(v.tijd)}` : null;
}
// Alle lijnen die langs een halte (x, y) komen met hun volgende vertrek: [{ lijn, tijd, regel }] (voor het halteboord en het menu).
export function volgendeBijHalte(world, lines, x, y, maxM = 40) {
  const uit = [];
  for (const line of lines || []) {
    if (!line || !line.stops) continue;
    const i = line.stops.findIndex((st) => Math.hypot(st.x - x, st.y - y) <= maxM);
    if (i < 0) continue;
    for (const dir of [1, -1]) {
      const v = vertrekHalte(world, line, i, dir, 1)[0];
      if (v) uit.push({ lijn: v.lijn, tijd: v.tijd, bestemming: v.bestemming, regel: `Volgende bus ${v.lijn}: ${klokTekst(v.tijd)}` });
    }
  }
  uit.sort((a, b) => a.tijd - b.tijd);
  return uit;
}
