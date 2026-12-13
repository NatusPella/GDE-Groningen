// golf4-g1 (audit voertuigen B10): your own vehicle on a cycle path, out of sight for a game hour, earns the yellow note of Hoofdagent Wolthuis.
//   node scripts/parkeerbon_test.mjs
import './node3d.mjs';
import { readFileSync } from 'node:fs';
import { updateParkeerbon, staatVerboden, isEigen, bonStap, BON_NA_S, BON_BEDRAG } from '../game/js/parkeerbon.js';
const { OFFENCE_FINE, OFFENCE_KINDS, gastVerkeersboete } = await import('../game/js/offences.js');
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };

const fietspad = { type: 'cycleway', cat: 'cycle', width: 2, pts: [[0, 0], [100, 0]] };
const straat = { type: 'residential', width: 6, pts: [[0, 0], [100, 0]] };
const mkMap = (roads) => ({ roadsNear: () => roads });
ok(staatVerboden(mkMap([fietspad]), { x: 5, y: 0 }) && !staatVerboden(mkMap([straat]), { x: 5, y: 0 }) && !staatVerboden(mkMap([fietspad, straat]), { x: 5, y: 0 }) && !staatVerboden(mkMap([]), { x: 5, y: 0 }), 'only where every road around is no car road');
ok(isEigen({ playerOwned: true }) && isEigen({ isHeroCar: true }) && !isEigen({}) && !isEigen({ playerOwned: true, isBike: true }) && !isEigen({ playerOwned: true, farm: 'm1' }), 'only your own car');

const mkWorld = (eigenaarOpAfstand = 50) => {
  const auto = { id: 1, playerOwned: true, x: 5, y: 0, speed: 0, driver: null, road: null };
  return { auto, world: { map: mkMap([fietspad]), vehicles: [auto], player: { x: eigenaarOpAfstand, y: 0 }, coopFigures: {} } };
};
const draai = (w, s, betaald) => { for (let t = 0; t < s; t++) updateParkeerbon(1, w, (slot, v) => betaald.push([slot, v.id])); };
let { world } = mkWorld(); let betaald = [];
draai(world, BON_NA_S - 5, betaald);
ok(betaald.length === 0, 'not yet: a game hour has to pass');
draai(world, 10, betaald);
ok(betaald.length === 1 && betaald[0][0] === 0, 'a note for the host after an hour, once');
draai(world, 200, betaald);
ok(betaald.length === 1, 'one note per parking');
world.vehicles[0].driver = 'player'; draai(world, 2, betaald); world.vehicles[0].driver = null; draai(world, BON_NA_S + 5, betaald);
ok(betaald.length === 2, 'after driving off and parking again, a new note is possible');

({ world } = mkWorld(5)); betaald = []; draai(world, BON_NA_S + 20, betaald);
ok(betaald.length === 0, 'standing next to your car: no note');
({ world } = mkWorld()); world.map = mkMap([straat]); betaald = []; draai(world, BON_NA_S + 20, betaald);
ok(betaald.length === 0, 'on a normal street: no note');
({ world } = mkWorld()); world.vehicles[0].coopBezit = { slot: 2 }; world.coopFigures = { 2: { slot: 2, x: 80, y: 0 } }; betaald = []; draai(world, BON_NA_S + 5, betaald);
ok(betaald.length === 1 && betaald[0][0] === 2, 'the bought car of a guest: the note is his own');
({ world } = mkWorld()); world.vehicles[0].coopBezit = { slot: 2 }; world.coopFigures = { 2: { slot: 2, x: 6, y: 0 } }; betaald = []; draai(world, BON_NA_S + 5, betaald);
ok(betaald.length === 0, 'a guest next to his own car: no note');
ok(bonStap({}, 1, { stil: true, verboden: true, eigenaarWeg: true }) === false, 'one second is no hour');

// the fine: EUR 25, goes over the wire as a kind, the guest pays it himself
ok(OFFENCE_FINE.parkeerbon === BON_BEDRAG && OFFENCE_KINDS.includes('parkeerbon'), 'the note is a kind of fine with its own amount');
const msgs = []; const gw = { money: 100, addMessage: (m) => msgs.push(m) };
ok(gastVerkeersboete(gw, 'parkeerbon') > 0 && gw.money < 100 && /Wolthuis/.test(msgs[0]), 'the guest pays the note from his own money, with the boa\'s name');
ok(readFileSync(new URL('../game/js/offences.js', import.meta.url), 'utf8').includes('updateParkeerbon('), 'updateOffences runs it (source scan)');
console.log(`parkeerbon_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
