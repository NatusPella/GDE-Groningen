// A small province map with pins as choices (ADR 0096): your neighbourhoods, your fields, what is for sale. The ground is the same baked province map as
// the full map (provincemap.js, one palette); the pins are buttons, so mouse, keyboard and controller reach them in the normal way.
// pinMapHtml() is a pure string; fitPinMap(root) draws the ground and places the pins once the box has a size. Look: .pin-kaart in ds-components.css.
// Samen spelen: every player has their own menu and sees their own property; nothing goes over the network.
import { icoon } from './icons.js';
import { escapeHtml as esc } from './htmlescape.js';
import { drawProvinceBase, onProvinceMapLoad, provinceMapOn } from './provincemap.js';

const MARGIN = 0.12; // room around the outer pins, part of the box
const MIN_SPAN_M = 1600; // one pin still shows its surroundings
const MIN_GAP = 0.8; // pins closer than this part of a pin are pushed apart
export const PINS_MAX = 24; // more is a list, not a map: the caller groups or filters

/** pins: [{ id, x, y, icon, label, own }] in world metres. attr: the data attribute your own click handler reads. */
export function pinMapHtml(pins, chosen, { attr = 'data-speld', label = 'Kaart' } = {}) {
  return (
    `<div class="pin-kaart" role="group" aria-label="${esc(label)}"><canvas aria-hidden="true"></canvas>${pins
      .slice(0, PINS_MAX)
      .map(
        (p) =>
          `<button type="button" class="pin-kaart__speld${p.own ? ' pin-kaart__speld--eigen' : ''}" ${attr}="${esc(p.id)}" data-wx="${Number(p.x)}" data-wy="${Number(p.y)}" aria-label="${esc(p.label)}" title="${esc(p.label)}" aria-pressed="${p.id === chosen}">${icoon(p.icon)}</button>`,
      )
      .join('')}` + '<span class="pin-kaart__bron">© OpenStreetMap-bijdragers</span></div>'
  );
}

/** The view that holds all pins: { x0, y0, k } with k pixels a metre. */
export function pinView(points, w, h) {
  if (!points.length || !(w > 0) || !(h > 0)) return null;
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const room = 1 - MARGIN * 2;
  const k = Math.min((w * room) / Math.max(MIN_SPAN_M, x1 - x0), (h * room) / Math.max(MIN_SPAN_M, y1 - y0));
  return { x0: (x0 + x1) / 2 - w / 2 / k, y0: (y0 + y1) / 2 - h / 2 / k, k };
}

/** Pins that lie on top of each other move apart, so each can be pointed at. Points in pixels, changed in place. */
export function spreadPins(points, size, w, h) {
  const gap = size * MIN_GAP;
  for (let round = 0; round < 40; round++) {
    let moved = false;
    for (let i = 0; i < points.length; i++)
      for (let j = i + 1; j < points.length; j++) {
        const a = points[i],
          b = points[j];
        let dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        if (d < 0.01) {
          dx = Math.cos(j);
          dy = Math.sin(j);
          d = 1;
        }
        const push = (gap - Math.min(d, gap)) / 2 + 0.5;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        moved = true;
      }
    for (const p of points) {
      p.x = Math.max(size / 2, Math.min(w - size / 2, p.x));
      p.y = Math.max(size / 2, Math.min(h - size / 2, p.y));
    }
    if (!moved) break;
  }
  return points;
}

const shown = new Set(); // boxes on screen, redrawn when a map tile comes in
let listening = false;

function drawBox(box) {
  const canvas = box.querySelector('canvas'),
    w = box.clientWidth,
    h = box.clientHeight;
  const pins = [...box.querySelectorAll('.pin-kaart__speld')];
  const view = pinView(
    pins.map((p) => ({ x: Number(p.dataset.wx), y: Number(p.dataset.wy) })),
    w,
    h,
  );
  if (!canvas || !view) return;
  const size = pins[0].offsetWidth || 48;
  const at = spreadPins(
    pins.map((p) => ({ x: (Number(p.dataset.wx) - view.x0) * view.k, y: (Number(p.dataset.wy) - view.y0) * view.k })),
    size,
    w,
    h,
  );
  pins.forEach((p, i) => {
    p.style.left = `${at[i].x}px`;
    p.style.top = `${at[i].y}px`;
  });
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx || !provinceMapOn()) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(view.k, 0, 0, view.k, -view.x0 * view.k, -view.y0 * view.k);
  drawProvinceBase(ctx, view.x0, view.y0, view.x0 + w / view.k, view.y0 + h / view.k, view.k);
}

/** Draws every pin map in root. Call it after the HTML is in the page; it draws again by itself when a map tile comes in. */
export function fitPinMap(root) {
  if (!root || !root.querySelectorAll) return;
  if (!listening) {
    listening = true;
    onProvinceMapLoad(() => {
      for (const b of shown)
        if (b.isConnected) drawBox(b);
        else shown.delete(b);
    });
  }
  for (const box of root.querySelectorAll('.pin-kaart')) {
    shown.add(box);
    drawBox(box);
  }
}
