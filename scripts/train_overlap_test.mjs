// Geen twee treinen of bussen door elkaar (ov-overlap-29-11): blokstelsel (trainservice.bezetting), perronplaatsing (plaatsHaltes), dezelfde lijn dubbel (buspop.lijnBezet)
// en de audit over een speeldag op de echte kaart (scripts/train_overlap_audit.mjs): 0 paren voor alle spoorlijnen, vergeleken met de oude toestand.
//   node scripts/train_overlap_test.mjs     (het deel op de echte kaart: zonder GAME_WORLD met de provincie: SKIP)
import './node3d.mjs';
import { heeftStationkaart } from './lib/stationkaart.mjs';

const { bezetting, plaatsHaltes, BLOK_RUIMTE } = await import('../game/js/trainservice.js');
const { lijnBezet } = await import('../game/js/vehicle/buspop.js');
let n = 0, bad = 0;
const ok = (c, m, i = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${i !== '' ? ' (' + i + ')' : ''}`); } };

// --- blokstelsel: een rechte lijn en een tweede lijn ernaast ---
const geo = (ri, c) => [c, ri === 2 ? 500 : 0];
{
  const hl = 40;
  const w = bezetting([{ id: 'a', prio: 1, ri: 0, c: 1000, hl }, { id: 'b', prio: 2, ri: 0, c: 1050, hl }], geo);
  ok(w.has('b') && !w.has('a'), 'twee treinen door elkaar op een lijn: de rijdende (lagere prioriteit) wacht', [...w].join());
  ok(bezetting([{ id: 'a', prio: 1, ri: 0, c: 1000, hl }, { id: 'b', prio: 2, ri: 0, c: 1000 + 2 * hl + BLOK_RUIMTE + 1, hl }], geo).size === 0, 'met genoeg lucht staan ze allebei');
  ok(bezetting([{ id: 'a', prio: 1, ri: 0, c: 1000, hl }, { id: 'b', prio: 2, ri: 1, c: 1000, hl }], geo).has('b'), 'lijnen die spoor delen (zelfde plek): de tweede wacht');
  ok(bezetting([{ id: 'a', prio: 1, ri: 0, c: 1000, hl }, { id: 'b', prio: 2, ri: 2, c: 1000, hl }], geo).size === 0, 'een parallel spoor 500 m verderop is geen botsing');
  const w2 = bezetting([{ id: 'ambient', prio: 3, ri: 0, c: 1000, hl }, { id: '~speler', prio: 0, ri: 0, c: 1020, hl }, { id: 'rit', prio: 2, ri: 0, c: 1030, hl }], geo);
  ok(w2.has('ambient') && w2.has('rit') && !w2.has('~speler'), 'de bestuurde trein gaat voor: wereldtreinen rijden niet door hem heen', [...w2].join());
  const items = [{ id: 'x', prio: 2, ri: 0, c: 1, hl }, { id: 'y', prio: 2, ri: 0, c: 30, hl }, { id: 'z', prio: 1, ri: 1, c: 10, hl }];
  ok([...bezetting(items, geo)].sort().join() === [...bezetting([...items].reverse(), geo)].sort().join(), 'deterministisch: volgorde van de lijst doet er niet toe');
}
// --- perronplaatsing: twee ritten tegelijk op hetzelfde station staan achter elkaar ---
{
  const routes = [{ name: 'L', len: 5000 }];
  const mk = (id, aan) => ({ id, routeIdx: 0, dir: 1, begin: false, eind: false, halten: [{ st: 'Station', s: 2000, aan, weg: aan + 120 }, { st: 'Verder', s: 3000, aan: aan + 600, weg: aan + 700 }] });
  const legs = [mk('1', 1000), mk('2', 1050)];
  const v = plaatsHaltes(legs, routes, { geo: (ri, c) => [c, 0], halfLen: () => 30 });
  const s1 = legs[0].halten[0].s + (legs[0].halten[0].shift || 0), s2 = legs[1].halten[0].s + (legs[1].halten[0].shift || 0);
  ok(v >= 1 && Math.abs(s1 - s2) >= 60 + BLOK_RUIMTE, 'twee treinen op één perron: de tweede staat erachter', `${s1} ${s2}`);
  const los = [mk('1', 1000), mk('2', 9000)];
  ok(plaatsHaltes(los, routes, { geo: (ri, c) => [c, 0], halfLen: () => 30 }) === 0, 'op andere tijden verschuift er niets');
  ok(plaatsHaltes([mk('1', 1000)], routes, {}) === 0, 'zonder kaart doet plaatsHaltes niets');
}
// --- bussen: dezelfde lijn dubbel ---
{
  const B = await import('../game/js/busroutes.js');
  const mkLijn = (id) => B.prepareLine({ id, ref: String(id), pts: [[0, 0], [1000, 0], [2000, 0]], stops: [{ x: 10, y: 3 }, { x: 1990, y: 0 }] });
  const line = mkLijn(1);
  const bus = (x, dir = 1, l = line) => ({ isBus: true, x, y: 0, busRun: { line: l, dir } });
  ok(lijnBezet([bus(500)], line, 540, 1), 'een bus van dezelfde lijn 40 m verderop in dezelfde richting: bezet');
  ok(!lijnBezet([bus(500)], line, 800, 1), 'ver genoeg weg: vrij');
  ok(!lijnBezet([bus(500, -1)], line, 520, 1), 'de andere richting telt niet mee');
  ok(!lijnBezet([bus(500, 1, mkLijn(2))], line, 520, 1), 'een andere lijn telt niet mee');
}
// --- de audit op de echte kaart ---
if (!heeftStationkaart()) {
  console.log('SKIP train_overlap_test (echte kaart): geen game/world met de provincie (zet GAME_WORLD)');
} else {
  process.env.GDE_AUDIT_LIB = '1';
  const { auditTreinen } = await import('./train_overlap_audit.mjs');
  const voor = await auditTreinen({ dag: 'werk', stap: 2, spots: 'hub', zonder: true });
  ok(voor.paren.size > 100, 'zonder blokstelsel staan er veel treinen door elkaar (de meting ziet het probleem)', String(voor.paren.size));
  for (const dag of ['werk', 'za', 'zo']) {
    const na = await auditTreinen({ dag, stap: 2, spots: 'hub' });
    ok(na.paren.size === 0, `${dag}: 0 treinparen door elkaar over een dag (alle lijnen, ook ambient)`, [...na.paren.keys()].slice(0, 3).join(' ; '));
    ok(na.hoogsteV <= 26 + 1e-9, `${dag}: nooit sneller dan 26 m/s`, na.hoogsteV.toFixed(2));
    ok(na.somRooster / na.frames > 3, `${dag}: er rijden nog steeds treinen (${(na.somRooster / na.frames).toFixed(1)} per beeld)`);
  }
}
console.log(`train_overlap_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
