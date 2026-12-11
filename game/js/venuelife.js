// Kroegen, snackbars, cafés en kerken die open zijn (G44, #1499, besluit eigenaar 11-12): 's avonds en 's nachts muziek uit de cafés en
// groepjes ervoor, na sluitingstijd een rij bij de snackbar, en in de grotere dorpen een café en een kerk die open zijn, met mensen.
// Puur en node-veilig (scripts/venuelife_test.mjs): geen wereld, geen klok, geen DOM, geen Math.random. pedestrians.js zet de groepjes neer,
// audio.js speelt de muziek (een plaat van de eigen zenders, door de muur gefilterd: bestaande opnames, geen nieuwe).
//
// Openingstijden zijn sfeer, geen regel: een zaak die "dicht" is, is gewoon stil. De nacht van vrijdag op zaterdag hoort bij vrijdag
// (dailyrhythm.js effectiveWeekday). Weekdag: 0 zondag .. 6 zaterdag.
//
// Kosten: de groepjes tellen mee in het voetgangersbudget van pedestrians.js (en dus in scaledTarget: bij lage fps minder), hooguit
// VENUE_GROUPS_MAX tegelijk in de buurt van de speler; de muziek is één stem tegelijk (de dichtstbijzijnde open kroeg).
//
// Samen spelen: van de wereld van wie het spel opende. De gastheer zet de groepjes neer (een gast ziet ze via de snapshot); de muziek
// rekent elk apparaat zelf uit de klok en de plek van zijn eigen luisteraar (geluid gaat niet over het net).
import { effectiveWeekday } from './dailyrhythm.js';

const norm = (h) => ((Number(h) || 0) % 24 + 24) % 24;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const weekend = (wd) => wd === 4 || wd === 5 || wd === 6; // donderdag tot en met zaterdag: uitgaansavonden

// Open? soort: cafe | snack | restaurant | salon | kerk. De uren na middernacht tellen bij de avond ervoor.
export function venueOpen(soort, hour, weekday) {
  const h = norm(hour), wd = effectiveWeekday(h, weekday), late = h < 6 ? h + 24 : h;
  switch (soort) {
    case 'cafe': return late >= 11 && late < (weekend(wd) ? 27 : 25.5);          // tot 3.00 in het weekend, anders tot half twee
    case 'snack': return late >= 11 && late < (weekend(wd) ? 28.5 : 26);          // de snackbar blijft langer open dan de kroeg
    case 'restaurant': return h >= 11.5 && h < 22.5;
    case 'salon': return h >= 9 && h < 18 && wd !== 0;
    case 'kerk': return wd === 0 ? h >= 9 && h < 17 : h >= 10 && h < 17;         // open kerk in de zomer, zondag eerder voor de dienst
    default: return false;
  }
}

// Hoe hard de muziek uit een kroeg klinkt (0..1): vanaf acht uur 's avonds op, op zijn hardst rond middernacht, uit bij sluitingstijd.
export function barMusicLevel(hour, weekday) {
  const h = norm(hour), wd = effectiveWeekday(h, weekday);
  if (!venueOpen('cafe', h, weekday)) return 0;
  const late = h < 6 ? h + 24 : h;
  const up = smooth(19.5, 23, late);
  const close = weekend(wd) ? 27 : 25.5;
  const down = 1 - smooth(close - 0.6, close, late);
  return Math.max(0, Math.min(1, up * down * (weekend(wd) ? 1 : 0.7)));
}

// Hoeveel mensen er bij een zaak staan (0..1, de aanroeper maakt er groepjes van).
export function venueCrowd(soort, hour, weekday, wet = 0) {
  const h = norm(hour), wd = effectiveWeekday(h, weekday), late = h < 6 ? h + 24 : h;
  if (!venueOpen(soort, h, weekday)) return 0;
  const dry = 1 - Math.max(0, Math.min(1, wet)) * 0.6;
  if (soort === 'cafe') return Math.max(0.15 * smooth(15, 18, late), barMusicLevel(h, weekday)) * dry;
  if (soort === 'snack') {
    // na sluitingstijd van de kroegen: de rij voor de patat (in het weekend van half drie tot vier, door de week rond half twee), anders rond etenstijd wat volk
    const kroegUit = weekend(wd) ? 27 : 25.5, dicht = weekend(wd) ? 28.5 : 26;   // de kroeg gaat dicht, de snackbar iets later
    const rush = smooth(kroegUit - 0.6, kroegUit + 0.1, late) * (1 - smooth(dicht - 0.6, dicht, late));
    const eten = 0.35 * smooth(17, 18, late) * (1 - smooth(19.5, 20.5, late));
    return Math.max(rush * (weekend(wd) ? 1 : 0.6), eten) * dry;
  }
  if (soort === 'kerk') {
    const dienst = wd === 0 ? smooth(9.2, 9.6, h) * (1 - smooth(11.2, 11.8, h)) : 0;  // zondagochtend: de dienst gaat uit
    return Math.max(dienst, 0.25) * dry;
  }
  return 0;
}

// Welke zaak krijgt een groepje? kandidaten: [{ x, y, soort, village? }], speler { x, y }. Geeft de zaken (dichtstbij eerst) met een
// open deur en volk, tussen MIN_M en MAX_M van de speler (niet in zijn gezicht laten verschijnen, niet te ver).
export const VENUE_MIN_M = 22, VENUE_MAX_M = 110;
export const VENUE_GROUPS_MAX = 4;
export function venueTargets(cands, pl, hour, weekday, wet = 0, max = VENUE_GROUPS_MAX) {
  const out = [];
  for (const c of cands || []) {
    if (!c || !Number.isFinite(c.x)) continue;
    const d = Math.hypot(c.x - pl.x, c.y - pl.y);
    if (d < VENUE_MIN_M || d > VENUE_MAX_M) continue;
    const crowd = venueCrowd(c.soort, hour, weekday, wet);
    if (crowd <= 0.05) continue;
    out.push({ c, d, crowd });
  }
  out.sort((a, b) => b.crowd - a.crowd || a.d - b.d);
  return out.slice(0, max);
}

// Hoeveel mensen in een groepje bij deze drukte (2 tot 5); roll 0..1 van de aanroeper.
export const groupSize = (crowd, roll = 0.5) => Math.max(2, Math.min(5, 2 + Math.floor((Number(roll) || 0) * 2 + crowd * 2)));

// De kroeg waarvan de muziek klinkt: de dichtstbijzijnde open kroeg binnen BAR_MUSIC_R, met het niveau op die afstand.
export const BAR_MUSIC_R = 55;
export function barMusicPick(cafes, lis, hour, weekday) {
  const lvl = barMusicLevel(hour, weekday);
  if (lvl <= 0.02) return null;
  let best = null, bd = BAR_MUSIC_R;
  for (const c of cafes || []) {
    if (!c || !Number.isFinite(c.x)) continue;
    const d = Math.hypot(c.x - lis.x, c.y - lis.y);
    if (d < bd) { bd = d; best = c; }
  }
  return best ? { venue: best, d: bd, level: lvl } : null;
}
