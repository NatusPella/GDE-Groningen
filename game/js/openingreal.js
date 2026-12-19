// De echte openingstijden voor de panden die je kunt betreden: de OSM-tag van de zaak zelf waar die bestaat (game/data/openingstijden.json,
// scripts/world/build_openingstijden.mjs), anders een typestandaard per soort in dezelfde OSM-syntaxis (game/js/openinghours.js). Puur: geen scene, geen klok.
// Past op de interface van interioropening.js (branch v077-g-interieur: openingOf, isOpenAt(kind, sub, hour), closedLine(kind, sub)): dezelfde namen, met
// een extra argument `ctx` ({ day (0 = zondag), x, y, holiday, always }) voor de dag van de week, de plek van de zaak en de uitzonderingen.
// Een eigen pand (Bezit) en een pand van een scene of missie zijn altijd open (ctx.always, eigenaarsbesluit 21-11); wie binnen is komt er altijd uit.
// Samen spelen: de zonnetijd en de kalenderdag zijn voor elke speler gelijk, dus elke speler ziet dezelfde deur open of dicht; er gaat niets over het net.
import { parseOpeningHours, isOpenAt as specOpen, closedLine as specClosedLine, todayLine, intervalsOn } from './openinghours.js';

const ALWAYS = '24/7';
// Typestandaard (OSM-syntaxis) voor een zaak zonder eigen tag. Dag-en-uur zoals een Nederlandse zaak die ongeveer houdt; seizoenen bestaan niet (altijd zomer).
export const TYPE_STANDAARD = {
  winkel: { _: 'Mo-Sa 09:00-18:00; Su 12:00-17:00', supermarkt: 'Mo-Sa 08:00-21:00; Su 12:00-20:00', bakker: 'Mo-Sa 07:00-17:00', slager: 'Tu-Sa 08:00-17:30',
    snackbar: 'Mo-Su 11:00-01:00', kiosk: 'Mo-Su 07:00-22:00', bloemist: 'Mo-Sa 09:00-17:30', kapper: 'Tu-Sa 09:00-18:00' },
  horeca: { _: 'Mo-Su 10:00-01:00', cafe: 'Mo-Su 11:00-02:00', kroeg: 'Mo-Th,Su 15:00-01:00; Fr,Sa 15:00-03:00', restaurant: 'Tu-Su 12:00-22:00', snackbar: 'Mo-Su 11:00-01:00' },
  kantoor: { _: 'Mo-Fr 09:00-17:00' },
  publiek: { _: 'Mo-Fr 08:00-18:00', politie: ALWAYS, ziekenhuis: ALWAYS, hotel: ALWAYS, brandweer: ALWAYS, bioscoop: 'Mo-Su 12:00-01:00', sportschool: 'Mo-Fr 07:00-23:00; Sa,Su 08:00-20:00',
    museum: 'Tu-Su 10:00-17:00', gemeente: 'Mo-Fr 08:30-17:00', raadhuis: 'Mo-Fr 09:00-17:00', borg: 'Tu-Su 10:00-17:00', school: 'Mo-Fr 07:30-17:00', aula: 'Mo-Fr 08:00-22:00', apotheek: 'Mo-Fr 08:30-17:30; Sa 09:00-17:00' },
  kerk: { _: 'Mo-Su 09:00-17:00' },
  station: { _: 'Mo-Su 05:00-01:00' },
  bibliotheek: { _: 'Mo-Sa 10:00-20:00; Su 13:00-17:00' },
  garage: { _: 'Mo-Fr 08:00-17:30; Sa 09:00-13:00', schuur: ALWAYS, box: ALWAYS, stal: ALWAYS, kas: ALWAYS, molen: 'Tu-Sa 10:00-16:00', magazijn: 'Mo-Fr 06:00-20:00' },
};
const cache = new Map();
const specOf = (text) => { let s = cache.get(text); if (!s) { s = parseOpeningHours(text); cache.set(text, s); } return s; };
// de standaard van een soort en variant als spec; een soort zonder regel (woning, ...) is altijd open
export function standardSpec(kind, sub = null) {
  const t = TYPE_STANDAARD[kind];
  if (!t) return specOf(ALWAYS);
  return specOf((sub && t[sub]) || t._ || ALWAYS);
}

const CELL = 40;
// De index van de echte tijden: { x, y, kind, sub, text } in een raster, de dichtstbijzijnde zaak van dezelfde soort binnen maxD m wint.
export function createOpeningIndex(data) {
  const grid = new Map();
  const rows = [];
  if (data && Array.isArray(data.rijen)) {
    for (const r of data.rijen) {
      const text = data.uren[r[4]];
      if (!text) continue;
      const o = { x: r[0], y: r[1], kind: r[2], sub: r[3] || null, text };
      rows.push(o);
      const k = Math.floor(o.x / CELL) + ',' + Math.floor(o.y / CELL);
      (grid.get(k) || grid.set(k, []).get(k)).push(o);
    }
  }
  return {
    size: rows.length,
    // de spec van de zaak op (x, y): de tag van de dichtstbijzijnde zaak van deze soort binnen maxD, anders de typestandaard
    specAt(kind, sub, x, y, maxD = 22) {
      let best = null, bd = maxD;
      if (Number.isFinite(x) && Number.isFinite(y)) {
        const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), n = Math.ceil(maxD / CELL);
        for (let dx = -n; dx <= n; dx++) for (let dy = -n; dy <= n; dy++) for (const o of grid.get((cx + dx) + ',' + (cy + dy)) || []) {
          if (o.kind !== kind) continue;
          // dezelfde variant gaat voor; een andere variant telt alleen als er geen betere is (OSM-tags en spelsoorten wijken weleens af)
          const d = Math.hypot(o.x - x, o.y - y) + (sub && o.sub && o.sub !== sub ? 12 : 0);
          if (d < bd) { bd = d; best = o; }
        }
      }
      if (best) { const s = specOf(best.text); if (s.ok) return { spec: s, bron: 'osm', text: best.text }; }
      return { spec: standardSpec(kind, sub), bron: 'standaard', text: null };
    },
  };
}
let index = null;
export const setOpeningIndex = (idx) => { index = idx; };
export async function laadOpeningstijden(base) {
  const res = await fetch(new URL('data/openingstijden.json', base || (typeof location !== 'undefined' ? location.href : 'file:///')).href);
  if (!res.ok) throw new Error('openingstijden.json niet te laden');
  index = createOpeningIndex(await res.json());
  return index;
}
const specFor = (kind, sub, ctx = {}) => (index ? index.specAt(kind, sub, ctx.x, ctx.y).spec : standardSpec(kind, sub));
const dayOf = (ctx) => (Number.isFinite(ctx.day) ? ctx.day : 3);

// ---- de interface van interioropening.js, met ctx erbij ----
// [open, sluit] in uren van de dag (de eerste span van ctx.day); altijd open = [0, 24]
export function openingOf(kind, sub = null, ctx = {}) {
  if (ctx.always) return [0, 24];
  const spans = intervalsOn(specFor(kind, sub, ctx), dayOf(ctx), !!ctx.holiday);
  return spans.length ? spans[0] : [0, 0];
}
// is de zaak open op dit uur? ctx: { day, x, y, holiday, prevHoliday, always }
export function isOpenAt(kind, sub, hour, ctx = {}) {
  if (ctx.always) return true;
  return specOpen(specFor(kind, sub, ctx), dayOf(ctx), hour, ctx);
}
// de regel op een dichte deur: "Gesloten. Open van 09:00 tot 21:00." (met de echte tijden van de zaak)
export function closedLine(kind, sub, ctx = {}) {
  return specClosedLine(specFor(kind, sub, ctx), dayOf(ctx), Number.isFinite(ctx.hour) ? ctx.hour : 12, ctx);
}
// "Open van 09:00 tot 18:00" voor vandaag (bordje, HUD); '' als de zaak vandaag dicht is
export function todayHours(kind, sub, ctx = {}) { return todayLine(specFor(kind, sub, ctx), dayOf(ctx), ctx); }
// waar de tijden vandaan komen: 'osm' (de tag van de zaak) of 'standaard'
export function sourceOf(kind, sub, ctx = {}) { return index ? index.specAt(kind, sub, ctx.x, ctx.y).bron : 'standaard'; }
