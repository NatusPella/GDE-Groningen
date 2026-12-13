// Regelwidgets voor bijbanen (#989): een klus geeft in `view(c)` een lijst `regels` ({ id, type, opt, inv }) en de HUD tekent ze met de
// regelwidget (hud_panel.js, updateJobRegels). Puur: alleen de getallen naar de invoer van de widgets.

// Bietencampagne: tijdens het rooien de snelheid tussen onder- en bovengrens, daarna de lading die van de kar rolt.
export function bietenRegels(s, speed, vMin) {
  if (!s) return [];
  if (s.phase === 'rooien') {
    return [{ id: 'bieten-snelheid', type: 'limiet', opt: { eenheid: 'm/s', label: 'Rooisnelheid', marge: 0.8, icoon: 'meter', woorden: ['bijna te snel', 'te snel: halve winst'] }, inv: { waarde: Math.max(0, Math.round(speed * 10) / 10), limiet: Math.floor(s.vMax), max: Math.ceil(s.vMax * 1.4), vanaf: vMin } }];
  }
  const heel = Math.round((Math.max(0, Math.min(100, s.kwaliteit)) / 100) * 10);
  return [{ id: 'bieten-lading', type: 'voorraad', opt: { icoon: 'biet', label: 'Bieten op de kar' }, inv: { heel, totaal: 10 } }];
}

// Vrachtmissies: koppelen, laden, rijden, lossen als vier stappen.
export const VRACHT_STAPPEN = [{ icoon: 'haak', label: 'Koppelen' }, { icoon: 'pakje', label: 'Laden' }, { icoon: 'vracht', label: 'Rijden' }, { icoon: 'kliko', label: 'Lossen' }];
export function vrachtRegels(fase, cargo) {
  const klaar = fase === 'hook' ? 0 : fase === 'load' ? 1 : fase === 'unload' ? 3 : 2; // 'rijden' en 'laaddeur' (achteruit tegen de deur) horen bij stap 3
  const regels = [{ id: 'vracht-stappen', type: 'stappen', opt: { label: 'Rit' }, inv: { stappen: VRACHT_STAPPEN, klaar, modus: 'stappen' } }];
  if (Number.isFinite(cargo)) regels.push({ id: 'vracht-lading', type: 'voorraad', opt: { icoon: 'pakje', label: 'Lading heel' }, inv: { heel: Math.round(Math.max(0, Math.min(100, cargo)) / 10), totaal: 10 } });
  return regels;
}
