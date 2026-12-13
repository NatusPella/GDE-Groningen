// golf4-g1 (audit voertuigen B6, B14): L is the high beam in a vehicle without a siren, for the host and for a guest at the wheel.
//   node scripts/highbeam_test.mjs
import './node3d.mjs';
import { toggleHighBeam, canHighBeam, highBeamReach, highBeamLight, HIGH_BEAM_REACH } from '../game/js/highbeam.js';
import { driveButtons, driveTaps, DRIVE_GEAR_UP, DRIVE_GEAR_DOWN } from '../game/js/multiplayerdrivebuttons.js';
const { updateEmergency } = await import('../game/js/emergency.js');
import { readFileSync } from 'node:fs';

let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };

const car = { x: 0, y: 0 };
ok(toggleHighBeam(car) === true && car.highBeam && highBeamReach(car) === HIGH_BEAM_REACH && highBeamLight(car) > 1, 'a car flashes its high beam');
ok(toggleHighBeam(car) === false && highBeamReach(car) === 1, 'and dips again');
ok(toggleHighBeam({ isBoat: true }) === null && !canHighBeam({ isHeli: true }) && !canHighBeam({ wrecked: true }) && !canHighBeam(null), 'a boat, an aircraft and a wreck have no lamps to switch');

// updateEmergency: L in a plain car is the high beam, not an error; in a police car it stays the siren
const mk = (veh) => {
  const msgs = []; let pressed = true;
  const pl = { x: 0, y: 0, inVehicle: veh };
  const w = { vehicles: [veh], players: [pl], player: pl, time: 0, map: {}, addMessage: (t) => msgs.push(t),
    input: { wasPressed: (k) => k === 'l' && pressed, consume: () => { pressed = false; } } };
  return { w, msgs };
};
let veh = { driver: 'player', x: 0, y: 0 };
let t = mk(veh);
try { updateEmergency(0.016, t.w); } catch (e) { /* hospital helpers need a map: only the L part counts */ }
ok(veh.highBeam === true && t.msgs.includes('Grootlicht aan') && !t.msgs.some((m) => /geen zwaailicht/.test(m)), 'L in a plain car: high beam on, no siren error');
veh = { driver: 'player', isPolice: true, x: 0, y: 0 }; t = mk(veh);
try { updateEmergency(0.016, t.w); } catch (e) { /* idem */ }
ok(veh.sirenOn === true && !veh.highBeam, 'L in a police car: the siren');
veh = { highBeam: true, driver: null, x: 0, y: 0 }; t = mk(veh); t.w.input = null;
try { updateEmergency(0.016, t.w); } catch (e) { /* idem */ }
ok(veh.highBeam === false, 'a vehicle nobody drives is dipped again');

// a guest at the wheel: L on the wire for an automatic driver only
const st = {}, inp = { isDown: () => false, wasPressed: (k) => k === 'l' };
const b1 = driveButtons(st, { ...inp, wasPressed: () => false }, 0.016, { manual: false });
const keep = {}; driveTaps(keep, b1);
const b2 = driveButtons(st, inp, 0.016, { manual: false });
ok((b2 & (DRIVE_GEAR_UP | DRIVE_GEAR_DOWN)) === (DRIVE_GEAR_UP | DRIVE_GEAR_DOWN), 'an automatic driver\'s L flips both gear bits');
ok(driveTaps(keep, b2).l === true, 'the host reads both gear bits as L');
ok(!driveTaps(keep, b2).l, 'a repeated byte is no new press');
const stM = {}, bm = driveButtons(stM, inp, 0.016, { manual: true });
ok((bm & (DRIVE_GEAR_UP | DRIVE_GEAR_DOWN)) === 0, 'a manual driver sends no L (his gear bits are his gears)');
const kM = {}; driveTaps(kM, 0, { manual: true });
const both = (DRIVE_GEAR_UP | DRIVE_GEAR_DOWN);
const tp = driveTaps(kM, both, { manual: true });
ok(!tp.l && tp['.'] && tp[','], 'for a manual driver both flips are two gear changes');

// the lamps: the cone and the spot follow the factor (source scan)
const nl = readFileSync(new URL('../game/js/nightlights3d.js', import.meta.url), 'utf8');
ok(nl.includes('highBeamReach(v)') && nl.includes('highBeamLight(v)'), 'nightlights3d uses the high beam factors');
console.log(`highbeam_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
