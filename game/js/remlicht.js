// Remlichten die ook echt aangaan (#1315, reacties van het verkeer op de speler). De remlampen zaten alleen in de modellen; geen enkele auto
// lichtte op als hij remde, dus de speler zag niet dat een auto voor hem voor jou of voor een ander afremde. Hier de regel, puur en zonder
// three.js: remStand(st, speed, dt) volgt de snelheid van een voertuig en zegt of het remt (of stilstaat met de voet op de rem).
//  - remt: de snelheid daalt met meer dan REM_VERTRAGING m/s2 (een uitrollende auto rolt zachter dan dat);
//  - stilstaand (een file, een stoplicht) houdt hij de lichten aan zolang hij niet net begon te rijden, en een geparkeerde auto niet;
//  - de lichten blijven REM_NAGLOEI s aan na het remmen (een tik remmen geeft geen flikkering).
// De staat leeft op de mesh (userData.remSt), uit de snelheid die elk apparaat zelf ziet: een gast hoeft er geen extra bericht voor.
// Samen spelen: ieder tekent de remlichten uit de snapshotsnelheid; niets over het net, geen beloning en geen hostrecht.
export const REM_VERTRAGING = 1.6;   // m/s2
export const REM_NAGLOEI = 0.35;     // s
export const REM_STIL_MAX = 0.4;     // m/s: onder deze snelheid telt stilstaan

export const maakRem = () => ({ v: null, aan: false, tot: 0, t: 0 });

// st: de staat, speed: de snelheid nu (m/s, met teken), dt: seconden, geparkeerd: staat hij geparkeerd of uit. Geeft of de remlichten nu branden.
export function remStand(st, speed, dt, geparkeerd = false) {
  const s = Number.isFinite(speed) ? Math.abs(speed) : 0;
  const d = dt > 0 ? dt : 0;
  st.t += d;
  if (geparkeerd) { st.v = s; st.aan = false; st.tot = 0; return false; }
  if (st.v === null || d === 0) { st.v = s; return st.aan; }
  const vertraging = (st.v - s) / d;
  st.v = s;
  if (vertraging > REM_VERTRAGING) st.tot = st.t + REM_NAGLOEI;
  const stilNaRem = s < REM_STIL_MAX && st.t < st.tot + 4;    // net tot stilstand geremd: de voet blijft op de rem, even
  st.aan = st.t < st.tot || stilNaRem;
  if (s >= REM_STIL_MAX && st.t >= st.tot) st.aan = false;
  return st.aan;
}
