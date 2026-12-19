// Wereldsfeer en detail (v077, docs/SFEER-ONTWERP.md): de tabellen en de pure rekenregels van de sfeerlaag. Geen three, geen kaart:
// de plekken (uit game/stad.json meta.landmarks, alleen-lezen), de verzonnen neonteksten, de nachtgewichten en de wiskunde van een
// doorhangende lichtsnoer, de duiven en de rondvaartboot. ambienceplan.js zoekt de echte plekken op de kaart, ambiencemodels.js bouwt de
// geometrie, ambience3d.js tekent. Alles is deterministisch (gezaaid): iedere speler ziet dezelfde statische dingen (Samen spelen).
//
// Schakelaars: ?perfoff=sfeer zet de hele laag uit, ?perfoff=<onderdeel> alleen dat onderdeel (SFEER_ONDERDELEN).

// De onderdelen waar ?perfoff=<naam> naar kijkt.
export const SFEER_ONDERDELEN = ['festoen', 'terras', 'neon', 'uplight', 'duiven', 'beeld', 'fietsen', 'schepen', 'rondvaart', 'muziektent', 'loopbrug', 'lichtmasten', 'concert'];

// Budget per zone (wat een speler hoogstens tegelijk in beeld krijgt); scripts/ambience_test.mjs bewaakt het.
export const SFEER_BUDGET = {
  drawCallsPerZone: 14,     // meshes die een zone aan de scene toevoegt
  drawCallsTotaal: 40,      // alle zones samen, plus duiven en rondvaartboot
  knopenPerZone: 16,        // scene-knopen (groepen en meshes) per zone
  bolletjes: 560,           // festoenbolletjes in alle zones samen
  fietsen: 260,             // geïnstancete fietsen op het stationsplein
  duiven: 48,               // duiven in alle zones samen
  driehoekenPerZone: 90000, // tekenwerk per zone (bijna alles geïnstanced of samengevoegd)
};

// De zones: een middelpunt (uit stad.json, spelwereld-meters), een straal waarbinnen de laag bestaat (BOUW_M) en een klaarteken:
// een plek waar gebouwen moeten staan voordat de plaatsing zin heeft (de tegels zijn dan geladen).
export const ZONES = [
  { id: 'binnenstad', naam: 'Binnenstad: Grote Markt, Poelestraat, Peperstraat, Vismarkt', x: 190, y: 120, r: 480, klaar: { x: 100.6, y: 76.6 }, onderdelen: ['festoen', 'terras', 'neon', 'uplight', 'duiven', 'rondvaart'], rondvaartStraat: 'Turfsingel' },
  { id: 'station', naam: 'Stationsplein: Witte Paard, fietsenstalling, lichtmasten', x: -45, y: 930, r: 300, klaar: { x: -45.2, y: 955.7 }, onderdelen: ['beeld', 'fietsen', 'lichtmasten', 'duiven'] },
  { id: 'museum', naam: 'Museumhaven en de blauwe loopbrug', x: 83, y: 790, r: 260, klaar: { x: 83.4, y: 802.6 }, onderdelen: ['loopbrug'] },
  { id: 'noorderhaven', naam: 'Noorderhaven: historische schepen, bolders, rondvaartboot', x: -575, y: 10, r: 300, klaar: { x: -575, y: 10 }, onderdelen: ['schepen', 'rondvaart'], rondvaartStraat: 'Noorderhaven' },
  { id: 'plantsoen', naam: 'Noorderplantsoen: muziektent bij de vijver', x: 121, y: -725, r: 280, klaar: { x: 120.9, y: -725.1 }, onderdelen: ['muziektent'] },
];
export const BOUW_M = 120; // een zone bouwt als de speler binnen zone.r + BOUW_M zit en gooit hem weg voorbij zone.r + 2 * BOUW_M
export const zoneVan = (id) => ZONES.find((z) => z.id === id) || null;

// De lichtsnoeren hangen alleen in de smalle straten van de binnenstad (naam zoals de kaart hem draagt).
export const FESTOEN_STRATEN = ['Poelestraat', 'Peperstraat', 'Kleine Peperstraat', 'Vismarkt', 'Oosterstraat', 'Herestraat', 'Folkingestraat', 'Haddingestraat', 'Pelsterstraat', 'Muurstraat', 'Jacobijnerstraat', 'Butjesstraat', 'Stoeldraaierstraat', 'Grote Kromme Elleboog', 'Kleine Kromme Elleboog'];
export const FESTOEN = { stap: 11, minBreed: 3.5, maxBreed: 15, hoogte: [4.6, 6.1], hoogteMin: 3.9, doorhang: 0.55, bolletjeStap: 1.3, maxPerStraat: 5, maxTotaal: 40, minAfstand: 8 };

// Verlichte torens (uplight): het vlak straalt van onderaf. Hoogte uit de landmarkmodellen (landmarkmodels.js).
export const TORENS = [
  { naam: 'Martinitoren', x: 213.81, y: 10.1, h: 95, r: 5.5, n: 6 },
  { naam: 'Martinikerk', x: 256.66, y: -4.99, h: 28, r: 13, n: 6 },
  { naam: 'Der Aa-kerk', x: -195.07, y: 364.49, h: 44, r: 11, n: 5 },
  { naam: 'Goudkantoor', x: 86.48, y: 111.65, h: 16, r: 6, n: 3 },
];

// De neonborden bij horeca: verzonnen teksten (geen echte zaken), roze, blauw of amber.
export const NEON_TEKSTEN = [
  { tekst: 'MOI', kleur: 0xff4fa8 },
  { tekst: 'OPEN', kleur: 0x4fc8ff },
  { tekst: 'BAR', kleur: 0xffb347 },
  { tekst: 'BIER', kleur: 0xffb347 },
  { tekst: 'NACHTHAP', kleur: 0xff4fa8 },
  { tekst: 'FRITES', kleur: 0x4fc8ff },
  { tekst: 'GEZELLIG', kleur: 0xff4fa8 },
  { tekst: 'TAP', kleur: 0x4fc8ff },
];
// Terraslampen: een korte lichtsnoer langs de gevel boven de deur en het terras van cafés en restaurants (soort 0 en 1 in horecazaken.json).
export const TERRAS = { max: 18, reikM: 520, hoogte: 2.85, stap: 0.75, soorten: [0, 1] };
export const NEON = { max: 22, reikM: 520, hoogte: 3.55, breed: 1.5, hoog: 0.42, soorten: [0, 2] };

// De Witte Paard-plek: de sokkel staat op het plein voor het station (de stad ligt noordelijk, dus y kleiner).
export const BEELD = { zoekRond: { x: -45, y: 905 }, zoekM: 70, vrijM: 3.4 };
export const FIETSEN = { zoekRond: { x: -45, y: 925 }, zoekM: 95, rijBreed: 6.2, rijDiep: 3.4, vrijM: 0.55, stap: 0.7, maxBoxen: 20, max: 252 };
export const LICHTMASTEN = { aantal: 6, hoogte: 11 };

// De duiven: thuisplekken op pleinen; elke zone levert er een paar. Behavior is lokaal (reageert op de eigen speler), de plekken zijn vast.
export const DUIF_PLEKKEN = [
  { id: 'grotemarkt', x: 100.6, y: 76.6, n: 12, r: 22 },
  { id: 'martinikerk', x: 250, y: 30, n: 8, r: 30 },
  { id: 'vismarkt', x: 16.7, y: 256, n: 8, r: 18 },
  { id: 'station', x: -45, y: 915, n: 10, r: 24 },
];
export const DUIF = { schrikM: 4.2, loopSnel: 0.45, vliegSnel: 5.5, vliegHoogte: 4.5, rust: [4, 14], maxVlucht: 22 };

// De rondvaartboot en de schepen van de Noorderhaven.
export const SCHEPEN = { max: 9, minLengte: 9, maxLengte: 16, kleuren: [0x23443a, 0x1f2a3a, 0x7a2f26, 0x2f5a73, 0x34332f, 0xe6e1d6, 0x6b4a2a], zeilen: [0x5c4a3a, 0x3d3a34, 0x7a2f26], bolderStap: 7 };
export const RONDVAART = { lengte: 13, breedte: 3.1, snelheid: 1.4, periodeS: 240, kleur: 0xe6e1d6, streep: 0x23428a };

// De blauwe loopbrug bij het museum: een bestaande voet- of fietsbrug krijgt een blauw dek, leuningen en een rood-wit gestreepte paal met tuien.
export const LOOPBRUG = { breedte: 2.9, dek: 0.04, paalHoogte: 13, kleur: 0x2c58b8 };

// De muziektent (gloriette) in het Noorderplantsoen.
export const MUZIEKTENT = { straal: 4.6, hoogte: 5.4, zoekRond: { x: 121, y: -725 }, zoekM: 140, vrijM: 6.2 };

// Concertlicht voor poppodia (ADR 0078: hooguit 2 dynamische lichten in een interieur). Gedeelde kegelmesh, kleurwisselende spots.
export const CONCERT = { kegels: 6, hoogte: 5.5, straal: 1.4, kleuren: [0xff4fa8, 0x4fc8ff, 0xffb347, 0x9d6bff, 0x62e08a], maxLichten: 2, stapS: 3.2 };

// --- nacht (het blauwe uur zelf zit in de sleutels van daynight.js) ------------------------------------------------------------------------------------------------------------

const klem = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const zacht = (t) => { const x = klem(t); return x * x * (3 - 2 * x); };

// De gewichten van de lichtonderdelen op een nachtwaarde (daynight nightFactor 0..1, bij avondschemer al > 0): de snoeren en neonborden
// gaan aan in de schemering (night > 0.12), de uplight iets later. Overdag 0.
export function nachtGewichten(night) {
  const n = Number(night) || 0;
  return {
    festoen: zacht((n - 0.1) / 0.35),
    neon: zacht((n - 0.08) / 0.3),
    uplight: zacht((n - 0.18) / 0.4),
    bol: zacht((n - 0.1) / 0.35),
  };
}

// --- de lichtsnoer ------------------------------------------------------------------------------------------------------------------

// Punten van een doorhangende lijn (kettinglijn als parabool) van a naar b ({x, y, z}); sag = doorhang in het midden (m).
export function hangLijn(a, b, sag, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), z: a.z + (b.z - a.z) * t });
  }
  return out;
}

// Bolletjes langs een lijn op even afstand (m), met een kleurindex (warm wit, amber, roze) uit een vaste volgorde.
export function bolletjesLangs(punten, stap) {
  const out = [];
  let rest = stap * 0.5, k = 0;
  for (let i = 1; i < punten.length; i++) {
    const p = punten[i - 1], q = punten[i];
    const l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
    let s = rest;
    while (s <= l) { const t = s / l; out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t, k: k++ % 5 }); s += stap; }
    rest = s - l;
  }
  return out;
}
export const BOLLETJE_KLEUREN = [0xffe2a8, 0xffd27a, 0xffe2a8, 0xffc4a0, 0xfff0d0];

// --- duiven -------------------------------------------------------------------------------------------------------------------------

// Een duif als toestandsmachine: 'lopen' (kop knikt, stapjes), 'picken', 'vliegen' (boog naar een andere thuisplek). De toestand hangt
// van de tijd, de eigen speler en het gezaaide lot af; alleen de duif van dit apparaat beweegt anders (cosmetisch, niets over het net).
export function duifStap(d, dt, speler, thuis, rnd) {
  if (d.staat === 'vliegen') {
    d.t += dt;
    const f = klem(d.t / d.duur);
    d.x = d.x0 + (d.x1 - d.x0) * f; d.y = d.y0 + (d.y1 - d.y0) * f;
    d.h = Math.sin(f * Math.PI) * DUIF.vliegHoogte;
    if (f >= 1) { d.staat = 'lopen'; d.h = 0; d.rust = DUIF.rust[0] + rnd() * (DUIF.rust[1] - DUIF.rust[0]); d.thuis = d.doel; }
    return d;
  }
  d.rust -= dt;
  const dx = d.x - speler.x, dy = d.y - speler.y;
  const snel = (speler.v || 0) > 4.5;
  if (speler && (Math.hypot(dx, dy) < (snel ? DUIF.schrikM * 1.8 : DUIF.schrikM))) {
    const t = thuis.length > 1 ? thuis[Math.floor(rnd() * thuis.length)] : { x: d.x + dx * 4, y: d.y + dy * 4 };
    // vlieg bij voorkeur van de speler vandaan naar een andere thuisplek
    let best = t, bd = -1;
    for (let i = 0; i < Math.min(4, thuis.length); i++) {
      const c = thuis[Math.floor(rnd() * thuis.length)];
      const dd = Math.hypot(c.x - speler.x, c.y - speler.y);
      if (dd > bd && Math.hypot(c.x - d.x, c.y - d.y) < DUIF.maxVlucht) { bd = dd; best = c; }
    }
    d.staat = 'vliegen'; d.t = 0; d.x0 = d.x; d.y0 = d.y; d.x1 = best.x; d.y1 = best.y; d.doel = best;
    d.duur = Math.max(0.8, Math.hypot(best.x - d.x, best.y - d.y) / DUIF.vliegSnel);
    return d;
  }
  if (d.rust <= 0) {
    d.rust = 1.5 + rnd() * 5;
    d.staat = d.staat === 'lopen' ? 'picken' : 'lopen';
    const a = rnd() * Math.PI * 2;
    d.ax = Math.cos(a); d.ay = Math.sin(a);
  }
  if (d.staat === 'lopen') {
    const nx = d.x + d.ax * DUIF.loopSnel * dt, ny = d.y + d.ay * DUIF.loopSnel * dt;
    if (Math.hypot(nx - d.thuis.x, ny - d.thuis.y) < 5) { d.x = nx; d.y = ny; } else { d.ax = -d.ax; d.ay = -d.ay; }
  }
  return d;
}

// --- de rondvaartboot ---------------------------------------------------------------------------------------------------------------

// Positie op een route (lijst {x,y} met cumulatieve lengtes) bij een tijd: heen en terug, rustig, op de gezamenlijke speelklok.
export function routePositie(route, lengte, klokUren, periodeS = RONDVAART.periodeS) {
  const s = (((klokUren * 60) % periodeS) + periodeS) % periodeS; // een speelklokuur is 60 s echte tijd; de periode deelt de dag (1440 s) zonder rest
  const f = s / periodeS;
  const heen = f < 0.5;
  const t = (heen ? f * 2 : 2 - f * 2) * lengte;
  let i = 1;
  while (i < route.length - 1 && route[i].s < t) i++;
  const a = route[i - 1], b = route[i], l = Math.max(1e-6, b.s - a.s), u = klem((t - a.s) / l);
  const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u;
  const hoek = Math.atan2(b.y - a.y, b.x - a.x) + (heen ? 0 : Math.PI);
  return { x, y, hoek, heen };
}

// Een route (punten) krijgt cumulatieve lengtes; geeft { route, lengte }.
export function routeLengtes(punten) {
  let s = 0;
  const route = punten.map((p, i) => { if (i) s += Math.hypot(p.x - punten[i - 1].x, p.y - punten[i - 1].y); return { x: p.x, y: p.y, s }; });
  return { route, lengte: s };
}

// --- gezaaide hulp ------------------------------------------------------------------------------------------------------------------

export function zaad(naam) {
  let h = 2166136261;
  for (let i = 0; i < naam.length; i++) { h ^= naam.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function maakRnd(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
