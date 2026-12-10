// De spraakbellen boven voorbijgangers en vaste sprekers (DOM-billboards), uit scene3d.js gehaald (#497: scene3d.js blijft onder 4500
// regels; kwaliteitsronde 0.70, S9c). De host (scene3d.js init3D) geeft de camera, de renderer, de #hud-laag en het model van een
// voorbijganger als functies, want die bestaan pas na init3D. Samen spelen: lokaal, elke speler tekent de bellen in zijn eigen beeld.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { setDualText } from '../subtitles.js';
import { bubblePlace, bubbleTransform, bubbleBase } from '../hudrules.js';
import { speakerHtml } from '../speakers.js';
import { getUiScale } from '../uiscale.js';
import { speakBubble } from '../linevoice.js';

// host: { cam: () => camera, renderer: () => renderer, root: () => #hud, pedMesh: (p) => mesh | undefined }
let host = null;
export function setSpeechBubbleHost(h) { host = h; }
const speechBubbleEls = new Map();
const _bubbleSeen = new Set();
// The 3D view has no 2D canvas to draw HTML-quality text/bubbles onto, so
// these are plain positioned <div>s living in the existing #hud overlay
// (already a full-viewport, pointer-events:none layer), reprojected to
// screen space every frame from the same THREE.Camera the world renders
// through - the standard cheap "billboard" trick for a handful of labels.
const _projVec = new THREE.Vector3();
const _scr = { x: 0, y: 0 };
// vw/vh: the viewport in HUD px, read once per frame by the caller (clientWidth after a style write forces a layout)
function projectToScreen(x, y, z, vw, vh) {
  _projVec.set(x, y, z).project(host.cam());
  if (_projVec.z > 1) return null; // behind the camera
  _scr.x = (_projVec.x * 0.5 + 0.5) * vw;
  _scr.y = (1 - (_projVec.y * 0.5 + 0.5)) * vh;
  return _scr; // gedeeld object: de aanroeper gebruikt het binnen dezelfde lus en bewaart het niet
}

function speechBubbleEl() {
  const el = document.createElement('div');
  el.className = 'hud-speech-bubble';
  el.style.transform = bubbleTransform(0, 0);
  host.root().appendChild(el);
  return el;
}

const _bubblePlaced = [];
export function syncSpeechBubbles(world) {
  const seen = _bubbleSeen; seen.clear();
  // world.extraSpeakers: short-lived lines from boat crews and swimmers,
  // { x, y, h, speechText, speechUntil, follow? } (follow: a moving vehicle)
  const extra = world.extraSpeakers;
  if (extra) for (let i = extra.length - 1; i >= 0; i--) if (world.time >= extra[i].speechUntil) extra.splice(i, 1);
  // the viewport in HUD px once per frame (not per bubble: a style write in between forced a layout for every read)
  const peds = world.pedestrians, nPeds = peds.length, nExtra = extra ? extra.length : 0;
  if (!speechBubbleEls.size) { let any = false; // #985: zonder bel in beeld geen clientWidth-lezing (dwingt een layout af)
    for (let n = 0; n < nPeds + nExtra && !any; n++) { const q = n < nPeds ? peds[n] : extra[n - nPeds]; any = !!q.speechText && world.time < q.speechUntil; }
    if (!any) { for (let n = 0; n < nPeds; n++) if (peds[n]._voicedText) peds[n]._voicedText = null; return; }
  }
  const ui = getUiScale();
  const canvas = host.renderer().domElement;
  const vw = canvas.clientWidth / ui, vh = canvas.clientHeight / ui;
  const placedRects = _bubblePlaced; placedRects.length = 0; // #1198: the bubbles set this frame; the next one stacks clear of them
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
      const ud = host.pedMesh(p)?.userData;
      if (ud) p.female = !!ud.female;
      else if (p.female === undefined) p.female = Math.random() < 0.5;
      speakBubble(p.speechText, p.female, { x: src.x, y: src.y });
    }
    const scr = projectToScreen(src.x, bubbleBase(src, world.map) + (p.h ?? 2.1), src.y, vw, vh); // above the head, not above 0 (#1198)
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
    const placed = bubblePlace(scr, { w: el._bw, h: el._bh }, { w: vw, h: vh }, 4, placedRects);
    if (!placed) { el.style.display = 'none'; continue; }
    placedRects.push({ left: placed.x - el._bw / 2, right: placed.x + el._bw / 2, top: placed.y - el._bh, bottom: placed.y });
    const tf = bubbleTransform(placed.x, placed.y);
    if (el._tf !== tf) { el._tf = tf; el.style.transform = tf; }
  }
  for (const [p, el] of speechBubbleEls) {
    if (seen.has(p)) continue;
    el.remove();
    speechBubbleEls.delete(p);
  }
}
