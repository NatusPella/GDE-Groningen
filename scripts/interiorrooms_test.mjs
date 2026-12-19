// De kamerplanner van de interieurs (interiorrooms.js, opdracht eigenaar 19-12) en het gebouwprofiel (interiorprofile.js):
// op 3.000 willekeurige hallen van alle soorten bewijst de test dat elke kamer via de deuropeningen bereikbaar is vanaf de voordeur,
// dat kamers elkaar niet overlappen en binnen de hal liggen, dat de voorkamer de deur heeft, dat een pand met meer lagen een trappenhuis
// aan de gang heeft (en een flat met veel woningen een lift), en dat hetzelfde pand dezelfde kamers geeft (Samen spelen).
// Draai: node scripts/interiorrooms_test.mjs
import { planRooms, roomsReachable, roomsOverlap, PROGRAMMES, ROOM_MIN, GANG_W } from '../game/js/interiorrooms.js';
import { gebouwprofiel, footprintArea, setBuildingProfileSource } from '../game/js/interiorprofile.js';
import { mulberry32 } from '../game/js/rng.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; if (bad < 25) console.error('FAIL', m + (info ? ` (${info})` : '')); } };

// --- het gebouwprofiel -------------------------------------------------------------------------------------------------------------------
{
  const b = { pts: [[0, 0], [8, 0], [8, 10], [0, 10], [0, 0]], bounds: [0, 0, 8, 10], type: 'house', year: 1931, vo: 1, hm: 6.2 };
  const p = gebouwprofiel(b);
  ok(p.type === 'house' && p.tijdperk === 2 && p.oppervlak === 80 && p.lagen === 2 && p.woningen === 1, 'profiel: type, tijdperk 1900-1944, oppervlak, lagen uit de hoogte', JSON.stringify(p));
  ok(gebouwprofiel({ ...b, mon: 1234, year: 1985 }).tijdperk === 1, 'een rijksmonument telt als voor 1900 (zelfde regel als buildingprofile.js)');
  ok(gebouwprofiel({ ...b, year: undefined }).tijdperk === 0 && gebouwprofiel({ ...b, year: 2004 }).tijdperk === 5, 'onbekend jaar 0, nieuwbouw 5');
  ok(gebouwprofiel({ ...b, entrance: { floors: 4 }, hm: undefined }).lagen === 4 && gebouwprofiel({ ...b, lv: 9 }).lagen === 9, 'lagen uit BAG (lv) of de gevel');
  ok(footprintArea([[0, 0], [4, 0], [4, 3]]) === 6, 'oppervlak van een open ring');
  ok(gebouwprofiel(null).lagen === 1, 'zonder pand een leeg profiel');
  const before = JSON.stringify(b); gebouwprofiel(b);
  ok(JSON.stringify(b) === before, 'het profiel schrijft niets in het pand');
  setBuildingProfileSource(() => ({ era: 3 }));
  ok(gebouwprofiel(b).tijdperk === 3, 'de bron van de realisme-squad gaat voor als hij er is');
  setBuildingProfileSource(() => { throw new Error('x'); });
  ok(gebouwprofiel(b).tijdperk === 2, 'een kapotte bron valt terug op de eigen regel');
  setBuildingProfileSource(null);
}

// --- de kamerplanner -----------------------------------------------------------------------------------------------------------------------
const rnd = mulberry32(1912);
const kinds = Object.keys(PROGRAMMES);
const stats = { plans: 0, multiRoom: 0, gang: 0, enSuite: 0, stair: 0, lift: 0, rooms: 0 };
for (let i = 0; i < 3000; i++) {
  const kind = kinds[i % kinds.length];
  const W = 2.6 + rnd() * 18, D = 3.5 + rnd() * 22;
  const left = W * (0.15 + rnd() * 0.7);
  const hall = { u0: -left, u1: W - left, v0: 0.3, v1: 0.3 + D };
  const lagen = rnd() < 0.4 ? 1 + Math.floor(rnd() * 8) : 1, woningen = rnd() < 0.3 ? Math.floor(rnd() * 30) : 1;
  const profile = { type: 'x', tijdperk: Math.floor(rnd() * 6), lagen, oppervlak: W * D, woningen, bouwvorm: null };
  const seed = Math.floor(rnd() * 4294967295);
  const plan = planRooms({ kind, hall, seed, profile });
  const tag = `${kind} ${W.toFixed(1)}x${D.toFixed(1)} lagen ${lagen}`;
  stats.plans++; stats.rooms += plan.rooms.length;
  if (plan.rooms.length > 1) stats.multiRoom++;
  if (plan.corridor) stats.gang++; else if (plan.rooms.length > 1) stats.enSuite++;
  ok(plan.rooms.length >= 1, `${tag}: minstens een kamer`);
  ok(JSON.stringify(planRooms({ kind, hall, seed, profile })) === JSON.stringify(plan), `${tag}: deterministisch`);
  const ov = roomsOverlap(plan.rooms);
  ok(!ov, `${tag}: kamers overlappen niet`, ov && ov.join('/'));
  for (const r of plan.rooms) {
    ok(r.u0 >= hall.u0 - 1e-6 && r.u1 <= hall.u1 + 1e-6 && r.v0 >= hall.v0 - 1e-6 && r.v1 <= hall.v1 + 1e-6, `${tag}: ${r.id} ligt in de hal`);
    const minD = r.role === 'wc' ? 1.2 : r.role === 'bad' ? 1.5 : r.role === 'lift' ? 1.5 : 1.8;
    ok(r.u1 - r.u0 >= minD - 1e-6 && r.v1 - r.v0 >= minD - 0.13, `${tag}: ${r.id} is groot genoeg`, `${(r.u1 - r.u0).toFixed(2)}x${(r.v1 - r.v0).toFixed(2)}`);
  }
  const fr = plan.rooms[0];
  ok(fr.u0 <= 0 && fr.u1 >= 0 && Math.abs(fr.v0 - hall.v0) < 1e-6, `${tag}: de voorkamer heeft de voordeur`);
  const reach = roomsReachable(plan, hall);
  const lost = reach.filter((r) => !r.ok).map((r) => r.id);
  ok(!lost.length, `${tag}: elke kamer is bereikbaar vanaf de voordeur`, lost.join(','));
  if (plan.corridor) {
    ok(plan.corridor.u1 - plan.corridor.u0 >= GANG_W - 1e-6, `${tag}: de gang is breed genoeg`);
    ok(plan.parts.some((p) => p.axis === 'u' && p.doorAt !== null && p.doorAt >= plan.corridor.u0 && p.doorAt <= plan.corridor.u1), `${tag}: de voorkamer opent op de gang`);
  }
  if (plan.stair) {
    stats.stair++;
    ok(lagen > 1, `${tag}: een trap alleen bij meer lagen`);
    const st = plan.stair;
    ok(!plan.corridor || (Math.abs(plan.corridor.v1 - st.v0) < 1e-6 && st.u0 <= plan.corridor.u0 + 1e-6 && st.u1 >= plan.corridor.u1 - 1e-6), `${tag}: de trap ligt aan het eind van de gang`);
    ok(reach.find((r) => r.id === 'trappenhuis').ok, `${tag}: het trappenhuis is bereikbaar (de trap verbindt de verdiepingen)`);
  } else if (lagen > 1 && plan.corridor && plan.corridor.v1 - plan.corridor.v0 >= 3.0 + ROOM_MIN) ok(false, `${tag}: een pand met meer lagen en ruimte heeft een trappenhuis`);
  if (plan.lift) {
    stats.lift++;
    ok(woningen >= 6 && lagen >= 4, `${tag}: een lift alleen in een flat met veel woningen en lagen`);
    ok(reach.find((r) => r.id === 'lift').ok, `${tag}: de lift is bereikbaar vanaf de gang`);
  }
}
// a typical terraced house and a big shop
{
  const h = planRooms({ kind: 'woning', hall: { u0: -1.5, u1: 4.2, v0: 0.3, v1: 10.5 }, seed: 9, profile: { oppervlak: 58, lagen: 2, woningen: 1 } });
  ok(h.rooms.some((r) => r.role === 'keuken') && h.rooms.some((r) => r.role === 'wonen'), 'een rijtjeshuis heeft een woonkamer en een keuken', h.rooms.map((r) => r.id).join(','));
  const s = planRooms({ kind: 'winkel', hall: { u0: -6, u1: 8, v0: 0.3, v1: 20 }, seed: 4, profile: { oppervlak: 280, lagen: 1, woningen: 0 } });
  ok(s.rooms[0].id === 'winkelvloer' && s.rooms.some((r) => r.id === 'magazijn') && s.rooms[0].v1 - s.rooms[0].v0 > 10, 'een grote winkel: een ruime winkelvloer en een magazijn', s.rooms.map((r) => r.id).join(','));
  const f = planRooms({ kind: 'woning', hall: { u0: -5, u1: 6, v0: 0.3, v1: 14 }, seed: 4, profile: { oppervlak: 154, lagen: 8, woningen: 24 } });
  ok(f.stair && f.lift, 'een flat met 24 woningen op 8 lagen heeft een trappenhuis en een lift');
}
ok(stats.multiRoom > stats.plans * 0.6 && stats.gang > 500 && stats.enSuite > 50 && stats.stair > 200 && stats.lift > 10, 'de steekproef dekt gangen, kamers achter elkaar, trappen en liften', JSON.stringify(stats));

// --- het ingerichte huis: planInterior met het profiel, op 400 woningen van een laag ----------------------------------------------------------
{
  const { planInterior } = await import('../game/js/interiorrules.js');
  const { walkGrid, reachable, rectOf, ROOMS_HOME_MIN } = await import('../game/js/interiorlayout.js');
  const { building } = await import('./interior_fixtures.mjs');
  const { ERA_LOOK } = await import('../game/js/interiorroomfill.js');
  const r2 = mulberry32(77);
  let homes = 0, roomHomes = 0, eraOld = 0, eraNew = 0, oldN = 0, newN = 0;
  for (let i = 0; i < 400; i++) {
    const w = ROOMS_HOME_MIN.W + 0.6 + r2() * 7, d = ROOMS_HOME_MIN.D + 0.6 + r2() * 9;
    const { b } = building('woning', null, w, d, r2);
    b.entrance = { ...b.entrance, floors: 1 };
    b.year = [1880, 1925, 1960, 1980, 2005][i % 5];
    const pl = planInterior(b);
    if (!pl.ok) continue;
    homes++;
    const L = pl.layout, ids = L.rooms.map((r) => r.id);
    if (!ids.includes('badkamer')) continue;
    roomHomes++;
    ok(ids.includes('woonkamer') && ids.includes('keuken') && ids.includes('slaapkamer'), `woning ${w.toFixed(1)}x${d.toFixed(1)}: woonkamer, keuken, badkamer en slaapkamer`, ids.join(','));
    // elke kamer heeft een bereikbare vrije plek (de deuropeningen en de meubels laten een pad vrij)
    const res = reachable(L, walkGrid(L));
    const { seen, grid } = res, { nu, H } = grid;
    for (const r of L.rooms) {
      let any = false;
      for (let k = 0; k < grid.nv && !any; k++) for (let c = 0; c < nu && !any; c++) {
        const u = H.u0 + (c + 0.5) * 0.25, v = H.v0 + (k + 0.5) * 0.25;
        if (u > r.u0 && u < r.u1 && v > r.v0 && v < r.v1 && seen[k * nu + c]) any = true;
      }
      ok(any, `woning ${w.toFixed(1)}x${d.toFixed(1)}: de ${r.id} is te belopen vanaf de voordeur`);
    }
    // geen overlappende meubels (vaste meubels raken elkaar niet en staan niet in een muur)
    const solids = L.items.filter((it) => it.solid).map(rectOf);
    let clash = 0;
    for (let a = 0; a < solids.length; a++) {
      for (let c = a + 1; c < solids.length; c++) { const x = solids[a], y = solids[c]; if (x.u0 < y.u1 - 0.01 && x.u1 > y.u0 + 0.01 && x.v0 < y.v1 - 0.01 && x.v1 > y.v0 + 0.01) clash++; }
      for (const wl of L.walls) { const x = solids[a]; if (x.u0 < wl.u1 - 0.01 && x.u1 > wl.u0 + 0.01 && x.v0 < wl.v1 - 0.01 && x.v1 > wl.v0 + 0.01) clash++; }
    }
    ok(clash === 0, `woning ${w.toFixed(1)}x${d.toFixed(1)}: geen overlappende meubels of meubels in een muur`, String(clash));
    // het tijdperk: de vloer en de stof van de bank volgen de bouwperiode (interiorroomfill.js ERA_LOOK)
    const era = [1, 2, 3, 4, 5][i % 5], el = ERA_LOOK[era];
    ok(L.palette.floor === el.floor, `woning uit ${b.year}: de vloer van het tijdperk`);
    const sofa = L.items.find((it) => it.type === 'sofa');
    if (sofa) { if (sofa.color === el.fabric) eraOld++; oldN++; }
  }
  ok(roomHomes > homes * 0.6, 'de meeste grotere woningen van een laag krijgen kamers uit de planner', `${roomHomes}/${homes}`);
  ok(oldN > 20 && eraOld >= oldN * 0.9, 'de bank in de woonkamer heeft de stof van het tijdperk (een grote hal krijgt soms een extra bank van fillBigHall)', `${eraOld}/${oldN}`);
  stats.homes = homes; stats.roomHomes = roomHomes;
}

if (bad) { console.error(`interiorrooms_test: ${bad} van ${n} controles faalden`); process.exit(1); }
console.log(`interiorrooms_test: ${n} controles ok ${JSON.stringify(stats)}`);
