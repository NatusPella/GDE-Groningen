// Werkcruise (#1633): de trekker houdt zelf de werksnelheid vast tijdens veldwerk, zodat je kunt sturen en kijken in plaats van gas te doseren.
// Pure regel zonder THREE, klok of opslag: de aanroeper geeft de eigen invoer van die speler (ook een gast, via zijn eigen invoer naar de host,
// coopbestuur.js) en krijgt gas en rem terug. Elke speler heeft zijn eigen toestand; niets hangt aan wie het spel opende.
// De doelsnelheid is het midden van de snelheidsband van de taak (werkgang.js BAND): netjes werken, niet te hard (slordig) en niet te zacht (telt niet).

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const CRUISE_MIN_START = 0.5;    // m/s: onder deze snelheid zet je hem niet aan (een stilstaande trekker blijft staan)
const CRUISE_REM_UIT = 0.3;      // remstand waarboven de werkcruise uitgaat (een tikje rem schakelt hem uit, zoals bij een auto)

// Het midden van de band; band = { vMin, vMax } of null (geen werkband: geen werkcruise).
export function doelSnelheid(band) {
  if (!band || !Number.isFinite(band.vMin) || !Number.isFinite(band.vMax) || band.vMax <= band.vMin) return null;
  return (band.vMin + band.vMax) / 2;
}

export const nieuw = () => ({ aan: false, doel: 0 });

// Zet aan of uit (een knop). Aan kan alleen op het veld (band bekend) en als de trekker rijdt.
export function wissel(s, { band, speed, opVeld = true } = {}) {
  if (s.aan) return { aan: false, doel: 0, reden: 'uit' };
  const doel = doelSnelheid(band);
  if (doel == null || !opVeld) return { aan: false, doel: 0, reden: 'geen veld' };
  if (!(Number(speed) >= CRUISE_MIN_START)) return { aan: false, doel: 0, reden: 'staat stil' };
  return { aan: true, doel, reden: 'aan' };
}

// Eén stap. i: { speed, throttle (0..1), brake (0..1), band, opVeld, achteruit }. Uitkomst: { s (nieuwe toestand), throttle, brake, reden }.
// Eigen gas boven wat de cruise geeft wint (je mag erbij geven); rem, achteruit, het veld verlaten of een andere taak zet hem uit.
export function stap(s, i) {
  const invoer = { throttle: clamp(Number(i.throttle) || 0, 0, 1), brake: clamp(Number(i.brake) || 0, 0, 1) };
  if (!s.aan) return { s, ...invoer, reden: null };
  const doel = doelSnelheid(i.band);
  if (doel == null || i.opVeld === false) return { s: nieuw(), ...invoer, reden: 'veld verlaten' };
  if (invoer.brake > CRUISE_REM_UIT) return { s: nieuw(), ...invoer, reden: 'rem' };
  if (i.achteruit) return { s: nieuw(), ...invoer, reden: 'achteruit' };
  const fout = doel - (Number(i.speed) || 0);
  // eenvoudige regeling: gas evenredig met het tekort, nooit remmen (een heuvel af mag de band even overschrijden; dat telt als te hard en dat zie je)
  const cruiseGas = clamp(0.35 + fout * 0.3, 0, 1);
  return { s: { aan: true, doel }, throttle: Math.max(invoer.throttle, cruiseGas), brake: invoer.brake, reden: null };
}

export const CRUISE_TEKST = {
  aan: 'Werkcruise aan: de trekker houdt de werksnelheid, jij stuurt. Gas of rem zet hem uit.',
  uit: 'Werkcruise uit',
  'geen veld': 'Werkcruise werkt alleen op je veld met een werktuig dat werk heeft.',
  'staat stil': 'Rij eerst, dan kun je de werkcruise aanzetten.',
  rem: 'Werkcruise uit: rem',
  achteruit: 'Werkcruise uit: achteruit',
  'veld verlaten': 'Werkcruise uit: je bent van het veld af',
};

// Voor het voertuig van de speler, elk beeld (player.js). v._werkcruise is de toestand van die speler op dat voertuig.
// druk: de knop is net ingedrukt. band: de werkband van het werktuig (of null). Uitkomst: { gebruikt (de knop is hier afgehandeld), throttle, tekst }.
// Zonder band (los voertuig, geen veld) laat dit de gewone snelheid-vasthouden-knop met rust: gebruikt blijft false.
export function cruiseTik(v, { druk = false, band = null, opVeld = true, throttle = 0, brake = 0 } = {}) {
  if (!v || !v.farm) return { gebruikt: false, throttle, tekst: null };
  const s = v._werkcruise || nieuw();
  let tekst = null, gebruikt = false;
  if (druk) {
    if (s.aan) { v._werkcruise = nieuw(); tekst = CRUISE_TEKST.uit; gebruikt = true; }
    else if (doelSnelheid(band) != null) {
      const r = wissel(s, { band, speed: Math.abs(v.speed), opVeld });
      v._werkcruise = r.aan ? { aan: true, doel: r.doel } : nieuw();
      tekst = CRUISE_TEKST[r.reden] || null; gebruikt = true;
    }
  }
  const huidig = v._werkcruise || nieuw();
  if (!huidig.aan) return { gebruikt, throttle, tekst };
  const r = stap(huidig, { speed: Math.abs(v.speed), throttle, brake, band, opVeld, achteruit: v.speed < -0.3 });
  v._werkcruise = r.s;
  return { gebruikt, throttle: r.throttle, tekst: r.reden ? CRUISE_TEKST[r.reden] || CRUISE_TEKST.uit : tekst };
}
