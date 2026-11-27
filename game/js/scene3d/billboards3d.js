// DOM billboards (speech bubbles) projected from the 3D scene (#502).
// Bound to the Three.js camera, renderer and pedMeshes from scene3d.js via bindBillboardHost().
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { setDualText } from '../subtitles.js';
import { bubblePlace, bubbleTransform } from '../hudrules.js';
import { speakerHtml } from '../speakers.js';
import { getUiScale } from '../uiscale.js';
import { speakBubble } from '../linevoice.js';

const speechBubbleEls = new Map();
const _bubbleSeen = new Set();
const _projVec = new THREE.Vector3();

let cam = null;
let renderer = null;
let pedMeshes = null;
let billboardRoot = null;

/** Binds the camera, renderer and pedestrian mesh lookup needed for screen projection. */
export function bindBillboardHost(h) {
  ({ cam, renderer, pedMeshes } = h);
  billboardRoot = typeof document !== 'undefined' ? document.getElementById('hud') : null;
}

// vw/vh: the viewport in HUD px, read once per frame by the caller (clientWidth after a style write forces a layout)
function projectToScreen(x, y, z, vw, vh) {
  _projVec.set(x, y, z).project(cam);
  if (_projVec.z > 1) return null; // behind the camera
  return {
    x: (_projVec.x * 0.5 + 0.5) * vw,
    y: (1 - (_projVec.y * 0.5 + 0.5)) * vh,
  };
}

function speechBubbleEl() {
  const el = document.createElement('div');
  el.style.position = 'absolute';
  el.style.left = '0';
  el.style.top = '0';
  el.style.transform = bubbleTransform(0, 0);
  el.style.background = 'rgba(242,240,234,0.92)';
  el.style.border = '1px solid rgba(20,20,22,0.6)';
  el.style.borderRadius = '8px';
  el.style.padding = '3px 9px';
  el.style.color = '#20201e';
  el.style.font = 'bold 13px "Arial Narrow", Arial, sans-serif';
  // #868/#870: de bel hangt in de gezoomde HUD; op een telefoon werd 13 px daar
  // 8,7 px. Dezelfde 12px-vloer als de rest van de HUD-tekst.
  el.style.fontSize = 'max(13px, calc(13px / var(--ui, 1)))';
  el.style.whiteSpace = 'nowrap';
  el.style.pointerEvents = 'none';
  billboardRoot.appendChild(el);
  return el;
}

/** Synchronises positioned HUD speech bubbles with active pedestrians and extra speakers. */
export function syncSpeechBubbles(world) {
  if (!billboardRoot || !cam || !renderer) return;
  const seen = _bubbleSeen;
  seen.clear();
  // world.extraSpeakers: short-lived lines from boat crews and swimmers,
  // { x, y, h, speechText, speechUntil, follow? } (follow: a moving vehicle)
  const extra = world.extraSpeakers;
  if (extra) for (let i = extra.length - 1; i >= 0; i--) if (world.time >= extra[i].speechUntil) extra.splice(i, 1);
  // the viewport in HUD px once per frame (not per bubble: a style write in between forced a layout for every read)
  const peds = world.pedestrians, nPeds = peds.length, nExtra = extra ? extra.length : 0;
  if (!speechBubbleEls.size) {
    let any = false; // #985: zonder bel in beeld geen clientWidth-lezing (dwingt een layout af)
    for (let n = 0; n < nPeds + nExtra && !any; n++) {
      const q = n < nPeds ? peds[n] : extra[n - nPeds];
      any = !!q.speechText && world.time < q.speechUntil;
    }
    if (!any) {
      for (let n = 0; n < nPeds; n++) if (peds[n]._voicedText) peds[n]._voicedText = null;
      return;
    }
  }
  const ui = getUiScale();
  const vw = renderer.domElement.clientWidth / ui, vh = renderer.domElement.clientHeight / ui;
  for (let n = 0; n < nPeds + nExtra; n++) {
    const p = n < nPeds ? peds[n] : extra[n - nPeds];
    if (!p.speechText || world.time >= p.speechUntil) { if (p._voicedText) p._voicedText = null; continue; }
    seen.add(p);
    let el = speechBubbleEls.get(p);
    if (!el) { el = speechBubbleEl(); speechBubbleEls.set(p, el); }
    const src = p.follow || p;
    // a new bubble speaks its recording (if any) in a voice matching the model
    if (p._voicedText !== p.speechText) {
      p._voicedText = p.speechText;
      const ud = pedMeshes?.get(p)?.userData;
      if (ud) p.female = !!ud.female;
      else if (p.female === undefined) p.female = Math.random() < 0.5;
      speakBubble(p.speechText, p.female, { x: src.x, y: src.y });
    }
    const scr = projectToScreen(src.x, p.h ?? 2.1, src.y, vw, vh);
    if (!scr) { el.style.display = 'none'; continue; }
    if (el._text !== p.speechText) {
      el._text = p.speechText;
      setDualText(el, p.speechText);
      el._bw = 0; // #870: een nieuwe regel kan een andere belmaat geven
      // story characters (the companion, Jelle) carry their name: world.extraSpeakers speechName
      if (p.speechName) el.insertAdjacentHTML('afterbegin', speakerHtml(p.speechName).replace('class="spk"', 'class="spk bubble"'));
    }
    // #870: een bel van een voorbijganger net buiten beeld viel buiten de viewport.
    // Verberg hem dan en klem een half zichtbare bel met zijn echte maat binnen de
    // randen (hudrules.js bubblePlace); de maat wordt alleen bij nieuwe tekst gemeten.
    el.style.display = 'block';
    if (!el._bw) { el._bw = el.offsetWidth || 140; el._bh = el.offsetHeight || 30; }
    const placed = bubblePlace(scr, { w: el._bw, h: el._bh }, { w: vw, h: vh });
    if (!placed) { el.style.display = 'none'; continue; }
    const tf = bubbleTransform(placed.x, placed.y);
    if (el._tf !== tf) { el._tf = tf; el.style.transform = tf; }
  }
  for (const [p, el] of speechBubbleEls) {
    if (seen.has(p)) continue;
    el.remove();
    speechBubbleEls.delete(p);
  }
}
