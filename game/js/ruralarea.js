// De streek van het platteland voor het veld- en dierendecor (#1438): de acht streken van regioleven.js plus twee voor het landschap erbij
// (de Hondsrug in het zuiden, de Waddenkust langs de dijk). Per streek de gewasrotatie, de kans op veldobjecten (schuilhut, palen, silo,
// kapschuur, windpomp, sloot) en de vogels. Alleen data en pure functies: geen klok, geen opslag, geen netwerk. Host en gast rekenen hetzelfde uit.
import { wgsToWorld } from './rdnew.js';
import { streekAt } from './regioleven.js';

// Landschapsstreken die regioleven.js niet kent. Het hart is een lijn van punten (lat, lon); wint van de gewone streek binnen `reach` meter.
export const EXTRA_AREAS = [
  { id: 'waddenkust', name: 'Waddenkust', at: [[53.44, 6.30], [53.45, 6.50], [53.44, 6.70], [53.43, 6.85]], reach: 3800 },
  { id: 'hondsrug', name: 'Hondsrug', at: [[53.10, 6.70], [53.02, 6.74], [52.95, 6.80], [52.85, 6.88]], reach: 5500 },
];
const centers = EXTRA_AREAS.map((s) => ({ ...s, pts: s.at.map(([la, lo]) => wgsToWorld(la, lo)) }));

// -> de streek-id voor het landschap: een landschapsstreek als je er dichtbij bent, anders de streek van regioleven.js, anders 'default'.
export function ruralAreaAt(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'default';
  let best = null, bd = Infinity;
  for (const c of centers) for (const [cx, cy] of c.pts) { const d = Math.hypot(cx - x, cy - y); if (d <= c.reach && d < bd) { bd = d; best = c.id; } }
  if (best) return best;
  const s = streekAt(x, y);
  return s ? s.id : 'default';
}

// De gewassen die in de rotatie van een streek op de akkers staan, waar een perceel geen echt gewas uit de BRP heeft (parcelambience.js
// realCropOf). Een gewas vaker in de lijst telt zwaarder. De lijsten zijn de akkergewassen van de BRP Gewaspercelen 2025 per streek naar
// oppervlak (20 plekken, gespreid); opnieuw maken met: node scripts/world/gewas_realisme_audit.mjs --sets (docs/ECHTE-WERELD-DEKKING.md).
// Koolzaad en mais zijn alleen beeld, niet in de markt van de boerderij.
export const CROP_SETS = {
  default: ['graan', 'mais', 'aardappelen', 'bieten', 'graan', 'mais', 'aardappelen', 'graan', 'mais', 'aardappelen', 'uien', 'graan', 'mais', 'aardappelen', 'graan', 'mais', 'bieten', 'aardappelen', 'graan', 'mais'],
  eemsdelta: ['graan', 'aardappelen', 'graan', 'bieten', 'graan', 'mais', 'graan', 'aardappelen', 'graan', 'bieten', 'uien', 'graan', 'aardappelen', 'graan', 'graan', 'mais', 'bieten', 'graan', 'aardappelen', 'graan'],
  hogeland: ['graan', 'aardappelen', 'bieten', 'graan', 'aardappelen', 'uien', 'graan', 'aardappelen', 'graan', 'bieten', 'mais', 'graan', 'aardappelen', 'graan', 'aardappelen', 'uien', 'graan', 'bieten', 'aardappelen', 'graan'],
  hondsrug: ['aardappelen', 'graan', 'bieten', 'aardappelen', 'mais', 'graan', 'aardappelen', 'uien', 'aardappelen', 'graan', 'bieten', 'aardappelen', 'mais', 'aardappelen', 'graan', 'aardappelen', 'bieten', 'mais', 'graan', 'aardappelen'],
  hunsingo: ['graan', 'aardappelen', 'mais', 'graan', 'bieten', 'graan', 'aardappelen', 'graan', 'mais', 'graan', 'uien', 'graan', 'aardappelen', 'mais', 'graan', 'bieten', 'graan', 'aardappelen', 'mais', 'graan'],
  lauwerskust: ['graan', 'aardappelen', 'bieten', 'graan', 'aardappelen', 'graan', 'aardappelen', 'mais', 'graan', 'aardappelen', 'bieten', 'graan', 'uien', 'aardappelen', 'graan', 'aardappelen', 'graan', 'bieten', 'aardappelen', 'graan'],
  oldambt: ['graan', 'aardappelen', 'graan', 'bieten', 'graan', 'graan', 'koolzaad', 'graan', 'mais', 'graan', 'aardappelen', 'bieten', 'graan', 'graan', 'uien', 'graan', 'aardappelen', 'graan', 'bieten', 'graan'],
  veenkolonien: ['aardappelen', 'graan', 'bieten', 'aardappelen', 'graan', 'aardappelen', 'bieten', 'graan', 'aardappelen', 'mais', 'uien', 'aardappelen', 'graan', 'bieten', 'aardappelen', 'graan', 'aardappelen', 'bieten', 'graan', 'aardappelen'],
  waddenkust: ['graan', 'aardappelen', 'bieten', 'graan', 'aardappelen', 'uien', 'graan', 'aardappelen', 'graan', 'aardappelen', 'bieten', 'graan', 'aardappelen', 'graan', 'uien', 'aardappelen', 'graan', 'bieten', 'aardappelen', 'graan'],
  westerkwartier: ['mais', 'aardappelen', 'mais', 'mais', 'graan', 'mais', 'aardappelen', 'mais', 'bieten', 'mais', 'aardappelen', 'mais', 'mais', 'aardappelen', 'mais', 'mais', 'graan', 'mais', 'aardappelen', 'mais'],
  westerwolde: ['aardappelen', 'graan', 'bieten', 'aardappelen', 'mais', 'graan', 'aardappelen', 'bieten', 'aardappelen', 'graan', 'uien', 'aardappelen', 'bieten', 'aardappelen', 'graan', 'mais', 'aardappelen', 'bieten', 'graan', 'aardappelen'],
};
export const cropSetOf = (streek) => CROP_SETS[streek] || CROP_SETS.default;

// Kansen (0..1) op veldobjecten per perceel of kavel. Waar het past: een open kustland heeft schuilhutten en ganzen, een grote akkerstreek silo's
// en kapschuren, de klei sloten, het zand en de Hondsrug mais en geiten.
//   shelter: schuilhut bij een weide met vee; poles: elektriciteitslijn langs een kavel; silo / barn: bij een akker vanaf 8 ha; rick: hooiberg
//   bij een hooikavel; pump: windpomp bij een weide; ditch: sloot in de strook tussen twee kavels; goat: een kleine weide krijgt geiten;
//   trough: drinkbak bij koeien en schapen; goose / lapwing / heron: vogels op het land (kans per weide of akker).
export const FIELD_PROFILE = {
  waddenkust: { shelter: 0.7, poles: 0.3, silo: 0.2, barn: 0.25, rick: 0.1, pump: 0.18, ditch: 0.9, goat: 0.02, trough: 0.7, goose: 0.6, lapwing: 0.35, heron: 0.12 },
  hogeland: { shelter: 0.55, poles: 0.35, silo: 0.35, barn: 0.4, rick: 0.2, pump: 0.12, ditch: 0.85, goat: 0.03, trough: 0.6, goose: 0.45, lapwing: 0.35, heron: 0.12 },
  hunsingo: { shelter: 0.5, poles: 0.35, silo: 0.3, barn: 0.35, rick: 0.2, pump: 0.1, ditch: 0.85, goat: 0.03, trough: 0.6, goose: 0.4, lapwing: 0.3, heron: 0.12 },
  lauwerskust: { shelter: 0.6, poles: 0.3, silo: 0.2, barn: 0.25, rick: 0.15, pump: 0.15, ditch: 0.8, goat: 0.03, trough: 0.6, goose: 0.5, lapwing: 0.35, heron: 0.15 },
  eemsdelta: { shelter: 0.4, poles: 0.4, silo: 0.35, barn: 0.35, rick: 0.15, pump: 0.08, ditch: 0.8, goat: 0.03, trough: 0.5, goose: 0.35, lapwing: 0.25, heron: 0.1 },
  oldambt: { shelter: 0.3, poles: 0.4, silo: 0.5, barn: 0.5, rick: 0.15, pump: 0.05, ditch: 0.75, goat: 0.02, trough: 0.45, goose: 0.25, lapwing: 0.25, heron: 0.08 },
  veenkolonien: { shelter: 0.15, poles: 0.45, silo: 0.45, barn: 0.5, rick: 0.15, pump: 0.02, ditch: 0.7, goat: 0.04, trough: 0.4, goose: 0.15, lapwing: 0.2, heron: 0.1 },
  westerkwartier: { shelter: 0.35, poles: 0.3, silo: 0.25, barn: 0.3, rick: 0.4, pump: 0.04, ditch: 0.6, goat: 0.12, trough: 0.6, goose: 0.25, lapwing: 0.25, heron: 0.2 },
  westerwolde: { shelter: 0.3, poles: 0.3, silo: 0.2, barn: 0.3, rick: 0.3, pump: 0.03, ditch: 0.5, goat: 0.1, trough: 0.5, goose: 0.2, lapwing: 0.2, heron: 0.15 },
  hondsrug: { shelter: 0.35, poles: 0.3, silo: 0.2, barn: 0.3, rick: 0.4, pump: 0.02, ditch: 0.35, goat: 0.14, trough: 0.5, goose: 0.15, lapwing: 0.2, heron: 0.12 },
  default: { shelter: 0.35, poles: 0.3, silo: 0.25, barn: 0.3, rick: 0.25, pump: 0.05, ditch: 0.6, goat: 0.06, trough: 0.5, goose: 0.25, lapwing: 0.25, heron: 0.12 },
};
export const profileOf = (streek) => FIELD_PROFILE[streek] || FIELD_PROFILE.default;
