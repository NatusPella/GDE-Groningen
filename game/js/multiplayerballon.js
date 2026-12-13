// Samen spelen (G19, #1460): een gast in de ballonmand van wie het spel opende. Puur: geen THREE en geen DOM, getest door
// scripts/multiplayerballon_test.mjs.
//
// De manden staan niet in world.vehicles maar in world.balloonCrafts (balloonride.js), dus coopbestuur.js vond er nooit een:
// een gast kon niet instappen. De regels van de mand zelf staan in vehicle_balloon.js: de piloot is altijd een speler uit het
// spel dat de ballon bedient (de brander draait bij wie het spel opende), een gast stapt in als PASSAGIER en alleen als er al een
// piloot in de mand staat; uitstappen kan alleen op de grond.
//
// Host: ballonGebruik (de E van een gast, via coopbestuur.js bestuurGebruik) zet het lichaam van de gast in de mand (inVeh, zoals
// meerijden in een auto) en weer eruit; ballonFiguur (coopnet.js stepFigures) houdt hem elke frame in de mand en zet hem eruit als
// hij er niet meer in staat (de piloot stapte uit, de grondploeg haalde de mand van het water). verzamelBallonnen en codeerBallonnen
// gaan als een eigen stukje mee in het EXTRA-bericht (coopextra.js, MISC_BALLON): plek, hoogte, brander en wie er aan boord is.
// Gast: gastBallonnenTik (coopextra3d.js syncExtra) tekent de manden van de host via world.balloons (skyprops3d.js) en zet
// world.coopGastBallon als hij zelf aan boord is; de camera (multiplayermeerijcam.js) en de prompt (balloonride.js) lezen dat.
import { INSTAP_AFSTAND, stapIn, stapUit, BALLON_MELDING } from './vehicle_balloon.js';
import { hoofdspeler } from './players.js';

export const BALLON_GAST_TEKST = Object.freeze({
  in: 'Je staat in de mand. Met {E} stap je uit als de ballon op de grond staat.',
  uit: 'Je stapt uit de mand.',
  weg: 'De mand is leeg: je staat weer op de grond.',
});

const manden = (world) => (world && Array.isArray(world.balloonCrafts) ? world.balloonCrafts : []);
const aanBoord = (c, slot) => !!c && ((c.driver && c.driver.slot === slot) || (c.passengers || []).some((p) => p && p.slot === slot));

// De mand waar deze speler in staat, of null.
export const ballonVan = (world, slot) => manden(world).find((c) => aanBoord(c, slot)) || null;

// De dichtstbijzijnde mand binnen de instapafstand.
function dichtsteMand(world, x, y, r = INSTAP_AFSTAND) {
  let best = null, bd = r;
  for (const c of manden(world)) { const d = Math.hypot(c.x - x, c.y - y); if (d <= bd) { best = c; bd = d; } }
  return best;
}

// Het lichaam van de gast naast de mand. Op het water (de grondploeg haalde de mand op) bij wie het spel opende: die staat al aan de kant.
function zetNaastMand(world, l, c) {
  const p = hoofdspeler(world); // wie het spel opende: hij staat al aan de kant
  const opWater = !!c.opWater || !manden(world).includes(c);
  const zijde = l.slot % 2 ? 1 : -1;
  if (opWater && p && Number.isFinite(p.x)) { l.x = p.x + 1.4 * zijde; l.y = p.y + 0.8; l.gz = p.gz || 0; }
  else { l.x = c.x + 2.6 * zijde; l.y = c.y - 0.6; l.gz = c.gz || 0; }
  l.inVeh = null; l.coopVoertuig = false; l.stoel = undefined; l.vx = 0; l.vy = 0; l.z = 0;
}

// #1565: de brander is van iedereen in de mand. Een gast aan boord stuurt zijn Spatie (burn) en Shift (vent) als { k: 'ballonbrander' }; de host
// telt ze erbij op bij die van de piloot (balloonride.js updateBalloonRide). Een invoer die niet ververst wordt, verloopt na BRANDER_S.
export const BRANDER_S = 0.45;
export const ballonBranderEvent = (burn, vent) => ({ k: 'ballonbrander', burn: !!burn, vent: !!vent });
export function ballonBrander(world, slot, body) {
  if (!world || !(slot >= 1) || !body || body.k !== 'ballonbrander') return false;
  const c = ballonVan(world, slot);
  if (!c || c.onGround) return false;
  (c.gastInvoer || (c.gastInvoer = {}))[slot] = { burn: body.burn === true, vent: body.vent === true, tot: (Number(world.time) || 0) + BRANDER_S };
  return true;
}
// De invoer van alle gasten in deze mand die nog vers is, bij die van de piloot opgeteld.
export function metGastInvoer(world, c, invoer) {
  const nu = Number(world && world.time) || 0;
  let burn = !!(invoer && invoer.burn), vent = !!(invoer && invoer.vent);
  for (const g of Object.values((c && c.gastInvoer) || {})) if (g && g.tot > nu) { burn = burn || g.burn; vent = vent || g.vent; }
  return { burn, vent };
}

// De E van een gast bij een mand (host). l is zijn lichaam (een figuur, #502), meld(tekst) een melding aan hem.
// Geeft { gedaan: true } als de E hier hoorde (in, uit of een reden), anders { gedaan: false }.
export function ballonGebruik(world, slot, l, meld = () => {}) {
  if (!l || !(slot >= 1)) return { gedaan: false };
  const zit = l.inVeh && l.inVeh.isBalloon ? l.inVeh : null;
  if (zit) {
    const u = stapUit(zit, slot);
    if (!u.ok && u.reden !== 'niet-aan-boord') { meld(u.tekst); return { gedaan: true }; }
    zetNaastMand(world, l, zit);
    meld(BALLON_GAST_TEKST.uit);
    return { gedaan: true, uit: true };
  }
  if (l.inVehicle || l.inVeh || l.coopBestuurt) return { gedaan: false };
  const c = dichtsteMand(world, l.x, l.y);
  if (!c) return { gedaan: false };
  const r = stapIn(c, { x: l.x, y: l.y, slot, gast: true }, world);
  if (!r.ok) { meld(r.tekst); return { gedaan: true }; }
  l.inVeh = c; l.coopVoertuig = true; l.stoel = r.plaats; l.vx = 0; l.vy = 0; l.x = c.x; l.y = c.y;
  meld(BALLON_GAST_TEKST.in);
  return { gedaan: true, voertuig: c };
}

// Elke frame bij de host (coopnet.js stepFigures) voor een gast met een mand als inVeh: in de mand blijven, of eruit als hij er
// niet meer in staat (de piloot stapte uit en de gast ging mee naar de grond, of de mand is weg). Geeft true als hij nog aan boord is.
export function ballonFiguur(world, l, meld = () => {}) {
  const c = l && l.inVeh;
  if (!c || !c.isBalloon) return false;
  if (manden(world).includes(c) && aanBoord(c, l.slot) && !c.wrecked) {
    l.x = c.x; l.y = c.y; l.gz = c.gz || 0; l.angle = c.angle || 0; l.vx = 0; l.vy = 0;
    return true;
  }
  zetNaastMand(world, l, c);
  meld(BALLON_GAST_TEKST.weg);
  return false;
}

// Een gast valt weg of verlaat de sessie: zijn plaats in de mand komt vrij (de ballon zelf vliegt door bij wie hem bestuurt).
export function ballonLos(world, slot) {
  let los = false;
  for (const c of manden(world)) {
    const i = (c.passengers || []).findIndex((p) => p && p.slot === slot && p.gast);
    if (i >= 0) { c.passengers.splice(i, 1); los = true; }
  }
  return los;
}

// ---- het EXTRA-bericht (coopextra.js, MISC_BALLON) ----------------------------------------------------------
// Per mand 16 bytes: x, y en z (float32; z is de hoogte in de wereld: grond plus vlieghoogte), hoek (byte), vlaggen (byte: 1 brander,
// 2 op de grond), wie er aan boord is (byte: een bit per plek 0..7) en het id (byte). Hoogstens MAX_BALLONNEN, binnen BALLON_RADIUS van een speler.
export const MAX_BALLONNEN = 4, BALLON_BYTES = 16, BALLON_RADIUS = 2500;
const F_BRAND = 1, F_GROND = 2;
const hoekByte = (a) => Math.round((((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 255) & 255;
const byteHoek = (b) => b / 255 * Math.PI * 2;
const bitsAanBoord = (c) => {
  let m = 0;
  for (const p of [c.driver, ...(c.passengers || [])]) if (p && Number.isInteger(p.slot) && p.slot >= 0 && p.slot < 8) m |= 1 << p.slot;
  return m;
};

// bij: [{ x, y }] de lichamen van de spelers (coopextra.js verzamelExtra).
export function verzamelBallonnen(world, bij = []) {
  const uit = [];
  for (const c of manden(world)) {
    if (!c || c.wrecked || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
    let d = Infinity;
    for (const b of bij) if (b && Number.isFinite(b.x) && Number.isFinite(b.y)) d = Math.min(d, Math.hypot(c.x - b.x, c.y - b.y));
    if (d > BALLON_RADIUS) continue;
    const vis = c.visual || {};
    const z = Number.isFinite(vis.z) ? vis.z : (c.gz || 0) + ((c.flight && c.flight.z) || 0);
    uit.push({ d, id: (c.id | 0) & 255, x: c.x, y: c.y, z, hoek: Number.isFinite(vis.yaw) ? vis.yaw : (c.angle || 0), brand: !!(c.input && c.input.burn), grond: !!c.onGround, mee: bitsAanBoord(c) });
  }
  return uit.sort((a, b) => a.d - b.d).slice(0, MAX_BALLONNEN);
}
export function codeerBallonnen(lijst) {
  const l = (lijst || []).filter((b) => b && Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.z)).slice(0, MAX_BALLONNEN);
  const b = new Uint8Array(l.length * BALLON_BYTES); const v = new DataView(b.buffer);
  l.forEach((q, i) => {
    const o = i * BALLON_BYTES;
    v.setFloat32(o, q.x); v.setFloat32(o + 4, q.y); v.setFloat32(o + 8, q.z);
    v.setUint8(o + 12, hoekByte(q.hoek || 0)); v.setUint8(o + 13, (q.brand ? F_BRAND : 0) | (q.grond ? F_GROND : 0));
    v.setUint8(o + 14, (q.mee | 0) & 255); v.setUint8(o + 15, (q.id | 0) & 255);
  });
  return b;
}
export function leesBallonnen(b) {
  if (!(b instanceof Uint8Array) || !b.length || b.length % BALLON_BYTES) return [];
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), uit = [];
  for (let o = 0; o + BALLON_BYTES <= b.length && uit.length < MAX_BALLONNEN; o += BALLON_BYTES) {
    const x = v.getFloat32(o), y = v.getFloat32(o + 4), z = v.getFloat32(o + 8);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    const f = v.getUint8(o + 13);
    uit.push({ x, y, z, hoek: byteHoek(v.getUint8(o + 12)), brand: !!(f & F_BRAND), grond: !!(f & F_GROND), mee: v.getUint8(o + 14), id: v.getUint8(o + 15) });
  }
  return uit;
}

// ---- de gast ----------------------------------------------------------------------------------------------
// Elke frame bij een gast: de manden van de host als getekende ballonnen in world.balloons (skyprops3d.js tekent elke ingang;
// scripted: skyprops.js laat hem met rust), en world.coopGastBallon = de mand waar hij zelf in staat, of null.
// lijst: leesBallonnen van het laatste stukje (leeg: de host heeft er geen in de buurt); mijnSlot: zijn plek.
export function gastBallonnenTik(world, lijst, mijnSlot, dt = 0) {
  if (!world) return 0;
  const reg = world.coopGastBallonnen || (world.coopGastBallonnen = new Map());
  if (!Array.isArray(world.balloons)) world.balloons = [];
  const nu = new Set();
  const k = dt > 0 ? Math.min(1, dt * 8) : 1;
  world.coopGastBallon = null;
  for (const b of lijst || []) {
    nu.add(b.id);
    let e = reg.get(b.id);
    if (!e) {
      e = { x: b.x, y: b.y, z: b.z, ground: b.z, targetZ: b.z, vz: 0, vx: 0, vy: 0, drift: 0, spin: 0, yaw: b.hoek, seed: 7300 + b.id, phase: 'ground', timer: 0, burn: 0, burnLeft: 0, nextBurn: 1e9, burnSeq: 0, burnDur: 0, age: 0, scripted: true, playerCraft: true, coopHost: true };
      reg.set(b.id, e); world.balloons.push(e);
    }
    if (Math.hypot(b.x - e.x, b.y - e.y) > 40) { e.x = b.x; e.y = b.y; e.z = b.z; } // een sprong: niet glijden
    else { e.x += (b.x - e.x) * k; e.y += (b.y - e.y) * k; e.z += (b.z - e.z) * k; }
    e.yaw += Math.atan2(Math.sin(b.hoek - e.yaw), Math.cos(b.hoek - e.yaw)) * k;
    e.burn += ((b.brand ? 1 : 0) - e.burn) * k;
    e.phase = b.grond ? 'ground' : 'float';
    if (dt > 0) e.age += dt;
    if (Number.isInteger(mijnSlot) && mijnSlot >= 0 && mijnSlot < 8 && (b.mee & (1 << mijnSlot))) world.coopGastBallon = { id: b.id, x: e.x, y: e.y, z: e.z, hoek: e.yaw, grond: b.grond };
  }
  for (const [id, e] of reg) {
    if (nu.has(id)) continue;
    reg.delete(id);
    const i = world.balloons.indexOf(e); if (i >= 0) world.balloons.splice(i, 1);
  }
  world.coopGastManden = lijst || [];
  return reg.size;
}

// De prompt bij een mand van de host voor een gast (balloonride.js balloonPrompt), of null. p: zijn eigen lichaam.
export function gastBallonPrompt(world, p, r = 14) {
  if (!world || !p || world.coopGastBallon || world.coopInVoertuig) return null;
  let best = null, bd = r;
  for (const b of world.coopGastManden || []) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d <= bd) { best = b; bd = d; } }
  if (!best) return null;
  const piloot = (best.mee & 1) !== 0; // plek 0 is wie het spel opende: die bedient de brander
  const sub = !best.grond ? BALLON_MELDING.lucht : piloot ? 'Stap in als passagier' : 'Wacht tot wie het spel opende in de mand staat';
  return { id: 'ballon-gast-' + best.id, x: best.x, y: best.y, h: 2.4, key: 'E', label: 'Ballon', sub, ring: true, dim: !best.grond || !piloot };
}
