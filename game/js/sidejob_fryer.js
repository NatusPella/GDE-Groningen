// Bijbaan: achter het luik van de snackwagen (owner decision 11-12, G42, #1460). A parked snack wagon of the made-up
// "De Gouden Mand" on the Grote Markt; you stand at the hatch and fry what the queue orders (keys 1-5, the same key again scoops).
// The rules are pure in snackfryrules.js (scripts/snackfry_test.mjs): a calm start with one customer at a time, busier later,
// queues on a festival or match day (rushNow), mistakes cost tip and never fail the shift. This file places the wagon and the
// queue, feeds the rules with the keys and turns their events into the panel, sounds and pay. One customer served = one round.
// Backspace closes the hatch: the shift ends and you keep what you earned (like the 3-6 minute shift clock in sidejobs.js).
//
// Samen spelen: the shift belongs to whoever starts it (own wagon, own panel, own pay and loopbaan, #429). A player who says J at
// Meedoen? stands next to the hatch as second fryer: {E} scoops a golden snack from the fat for the front customer (coopbijbaan.js
// snackwagen, helperActie): faster service and an extra tip for every participant (bijbaanhulp.js 'frituur'); N gets nothing.
// Dropping out or joining later changes nothing for what a player already earned. Test: scripts/snackfry_test.mjs (rules, adapter
// source), scripts/coop/bijbaan_test.mjs (the rule list).
import { hoofdspeler } from './players.js';
import { Vehicle } from './vehicle.js';
import { buildVehicleMesh } from './models3d_vehicles.js';
import { spawnPed, pedAlive, holdPed, freePed, walkPed, euro } from './sidejobkit.js';
import { createChoicePanel, keycap } from './choicepanel.js';
import { hulpStap, hulpTip } from './bijbaanhulp.js';
import { accentVan, accentVast } from './sidejobprofiel.js';
import { sfxEvent } from './sfx/haken.js';
import { centreOf } from './evenementen.js';
import { live as arenaLive } from './arenalive.js';
import { createShift, step, press, missing, orderText, drukte, basketState, SNACKS, SNACK_IDS, KEY_TO_SNACK } from './snackfryrules.js';
import { dist } from './util.js';

const REACH = 2.6;          // from the hatch
const FAR_LEAVE = 9;
const RUSH_R = 2500;        // a festival within this distance of the wagon makes it busy
const RUSH_EVERY_S = 10;
const HATCH = { x: 0.2, y: 1.95 };   // the hatch in wagon space (+y is the kerb side), as snackvans3d.js places its seller
const QUEUE_START = 3.4, QUEUE_STEP = 1.15;
const SHIRTS = ['#e0902f', '#3a7ab8', '#a05ab0', '#6a9a5a', '#d8b030', '#c04a3a', '#2f8f8a'];
const DRUKTE_TEKST = { rustig: 'rustig', gewoon: 'loopt', druk: 'druk', feest: 'feestdrukte' };
const BOSS = 'Frituurbaas Ria';

let panel = null;
const ensurePanel = () => panel || (panel = createChoicePanel(accentVan('snackwagen')));
function closePanel(c) { if (panel) panel.hide(); c.data.open = false; }

// A festival nearby (world.eventsNow, evenementenlive.js) or a match day at the stadium (arenalive.js): then it is 'feest'.
export function rushNow(w, at) {
  try {
    for (const ev of (w && w.eventsNow) || []) { const p = centreOf(ev); if (p && Math.hypot(p.x - at.x, p.y - at.y) <= RUSH_R) return 'feest'; }
    if (arenaLive && arenaLive.occ && arenaLive.occ.kind === 'wedstrijddag') return 'feest';
  } catch (e) { return 'rustig'; } // a missing source never makes it busy
  return 'rustig';
}

function wagonSpot(map, spot) {
  const o = map.findOpenSpawn(spot.x + 3, spot.y - 3, 14);
  return o ? { x: o.x, y: o.y } : { x: spot.x + 3, y: spot.y - 3 };
}
const hatchOf = (d) => ({ x: d.wagon.x + HATCH.x, y: d.wagon.y + HATCH.y });
// the queue stands in front of the hatch, away from the wagon (+y), the first customer ~2.5 m from where you stand
const queueSpot = (d, k) => ({ x: d.wagon.x + HATCH.x + (k % 2 ? 0.35 : -0.15), y: d.wagon.y + HATCH.y + QUEUE_START - 0.9 + Math.max(0, k) * QUEUE_STEP });

function buildWagon(c, at) {
  const v = new Vehicle(at.x, at.y, 0, { name: 'foodtruck', len: 5.4, wid: 2.1, maxSpeed: 0, accel: 0, brake: 0, turnRate: 0, color: accentVast('snackwagen') }); // de sfeerkleur van het vak (horeca), geen losse hex
  const g = buildVehicleMesh(v);
  const ground = c.world.map && c.world.map.groundHeightAt ? c.world.map.groundHeightAt(at.x, at.y, 0) || 0 : 0;
  g.position.set(at.x, ground + 0.02, at.y);
  g.rotation.y = 0;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.name = 'snackwagen-bijbaan';
  return c.addMesh(g);
}

// Keep the peds in line with the queue of the rules: a new customer walks up, the served one walks off.
function syncQueue(c, dt = 0) {
  const d = c.data, w = c.world, q = d.shift.queue;
  d.peds = d.peds.filter((p) => pedAlive(w, p.ped) && q.some((cu) => cu.id === p.id));
  for (const cu of q) if (!d.peds.some((p) => p.id === cu.id)) {
    const at = queueSpot(d, q.indexOf(cu));
    d.peds.push({ id: cu.id, ped: c.track(spawnPed(w, at.x, at.y + 3, -Math.PI / 2, { shirt: SHIRTS[cu.id % SHIRTS.length], bag: false })) });
  }
  const h = hatchOf(d);
  for (const p of d.peds) {
    const k = q.findIndex((cu) => cu.id === p.id);
    const at = queueSpot(d, k);
    // walk up the line (a guard ped stands where its guard is, so walkPed moves the guard step by step)
    if (dt > 0 && Math.hypot(p.ped.x - at.x, p.ped.y - at.y) > 0.25) walkPed(w, p.ped, at.x, at.y, 1.3, dt, 0.2);
    else holdPed(p.ped, h.x, h.y);
  }
}

function paint(c) {
  const d = c.data, s = d.shift, cu = s.queue[0];
  const dr = drukte(s.served + s.queue.length, s.rush);
  const mis = missing(s);
  const options = SNACK_IDS.map((id) => {
    const b = s.fryer.find((x) => x.id === id);
    let badge = '', cls = '';
    if (b) { const st = basketState(s, b); badge = st.phase === 'golden' ? 'GOUD' : `${Math.round(st.f * 100)}%`; cls = st.phase === 'golden' ? 'is-goed' : ''; }
    else if (mis[id]) { badge = mis[id] > 1 ? `nog ${mis[id]}` : 'nodig'; }
    return { key: SNACKS[id].key, label: SNACKS[id].label, badge, cls };
  });
  // the meter follows the basket that needs you first
  let meter = null;
  const urgent = s.fryer.slice().sort((a, b) => basketState(s, a).left - basketState(s, b).left)[0];
  if (urgent) { const cook = SNACKS[urgent.id].cook, span = cook + (basketState(s, urgent).left + urgent.t - cook); meter = { v: urgent.t / span, from: cook / span, to: 1 }; }
  ensurePanel().set({
    kicker: `SNACKWAGEN · ${DRUKTE_TEKST[dr.level] || dr.level}${s.queue.length > 1 ? ` · ${s.queue.length - 1} in de rij` : ''}`,
    text: cu ? `${cu.name}: ${orderText(cu.order)}${cu.grumpy ? ' (moppert)' : ''}` : 'Nog geen klant. Even het vet op temperatuur.',
    options, meter,
    flash: d.flash || (urgent ? `${SNACKS[urgent.id].label} in het vet` : ''),
    bad: !!d.bad,
    help: `${keycap('1')}-${keycap('5')} erin, zelfde toets eruit als het goud is · ${keycap('BACKSPACE')} luik dicht`,
  });
}

function handle(c, evs) {
  const d = c.data, w = c.world, h = hatchOf(d);
  for (const e of evs) {
    if (e.type === 'arrive') { if (d.shift.queue.length >= 3) sfxEvent(w, 'npc_chuckle', h.x, h.y + 4); } // een rij: het geroezemoes
    else if (e.type === 'drop') { sfxEvent(w, 'fryer_sizzle', h.x, h.y); d.flash = `${SNACKS[e.id].label} in het vet`; d.bad = false; }
    else if (e.type === 'golden') { sfxEvent(w, 'ui_slider_tick', h.x, h.y); d.flash = `${SNACKS[e.id].label} is goudbruin: eruit!`; d.bad = false; }
    else if (e.type === 'add') { sfxEvent(w, 'shop_bag_rustle', h.x, h.y); d.flash = `${SNACKS[e.id].label} in het bakje`; d.bad = false; }
    else if (e.type === 'raw' || e.type === 'burnt' || e.type === 'extra') { sfxEvent(w, 'npc_sigh', h.x, h.y + 3); d.flash = `${e.text} Fooi omlaag.`; d.bad = true; }
    else if (e.type === 'full' || e.type === 'idle') { d.flash = e.text; d.bad = true; }
    else if (e.type === 'grumpy') { d.flash = e.text; d.bad = true; c.msg(e.text, 3); }
    else if (e.type === 'served') {
      sfxEvent(w, 'shop_sell_bills', h.x, h.y);
      const pd = d.peds.find((p) => p.id === e.customer.id);
      if (pd) { freePed(pd.ped); d.peds = d.peds.filter((p) => p !== pd); }
      const r = e.result;
      c.complete({ base: r.base, tip: r.tip + hulpTip('frituur', d.help | 0), flawless: r.flawless, text: r.text });
      d.help = 0;
      return true;
    }
  }
  return false;
}

export default {
  id: 'snackwagen',
  name: 'Achter het luik',
  color: accentVan('snackwagen'),
  glyph: 'snackbar',
  boss: BOSS,
  kicker: 'Bijbaan',
  noIntro: false,
  allowWanted: false,
  vehicleWord: 'de snackwagen',
  blurb: 'Bakken en uitgeven in de snackwagen van De Gouden Mand',
  tagline: 'Erin, wachten op goudbruin, eruit. De rij wacht niet.',
  intro: [
    'Moi, ik ben Ria van De Gouden Mand. Jij staat vandaag achter het luik.',
    'Toets erin, zelfde toets eruit als het goudbruin is. Te vroeg is slap, te laat is zwart.',
    'Het begint rustig. Als er feest is of voetbal, staat de rij tot de fontein.',
  ],
  sikkom: (c) => `Snackwagen De Gouden Mand: ${c.streak} klanten op rij goudbruin geholpen`,

  anchor(map) {
    const lm = ((map.meta && map.meta.landmarks) || []).find((l) => l.name === 'Grote Markt');
    const x = lm ? lm.x + 22 : 236, y = lm ? lm.y + 14 : 24;
    const o = map.findOpenSpawn(x, y, 60);
    return o ? { x: o.x, y: o.y } : { x, y };
  },

  start(c) {
    const d = c.data;
    d.wagon = wagonSpot(c.world.map, c.spot);
    d.mesh = buildWagon(c, d.wagon);
    d.shift = createShift({ level: c.level, rush: rushNow(c.world, d.wagon) });
    d.rushT = 0; d.peds = []; d.flash = ''; d.bad = false; d.help = 0;
    c.msg(`${BOSS}: "Het vet is warm. Ga achter het luik staan."`, 4);
    return true;
  },

  round(c) {
    const d = c.data;
    d.help = 0;
    if (c.round === 0) c.msg('Loop naar het luik van de snackwagen.', 3);
  },

  update(dt, c) {
    const { world } = c;
    const d = c.data, p = hoofdspeler(world), input = world.input, h = hatchOf(d);
    syncQueue(c, dt);
    const near = dist(p.x, p.y, h.x, h.y) <= (d.open ? FAR_LEAVE : REACH) && !p.inVehicle && !p.swimming;
    if (!near) { if (d.open) { closePanel(c); c.msg('Je laat het luik even alleen. De klanten wachten.', 2.5); } return; }
    if (!d.open) { ensurePanel().show(); d.open = true; }
    world.minigameUntil = world.time + 0.25;
    if (input.wasPressed('backspace')) { input.consume('backspace'); closePanel(c); c.quit('je doet het luik dicht'); return; }
    if ((d.rushT += dt) >= RUSH_EVERY_S) { d.rushT = 0; d.shift.rush = rushNow(world, d.wagon); }
    const evs = step(d.shift, dt);
    for (const k of Object.keys(KEY_TO_SNACK)) if (input.wasPressed(k)) { input.consume(k); evs.push(...press(d.shift, k)); }
    if (handle(c, evs)) { closePanel(c); return; }
    paint(c);
  },

  // Samen spelen: the second fryer scoops a golden snack the front customer still needs ({E}, coopbijbaan.js snackwagen).
  helperActie(c, h) {
    const d = c.data;
    if (!d.shift || !d.shift.queue.length) return false;
    const hatch = hatchOf(d);
    if (h && Number.isFinite(h.x) && dist(h.x, h.y, hatch.x, hatch.y) > 6) return false;
    const mis = missing(d.shift);
    const b = d.shift.fryer.find((x) => basketState(d.shift, x).phase === 'golden' && (mis[x.id] || 0) > 0);
    if (!b) return false;
    const st = hulpStap(d.help | 0);
    if (!st.ok) return false;
    d.help = st.help;
    c.msg(`Je collega schept ${SNACKS[b.id].label.toLowerCase()} uit het vet. Extra fooi: ${euro(hulpTip('frituur', d.help))}.`, 2.5);
    if (handle(c, press(d.shift, SNACKS[b.id].key))) closePanel(c);
    return true;
  },

  view(c) {
    const d = c.data;
    if (!d.shift) return {};
    const s = d.shift, h = hatchOf(d), cu = s.queue[0];
    const golden = s.fryer.some((b) => basketState(s, b).phase === 'golden' && (missing(s)[b.id] || 0) > 0);
    return {
      marker: d.open ? null : { x: h.x, y: h.y },
      help: !!golden,
      progress: `Klant ${s.served + 1}${s.queue.length > 1 ? ` · rij ${s.queue.length}` : ''}${c.earned ? ` · verdiend ${euro(c.earned)}` : ''}`,
      goal: d.open
        ? { label: cu ? orderText(cu.order) : 'Wachten op een klant', desc: 'Erin met de toets, eruit als het goudbruin is' }
        : { label: 'Het luik', desc: 'Loop naar het luik van de snackwagen' },
    };
  },

  stop(c) {
    closePanel(c);
    for (const p of c.data.peds || []) freePed(p.ped);
    c.msg(`${BOSS}: "Luik dicht. Morgen weer?"`, 3);
  },
};

