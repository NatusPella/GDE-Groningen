// Het zweefvliegtuig (#1693, #1635): een toestel zonder motor dat op de bestaande vliegtuigcode (arcadeplane.js stepPlane) draait, met een eigen
// toestelspec, een gepolariseerde zinksnelheid, een liersleep naar 250 m en de thermiekbellen van thermiek.js als lift. Pure regels zonder THREE
// en zonder wereld (scripts/glider_test.mjs); planecontrol.js roept gliderStap aan voor een voertuig met v.isGlider.
// Besturing is die van de Kist (A/D rollen, Spatie/Ctrl neus, Q/E roer, Shift remmen), alleen is W de lier: gas aan op de grond = de lier trekt je omhoog, S (gas af)
// of de ontkoppelhoogte laat los. Het toestel (Wolkje van de verzonnen Zweefclub De Thermiek) en de club zijn verzonnen.
// Samen spelen: het toestel is een voertuig als elke Kist (VOERTUIG_MODELLEN 'glider'): een gast stapt in en vliegt mee (gastinteractie 'instappen'),
// de thermiek is een vaste functie van plek, speldag en uur en dus voor iedereen gelijk; zijn landing krijgt hij als korte melding; niets is een hostrecht.
import { stepPlane, PLANE, ASSIST } from './arcadeplane.js';
import { thermiekLift, thermiekWijzer, thermiekSterkte } from './thermiek.js';

export const GLIDER = {
  ...PLANE,
  stall: 15, cruise: 28, vmax: 56, accel: 0, drag: 0, climbMax: 0.5, rollMax: 0.9, turnRate: 0.85, rudderRate: 0.2,
  liftoff: 17, rotate: 15, landVz: 2.4, crashVz: 6, ceiling: 1800, flapStep: 0, flapDrag: 0, flapMax: 99, gearDrag: 0, landSpeed: 2.2,
  energy: 0, groundEffect: 8, groundSink: 0.5,
  assist: { ...ASSIST, energy: 0, safeMin: 1.2, flareAgl: 12, flareSink: 0.9, climbOut: 0.3, autoLift: 2, landThrottle: 0.2 },
};
export const GLIDER_MODEL = { name: 'glider', len: 7.4, wid: 15, maxSpeed: 56, accel: 0, brake: 10, turnRate: 0.85, color: '#f3f0e6' };
export const GLIDER_NAAM = 'Zweefvliegtuig Wolkje';
export const LIER = { snelheid: 31, versnelling: 8.5, hoogte: 260, klim: 0.5, maxDuur: 40 };   // m/s, m/s2, m boven de grond, rad, s

const kl = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const GLIDER_TIP = Object.freeze({
  grond: 'Lier aan met {W}: de lier trekt je op 250 meter. Zoek daarna de thermiek.',
  lier: 'De lier trekt: houd de neus recht en wacht tot je loskomt.',
});

// De snelheid waar het toestel naartoe trimt bij een neushoek: neus omhoog is langzamer, neus omlaag sneller (een zweefvliegtuig heeft geen gas).
export const trimSnelheid = (pitch) => kl(GLIDER.cruise - (pitch || 0) * 38, GLIDER.stall + 1.5, GLIDER.vmax);
// De zinksnelheid (m/s) bij een vliegsnelheid: het minimum rond 21 m/s, sneller of trager zinkt hij meer (een vereenvoudigde poolcurve).
export function zinkSnelheid(speed) {
  if (!(speed > 0)) return 0;
  const d = (speed - 21) / 14;
  return 0.72 + d * d * 0.9;
}
// Glijgetal: hoeveel meter vooruit per meter zakken bij deze snelheid (zonder thermiek).
export const glijGetal = (speed) => (zinkSnelheid(speed) > 0 ? speed / zinkSnelheid(speed) : 0);

export function maakGliderStaat(p) { p.lier = false; p.lierT = 0; p.ontkoppeld = false; p.vario = 0; p.lift = 0; return p; }

// Eén stap. p is de vliegstaat (makePlane), inp de stuurinvoer van planeInput, ctx = { uur, dag, spec? }.
// Geeft { events: [...], lift } : events 'lier' | 'ontkoppeld' | 'thermiek' | 'landing'. De agl komt uit groundAt.
export function gliderStap(p, inp, dt, groundAt, onRunway, ctx = {}) {
  const events = [];
  if (!p || p.crashed || !(dt > 0)) return { events, lift: 0 };
  if (p.lier === undefined) maakGliderStaat(p);
  const spec = ctx.spec || GLIDER;
  const agl = p.z - groundAt(p.x, p.y);
  const gas = inp.throttle || 0;
  // de lier
  if (!p.lier && p.onGround && !p.ontkoppeld && gas > 0.3 && p.speed < 2) { p.lier = true; p.lierT = 0; events.push('lier'); }
  if (!p.onGround && !p.lier) p.ontkoppeld = true;
  if (p.onGround && p.speed < 1 && !p.lier) p.ontkoppeld = false;   // weer klaar voor een nieuwe sleep
  const vlucht = { ...inp, throttle: 0, vzExtra: 0 };
  if (p.lier) {
    p.lierT += dt;
    p.speed = Math.min(LIER.snelheid, p.speed + LIER.versnelling * dt);
    if (p.onGround && p.speed >= spec.liftoff + 2) vlucht.pitch = 1;                  // lostrekken
    else if (!p.onGround) vlucht.pitch = LIER.klim / spec.climbMax; // klimmen aan de kabel tot de ontkoppelhoogte
    if (!p.onGround && (agl >= LIER.hoogte || p.lierT > LIER.maxDuur || (gas < 0.05 && p.lierT > 4))) { p.lier = false; p.ontkoppeld = true; events.push('ontkoppeld'); }
  } else if (!p.onGround) {
    // vrije vlucht: de snelheid trimt met de neus mee, de zink hoort bij de snelheid, de thermiek tilt omhoog
    p.speed += (trimSnelheid(p.pitch) - p.speed) * Math.min(1, 0.45 * dt);
    const lift = ctx.uur !== undefined ? thermiekLift(p.x, p.y, Math.max(0, agl), ctx.uur, ctx.dag || 0) : 0;
    p.lift = lift;
    vlucht.vzExtra = lift - zinkSnelheid(p.speed);
  } else {
    p.speed = Math.max(0, p.speed - (inp.brake ? 10 : 2) * dt);   // op de grond rolt hij uit
  }
  const was = p.onGround;
  stepPlane(p, vlucht, dt, groundAt, onRunway, spec);
  if (p.lier && !was && p.onGround) p.lier = false;
  if (p.lier && p.onGround) p.speed = Math.max(p.speed, 0);
  p.vario += (p.vz - p.vario) * Math.min(1, 2.5 * dt);
  if (p.landing && !was) events.push('landing');
  return { events, lift: p.lift || 0 };
}

// Wat het scherm moet melden voor de piloot: de variometer en de dichtstbijzijnde thermiekbel; null als er niets te melden is.
export function gliderMelding(p, ctx = {}) {
  if (!p || p.crashed) return null;
  if (p.onGround) return p.lier ? GLIDER_TIP.lier : p.speed < 1 ? GLIDER_TIP.grond : null;
  const v = Math.round(p.vario * 10) / 10;
  const richting = v > 0.3 ? 'Stijgen' : v < -0.3 ? 'Dalen' : 'Vlak';
  let tekst = `${richting} ${String(Math.abs(v).toFixed(1)).replace('.', ',')} m/s`;
  if (p.lier) return `Lier: ${Math.round(p.z - (ctx.grond || 0))} m`;
  if (ctx.uur !== undefined) {
    const w = thermiekWijzer(p.x, p.y, p.heading, ctx.uur, ctx.dag || 0);
    if (w) tekst += ` · ${w.tekst}`;
    else if (thermiekSterkte(ctx.uur) < 0.25) tekst += ' · nog geen thermiek';
  }
  return tekst;
}
