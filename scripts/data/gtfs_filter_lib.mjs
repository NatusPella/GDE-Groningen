// Volledige dienstregeling (GTFS) filteren: de pure regels van de bouwstap (docs/ECHTE-DATA-VERKEER.md).
// Geen bestanden, geen netwerk: scripts/data/gtfs_filter.mjs leest de statische GTFS van OVapi (alleen bij het BOUWEN, nooit door het
// spel) en roept deze functies aan. Tests: scripts/gtfs_filter_test.mjs.
//
// Wat eruit komt is een compact bestand (game/data/dienstregeling_groningen.json(.gz)): haltes, lijnen (echt lijnnummer, soort bus of
// trein), patronen (haltevolgorde plus vertrektijden ten opzichte van de start) en ritten (een patroon en een starttijd) voor een
// werkdag, zaterdag en zondag. De vervoerder staat er NIET in (constitutie 2); lijnnummers en haltenamen zijn plaatsnamen en mogen.

export const DAGSOORTEN = ['werk', 'za', 'zo'];
// een zomerdag in 2027 (woensdag, zaterdag, zondag): dezelfde dagen als het treinrooster (scripts/trainschedule_build.mjs)
export const STANDAARD_DAGEN = { werk: '20270818', za: '20270821', zo: '20270822' };
// de bussen: een gewone dag begin maart 2027 (dinsdag, zaterdag, zondag), de laatste dagen waarop de feed de stadsbussen volledig kent
export const BUS_DAGEN = { werk: '20270309', za: '20270313', zo: '20270314' };
// De provincie Groningen met een rand: een rit telt mee als hij een halte in GEBIED heeft; van die rit blijven alleen de haltes in RAND.
export const GEBIED = { latMin: 52.95, latMax: 53.50, lonMin: 6.05, lonMax: 7.30 };
export const RAND = { latMin: 52.85, latMax: 53.60, lonMin: 5.95, lonMax: 7.35 };
export const inBox = (b, lat, lon) => lat >= b.latMin && lat <= b.latMax && lon >= b.lonMin && lon <= b.lonMax;

// Een csv-regel (met aanhalingstekens) in velden.
export function splitCsv(l) {
  const o = []; let c = '', q = false;
  for (let i = 0; i < l.length; i++) {
    const ch = l[i];
    if (q) { if (ch === '"') { if (l[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { o.push(c); c = ''; } else c += ch;
  }
  o.push(c);
  return o;
}

// "HH:MM:SS" (ook boven 24:00) in seconden; ongeldig is null.
export const secVan = (t) => { const m = /^(\d+):(\d\d):(\d\d)$/.exec(t || ''); return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : null; };

// Welke diensten rijden op een datum (GTFS-NL gebruikt alleen exception_type 1).
export function dienstenOp(kalender, datum) {
  const s = new Set();
  for (const [id, d, type] of kalender) if (d === datum && type === '1') s.add(id);
  return s;
}

// De dagsoort van een weekdag (0 = zondag, zoals calendar.js weekdayOf).
export const dagsoortVan = (weekdag) => (weekdag === 0 ? 'zo' : weekdag === 6 ? 'za' : 'werk');

// GTFS route_type: 3 bus; 2 trein (ook 100..199 uitgebreid); 0, 1, 700.. : bus-achtig. Alleen 'bus' en 'trein' komen in het bestand.
export function soortVan(routeType) {
  const t = Number(routeType);
  if (t === 2 || (t >= 100 && t < 200)) return 'trein';
  if (t === 3 || (t >= 700 && t < 800) || t === 11) return 'bus';
  return null;
}

// De naam van een halte voor de speler: zonder de plaatsvoorvoegsel-streepjes of dubbele spaties; leeg blijft leeg.
// "Groningen, Hoofdstation (Perron A3)" en "(Perron A1)" zijn voor de reiziger dezelfde halte: de perronaanduiding valt weg.
export const schoonNaam = (n) => String(n || '').replace(/\s*\((?:perron|perr\.|spoor|halte|vertrek|aankomst)[^)]*\)/gi, '').replace(/\s+/g, ' ').trim();

// Een rit: stops = [{ stop (index in het haltenummeringsbestand), dep (s) }] in rijvolgorde; geeft het patroon (haltes plus offsets) en de start.
// Offsets zijn seconden vanaf de eerste bewaarde halte, niet dalend gemaakt (een gelijke tijd blijft gelijk).
export function patroonVan(stops) {
  if (!stops || stops.length < 2) return null;
  const start = stops[0].dep;
  let prev = 0;
  const haltes = [], tijden = [];
  for (const s of stops) {
    const off = Math.max(prev, s.dep - start);
    haltes.push(s.stop); tijden.push(off); prev = off;
  }
  return { start, haltes, tijden };
}

// Het bestand bouwen. Gegroepeerd per patroon: dezelfde lijn, richting, haltes, tijden en bestemming zijn een patroon.
export class RoosterBouwer {
  constructor() {
    this.haltes = [];           // [naam, lat, lon]
    this.haltePerBron = new Map();
    this.lijnen = [];           // [nummer, soort]
    this.lijnPerSleutel = new Map();
    this.bestemmingen = [];
    this.bestPerNaam = new Map();
    this.patronen = [];         // { l, d, b, h: [...], t: [...] }
    this.patPerSleutel = new Map();
    this.ritten = { werk: [], za: [], zo: [] };
  }
  halte(bronId, naam, lat, lon) {
    let i = this.haltePerBron.get(bronId);
    if (i === undefined) {
      i = this.haltes.length;
      this.haltes.push([schoonNaam(naam), Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5]);
      this.haltePerBron.set(bronId, i);
    }
    return i;
  }
  lijn(nummer, soort) {
    const k = `${soort}|${nummer}`;
    let i = this.lijnPerSleutel.get(k);
    if (i === undefined) { i = this.lijnen.length; this.lijnen.push([String(nummer), soort]); this.lijnPerSleutel.set(k, i); }
    return i;
  }
  bestemming(naam) {
    const n = schoonNaam(naam);
    let i = this.bestPerNaam.get(n);
    if (i === undefined) { i = this.bestemmingen.length; this.bestemmingen.push(n); this.bestPerNaam.set(n, i); }
    return i;
  }
  voegRitToe(dagsoort, { lijnIdx, richting, bestIdx, stops }) {
    const p = patroonVan(stops);
    if (!p) return false;
    const sleutel = `${lijnIdx}|${richting}|${bestIdx}|${p.haltes.join(',')}|${p.tijden.join(',')}`;
    let pi = this.patPerSleutel.get(sleutel);
    if (pi === undefined) {
      pi = this.patronen.length;
      this.patronen.push({ l: lijnIdx, d: richting, b: bestIdx, h: p.haltes, t: p.tijden });
      this.patPerSleutel.set(sleutel, pi);
    }
    this.ritten[dagsoort].push([pi, p.start]);
    return true;
  }
  // Compact: per patroon [lijn, richting, bestemming, haltes, tijden (als verschillen)]; ritten gesorteerd op start.
  uit(meta) {
    const ritten = {};
    for (const k of DAGSOORTEN) ritten[k] = this.ritten[k].slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    return {
      v: 1,
      ...meta,
      haltes: this.haltes,
      lijnen: this.lijnen,
      bestemmingen: this.bestemmingen,
      patronen: this.patronen.map((p) => [p.l, p.d, p.b, p.h, p.t.map((x, i) => (i ? x - p.t[i - 1] : 0))]),
      ritten,
    };
  }
}
