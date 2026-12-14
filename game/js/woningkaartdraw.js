// Het tekenen van de kaartlaag Woningen (#1409, golf 13): canvas-kant van woningkaart.js. Alleen tekenen, geen rekenwerk en geen staat.
// Vorm naast kleur (nooit alleen kleur): te koop is een vierkant met K, te huur een cirkel met H, van jou een groene schijf met W.
import { inkA } from './mapstyle.js';

const INKNAAM = { tekoop: 'laagTekoop', tehuur: 'laagTekoop', eigen: 'laagEigen', woon: 'laagEigen' };
const LETTER = { tekoop: 'K', tehuur: 'H', eigen: 'W', woon: 'W' };

// view = { mode, markers }; toScreen(x, y) -> [sx, sy]; zoomScale: de kaartzoom (1..2).
export function drawWoningen(ctx, view, toScreen, zoomScale = 1) {
  if (!view || view.mode !== 'markers') return;
  const z = Math.min(2, Math.max(1, zoomScale || 1)), r = 7 * z;
  for (const k of view.markers) {
    const [sx, sy] = toScreen(k.x, k.y);
    const own = k.state === 'eigen' || k.state === 'woon';
    ctx.save();
    ctx.beginPath();
    if (k.state === 'tekoop') ctx.rect(sx - r, sy - r, 2 * r, 2 * r); else ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fillStyle = own ? inkA(INKNAAM[k.state], 0.9) : inkA('cream', 0.92);
    ctx.fill();
    ctx.lineWidth = (k.state === 'woon' ? 3 : 2) * z;
    ctx.strokeStyle = inkA(INKNAAM[k.state], 1);
    ctx.stroke();
    ctx.fillStyle = own ? inkA('cream', 1) : inkA(INKNAAM[k.state], 1);
    ctx.font = `bold ${Math.round(9 * z)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(LETTER[k.state], sx, sy + 0.5);
    ctx.restore();
  }
}
