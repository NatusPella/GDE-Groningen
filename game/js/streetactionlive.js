// Straatscènes aanraakbaar (#1681): E bij de rolfiguur van een straatscène doet de handeling (streetaction.js), geeft een tikje op je naam
// (reputationlive.js recordStraat) en plant een vervolg dat een tot drie speldagen later door een passant wordt geroepen (livingworld.js).
// Per speler: de naam en het vervolg zijn van dit apparaat. De scène zelf draait bij wie het spel opende; een gast krijgt de kans (soort en
// plek) als bericht 'straatkans' en meldt zijn handeling terug met 'straatdeed', zodat de rolfiguur antwoordt. Erbij geweest: coopnet.js 'erbij'.
// Het vervolg staat in de opslag van deze speler (savegame.js straatVervolg).
import { hoofdspeler } from './players.js';
import { activeStreetEvent } from './streeteventlive.js';
import { magAaien } from './aaien.js';
import { handelingKans, antwoordVan, planVervolg, vervolgEchoes, verlopen, leesStraatKans, kansAlsScene, AFSTAND } from './streetaction.js';
import { recordStraat } from './reputationlive.js';
import { devWarn } from './devwarn.js';
import { storyFlag } from './storyquery.js';
import { zijdingBezit } from './zijdingen.js';

const dagVan = (w) => (w && w.calendar && Number.isFinite(w.calendar.day) ? w.calendar.day : 0);

const gastKans = new WeakMap(); // wereld -> de laatst ontvangen kans van de gastheer
export function ontvangStraatKans(w, body) { const k = leesStraatKans(body, w.time); if (k) gastKans.set(w, k); return !!k; }
const sceneVan = (w) => activeStreetEvent() || kansAlsScene(gastKans.get(w), w.time);

// Bij de gastheer: een gast deed de handeling. De figuur antwoordt, als de gast er echt bij stond en niemand hem voor was.
export function hostStraatDeed(w, lichaam, id, ev = activeStreetEvent()) {
  if (!ev || ev.id !== id || ev.geholpen || !lichaam) return false;
  const k = handelingKans(ev, lichaam) || handelingKans(ev, { x: lichaam.x, y: lichaam.y });
  const ruim = k || (ev.rollen || []).map((a) => a && a.ped).find((p) => p && Math.hypot(p.x - lichaam.x, p.y - lichaam.y) <= AFSTAND + 3); // de gast loopt iets achter
  if (!ruim) return false;
  const ped = k ? k.ped : ruim;
  ev.geholpen = true;
  ped.speechText = antwoordVan(ev.id, Math.random());
  ped.speechUntil = w.time + 3.6;
  return true;
}

export function straatHandelingPrompt(w) {
  const ev = sceneVan(w);
  const p = hoofdspeler(w);
  if (!ev || !p || !magAaien(w)) return null;
  const k = handelingKans(ev, p);
  return k ? { id: 'straat-' + ev.id, x: k.ped.x, y: k.ped.y, h: 1.7, key: 'E', label: k.h.label, sub: k.h.sub, ring: true } : null;
}

export function tryStraatHandeling(w) {
  const input = w && w.input;
  if (!input || !input.wasPressed('e') || !straatHandelingPrompt(w)) return false;
  const ev = sceneVan(w);
  const k = handelingKans(ev, hoofdspeler(w));
  if (!k) return false;
  input.consume('e');
  if (activeStreetEvent()) {
    ev.geholpen = true;   // één handeling per scène
    k.ped.speechText = antwoordVan(ev.id, Math.random());
    k.ped.speechUntil = w.time + 3.6;
  } else { // de gast: zijn eigen naam en vervolg; de gastheer laat de figuur antwoorden
    gastKans.delete(w);
    if (typeof w.coopStraatDeed === 'function') w.coopStraatDeed(ev.id);
    if (w.addMessage) w.addMessage(antwoordVan(ev.id, Math.random()), 3.6);
  }
  try { recordStraat(k.h.haak, w); } catch (e) { devWarn('straataction.rep', e); /* de naam is bijzaak */ }
  w.straatVervolg = planVervolg(w.straatVervolg, ev.id, dagVan(w), Math.random());
  return true;
}

// Voor livingworld.js: de vervolgen die nu gelden als herkenningsregels (verlopen vervolgen worden opgeruimd).
export function straatVervolgEchoes(w) {
  if (!w || !Array.isArray(w.straatVervolg)) return [];
  const dag = dagVan(w);
  w.straatVervolg = verlopen(w.straatVervolg, dag);
  return vervolgEchoes(w.straatVervolg, dag, (mid) => { try { return zijdingBezit(mid, (v) => storyFlag(v)); } catch (e) { return false; } });
}
