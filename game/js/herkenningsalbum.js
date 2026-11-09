// #820: het herkenningspunten-album. De data komt uit game/js/herkenningspunten.js (gegenereerd
// uit game/landmarkkits.json): 583 kerken, molens, borgen, torens en meer, met hun plek op de kaart.
// Een speler die binnen 70 m komt, heeft het punt "gezien"; de set `herkenningspunten` staat in de
// eigen prestatieset (achievements.js recordUnique), dus per speler en save-compatibel.
//
// Puur: geen DOM, geen THREE, geen netwerk. De tracker (achievementtracker.js) en "Te doen"
// (todo.js) gebruiken dezelfde functies, zodat de telling en de route één waarheid hebben.
import { HERKENNINGSPUNTEN, HERKENNINGSPUNT_SOORTEN } from './herkenningspunten.js';

export const ZICHTBAAR_M = 70;
const CEL = 250; // m: ruim genoeg voor de 70 m-radius zonder alle 583 punten per keer te lopen

export const SOORT_LABEL = {
  kerk: 'kerken', molen: 'molens', borg: 'borgen', toren: 'torens', kapel: 'kapellen',
  vuurtoren: 'vuurtorens', watertoren: 'watertorens', museum: 'musea', fabriek: 'fabrieken',
  station: 'stations', school: 'scholen', boerderij: 'boerderijen', silo: 'silo’s', flat: 'flats',
  overig: 'overige',
};

export const SOORTEN = HERKENNINGSPUNT_SOORTEN.map(({ id, totaal }) => ({ id, label: SOORT_LABEL[id] || id, totaal }));
export const TOTAAL = HERKENNINGSPUNTEN.length;

// [naam, x, y, soort] → één object, zodat de rest van het spel met namen leest.
const PUNTEN = HERKENNINGSPUNTEN.map(([naam, x, y, soort]) => ({ n: naam, x, y, soort }));

// Ruimtelijke index: één cel per 250 m. Alleen de cellen rond de speler worden bekeken.
const CELLEN = new Map();
const celSleutel = (i, j) => i + '|' + j;
for (const p of PUNTEN) {
  const k = celSleutel(Math.floor(p.x / CEL), Math.floor(p.y / CEL));
  const lijst = CELLEN.get(k);
  if (lijst) lijst.push(p); else CELLEN.set(k, [p]);
}

const alsSet = (gezien) => (gezien instanceof Set ? gezien : new Set(Array.isArray(gezien) ? gezien : []));

// De sleutel in de prestatieset: naam + plek. Twee kerken met dezelfde naam (er zijn er 583 punten
// maar 490 unieke namen) blijven zo toch twee aparte vondsten.
export const puntId = (p) => `${p.n}@${p.x},${p.y}`;

// De punten binnen `r` meter van (x, y). Standaard de ontdekkingsstraal.
export function puntBij(x, y, r = ZICHTBAAR_M) {
  const radius = Math.max(0, Number(r) || 0);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return [];
  const span = Math.ceil(radius / CEL);
  const i0 = Math.floor(x / CEL), j0 = Math.floor(y / CEL);
  const uit = [];
  for (let i = i0 - span; i <= i0 + span; i++) {
    for (let j = j0 - span; j <= j0 + span; j++) {
      const lijst = CELLEN.get(celSleutel(i, j));
      if (!lijst) continue;
      for (const p of lijst) if (Math.hypot(p.x - x, p.y - y) <= radius) uit.push(p);
    }
  }
  return uit;
}

// De stand van het album: totaal gezien en per soort.
export function albumStand(gezien) {
  const set = alsSet(gezien);
  const per = new Map(SOORTEN.map((s) => [s.id, { ...s, gezien: 0 }]));
  let totaalGezien = 0;
  for (const p of PUNTEN) {
    if (!set.has(puntId(p))) continue;
    totaalGezien++;
    const s = per.get(p.soort);
    if (s) s.gezien++;
  }
  return { totaal: TOTAAL, gezien: totaalGezien, perSoort: [...per.values()] };
}

// Het dichtstbijzijnde nog niet geziene punt, of null als alles gezien is.
export function dichtstbijzijndeOngezien(x, y, gezien) {
  const set = alsSet(gezien);
  let best = null, bd = Infinity;
  for (const p of PUNTEN) {
    if (set.has(puntId(p))) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// Eén regel voor een melding: "Herkenningspunt: Martinitoren · 12/353 kerken".
export function herkenningsregel(punt, stand) {
  if (!punt) return '';
  const s = stand && Array.isArray(stand.perSoort) ? stand.perSoort.find((q) => q.id === punt.soort) : null;
  return `Herkenningspunt: ${punt.n}${s ? ` · ${s.gezien}/${s.totaal} ${s.label}` : ''}`;
}

export function isGezien(gezien, id) {
  return alsSet(gezien).has(String(id || ''));
}
