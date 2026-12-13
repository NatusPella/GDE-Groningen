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

// De hoogtes van de ringen als een korte tekst (twee tekens per ring, basis 36), zodat een gast dezelfde ringen bouwt als de gastheer.
export function kodeerHoogtes(ringen) {
  return ringen.map((r) => Math.max(0, Math.min(1295, Math.round(r.z))).toString(36).padStart(2, '0')).join('');
}
// Terug: de hoogtes per ring, of null als de tekst niet bij het aantal ringen past.
export function leesHoogtes(tekst, aantal) {
  if (typeof tekst !== 'string' || tekst.length !== aantal * 2 || !/^[0-9a-z]+$/.test(tekst)) return null;
  const uit = [];
  for (let i = 0; i < aantal; i++) uit.push(parseInt(tekst.slice(i * 2, i * 2 + 2), 36));
  return uit;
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
