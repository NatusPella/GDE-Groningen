// De camera-logger (#1553): een kijkhoek die in één beeld meer dan 30 graden verspringt, wordt met een momentopname bewaard (alleen lokaal,
// in een ringbuffer; constitutie 4: niets wordt verstuurd). Zo is een sprong die een speler meldt achteraf te herleiden: hoe groot, welke
// muisdelta, wel of niet gevangen muis, en de plek. De momentopname gaat ook als notitie in de haperingenlog (hitchlog.js).
// Zuiver: de aanroeper geeft de tijd en de context mee. Geen DOM.
export const JUMP_DEG = 30;
const MAX = 20;

const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };

export function createCamJumpLog({ jumpDeg = JUMP_DEG, max = MAX } = {}) {
  const entries = [];
  let last = null; // { yaw, source }
  return {
    /** Een beeld klaar: yaw (rad) is de kijkhoek van dit beeld. snap: wat er verder toe doet (mouseDx, locked, plek, scene). Geeft de entry bij een sprong. */
    track(yaw, snap = {}, source = 'voet') {
      if (!Number.isFinite(yaw)) return null;
      const prev = last;
      last = { yaw, source };
      if (!prev || prev.source !== source) return null; // een nieuwe bron (te voet naar voertuig) is geen sprong
      const deg = Math.abs(wrap(yaw - prev.yaw)) * 180 / Math.PI;
      if (deg < jumpDeg) return null;
      const e = { deg: +deg.toFixed(0), source, mouseDx: Number.isFinite(snap.mouseDx) ? +snap.mouseDx.toFixed(1) : null, locked: !!snap.locked, plek: snap.plek || '', scene: snap.scene || '', dt: Number.isFinite(snap.dt) ? +snap.dt.toFixed(3) : null };
      entries.push(e);
      if (entries.length > max) entries.shift();
      return e;
    },
    /** Een harde snee (teleport, filmpje) is bedoeld: de volgende meting begint opnieuw. */
    reset() { last = null; },
    entries: () => entries.slice(),
    lines: () => entries.slice().reverse().map((e) => `camera ${e.deg} graden in een beeld (${e.source}), muisdelta ${e.mouseDx}, ${e.locked ? 'muis gevangen' : 'muis vrij'}${e.plek ? ', ' + e.plek : ''}${e.scene ? ', scène ' + e.scene : ''}`),
  };
}

export const camJumpLog = createCamJumpLog();
