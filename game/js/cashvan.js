import { hoofdspeler } from './players.js';
import { euro } from './geldtekst.js';
// Geldwagen overvallen: a Poen Express van from traffic that is blown open
// (wrecked) drops a money bag. Pick it up for cash; the police see the blast
// and follow. Both the van and the bag are shown on minimap and map.
// S1 (#1475, #1296): the loot is €150 plus €100 per star of whoever picks it up (economy.js cashVanLoot), at most three bags per
// player per speldag (finance.js quotumNeem), booked as Misdaad. Samen spelen: the bag is for whoever reaches it first, the opener or
// a guest; a guest's loot goes to his own wallet (coopDeel with his slot) and the star of the pickup is his own.
import { reportCrime, cashVanBlownOpts, cashVanHasCulprit } from './crime.js';
import { showCard } from './hudcards.js';
import { cashVanLoot, CASHVAN_PER_DAY } from './economy.js';
import { noteBuit } from './gepaktinzet.js';
import { noteMoney, quotumNeem, quotumVandaag } from './finance.js';
import { spelers } from './spelersregister.js';
import { wantedVan } from './coopgezocht.js';

const LOOT_RADIUS = 4;
const LOOT_LIFE = 150;
const CARD_NEAR = 120; // m: a van that crashes on its own further away is no news for the player

const loot = [];

export function forEachCashTarget(world, fn) {
  for (const v of world.vehicles) {
    if (v.isCashVan && !v.wrecked && !v.playerOwned && !v.missionCar && v.driver !== 'player') fn(v.x, v.y, false);
  }
  for (const l of loot) fn(l.x, l.y, true);
}

// The players who can reach a bag: the opener (slot 0, this device) and, in Samen spelen, every guest the opener's world knows.
function grabbers(w) {
  let reg = null;
  try { reg = spelers(w); } catch (e) { reg = null; }
  if (!reg || !reg.length) { const p = hoofdspeler(w); return p ? [{ slot: 0, lokaal: true, x: p.x, y: p.y }] : []; }
  return reg.filter((r) => Number.isFinite(r.x) && Number.isFinite(r.y)).map((r) => ({ slot: r.lokaal ? 0 : r.slot, lokaal: !!r.lokaal, x: r.x, y: r.y }));
}

export function updateCashVan(dt, w) {
  const now = w.time || 0;
  const p = hoofdspeler(w);
  for (const v of w.vehicles) {
    if (!v.isCashVan || !v.wrecked || v._cashDone || v.playerOwned || v.missionCar) continue;
    v._cashDone = true;
    loot.push({ x: v.x, y: v.y, until: now + LOOT_LIFE });
    // only a star when a player blew it open (#1296): a van wrecked by traffic on its own is nobody's crime
    if (cashVanHasCulprit(v)) reportCrime(w, 'cashVanBlown', cashVanBlownOpts(v));
    if (!cashVanHasCulprit(v) && !(p && Math.hypot(p.x - v.x, p.y - v.y) < CARD_NEAR)) continue;
    showCard(w, { kind: 'tip', kicker: 'Geldwagen', title: 'De Poen Express is opengeblazen', body: 'Pak de geldzak voordat de politie er is.', duration: 5, key: 'cashvan-blown-' + v.id, voice: false });
  }
  if (!loot.length) return;
  const who = grabbers(w);
  for (let i = loot.length - 1; i >= 0; i--) {
    const l = loot[i];
    if (now > l.until) { loot.splice(i, 1); continue; }
    const g = who.find((q) => Math.hypot(q.x - l.x, q.y - l.y) <= LOOT_RADIUS && quotumVandaag('geldwagen:' + q.slot) < CASHVAN_PER_DAY);
    if (!g) {
      // the bag stays until it is gone; a player who already had his three today hears it once per bag
      const vol = who.find((q) => q.lokaal && Math.hypot(q.x - l.x, q.y - l.y) <= LOOT_RADIUS);
      if (vol && !l.volGezegd) { l.volGezegd = true; w.addMessage(`Je hebt vandaag al ${CASHVAN_PER_DAY} geldzakken: deze laat je liggen.`, 3.5); }
      continue;
    }
    loot.splice(i, 1);
    quotumNeem('geldwagen:' + g.slot, CASHVAN_PER_DAY);
    reportCrime(w, 'cashVanLoot', { seen: true, dader: g.slot });
    const pay = cashVanLoot(wantedVan(w, g.slot));
    if (g.lokaal) {
      noteMoney('Misdaad');
      w.money += pay;
      noteBuit(w, pay); // golf 3 (p29): bij een arrestatie gaat deze verse buit in beslag (gepaktinzet.js)
      showCard(w, { kind: 'prestatie', kicker: 'Geldwagen', title: 'Geldzak binnen', body: `+${euro(pay)} · de politie zit je op de hielen`, duration: 5, key: 'cashvan-loot-' + now, voice: false });
    } else if (w.coopDeel) {
      // the guest's own wallet: coopDeel pays exactly the listed slot (coopnet.js deelMetGasten, info.slots)
      w.coopDeel(pay, { slots: [g.slot] });
    }
  }
}

// For the tests: the bags on the ground, and a clean start.
export const cashVanLootDebug = () => loot.map((l) => ({ x: l.x, y: l.y }));
export function resetCashVan() { loot.length = 0; }
