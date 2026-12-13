import { noteMoney } from './finance.js'; // #1460: elke post met een naam in het kasboek
import { setOwnedOutletQuery, setBarCountQuery } from './snackchain_owner.js';
import { hoofdspeler } from './players.js';
import { getShopsForRender } from './shops.js';
import { unlockAchievement, setStatMax } from './achievements.js';
import { iconDisc } from './activitykit.js';
import { toonUitje } from './uitjepaneel.js';
import { isShopOpen } from './shopui.js';
import { isInWater, pointInPolygon } from './util.js';
import { pushAudioEvent } from './pedgeom.js';
import { sfxEvent } from './sfx/haken.js';
import {
  STORE_KEY, CHAIN_NAME, SNACK, LEVEL_NAMES, newChain, restore, serialize, outletCount, outletCost, upgradeCost, buy, upgrade, collect, accrue,
  tillTotal, totalIncomePerMin, chainRank, counterSpot, nextOutletGainPerMin, vestigingBij } from './snackrules.js';

// Kroketkoning: buy the snack bars of the province one by one (the invented
// chain Kroketkoning), upgrade them and empty the tills in person. The counter
// stands on the other side of the door than the Muurkroket machine
// (snackautomaat.js). The chain lives in the browser storage under
// `gde-snackketen-v1`, separate from the main save, so old saves keep working.
// Rules: snackrules.js. `window.__snackketen` debug.
const ACCENT = '#e0902f';
const USE_RADIUS = 2.4;
const SAVE_EVERY = 20;
const CONFIRM_SECS = 6;   // S1/S12: E vraagt eerst, een tweede E binnen deze tijd koopt (eerst kocht één E meteen voor €1.200)

let chain = newChain();
let spots = [];
let saveT = 0;
let dirty = false;
let confirmId = null;     // de snackbar waarvan de koop op een tweede E wacht
let confirmT = 0;

const euro = (v) => `€${Math.floor(v).toLocaleString('nl-NL')}`;

function load() {
  try { chain = restore(localStorage.getItem(STORE_KEY) || ''); } catch (e) { chain = newChain(); }
}

function save() {
  dirty = false;
  try { localStorage.setItem(STORE_KEY, serialize(chain)); } catch (e) { /* private window: the chain lives for this session only */ }
}

function buildSpots(map) {
  // open ground: not in the water, not inside a building
  const free = map ? (x, y) => !isInWater(map, x, y) && !map.buildingsNear(x, y, 1).some((b) => pointInPolygon(x, y, b.pts)) : () => true;
  spots = [];
  for (const s of getShopsForRender()) {
    if (s.type !== 'snack' || s.country) continue;
    const c = counterSpot(s, free);
    spots.push({ id: `${Math.round(s.x)}_${Math.round(s.y)}`, x: c.x, y: c.y, shop: s });
  }
}

function nearest(w) {
  const p = hoofdspeler(w);
  let best = null, bd = USE_RADIUS;
  for (const s of spots) {
    const d = Math.hypot(p.x - s.x, p.y - s.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// What the next bar really adds, per hour of play: the chain bends towards its ceiling, so a later bar adds less (#1475).
export const buySubText = (c) => {
  const perUur = Math.round(nextOutletGainPerMin(c) * 60);
  return `${euro(outletCost(outletCount(c)))} · je keten verdient dan ${perUur >= 1 ? `${euro(perUur)} per uur meer` : 'bijna niets meer'}`;
};

function promptFor(s) {
  const o = chain.outlets[s.id];
  if (!o) {
    if (outletCount(chain) >= SNACK.maxOutlets) return { label: `${CHAIN_NAME}: geen vestiging meer mogelijk`, sub: `${SNACK.maxOutlets} van ${SNACK.maxOutlets} vestigingen` };
    if (confirmId === s.id) return { label: `${CHAIN_NAME}: nog een keer om te kopen`, sub: buySubText(chain) };
    return { label: `${CHAIN_NAME}: deze snackbar kopen?`, sub: buySubText(chain) };
  }
  const till = Math.floor(o.till);
  if (till >= 1) return { label: `${CHAIN_NAME}: kassa legen`, sub: `${euro(till)} in de kassa · ${LEVEL_NAMES[o.level]}` };
  if (o.level < SNACK.maxLevel) return { label: `${CHAIN_NAME}: ${LEVEL_NAMES[o.level + 1].toLowerCase()} van maken`, sub: `${euro(upgradeCost(o.level))} · nu ${LEVEL_NAMES[o.level]}` };
  return { label: `${CHAIN_NAME} ${LEVEL_NAMES[o.level]}`, sub: 'Kassa is leeg · hoogste niveau' };
}

function ding(w, s) { pushAudioEvent(w, { kind: 'fx', name: 'shop_bell', x: s.x, y: s.y }); }

function interactAt(w, s) {
  const o = chain.outlets[s.id];
  if (!o) {
    if (confirmId !== s.id) {
      // eerst vragen: één E kocht meteen een vestiging, ook per ongeluk bij een gewone snackbar (S1, #1475)
      const cost = outletCost(outletCount(chain));
      if (outletCount(chain) < SNACK.maxOutlets && w.money < cost) { w.addMessage(`Te weinig geld (${euro(cost)})`, 2.8); return; }
      confirmId = s.id; confirmT = CONFIRM_SECS;
      w.addMessage(`Snackbar kopen voor ${euro(cost)}? Druk nog een keer op {E}.`, 3);
      return;
    }
    confirmId = null;
    const r = buy(chain, s.id, w.money);
    if (!r.ok) { w.addMessage(r.why + (r.cost ? ` (${euro(r.cost)})` : ''), 2.8); return; }
    noteMoney('Bezit');
    w.money -= r.cost;
    toonUitje(w, 'snackketen', { regel: `Snackbar gekocht voor ${euro(r.cost)}: nu ${outletCount(chain)} ${outletCount(chain) === 1 ? 'vestiging' : 'vestigingen'}`, hint: 'Kom later terug om de kassa te legen', secs: 4 });
    unlockAchievement(w, 'snackketen_eerste');
    ding(w, s);
  } else if (o.till >= 1) {
    const euros = collect(chain, s.id);
    noteMoney('Snackketen');
    w.money += euros;
    toonUitje(w, 'snackketen', { regel: `Kassa geleegd: ${euro(euros)}`, hint: '[E] verbouwen', secs: 3 });
    ding(w, s);
    sfxEvent(w, 'shop_drawer', s.x, s.y);   // SFX ronde 6: de kassalade schuift open (naast de bel)
  } else if (o.level < SNACK.maxLevel) {
    const r = upgrade(chain, s.id, w.money);
    if (!r.ok) { w.addMessage(r.why + (r.cost ? ` (${euro(r.cost)})` : ''), 2.8); return; }
    noteMoney('Bezit');
    w.money -= r.cost;
    toonUitje(w, 'snackketen', { regel: `Verbouwd tot ${LEVEL_NAMES[o.level].toLowerCase()} voor ${euro(r.cost)}`, hint: '[E] volgende', secs: 3 });
  } else {
    w.addMessage('De kassa is leeg. Kom later terug.', 2.2);
  }
  const n = outletCount(chain);
  setStatMax(w, 'snackBars', n);
  if (chainRank(chain) >= 1) unlockAchievement(w, 'snackketen_keten');
  if (chainRank(chain) >= 3) unlockAchievement(w, 'snackketen_rijk');
  save();
}

function glyph(ctx) {
  ctx.fillStyle = '#f2ede0';
  ctx.fillRect(-1.2, -3, 2.4, 6);
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-1.2, -3, 2.4, 1.6);
}

// De plekken voor de Te doen-rij: met vestigingen de volste kassa eerst, zonder de dichtstbijzijnde snackbar die je kunt kopen.
export function todoSpots(w, n = outletCount(chain), lijst = spots, outlets = chain.outlets) {
  const p = w ? hoofdspeler(w) : null;
  const naam = (s) => (outlets[s.id] ? `${CHAIN_NAME} vestiging` : 'Snackbar te koop');
  const kies = n ? lijst.filter((s) => outlets[s.id]).sort((a, b) => (outlets[b.id].till || 0) - (outlets[a.id].till || 0))
    : lijst.filter((s) => !outlets[s.id]).sort((a, b) => (p ? Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y) : 0));
  return kies.slice(0, 1).map((s) => ({ id: s.id, name: naam(s), x: s.x, y: s.y }));
}

// Is er een eigen vestiging binnen r meter van (x, y)? De bijbaan "Overlast bij de snackbar" vraagt het voor de Kroketkoning in de
// Herenstraat (missie_snackbar.js snackbarRol): was die van jou, dan bleef hij toch van Rinus (audit bezit 0.70).
export const eigenVestigingBij = (x, y, r = 60) => vestigingBij(spots, chain.outlets, x, y, r);
setOwnedOutletQuery(eigenVestigingBij);
setBarCountQuery(() => outletCount(chain)); // #1378 S7: de bars tellen mee in de eindscore van de wagen

// S12 (#1482): de volgende snackbar als spaardoel in Te doen (spaardoel.js). Elke bar is 1,4 keer duurder dan de vorige, dus er
// blijft lang iets om voor te sparen. null als de keten vol is.
export function snackSpaardoel(c = chain) {
  const n = outletCount(c);
  if (n >= SNACK.maxOutlets) return null;
  return { id: 'snackbar', naam: `snackbar ${n + 1} van ${CHAIN_NAME}`, prijs: outletCost(n), waar: `De volgende snackbar voor je keten koop je aan de toonbank van een snackbar die nog niet van jou is: ${buySubText(c)}.` };
}

export const SNACKKETEN = {
  id: 'snackketen',
  layer: 'snackketen',
  legend: { kind: 'act-snackketen', label: 'Kroketkoning', note: 'snackbarketen: koop snackbars, bouw ze om en leeg de kassa' },
  // #679: een klein meetbaar doel met een teller, per speler (de keten zit in zijn eigen opslag).
  // het plafond is SNACK.maxOutlets (24), niet 5: bij de zesde vestiging stond er "6 van 5"
  doel: () => ({ tekst: `${outletCount(chain)} van ${SNACK.maxOutlets} vestigingen` }),
  init(w) {
    load();
    buildSpots(w.map);
    window.__snackketen = {
      chain: () => chain,
      spots: () => spots.map((s) => ({ id: s.id, x: s.x, y: s.y })),
      reset: () => { chain = newChain(); },
      income: () => totalIncomePerMin(chain),
    };
  },
  // Te doen (audit bezit 0.70): zonder vestiging stond Kroketkoning nergens (de kaart toont alleen eigen vestigingen). Nu één rij met de dichtstbijzijnde
  // snackbar als doel: zonder vestiging een die je kunt kopen, daarna je eigen vestiging met de volste kassa. Per speler (de keten zit in zijn eigen opslag).
  todo: (w) => {
    const n = outletCount(chain);
    return {
      key: 'act:snackketen', title: n ? `${CHAIN_NAME}: leeg je kassa's` : `${CHAIN_NAME}: koop je eerste snackbar`, meta: `${n} van ${SNACK.maxOutlets} vestigingen`, kicker: CHAIN_NAME,
      text: n ? `Je snackbars vullen hun kassa terwijl je speelt: nu ${euro(tillTotal(chain))}. Loop naar de toonbank om hem te legen.` : 'Koop een snackbar aan de toonbank: eerst de vraag, dan de koop. Hij verdient terwijl je speelt.',
      spots: (world) => todoSpots(world, n),
    };
  },
  // op de kaart alleen je eigen vestigingen; de spotcheck (all) en de bot krijgen elke snackbar
  spots: (all = false) => spots.filter((s) => all || chain.outlets[s.id]).map((s) => ({ id: s.id, name: `${CHAIN_NAME} vestiging`, x: s.x, y: s.y })),
  prompt(w) {
    if (isShopOpen() || hoofdspeler(w).inVehicle || hoofdspeler(w).swimming) return null;
    const s = nearest(w);
    if (!s) return null;
    const p = promptFor(s);
    return { id: 'snackketen-' + s.id, x: s.x, y: s.y, h: 2.2, key: 'E', label: p.label, sub: p.sub, ring: true };
  },
  secondary: () => [],
  interact(w) {
    if (isShopOpen() || hoofdspeler(w).inVehicle) return false;
    const s = nearest(w);
    if (!s) return false;
    interactAt(w, s);
    return true;
  },
  active: () => false,
  tickAlways: true,   // de kassa's vullen zich overal (snackrules: "earn while you play"), niet alleen binnen 400 m (activityfilter)
  quit: () => {},
  update: () => {},
  tick(dt, w) {
    if (confirmId && (confirmT -= dt) <= 0) confirmId = null;
    if (confirmId && !(nearest(w) && nearest(w).id === confirmId)) confirmId = null;   // weggelopen: de vraag vervalt
    if (!outletCount(chain)) return;
    accrue(chain, Math.min(dt, 1));
    if ((saveT += dt) > SAVE_EVERY) { saveT = 0; save(); }
  },
  camera: () => {},
  icon(ctx, s) {
    iconDisc(ctx, s, ACCENT);
    ctx.save();
    ctx.scale(s, s);
    glyph(ctx);
    ctx.restore();
  },
  mapSub: () => `${outletCount(chain)} vestigingen · ${euro(tillTotal(chain))} in de kassa`,
  ubbo: () => null,
};

