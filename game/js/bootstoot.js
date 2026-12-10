// A bump of a boat against a quay, a pier or another boat (kwaliteitsronde 0.70, #1460): the same rule as the Rondvaartgids
// (sidejob_rondvaart.js): the speed flips sign or drops by more than 1.2 m/s in one frame while it was over 1.2 m/s, at most
// once per 1.5 s. Pure: no world, no THREE. The ferry, the sea ship and the inland ship feed it their speed each frame and pass
// the result as `bump` to their rules (bijbaanregels.js veerboot, zeeschipvaart.js, binnenvaartrules.js).
export const STOOT = { drempel: 1.2, pauze: 1.5 };

// st: a small state object of the job ({} at the start); speed: the signed speed of the boat (m/s); nu: the world time (s);
// aanBoord: false while the skipper is not at the helm (then nothing counts and the memory is cleared). Returns 1 for a bump, else 0.
export function bootStoot(st, speed, nu, aanBoord = true) {
  if (!st) return 0;
  if (!aanBoord || !Number.isFinite(speed)) { st.prev = null; return 0; }
  const p = st.prev;
  st.prev = speed;
  if (p == null || Math.abs(p) <= STOOT.drempel) return 0;
  const sprong = Math.sign(speed) !== Math.sign(p) || Math.abs(p) - Math.abs(speed) > STOOT.drempel;
  if (!sprong || (Number.isFinite(st.at) && nu - st.at <= STOOT.pauze)) return 0;
  st.at = nu;
  return 1;
}
