// Tekent een bord uit de catalogus (catalog.js): het kader van de vorm, het pictogram en de eigen tekst van het bord
// (plaatsnaam, wegnummer, wegwijzerregels). Eén bron voor twee uitvoeren: SVG (de galerij, docs/verkeersborden-galerij.html)
// en een 2D-canvas (de bordenatlas in het spel, via Path2D met dezelfde SVG-paden). Puur op de canvas na.
//
//   signCommands(sign, content)   -> { vh, cmds }   de tekenopdrachten in een vak van 100 x vh
//   signSvg(sign, content, px)    -> '<svg ...>'
//   drawSignCanvas(g, sign, x, y, w, h, content)    tekent in het vak (x, y, w, h) van een canvas
//   layoutBoard(board)            -> { w, h, g }  een wegwijzer (wayfinding.js) als bord met tekenopdrachten
//   SIGN_FONT                     het lettertype: een smalle schreefloze letter die op het bordenletter lijkt (systeemletters,
//                                 geen licentie nodig)
import { RVV, arrowPath } from './catalog.js';
import { SIGN_FONT_FAMILY, SIGN_FONT_WEIGHT, signTextWidth } from './signfont.js';

// Het bordenletter: Barlow Condensed SemiBold (OFL, game/fonts), een smalle schreefloze letter met de open vormen van
// een wegletter; het echte Nederlandse bordenletter is niet vrij (docs/BEWEGWIJZERING.md). De breedte meet signfont.js uit de TTF.
export const SIGN_FONT = `'${SIGN_FONT_FAMILY}','Arial Narrow',sans-serif`;
export const textWidth = signTextWidth;

// een tekst zonder eigen breedte past binnen de rand van het bord
const FIT_W = 90;
const n1 = (v) => Math.round(v * 10) / 10;
const P = (pts) => 'M' + pts.map(([x, y]) => n1(x) + ' ' + n1(y)).join('L') + 'Z';
const circ = (cx, cy, r) => `M${n1(cx - r)} ${n1(cy)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;
const rect = (x, y, w, h) => P([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);

// het kader van een vorm in het vak 100 x vh: [['f', kleur, pad], ...]
function frame(s, vh) {
  const out = [], rw = s.rimW || 0;
  switch (s.shape) {
    case 'round':
      // sinds 2011 heeft een rode rand een dun wit randje aan de buitenkant
      if (s.rim === RVV.red) out.push(['f', RVV.white, circ(50, 50, 50)], ['f', s.rim, circ(50, 50, 49)], ['f', s.bg, circ(50, 50, 49 - rw)]);
      else if (s.rim) out.push(['f', s.rim, circ(50, 50, 50)], ['f', s.bg, circ(50, 50, 50 - rw)]);
      else out.push(['f', s.bg, circ(50, 50, 50)]);
      break;
    case 'tri': case 'tridown': {
      const up = s.shape === 'tri';
      const tri = (d) => {
        // een gelijkzijdige driehoek die d naar binnen ligt (rond het middelpunt van de ingeschreven cirkel)
        const r = vh / 3, k = (r - d) / r, cy = up ? vh * 2 / 3 : vh / 3;
        const pts = up ? [[50, 0], [100, vh], [0, vh]] : [[0, 0], [100, 0], [50, vh]];
        return P(pts.map(([x, y]) => [50 + (x - 50) * k, cy + (y - cy) * k]));
      };
      out.push(['f', RVV.white, tri(0)], ['f', s.rim, tri(1)], ['f', s.bg, tri(1 + rw)]);
      break;
    }
    case 'oct': {
      const oct = (a) => { const R = a / Math.cos(Math.PI / 8), pts = []; for (let i = 0; i < 8; i++) { const t = Math.PI / 8 + i * Math.PI / 4; pts.push([50 + R * Math.cos(t), 50 + R * Math.sin(t)]); } return P(pts); };
      out.push(['f', s.bg, oct(50)], ['f', s.rim, oct(50 - 2)], ['f', s.bg, oct(50 - 2 - rw)]);
      break;
    }
    case 'diamond': {
      const d = (k) => P([[50, k], [100 - k, 50], [50, 100 - k], [k, 50]]);
      out.push(['f', s.rim, d(0)], ['f', s.bg, d(rw * 1.4)]);
      break;
    }
    case 'rect': case 'post':
      out.push(['f', s.bg, rect(0, 0, 100, vh)]);
      if (s.rim && rw) {
        const i = 1.5 + rw / 2;
        out.push(['s', s.rim, rw, rect(i, i, 100 - 2 * i, vh - 2 * i)]);
      }
      break;
    default: break; // andreas: alleen de armen
  }
  return out;
}

const T = (col, text, x, y, size, anchor = 'm', maxW = 0) => ['t', col, text, x, y, size, 'b', anchor, maxW];

// De eigen tekst van een bord: een plaatsnaam (H1/H2/H3), een wegnummer of hectometer (de 't'-opdrachten vervangen) of een
// wegwijzer (layoutBoard).
function contentCommands(s, vh, content) {
  if (!content) return null;
  if (s.text === 'place') {
    const lines = content.lines || [content.name || ''];
    const ink = s.ink || RVV.white;
    const big = lines.length > 1 ? vh * 0.38 : vh * 0.48;
    const out = [T(ink, lines[0], 50, lines.length > 1 ? vh * 0.4 : vh * 0.52, big, 'm', 90)];
    if (lines[1]) out.push(T(ink, lines[1], 50, vh * 0.78, vh * 0.2, 'm', 90));
    return out;
  }
  return null;
}

export function signCommands(s, content = null) {
  const vh = 100 * s.h / s.w;
  const cmds = frame(s, vh);
  let g = s.g;
  if (content && content.texts && s.text === 'ref') {
    // de 't'-opdrachten op volgorde vervangen door de eigen tekst (A7 -> A28, 183,4 -> 12,3)
    let i = 0;
    g = g.map((c) => (c[0] === 't' && i < content.texts.length ? [...c.slice(0, 2), content.texts[i++], ...c.slice(3)] : c));
  }
  cmds.push(...g);
  const own = contentCommands(s, vh, content);
  if (own) cmds.push(...own);
  if (s.post) cmds.push(...s.post);
  return { vh, cmds };
}

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function svgOf(vh, cmds, px) {
  const parts = [];
  for (const c of cmds) {
    if (c[0] === 'f') parts.push(`<path fill="${c[1]}" d="${c[2]}"/>`);
    else if (c[0] === 's') parts.push(`<path fill="none" stroke="${c[1]}" stroke-width="${c[2]}" stroke-linejoin="round" d="${c[3]}"/>`);
    else if (c[0] === 't') {
      const [, col, text, x, y, size, , anchor, maxW = FIT_W] = c;
      if (!text) continue;
      const fit = maxW && textWidth(text, size) > maxW ? ` textLength="${n1(maxW)}" lengthAdjust="spacingAndGlyphs"` : '';
      parts.push(`<text x="${n1(x)}" y="${n1(y)}" fill="${col}" font-size="${n1(size)}" font-weight="${SIGN_FONT_WEIGHT}" font-family="${esc(SIGN_FONT)}" text-anchor="${anchor === 's' ? 'start' : anchor === 'e' ? 'end' : 'middle'}" dominant-baseline="central"${fit}>${esc(text)}</text>`);
    }
  }
  const w = px, h = Math.round(px * vh / 100);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 ${n1(vh)}" width="${w}" height="${h}">${parts.join('')}</svg>`;
}

export function signSvg(s, content = null, px = 120) {
  const { vh, cmds } = signCommands(s, content);
  return svgOf(vh, cmds, px);
}

function drawCmds(g, cmds, x, y, scale) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.lineJoin = 'round';
  for (const c of cmds) {
    if (c[0] === 'f') { g.fillStyle = c[1]; g.fill(new Path2D(c[2])); }
    else if (c[0] === 's') { g.strokeStyle = c[1]; g.lineWidth = c[2]; g.stroke(new Path2D(c[3])); }
    else if (c[0] === 't' && c[2]) {
      const [, col, text, tx, ty, size, , anchor, maxW = FIT_W] = c;
      g.fillStyle = col;
      g.font = `${SIGN_FONT_WEIGHT} ${size}px ${SIGN_FONT}`;
      g.textAlign = anchor === 's' ? 'left' : anchor === 'e' ? 'right' : 'center';
      g.textBaseline = 'middle';
      if (maxW) g.fillText(text, tx, ty, maxW); else g.fillText(text, tx, ty);
    }
  }
  g.restore();
}

// in het vak (x, y, w, h): het bord zo groot mogelijk, in het midden
export function drawSignCanvas(g, s, x, y, w, h, content = null) {
  const { vh, cmds } = signCommands(s, content);
  const scale = Math.min(w / 100, h / vh);
  drawCmds(g, cmds, x + (w - 100 * scale) / 2, y + (h - vh * scale) / 2, scale);
}

// ---- wegwijzers ----
// board: { kind, panels: [{ deg, lines: [{ n, km }] }], exit?: nummer, ref? }  (wayfinding.js)
// K7 (handwijzers, een regel per bestemming met de pijl aan de kant waar hij heen wijst), K7-bevestiging (namen met km),
// K6/K10 (voorwegwijzer: een stam met takken onder de echte hoeken), K-plattegrond (rotonde: een ring met de uitgangen),
// K-fiets (wit met rode letters).
const fmtKm = (km) => (km >= 10 ? String(Math.round(km)) : String(Math.round(km * 10) / 10).replace('.', ','));
export function layoutBoard(b) {
  const bg = b.kind === 'K-fiets' ? RVV.white : RVV.blue, ink = b.kind === 'K-fiets' ? RVV.red : RVV.white;
  const g = [];
  if (b.kind === 'K7' || b.kind === 'K-fiets' || b.kind === 'K7-bevestiging') {
    const rows = [];
    for (const p of b.panels) for (const l of p.lines) rows.push({ ...l, deg: p.deg });
    const rh = 18, vh = rows.length * rh + 6;
    g.push(['f', bg, rect(0, 0, 100, vh)], ['s', ink, 1.2, rect(1.5, 1.5, 97, vh - 3)]);
    rows.forEach((r, i) => {
      const cy = 3 + rh * (i + 0.5);
      if (b.kind === 'K7-bevestiging') {
        g.push(T(ink, r.n, 6, cy, 11, 's', 66), T(ink, fmtKm(r.km), 94, cy, 11, 'e'));
      } else {
        const right = r.deg > 20;
        const ax = right ? 88 : 12, a = r.deg * Math.PI / 180;
        // de pijl met zijn midden op (ax, cy), onder de echte hoek van de tak
        g.push(['f', ink, arrowPath(ax - Math.sin(a) * 6.5, cy + Math.cos(a) * 6.5, 13, 3, r.deg, 2.2)]);
        g.push(T(ink, r.n, right ? 6 : 24, cy, 11, 's', b.kind === 'K-fiets' ? 50 : 62));
        if (r.km !== undefined && b.kind === 'K-fiets') g.push(T(ink, fmtKm(r.km), right ? 78 : 94, cy, 9, 'e'));
      }
    });
    return { w: 1800, h: Math.round(1800 * vh / 100), g, vh };
  }
  // voorwegwijzer en plattegrond: vierkant met de takken onder de echte hoeken
  const vh = 100;
  g.push(['f', bg, rect(0, 0, 100, vh)], ['s', ink, 1.5, rect(2, 2, 96, vh - 4)]);
  const cx = 50, cy = 56;
  if (b.kind === 'K-plattegrond') g.push(['s', ink, 5, circ(cx, cy, 9)], ['f', ink, rect(47.5, cy + 9, 5, 26)]);
  else g.push(['f', ink, rect(47, cy, 6, 34)]);
  for (const p of b.panels) {
    const a = p.deg * Math.PI / 180, r0 = b.kind === 'K-plattegrond' ? 9 : 0, len = 24;
    const sx = cx + Math.sin(a) * r0, sy = cy - Math.cos(a) * r0;
    g.push(['f', ink, arrowPath(sx, sy, len, 5, p.deg, 2)]);
    // de namen bij de punt, nooit over een pijl: rechtdoor gecentreerd boven de punt; opzij tegen de buitenrand van het bord, boven
    // de punt als de pijl omhoog wijst, eronder als hij opzij of omlaag wijst (de schacht loopt dan boven of naast de tekst)
    const tx = sx + Math.sin(a) * (len + 2), ty = sy - Math.cos(a) * (len + 2);
    const side = Math.sin(a) > 0.35 ? 1 : Math.sin(a) < -0.35 ? -1 : 0;
    const up = Math.cos(a) > 0.3;
    const lines = p.lines.slice(0, 2), n = lines.length;
    lines.forEach((l, i) => {
      if (!side) g.push(T(ink, l.n, 50, Math.max(7, ty - 5 - (n - 1 - i) * 9), 7.5, 'm', 40));
      else {
        const y = up ? Math.max(7, ty - 5 - (n - 1 - i) * 9) : Math.min(93, ty + 7 + i * 9);
        g.push(T(ink, l.n, side > 0 ? 95 : 5, y, 7.5, side > 0 ? 'e' : 's', 30));
      }
    });
  }
  return { w: 2400, h: 2400, g, vh };
}

export function boardSvg(b, px = 220) {
  const L = layoutBoard(b);
  return svgOf(L.vh, L.g, px);
}

export function drawBoardCanvas(g, b, x, y, w, h) {
  const L = layoutBoard(b);
  const scale = Math.min(w / 100, h / L.vh);
  drawCmds(g, L.g, x + (w - 100 * scale) / 2, y + (h - L.vh * scale) / 2, scale);
}
