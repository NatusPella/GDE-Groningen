// Het radiowiel op het scherm (30-11): de markup van het wiel als tekst, node-veilig (geen DOM), zodat scripts/radiowiel_test.mjs hem kan keuren.
// actionradialui.js zet hem in #radio-wiel en regelt muis, aanraking en toetsen. De regels en de meetkunde staan in radiowiel.js.
// Vakken zijn <g data-pw="i"> in één SVG (een klik of tik erop kiest), het midden is een gewone div zodat de tekst vanzelf afbreekt.
import { iconInner } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';
import { wheelGeometry, centerInfo, OFF_ID } from './radiowiel.js';

const VIEW = 600;
const clip = (t, n) => { const s = String(t ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
// de letter past in de breedte van het vak: ruim bij weinig vakken, kleiner bij veel
const fontFor = (len, arc) => Math.round(Math.min(22, Math.max(12, (arc * 0.9) / (Math.max(4, len) * 0.55))));

export function wheelHtml(m, { footer = '' } = {}) {
  const items = m.items || [];
  const n = items.length;
  const geo = wheelGeometry(n);
  const vakken = items.map((it, i) => {
    const g = geo[i];
    const naam = clip(it.label, 18);
    const fs = fontFor(naam.length, g.arc);
    const cls = `rw-vak${m.sel === i ? ' rw-sel' : ''}${it.active ? ' rw-actief' : ''}${it.radio === OFF_ID ? ' rw-uit' : ''}`;
    const ic = 34;
    const lab = `${it.label}${it.freq ? ', ' + it.freq : ''}${it.active ? ', speelt nu' : ''}`;
    return `<g class="${cls}" data-pw="${i}" role="button" aria-label="${esc(lab)}"${it.active ? ' aria-current="true"' : ''}>` +
      `<path d="${g.path}"/>` +
      `<svg class="rw-ic" x="${g.lx - ic / 2}" y="${g.ly - ic - 6}" width="${ic}" height="${ic}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${iconInner(it.icon || 'muziek')}</svg>` + // ds3-uitzondering: het Phosphor-pad komt uit icons.js, de plek volgt de wielgeometrie
      `<text class="rw-naam" x="${g.lx}" y="${g.ly + 14}" text-anchor="middle" font-size="${fs}">${esc(naam)}</text>` +
      (it.freq ? `<text class="rw-freq" x="${g.lx}" y="${g.ly + 14 + Math.round(fs * 0.95) + 2}" text-anchor="middle">${esc(it.freq)}</text>` : '') +
      '</g>';
  }).join('');
  // het midden: het gekozen vak, anders de huidige zender
  const shown = m.sel >= 0 ? items[m.sel] : items.find((it) => it.active) || null;
  const c = centerInfo(shown, m.now);
  const midden = `<div class="rw-midden" aria-live="polite"><b class="rw-titel">${esc(clip(c.title, 22))}</b>` +
    (c.line1 ? `<span class="rw-l1">${esc(clip(c.line1, 34))}</span>` : '') +
    (c.line2 ? `<span class="rw-l2">${esc(clip(c.line2, 52))}</span>` : '') + '</div>';
  return `<div class="rw-wrap"><svg class="rw-svg" viewBox="0 0 ${VIEW} ${VIEW}" role="group" aria-label="Radiowiel">${vakken}</svg>${midden}</div>${footer}`; // ds3-uitzondering: de vakken van het wiel zijn een tekening van sectoren (data), geen icoon
}
