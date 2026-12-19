// De meeuwenzwerm boven het veldwerk (#1633): een paar meeuwen cirkelen om de ploeg of cultivator en duiken naar de verse voor. Pure regel zonder THREE of klok;
// meeuwzwerm3d.js tekent de vogels. De zwerm hoort bij de eigen machine van wie het spel hier speelt (per speler lokaal, niets over het net, geen opslag).
//  - aantal: groeit van 0 naar MAX zodra er ploegwerk is (taak met meeuw: true in werkstof.js) en krimpt als je stopt; als je klaar bent vliegen ze weg;
//  - vliegpatroon: elke meeuw heeft een eigen baan (straal, hoogte, snelheid, richting) om het midden van de machine, met een zachte golving en af en toe
//    een duik laag over de voor; geen botsingen, geen geluid (de roep zit al in werkstof.js);
//  - afstandsbegrenzing: verder dan TEKEN_M van de camera wordt niets getekend en de zwerm rekent niet meer door (tekenKlaar); bij beperkte beweging
//    cirkelen ze trager en blijven er hoogstens twee.
export const MAX_MEEUWEN = 7;
export const TEKEN_M = 90;
const AANTAL_PER_S = 0.35;      // zoveel meeuwen komen er per seconde bij als er geploegd wordt
const WEG_S = 6;                // na zoveel seconden zonder werk zijn ze weggevlogen
const TAU = Math.PI * 2;

export const nieuweZwerm = () => ({ t: 0, rijk: 0, stil: 0, vogels: [] });

function nieuweVogel(i, rand) {
  return {
    straal: 5 + rand() * 9, hoogte: 5 + rand() * 6, snelheid: (0.35 + rand() * 0.3) * (rand() < 0.5 ? -1 : 1),
    fase: rand() * TAU, golf: 0.8 + rand() * 1.2, klap: 3 + rand() * 1.5, duikT: 4 + rand() * 8 + i,
  };
}

// st: nieuweZwerm(). i: { werkt (ploegen/cultiveren bezig), midden: {x, y}, afstandTotCamera (m), stil (beperkte beweging) }.
// Geeft de meeuwen terug als [{ x, y, hoog, koers, klap (0..1) }]; een lege lijst als er geen zijn of de zwerm te ver weg is.
export function zwermStap(st, dt, i, rand = Math.random) {
  if (!st || !(dt > 0)) return [];
  const max = i && i.stil ? 2 : MAX_MEEUWEN;
  st.t += dt;
  if (i && i.werkt) { st.rijk = Math.min(max, st.rijk + AANTAL_PER_S * dt); st.stil = 0; }
  else { st.stil += dt; if (st.stil > WEG_S * 0.5) st.rijk = Math.max(0, st.rijk - (max / WEG_S) * dt); }
  const n = Math.min(max, Math.floor(st.rijk + 1e-6));
  while (st.vogels.length < n) st.vogels.push(nieuweVogel(st.vogels.length, rand));
  if (st.vogels.length > n) st.vogels.length = n;
  if (!n || !i || !i.midden || !tekenKlaar(i.afstandTotCamera)) return [];
  const tempo = i.stil ? 0.4 : 1;
  const uit = [];
  for (let k = 0; k < n; k++) {
    const b = st.vogels[k];
    b.fase += b.snelheid * tempo * dt;
    b.duikT -= dt;
    // een duik: een paar seconden dichter bij de grond en wat dichter bij het midden, daarna weer omhoog
    const duik = b.duikT < 0 ? Math.min(1, -b.duikT / 1.2) * (b.duikT > -2.4 ? 1 : Math.max(0, 1 - (-b.duikT - 2.4) / 1.2)) : 0;
    if (b.duikT < -3.6) b.duikT = 5 + rand() * 9;
    const straal = b.straal * (1 - 0.4 * duik);
    const hoog = Math.max(1.2, b.hoogte + Math.sin(st.t * b.golf + k) * 0.8 - duik * (b.hoogte - 1.5));
    const koers = b.fase + (b.snelheid > 0 ? Math.PI / 2 : -Math.PI / 2);
    uit.push({
      x: i.midden.x + Math.cos(b.fase) * straal, y: i.midden.y + Math.sin(b.fase) * straal, hoog, koers,
      klap: 0.5 + 0.5 * Math.sin(st.t * b.klap * TAU * 0.5 + k * 1.7) * (duik > 0 ? 0.3 : 1),
    });
  }
  return uit;
}

export const tekenKlaar = (afstand) => !Number.isFinite(afstand) || afstand <= TEKEN_M;
