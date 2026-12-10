// Het radiowiel op het scherm (30-11): de markup van het wiel als tekst, node-veilig (geen DOM), zodat scripts/radiowiel_test.mjs hem kan keuren.
// actionradialui.js zet hem in #radio-wiel en regelt muis, aanraking en toetsen. De regels en de meetkunde staan in radiowiel.js.
// Vakken zijn <g data-pw="i"> in één SVG (een klik of tik erop kiest), het midden is een gewone div zodat de tekst vanzelf afbreekt.
// Kwaliteitsronde 0.70 (F3q): elk vak draagt het beeldmerk van zijn zender (channelemblems.js) in plaats van hetzelfde muzieknootje, het
// gekozen vak schuift naar buiten (--dx, --dy: de richting van het vak) en de zender die speelt heeft een klein draaiend balkje.
import { escapeHtml as esc } from './htmlescape.js';
import { wheelGeometry, centerInfo, OFF_ID } from './radiowiel.js';
import { emblemSvg, emblemColor, OFF_EMBLEM } from './channelemblems.js';

const VIEW = 600;
const POP = 12; // zo ver schuift het gekozen vak naar buiten (eenheden van de viewBox)
const clip = (t, n) => { const s = String(t ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
// de letter past in de breedte van het vak: ruim bij weinig vakken, kleiner bij veel
const fontFor = (len, arc) => Math.round(Math.min(22, Math.max(12, (arc * 0.9) / (Math.max(4, len) * 0.55))));
const f1 = (v) => Math.round(v * 10) / 10;
const emblemOf = (it) => (!it ? null : it.radio === OFF_ID ? OFF_EMBLEM : it.radio);

// Het midden: het gekozen vak, anders de huidige zender. Los te tekenen: actionradialui.js ververst alleen het midden als de keuze wisselt.
export function wheelCenterHtml(m) {
  const items = m.items || [];
  const shown = m.sel >= 0 ? items[m.sel] : items.find((it) => it.active) || null;
  const c = centerInfo(shown, m.now);
  const eid = emblemOf(shown);
  return `<div class="rw-midden" aria-live="polite"${eid ? ` style="--rw-kleur:${emblemColor(eid)}"` : ''}>` +
    (eid ? `<span class="rw-mbeeld">${emblemSvg(eid, { size: 64 })}</span>` : '') +
    `<b class="rw-titel">${esc(clip(c.title, 22))}</b>` +
    (c.line1 ? `<span class="rw-l1">${esc(clip(c.line1, 34))}</span>` : '') +
    (c.line2 ? `<span class="rw-l2">${esc(clip(c.line2, 52))}</span>` : '') + '</div>';
}

export function wheelHtml(m, { footer = '' } = {}) {
  const items = m.items || [];
  const n = items.length;
  const geo = wheelGeometry(n);
  const vakken = items.map((it, i) => {
    const g = geo[i];
    const naam = clip(it.label, 18);
    const fs = fontFor(naam.length, g.arc);
    const cls = `rw-vak${m.sel === i ? ' rw-sel' : ''}${it.active ? ' rw-actief' : ''}${it.radio === OFF_ID ? ' rw-uit' : ''}`;
    const ic = 50;
    const a = (Math.PI * 2 / Math.max(1, n)) * i;
    const lab = `${it.label}${it.freq ? ', ' + it.freq : ''}${it.active ? ', speelt nu' : ''}`;
    const eid = emblemOf(it);
    const speelt = it.active ? `<g class="rw-speelt" aria-hidden="true"><rect x="${f1(g.lx + 30)}" y="${f1(g.ly - 30)}" width="4" height="14"/><rect x="${f1(g.lx + 36)}" y="${f1(g.ly - 30)}" width="4" height="14"/><rect x="${f1(g.lx + 42)}" y="${f1(g.ly - 30)}" width="4" height="14"/></g>` : ''; // ds3-uitzondering: drie balkjes als tekening, geen icoon
    return `<g class="${cls}" data-pw="${i}" role="button" aria-label="${esc(lab)}"${it.active ? ' aria-current="true"' : ''} style="--dx:${f1(Math.sin(a) * POP)}px;--dy:${f1(-Math.cos(a) * POP)}px;--rw-kleur:${emblemColor(eid)}">` +
      `<path d="${g.path}"/>` +
      `<g class="rw-ic">${emblemSvg(eid, { size: ic, x: g.lx - ic / 2, y: g.ly - ic - 8 })}</g>` + // ds3-uitzondering: het beeldmerk van de zender (channelemblems.js), de plek volgt de wielgeometrie
      speelt +
      `<text class="rw-naam" x="${g.lx}" y="${g.ly + 14}" text-anchor="middle" font-size="${fs}">${esc(naam)}</text>` +
      (it.freq ? `<text class="rw-freq" x="${g.lx}" y="${g.ly + 14 + Math.round(fs * 0.95) + 2}" text-anchor="middle">${esc(it.freq)}</text>` : '') +
      '</g>';
  }).join('');
  return `<div class="rw-wrap"><svg class="rw-svg" viewBox="0 0 ${VIEW} ${VIEW}" role="group" aria-label="Radiowiel">${vakken}</svg>${wheelCenterHtml(m)}</div>${footer}`; // ds3-uitzondering: de vakken van het wiel zijn een tekening van sectoren (data), geen icoon
}
