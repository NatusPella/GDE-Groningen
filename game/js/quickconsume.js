// In-world quick-use consumables and action radial menu: lets players eat carried snacks,
// caught fish, or use EHBO first-aid kits during active gameplay without opening the pause menu.
// Local per player (eten.js, hungerlive.js): nothing is sent over the network.
import { eetVoorraad, eet } from './eten.js';
import { isPeckish } from './hungerlive.js';
import { hoofdspeler } from './spelersregister.js';
import { openRadialPages, setRadialAction, radialIsOpen } from './actionradial.js';
import { sfxEvent } from './sfx/haken.js';
import { playerBusy } from './busy.js';

export const QUICK_CONSUME_KEY = '=';
export const LOW_HEALTH_THRESHOLD = 55;
export const CONSUME_COOLDOWN_S = 1.2;

const BLOCKED_BUSY_REASONS = ['cinematic', 'activityGame', 'sideJob', 'padel', 'heliRun'];
const lastConsumeByWorld = new WeakMap();
let activeWorld = null;

function worldTime(world, now) {
  if (Number.isFinite(now)) return now;
  const t = Number(world && world.time);
  return Number.isFinite(t) ? t : 0;
}

function isEatingActive(world, now) {
  const player = hoofdspeler(world);
  return !!(player && player.etenAct && Number(player.etenTot) > now);
}

/**
 * Returns whether in-world consumption is currently allowed (blocks pause menu,
 * cutscenes, ragdoll/respawn states, and incompatible minigames/modes).
 */
export function canQuickConsume(world, opts = {}) {
  if (!world) return false;
  if (world.paused || world.uiPaused || world.coopHold) return false;
  if (world.pigeonMode || world.heliRun || world.balloonRide || world.padelGame) return false;
  if (world.pendingRespawn || world.challengeHoldPlayer) return false;
  if (opts.cinematic) return false;
  const player = hoofdspeler(world);
  if (player && player.ragdoll) return false;
  if (playerBusy(world, BLOCKED_BUSY_REASONS).busy) return false;
  return true;
}

/**
 * Deterministic smart selection for the quick-consume hotkey:
 * - Below LOW_HEALTH_THRESHOLD: prioritize EHBO kit, otherwise highest-HP food/fish.
 * - Moderate health or hungry: prioritize food/fish (smallest item covering missing HP,
 *   or highest-HP food if none covers the full gap; lowest-HP food when only eating for hunger).
 * - Falls back to EHBO if no food/fish is carried.
 * - Returns null when inventory is empty.
 */
export function pickBestConsumable(world, stock = eetVoorraad(world)) {
  if (!Array.isArray(stock) || !stock.length) return null;
  const rawHealth = Number(world && world.health);
  const health = Number.isFinite(rawHealth) ? rawHealth : 100;
  const peckish = isPeckish(world);
  const ehbo = stock.find((item) => item.id === 'ehbo') || null;
  const foods = stock.filter((item) => item.id !== 'ehbo');

  if (health < LOW_HEALTH_THRESHOLD) {
    if (ehbo) return ehbo;
    return foods.reduce((best, cur) => (cur.hp > best.hp ? cur : best), foods[0]);
  }

  if (foods.length) {
    const missing = Math.max(0, 100 - health);
    if (missing === 0 && peckish) {
      return foods.reduce((best, cur) => (cur.hp < best.hp ? cur : best), foods[0]);
    }
    if (missing > 0) {
      const covering = foods.filter((item) => item.hp >= missing);
      if (covering.length) {
        return covering.reduce((best, cur) => (cur.hp < best.hp ? cur : best), covering[0]);
      }
      return foods.reduce((best, cur) => (cur.hp > best.hp ? cur : best), foods[0]);
    }
    return foods[0];
  }

  return ehbo;
}

/** Builds the list page for openRadialPages() from eetVoorraad(world). */
export function consumableRadialPages(world, stock = eetVoorraad(world)) {
  const items = (Array.isArray(stock) ? stock : []).map((item) => ({
    id: item.id,
    label: item.label,
    sub: `${item.aantal}× · +${item.hp} gezondheid`,
    icon: item.id === 'ehbo' ? 'ehbo' : item.id.startsWith('vis:') ? 'vis' : 'eten',
  }));
  return [{ id: 'eten', title: 'Eten & EHBO', layout: 'lijst', items }];
}

/**
 * Consumes a specific item id in-world, respecting cooldown and active eating animation.
 * Plays shop_bag_rustle for EHBO or snack_wrap for food when quantity decreases,
 * and forwards the eet() message to world.addMessage().
 */
export function consumeItem(world, id, opts = {}) {
  if (!world) return { consumed: false, blocked: true, message: '', id: id || '' };
  const now = worldTime(world, opts.now);
  const lastAt = lastConsumeByWorld.get(world);
  if (lastAt !== undefined && now >= lastAt && now - lastAt < CONSUME_COOLDOWN_S) {
    return { consumed: false, blocked: true, reason: 'cooldown', message: '', id: id || '' };
  }
  if (id && id !== 'ehbo' && isEatingActive(world, now)) {
    return { consumed: false, blocked: true, reason: 'eating', message: '', id };
  }

  const before = world.eten && id ? Math.floor(Number(world.eten[id]) || 0) : 0;
  const message = eet(world, id);
  const after = world.eten && id ? Math.floor(Number(world.eten[id]) || 0) : 0;
  const consumed = after < before;

  if (consumed) {
    sfxEvent(world, id === 'ehbo' ? 'shop_bag_rustle' : 'snack_wrap');
    lastConsumeByWorld.set(world, now);
  }
  if (message && typeof world.addMessage === 'function') world.addMessage(message, 3);
  return { consumed, blocked: false, message, id: id || '' };
}

/** Handles the quick-consume hotkey during active gameplay. */
export function tryQuickConsume(world, opts = {}) {
  const input = world && world.input;
  if (!input || !input.wasPressed || !input.wasPressed(QUICK_CONSUME_KEY)) return false;
  if (radialIsOpen() || !canQuickConsume(world, opts)) return false;
  if (input.consume) input.consume(QUICK_CONSUME_KEY);
  const best = pickBestConsumable(world);
  consumeItem(world, best ? best.id : '', opts);
  return true;
}

/** Opens the dynamic consumables list in the action radial without pausing gameplay. */
export function openConsumableRadial(world, opts = {}) {
  if (!canQuickConsume(world, opts)) return false;
  const stock = eetVoorraad(world);
  if (!stock.length) {
    const message = eet(world, '');
    if (message && typeof world.addMessage === 'function') world.addMessage(message, 3);
    return false;
  }
  const pages = consumableRadialPages(world, stock);
  return openRadialPages('eten', pages, {
    sel: 0,
    runner: (item) => {
      if (item && !item.disabled) consumeItem(world, item.id);
    },
  });
}

/** Binds the active world for the 'etenwiel' radial action (used by gamepad and touch). */
export function initQuickConsume(world) {
  activeWorld = world || null;
}

setRadialAction('etenwiel', () => (activeWorld ? openConsumableRadial(activeWorld) : false));
