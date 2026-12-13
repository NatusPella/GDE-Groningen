// Samen spelen (#1561): op bezoek bij het veilige huis van een medespeler. Elke speler zendt zijn eigen huizen (de sleutels uit zijn
// eigen profiel, #429) en of bezoek is toegestaan; de host houdt de lijst bij en zendt hem aan iedereen (eigenaar per speler). Een
// bezoeker staat in de kamer van de ander, zonder iets van de ander aan te raken: geen bed, geen kast, geen garage. Zonder three.js.
export const MAX_HUIZEN = 40;
export const HUIS_TIK_S = 5;      // s tussen twee controles van de eigen huizen
export const LIJST_TIK_S = 12;    // s tussen twee volledige lijsten van de host (nieuwe spelers sluiten zo vanzelf aan)

const geldig = (id) => typeof id === 'string' && id.length > 0 && id.length <= 60;
const schoon = (ids) => (Array.isArray(ids) ? [...new Set(ids.filter(geldig))].slice(0, MAX_HUIZEN) : []);

// Het bericht van een gast: zijn eigen huizen en of bezoek mag.
export const huizenEvent = (ids, open = true) => ({ k: 'huizen', ids: schoon(ids), open: open !== false });
export const leesHuizen = (b) => (b && b.k === 'huizen' ? { ids: schoon(b.ids), open: b.open !== false } : null);

export const lijstVan = (world) => world.coopHuizenVan || (world.coopHuizenVan = {});
export function zetHuizen(world, slot, ids, open = true) {
  if (!(slot >= 0) || !world) return false;
  lijstVan(world)[slot] = { ids: schoon(ids), open: open !== false };
  return true;
}
// De lijst als bericht van de host aan iedereen: [{ s, ids, open }] voor elke speler met een huis.
export function lijstEvent(world) {
  const l = [];
  for (const [s, e] of Object.entries(lijstVan(world))) if (e && e.ids.length) l.push({ s: Number(s), ids: e.ids, open: e.open });
  return { k: 'huizenlijst', l: l.slice(0, 8) };
}
// Een client leest de lijst van de host; de eigen regel blijft zoals hij zelf weet.
export function leesLijst(world, b, mijnSlot = -1) {
  if (!b || b.k !== 'huizenlijst' || !Array.isArray(b.l)) return false;
  const eigen = lijstVan(world)[mijnSlot];
  const nieuw = {};
  for (const e of b.l.slice(0, 8)) if (e && Number.isInteger(e.s) && e.s >= 0 && e.s < 8) nieuw[e.s] = { ids: schoon(e.ids), open: e.open !== false };
  if (eigen) nieuw[mijnSlot] = eigen;
  world.coopHuizenVan = nieuw;
  return true;
}
export function spelerWeg(world, slot) { if (world && world.coopHuizenVan) delete world.coopHuizenVan[slot]; }

// Van wie is dit huis, als het van een medespeler is die bezoek toestaat? { slot, naam } of null.
export function bezoekEigenaar(world, huisId, mijnSlot) {
  const l = world && world.coopHuizenVan;
  if (!l) return null;
  for (const [s, e] of Object.entries(l)) {
    const slot = Number(s);
    if (slot === mijnSlot || !e || !e.open || !e.ids.includes(huisId)) continue;
    const p = (world.coopRoster || []).find((r) => r && r.slot === slot);
    return { slot, naam: (p && ((p.avatar && p.avatar.naam) || p.naam)) || 'een medespeler' };
  }
  return null;
}

// Elk beeld, vanuit het safehuis: zend de eigen huizen als ze veranderen (client), en de volledige lijst af en toe (host).
// stuur(ev) zendt: bij een client naar de host, bij de host naar iedereen.
export function huizenTik(world, dt, eigenIds, mijnSlot, rol, stuur, open = true) {
  if (!world || !(rol === 'host' || rol === 'client')) return false;
  const st = world.coopHuizenTik || (world.coopHuizenTik = { t: HUIS_TIK_S, l: LIJST_TIK_S, sig: null });
  st.t += dt; st.l += dt;
  let gedaan = false;
  if (st.t >= HUIS_TIK_S) {
    st.t = 0;
    const ids = schoon(eigenIds), sig = ids.join('|') + (open ? '+' : '-');
    if (sig !== st.sig) {
      st.sig = sig;
      zetHuizen(world, mijnSlot, ids, open);
      if (rol === 'client') stuur(huizenEvent(ids, open)); else st.l = LIJST_TIK_S;
      gedaan = true;
    }
  }
  if (rol === 'host' && st.l >= LIJST_TIK_S) { st.l = 0; stuur(lijstEvent(world)); gedaan = true; }
  return gedaan;
}
export const resetHuizenTik = (world) => { if (world) { world.coopHuizenTik = null; world.coopHuizenVan = null; } };
