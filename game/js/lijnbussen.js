// De vaste lijndienst en de echte bussen van de wereld (#1375): scheduledline.js heeft een rooster per lijn; de bussen die op die lijn rijden (het AI-verkeer, busroutes.js lijnen)
// zijn de bussen van dat rooster. Dit bestand zet een bus op zijn plek langs de lijn, zegt voor elke halte welke bus er het eerst aankomt en hoe lang dat duurt, en koppelt zo een rit
// van het rooster aan een echte bus: de speler (of een medespeler) kan in "zijn" bus stappen en de rit rijden terwijl de andere bussen gewoon doorrijden.
// Puur: de bussen komen als { id, x, y, speed } binnen, geen THREE, geen verkeerslus, geen klok (scripts/lijnbussen_test.mjs). Het verkeer wordt niet aangeraakt: dit leest alleen.
// Samen spelen: lokaal berekend uit dezelfde kaart en dezelfde bussen; elke speler ziet hetzelfde rooster, wie in een bus stapt rijdt zijn eigen rit (per speler, #429).
import { project } from './busroutes.js';
import { volgendeRit } from './scheduledline.js';

export const BUS_OP_LIJN_M = 18;        // m: zo dicht bij de lijn hoort een bus bij de lijn
export const MIN_SNELHEID = 3;          // m/s: een stilstaande bus schat zijn aankomst op deze snelheid in (hij trekt zo weer op)

// De plek van een bus langs de lijn (boogafstand s in m) of null als hij niet op de lijn rijdt.
export function busOpLijn(line, bus) {
  if (!line || !bus || !Number.isFinite(bus.x) || !Number.isFinite(bus.y)) return null;
  const p = project(line, bus.x, bus.y);
  return p.d <= BUS_OP_LIJN_M ? { s: p.s, d: p.d } : null;
}

// Per halte van de lijn (volgorde van line.stops): de eerste bus die er nog naartoe rijdt (s van de bus voor die van de halte) en de geschatte aankomsttijd in seconden.
// Een lijn zonder bussen geeft overal eta null (dan geldt het rooster alleen).
export function haltes(line, bussen = []) {
  if (!line || !Array.isArray(line.stops)) return [];
  const opLijn = (Array.isArray(bussen) ? bussen : []).map((b) => ({ b, o: busOpLijn(line, b) })).filter((x) => x.o);
  return line.stops.map((st, i) => {
    let best = null;
    for (const { b, o } of opLijn) {
      const afstand = st.s - o.s;
      if (afstand < -5) continue;                                  // al voorbij
      const v = Math.max(MIN_SNELHEID, Number(b.speed) || 0);   // een stilstaande bus trekt zo weer op
      const eta = Math.max(0, Math.round(afstand / v));
      if (!best || eta < best.eta) best = { bus: b.id, eta, afstand: Math.max(0, Math.round(afstand)) };
    }
    return { index: i, s: st.s, bus: best ? best.bus : null, eta: best ? best.eta : null, afstand: best ? best.afstand : null };
  });
}

// De rit van het rooster die bij een bus hoort: de bus die het dichtst bij de beginhalte staat en er nog niet voorbij is rijdt de eerstvolgende rit (volgendeRit); een bus verder op de lijn
// rijdt een eerdere rit. t: de tijd van de speldag in s. Geeft { k, om, bus } of null zonder bus. Elke bus hoort bij hooguit een rit; bussen met gelijke plek delen niet (de eerste wint).
export function ritVanBus(dienst, line, bussen, bus, t) {
  if (!dienst || !line || !bus) return null;
  const mijn = busOpLijn(line, bus);
  if (!mijn) return null;
  const alle = (Array.isArray(bussen) ? bussen : []).map((b) => ({ b, o: busOpLijn(line, b) })).filter((x) => x.o).sort((a, b) => a.o.s - b.o.s || String(a.b.id).localeCompare(String(b.b.id)));
  const rang = alle.findIndex((x) => x.b.id === bus.id);          // 0 = de bus die het dichtst bij het begin staat: de volgende rit; verder op = een eerdere
  if (rang < 0) return null;
  const nu = volgendeRit(dienst, t);
  const k = Math.max(0, nu.k - rang);
  return { k, om: dienst.eersteS + k * dienst.intervalS, bus: bus.id };
}

// De regel voor het scherm bij een halte: "Bus aan de halte over 2 minuten" of het rooster zonder bus.
export function haltetekst(h, rooster = null) {
  if (h && h.bus != null && h.eta != null) return h.eta < 20 ? 'De bus komt eraan.' : `Volgende bus over ${Math.max(1, Math.round(h.eta / 60))} ${Math.round(h.eta / 60) <= 1 ? 'minuut' : 'minuten'}.`;
  return rooster && rooster.om != null ? `Volgens het rooster om ${Math.floor((rooster.om / 3600) % 24)}:${String(Math.floor((rooster.om % 3600) / 60)).padStart(2, '0')}.` : 'Nu geen bus.';
}
