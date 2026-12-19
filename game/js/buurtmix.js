// Het karakter van een buurt uit echte cijfers (CBS Wijk- en Buurtkaart 2024, PDOK, CC BY 4.0; game/data/buurtprofielen.json,
// scripts/world/build_buurtprofielen.mjs): alleen geaggregeerde klassen per buurt, nooit gegevens van personen.
// Eén pure functie `buurtMix(x, y)` geeft voor een plek in de wereld de leeftijdsverdeling, het huishouden, auto en fiets, de stedelijkheid, de drukte
// op straat, de winkeldichtheid en het geluidsbed. Daaruit volgen de rolpools van de voorbijgangers (studenten in de Oosterparkwijk, ouderen in Haren),
// de fiets-tegen-autoverhouding van de wijkvloot en het plafond van de NPC-dichtheid (nooit boven de prestatiegrens van het spel).
// Samen spelen: de data is statisch en de keuzes zijn per plek deterministisch (kiesLeeftijdsgroep krijgt de rng van de aanroeper); geen netwerkbericht.
// ?perfoff=buurtmix zet de koppelingen uit (pedestrians.js) voor de A/B-meting.

// Land zonder buurtdata (de polder, buiten de provincie): het landelijk gemiddelde, een dorpse plek.
export const STANDAARD = Object.freeze({ a: [16, 11, 24, 28, 21], hs: 2.3, e1: 33, hk: 30, car: 1.1, st: 4, w: 3, stu: 0, ds: 1.5, dsc: 1.0, dh: 2.5, dov: 6, bz: 0, bh: 0, d: 400 });
const CLASS_AGE = ['kind', 'jong', 'volwassen', 'midden', 'oud'];
export const LEEFTIJDSGROEPEN = CLASS_AGE;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const orDef = (v, d) => (v === null || v === undefined || !Number.isFinite(v) ? d : v);

// ---- de index: een raster van 250 m over de omtrekken van de buurten ----
const CELL = 250;
function decodeRing(flat) {
  const out = [];
  let x = 0, y = 0;
  for (let i = 0; i < flat.length; i += 2) { x = i === 0 ? flat[0] : x + flat[i]; y = i === 0 ? flat[1] : y + flat[i + 1]; out.push([x, y]); }
  return out;
}
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

export function createBuurtIndex(data) {
  const buurten = [];
  const grid = new Map();
  for (const b of (data && data.buurten) || []) {
    const ring = b.o && b.o.length >= 6 ? decodeRing(b.o) : null;
    let x0 = b.x - b.r, y0 = b.y - b.r, x1 = b.x + b.r, y1 = b.y + b.r;
    if (ring) { x0 = Infinity; y0 = Infinity; x1 = -Infinity; y1 = -Infinity; for (const [px, py] of ring) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; } }
    const o = { ...b, ring, box: [x0, y0, x1, y1] };
    buurten.push(o);
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
      const k = cx + ',' + cy; (grid.get(k) || grid.set(k, []).get(k)).push(o);
    }
  }
  // de buurt waar (x, y) in ligt: de omtrek gaat voor, anders het dichtstbijzijnde middelpunt binnen 1,3 keer de straal (een omtrek is vereenvoudigd tot 30 m)
  const at = (x, y) => {
    const list = grid.get(Math.floor(x / CELL) + ',' + Math.floor(y / CELL)) || [];
    let best = null, bd = Infinity;
    for (const b of list) {
      if (x < b.box[0] || x > b.box[2] || y < b.box[1] || y > b.box[3]) continue;
      if (b.ring && inPoly(x, y, b.ring)) return b;
      const d = Math.hypot(x - b.x, y - b.y) / Math.max(30, b.r);
      if (d < bd) { bd = d; best = b; }
    }
    return best && bd <= 1.3 ? best : null;
  };
  return { size: buurten.length, at, buurten };
}

// ---- het karakter van een plek ----
// profiel -> de afgeleide waarden (klassen en aandelen 0..1)
export function mixVan(b) {
  const p = b || {};
  const a = (p.a || STANDAARD.a).map((v, i) => orDef(v, STANDAARD.a[i]));
  const som = a.reduce((s, v) => s + v, 0) || 100;
  const leeftijd = { kind: a[0] / som, jong: a[1] / som, volwassen: a[2] / som, midden: a[3] / som, oud: a[4] / som };
  const st = clamp(Math.round(orDef(p.st, STANDAARD.st)), 1, 5);
  const urban01 = (5 - st) / 4;
  const car = clamp(orDef(p.car, STANDAARD.car), 0, 2);
  const stu = clamp(orDef(p.stu, STANDAARD.stu) / 100, 0, 0.6);
  const d = orDef(p.d, STANDAARD.d);
  const area = b && b.r ? (Math.PI * b.r * b.r) / 1e6 : 0;
  const bizDichtheid = area > 0.02 ? orDef(p.bh, 0) / area : 0; // handel- en horecavestigingen per km2
  const autoAandeel = clamp(0.15 + 0.5 * car, 0.1, 0.85);
  const fietsAandeel = clamp(1 - autoAandeel + stu * 0.3, 0.1, 0.9);
  return {
    bekend: !!b, code: b ? b.c : null, naam: b ? b.n : null, gemeente: b ? b.g : null,
    inwoners: orDef(p.i, 0), dichtheid: d,
    leeftijd, student: stu, gezin: clamp(orDef(p.hk, STANDAARD.hk) / 100, 0, 1), eenpersoons: clamp(orDef(p.e1, STANDAARD.e1) / 100, 0, 1), huishoudgrootte: orDef(p.hs, STANDAARD.hs),
    autoPerHuishouden: car, autoAandeel, fietsAandeel, fietsPerAuto: fietsAandeel / autoAandeel,
    stedelijkheid: st, woningwaardeKlasse: clamp(Math.round(orDef(p.w, STANDAARD.w)), 1, 5),
    afstandSupermarkt: orDef(p.ds, STANDAARD.ds), afstandSchool: orDef(p.dsc, STANDAARD.dsc), afstandHoreca: orDef(p.dh, STANDAARD.dh), afstandOV: orDef(p.dov, STANDAARD.dov),
    // 0..1: hoe vol de stoep is, hoeveel zaken er per km2 zijn en hoe stedelijk het klinkt
    voetgangers: clamp(0.2 + 0.8 * Math.min(1, d / 12000), 0, 1),
    winkeldichtheid: clamp(Math.log10(1 + bizDichtheid) / 3, 0, 1),
    geluid: [0.2, 1, 0.8, 0.55, 0.35, 0.2][st],
    // het plafond van de NPC-dichtheid ten opzichte van het gewone doel: nooit boven 1 (de prestatiegrens), in een dorp 0,7
    npcFactor: clamp(0.7 + 0.3 * urban01, 0.7, 1),
  };
}

let index = null;
let laden = null;
const standaardMix = mixVan(null);
export function setBuurtData(data) { index = data ? createBuurtIndex(data) : null; laden = null; }
// Eerste aanroep zonder data: de data op de achtergrond ophalen (het eigen bestand van het spel, geen externe dienst); tot dan de standaardwaarden.
function ensure() {
  if (index || laden || typeof fetch === 'undefined' || typeof location === 'undefined') return;
  laden = fetch(new URL('data/buurtprofielen.json', location.href).href).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) index = createBuurtIndex(d); }).catch(() => {});
}
export const buurtDataGeladen = () => !!index;
const memo = new Map(); // mixVan per buurt, zodat de aanroep per voorbijganger niets alloceert
export function buurtMix(x, y) {
  if (!index) { ensure(); return standaardMix; }
  const b = index.at(x, y);
  if (!b) return standaardMix;
  let m = memo.get(b.c);
  if (!m) { m = mixVan(b); memo.set(b.c, m); }
  return m;
}

// ---- wat het spel ermee doet ----
// Een leeftijdsgroep voor een nieuwe voorbijganger: kind (0-15), jong (15-25), volwassen (25-45), midden (45-65), oud (65+). r = een getal 0..1 van de rng van de aanroeper.
export function kiesLeeftijdsgroep(mix, r) {
  let t = r;
  for (const g of CLASS_AGE) { t -= mix.leeftijd[g]; if (t < 0) return g; }
  return 'midden';
}
// De gewichten voor de rolpools (interiornpc.js, pedestrians.js, het kledingrooster): hoeveel van het volk is student, kind, gezin, oudere, forens.
export function rolGewichten(mix) {
  const l = mix.leeftijd;
  return {
    student: Math.max(mix.student, l.jong * 0.9), kind: l.kind, oudere: l.oud, werkend: l.volwassen + l.midden * 0.9, gezin: mix.gezin * (l.kind + l.volwassen),
    forens: clamp(1 - mix.stedelijkheid / 5, 0, 1) * 0.4 + 0.1,
  };
}
// Aandeel 15-34 jaar (de studentenproxy): de bak 15-25 en ruim de helft van 25-45 (de bakken van het CBS)
export const aandeel15tot34 = (mix) => mix.leeftijd.jong + 0.45 * mix.leeftijd.volwassen;
// De fiets-tegen-autoverhouding voor de wijkvloot (fleetdata.js op v077-x-voertuigen): { auto, fiets } aandelen 0..1 en de verhouding fiets per auto.
export const fietsAutoVerhouding = (mix) => ({ auto: mix.autoAandeel, fiets: mix.fietsAandeel, ratio: mix.fietsPerAuto });
// De tempo van een leeftijdsgroep (pedestrians.js paceMul): ouderen langzamer, kinderen en jongeren wat sneller
export const TEMPO = { kind: 0.92, jong: 1.06, volwassen: 1, midden: 0.98, oud: 0.8 };
// De NPC-dichtheid op een plek als factor op het gewone doel, 0,7 tot 1 (nooit erboven: scaledTarget blijft de grens)
export const npcDichtheid = (x, y) => buurtMix(x, y).npcFactor;
// Het geluidsbed van de plek, 0..1 (geluid.js: de stedelijke basislaag)
export const geluidVanBuurt = (x, y) => buurtMix(x, y).geluid;
