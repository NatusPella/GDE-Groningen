// De echte rit (#882 taxi, #926 trein): de pure kant. De speler zit als passagier in een echte taxi of trein
// die door de echte wereld rijdt naar het doel op de kaart. Een lange reis hoeft niet realtime: het begin en
// het einde rijden echt (met gewoon streamen), het midden is een korte tijdsprong ("een kwartier later") en de
// klok van het spel loopt mee. Dit bestand rekent alleen: het tijdsplan, de stand per moment, de klok, de
// tekst van de sprong, de camera op de achterbank en het spoor van de trein. Geen DOM, geen THREE: de wereldlaag
// (reisrit3d.js) tekent het en scripts/ritpad_test.mjs speelt het na.

import { TAXI_OOG } from './ritcabine.js';
import { sweepBlocked } from './camguard.js';

export const RIT = {
  openS: 9,          // het echte begin, in seconden
  sluitS: 9,         // het echte einde
  houdS: 1.8,        // het zwarte midden met de kloktekst
  fadeS: 1.2,        // zacht uit- en inblenden rond de sprong
  aankomstS: 1.4,    // blijft nog even staan bij de bestemming
  korteMaxS: 36,     // een rit die zo kort is, rijd je helemaal
  korteMinS: 8,
  minSprongM: 250,   // minder dan dit overslaan heeft geen zin: dan helemaal rijden
  snelheid: { taxi: 15, trein: 22, bus: 13 },     // m/s tijdens de echte stukken
  maxSnelheid: { taxi: 26, trein: 26, bus: 20 },  // m/s als een korte rit toch helemaal gereden wordt
  skipGuardS: 0.6,
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
// begin: rolt weg uit stilstand en eindigt op kruissnelheid; einde: begint op kruissnelheid en remt tot stilstand
const gEind = (u) => u + u * u - u * u * u;
const gEindV = (u) => 1 + 2 * u - 3 * u * u;
const fBegin = (u) => 1 - gEind(1 - u);
const fBeginV = (u) => gEindV(1 - u);
const hAlles = (u) => u * u * (3 - 2 * u);
const hAllesV = (u) => 6 * u * (1 - u);

// Het tijdsplan voor een rit van lengthM meter. etaS is de echte reistijd (de klok loopt die door).
export function ritTijdplan(lengthM, { mode = 'taxi', etaS = 0 } = {}) {
  const soort = mode === 'trein' ? 'trein' : mode === 'bus' ? 'bus' : 'taxi';
  const L = Number.isFinite(lengthM) && lengthM > 0 ? lengthM : 0;
  const v = RIT.snelheid[soort], vMax = RIT.maxSnelheid[soort];
  const clockMin = Math.max(1, Math.round((Number.isFinite(etaS) && etaS > 0 ? etaS : L / v) / 60));
  const kort = L <= vMax * RIT.korteMaxS;
  const basis = { mode: soort, lengthM: L, v, clockMin, aankomstS: RIT.aankomstS, kort };
  if (kort) {
    const vv = clamp(L / 30, v, vMax);
    const rijS = Math.max(RIT.korteMinS, L / vv);
    return { ...basis, rijS, openS: rijS, houdS: 0, sluitS: 0, daM: L, dcM: 0, sprongM: 0, totaalS: rijS + RIT.aankomstS };
  }
  const daM = v * RIT.openS, dcM = v * RIT.sluitS;
  return {
    ...basis, rijS: RIT.openS + RIT.houdS + RIT.sluitS, openS: RIT.openS, houdS: RIT.houdS, sluitS: RIT.sluitS,
    daM, dcM, sprongM: Math.max(0, L - daM - dcM),
    totaalS: RIT.openS + RIT.houdS + RIT.sluitS + RIT.aankomstS,
  };
}

// "Een kwartier later": de tekst bij de tijdsprong. Afgerond op vijf minuten.
export function klokTekst(minuten) {
  const m0 = Math.max(0, Math.round(Number.isFinite(minuten) ? minuten : 0));
  if (m0 < 3) return 'Even later';
  const m = m0 >= 10 ? Math.round(m0 / 5) * 5 : m0;
  if (m < 10) return `${m} minuten later`;
  if (m === 15) return 'Een kwartier later';
  if (m === 30) return 'Een half uur later';
  if (m === 45) return 'Drie kwartier later';
  if (m < 60) return `${m} minuten later`;
  if (m === 60) return 'Een uur later';
  if (m === 90) return 'Anderhalf uur later';
  const u = Math.floor(m / 60), rest = m % 60;
  const uren = u === 1 ? 'Een uur' : `${u} uur`;
  return rest < 10 ? `${uren} later` : `${uren} en ${rest} minuten later`;
}

// "14:05" uit een klokuur (0..24)
export function klokLabel(uur) {
  const h = ((Number.isFinite(uur) ? uur : 0) % 24 + 24) % 24;
  let hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  if (mm === 60) { mm = 0; hh = (hh + 1) % 24; }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// De stand op tijd t: waar langs het pad (s, in meters vanaf de start), hoe snel, hoe zwart het beeld is en
// hoeveel speltijd er al voorbij is. fase: rijden (korte rit) | open | sprong | sluit | aankomst.
export function ritStand(plan, t) {
  const tt = clamp(Number.isFinite(t) ? t : 0, 0, plan.totaalS);
  const L = plan.lengthM || 1;
  const min = (s) => plan.clockMin * clamp(s / L, 0, 1);
  const uit = (o) => ({ t: tt, u: plan.totaalS > 0 ? tt / plan.totaalS : 1, sprongTekst: '', ...o });
  if (plan.kort) {
    if (tt >= plan.rijS) return uit({ fase: 'aankomst', s: L, v: 0, fade: 0, minuten: plan.clockMin });
    const u = tt / plan.rijS;
    return uit({ fase: 'rijden', s: L * hAlles(u), v: (L / plan.rijS) * hAllesV(u), fade: 0, minuten: min(L * hAlles(u)) });
  }
  const A = plan.openS, H = plan.houdS, C = plan.sluitS, F = RIT.fadeS;
  const sprongMin = plan.clockMin * (plan.sprongM / L);
  if (tt < A) {
    const x = tt / A, s = plan.daM * fBegin(x);
    return uit({ fase: 'open', s, v: (plan.daM / A) * fBeginV(x), fade: tt > A - F ? smooth((tt - (A - F)) / F) : 0, minuten: min(s) });
  }
  if (tt < A + H) {
    const q = (tt - A) / H;
    const sKlok = plan.daM + (L - plan.dcM - plan.daM) * smooth(q);
    return uit({ fase: 'sprong', s: q < 0.5 ? plan.daM : L - plan.dcM, v: 0, fade: 1, minuten: min(sKlok), sprongTekst: klokTekst(sprongMin), sprongMin });
  }
  if (tt < A + H + C) {
    const x = (tt - A - H) / C, s = L - plan.dcM + plan.dcM * gEind(x);
    return uit({ fase: 'sluit', s, v: (plan.dcM / C) * gEindV(x), fade: tt - A - H < F ? 1 - smooth((tt - A - H) / F) : 0, minuten: min(s) });
  }
  return uit({ fase: 'aankomst', s: L, v: 0, fade: 0, minuten: plan.clockMin });
}

// Skippen met Spatie: niet in de eerste momenten (per ongeluk ingedrukt), en nooit twee keer.
export const magSkippen = (t, klaar) => !klaar && t >= RIT.skipGuardS;

// ---- de taxi: het pad en de camera -----------------------------------------------------------------------

// Rechts rijden: het pad een stukje naar rechts van de rijrichting (a in radialen op de kaart, +y naar beneden:
// rechts is (-sin a, cos a), zoals vehicle-local +z in carinterior.js).
export function rechterBaan(q, afstand = 1.3) {
  return { x: q.x - Math.sin(q.a) * afstand, y: q.y + Math.cos(q.a) * afstand, a: q.a };
}

// Het oog van de passagier in kaartcoördinaten: de bijrijdersstoel van de cabine van Gele Gans (ritcabine.js, TAXI_OOG in
// voertuigmaten) bij de stand van de taxi. taxi = { x, y, z, angle }. Op de achterbank (eerst 1,05 m achter de bestuurder)
// stond de rugleuning van de voorstoel 0,56 m voor de lens en vulde het hele beeld (beeldcheck #882): voorin kijk je door de voorruit.
export function taxiOog(taxi) {
  if (!taxi) return null;
  const a = taxi.angle || 0, c = Math.cos(a), s = Math.sin(a), o = TAXI_OOG;
  return { x: taxi.x + o.x * c - o.z * s, y: taxi.y + o.x * s + o.z * c, z: (taxi.z || 0) + o.y, fx: c, fy: s };
}

// Zachte hoofdbeweging van een passagier: een lichte deining, een blik naar de chauffeur (links, rond 3 s en 13,5 s) en af en toe
// een blik uit het raam rechts (rond 7 s en 17 s). yaw > 0 is naar rechts, pitch < 0 omlaag (radialen).
const glans = (t, w, piek) => { const x = Math.max(0, Math.sin(w * t - (w * piek - Math.PI / 2))); return x * x * x; };
export function kijkHoek(t) {
  const raam = glans(t, 0.63, 7.2) * 0.7, chauffeur = glans(t, 0.6, 3.0) * 0.9;
  return {
    yaw: 0.05 * Math.sin(t * 0.9) + 0.04 * Math.sin(t * 0.37 + 1) + raam - chauffeur,
    pitch: 0.01 + 0.015 * Math.sin(t * 0.7 + 0.5) - raam * 0.05, // iets omhoog: het dashboard nam eerst een derde van het beeld
  };
}

// Wat de taxi doet, zacht gemaakt voor de passagier en het stuur: de bocht (rad/s, + is naar rechts), de versnelling (m/s², - is
// remmen) en daaruit de stuurhoek. Eén per rit; stap() krijgt per beeld de koers (a, rad), de snelheid en dt.
export function maakDynamiek() {
  let a0 = null, v0 = 0, bocht = 0, versnelling = 0;
  const hoekVerschil = (x, y) => { let d = x - y; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  return {
    stap(a, v, dt) {
      if (!(dt > 0.0005) || !Number.isFinite(a) || !Number.isFinite(v)) return this.stand();
      if (a0 !== null) {
        const k = 1 - Math.exp(-dt / 0.35); // een trage volger: een bocht bouwt op en een schok van het pad vlakt af
        bocht += (clamp(hoekVerschil(a, a0) / dt, -1.2, 1.2) - bocht) * k;
        versnelling += (clamp((v - v0) / dt, -8, 8) - versnelling) * k;
      }
      a0 = a; v0 = v;
      return this.stand();
    },
    stand() { return { bocht, versnelling, stuur: clamp(bocht * 1.6, -1.1, 1.1) }; }, // stuur in rad: positief draait rechtsom
  };
}

// Wegdek en deining: een kleine trilling die met de snelheid groeit (stilstaan trilt niet). Twee niet-verwante frequenties.
const trilling = (t, v) => { const f = clamp(v / 15, 0, 1); return f * (0.0035 * Math.sin(t * 17.3) + 0.0025 * Math.sin(t * 29.1 + 2)); };

// De camera van de taxi: oog + kijkpunt (30 m verderop) in kaartcoördinaten. hoek = a van de taxi. dyn (optioneel) is de stand
// van maakDynamiek() plus de snelheid: in een bocht kijkt de passagier iets mee en leunt hij naar buiten, bij remmen knikt het
// hoofd naar voren, bij optrekken iets terug, en het wegdek geeft een fijne trilling.
export function taxiCamera(oog, t, kijkAfstand = 30, dyn = null) {
  const h = kijkHoek(t);
  let yaw = h.yaw, pitch = h.pitch, zijwaarts = 0;
  if (dyn) {
    yaw += clamp(dyn.bocht * 0.14, -0.12, 0.12);
    pitch += clamp(dyn.versnelling * 0.0045, -0.03, 0.03) + trilling(t, dyn.v || 0);
    zijwaarts = -clamp(dyn.bocht * 0.05, -0.05, 0.05); // naar buiten van de bocht: bij een bocht naar rechts schuift hij naar links
  }
  const fx = oog.fx, fy = oog.fy, rx = -fy, ry = fx;
  const dx = fx * Math.cos(yaw) + rx * Math.sin(yaw), dy = fy * Math.cos(yaw) + ry * Math.sin(yaw);
  return {
    position: { x: oog.x + rx * zijwaarts, y: oog.y + ry * zijwaarts, z: oog.z },
    lookAt: { x: oog.x + dx * kijkAfstand, y: oog.y + dy * kijkAfstand, z: oog.z + Math.tan(pitch) * kijkAfstand },
    fov: 70,
  };
}

// ---- de trein: het spoor en de camera --------------------------------------------------------------------

function projecteer(route, x, y) {
  const { pts, s } = route;
  let best = Infinity, at = 0;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0], ay = pts[i - 1][1], dx = pts[i][0] - ax, dy = pts[i][1] - ay;
    const l2 = dx * dx + dy * dy || 1;
    const k = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    const d2 = (ax + dx * k - x) ** 2 + (ay + dy * k - y) ** 2;
    if (d2 < best) { best = d2; at = s[i - 1] + (s[i] - s[i - 1]) * k; }
  }
  return { s: at, d: Math.sqrt(best) };
}

export const SPOOR_MAX_AFSTAND_M = 40;

// Eén treinstuk (een leg uit planTrainTrip) op een spoor van de wereld. leg: { line, pts, length }; routes: de
// spoorroutes van railway.js ({ name, pts, s, len, train }). null als het spoor er niet bij te vinden is.
export function treinStuk(leg, routes) {
  if (!leg || !Array.isArray(leg.pts) || leg.pts.length < 2 || !Array.isArray(routes)) return null;
  const a = leg.pts[0], b = leg.pts[leg.pts.length - 1];
  let best = null;
  for (const r of routes) {
    if (!r || !r.pts || r.pts.length < 2 || !r.s) continue;
    const pa = projecteer(r, a[0], a[1]), pb = projecteer(r, b[0], b[1]);
    const d = Math.max(pa.d, pb.d);
    if (d > SPOOR_MAX_AFSTAND_M) continue;
    const eigen = leg.line && r.name === leg.line ? -1 : 0; // dezelfde lijn gaat voor
    const score = d + eigen * 1000;
    if (!best || score < best.score) best = { score, route: r, s0: pa.s, s1: pb.s };
  }
  if (!best) return null;
  const len = Math.abs(best.s1 - best.s0);
  if (len < 100) return null;
  return { route: best.route, naam: best.route.name, type: best.route.train || 'gtw', s0: best.s0, s1: best.s1, dir: Math.sign(best.s1 - best.s0) || 1, len };
}

// De stukken van een treinreis: het eerste treinstuk voor het echte begin, het laatste voor het echte einde.
// Eén treinstuk is het hele pad; bij een overstap zijn het twee spoorlijnen en is de lengte de som.
// -> { A, C, lengthM, enkel } of null (dan de oude scène).
export function treinStukken(legs, routes) {
  const t = (Array.isArray(legs) ? legs : []).filter((l) => l && l.kind === 'train');
  if (!t.length) return null;
  const A = treinStuk(t[0], routes), C = t.length === 1 ? A : treinStuk(t[t.length - 1], routes);
  if (!A || !C) return null;
  const lengthM = t.length === 1 ? A.len : t.reduce((n, l) => n + (l.length || 0), 0);
  return { A, C, lengthM, enkel: t.length === 1 };
}

// Waar op het spoor de trein staat na `afstand` meter van het begin van het stuk.
export const spoorBoog = (stuk, afstand) => clamp(stuk.s0 + stuk.dir * afstand, 0, stuk.route.len);

// Camera bij de trein. car = { x, y, angle, z } (het midden van de trein), dir = rijrichting (+1 of -1; angle is
// de richting van het spoor in toenemende boog), view: 'raam' (bij het raam, uitkijkend en een stukje vooruit) of
// 'zij' (naast de trein, de hele trein in de polder).
export function treinCamera(car, dir, view, t = 0, v = 0) {
  const fx = Math.cos(car.angle) * dir, fy = Math.sin(car.angle) * dir, nx = -fy, ny = fx, z0 = car.z || 0;
  if (view === 'achter') return { position: { x: car.x - fx * 30 + nx * 3, y: car.y - fy * 30 + ny * 3, z: z0 + 6 }, lookAt: { x: car.x + fx * 6, y: car.y + fy * 6, z: z0 + 2 }, fov: 58 };
  if (view === 'boven') return { position: { x: car.x - fx * 8, y: car.y - fy * 8, z: z0 + 48 }, lookAt: { x: car.x + fx * 4, y: car.y + fy * 4, z: z0 }, fov: 55 };
  if (view === 'zij') {
    return { position: { x: car.x + nx * 18 - fx * 16, y: car.y + ny * 18 - fy * 16, z: z0 + 6 }, lookAt: { x: car.x + fx * 10, y: car.y + fy * 10, z: z0 + 2 }, fov: 52 };
  }
  // in de coupé: de rails rammelen zacht (een lage dreun en een snelle tik van de wielstellen, sterker met de snelheid)
  const f = clamp(v / 18, 0, 1), dreun = f * (0.004 * Math.sin(t * 5.1) + 0.0025 * Math.sin(t * 11.7 + 1)), tik = f * 0.0025 * Math.sin(t * 31.3);
  return { position: { x: car.x + nx * 1.9 - fx * 2, y: car.y + ny * 1.9 - fy * 2, z: z0 + 2.5 + dreun * 6 }, lookAt: { x: car.x + nx * 40 + fx * 22 - fx * tik * 60, y: car.y + ny * 40 + fy * 22 - fy * tik * 60, z: z0 + 1.6 + (dreun + tik) * 40 }, fov: 62 };
}

// Welk beeld hoort bij welk moment: je zit vanaf het begin in de coupé bij het raam (het perron schuift weg, het kader van
// ritcabine.js zit voor de lens) en de laatste paar seconden kijk je van buiten naar de trein die het perron binnenrolt.
// Een buitenopname aan het begin stond onder de overkapping van het vertrekstation (beeldcheck #926).
export const ZIJ_S = 2;
export function treinBeeld(plan, stand) {
  if (stand.fase === 'rijden' || stand.fase === 'aankomst') {
    if (plan.kort) return stand.fase === 'aankomst' || stand.t > plan.rijS - ZIJ_S ? 'zij' : 'raam';
    return 'zij';
  }
  if (stand.fase === 'sluit') return stand.t > plan.openS + plan.houdS + plan.sluitS - ZIJ_S ? 'zij' : 'raam';
  return 'raam';
}

// ---- de camerakeuze (C of Y tijdens de rit) -------------------------------------------------------------------------------

// De camera's van de rit: cabine (je zit er zelf in: de taxicabine, het raam van de coupé), achter (achter het voertuig), zij (filmisch,
// voor-zijkant) en boven (hoog van boven). De keuze is lokaal per speler en staat in de instellingen (ritCamera, standaard cabine).
export const RIT_CAMERAS = ['cabine', 'achter', 'zij', 'boven'];
export const RIT_CAMERA_NAMEN = { cabine: 'Cabine', achter: 'Achter', zij: 'Filmisch', boven: 'Van boven' };
export const geldigeRitCamera = (k) => (RIT_CAMERAS.includes(k) ? k : 'cabine');
export const volgendeRitCamera = (k) => RIT_CAMERAS[(RIT_CAMERAS.indexOf(geldigeRitCamera(k)) + 1) % RIT_CAMERAS.length];

// De buitencamera's om een voertuig { x, y, z, angle } (kaartcoördinaten, angle = rijrichting): positie en kijkpunt, met rechts als
// (-sin a, cos a) zoals rechterBaan. De taxi is 4 m lang; de afstanden zijn daarop gekozen.
// maat: de lengte van het voertuig gedeeld door die van de taxi (de bus is groter: de camera staat er verder van af).
// nabij: een factor 0..1 op de afstand achter en naast het voertuig (kiesBuitenCamera schuift de camera dichterbij als er een muur staat).
export function ritBuitenCamera(v, kies, maat = 1, nabij = 1) {
  const a = v.angle || 0, fx = Math.cos(a), fy = Math.sin(a), rx = -fy, ry = fx, z = v.z || 0;
  const bij = (u, r, h) => ({ x: v.x + fx * u * maat * (u < 0 || r !== 0 ? nabij : 1) + rx * r * maat * nabij, y: v.y + fy * u * maat * (u < 0 || r !== 0 ? nabij : 1) + ry * r * maat * nabij, z: z + h * (maat > 1 ? 1 + (maat - 1) * 0.6 : 1) });
  if (kies === 'achter') return { position: bij(-9, 0, 3.4), lookAt: bij(3, 0, 1.2), fov: 62 };
  if (kies === 'zij') return { position: bij(6.5, 5.5, 1.5), lookAt: bij(0, 0, 1.1), fov: 50 };
  if (kies === 'boven') return { position: bij(-5, 0, 26), lookAt: bij(2, 0, 0), fov: 55 };
  return null;
}

// ---- terugval en samenspelen -----------------------------------------------------------------------------

// Wat de rit nodig heeft om echt te rijden. Ontbreekt er iets, dan blijft de oude korte scène (reisrit.js).
// pad: de punten van de autoroute, of null. Taxi: een pad van minstens 30 m; trein: de stukken.
export function ritKanEcht(mode, { pad = null, stukken = null } = {}) {
  if (mode === 'taxi') {
    if (!Array.isArray(pad) || pad.length < 2) return false;
    let l = 0;
    for (let i = 1; i < pad.length; i++) l += Math.hypot(pad[i][0] - pad[i - 1][0], pad[i][1] - pad[i - 1][1]);
    return l >= 30 && pad.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  }
  if (mode === 'trein') return !!(stukken && stukken.A && stukken.C && stukken.lengthM > 200);
  if (mode === 'bus') return ritKanEcht('taxi', { pad }); // de bus rijdt over de weg, net als de taxi: een pad van minstens 30 m
  return false;
}

// Samen spelen (#452): de rit is een eigen scène voor wie hem rijdt; de wereld van de anderen loopt door. De klok
// springt alleen als jij alleen speelt (klokSprongMag in coopgroep.js); anders zegt de sprongtekst alleen "Even later".
export const sprongTekstVoor = (stand, klokMag) => (klokMag ? stand.sprongTekst : 'Even later');

// ---- de haltes onderweg (bus en trein) ---------------------------------------------------------------------
// De rit van de bus en de trein stopt kort bij de haltes of stations die in het echte begin of het echte einde van de
// rit liggen; de haltes in de tijdsprong worden overgeslagen en komen als tekst in beeld ("Langs Halte X en Y"). De
// stilstand is een tijdsvervorming van het echte plan (ritStand): de afgelegde weg staat stil, de klok loopt door.

export const HALTE = { stilS: 1.8, remS: 1.2, maxStops: 4, randM: 40, sprongMarge: 20, naamS: 0.5, maxNamen: 8 }; // naamS: zo lang staat de naam van een overgeslagen halte in het zwart
const zonder = (plan) => ({ ...plan, stops: null, totaalS: plan.basisS });

// De tijd in het echte plan (zonder haltes) waarop de weg s bereikt is; het plan loopt nooit terug, dus bisectie.
function tijdBij(basis, s) {
  let lo = 0, hi = basis.totaalS;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (ritStand(basis, m).s < s) lo = m; else hi = m; }
  return hi;
}

// haltes: [{ name, s }] (s in meters vanaf het begin van de rit). -> het plan met `stops` (de haltes waar de rit stopt, in volgorde)
// en `overgeslagen` (de namen in de tijdsprong). Zonder haltes blijft het plan zoals het was.
export function metHaltes(plan, haltes) {
  const L = plan.lengthM;
  const alle = (Array.isArray(haltes) ? haltes : []).filter((h) => h && Number.isFinite(h.s) && h.s > HALTE.randM && h.s < L - HALTE.randM).sort((p, q) => p.s - q.s);
  if (!alle.length) return { ...plan, stops: null, overgeslagen: [], basisS: plan.totaalS };

  const echt = (h) => plan.kort || h.s < plan.daM - HALTE.sprongMarge || h.s > L - plan.dcM + HALTE.sprongMarge;
  const hier = alle.filter(echt), weg = alle.filter((h) => !echt(h));
  // hoogstens maxStops: de eersten (begin) en de laatsten (einde) van de rit, zodat beide kanten van de tijdsprong een halte krijgen
  const half = Math.ceil(HALTE.maxStops / 2);
  const kies = hier.length <= HALTE.maxStops ? hier : [...hier.slice(0, half), ...hier.slice(hier.length - (HALTE.maxStops - half))];
  // de overgeslagen haltes komen één voor één in het zwart van de tijdsprong: die houdt er zo lang voor aan
  const namen = weg.map((h) => h.name);
  const extra = plan.kort ? 0 : Math.min(namen.length, HALTE.maxNamen) * HALTE.naamS;
  const basis = { ...plan, stops: null, houdS: plan.houdS + extra, rijS: plan.rijS + extra, totaalS: plan.totaalS + extra };
  const stops = [];
  let eerder = 0;
  for (const h of kies) {
    const tau = tijdBij(basis, h.s);
    stops.push({ name: h.name, s: h.s, tau, a: tau + eerder + HALTE.remS / 2 });
    eerder += HALTE.stilS + HALTE.remS;
  }
  return { ...basis, stops, overgeslagen: namen, basisS: basis.totaalS, totaalS: basis.totaalS + eerder };
}

// De stand van de rit met haltes: als ritStand, plus `halte` (de naam als de rit nu stilstaat bij een halte, anders '').
export function ritStandMetHaltes(plan, t) {
  if (!plan.stops || !plan.stops.length) return { ...ritStand(plan, t), halte: '' };
  const r = HALTE.remS, D = HALTE.stilS;
  const tt = clamp(Number.isFinite(t) ? t : 0, 0, plan.totaalS);
  let verloren = 0, snel = 1, halte = '';
  for (const h of plan.stops) {
    const u = tt - (h.a - r);
    if (u <= 0) continue;
    if (u < r) { verloren += (u * u) / (2 * r); snel -= u / r; }
    else if (u < r + D) { verloren += r / 2 + (u - r); snel -= 1; halte = h.name; }
    else { const w = clamp(u - r - D, 0, r); verloren += r / 2 + D + w - (w * w) / (2 * r); snel -= 1 - w / r; }
  }
  const b = ritStand(zonder(plan), tt - verloren);
  // in het zwart van de tijdsprong: de naam van de overgeslagen halte die nu aan de beurt is
  let sprongHalte = '';
  if (b.fase === 'sprong' && plan.overgeslagen && plan.overgeslagen.length) {
    const n = Math.min(plan.overgeslagen.length, HALTE.maxNamen), q = clamp((tt - verloren - plan.openS) / (plan.houdS || 1), 0, 0.9999);
    const i = Math.min(n - 1, Math.floor(q * n));
    sprongHalte = plan.overgeslagen[n > 1 ? Math.round(i * (plan.overgeslagen.length - 1) / (n - 1)) : 0] || '';
  }
  return { ...b, t: tt, u: plan.totaalS > 0 ? tt / plan.totaalS : 1, v: b.v * clamp(snel, 0, 1), halte, sprongHalte };
}

// De halten van een reis als lijst op de afgelegde weg: legs van één soort ('bus' of 'train') met `haltes` ({ name, d }) en `length`.
// schaal: de lengte van het echte pad gedeeld door de som van de stukken (het gladgemaakte pad is iets anders dan de lijn).
export function haltesVanLegs(legs, kind, schaal = 1) {
  const uit = [];
  let basis = 0;
  for (const l of Array.isArray(legs) ? legs : []) {
    if (!l || l.kind !== kind) continue;
    for (const h of l.haltes || []) if (h && Number.isFinite(h.d)) uit.push({ name: h.name, s: (basis + h.d) * schaal });
    basis += l.length || 0;
  }
  return uit;
}
export const haltesOmschrijving = (namen) => {
  const n = (namen || []).filter(Boolean);
  if (!n.length) return '';
  if (n.length <= 2) return `Langs ${n.join(' en ')}`;
  return `Langs ${n[0]}, ${n[1]} en ${n.length - 2} ${n.length - 2 === 1 ? 'andere halte' : 'andere haltes'}`;
};

// In de bus: je zit vooraan, schuin achter de bestuurder, en kijkt door de voorruit de weg op (de zijramen van de bus zijn dichte
// vlakken van binnenuit; de voorruit en de cabine zijn er wel). De bus schommelt zacht met zijn snelheid (een lage dreun).
export const BUS_OOG = { u: 2.7, r: 0.55, h: 1.75 };
export function busRaamCamera(v, t = 0, snelheid = 0) {
  const a = v.angle || 0, fx = Math.cos(a), fy = Math.sin(a), rx = -fy, ry = fx, z = v.z || 0;
  const f = clamp(snelheid / 12, 0, 1), dreun = f * (0.012 * Math.sin(t * 4.3) + 0.006 * Math.sin(t * 9.1 + 1));
  const bij = (u, r, h) => ({ x: v.x + fx * u + rx * r, y: v.y + fy * u + ry * r, z: z + h });
  return { position: bij(BUS_OOG.u, BUS_OOG.r, BUS_OOG.h + dreun), lookAt: bij(BUS_OOG.u + 20, BUS_OOG.r - 1.2, BUS_OOG.h - 0.7 + dreun * 4), fov: 66 };
}

// ---- de camera gaat niet door muren of bomen (beeldmeldingen eigenaar 29-11: "in de taxi clipt het soms") ------------------------
// De buitencamera's staan een paar meter naast of achter het voertuig; in een smalle straat zit zo'n plek in een gevel of een
// boom. blocked(x, y, z): true als dat punt in een gebouw of boom zit. De camera schuift dichter naar het voertuig toe tot hij vrij
// staat en er geen muur tussen camera en voertuig zit; lukt dat niet, dan kijkt hij van boven. -> { pose, nabij }.
// Staat de camera vrij: niet in een obstakel en geen obstakel op de eerste driekwart van de lijn naar het voertuig (de laatste meters
// zijn van het voertuig zelf: een boomkruin boven de weg of een gevel vlak naast de baan is geen muur tussen camera en beeld).
export function cameraVrij(blocked, pose, doel) {
  const p = pose.position;
  if (blocked(p.x, p.y, p.z)) return false;
  const e = { x: p.x + (doel.x - p.x) * 0.75, y: p.y + (doel.y - p.y) * 0.75, z: p.z + (doel.z - p.z) * 0.75 };
  return !sweepBlocked(blocked, p, e, 0.4);
}
export const NABIJ_STAPPEN = [1, 0.8, 0.62, 0.46, 0.32, 0.2];
export function kiesBuitenCamera(blocked, v, kies, maat = 1) {
  if (typeof blocked !== 'function') return { pose: ritBuitenCamera(v, kies, maat), nabij: 1 };
  const doel = { x: v.x, y: v.y, z: (v.z || 0) + 1.1 };
  const vrij = (pose) => cameraVrij(blocked, pose, doel);
  if (kies === 'boven') {
    // van boven: hoger als een hoog gebouw tussen de camera en het voertuig staat
    let pose = ritBuitenCamera(v, 'boven', maat);
    for (const extra of [0, 14, 34, 70]) {
      pose = ritBuitenCamera(v, 'boven', maat);
      pose.position.z += extra;
      if (vrij(pose)) return { pose, nabij: 1 };
    }
    return { pose, nabij: 1 };
  }
  for (const nabij of NABIJ_STAPPEN) {
    const pose = ritBuitenCamera(v, kies, maat, nabij);
    if (!vrij(pose)) continue;
    return { pose, nabij };
  }
  return { pose: kiesBuitenCamera(blocked, v, 'boven', maat).pose, nabij: 0 };
}

// De pose van de camera binnen het voertuig tegen muren: de passagier zit in de taxi, dus het oog hoort buiten elk gebouw.
export const oogVrij = (blocked, pose) => !blocked || !pose || !pose.position || !blocked(pose.position.x, pose.position.y, pose.position.z);

// De baan waarop het voertuig rijdt: rechts van de wegas (rechterBaan), maar dichter bij het midden als een hoek van het voertuig
// dan in een gevel zou staan (de rit negeert botsingen, een smalle weg langs een pand liet de taxi half door de muur rijden).
// binnen(x, y): ligt hier een gebouw. -> de afstand tot de wegas die wordt gebruikt.
export const BAAN_AFSTANDEN = [1.3, 0.8, 0.35, 0];
export function baanAfstand(binnen, q, len, wid, afstanden = BAAN_AFSTANDEN) {
  if (typeof binnen !== 'function') return afstanden[0];
  for (const o of afstanden) {
    const p = rechterBaan(q, o), c = Math.cos(q.a), sn = Math.sin(q.a);
    let raakt = false;
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (binnen(p.x + c * len / 2 * a - sn * wid / 2 * b, p.y + sn * len / 2 * a + c * wid / 2 * b)) { raakt = true; break; }
    if (!raakt) return o;
  }
  return afstanden[afstanden.length - 1];
}
