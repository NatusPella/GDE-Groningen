// Variety for short repeated lines (police barks, street chatter): a shuffle bag
// instead of a fresh random pick each time. Every item plays once before any
// item plays again, the first of a new round is never the last of the previous
// one, and an item that played less than `cooldown` seconds ago is skipped.
// Pure (no audio, no world); the random source is injectable for tests.
//
//   const bag = createBarkBag(['a', 'b', 'c'], { cooldown: 30 });
//   bag.next(now)                    -> an item, or null when every item is cooling down
//   bag.next(now, { force: true })   -> the least recently played item when all cool down
//   bag.next(now, { filter: fn })    -> only items for which fn(item) is true
export function createBarkBag(items, { cooldown = 0, random = Math.random } = {}) {
  const pool = Array.from(items || []);
  const lastAt = new Map();      // item -> time it last played
  let queue = [];
  let last = null;

  function refill() {
    queue = pool.slice();
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    // no back-to-back repeat over the round boundary
    if (queue.length > 1 && queue[0] === last) [queue[0], queue[1]] = [queue[1], queue[0]];
  }

  const cool = (item, now) => lastAt.has(item) && now - lastAt.get(item) < cooldown;

  function take(item, now) {
    const i = queue.indexOf(item);
    if (i >= 0) queue.splice(i, 1);
    lastAt.set(item, now);
    last = item;
    return item;
  }

  function next(now = 0, { force = false, filter = null } = {}) {
    if (!pool.length) return null;
    const ok = (item) => !filter || filter(item);
    if (!queue.some(ok)) refill();
    const fresh = (item) => ok(item) && !cool(item, now) && (item !== last || pool.length === 1);
    const ready = queue.find(fresh);
    if (ready !== undefined) return take(ready, now);
    // the rest of this round is cooling down: look in the whole pool before giving up
    const any = pool.find(fresh);
    if (any !== undefined) return take(any, now);
    if (!force) return null;
    let best, bestAt = Infinity;
    for (const item of pool) {
      if (!ok(item)) continue;
      const t = lastAt.has(item) ? lastAt.get(item) : -Infinity;
      if (t < bestAt) { bestAt = t; best = item; }
    }
    return best === undefined ? null : take(best, now);
  }

  return { next, size: () => pool.length, lastPlayed: (item) => lastAt.get(item) };
}
