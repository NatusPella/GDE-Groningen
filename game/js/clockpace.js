// Lange dagen, korte nachten (G44, #1499, besluit eigenaar 11-12): de klok loopt 's nachts sneller en overdag iets trager, zodat een
// speldag precies even lang blijft (DAY_S echte seconden, daynight.js DAY_LENGTH_S). De zon volgt de klok zoals altijd (sunrules.js):
// de zonnetijden en de kalenderdagen veranderen niet (constitution 3), alleen hoe lang je ernaar kijkt.
//
// Puur en node-veilig. De klok (uren 0..24) en de "dagseconde" (echte seconden sinds middernacht, 0..DAY_S) zijn elkaars spiegel:
// advanceClock telt echte seconden op, clockToDayS en dayToClock rekenen heen en terug. Omdat de dag even lang blijft, loopt alles dat
// uit de klok echte seconden afleidt (de achtergrondtreinen en -vliegtuigen, ambienttrains.js klokNaSeconden) zonder sprong rond, en
// gaat een trein 's nachts niet harder rijden: hij rekent met de dagseconde, niet met de klok.
//
// Samen spelen: de gastheer telt de klok op (daynight.js updateDayNight); een gast volgt hem (net/speelklok.js meet het tempo uit de
// klokberichten). De achtergrondtreinen rekenen bij beiden uit dezelfde klok, dus host en gast zien ze op dezelfde plek.
export const DAY_S = 24 * 60;

// De delen van de dag: [van, tot, tempo] met tempo = speluren per echte minuut. Nacht 23.30 tot 4.00 gaat 2,5 keer zo snel, met een
// uur overgang aan beide kanten; de dag (5.00 tot 22.30) krijgt de rest van de 1440 seconden.
const NIGHT = 2.5, EDGE = 1.6;
const PARTS0 = [[0, 4, NIGHT], [4, 5, EDGE], [5, 22.5, 0], [22.5, 23.5, EDGE], [23.5, 24, NIGHT]];
const fixedS = PARTS0.filter((p) => p[2] > 0).reduce((s, [a, b, r]) => s + ((b - a) * 60) / r, 0);
const DAY_RATE = (17.5 * 60) / (DAY_S - fixedS);
export const PARTS = PARTS0.map(([a, b, r]) => [a, b, r || DAY_RATE]);

// de dagseconde aan het begin van elk deel
const START_S = [];
{ let s = 0; for (const [a, b, r] of PARTS) { START_S.push(s); s += ((b - a) * 60) / r; } }

const wrapH = (h) => ((Number(h) || 0) % 24 + 24) % 24;
const wrapS = (s) => ((Number(s) || 0) % DAY_S + DAY_S) % DAY_S;

// Het tempo op dit uur (speluren per echte minuut; 1 is het oude, vaste tempo).
export function paceAt(hour) {
  const h = wrapH(hour);
  for (const [a, b, r] of PARTS) if (h >= a && h < b) return r;
  return PARTS[0][2];
}

// Uren (0..24) -> echte seconden sinds middernacht (0..DAY_S).
export function clockToDayS(hour) {
  const h = wrapH(hour);
  for (let i = 0; i < PARTS.length; i++) {
    const [a, b, r] = PARTS[i];
    if (h >= a && h < b) return START_S[i] + ((h - a) * 60) / r;
  }
  return 0;
}

// Echte seconden sinds middernacht -> uren.
export function dayToClock(s) {
  const t = wrapS(s);
  for (let i = PARTS.length - 1; i >= 0; i--) {
    if (t >= START_S[i]) { const [a, b, r] = PARTS[i]; return Math.min(b, a + ((t - START_S[i]) * r) / 60); }
  }
  return 0;
}

// De klok na dt echte seconden (rond na 24 uur).
export function advanceClock(hour, dt) {
  const next = dayToClock(clockToDayS(hour) + (Number(dt) || 0));
  return next >= 24 ? 0 : next;
}

export const NIGHT_PACE = NIGHT;
export const DAY_PACE = DAY_RATE;
