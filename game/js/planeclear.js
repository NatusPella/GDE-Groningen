// De vrije aanloop van een vliegtuigstart (29-11, melding eigenaar: "de vliegtuigmissie richting op een sloot, je moet meer ruimte
// hebben om op te stijgen"). Pure code zonder THREE, DOM of wereld: een proef met de echte vliegfysica van arcadeplane.js zegt hoeveel
// baan een gewone piloot nodig heeft, en scanRun/bestRun meten langs een koers hoeveel daarvan vrij is. De kaart komt als `probe`
// binnen: planeflight.js geeft er een van de gestreamde kaart, scripts/world/plane_start_audit.mjs een van de tegels.
// Tests: scripts/plane_start_test.mjs.

import { makePlane, stepPlane, PLANE } from './arcadeplane.js';
import { makeStrip } from './planecontrol.js';

export const DEALER = { x: 1764.51, y: 9959.94 };   // Rotor Roelf op Eelde, zie shops.js
// De vaste strook van Eelde (de terugval van planeflight.js findStrip): de eerste kandidaat, 70 m van de dealer, koers 0.
export const EELDE_STRIP = makeStrip({ x: DEALER.x + Math.cos(1.2) * 70, y: DEALER.y + Math.sin(1.2) * 70, heading: 0, length: 520 });

export const RUN_MARGE = 1.5;        // de vrije lengte moet minstens zoveel keer de benodigde afstand zijn
export const WIND_MAX = 7;           // m/s: de zomerbries (instrumenten.js zomerWind) is hooguit zeven
export const KLIM_MARGE = 4;         // m: zoveel hoogte boven een obstakel telt als vrij
export const VLEUGEL = 6;            // m: halve spanwijdte plus een stuk gras ernaast (PLANE_MODEL.wid is 10,6)
export const STAP = 5;               // m: de maat waarmee langs de koers wordt gemeten

// Eén start met de echte stap van het model. Een gewone speler houdt W ingedrukt (het gas loopt op met 0,45 per seconde, planecontrol.js),
// trekt op zodra de snelheid er is en houdt de neus omhoog. `tegen` is tegenwind in m/s (negatief is rugwind). Geeft de afstand tot het
// loskomen, de afstand tot `hoogte` meter boven de baan en het hoogteverloop per STAP meter.
export function proefStart({ tegen = 0, hoogte = 15, spec = PLANE, gasPerSeconde = 0.45 } = {}) {
  const p = makePlane(0, 0, 0, 0);
  const dt = 1 / 30;
  const wind = { x: -tegen, y: 0 };
  const profiel = [];
  let t = 0, gas = 0, los = null, klaar = null, volgende = 0;
  while (t < 90 && !p.crashed) {
    gas = Math.min(1, gas + gasPerSeconde * dt);
    const trek = p.speed + tegen >= spec.liftoff ? 1 : 0;
    stepPlane(p, { throttle: gas, pitch: trek, wind }, dt, () => 0, () => true, spec);
    t += dt;
    if (los === null && !p.onGround) los = p.x;
    while (p.x >= volgende) { profiel.push(Math.max(0, p.z)); volgende += STAP; }
    if (p.z >= hoogte) { klaar = p.x; break; }
  }
  return { los, klaar, profiel, tijd: t, snelheid: p.speed };
}

// De benodigde baan voor de slechtste zomerdag (rugwind van WIND_MAX): `lengte` is de afstand tot 15 m hoogte maal RUN_MARGE.
let cache = null;
export function benodigd() {
  if (!cache) {
    const slecht = proefStart({ tegen: -WIND_MAX });
    const stil = proefStart({ tegen: 0 });
    cache = {
      los: slecht.los, klaar: slecht.klaar, stilLos: stil.los, stilKlaar: stil.klaar,
      lengte: Math.ceil(slecht.klaar * RUN_MARGE), profiel: slecht.profiel,
    };
  }
  return cache;
}

// De hoogte (m boven de baan) die een piloot na `d` meter heeft.
export function hoogteNa(d, b = benodigd()) {
  if (d <= 0) return 0;
  const i = Math.min(b.profiel.length - 1, Math.floor(d / STAP));
  return b.profiel[i] || 0;
}

// probe(x, y) -> { gebouw: hoogte m of 0, boom: hoogte m of 0, mast: hoogte m of 0, water: bool (water waar een wiel niet in hoort:
// geen sloot), sloot: bool }. Een obstakel op afstand d telt als het hoger is dan het vliegtuig daar min KLIM_MARGE (met de marge
// van RUN_MARGE op de afstand: een trage start haalt de hoogte later); water blokkeert zolang het toestel nog op de grond rolt.
// Een sloot blokkeert nooit: een wiel rolt eroverheen, het model kent geen sloot voor een vliegtuig (vehicle.js laat planes met rust).
export function scanRun(van, koers, probe, { lengte = 700, b = benodigd() } = {}) {
  const c = Math.cos(koers), s = Math.sin(koers);
  const grondTot = b.los * RUN_MARGE;
  let sloten = 0, vorigeSloot = false;
  for (let d = 0; d <= lengte; d += STAP) {
    const alt = hoogteNa(d / RUN_MARGE, b);
    for (const w of [-VLEUGEL, 0, VLEUGEL]) {
      const x = van.x + c * d - s * w, y = van.y + s * d + c * w;
      const o = probe(x, y) || {};
      if (w === 0) { if (o.sloot && !vorigeSloot) sloten++; vorigeSloot = !!o.sloot; }
      if (o.water && d <= grondTot) return { vrij: d, reden: 'water', x, y, sloten };
      const hoog = Math.max(o.gebouw || 0, o.boom || 0, o.mast || 0);
      if (hoog > 0 && hoog + KLIM_MARGE > alt) return { vrij: d, reden: (o.gebouw || 0) >= hoog ? 'gebouw' : (o.mast || 0) >= hoog ? 'mast' : 'boom', x, y, hoog, sloten };
    }
  }
  return { vrij: lengte, reden: null, sloten };
}

// De beste koers vanaf een punt uit `koersen` (rad): de langste vrije aanloop; bij gelijke lengte wint de koers die het dichtst bij
// `voorkeur` ligt (de verhaalrichting). Geeft { koers, vrij, reden, alle }.
export function bestRun(van, koersen, probe, { voorkeur = null, lengte = 700 } = {}) {
  const alle = koersen.map((koers) => ({ koers, ...scanRun(van, koers, probe, { lengte }) }));
  const hoek = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  alle.sort((a, b) => (b.vrij - a.vrij) || (voorkeur == null ? 0 : hoek(a.koers, voorkeur) - hoek(b.koers, voorkeur)));
  return { ...alle[0], alle };
}
