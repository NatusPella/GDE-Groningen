// Het vee van Bezit in de wereld, het pure deel (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.4): welke kuddes er in beeld komen, hoeveel dieren (hoogstens
// twaalf per weide: livestock.visibleAnimals), waar ze staan rond het binnenpunt van het perceel en de kudde-regel voor de perceelinfo (herdSummary). Alles is vast
// per perceel-ID (geen Math.random, geen klok): dezelfde kudde staat er elke keer hetzelfde bij. Puur: geen THREE, geen DOM (scripts/herdview_test.mjs); herdview3d.js
// bouwt de dieren met de bestaande koe-, schaap- en kipmodellen. Samen spelen: het vee is per speler (#429); ook een gast ziet zijn eigen vee (herdsVisible).
import { SPECIES, herdsOf, visibleAnimals, VISIBLE_MAX, capacityOf, herdSellValue, vetCost } from './livestock.js';
import { SPAWN_R } from './farmworkers.js';
import { perceelDef } from './percelen.js';
import { wgsToWorld } from './rdnew.js';

export const MAX_HERDS_IN_VIEW = 4;                  // hoogstens vier weiden tegelijk met dieren (de dichtstbijzijnde): 48 dieren is het budget
export const HERD_RADIUS_M = SPAWN_R;                // dezelfde streamstraal als de rest van de boerderij
export const HERD_DESPAWN_M = 330;
export const MODEL_OF = { melkvee: 'cow', schapen: 'sheep', kippen: 'hen' };

export const herdsVisible = (w) => !!w;

// Het midden van de weide van een kudde: het binnenpunt (c) of ankerpunt (a) uit Bezit; de vaste percelen en de geschonken hoeve (#1373) hebben die niet
// (syncLegacyParcels), dan de plek uit percelen.js. Zonder die terugval stonden de twaalf koeien van de hoeve nooit in de wereld (#1476).
export function herdCenter(id, rec) {
  const c = rec && (rec.c || rec.a);
  if (c) return c;
  const d = rec && rec.lg ? perceelDef(id) : null;
  if (!d || !Number.isFinite(d.lat)) return null;
  const [x, y] = wgsToWorld(d.lat, d.lon);
  return [Math.round(x), Math.round(y)];
}

const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h >>> 0; };
const unit = (id, k) => hash(`${id}|${k}`) / 4294967296;

// De kudde-regel voor de perceelinfo: { sp, naam, n, visible, capacity, sick, text } of null zonder kudde op dit perceel.
export function herdSummary(bezit, id) {
  const h = bezit && herdsOf(bezit)[id];
  const rec = bezit && bezit.parcels[id];
  if (!h || !rec || !SPECIES[h.sp]) return null;
  const s = SPECIES[h.sp];
  const visible = visibleAnimals(h.n);
  const cap = capacityOf(h.sp, rec.ha);
  const count = `${h.n} ${h.sp === 'kippen' ? (h.n === 1 ? 'kip' : 'kippen') : h.n === 1 ? 'dier' : 'dieren'}`;
  const text = `${s.naam}: ${count}${h.sick > 0 ? ', ziek' : ''}${h.n > visible ? ` (${visible} in beeld)` : ''}`;
  return { sp: h.sp, naam: s.naam, n: h.n, visible, capacity: cap, sick: h.sick > 0, text };
}

// De dieren van één kudde: n punten rond c (binnenpunt in wereldmeters), binnen een straal die met de oppervlakte meegroeit (4 tot 40 m); elk met een vaste draai,
// een zaad voor het model en een maat. extra: meer kandidaten dan nodig, zodat de aanroeper een plek in water of bij een gebouw kan overslaan (de eerste n goede tellen).
export function animalLayout(id, c, ha, n, extra = 2) {
  const out = [];
  const total = Math.max(0, Math.floor(n)) * Math.max(1, extra);
  const r = Math.max(4, Math.min(40, 0.35 * Math.sqrt(Math.max(0.1, Number(ha) || 0.1) * 10000)));
  for (let i = 0; i < total; i++) {
    const a = unit(id, 'a' + i) * Math.PI * 2, d = Math.sqrt(unit(id, 'd' + i)) * r;
    out.push({ i, x: Math.round((c[0] + Math.cos(a) * d) * 10) / 10, y: Math.round((c[1] + Math.sin(a) * d) * 10) / 10, angle: unit(id, 'h' + i) * Math.PI * 2, seed: unit(id, 's' + i), red: unit(id, 'r' + i) < 0.25, size: unit(id, 'z' + i) < 0.2 ? 0.7 : 1 });
  }
  return out;
}

// Welke kuddes nu in beeld horen: de dichtstbijzijnde (hoogstens `max`) binnen de straal; een kudde die er al staat blijft tot HERD_DESPAWN_M. current: Set van perceel-id's.
// Geeft [{ id, sp, model, n (zichtbaar), x, y, ha, d }], op afstand en dan id.
export function planHerds(bezit, viewer, { current = null, max = MAX_HERDS_IN_VIEW, spawnR = HERD_RADIUS_M, despawnR = HERD_DESPAWN_M } = {}) {
  const out = [];
  if (!bezit || !viewer || !Number.isFinite(viewer.x) || !Number.isFinite(viewer.y)) return out;
  const herds = herdsOf(bezit);
  for (const id of Object.keys(herds)) {
    const rec = bezit.parcels[id], h = herds[id];
    if (!rec || rec.k !== 'w' || !MODEL_OF[h.sp]) continue;          // vee staat alleen op een weide (hoofdstuk 14, besluit 1)
    const c = herdCenter(id, rec);
    if (!c) continue;
    const d = Math.hypot(c[0] - viewer.x, c[1] - viewer.y);
    if (d > ((current && current.has(id)) ? despawnR : spawnR)) continue;
    const n = visibleAnimals(h.n, VISIBLE_MAX);
    if (n > 0) out.push({ id, sp: h.sp, model: MODEL_OF[h.sp], n, x: c[0], y: c[1], ha: rec.ha, d });
  }
  out.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
  return out.slice(0, Math.max(0, max));
}

// Wat er verandert tussen wat er staat (Map perceel-id -> handtekening) en het nieuwe plan: { add, remove, change } (een andere soort of een ander aantal bouwt de kudde opnieuw).
export const herdSig = (h) => `${h.model}|${h.n}`;
export function diffHerds(prev, next) {
  const ids = new Set(next.map((h) => h.id));
  const add = [], change = [];
  for (const h of next) { const s = prev.get(h.id); if (s === undefined) add.push(h); else if (s !== herdSig(h)) change.push(h); }
  return { add, change, remove: [...prev.keys()].filter((id) => !ids.has(id)) };
}

// ---- Beweging van de dieren (#1101): in plaats van één vaste pose gaat elk dier door een rustige cyclus van staan, kijken en grazen (kippen pikken). ----
// Puur en vast per dier: dezelfde seed en tijd geven altijd dezelfde stand (geen Math.random, geen klok). De THREE-kant (herdview3d.js) zet de uitkomst op de botten
// head en body. Kost per dier een handvol sin()-aanroepen; de aanroeper beperkt het tot de dieren dichtbij (MOTION_RADIUS_M, MOTION_MAX) en tikt op MOTION_HZ.
export const MOTION_RADIUS_M = 70;                   // verder weg ziet niemand een kop bewegen
export const MOTION_MAX = 24;                        // hoogstens 24 bewegende dieren tegelijk, de dichtstbijzijnde
export const MOTION_HZ = 15;                         // 15 keer per seconde is genoeg voor een kop die rustig zakt
const smooth = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
const frac = (x) => ((x % 1) + 1) % 1;
// De cyclus duurt 16 tot 28 seconden per dier. Eerste kwart: staan en rondkijken; daarna zakt de kop (graas), met een rustig kauwen; aan het eind komt hij weer op.
export function herdMotion(model, seed, t, { dip = 0.6, reduced = false } = {}) {
  const sd = Number.isFinite(seed) ? frac(seed) : 0, tt = Number.isFinite(t) ? t : 0;
  if (reduced) return { graze: 0, headY: 0, headZ: 0, bodyZ: 0, tailZ: 0 };       // minder beweging: de dieren staan stil
  const period = 16 + 12 * frac(sd * 7.13);
  const ph = frac(tt / period + sd);
  const graze = smooth((ph - 0.3) / 0.1) * (1 - smooth((ph - 0.85) / 0.1));          // 0 = kop op, 1 = kop bij het gras
  const kijk = (1 - graze) * Math.sin(tt * 0.45 + sd * 40) * 0.5;                      // rondkijken terwijl de kop op is
  if (model === 'hen') {
    const pik = graze * Math.max(0, Math.sin(tt * 9 + sd * 30)) ** 2;                  // snel pikken
    return { graze, headY: kijk * 0.8, headZ: -0.95 * pik - 0.2 * graze, bodyZ: -0.3 * graze, tailZ: 0.25 * graze };
  }
  const kauw = graze > 0.5 ? Math.sin(tt * 5 + sd * 20) * 0.04 * graze : 0;
  return { graze, headY: kijk, headZ: -dip * graze + kauw, bodyZ: -0.06 * graze, tailZ: Math.sin(tt * 1.6 + sd * 11) * 0.3 };
}
// Welke dieren bewegen: de dichtstbijzijnde binnen de straal, hoogstens max. list: [{ x, y }], viewer: { x, y }. Geeft de indexen, dichtstbij eerst.
export function movingAnimals(list, viewer, { radius = MOTION_RADIUS_M, max = MOTION_MAX } = {}) {
  if (!Array.isArray(list) || !viewer || !Number.isFinite(viewer.x) || !Number.isFinite(viewer.y)) return [];
  const r2 = radius * radius, out = [];
  list.forEach((a, i) => { const d2 = (a.x - viewer.x) ** 2 + (a.y - viewer.y) ** 2; if (d2 <= r2) out.push([i, d2]); });
  out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  return out.slice(0, Math.max(0, max)).map(([i]) => i);
}

// ---- Het kudde-beheerscherm (#1101): alle kuddes op een rij, zieke eerst, met wat de speler kan doen ----
// rows: holdingsmodel.holdingRows (alleen rijen met een kudde tellen). Geeft { rijen, totaal } voor het blok Vee in het Overzicht van Bezit; puur, per speler (#429).
// Elke rij: { id, naam, sp, soort, n, zichtbaar, plek (hoeveel er op de weide passen), vol (0..), ziek, waarde, artsKosten }.
export function kuddeBeheer(rows) {
  const rijen = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    const h = r && r.herd;
    if (!h || !SPECIES[h.sp] || !(h.n > 0)) continue;
    const plek = Math.max(0, capacityOf(h.sp, Number(r.ha) || 0));
    rijen.push({ id: r.id, naam: r.name || 'Weide', sp: h.sp, soort: SPECIES[h.sp].naam.toLowerCase(), n: h.n, zichtbaar: visibleAnimals(h.n), plek, vol: plek > 0 ? Math.round((h.n / plek) * 100) / 100 : 0,
      ziek: h.sick > 0, waarde: herdSellValue({ sp: h.sp, n: h.n }), artsKosten: h.sick > 0 ? vetCost(h) : 0 });
  }
  rijen.sort((a, b) => Number(b.ziek) - Number(a.ziek) || (a.naam < b.naam ? -1 : a.naam > b.naam ? 1 : 0) || (a.id < b.id ? -1 : 1));
  return { rijen, totaal: { kuddes: rijen.length, dieren: rijen.reduce((s, x) => s + x.n, 0), zieke: rijen.filter((x) => x.ziek).length, waarde: rijen.reduce((s, x) => s + x.waarde, 0) } };
}
