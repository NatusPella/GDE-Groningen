// De HUD-stand van de taxi-bijbaan (#985): puur, geen DOM en geen THREE (scripts/taxihud_test.mjs). Maakt uit de stand van een rit het model voor de gedeelde strook
// (simhud.js): de stappen (ophalen, meerijden, afzetten), een meter voor het comfort van je klant, de afstand tot het doel (groot) met je rit en je tijd, elk met een
// pictogram, en één zin "wat nu". De regels (comfort, drempels) staan in sidejob_taxi.js; dit bestand leest ze alleen.
import { SIMICOON as I } from './simicoon.js';

// Icoonpaden voor de chips (24x24, lijn): klant (poppetje met arm omhoog), taxi (auto met bordje), afzetten (vlag).
const ICOON = {
  klant: 'speler',
  taxi: 'taxi',
  vlag: 'vlag',
};

export const STAPPEN = [
  { id: 'ophalen', label: 'Ophalen', icoon: ICOON.klant },
  { id: 'meerijden', label: 'Meerijden', icoon: ICOON.taxi },
  { id: 'afzetten', label: 'Afzetten', icoon: ICOON.vlag },
];

// De uitleg voor de eerste keer: vier iconen met een zin. Wordt getoond tot de eerste klant is ingestapt (dit apparaat).
export const UITLEG_ID = 'taxi';
export const UITLEG = [
  { icoon: ICOON.klant, tekst: 'Stop naast de klant bij de gele kolom' },
  { icoon: ICOON.taxi, tekst: 'Rijd rustig: botsen en racen kost comfort' },
  { icoon: ICOON.vlag, tekst: 'Sta stil bij de bestemming' },
  { icoon: I.plaats, tekst: 'Een tevreden klant geeft fooi' },
];

export const STOP = 1.5;   // m/s: zo langzaam sta je stil (STOP_SPEED in sidejob_taxi.js)
export const NABIJ = 30;   // m: vanaf hier wijst de strook op het stoppen
export const COMFORT_LAAG = 50; // onder dit comfort is de fooi weg (sidejob_taxi.js: vanaf 50 een kleine fooi, vanaf 80 een grote)

// g: { fase: 'ophalen'|'meerijden', aanBoord (bool: de klant zit achterin, #1535), rit, klant, naar (naam van het doel), afstand (m), snelheid (m/s), limiet (m/s), comfort (0..100), tijd (s of null), instap (bool: de klant loopt naar de auto),
//      inTaxi (bool), uitleg }
export function taxiHudModel(g) {
  if (!g || !g.fase) return null;
  const idx = g.fase === 'ophalen' ? 0 : (Number.isFinite(g.afstand) && g.afstand < NABIJ ? 2 : 1);
  const stappen = STAPPEN.map((s, i) => ({ label: s.label, icoon: s.icoon, stand: i < idx ? 'klaar' : i === idx ? 'nu' : 'straks' }));
  const comfort = Math.max(0, Math.min(100, Number.isFinite(g.comfort) ? g.comfort : 100));
  const meter = g.fase === 'meerijden' ? { pct: comfort, naam: 'Comfort van je klant', label: comfort < COMFORT_LAAG ? 'Klant is boos' : 'Comfort', staat: comfort < COMFORT_LAAG ? 'laag' : '' } : null;
  const afst = Number.isFinite(g.afstand) ? g.afstand : null; // verfijning 22-11: NaN of een ontbrekend getal is '-' en nooit 'NaN m'
  const afstand = afst == null ? '-' : afst >= 1000 ? `${(afst / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(Math.max(0, afst))} m`;
  const cijfers = [{ label: 'Afstand', waarde: afstand, icoon: I.vlag, primair: true }, { label: 'Rit', waarde: g.rit == null || g.rit === '' ? '1' : String(g.rit), icoon: I.ronde }];
  if (g.fase === 'meerijden' && typeof g.fooi === 'string' && g.fooi) cijfers.push({ label: 'Fooi', waarde: g.fooi, icoon: I.plaats }); // #1676: de lopende fooi
  if (Number.isFinite(g.tijd)) cijfers.push({ label: 'Tijd', waarde: `${Math.max(0, Math.ceil(g.tijd))} s`, icoon: I.klok });
  return {
    id: 'taxi', titel: 'Grunn Taxi', icoon: ICOON.taxi, plek: g.aanBoord && g.klant ? `Aan boord: ${g.klant}` : (g.klant || ''), stappen, meter, cijfers, uitleg: g.uitleg && g.fase === 'ophalen' ? UITLEG : [],
    nu: watNu(g), hulp: 'Rijd rustig en stop bij het doel', slecht: g.fase === 'meerijden' && comfort < COMFORT_LAAG,
  };
}

export function watNu(g) {
  if (g.fase === 'ophalen') {
    if (g.instap) return 'De klant stapt in';
    if (g.afstand != null && g.afstand < NABIJ) return (g.snelheid || 0) > STOP ? 'Stop naast de klant' : 'Blijf stilstaan: de klant stapt in';
    return `Rij naar ${g.naar} (gele kolom)`;
  }
  if (g.comfort != null && g.comfort < COMFORT_LAAG) return 'De klant is boos: rij rustiger';
  if (g.limiet != null && (g.snelheid || 0) > g.limiet) return 'Rustig aan: je klant wordt onwel';
  if (g.afstand != null && g.afstand < NABIJ) return (g.snelheid || 0) > STOP ? 'Stop bij de bestemming' : 'Je staat goed: de klant stapt uit';
  return `Naar ${g.naar}: rij rustig`;
}

// Verfijning 22-11: de klant stapt ook uit als je zelf al bent uitgestapt bij de bestemming (dat deed je vanzelf, en dan wachtte de rit tot de tijd om was).
// inTaxi: je zit erin; naastTaxi: je staat er hooguit AFSTAP_M naast; snelheid van de taxi; afstand van de taxi tot het doel.
export const DROP_M = 9, AFSTAP_M = 6;
export function afzettenKlaar({ inTaxi, naastTaxi, snelheid, afstand }) {
  return (!!inTaxi || !!naastTaxi) && Number.isFinite(afstand) && afstand < DROP_M && Math.abs(snelheid || 0) < STOP;
}

// Wat opspringt na een rit: de fooi (of alleen de afronding als er geen fooi was).
export function ritPop(tip) {
  return tip > 0 ? { tekst: `Fooi €${tip.toFixed(2).replace('.', ',')}`, geluid: 'ui_verzameld' } : { tekst: 'Rit afgerond', geluid: null };
}

// The ride clock (kwaliteitsronde 0.70): average speed the clock asks for, by customer. A careful customer has a 14 m/s limit
// (sidejob_taxi.js), so the clock may not ask the 11 m/s of a normal fare (limit 22): driving neatly and being on time must fit.
export const KLOK_SNELHEID = { gewoon: 11, haast: 14, voorzichtig: 7.5 };
// fare: { rush, careful }; dist in m; streak and level make it tighter, but never below 35 s.
export function ritTijd(fare, dist, streak = 0, level = 1) {
  const f = fare || {};
  const tight = (1 - 0.03 * Math.min(streak | 0, 8)) * (1 - 0.03 * (Math.max(1, level | 0) - 1));
  const sp = f.rush ? KLOK_SNELHEID.haast : f.careful ? KLOK_SNELHEID.voorzichtig : KLOK_SNELHEID.gewoon;
  const d = Number.isFinite(dist) ? Math.max(0, dist) : 0;
  return Math.max(35, (d * 1.45 / sp + (f.rush ? 10 : 28)) * tight);
}

// A flawless ride (sidejobs.js complete, the flawless bonus and the stars): nobody threw up and the customer is satisfied (the big-tip line).
export const COMFORT_FOUTLOOS = 80;
export function ritFoutloos({ comfort, vomited }) {
  return !vomited && Number.isFinite(comfort) && comfort >= COMFORT_FOUTLOOS;
}

// A destination on a tile that was not streamed in yet falls back to the place itself (#1299, kerbFor). Ask again every
// HERKIES_S seconds until a road is there; true = time to retry this end of the ride.
export const HERKIES_S = 1;
export function opnieuwKiezen(eind, nu, laatst) {
  return !!(eind && eind.fallback) && (!Number.isFinite(laatst) || nu - laatst >= HERKIES_S);
}

// The garage (ownedvehicles.js) fills this hook: it lends the player's own bought taxi and parks it at the start. A fixed import
// would make a cycle (ownedvehicles -> shops -> sidejobs -> sidejob_taxi), like eigenTruckHook in vrachtkosten.js. Without an own
// taxi the hook answers null and the job drives the company taxi.
export const eigenTaxiHook = { haal: () => null };
