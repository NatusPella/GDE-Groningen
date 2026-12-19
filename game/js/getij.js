// Getij op de Waddenkust (#1460, docs/ECHTE-DATA-OMGEVING.md): een deterministische waterstandscurve per station,
// uit harmonische constanten die tijdens de ONTWIKKELING aan de astronomische waterhoogte van Rijkswaterstaat zijn
// gefit (scripts/data/getij_fit.mjs). Puur: geen DOM, geen kaart, geen netwerk; het spel haalt niets op.
//   getijHoogte(station, dag, uur)  waterstand in m t.o.v. NAP
//   getijStand(station, dag, uur)   { h, stijgend, laag, hoog, volgendHW, volgendLW } voor HUD en tabel
// dag = kalenderdag van het spel (calendar.js, dag 1 = 14 augustus), uur = klokuur 0..24 (world.clock).
// Het springtij/doodtij-ritme (ca. 14,8 dagen) volgt uit M2 en S2 zelf; halfdaags is M2 (12 u 25 min).
// Samen spelen: de curve hangt alleen aan de gedeelde kalenderdag en klok, dus elke speler ziet hetzelfde getij.
import { GETIJ_DATA } from './getij_constanten.js';
import { CONSTITUENTS } from './getij_harmonisch.js';
import { wgsToRd, rdToWorld } from './rdnew.js';

export const STATIONS = Object.freeze({
  eemshaven: { naam: 'Eemshaven', bron: 'eemshaven.haven' },
  delfzijl: { naam: 'Delfzijl', bron: 'delfzijl' },
  lauwersoog: { naam: 'Lauwersoog', bron: 'lauwersoog.waddenzee' },
  schiermonnikoog: { naam: 'Schiermonnikoog', bron: 'schiermonnikoog.waddenzee' },
  dollard: { naam: 'Dollard', bron: 'nieuwestatenzijl.dollard' },
});
export const STATION_IDS = Object.keys(STATIONS);

const EPOCH_MS = Date.parse(GETIJ_DATA.epoch);
// Dag 1 van het spel is 14 augustus 2025 (calendar.js); de uren sinds de epoch van de fit zijn een vaste verschuiving
const DAG1_UREN = (Date.UTC(2025, 7, 14) - EPOCH_MS) / 3.6e6 - 1; // 14 augustus 00:00 CET (de bron levert vaste +01:00)
const D2R = Math.PI / 180;

const getijUren = (dag, uur) => DAG1_UREN + ((Number.isFinite(dag) ? dag : 1) - 1) * 24 + (Number.isFinite(uur) ? uur : 12);

function stationVan(id) {
  const s = STATIONS[id] ? GETIJ_DATA.stations[STATIONS[id].bron] : null;
  if (!s) throw new Error('onbekend getijstation ' + id);
  return s;
}

// waterstand in m t.o.v. NAP op uren-sinds-epoch t
export function getijHoogteUren(id, t) {
  const s = stationVan(id);
  let h = s.z0;
  for (const k in s.c) { const c = s.c[k]; h += c[0] * Math.cos(CONSTITUENTS[k] * t * D2R - c[1] * D2R); }
  return h;
}
export const getijHoogte = (id, dag, uur) => getijHoogteUren(id, getijUren(dag, uur));

// Eerstvolgende extremen binnen 13 uur, via een kleine zoektocht op de curve (stap 5 min, verfijnd)
function extremen(id, t0) {
  let hw = null, lw = null, prev = getijHoogteUren(id, t0 - 1 / 12), cur = getijHoogteUren(id, t0);
  for (let i = 1; i <= 160 && (!hw || !lw); i++) {
    const t = t0 + i / 12, nxt = getijHoogteUren(id, t);
    if (cur > prev && cur >= nxt && !hw) hw = { t: t - 1 / 12, h: cur };
    if (cur < prev && cur <= nxt && !lw) lw = { t: t - 1 / 12, h: cur };
    prev = cur; cur = nxt;
  }
  return { hw, lw };
}
export function getijStand(id, dag, uur) {
  const t = getijUren(dag, uur), h = getijHoogteUren(id, t);
  const stijgend = getijHoogteUren(id, t + 1 / 12) > h;
  const { hw, lw } = extremen(id, t);
  const klok = (e) => (e ? ((((uur + (e.t - t)) % 24) + 24) % 24) : null);
  return { h, stijgend, volgendHW: hw && { uur: klok(hw), h: hw.h }, volgendLW: lw && { uur: klok(lw), h: lw.h } };
}

// Gemiddeld, laag en hoog water van een station (over een springtijcyclus van 30 dagen, 10-minutenstappen): voor schalen en tests
const bereikCache = new Map();
export function getijBereik(id) {
  if (bereikCache.has(id)) return bereikCache.get(id);
  let lo = Infinity, hi = -Infinity, sum = 0, n = 0;
  for (let t = 0; t < 24 * 30; t += 1 / 6) { const h = getijHoogteUren(id, t); if (h < lo) lo = h; if (h > hi) hi = h; sum += h; n++; }
  const r = { laag: lo, hoog: hi, gemiddeld: sum / n };
  bereikCache.set(id, r);
  return r;
}
// 0 (hoogwater) .. 1 (laagwater) als aandeel van het bereik: wat het wad en de zeehonden willen weten
export function laagwaterAandeel(id, dag, uur) {
  const b = getijBereik(id), h = getijHoogte(id, dag, uur);
  return Math.max(0, Math.min(1, (b.hoog - h) / (b.hoog - b.laag)));
}

// Het station dat bij een plek hoort: het dichtstbijzijnde van de meetpunten (spelwereld-meters)
const PUNT = { eemshaven: [53.4487, 6.8284], delfzijl: [53.328, 6.931], lauwersoog: [53.4083, 6.196], schiermonnikoog: [53.5948, 6.1654], dollard: [53.2316, 7.2074] };
export const PLEK = {};
for (const k in PUNT) { const [rx, ry] = wgsToRd(PUNT[k][0], PUNT[k][1]); PLEK[k] = rdToWorld(rx, ry); }
export function stationBij(x, y) {
  let best = 'delfzijl', bd = Infinity;
  for (const k in PLEK) { const d = Math.hypot(PLEK[k][0] - x, PLEK[k][1] - y); if (d < bd) { bd = d; best = k; } }
  return best;
}

// Schaal van het spel: 0,55 m spel per m getij; NAP 0 ligt 0,93 m boven de boezem (NAP -0,93) op WATER_Y (tidewater.js)
const ZEE_SCHAAL = 0.55;
const ZEE_NUL = 0.93;
export const zeeOpstuwing = (hNap) => Math.max(0, ZEE_NUL + ZEE_SCHAAL * hNap);

// Een korte regel voor de ochtendkaart en de kaart: "Aan zee: hoogwater om 14:20, laagwater om 20:45 (Delfzijl)."
const klokTekst = (u) => { const m = Math.round(((u % 24) + 24) % 24 * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export function getijRegel(station, dag, uur) {
  const s = getijStand(station, dag, uur);
  if (!s.volgendHW || !s.volgendLW) return '';
  const hw = `hoogwater om ${klokTekst(s.volgendHW.uur)}`, lw = `laagwater om ${klokTekst(s.volgendLW.uur)}`;
  const d = (e) => (e.uur - uur + 48) % 24; // uren vanaf nu
  return `Aan zee: ${d(s.volgendHW) <= d(s.volgendLW) ? hw + ', ' + lw : lw + ', ' + hw} (${STATIONS[station].naam}).`;
}

// Een getijtabel voor het boekje: per station de eerstvolgende hoog- en laagwaterstanden (tijd en stand t.o.v. NAP)
export function getijTabel(dag, uur) {
  return Object.keys(STATIONS).map((id) => {
    const s = getijStand(id, dag, uur);
    return { id, naam: STATIONS[id].naam, stijgend: s.stijgend, nu: s.h, hw: s.volgendHW && { tijd: klokTekst(s.volgendHW.uur), h: s.volgendHW.h }, lw: s.volgendLW && { tijd: klokTekst(s.volgendLW.uur), h: s.volgendLW.h } };
  });
}


// Spuien (#1460): een spuisluis laat het boezemwater weglopen zodra de zee lager staat dan de boezem (NAP -0,9 m bij de Eemshaven
// en Delfzijl) en de stand nog daalt of laag blijft; bij hoogwater staan de deuren dicht. Pure regel voor sluizen en geluid.
const BOEZEM_NAP_KUST = -0.9;
export function spuit(station, dag, uur) {
  const h = getijHoogte(station, dag, uur);
  return h < BOEZEM_NAP_KUST - 0.05;
}
