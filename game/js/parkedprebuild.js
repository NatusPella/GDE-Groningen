// Geparkeerde auto's voorbouwen in idle-tijd (#1534). Een slapende auto wordt gewekt als je er te voet binnen 7 m komt; het live model
// (alle onderdelen, schaduwblob) werd dan in dat ene beeld gebouwd. scene3d.js laat hier in de ruimte van het actorbudget hoogstens een
// auto per 6 beelden voorbouwen, voor slapers binnen PREBUILD_R, buiten de scene (niet getekend). Wekt hij, dan pakt syncVehicleMeshes het
// kant-en-klare model met take(id); raakt de speler weg, dan geeft tick() het model weer vrij. De gebakken laag (parked3d.js) blijft wat de
// speler ziet zolang de auto slaapt; er verandert niets aan het beeld. Samen spelen: lokaal per speler (wie dichtbij loopt bouwt voor).
export const PREBUILD_R = 16, PREBUILD_MAX = 4, PREBUILD_EVERY = 6, PREBUILD_KEEP = 14;

// deps: { build(v) -> model, dispose(model), hasMesh(id) -> bool, slow(ms) }
export function createParkedPrebuild({ build, dispose, hasMesh, slow = () => {} }) {
  const models = new Map(); // voertuig-id -> model (nog niet in de scene)
  let frame = 0;
  return {
    size: () => models.size,
    has: (id) => models.has(id),
    // het voorgebouwde model van dit voertuig (en het is dan niet meer van ons), of null
    take(id) { const m = models.get(id); if (!m) return null; models.delete(id); return m; },
    // sleepers: de slapende auto's van de wereld; deadline: performance.now() waarna er geen tijd meer is in dit beeld. Geeft true als er gebouwd is.
    tick(sleepers, player, deadline, now = performance.now()) {
      if ((++frame % PREBUILD_EVERY) !== 0) return false;
      if (!sleepers.size && !models.size) return false;
      const near = new Set();
      let pick = null, pickD = PREBUILD_R;
      for (const v of sleepers) {
        const d = Math.hypot(v.x - player.x, v.y - player.y);
        if (d >= PREBUILD_R + PREBUILD_KEEP) continue;
        near.add(v.id);
        if (d < pickD && !models.has(v.id) && !v.wrecked && !hasMesh(v.id)) { pick = v; pickD = d; }
      }
      for (const [id, m] of models) if (!near.has(id)) { models.delete(id); dispose(m); } // te ver weg, of al wakker en dan al gepakt
      if (!pick || models.size >= PREBUILD_MAX || now >= deadline) return false;
      const t0 = performance.now();
      models.set(pick.id, build(pick));
      slow(performance.now() - t0);
      return true;
    },
    clear() { for (const m of models.values()) dispose(m); models.clear(); },
  };
}
