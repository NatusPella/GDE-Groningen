// Kroketkoning: the rules of the snack-bar chain you can build across the
// province (pure, no DOM, no THREE, no storage; node-tested in
// scripts/snackketen_test.mjs). Kroketkoning is an invented chain. You buy
// snack bars one by one, upgrade them, and they earn while you play; the
// earnings pile up in the till (up to a cap) until you collect them in person.
// The game file (snackketen.js) ties this to the real snack bars on the map and
// keeps the chain in the browser storage under `gde-snackketen-v1`.
export const CHAIN_NAME = 'Kroketkoning';
export const STORE_KEY = 'gde-snackketen-v1';

export const SNACK = {
  baseCost: 1200, costGrowth: 1.4, maxOutlets: 24,
  // S1 (#1475): passive income is at most half of active work (€1,250 an hour). One bar earns €4 a minute (€240 an hour, the
  // first one pays back in five hours, was 20 a minute: one hour); above KNEE the chain total bends towards CHAIN_CAP a minute,
  // so the full chain earns about €1,200 an hour instead of €229,000.
  baseIncome: 4, // euro per minute of play per outlet
  chainKnee: 10, chainCap: 20, // euro per minute for the whole chain
  maxLevel: 3, levelBoost: 0.6, upgradeBase: 800, upgradeGrowth: 1.9,
  networkBonus: 0.08, // per other outlet: bulk-buying fat and fame
  capMinutes: 12, // the till holds this many minutes of earnings
  sellBack: 0.5,
};

export const newChain = () => ({ outlets: {}, earned: 0, spent: 0 });
export const outletCount = (c) => Object.keys(c.outlets).length;
// Een eigen vestiging (outlets) binnen r meter van (x, y), uit de plekken { id, x, y } (snackketen.js eigenVestigingBij).
export const vestigingBij = (lijst, outlets, x, y, r = 60) => (lijst || []).some((s) => outlets && outlets[s.id] && Math.hypot(s.x - x, s.y - y) <= r);

export const outletCost = (count) => Math.round(SNACK.baseCost * Math.pow(SNACK.costGrowth, count) / 10) * 10;
export const upgradeCost = (level) => Math.round(SNACK.upgradeBase * Math.pow(SNACK.upgradeGrowth, level) / 10) * 10;
export const LEVEL_NAMES = ['Loket', 'Frituur', 'Snackrestaurant', 'Vlaggenschip'];

function rawIncomePerMin(c, id) {
  const o = c.outlets[id];
  if (!o) return 0;
  const net = 1 + SNACK.networkBonus * (outletCount(c) - 1);
  return SNACK.baseIncome * (1 + SNACK.levelBoost * o.level) * net;
}
// The chain total after the bend: equal below the knee, then towards chainCap but never past it.
export function chainIncome(raw) {
  const k = SNACK.chainKnee, room = SNACK.chainCap - SNACK.chainKnee;
  if (!(raw > k)) return Math.max(0, raw || 0);
  const over = raw - k;
  return k + over / (1 + over / room);
}
export function incomePerMin(c, id) {
  const raw = rawIncomePerMin(c, id);
  if (!raw) return 0;
  const total = Object.keys(c.outlets).reduce((a, k) => a + rawIncomePerMin(c, k), 0);
  return total > 0 ? raw * chainIncome(total) / total : 0;
}
export const capOf = (c, id) => incomePerMin(c, id) * SNACK.capMinutes;
export const tillTotal = (c) => Object.values(c.outlets).reduce((a, o) => a + o.till, 0);
export const totalIncomePerMin = (c) => Object.keys(c.outlets).reduce((a, id) => a + incomePerMin(c, id), 0);
// What one more bar (a new Loket) adds to the chain total a minute. Past the knee the whole chain bends towards chainCap,
// so a later bar adds far less than baseIncome: the buy prompt shows this number, not the base (S12, #1475).
export function nextOutletGainPerMin(c) {
  if (outletCount(c) >= SNACK.maxOutlets) return 0;
  const probe = { outlets: { ...c.outlets, __next: { level: 0, till: 0 } } };
  return Math.max(0, totalIncomePerMin(probe) - totalIncomePerMin(c));
}

// seconds of play pass
export function accrue(c, seconds) {
  if (!(seconds > 0) || !Number.isFinite(seconds)) return; // NaN of negatief zou de kassa blijvend vergiftigen
  for (const id of Object.keys(c.outlets)) {
    const o = c.outlets[id];
    o.till = Math.min(capOf(c, id), o.till + incomePerMin(c, id) * seconds / 60);
  }
}

// Each returns { ok, cost?, why? }; the caller moves the money.
export function buy(c, id, money) {
  if (c.outlets[id]) return { ok: false, why: 'Deze snackbar is al van jou' };
  if (outletCount(c) >= SNACK.maxOutlets) return { ok: false, why: 'Meer vestigingen kan de provincie niet aan' };
  const cost = outletCost(outletCount(c));
  if (money < cost) return { ok: false, why: 'Te weinig geld', cost };
  c.outlets[id] = { level: 0, till: 0 };
  c.spent += cost;
  return { ok: true, cost };
}

export function upgrade(c, id, money) {
  const o = c.outlets[id];
  if (!o) return { ok: false, why: 'Geen vestiging' };
  if (o.level >= SNACK.maxLevel) return { ok: false, why: 'Al een vlaggenschip' };
  const cost = upgradeCost(o.level);
  if (money < cost) return { ok: false, why: 'Te weinig geld', cost };
  o.level++;
  c.spent += cost;
  return { ok: true, cost };
}

// Empty one till (or all of them with id null); returns the euros.
export function collect(c, id = null) {
  let sum = 0;
  for (const k of id ? [id] : Object.keys(c.outlets)) {
    const o = c.outlets[k];
    if (!o) continue;
    sum += o.till;
    o.till = 0;
  }
  const euros = Math.floor(sum);
  c.earned += euros;
  return euros;
}

// Sell a bar back for half of what the last one cost.
export function sell(c, id) {
  if (!c.outlets[id]) return { ok: false, why: 'Geen vestiging' };
  const refund = Math.floor(outletCost(outletCount(c) - 1) * SNACK.sellBack) + Math.floor(c.outlets[id].till);
  delete c.outlets[id];
  return { ok: true, refund };
}

export const chainName = (n) => (n >= 12 ? 'Kroketkoning-rijk' : n >= 5 ? 'Kroketkoning-keten' : n >= 1 ? 'Kroketkoning' : 'geen keten');
// Prestige stage 0..3 from the size and quality of the chain
export function chainRank(c) {
  const n = outletCount(c), flag = Object.values(c.outlets).filter((o) => o.level >= SNACK.maxLevel).length;
  return flag >= 3 && n >= 12 ? 3 : n >= 8 ? 2 : n >= 3 ? 1 : 0;
}

// Where the counter of a snack bar stands: offsets from the door, tried in order,
// the first one that is open ground. The Muurkroket machine (snackautomaat.js)
// owns the right side of the door; the door itself is the last resort.
export const COUNTER_OFFSETS = [[-3.4, 0.6], [-3.4, -1.4], [-2.4, 2.4], [-2.4, -2.4], [0, 2.8], [0, -2.8], [-4.8, 0.6]];
export function counterSpot(door, free) {
  for (const [dx, dy] of COUNTER_OFFSETS) {
    const x = door.x + dx, y = door.y + dy;
    if (free(x, y)) return { x, y };
  }
  return { x: door.x, y: door.y };
}

export function serialize(c) {
  return JSON.stringify({ v: 1, outlets: c.outlets, earned: Math.floor(c.earned), spent: Math.floor(c.spent) });
}

// Never throws: a broken or old save gives an empty chain, and bad entries are dropped.
export function restore(text) {
  const c = newChain();
  try {
    const d = JSON.parse(text);
    if (!d || d.v !== 1 || typeof d.outlets !== 'object') return c;
    for (const [id, o] of Object.entries(d.outlets)) {
      if (!o || typeof id !== 'string' || outletCount(c) >= SNACK.maxOutlets) continue;
      const level = Math.max(0, Math.min(SNACK.maxLevel, Math.floor(Number(o.level) || 0)));
      c.outlets[id] = { level, till: 0 };
      c.outlets[id].till = Math.max(0, Math.min(Number(o.till) || 0, 1e6));
    }
    c.earned = Math.max(0, Number(d.earned) || 0);
    c.spent = Math.max(0, Number(d.spent) || 0);
    for (const id of Object.keys(c.outlets)) c.outlets[id].till = Math.min(c.outlets[id].till, capOf(c, id));
  } catch (e) { /* empty chain */ }
  return c;
}
