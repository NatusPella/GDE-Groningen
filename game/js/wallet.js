// The one write port for world.money (#1653). Every change to the balance goes through earnMoney, spendMoney, chargeMoney or
// setMoney with a reason code; the port labels the ledger (finance.js noteMoney), keeps the balance a whole, finite number,
// books a guest's earnings for his own save (world.coopVerdiend, savegame.js) and keeps a short log per player slot.
// The direct writes elsewhere move here file by file; scripts/geldschrijvers_audit_test.mjs holds the count and only lets it drop.
// Pure (no DOM, no three.js): scripts/wallet_test.mjs.
//
// Samen spelen: each player has his own world.money in his own game; nobody writes another player's balance. A reward for
// someone else goes over the net to his game (coopnet.js) and is booked there through this port. The slot in the log is the
// local player's slot (0 for the one who opened the game and in solo play).
import { noteMoney } from './finance.js';
import { devWarn } from './devwarn.js';

// reason code -> ledger category (null: the ledger's own 'Overig inkomsten' / 'Overige uitgaven', as before)
export const MONEY_REASONS = Object.freeze({
  fine: 'Boetes',
  hospital: 'Ziekenhuis',
  driving: 'Rijden',
  parking: 'Parkeren',
  freight: 'Vracht',
  reward: null,
  farm: null,
  career: null,
  trade: 'Handel',
  pvp: 'Overig inkomsten',
  bus: 'Bus',
  teamBonus: 'Teambonus',
  race: 'Wedstrijden',
  load: null,
  other: null,
});

const LOG_MAX = 64;
const log = [];

const whole = (n) => Math.max(0, Math.round(Number(n) || 0));
// a balance that is no number (a NaN from a price) falls back to the last good one, as main.js does each frame
const balance = (w) => (Number.isFinite(w.money) ? w.money : Number.isFinite(w._goodMoney) ? w._goodMoney : 0);
export const localSlot = (w) => (w && w.coopNet && w.coopNet.role === 'client' && w.coopNet.session ? w.coopNet.session.slot || 0 : 0);
const isGuest = (w) => !!(w && w.coopNet && w.coopNet.role === 'client');

function label(reason) {
  if (!Object.prototype.hasOwnProperty.call(MONEY_REASONS, reason)) { devWarn('wallet', new Error(`unknown money reason ${reason}`)); return; }
  const cat = MONEY_REASONS[reason];
  if (cat) noteMoney(cat);
}

function note(w, reason, amount) {
  if (log.length >= LOG_MAX) log.shift();
  log.push({ slot: localSlot(w), reason, amount, balance: balance(w), t: Number.isFinite(w.time) ? w.time : 0 });
}

// Money in. `guestSave`: 'auto' books it for a guest's own save (world.coopVerdiend), true always, false never. Returns the amount.
export function earnMoney(w, amount, reason, { guestSave = 'auto' } = {}) {
  const b = whole(amount);
  if (!w || b <= 0) return 0;
  label(reason);
  w.money = balance(w) + b;
  if (guestSave === true || (guestSave === 'auto' && isGuest(w))) w.coopVerdiend = (w.coopVerdiend || 0) + b;
  note(w, reason, b);
  return b;
}

// A purchase: only when the balance covers it. Returns true when paid.
export function spendMoney(w, amount, reason) {
  const b = whole(amount);
  if (!w || b <= 0 || balance(w) < b) return false;
  label(reason);
  w.money = balance(w) - b;
  note(w, reason, -b);
  return true;
}

// A fine or a bill: takes what there is, never below zero. Returns what was taken.
export function chargeMoney(w, amount, reason) {
  const b = whole(amount);
  if (!w || b <= 0) return 0;
  const taken = Math.min(b, Math.max(0, balance(w)));
  label(reason);
  w.money = Math.max(0, balance(w) - b);
  note(w, reason, -taken);
  return taken;
}

// A charge in euros with cents (a parking meter): takes what the balance covers, never below zero, rounded to the cent. Returns what was taken.
export function chargeMoneyExact(w, amount, reason) {
  const b = Math.round((Number(amount) || 0) * 100) / 100;
  if (!w || b <= 0) return 0;
  const bal = balance(w);
  const taken = Math.min(b, Math.max(0, bal));
  label(reason);
  w.money = Math.max(0, Math.round((bal - b) * 100) / 100);
  note(w, reason, -taken);
  return taken;
}

// A new balance outright (a load, a merge of a session into a save, a cheat): no ledger entry and no guest booking.
export function setMoney(w, value, reason = 'load') {
  if (!w) return 0;
  const v = Math.max(0, Math.floor(Number(value) || 0));
  w.money = v;
  note(w, reason, 0);
  return v;
}

// The last bookings (newest last), optionally for one slot: for the evening overview and the error report.
export function moneyBookings(slot = null) {
  return slot == null ? log.slice() : log.filter((e) => e.slot === slot);
}
export function _resetWalletForTests() { log.length = 0; }
