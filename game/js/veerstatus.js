// De HUD-stand van de pont op de Diepenring (sidejob_veer.js, kwaliteitsronde 0.70, #1460): puur, geen DOM en geen THREE (scripts/water_bijbanen_test.mjs).
// Het model voor de gedeelde strook (simhud.js), zoals de rondvaartgids: de stappen (overvaren, aanleggen), de afstand tot de overkant, de tijd en de
// stoten, met één zin wat nu. De regels (limiet in de haven, budget, fooi) staan in bijbaanregels.js veerboot; dit bestand leest ze alleen.
import { IC } from './simicons.js';

const ICOON = {
  boot: '<path d="M3 14h18l-3 5H6z"/><path d="M12 14V4l5 6h-5"/>',
  anker: '<circle cx="12" cy="5" r="2"/><path d="M12 7v13"/><path d="M5 14c0 3 3 6 7 6s7-3 7-6"/><path d="M8 10h8"/>',
  stoot: '<path d="M4 12h6M14 12h6"/><path d="M12 4v4M12 16v4"/>',
};

export const STAPPEN = [
  { id: 'overvaren', label: 'Overvaren', icoon: ICOON.boot },
  { id: 'aanleggen', label: 'Aanleggen', icoon: ICOON.anker },
];

export const UITLEG_ID = 'veerdienst';
export const UITLEG = [
  { icoon: ICOON.boot, tekst: 'Vaar naar de steiger aan de overkant' },
  { icoon: IC.klok, tekst: 'Op tijd: de dienstregeling telt' },
  { icoon: ICOON.anker, tekst: 'In de haven stapvoets, leg stil aan' },
  { icoon: ICOON.stoot, tekst: 'Een stoot kost de fooi' },
];

// g: { naar (naam van de steiger), afstand (m), haven (bool: binnen de havenlimiet), snelheid, limiet (m/s), tijd (s over of null), stoten, uitleg }
export function veerHudModel(g) {
  if (!g || !g.naar) return null;
  const idx = g.haven ? 1 : 0;
  const stappen = STAPPEN.map((s, i) => ({ label: s.label, icoon: s.icoon, stand: i < idx ? 'klaar' : i === idx ? 'nu' : 'straks' }));
  const afst = Number.isFinite(g.afstand) ? Math.max(0, g.afstand) : null;
  const primair = { icoon: IC.afstand, waarde: afst == null ? '-' : `${Math.round(afst)} m`, naam: 'naar de steiger' };
  const cijfers = [];
  if (Number.isFinite(g.tijd)) cijfers.push({ icoon: IC.klok, label: 'Tijd over', waarde: `${Math.max(0, Math.ceil(g.tijd))} s`, staat: g.tijd < 20 ? 'let-op' : '' });
  const stoten = Math.max(0, g.stoten | 0);
  cijfers.push({ icoon: ICOON.stoot, label: 'Stoten', waarde: String(stoten), staat: stoten ? 'actie' : 'goed' });
  const tehard = !!g.haven && Number.isFinite(g.limiet) && (g.snelheid || 0) > g.limiet;
  return {
    id: 'veerdienst', titel: 'Pont Diepenring', icoon: ICOON.boot, plek: g.naar, stappen, primair, meter: null, cijfers, uitleg: g.uitleg ? UITLEG : [],
    nu: watNu(g), hulp: 'In de haven stapvoets · een stoot kost de fooi', slecht: tehard || stoten > 0,
  };
}

export function watNu(g) {
  if (g.haven && Number.isFinite(g.limiet) && (g.snelheid || 0) > g.limiet) return 'In de haven stapvoets: gas eraf';
  if (g.haven) return (g.snelheid || 0) >= 1 ? `Leg stil aan bij ${g.naar}` : `Je ligt bij ${g.naar}`;
  return `Vaar naar ${g.naar}`;
}
