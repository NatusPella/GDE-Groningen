// De vormen van de activiteitsoorten (activitytypes.js) als veelhoeken, en het tekenen ervan achter een kaarticoon. De veelhoek is
// puur (punten rond 0,0 met straal r), zodat de test, de legenda en de galerij (docs/kaart-galerij.html) dezelfde vorm gebruiken als
// de kaart. Het tekenen is één pad en één vulling met een donkere rand per icoon: geen extra tekenopdrachten per cel of per frame.
import { TYPE_BY_ID, activityOf, typeColor, DONE_ALPHA } from './activitytypes.js';
import { dsKleur } from './kaartkleuren.js';

const ring = (n, r, rot = -Math.PI / 2, sx = 1, sy = 1) => Array.from({ length: n }, (_, i) => [Math.cos(rot + (i * 2 * Math.PI) / n) * r * sx, Math.sin(rot + (i * 2 * Math.PI) / n) * r * sy]);
function capsule(r, w, h) {
  const pts = [], k = 8, cr = h * r;
  for (let i = 0; i <= k; i++) { const a = -Math.PI / 2 + (i * Math.PI) / k; pts.push([w * r - cr + Math.cos(a) * cr, Math.sin(a) * cr]); }
  for (let i = 0; i <= k; i++) { const a = Math.PI / 2 + (i * Math.PI) / k; pts.push([-w * r + cr + Math.cos(a) * cr, Math.sin(a) * cr]); }
  return pts;
}
function roundedSquare(r) {
  const pts = [], c = 0.38 * r, e = 0.82 * r;
  const corners = [[e - c, -e + c, -Math.PI / 2], [e - c, e - c, 0], [-e + c, e - c, Math.PI / 2], [-e + c, -e + c, Math.PI]];
  for (const [cx, cy, a0] of corners) for (let i = 0; i <= 4; i++) { const a = a0 + (i * Math.PI) / 8; pts.push([cx + Math.cos(a) * c, cy + Math.sin(a) * c]); }
  return pts;
}

// De punten van een vorm met straal r (de buitenmaat), in de volgorde om te tekenen.
export function shapePoints(shape, r = 10) {
  switch (shape) {
    case 'ruit': return [[0, -1.25 * r], [1.05 * r, 0], [0, 1.25 * r], [-1.05 * r, 0]];
    case 'ruit-open': return [[0, -1.1 * r], [0.95 * r, 0], [0, 1.1 * r], [-0.95 * r, 0]];
    case 'cirkel': return ring(20, 0.98 * r);
    case 'zeshoek': return ring(6, 1.05 * r, 0);
    case 'driehoek': return [[0, -1.2 * r], [1.1 * r, 0.8 * r], [-1.1 * r, 0.8 * r]];
    case 'vierkant': return [[-0.88 * r, -0.88 * r], [0.88 * r, -0.88 * r], [0.88 * r, 0.88 * r], [-0.88 * r, 0.88 * r]];
    case 'vierkant-rond': return roundedSquare(r);
    case 'achthoek': return ring(8, 1.0 * r, Math.PI / 8);
    case 'huis': return [[0, -1.15 * r], [0.95 * r, -0.2 * r], [0.85 * r, 0.9 * r], [-0.85 * r, 0.9 * r], [-0.95 * r, -0.2 * r]];
    case 'schild': return [[-0.9 * r, -0.95 * r], [0.9 * r, -0.95 * r], [0.85 * r, 0.15 * r], [0, 1.15 * r], [-0.85 * r, 0.15 * r]];
    case 'capsule': return capsule(r, 1.25, 0.78);
    case 'capsule-klein': return capsule(r * 0.8, 1.15, 0.6);
    case 'ster': return Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.55 * r : 1.2 * r; return [Math.cos(a) * q, Math.sin(a) * q]; });
    case 'pijl': return [[0, -1.2 * r], [0.9 * r, 0.9 * r], [0, 0.45 * r], [-0.9 * r, 0.9 * r]];
    default: return ring(20, r);
  }
}

// SVG-pad van een vorm (voor de galerij en de legenda in HTML).
export function shapePath(shape, r = 10, cx = 0, cy = 0) {
  return shapePoints(shape, r).map(([x, y], i) => `${i ? 'L' : 'M'}${(cx + x).toFixed(1)} ${(cy + y).toFixed(1)}`).join(' ') + ' Z';
}

// De vorm van een activiteitsoort achter een kaarticoon tekenen (mapview.js, minikaart): vulling in de kleur van de soort, een
// donkere rand voor de leesbaarheid op elke grond. Een open ruit (zijverhaal) is alleen een rand. Geeft false als de soort geen
// activiteit is (dan tekent de kaart zoals voorheen). opts: { actief, gedaan, alpha }.
export function drawActivityFrame(ctx, kind, x, y, s = 1, opts = {}) {
  const id = activityOf(kind);
  const t = id && TYPE_BY_ID[id];
  if (!t || id === 'speler') return false;
  const pts = shapePoints(t.shape, 8.6 * s * (opts.actief ? 1.25 : 1));
  ctx.save();
  ctx.globalAlpha *= (opts.gedaan ? DONE_ALPHA : 1) * (opts.alpha ?? 1);
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) { if (i) ctx.lineTo(x + pts[i][0], y + pts[i][1]); else ctx.moveTo(x + pts[i][0], y + pts[i][1]); }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, 1.4 * s);
  ctx.strokeStyle = dsKleur('glas');
  const kleur = typeColor(id, { actief: !!opts.actief });
  if (t.shape === 'ruit-open') {
    ctx.stroke();
    ctx.lineWidth = Math.max(1, 0.9 * s);
    ctx.strokeStyle = kleur;
    ctx.stroke();
  } else {
    ctx.fillStyle = kleur;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  return true;
}
