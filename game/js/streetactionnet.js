// De netkant van de straathandeling (#1681), zonder de scènes of three te laden (coopnet.js draait ook in de losse server).
// Bij de gast: de kans die de gastheer stuurt. Bij de gastheer: de handeling van een gast, zodat de rolfiguur antwoordt.
import { antwoordVan, handelingKans, leesStraatKans, AFSTAND } from './streetaction.js';

const gastKans = new WeakMap(); // wereld -> de laatst ontvangen kans van de gastheer
let sceneBron = () => null;     // streetactionlive.js geeft de actieve scène door
export const zetSceneBron = (fn) => { sceneBron = fn; };
export const kansVan = (w) => gastKans.get(w) || null;
export const vergeetKans = (w) => { gastKans.delete(w); };
export function ontvangStraatKans(w, body) { const k = leesStraatKans(body, w.time); if (k) gastKans.set(w, k); return !!k; }

// De figuur antwoordt, als de gast er echt bij stond en niemand hem voor was.
export function hostStraatDeed(w, lichaam, id, ev = sceneBron()) {
  if (!ev || ev.id !== id || ev.geholpen || !lichaam) return false;
  const k = handelingKans(ev, lichaam);
  const ped = k ? k.ped : (ev.rollen || []).map((a) => a && a.ped).find((p) => p && Math.hypot(p.x - lichaam.x, p.y - lichaam.y) <= AFSTAND + 3); // de gast loopt iets achter
  if (!ped) return false;
  ev.geholpen = true;
  ped.speechText = antwoordVan(ev.id, Math.random());
  ped.speechUntil = w.time + 3.6;
  return true;
}
