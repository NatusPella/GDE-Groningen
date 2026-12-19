// Zweven vanaf een hoge plek (#1667): een korte, veilige glijvlucht met de zweefdoek, alleen vanaf minstens ZWEEF.minHoogte boven de grond. Puur, geen DOM en geen THREE.
// Eén vaste daalsnelheid en een vaste voorwaartse snelheid (geen kans, geen uitgesteld effect); de wereld komt als `grond(x, y)` en `blokkeert(x, y, z)` van buiten.
// Veilig: de vlucht stopt bij de eerste muur, brug of dak (de speler zakt dan recht omlaag langs de wand), landt altijd zacht (geen valschade), en een
// maximumduur voorkomt eindeloos zweven. Samen spelen: per speler en lokaal (spelertoestand `zweeft` leeft alleen in het eigen spel, de anderen zien een gewone positie met pose "val").
const kl = (x, a, b) => Math.max(a, Math.min(b, x));

export const ZWEEF = { minHoogte: 4, daal: 2.2, vooruit: 7, stuur: 1.6, maxS: 25, valVersnelling: 9.8, zachtLanding: 4 };
export const kanZweven = ({ hoogteBoven = 0, opGrond = false, inVoertuig = false, zwemt = false, binnen = false } = {}) => hoogteBoven >= ZWEEF.minHoogte && !opGrond && !inVoertuig && !zwemt && !binnen;
export const zweefStart = (x, y, z, hoek) => ({ x, y, z, hoek: Number.isFinite(hoek) ? hoek : 0, t: 0, klaar: false, reden: null });

// Eén stap van dt seconden. `stuur` is -1..1 (links/rechts). Geeft de nieuwe staat; `reden` is 'landing', 'wand', 'tijd' of 'af' (de speler laat los).
export function zweefStap(s, dt, stuur, wereld, loslaten = false) {
  if (s.klaar) return s;
  const h = kl(Number(dt) || 0, 0, 0.1);
  const hoek = s.hoek + kl(Number(stuur) || 0, -1, 1) * ZWEEF.stuur * h;
  const nx = s.x + Math.sin(hoek) * ZWEEF.vooruit * h, ny = s.y + Math.cos(hoek) * ZWEEF.vooruit * h;
  const t = s.t + h;
  const vrijeVal = loslaten;
  const dz = (vrijeVal ? ZWEEF.valVersnelling * t : ZWEEF.daal) * h;       // loslaten geeft een gewone val
  const g = wereld.grond(nx, ny);
  let x = nx, y = ny, z = s.z - dz;
  let reden = null;
  if (wereld.blokkeert(nx, ny, s.z)) { x = s.x; y = s.y; z = s.z - ZWEEF.daal * h; reden = null; }   // een wand: niet erdoorheen, wel doorzakken
  if (Number.isFinite(g) && z <= g) { z = g; reden = 'landing'; }
  else if (wereld.blokkeert(x, y, z)) { z = s.z; reden = 'landing'; }                                  // een dak of brug onder je: daarop landen
  else if (!reden && t >= ZWEEF.maxS) reden = 'tijd';
  return { x, y, z, hoek, t, klaar: !!reden, reden: reden || null };
}
// Valschade bestaat niet bij zweven: een landing na zweven is altijd zacht. Zonder zweven geldt de gewone val van het spel.
export const landingZacht = (s) => !!s && s.klaar;
// De pose voor de anderen en de animatie: zweven is de val-pose met uitgestoken armen (geen nieuw bericht).
export const zweefPose = (s) => (s && !s.klaar ? 'val' : null);
