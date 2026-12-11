// Het fietsgevoel van de speler (G49, besluit eigenaar 11-12): licht en wendbaar. Je trapt snel op snelheid, stuurt scherp,
// rolt lang uit, en tegen de wind in gaat het iets trager. Tegenwind is de running gag: af en toe een droge opmerking.
// Puur: geen wereld, geen DOM. vehicle/tuning.js en vehicle.js lezen de getallen, player.js zet per beeld de wind langs de
// fiets (v.windAlong) en vraagt hier of er een opmerking komt. Test: scripts/bikefeel_test.mjs (gemeten op de echte fysica).
//
// Geldt voor de gewone trapfiets van de speler (geen e-fatbike, geen paard, geen AI). De e-fatbike heeft een motor en voelt
// de wind voor de helft. Samen spelen: lokaal per speler; iedereen voelt dezelfde wind (een gast volgt het weer van wie het
// spel opende, coopweer.js) en de opmerking komt alleen bij wie zelf fietst.

// Optrekken: de fiets van de speler trekt harder op dan de AI-fietsen en houdt bij snelheid meer trek over (vloer 0,45 in
// plaats van 0,3): 0 tot 20 km/u in ruim 1,6 s, 25 km/u binnen 2,5 s.
export const BIKE_ACCEL = 4.4;
export const BIKE_ACCEL_FLOOR = 0.45;
// Uitrollen: licht, dus weinig weerstand zonder te trappen (was 0,8 + 0,06 v: de fiets stond na 3 s op de helft).
export const bikeCoastDrag = (s) => 0.32 + 0.035 * Math.max(0, s);
// Sturen: het stuur volgt een toets sneller dan in een auto, en de banden houden een krappere bocht vast.
export const BIKE_STEER_RATE = 8;
export const BIKE_STEER_RETURN = 12;
export const BIKE_LATERAL_GRIP = 12.5;

// Wind: windAlong() geeft -1 (volle tegenwind op een stormachtige dag) tot +1. Een stevige bries recht van voren kost een paar
// procent topsnelheid, volle tegenwind op een winderige dag zo'n 15%. Wind mee helpt een beetje, nooit meer dan 4%.
export const WIND_TOP_BASE = 0.05;
export const WIND_TOP_PER = 0.11;
export const WIND_ACCEL_BASE = 0.08;
export const WIND_ACCEL_PER = 0.17;
export const WIND_TAIL_MAX = 0.04;

// De wind langs de rijrichting: -1 = volle tegenwind, +1 = volle wind mee, geschaald met de sterkte (0..1).
// windAngle: waarheen de wind waait (weather.js, 0 = naar het oosten), heading: de hoek van de fiets.
export function windAlong(windAngle, windStrength, heading) {
  if (!Number.isFinite(windAngle) || !Number.isFinite(heading)) return 0;
  const s = Math.max(0, Math.min(1, Number.isFinite(windStrength) ? windStrength : 0));
  return Math.cos(heading - windAngle) * s;
}

// De factoren voor topsnelheid en optrekken bij een wind langs de fiets (windAlong). motor: e-fatbike (half zo gevoelig).
// De vaste basis telt al bij een matige bries recht van voren (tegen 0,25 en meer), de rest groeit met de wind.
export function bikeWindFactor(along, { motor = false } = {}) {
  const a = Number.isFinite(along) ? Math.max(-1, Math.min(1, along)) : 0;
  const k = motor ? 0.5 : 1;
  if (a < 0) {
    const tegen = -a;
    const basis = Math.min(1, tegen * 4);
    return { top: 1 - k * (WIND_TOP_BASE * basis + WIND_TOP_PER * tegen), accel: 1 - k * (WIND_ACCEL_BASE * basis + WIND_ACCEL_PER * tegen) };
  }
  return { top: 1 + k * WIND_TAIL_MAX * a, accel: 1 + k * WIND_TAIL_MAX * a };
}

// --- de running gag ------------------------------------------------------------------------------------------------------
// Droog, kort, af en toe. Geen echte personen of merken; de wind komt altijd van voren, ook als je omdraait.
export const TEGENWIND_REGELS = [
  'Tegenwind. In Grunn is dat geen weer, het is een karaktertrek.',
  'Weer tegenwind. Je hebt hem niet besteld en je krijgt hem toch.',
  'De wind komt van voren. Volgens elke Stadjer komt hij altijd van voren.',
  'Tegenwind: je trapt voor twee en je komt aan als één.',
  'Iemand heeft de wind weer verkeerd om gezet.',
  'Tegenwind op de heenweg. Op de terugweg ook, let maar op.',
  'De bomen buigen voor de wind. Jij trapt gewoon door.',
  'Tegenwind is goed voor de kuiten, zeggen ze. Wie dat zegt, zit in de auto.',
];
export const WINDMEE_REGELS = [
  'Wind mee. Geniet ervan, het duurt nooit lang.',
  'Wind in de rug. Verdacht.',
];
export const GAG_TEGEN = -0.22;      // windAlong waaronder het tegenwind is om over te klagen (een stevige bries recht van voren)
export const GAG_MEE = 0.3;
export const GAG_HOLD_S = 7;         // zo lang achter elkaar tegen de wind in trappen voor er iets gezegd wordt
export const GAG_MIN_SPEED = 3;      // m/s: echt fietsen, niet staan
export const GAG_COOLDOWN_S = 300;   // hooguit één opmerking per vijf minuten fietsen
export const GAG_FIRST_S = 45;       // de eerste pas na wat fietsen, niet bij het opstappen
export const MEE_KANS = 0.25;        // een enkele keer is het wind mee

export const createWindGag = () => ({ riding: 0, hold: 0, holdMee: 0, last: -Infinity, n: 0, nMee: 0 });
// De ene stand van wie op dit apparaat fietst (player.js); `reset` begint opnieuw (tests, beeldscript).
let local = null;
export function localWindGag({ reset = false } = {}) {
  if (!local || reset) local = createWindGag();
  return local;
}

// Eén beeld fietsen. in: { along, speed, dt, time, pedal (de speler trapt), quiet (missie of film: niets zeggen), rng }.
// Geeft de tekst van een opmerking of null; st wordt bijgewerkt.
export function stepWindGag(st, { along = 0, speed = 0, dt = 0, time = 0, pedal = true, quiet = false, rng = Math.random } = {}) {
  if (!st || !(dt > 0)) return null;
  const rijdt = Math.abs(speed) >= GAG_MIN_SPEED && pedal;
  if (rijdt) st.riding += dt;
  st.hold = rijdt && along <= GAG_TEGEN ? st.hold + dt : 0;
  st.holdMee = rijdt && along >= GAG_MEE ? st.holdMee + dt : 0;
  if (quiet || st.riding < GAG_FIRST_S || time - st.last < GAG_COOLDOWN_S) return null;
  if (st.hold >= GAG_HOLD_S) {
    st.last = time; st.hold = 0;
    return TEGENWIND_REGELS[st.n++ % TEGENWIND_REGELS.length];
  }
  if (st.holdMee >= GAG_HOLD_S * 2) {
    st.holdMee = 0;
    if (rng() >= MEE_KANS) { st.last = time - GAG_COOLDOWN_S / 2; return null; } // nu niets; over een paar minuten weer kijken
    st.last = time;
    return WINDMEE_REGELS[st.nMee++ % WINDMEE_REGELS.length];
  }
  return null;
}
