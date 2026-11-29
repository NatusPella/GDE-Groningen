// Wachtstappen met uitleg (bugmelding eigenaar 29-11: "als je moet wachten tot het donker is kun je niks anders, maar zit je
// wel half in een missie; je moet eigenlijk naar huis, dat is niet duidelijk").
// Een verhaalstap die op de klok wacht (nu alleen: de kraak wacht op het donker) heeft op één plek zijn uitleg: wat je moet doen
// (een korte opdracht voor de doelbalk), waar (thuis, de flat), hoe laat het donker wordt en hoe je de tijd versnelt (slapen of
// wachten in de flat). Puur: geen DOM, geen wereld; story.js, de herinnering en de doelbalk lezen hier.
//
// Samen spelen: de stap is van wie het spel opende; wachten en slapen in de flat zetten de klok vooruit voor iedereen en vragen
// daarom akkoord van de groep (coopgroep.js groepAkkoord, soort 'slapen'): het is een gezamenlijke keuze, geen hostrecht. Een gast ziet
// de uitleg niet in een eigen balk; de gastkaart krijgt het doel via het EXTRA-bericht.
import { isNightAtHour } from './sunrules.js';

// Eisen van een opdracht die op de klok wachten (missionrequirements.js REQUIREMENTS). Een nieuwe tijdvoorwaarde komt hier bij en
// in WAIT_STEPS; scripts/waitstep_test.mjs zoekt in de bron naar voorwaarden die hier niet staan.
export const WAIT_KEYS = Object.freeze(['night']);
export const isWaitKey = (key) => WAIT_KEYS.includes(key);

// Verhaalstappen die op de klok wachten: stap -> eis. De stap blijft op zijn plek in de volgorde; alleen de uitleg komt hier vandaan.
export const WAIT_STEPS = Object.freeze({ M06: 'night' });

const wrap = (h) => ((Number(h) % 24) + 24) % 24;

// Hoeveel uur nog tot het donker is (0 als het al donker is), in stappen van een kwartier; null zonder geldige klok.
export function hoursUntilDark(hour, nightAt = isNightAtHour) {
  if (!Number.isFinite(Number(hour))) return null;
  const h = wrap(hour);
  if (nightAt(h)) return 0;
  for (let d = 0.25; d <= 24; d += 0.25) if (nightAt(wrap(h + d))) return d;
  return null;
}

// "21:45" op vijf minuten afgerond
export function clockLabel(hour) {
  const m = Math.round(wrap(hour) * 12) * 5; // vijfminutenstappen
  const mm = m % 1440;
  return `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
}

// ctx: { hour, atHome (bij de flat of erin), inFlat }
// -> { key, doel, sub, hint, plek: 'home', hoursLeft, darkAt, wacht, slaap, vrij }
export function waitInfo(key, ctx = {}) {
  if (!isWaitKey(key)) return null;
  const hour = Number(ctx.hour);
  const left = hoursUntilDark(hour);
  const donker = left === 0;
  const darkAt = left && Number.isFinite(hour) ? clockLabel(hour + left) : null;
  const nog = left === null || donker ? '' : left < 1 ? ' (nog een half uur)' : ` (nog ${Math.round(left)} uur)`;
  let doel, sub;
  if (ctx.inFlat) {
    doel = 'Wacht in de flat of slaap tot de avond';
    sub = 'Even wachten in de flat, of slapen in je bed';
  } else if (ctx.atHome) {
    doel = 'Ga naar de flat en wacht tot het donker is';
    sub = 'Neem de lift naar de flat';
  } else {
    doel = 'Ga naar huis en wacht tot het donker is';
    sub = 'Volg de gele route naar huis';
  }
  const hint = donker
    ? 'Het is donker: de kraak kan beginnen.'
    : `Kraken doe je in het donker${darkAt ? `, ongeveer vanaf ${darkAt}` : ''}${nog}. Ga naar huis in de flat: daar wacht je of slaap je tot de avond. Tot dan kun je gewoon bijbanen doen en rondrijden: de missie loopt pas als je bij het museum begint.`;
  return { key, doel, sub, hint, plek: 'home', hoursLeft: left, darkAt, wacht: true, slaap: true, vrij: true };
}

// Alle tijdvoorwaarden zonder uitleg, voor de audit: [stap, reden]
export function waitProblems(ids) {
  const out = [];
  for (const [step, key] of Object.entries(WAIT_STEPS)) {
    if (ids && !ids.has(step)) { out.push([step, 'staat in WAIT_STEPS maar is geen verhaalstap']); continue; }
    const r = waitInfo(key, { hour: 12 });
    if (!r) { out.push([step, `eis ${key} is geen wachteis`]); continue; }
    if (!/[a-z]/i.test(r.doel) || r.doel.length > 44) out.push([step, 'doel ontbreekt of is te lang']);
    if (r.plek !== 'home') out.push([step, 'geen weg naar voren (plek)']);
  }
  return out;
}
