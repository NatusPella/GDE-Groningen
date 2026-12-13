// Samen spelen (#1586, #443): de heli-ringtocht tegen elkaar. Pure logica, zonder three.js en zonder DOM (scripts/heliringrules_test.mjs).
// Iedereen die meedoet vliegt zijn EIGEN helikopter door dezelfde ringen (de tour van de Ballonjacht, heliplan.js) vanaf een vliegende start boven het
// UMCG; de gastheer houdt per speler de ringen bij met dezelfde ringregel als de solo-vlucht (passRing) en meldt de voortgang aan de baanlaag
// (coopwedstrijdbaan.js). Een gemiste ring telt als een tijdstraf; wie het eerst door alle ringen is (tijd plus straf) wint. Een gast ziet de
// ringen omdat hij hetzelfde plan bouwt uit de hoogtes die de gastheer meestuurt (kodeerHoogtes), want de gastheer tilt ringen uit gebouwen.
import { passRing, newRunState } from './heliplan.js';

export const STRAF_MISS_S = 6;       // seconden tijdstraf per gemiste ring
export const START_HOOGTE = 28;      // m boven het UMCG-dek voor de vliegende start
export const START_ZIJ = 14;         // m tussen twee helis op de startlijn
export const TOCHT_CAP_S = 420;      // de hele tocht duurt hooguit zeven minuten
export const NA_EERSTE_S = 90;       // de anderen krijgen zoveel tijd nadat de eerste klaar is

// De ringen als een korte tekst voor de gast (een wedstrijdbericht draagt 40 tekens): 'h', drie hex-tekens met welke ringen van het plan bleven
// (de gastheer laat een ring vallen die niet boven de daken past) en twee tekens per bleven ring voor de hoogte (basis 36, de gastheer tilt ze uit gebouwen).
export function kodeerRingen(alle, bleven) {
  let mask = 0;
  alle.forEach((r, i) => { if (bleven.includes(r)) mask |= 1 << i; });
  const hoog = bleven.map((r) => Math.max(0, Math.min(1295, Math.round(r.z))).toString(36).padStart(2, '0')).join('');
  return `h${mask.toString(16).padStart(3, '0')}${hoog}`;
}
// Terug: de ringen die de gast tekent (kopieen van het plan, de hoogte van de gastheer, gericht op de volgende), of null als de tekst niet past.
export function leesRingen(alle, tekst, van) {
  if (typeof tekst !== 'string' || !/^h[0-9a-f]{3}[0-9a-z]*$/.test(tekst) || alle.length > 12) return null;
  const mask = parseInt(tekst.slice(1, 4), 16), hoog = tekst.slice(4);
  const keep = alle.filter((_, i) => mask & (1 << i));
  if (!keep.length || hoog.length !== keep.length * 2) return null;
  let p = van;
  return keep.map((r, i) => {
    const q = { x: r.x, y: r.y, z: parseInt(hoog.slice(i * 2, i * 2 + 2), 36), yaw: Math.atan2(r.y - p.y, r.x - p.x) };
    p = q;
    return q;
  });
}

// De startlijn: n plekken naast elkaar, haaks op de richting naar de eerste ring, boven het dek. Geeft [{ x, y, z, angle }].
export function startRij(pad, eerste, n, hoogte = START_HOOGTE, zij = START_ZIJ) {
  const hoek = Math.atan2(eerste.y - pad.y, eerste.x - pad.x), nx = -Math.sin(hoek), ny = Math.cos(hoek);
  return Array.from({ length: n }, (_, k) => {
    const s = (k - (n - 1) / 2) * zij;
    return { x: pad.x + nx * s, y: pad.y + ny * s, z: (pad.deck ?? pad.z ?? 0) + hoogte, angle: hoek };
  });
}

// De stand van één speler in de tocht.
// Opruimen van de wedstrijdhelis (audit 13-12, bug 21): een heli met een inzittende blijft staan en vliegt door, maar houdt een vlag `heliRingOpruim`;
// zodra hij leeg is gaat hij alsnog weg, zodat er na elke tocht geen missie-heli's blijven achter. Geeft het aantal verwijderde helis.
export function ruimHelisOp(vehicles) {
  let weg = 0;
  if (!Array.isArray(vehicles)) return 0;
  for (const v of [...vehicles]) {
    if (!v || !(v.heliRingCar || v.heliRingOpruim)) continue;
    if (v.driver || v.coopBestuurder != null) { v.heliRingCar = false; v.heliRingOpruim = true; continue; } // wie er nog in zit vliegt door
    const i = vehicles.indexOf(v); if (i >= 0) { vehicles.splice(i, 1); weg++; }
  }
  return weg;
}
export const heeftOpruimHeli = (vehicles) => Array.isArray(vehicles) && vehicles.some((v) => v && v.heliRingOpruim);
export function maakVlieger(slot) { return { slot, st: newRunState(), klaar: false, tijd: null, gemist: 0, geraakt: 0 }; }

// Een stap: de heli van deze speler is op pos ({ x, y, z }). Geeft { cp, klaar, tijd } voor de baanlaag, of null als er niets nieuws is.
// t: de klok van de tocht (s). Een ring gehaald of gemist telt als een punt op de baan; de straf zit in de tijd.
export function tikVlieger(vl, ringen, pos, t) {
  if (vl.klaar) return null;
  const leg = { rings: ringen };
  const r = passRing(leg, vl.st, pos);
  if (!r) return null;
  if (r === 'hit') vl.geraakt++; else vl.gemist++;
  vl.st.ring++;
  vl.st.prev = null;
  const klaar = vl.st.ring >= ringen.length;
  if (klaar) { vl.klaar = true; vl.tijd = Math.round((t + vl.gemist * STRAF_MISS_S) * 100) / 100; }
  return { cp: vl.st.ring, klaar, tijd: vl.tijd };
}

// De regel op het bord of in de uitslag: ringen en straf.
export const ringTekst = (vl, totaal) => `${vl.geraakt}/${totaal} ringen${vl.gemist ? `, ${vl.gemist} gemist (+${vl.gemist * STRAF_MISS_S} s)` : ''}`;
