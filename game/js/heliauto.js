// Autorotatie-licht voor de heli (golf 4, g4): bij een motorstoring valt de Wieken Wubbo niet meer als een steen (10 m/s, geen sturen) maar
// zweeft hij zoals een echte heli zonder motor: wie vaart houdt daalt rustiger (6 m/s), wie stilhangt zakt harder (10 m/s), het sturen werkt op
// halve kracht en één keer {SPACE} vlak boven de grond geeft een korte rem (de "flare"). Zo klopt de melding "probeer hem neer te zetten"
// met wat de speler kan. Pure code zonder THREE of DOM; heliflight.js leest de getallen. Tests: scripts/heliauto_test.mjs.
// Samen spelen: de heli draait op het toestel van de host; een gast die hem bestuurt (heliflight bestuurInvoer) heeft dezelfde regels en dezelfde
// flare met zijn eigen spatie. Niets gaat over het net en niets is een hostrecht.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const AUTO = {
  sinkStil: 10,    // m/s zakken zonder vaart (de oude vaste waarde)
  sinkVaart: 6,    // m/s zakken met vaart
  vaartVol: 12,    // m/s horizontaal waarbij de rustigste daling bereikt is
  stuur: 0.5,      // het sturen werkt op halve kracht
  flareAgl: 8,     // m boven de grond waaronder de flare mag
  flareTijd: 3.2,  // s dat de rem duurt (2,2 m/s: ruim 7 m, dus tot de grond)
  flareSink: 2.2,  // m/s zakken tijdens de rem
};

export const makeAuto = () => ({ flare: 0, used: false });

// De zakdoelsnelheid (m/s, positief omlaag) bij de horizontale snelheid `hs`, hoogte boven de grond `agl` en de staat van de flare.
export function autoSink(hs, agl, st) {
  const k = clamp((hs || 0) / AUTO.vaartVol, 0, 1);
  const vrij = AUTO.sinkStil + (AUTO.sinkVaart - AUTO.sinkStil) * k;
  if (st && st.flare > 0) return Math.min(vrij, AUTO.flareSink);
  return vrij;
}

// Eén stap: een spatie vlak boven de grond start één keer de rem. Geeft de staat terug (muteert st).
export function autoTik(st, { agl, spatie, dt }) {
  if (st.flare > 0) st.flare = Math.max(0, st.flare - dt);
  else if (spatie && !st.used && agl <= AUTO.flareAgl && agl > 0.2) { st.flare = AUTO.flareTijd; st.used = true; }
  return st;
}

export const AUTO_MELDING = 'Motorstoring! De Wieken Wubbo zweeft naar beneden: houd vaart met {W}, stuur bij en druk vlak voor de grond één keer {SPACE} om te remmen';
export const AUTO_STATUS = 'Motorstoring: houd vaart, rem vlak voor de grond met {SPACE}';
