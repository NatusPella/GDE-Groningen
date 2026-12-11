// The frying game of the snack-wagon side job (owner decision 11-12, G42, #1460): behind the hatch of a snack wagon you fry what the
// customer orders. A key drops the snack in the fryer basket; the same key again scoops it out. Scoop in the golden window: good.
// Too early is limp, too late is burnt, an extra snack is waste: each mistake costs tip, never the shift and never a failed job.
// A customer who waits too long grumbles and gives no tip, but stays and pays: nobody walks off, nothing fails.
// The shift starts calm (one customer at a time, one snack), and gets busier: a queue of two, then three, and on a festival or
// match day a queue of four with faster arrivals and bigger orders.
// Pure: no DOM, no THREE, no Math.random (an rng comes in), no clock of its own (scripts/snackfry_test.mjs).
// Player text is Dutch; the snacks are generic (no brands).

export const SNACKS = Object.freeze({
  friet: { key: '1', label: 'Friet', cook: 5.0 },
  kroket: { key: '2', label: 'Kroket', cook: 4.0 },
  frikandel: { key: '3', label: 'Frikandel', cook: 3.5 },
  eierbal: { key: '4', label: 'Eierbal', cook: 4.5 },
  saus: { key: '5', label: 'Mayonaise', cook: 0 },     // no frying: straight onto the tray
});
export const SNACK_IDS = Object.keys(SNACKS);
export const FRIED_IDS = SNACK_IDS.filter((id) => SNACKS[id].cook > 0);
export const KEY_TO_SNACK = Object.freeze(Object.fromEntries(SNACK_IDS.map((id) => [SNACKS[id].key, id])));

export const FRYER_BASKETS = 3;
export const TIP_MAX = 2;                 // euro tip per customer; each mistake costs one
export const BASE_START = 0.5;            // euro per customer, plus per snack (S1 norm: ~€2.000 per hour, scripts/snackfry_test.mjs)
export const BASE_PER_SNACK = 0.4;
export const PATIENCE_S = 40;             // a customer waits this long before he grumbles (counted from arrival)

// How busy it is: by the number of customers served this shift, and a festival or match day (rush = 'feest').
// maxQueue: how many customers can wait at once; arrive: seconds between arrivals; items: [min, max] fried snacks per order.
export function drukte(served, rush = 'rustig') {
  const n = Math.max(0, served | 0);
  const base = n < 2 ? { level: 'rustig', maxQueue: 1, arrive: 6, items: [1, 1] }
    : n < 6 ? { level: 'gewoon', maxQueue: 2, arrive: 9, items: [1, 2] }
      : { level: 'druk', maxQueue: 3, arrive: 7, items: [2, 3] };
  if (rush !== 'feest' || n < 2) return base;  // even on a festival the first two customers come one at a time
  return { level: 'feest', maxQueue: 4, arrive: 5, items: [2, 3] };
}

// The golden window: shorter at a higher level (3 s at level 1, 2 s at level 5).
export const goldenWindow = (level = 1) => 3 - Math.min(4, Math.max(0, (level | 0) - 1)) * 0.25;

const NAMES = ['Een student', 'Een bouwvakker', 'Een opa met pet', 'Een gezin', 'Een fietser', 'Een buschauffeur', 'Een toerist', 'Een supporter'];

function makeOrder(rng, items) {
  const [lo, hi] = items;
  const count = lo + Math.floor(rng() * (hi - lo + 1));
  const order = {};
  for (let k = 0; k < count; k++) {
    const id = FRIED_IDS[Math.floor(rng() * FRIED_IDS.length) % FRIED_IDS.length];
    order[id] = (order[id] || 0) + 1;
  }
  if (rng() < 0.5) order.saus = 1;
  return order;
}

export function createShift({ level = 1, rush = 'rustig', rng = Math.random } = {}) {
  const s = { t: 0, level, rush, rng, served: 0, seq: 0, queue: [], fryer: [], tray: {}, mistakes: 0, nextArrive: 0.8, last: '' };
  return s;
}

export function orderSize(order) { return Object.values(order || {}).reduce((a, b) => a + b, 0); }
export const friedCount = (order) => FRIED_IDS.reduce((a, id) => a + ((order && order[id]) || 0), 0);

// The order as Dutch text: "2x friet, kroket en mayonaise".
export function orderText(order) {
  const parts = SNACK_IDS.filter((id) => order && order[id]).map((id) => `${order[id] > 1 ? order[id] + 'x ' : ''}${SNACKS[id].label.toLowerCase()}`);
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} en ${parts[parts.length - 1]}`;
}

// What the front customer still needs: per snack the number missing from the tray.
export function missing(s) {
  const c = s.queue[0];
  if (!c) return {};
  const out = {};
  for (const id of SNACK_IDS) { const m = (c.order[id] || 0) - (s.tray[id] || 0); if (m > 0) out[id] = m; }
  return out;
}

function arrive(s, ev) {
  const d = drukte(s.served + s.queue.length, s.rush);
  if (s.queue.length >= d.maxQueue) return;
  // the calm start: a new customer only when the hatch is empty
  s.seq++;
  const c = { id: s.seq, name: NAMES[Math.floor(s.rng() * NAMES.length) % NAMES.length], order: makeOrder(s.rng, d.items), wait: 0, grumpy: false };
  s.queue.push(c);
  s.nextArrive = s.t + d.arrive * (0.8 + s.rng() * 0.4);
  ev.push({ type: 'arrive', customer: c, queue: s.queue.length });
}

// One frame: the clock, arrivals, the fryer (burning) and patience. Returns events.
export function step(s, dt) {
  const ev = [];
  if (!(dt > 0)) return ev;
  s.t += dt;
  if (s.t >= s.nextArrive) arrive(s, ev);
  const gw = goldenWindow(s.level);
  for (let i = s.fryer.length - 1; i >= 0; i--) {
    const b = s.fryer[i];
    const wasGolden = b.t >= SNACKS[b.id].cook;
    b.t += dt;
    if (!wasGolden && b.t >= SNACKS[b.id].cook) ev.push({ type: 'golden', id: b.id });
    if (b.t > SNACKS[b.id].cook + gw) {
      s.fryer.splice(i, 1);
      mistake(s, ev, 'burnt', `${SNACKS[b.id].label} verbrand: weggooien en opnieuw.`);
    }
  }
  for (const c of s.queue) {
    c.wait += dt;
    if (!c.grumpy && c.wait > PATIENCE_S + orderSize(c.order) * 4) { c.grumpy = true; ev.push({ type: 'grumpy', customer: c, text: `${c.name} moppert: dat duurt lang. Geen fooi.` }); }
  }
  return ev;
}

function mistake(s, ev, type, text) {
  s.mistakes++;
  s.last = text;
  ev.push({ type, text, mistakes: s.mistakes });
}

// The state of a basket: 'raw' (not done yet), 'golden' (scoop now) or 'burnt' (never kept: step() bins it). f: 0..1 of the cook time.
export function basketState(s, b) {
  const cook = SNACKS[b.id].cook;
  return { phase: b.t < cook ? 'raw' : 'golden', f: Math.min(1, b.t / cook), left: Math.max(0, cook + goldenWindow(s.level) - b.t) };
}

// A key press ('1'..'5'). Returns events; a served customer gives { type: 'served', result }.
export function press(s, key) {
  const ev = [];
  const id = KEY_TO_SNACK[String(key)];
  if (!id) return ev;
  const c = s.queue[0];
  if (!c) { ev.push({ type: 'idle', text: 'Nog geen klant aan het luik.' }); return ev; }
  if (SNACKS[id].cook === 0) {
    if ((missing(s)[id] || 0) > 0) { s.tray[id] = (s.tray[id] || 0) + 1; ev.push({ type: 'add', id }); }
    else mistake(s, ev, 'extra', 'Saus waar niemand om vroeg: zonde.');
    return finishIfDone(s, ev);
  }
  const i = s.fryer.findIndex((b) => b.id === id);
  if (i < 0) {
    if (s.fryer.length >= FRYER_BASKETS) { ev.push({ type: 'full', text: 'Alle mandjes hangen in het vet.' }); return ev; }
    s.fryer.push({ id, t: 0 });
    ev.push({ type: 'drop', id });
    return ev;
  }
  const b = s.fryer[i];
  s.fryer.splice(i, 1);
  if (b.t < SNACKS[id].cook) { mistake(s, ev, 'raw', `${SNACKS[id].label} te vroeg eruit: slap. Opnieuw.`); return ev; }
  if (!((missing(s)[id] || 0) > 0)) { mistake(s, ev, 'extra', `Een ${SNACKS[id].label.toLowerCase()} te veel: die gaat weg.`); return ev; }
  s.tray[id] = (s.tray[id] || 0) + 1;
  ev.push({ type: 'add', id });
  return finishIfDone(s, ev);
}

function finishIfDone(s, ev) {
  const c = s.queue[0];
  if (!c || Object.keys(missing(s)).length) return ev;
  const result = customerResult(c, s.mistakes);
  s.queue.shift();
  s.tray = {};
  s.mistakes = 0;
  s.served++;
  ev.push({ type: 'served', customer: c, result });
  return ev;
}

// The pay for one customer: base for the order, tip minus one per mistake, no tip when he grumbled. Never negative, never a failure.
export function customerResult(c, mistakes = 0) {
  const base = BASE_START + friedCount(c.order) * BASE_PER_SNACK;
  const tip = c.grumpy ? 0 : Math.max(0, TIP_MAX - (mistakes | 0));
  const flawless = !c.grumpy && !mistakes;
  const text = flawless ? `${c.name} is blij: goudbruin en snel.` : c.grumpy ? `${c.name} betaalt, maar zonder fooi.` : `${c.name} betaalt, met wat minder fooi.`;
  return { base, tip, flawless, text, failed: false };
}
