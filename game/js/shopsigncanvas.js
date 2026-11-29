import { signColors, SIGN_PX } from './shopsign.js';
// The canvas of a shop sign (shopsigns3d.js hangs it on the facade; the QA pages draw it alone). No THREE, no scene.
export function signCanvas(text, hex, cw = 512) {
  const col = signColors(hex);
  const c = document.createElement('canvas');
  const ch = SIGN_PX;
  c.width = cw; c.height = ch;
  const g = c.getContext('2d');
  g.fillStyle = col.bg;
  g.fillRect(0, 0, cw, ch);
  g.strokeStyle = col.accent;
  g.lineWidth = 3;
  g.strokeRect(4, 4, cw - 8, ch - 8);
  g.fillStyle = col.fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = "bold 50px 'Bebas Neue','Arial Narrow',Arial,sans-serif";
  if (text.toLowerCase() === 'wiebelwerk') {
    // the own emblem of the invented firm (storyfacades.js): a round badge with a wobbling W, left of the name (the house style of office3d.js)
    const r = 26, cx = 16 + r + 6, cy = 40;
    g.fillStyle = '#f0ede4'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0f5c30'; g.lineWidth = 6; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - 17, cy - 10); g.lineTo(cx - 8, cy + 11); g.lineTo(cx, cy - 6); g.lineTo(cx + 8, cy + 11); g.lineTo(cx + 17, cy - 10); g.stroke();
    g.fillStyle = col.fg; g.textAlign = 'center';
    g.fillText(text.toUpperCase(), cw / 2 + r, 43, cw - 32 - 2 * r - 20);
  } else
  g.fillText(text.toUpperCase(), cw / 2, 43, cw - 32);
  return c;
}
