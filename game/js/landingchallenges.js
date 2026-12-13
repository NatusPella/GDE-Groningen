// Landingsuitdagingen (#1635): een vaste lijst van zes kleine uitdagingen die een landing op een baan kan halen, naast het cijfer van
// landinggrade.js. Pure code zonder THREE of DOM; planeflight.js zet de gehaalde op de landingskaart en onthoudt ze per speler
// (recordUnique, set 'landingUitdaging'). Tests: scripts/landingchallenges_test.mjs.
// Samen spelen: de uitdagingen zijn van de speler die vloog, net als het cijfer; een gast krijgt het cijfer als korte melding en
// zijn gehaalde uitdagingen tellen op de host pas als de gast zelf een kist neemt (geen hostrecht).

export const LANDING_UITDAGINGEN = [
  { id: 'boterzacht', naam: 'Boterzacht', uitleg: 'Zak met minder dan 1,5 m/s de baan op.', haal: (r) => !r.hard && r.sink < 1.5 },
  { id: 'op-het-mikpunt', naam: 'Op het mikpunt', uitleg: 'Raak de grond binnen 20 m van het mikpunt.', haal: (r) => !r.hard && Math.abs(r.afstand) <= 20 },
  { id: 'middenlijn', naam: 'Op de streep', uitleg: 'Blijf binnen 3 m van de middenlijn.', haal: (r) => !r.hard && Math.abs(r.lijn) <= 3 },
  { id: 'rustig-aan', naam: 'Rustig aan', uitleg: 'Land met minder dan 1,3 keer de overtreksnelheid.', haal: (r) => !r.hard && r.vaart != null && r.vaart <= 1.3 },
  { id: 'schoon', naam: 'Schoon', uitleg: 'Een cijfer van een 9 of hoger.', haal: (r) => !r.hard && r.cijfer >= 9 },
  { id: 'driemaal-netjes', naam: 'Driemaal netjes', uitleg: 'Zachte landing, binnen 20 m en binnen 3 m van de middenlijn tegelijk.', haal: (r) => !r.hard && r.sink < 1.5 && Math.abs(r.afstand) <= 20 && Math.abs(r.lijn) <= 3 },
];

// r: wat gradeLanding teruggeeft, met `vaart` (snelheid gedeeld door de overtreksnelheid) erbij als die bekend is.
export function gehaaldeUitdagingen(r) {
  if (!r || !Number.isFinite(r.cijfer)) return [];
  return LANDING_UITDAGINGEN.filter((u) => u.haal(r)).map((u) => u.id);
}

export const uitdagingNaam = (id) => (LANDING_UITDAGINGEN.find((u) => u.id === id) || {}).naam || '';

// Eén zin voor onder op de landingskaart; leeg als er niets gehaald is. `nieuw` zijn de ids die voor het eerst gehaald zijn.
export function uitdagingRegel(ids, nieuw = []) {
  if (!ids || !ids.length) return '';
  const namen = ids.map((id) => uitdagingNaam(id) + (nieuw.includes(id) ? ' (nieuw)' : '')).filter(Boolean);
  return namen.length ? `Uitdagingen: ${namen.join(', ')}.` : '';
}
