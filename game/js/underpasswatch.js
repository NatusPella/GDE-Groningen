// Onderdoor-wachter (playtest 19-12, #1460: "na het onderdoor rijden onder een autobrug stond het scherm een paar seconden stil").
// Telt per sessie hoe vaak de speler onder een dek of door een tunnel gaat, en het zwaarste beeld van zo'n doorgang tot AFTER_MS
// erna: de lengte, het aantal haperingen (HITCH_MS, hitchlog.js) en onder welke weg. De perf-runs lezen het als watch.hitch.onderdoor
// (scripts/perf/routes.js, window.__onderdoorWatch.stats()); bij het binnenrijden gaat er een notitie naar de lokale haperingenlog, zodat
// een hapering daarna in "Hapering melden" de onderdoorgang noemt. Alles blijft op dit apparaat (constitutie 4).
// Samen spelen: lokaal per speler (het eigen lichaam, hoofdspeler); niets over het net.
// Zuivere kern (createUnderpassWatch, deckOverAt) zonder THREE of DOM: scripts/underpasswatch_test.mjs.
import { HITCH_MS } from './hitchlog.js';
import { closestPointOnSegment } from './util.js';

export const AFTER_MS = 3000;   // zo lang na het uitrijden telt een beeld nog bij de doorgang
const OVER_M = 1.5;             // een dek telt als het minstens zoveel boven de speler ligt

// De weg die boven (x, y) ligt voor wie op hoogte z staat: een dek (een weg met een profiel minstens OVER_M hoger) of het dak van de
// tunnel waar de speler in rijdt. Geeft { name, kind: 'dek'|'tunnel' } of null. Alleen via het raster van het hoogtemodel (map.elev).
export function deckOverAt(map, x, y, z = 0) {
  const elev = map && map.elev;
  if (!elev || !elev.has || !elev.grid) return null;
  const list = elev.grid.at(x, y);
  if (!list) return null;
  for (const s of list) {
    if (s.rail) continue;
    const cp = closestPointOnSegment(x, y, s.ax, s.ay, s.bx, s.by);
    if (cp.dist2 > s.hs * s.hs) continue;
    const sz = s.za + (s.zb - s.za) * cp.t;
    const name = (s.r && (s.r.name || s.r.ref || s.r.type)) || 'weg';
    if (s.covered && sz < -0.3 && Math.abs(sz - z) < 1.5) return { name, kind: 'tunnel' };
    if (!s.covered && sz > z + OVER_M && sz > 0.3) return { name, kind: 'dek' };
  }
  return null;
}

export function createUnderpassWatch({ afterMs = AFTER_MS, hitchMs = HITCH_MS } = {}) {
  let under = null, exitAt = -Infinity;
  const st = { passes: 0, frames: 0, worstMs: 0, worstAt: '', hitches: 0, lastName: '' };
  return {
    // Een beeld klaar: frameMs (de tijd sinds het vorige beeld), over (deckOverAt of null), now (ms). Geeft 'in' bij het binnenrijden.
    frame(frameMs, over, now) {
      let ev = null;
      if (over && !under) { st.passes++; st.lastName = `${over.kind} ${over.name}`; ev = 'in'; }
      if (!over && under) exitAt = now;
      under = over || null;
      if (!(under || now - exitAt <= afterMs) || !Number.isFinite(frameMs)) return ev;
      st.frames++;
      if (frameMs >= hitchMs) st.hitches++;
      if (frameMs > st.worstMs) { st.worstMs = frameMs; st.worstAt = st.lastName; }
      return ev;
    },
    stats: () => ({ passes: st.passes, frames: st.frames, worstMs: +st.worstMs.toFixed(1), worstAt: st.worstAt, hitches: st.hitches }),
    get under() { return !!under; },
    // binnen AFTER_MS na een doorgang (of erin): voor de context van een hapering
    near: (now) => !!under || now - exitAt <= afterMs,
  };
}

export const underpassWatch = createUnderpassWatch();
if (typeof window !== 'undefined') window.__onderdoorWatch = underpassWatch;

// De haak van main.js: elk beeld de plek van het eigen lichaam (of zijn voertuig). note: hitchlog.note.
export function trackUnderpass(p, map, frameMs, now, note = null) {
  if (!p) return;
  const v = p.inVehicle;
  const x = v ? v.x : p.x, y = v ? v.y : p.y, z = (v ? v.z : p.gz) || 0;
  const over = Number.isFinite(x) && Number.isFinite(y) ? deckOverAt(map, x, y, z) : null;
  if (underpassWatch.frame(frameMs, over, now) === 'in' && note) note(`onderdoor: ${over.kind} ${over.name}`);
}
