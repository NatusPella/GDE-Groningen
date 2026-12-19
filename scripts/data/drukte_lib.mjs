// Echte drukte: de pure regels van de bouwstap (docs/ECHTE-DATA-VERKEER.md). Geen bestanden, geen netwerk:
// scripts/data/drukte_build.mjs leest de ruwe open data (alleen bij het BOUWEN) en roept deze functies aan.
// Tests: scripts/drukte_test.mjs.
import zlib from 'node:zlib';

// --- het uurverloop -------------------------------------------------------------------------------------------------
// Een lijst van 24 uurwaarden (uur 0 = 00:00 tot 01:00) normaliseren: gemiddelde 1. Een lege of nulreeks wordt vlak (1).
export function normaliseer(uren) {
  const n = uren.length;
  const s = uren.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
  if (!(s > 0)) return new Array(n).fill(1);
  return uren.map((v) => (Number.isFinite(v) ? v : 0) * n / s);
}
export const afronden = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
export const optel = (lijsten) => {
  const o = new Array(24).fill(0);
  for (const l of lijsten) for (let i = 0; i < 24; i++) o[i] += Number(l[i]) || 0;
  return o;
};

// De klasse van een wegvak van het hoofdwegennet (INWEVA): uit het wegnummer en de plek (RD, m).
// De stad Groningen met de ring (A7 Zuid en Oost, de N7 en de Noordelijke ring) ligt in dit RD-vak.
export const STAD_RD = { x0: 227000, x1: 240500, y0: 575000, y1: 588500 };
export function klasseVanWeg(nr, x, y) {
  if (!nr) return null;
  const inStad = x >= STAD_RD.x0 && x <= STAD_RD.x1 && y >= STAD_RD.y0 && y <= STAD_RD.y1;
  if (inStad) return 'ring';
  return /^A\d/.test(nr) ? 'snelweg' : 'regionaal';
}

// Het midden van een lijn (RD) voor de plek.
export function middenVan(coords) {
  if (!coords || !coords.length) return [0, 0];
  const m = coords[Math.floor(coords.length / 2)];
  return [m[0], m[1]];
}

// Een weekend-uurverloop uit de werkdag en het gemiddelde van alle zeven dagen: 7 * alle = 5 * werk + 2 * weekend.
export function weekendUit(werk, zevendaags) {
  return werk.map((w, i) => Math.max(0, (7 * zevendaags[i] - 5 * w) / 2));
}

// Een uurwaarde uit een profiel van 24 getallen, lineair tussen de uren (cyclisch). uur 0..24.
export function uurWaarde(profiel, uur) {
  const h = ((uur % 24) + 24) % 24;
  const i = Math.floor(h);
  const f = h - i;
  // de waarde van een uur geldt voor het hele uur; tussen de middens (i + 0.5) interpoleren we
  const a = profiel[(i + 23) % 24], b = profiel[i], c = profiel[(i + 1) % 24];
  return f < 0.5 ? a + (b - a) * (f + 0.5) : b + (c - b) * (f - 0.5);
}

// --- xlsx (zip) lezen zonder bibliotheek ---------------------------------------------------------------------------
export function zipBestanden(buf) {
  // einde van de centrale map
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('geen zip');
  const n = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const uit = new Map();
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('centrale map');
    const methode = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    const lh = buf.readUInt32LE(p + 42);
    const naam = buf.toString('utf8', p + 46, p + 46 + nl);
    const dataStart = lh + 30 + buf.readUInt16LE(lh + 26) + buf.readUInt16LE(lh + 28);
    uit.set(naam, () => {
      const raw = buf.subarray(dataStart, dataStart + csize);
      return methode === 0 ? raw : zlib.inflateRawSync(raw);
    });
    p += 46 + nl + el + cl;
  }
  return uit;
}

// Een werkblad als rijen van cellen { kolom: waarde (getal of tekst) }.
export function bladRijen(xml, strings) {
  const rijen = [];
  for (const m of xml.matchAll(/<row r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const cel = {};
    for (const c of m[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const v = /<v>([^<]*)<\/v>/.exec(c[3] || '');
      if (!v) continue;
      cel[c[1]] = /t="s"/.test(c[2]) ? strings[+v[1]] : Number(v[1]);
    }
    rijen.push({ r: +m[1], cel });
  }
  return rijen;
}
export function sharedStrings(xml) {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((x) => x[1]).join(''));
}

// Uit de rijen van een telpuntblad het eerste uurblok (fietsen en bromfietsen samen): per uur de kolommen werkdag (L), zaterdag (J), zondag (K).
// Een blok is een reeks rijen waarvan kolom B een heel uur van de dag is (als deel van een dag) en kolom E een waarde heeft.
export function uurBlokken(rijen) {
  const blokken = [];
  let huidig = [];
  for (const { cel } of rijen) {
    const f = typeof cel.B === 'number' ? cel.B * 24 : NaN;
    if (Number.isFinite(f) && Math.abs(f - Math.round(f)) < 0.01 && typeof cel.E === 'number') huidig.push({ uur: Math.round(f) % 24, cel });
    else if (huidig.length) { blokken.push(huidig); huidig = []; }
  }
  if (huidig.length) blokken.push(huidig);
  return blokken.filter((b) => b.length >= 24);
}
export function profielUitBlok(blok, kol) {
  const o = new Array(24).fill(null);
  for (const { uur, cel } of blok) if (o[uur] === null && typeof cel[kol] === 'number') o[uur] = cel[kol];
  return o.every((v) => v !== null) ? o : null;
}

// Het maandverloop (12 getallen januari tot december) naar een zomerindex: het gemiddelde van juli en augustus ten opzichte van het
// gemiddelde van de gewone maanden (maart tot en met juni, september en oktober). Ontbrekende waarden (de bron zet 251 voor "geen data") tellen niet.
export function zomerIndex(maanden) {
  const ok = (v) => Number.isFinite(v) && v > 300;
  const g = (idx) => { const w = idx.map((i) => maanden[i]).filter(ok); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : NaN; };
  const zomer = g([6, 7]);
  const gewoon = g([2, 3, 4, 5, 8, 9]);
  return zomer / gewoon;
}
export const mediaan = (l) => { const s = l.filter(Number.isFinite).slice().sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };

// De naam van een straat voor het zoeken: zonder hoofdletters, accenten, leestekens en dubbele spaties.
export const sleutelNaam = (n) => String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// De csv van de gemeente (puntkomma, kolommen Telpunt;opmerkingen;Weg;Telvak;2010..2020).
export function leesTelcijfers(csv) {
  const regels = csv.split(/\r?\n/).filter(Boolean);
  const kop = regels[0].split(';');
  return regels.slice(1).map((l) => {
    const a = l.split(';');
    const jaren = {};
    kop.forEach((k, i) => { if (/^\d{4}$/.test(k)) { const v = Number(a[i]); if (Number.isFinite(v) && a[i] !== '') jaren[k] = v; } });
    return { punt: a[0], weg: a[2], vak: a[3], jaren };
  }).filter((r) => r.weg);
}
