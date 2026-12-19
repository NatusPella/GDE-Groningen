// Voertuigen en in- en uitstappen voor docs/kleding-poppetje.html (#1151): het spel zelf draait de keten (seating3d.js trackSeat en drawTransition, vehicledoors3d.js
// syncVehicleDoors, instapketen.js): lopen naar de deur, deur open, instappen, zitten, deur dicht; en omgekeerd. Dit bestand bouwt alleen de omgeving (een voertuig uit shopdata.js
// VEHICLE_STOCK, zoals garagepics.js previewVehicle) en stuurt die functies met vaste stappen aan, zodat elke tijd t een zuivere functie is. Zonder import (de pagina en de test geven de
// spelmodules mee: G = { THREE, S3: seating3d, VD3: vehicledoors3d, VM: models3d_vehicles, SHOP: shopdata, PV: garagepics, IK: instapketen }).
// Alleen te voet bijrijden achterin is geen keten in het spel (die plekken vult het spel direct): dat staat als 'zitten' in het voertuig.

// de plekken: wie stapt waar in
export const SEATS = [
  { id: 'bestuurder', nl: 'Bestuurder, linker deur', player: true, side: -1, stoel: 0 },
  { id: 'bijrijder', nl: 'Bijrijder (metgezel), rechter deur', player: false, side: 1, stoel: 1 },
  { id: 'bestuurder-rechts', nl: 'Bestuurder via de rechter deur (schuift door)', player: true, side: 1, stoel: 0 },
];
export const DT = 1 / 30;
export const HOLD = 0.4;   // s zitten voor het uitstappen begint en na het instappen

// Het rondvluchtvliegtuig staat niet in de winkel (planeflight.js PLANE_MODEL: len 8, wid 10,6, kleur #e9e4d3); de test houdt deze maten gelijk aan dat bestand.
export const PLANE_ENTRY = { key: 'vliegtuig', label: 'Kleine kist (rondvlucht)', type: 'Vliegtuig', kind: 'plane', model: { name: 'plane', len: 8, wid: 10.6, maxSpeed: 70, accel: 14, brake: 10, turnRate: 1, color: '#e9e4d3' }, color: '#e9e4d3', flags: { isPlane: true } };
// Een voertuiglijst uit de winkel van het spel: sleutel, naam, soort en model.
export function vehicleList(G) {
  return [...Object.entries(G.SHOP.VEHICLE_STOCK).map(([key, e]) => ({ key, label: e.label, type: e.type, kind: e.kind, model: e.model, color: e.color, flags: e.flags || {} })), PLANE_ENTRY];
}

// Het voertuig als in garagepics.js previewVehicle, met plaats en richting: x langs de neus, het spel gebruikt y voor de diepte (three z).
export function makeVehicle(G, entry, color = null) {
  const v = G.PV.previewVehicle({ kind: entry.kind, model: entry.model, color: color || entry.color, nameIdx: entry.nameIdx || 0, flags: entry.flags });
  v.isHeli = entry.kind === 'heli'; v.isPlane = entry.kind === 'plane'; v.x = 0; v.y = 0; v.z = 0; v.angle = 0; v.speed = 0;
  const vm = G.VM.buildVehicleMesh(v);
  vm.position.set(0, 0, 0); vm.rotation.set(0, 0, 0);
  // een fiets, brommer of motor wordt met een eigen berijder gebouwd (verkeer); zoals in het spel verdwijnt die zodra de speler instapt (scene3d.js), de poppetjesmaker zet zijn eigen mens erop
  for (const k of ['riderMesh', 'riderFig']) if (vm.userData[k]) vm.userData[k].visible = false;
  for (const c of vm.children) if (c.userData && (c.userData.pelvis || c.userData.legL || c.userData.qRig)) c.visible = false;   // het procedurele figuur van de berijder (een mens met bot-aliassen)
  return { v, vm };
}

// Het aantal plekken dat het spel kent (coöp: vehicleregister.js coopVoertuig). Voor de keuze 'zitten'.
export const seatCount = (G, v) => (G.REG && G.REG.coopVanModel(v.model) ? G.REG.coopVanModel(v.model).stoelen + G.REG.coopVanModel(v.model).passagiers : 2);

export function makeVehicleDriver(G) {
  const { S3, VD3, IK } = G;
  const runs = new WeakMap();
  const seatOf = (v, s) => S3.vehicleSeat(v, s.player);
  // een nieuwe run: een verse tracker, deuren dicht, de mens op zijn beginplek
  function start(ctx) {
    const { person, vm, v, mode, seat } = ctx;
    delete v.doors; v.speed = ctx.speed || 0;
    const half = (v.model.wid || 1.8) / 2;
    const actor = { x: 0.4, y: seat.side * (half + 2.4), gz: 0, z: 0, angle: seat.side < 0 ? Math.PI / 2 : -Math.PI / 2, vx: 0, vy: 0, inVehicle: null };
    if (v.isBoat || v.isHeli || v.isPlane) actor.x = 0;
    const tr = S3.makeSeatTracker();
    const r = { actor, tr, t: 0, a: null, ctx, state: 'start', hold: 0, outAt: -1, done: false, seatObj: seatOf(v, seat) };
    person.visible = true;
    if (mode === 'in') {
      S3.trackSeat(tr, actor, DT, seat.player);
      actor.inVehicle = v;
      r.a = S3.trackSeat(tr, actor, DT, seat.player);
    } else if (mode === 'out') {
      actor.inVehicle = v;
      S3.trackSeat(tr, actor, DT, seat.player);   // zit al: geen keten
      // waar hij uitstapt: naast zijn deur
      actor.x = 0.4; actor.y = seat.side * (half + 1.6); actor.angle = seat.side < 0 ? -Math.PI / 2 : Math.PI / 2;
    } else { actor.inVehicle = v; S3.trackSeat(tr, actor, DT, seat.player); }
    return r;
  }
  function frame(r, dt) {
    const { person, vm, v, mode, seat } = r.ctx;
    r.t += dt;
    if (mode === 'out' && r.outAt < 0 && r.t >= HOLD) { r.actor.inVehicle = null; r.outAt = r.t; }
    const a = S3.trackSeat(r.tr, r.actor, dt, seat.player);
    if (a) {
      r.a = a;
      S3.drawTransition(a, person, vm, r.actor, r.seatObj, dt, r.t);
      VD3.syncVehicleDoors(vm, v, dt, VD3.vraagVoorAnim(a, seat.id.startsWith('bijrijder') ? 'bijrijder' : 'bestuurder'));
    } else if (mode === 'out' && r.outAt >= 0) {
      // uitgestapt: hij staat op de plek waar het spel hem neerzet en kijkt naar het voertuig
      person.visible = true;
      person.position.set(r.actor.x, 0, r.actor.y); person.rotation.set(0, -r.actor.angle, 0);
      G.MP.animatePersonWalk(person, 0, dt);
      VD3.syncVehicleDoors(vm, v, dt, null);
      r.done = true;
    } else {
      S3.placeSeated(person, vm, v, r.seatObj, r.t);
      VD3.syncVehicleDoors(vm, v, dt, null);
      if (mode === 'in') r.done = true;
    }
    if (v.speed && G.VM.updateVehicleWheelSpin) G.VM.updateVehicleWheelSpin(vm, v.speed, dt, 0);
    vm.updateMatrixWorld(true);
    person.updateMatrixWorld(true);
  }
  // zet de scène op tijd t van de keten; spoelt zo nodig terug
  function pose(ctx, t) {
    let r = runs.get(ctx.person);
    if (!r || r.ctx !== ctx) { r = start(ctx); runs.set(ctx.person, r); frame(r, 0); r.disp = 0; }
    let d = t - r.disp;
    if (d < -1e-6) {
      if (ctx.mode === 'zit' && r.disp - t > 1.25) d += 2.5;   // de lus gaat rond: de trappers draaien door
      else { r = start(ctx); runs.set(ctx.person, r); frame(r, 0); r.disp = 0; d = t; }
    }
    while (d > DT + 1e-9) { frame(r, DT); d -= DT; }
    if (d > 1e-6) frame(r, d);
    r.disp = t;
    return r;
  }
  // de duur van de keten (s): tot de laatste fase klaar is, met een korte stilstand erachter (zittend of weglopend)
  function duration(ctx) {
    if (ctx.mode === 'zit') return 2.5;   // een lus: de duur is die van een trapronde of een rustige seconde
    const probe = { ...ctx };
    const r = start(probe);
    let n = 0;
    let animStarted = false;
    while (n < 600) {
      frame(r, DT); n++;
      if (r.a) animStarted = true;
      if (animStarted && !S3_active(r)) break;
      if (r.done && !r.a) break;
    }
    return Math.max(1, r.t + (ctx.mode === 'zit' ? 0 : 0.6));
  }
  const S3_active = (r) => !!(r.tr && r.tr.anim);
  return { pose, duration, start, frame };
}
