// Duiken leesbaar (#1637): de adem en de diepte als gegevens voor een meter en als waarschuwing op vaste drempels, zodat de klok van de duik niet
// onzichtbaar is. Pure functies, zonder DOM; de regels van de duik zelf staan in dive.js. Samen spelen: elke speler rekent zijn eigen adem lokaal
// (dive.js); de adem van een gast zit niet in de snapshot, dus de waarschuwing is altijd voor het eigen scherm.
// Test: scripts/duikstatus_test.mjs.
import { DIVE } from './dive.js';

// De waarschuwingen in aflopende volgorde van adem (deel 0..1) en hun tekst.
export const ADEM_DREMPELS = Object.freeze([
  { bij: 0.5, tekst: 'Adem: de helft is op' },
  { bij: 0.25, tekst: 'Adem bijna op: tijd om te stijgen' },
]);

// Gegevens voor een meter: pct 0..100, resterende seconden onder water, stand 'ruim' | 'laag' | 'kritiek' en de diepte in hele meters.
// Aan de oppervlakte is er niets te tonen (null), want daar vult de adem zich aan.
export function duikMeter(dive) {
  if (!dive || !Number.isFinite(dive.air) || !(dive.depth > DIVE.surfaceBand)) return null;
  const air = Math.max(0, Math.min(1, dive.air));
  return {
    pct: Math.round(air * 100), seconden: Math.ceil(air * DIVE.air),
    stand: air <= 0.25 ? 'kritiek' : air <= 0.5 ? 'laag' : 'ruim', diepte: Math.round(dive.depth),
    label: `Adem ${Math.ceil(air * DIVE.air)} s · ${Math.round(dive.depth)} m diep`,
  };
}

// De waarschuwing die hoort bij de stap van adem `voor` naar `na` (alleen bij dalen door een drempel), of null.
export function ademWaarschuwing(voor, na) {
  if (!Number.isFinite(voor) || !Number.isFinite(na) || na >= voor) return null;
  for (const d of ADEM_DREMPELS) if (voor > d.bij && na <= d.bij) return d.tekst;
  return null;
}

// Het model voor de gedeelde sim-strook (simhud.js): de ademmeter met diepte (#1689). Alleen onder water; aan de oppervlakte null, dan verbergt de strook zich.
// Kleur is nooit de enige betekenis: de stand heeft een woord en de meter een label.
const STAND_WOORD = { ruim: 'Adem ruim', laag: 'Adem raakt op', kritiek: 'Adem bijna op: stijg!' };
export function duikHudModel(dive) {
  const m = duikMeter(dive);
  if (!m) return null;
  return {
    id: 'duiken', titel: 'Duiken', icoon: 'zwemmen',
    meter: { pct: m.pct, naam: 'Adem', label: `${m.seconden} s`, staat: m.stand === 'ruim' ? '' : 'laag' },
    cijfers: [{ icoon: 'water', label: 'Diepte', waarde: `${m.diepte} m`, staat: m.stand === 'kritiek' ? 'actie' : 'goed' }],
    nu: STAND_WOORD[m.stand], slecht: m.stand === 'kritiek',
  };
}

// Geluid onder water (#1637): wat je hoort terwijl je duikt, als lijst gebeurtenissen voor audio.js (world.audioEvents).
// Pure functie met een eigen tikkerstand ({ bel, brom } in seconden): luchtbellen om de paar seconden, sneller bij weinig adem,
// een lage onderwaterbrom die doorloopt, een zucht bij de waarschuwingen en een naar-adem-happen bij het bovenkomen.
// Lokaal per speler: het geluid is van het eigen scherm; een gast hoort alleen zijn eigen duik.
export const makeDuikTikker = () => ({ bel: 0, brom: 0, wasOnder: false });
export function duikGeluiden(tik, dive, dt, { waarschuwing = false } = {}) {
  const out = [];
  const onder = !!dive && dive.depth > DIVE.surfaceBand;
  if (onder && !tik.wasOnder) { out.push('duik_in'); tik.bel = 0.6; tik.brom = 0; }
  if (!onder && tik.wasOnder) { out.push('duik_boven'); tik.bel = tik.brom = 0; }
  tik.wasOnder = onder;
  if (!onder) return out;
  const air = Math.max(0, Math.min(1, Number.isFinite(dive.air) ? dive.air : 1));
  tik.bel -= dt; tik.brom -= dt;
  if (tik.bel <= 0) { out.push('duik_bellen'); tik.bel = 1.2 + 2.2 * air; } // weinig adem: sneller, nerveuzer
  if (tik.brom <= 0) { out.push('duik_brom'); tik.brom = 2.2; }
  if (waarschuwing) out.push('duik_adem');
  return out;
}
