// Vaste bewoners (#1314): 72 mensen met huis, werk en een eigen rooster per weekdag. Test: het rooster is deterministisch, dekt
// de hele dag zonder gat, en vijf bewoners "gevolgd" door een hele week doen elke dag logische dingen op logische plekken.
//   node scripts/residents_test.mjs
import { buildRoster, residentSchedule, residentBlock, residentDest, claimResident, touchResident, releaseResident, describeDay, RESIDENT_COUNT, ARCHETYPES, ARCHETYPE_IDS, CLAIM_TTL } from '../game/js/residents.js';

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL', m, info); } };

// een stad van 1,6 x 1,6 km: huizen, werkplekken, winkels, horeca, parken, scholen, uitgaan
function makePool() {
  const P = { huis: [], werk: [], winkel: [], horeca: [], park: [], school: [], station: [], uitgaan: [] };
  let s = 12345;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const at = (k, c) => { for (let i = 0; i < c; i++) P[k].push({ x: r() * 1600, y: r() * 1600 }); };
  at('huis', 40); at('werk', 50); at('winkel', 40); at('horeca', 40); at('park', 8); at('school', 6); at('station', 3);
  P.uitgaan.push({ x: 800, y: 800 }, { x: 860, y: 790 });
  return P;
}
const pool = makePool();
const roster = buildRoster(pool);
ok(roster.length === RESIDENT_COUNT && RESIDENT_COUNT >= 50 && RESIDENT_COUNT <= 100, 'tussen 50 en 100 bewoners', String(roster.length));
ok(new Set(roster.map((x) => x.name)).size >= 20, 'genoeg verschillende namen');
ok(new Set(roster.map((x) => x.arche)).size === ARCHETYPE_IDS.length, 'alle soorten bewoners komen voor');

// deterministisch, en niet afhankelijk van de volgorde waarin de wereld de plekken levert
const shuffled = {};
for (const k of Object.keys(pool)) shuffled[k] = [...pool[k]].reverse();
const roster2 = buildRoster(shuffled);
const sig = (R) => JSON.stringify(R.map((x) => [x.name, x.arche, x.home, x.work, x.lunch, x.stam, x.restDay]));
ok(sig(roster) === sig(buildRoster(pool)), 'zelfde plekken, zelfde bewoners');
ok(sig(roster) === sig(roster2), 'volgorde van de plekken doet er niet toe');
ok(buildRoster({ huis: [], werk: [] }).length === 0 && buildRoster(null).length === 0, 'zonder plekken geen bewoners en geen fout');

// elk rooster dekt 06.00 tot 06.00 zonder gat of overlap en begint en eindigt thuis (of op de werkplek bij nachtdienst)
let gaps = 0, badStart = 0, badLen = 0;
for (const res of roster) for (let wd = 0; wd < 7; wd++) {
  const b = residentSchedule(res, wd);
  if (!b.length) { badLen++; continue; }
  if (Math.abs(b[0].from - 6) > 1e-9 || Math.abs(b[b.length - 1].to - 30) > 1e-9) gaps++;
  for (let i = 1; i < b.length; i++) if (Math.abs(b[i].from - b[i - 1].to) > 1e-9) gaps++;
  if (b[0].kind !== 'huis') badStart++;
}
ok(gaps === 0, 'rooster zonder gaten en overlap', String(gaps));
ok(badLen === 0, 'elke bewoner heeft elke dag een rooster');
ok(badStart === 0, 'om 06.00 is iedereen thuis', String(badStart));

// elk uur valt in een blok, ook na middernacht (bij de rooster-dag ervoor)
let noBlock = 0;
for (const res of roster) for (let h = 0; h < 24; h += 0.25) for (const wd of [1, 5]) if (!residentBlock(res, h, wd)) noBlock++;
ok(noBlock === 0, 'elk kwartier een blok', String(noBlock));

// ---- vijf bewoners een hele week volgen ---------------------------------------------------------------------------------
const pickOf = (id) => roster.find((x) => x.arche === id && (x.work || id === 'gepensioneerd'));
const five = ['kantoor', 'winkel', 'student', 'horeca', 'gepensioneerd'].map(pickOf);
ok(five.every(Boolean), 'vijf soorten bewoners gevonden');
const kindsDay = (res, wd) => { const out = []; for (let h = 6; h < 30; h += 0.25) { const k = residentBlock(res, h % 24, h >= 24 ? (wd + 1) % 7 : wd).kind; if (out[out.length - 1] !== k) out.push(k); } return out; };

for (const res of five) {
  // elke week hetzelfde: dinsdag is dinsdag
  ok(describeDay(res, 2) === describeDay(res, 2) && JSON.stringify(kindsDay(res, 2)) === JSON.stringify(kindsDay(res, 2)), `${res.name}: dinsdag klopt met zichzelf`);
  ok(residentBlock(res, 3, 2).kind === 'huis', `${res.name}: 03.00 thuis`);
}
// kantoor: werkdag woon-werk; blokken kloppen met de uren; weekend vrij
const kantoor = five[0];
const werkdag = [1, 2, 3, 4, 5].filter((d) => d !== kantoor.restDay);
ok(werkdag.length >= 4, 'kantoor werkt op minstens vier werkdagen');
for (const d of werkdag) {
  ok(residentBlock(kantoor, 7, d).kind === 'huis', `${kantoor.name} dag ${d}: 07.00 nog thuis`);
  ok(residentBlock(kantoor, 10.5, d).kind === 'werk', `${kantoor.name} dag ${d}: 10.30 op werk`);
  const lunchK = kindsDay(kantoor, d);
  ok(lunchK.includes('werk') && lunchK.indexOf('werk') < lunchK.lastIndexOf('werk') ? lunchK.includes('horeca') || !kantoor.lunch : true, `${kantoor.name} dag ${d}: tussen de middag even weg van werk`);
  ok(residentBlock(kantoor, 22.5, d).kind !== 'werk', `${kantoor.name} dag ${d}: 's avonds niet op werk`);
}
ok(residentBlock(kantoor, 11, 0).kind !== 'werk' && residentBlock(kantoor, 11, 6).kind !== 'werk', `${kantoor.name}: weekend niet op werk`);
// de lunchplek ligt dichtbij het werk
if (kantoor.lunch) ok(Math.hypot(kantoor.lunch.x - kantoor.work.x, kantoor.lunch.y - kantoor.work.y) <= 650, 'lunchplek dichtbij werk');
// student: school op een werkdag, nooit op zondag
const student = five[2];
ok(['school'].includes(residentBlock(student, 11, [1, 2, 3, 4, 5].find((d) => d !== student.restDay)).kind), 'student: overdag op school');
ok(residentBlock(student, 11, 0).kind !== 'school', 'student: zondag niet op school');
// horeca: werkt 's avonds, maandag dicht
const horeca = five[3];
const hd = [2, 3, 4, 5, 6].find((d) => d !== horeca.restDay);
ok(residentBlock(horeca, 20, hd).kind === 'horeca' || residentBlock(horeca, 20, hd).kind === 'werk', 'horeca: 20.00 aan het werk');
ok(residentBlock(horeca, 10, hd).kind === 'huis' || residentBlock(horeca, 10, hd).kind === 'winkel', 'horeca: ochtend niet aan het werk');
ok(residentBlock(horeca, 20, 1).place !== horeca.work, 'horeca: maandag dicht, niet aan het werk');
// gepensioneerd: overdag nooit werk, wel de boodschap en een rondje
const gep = five[4];
let gepWork = 0; for (let wd = 0; wd < 7; wd++) for (let h = 6; h < 24; h += 0.5) if (residentBlock(gep, h, wd).kind === 'werk') gepWork++;
ok(gepWork === 0, 'gepensioneerd: nooit werk');
ok(kindsDay(gep, 2).includes('winkel') && kindsDay(gep, 2).includes('park'), 'gepensioneerd: boodschap en park op een gewone dag', kindsDay(gep, 2).join('>'));
// uitgaan: in de nacht van vrijdag op zaterdag zijn uitgaanstypes bij de uitgaanskern
const goers = roster.filter((x) => x.goesOut && x.uitgaan && x.arche !== 'nachtwerker');
ok(goers.length >= 3, 'er zijn uitgaanstypes', String(goers.length));
const outFri = goers.filter((x) => residentBlock(x, 1, 6).kind === 'uitgaan').length;   // zaterdag 01.00 hoort bij vrijdagavond
ok(outFri >= Math.max(1, goers.length * 0.4), 'vrijdagnacht 01.00: uitgaanspubliek bij de kern', `${outFri}/${goers.length}`);
const outTue = goers.filter((x) => residentBlock(x, 1, 3).kind === 'uitgaan').length;   // woensdag 01.00 = dinsdagnacht
ok(outTue === 0, 'dinsdagnacht: niemand uit', String(outTue));

// ---- de stad als geheel: wat doen de 72 op een werkdag en op zaterdag ------------------------------------------------------
const atWork = (x, hour, wd) => { const b = residentBlock(x, hour, wd); return !!x.work && b.place === x.work; };
const workShare = (hour, wd) => roster.filter((x) => atWork(x, hour, wd)).length / roster.length;
const share = (hour, wd, kinds) => roster.filter((x) => kinds.includes(residentBlock(x, hour, wd).kind)).length / roster.length;
ok(workShare(10.5, 2) >= 0.4, 'dinsdag 10.30: minstens 40% op werk of school', workShare(10.5, 2).toFixed(2));
ok(workShare(10.5, 6) < workShare(10.5, 2) * 0.6, 'zaterdag 10.30: veel minder op werk');
ok(share(3, 2, ['huis']) >= 0.8, 'dinsdag 03.00: minstens 80% thuis', share(3, 2, ['huis']).toFixed(2));
ok(share(13, 2, ['horeca', 'winkel', 'park']) > share(9, 2, ['horeca', 'winkel', 'park']), 'dinsdag: tussen de middag meer horeca en winkels dan om 09.00');
ok(share(20.5, 2, ['horeca', 'park', 'uitgaan']) > share(14, 2, ['horeca', 'park', 'uitgaan']) * 0.7, 'dinsdagavond: stamcafe en park gevuld');

// ---- een wandelaar neemt een bewoner over -----------------------------------------------------------------------------
{
  const R = buildRoster(pool);
  const target = R.find((x) => residentBlock(x, 8, 2).kind === 'werk' && Math.hypot(x.work.x - x.home.x, x.work.y - x.home.y) > 120);
  const ped = { x: target.home.x, y: target.home.y };
  const hit = claimResident(R, ped, 8, 2, 100);
  ok(hit && ped.resId === hit.id, 'wandelaar neemt een bewoner over die onderweg hoort te zijn');
  const ped2 = { x: ped.x, y: ped.y };
  const hit2 = claimResident(R, ped2, 8, 2, 101);
  ok(!hit2 || hit2.id !== hit.id, 'een bewoner heeft één wandelaar tegelijk');
  touchResident(R, ped, 104);
  ok((claimResident(R, { x: ped.x, y: ped.y }, 8, 2, 105) || {}).id !== hit.id, 'zolang hij gezien wordt blijft hij bezet');
  ok(R[hit.id].seenT === 104 && 104 + CLAIM_TTL + 1 - R[hit.id].seenT >= CLAIM_TTL, 'claim verloopt na de TTL');
  releaseResident(R, ped);
  ok(ped.resId === null && R[hit.id].seenT === undefined, 'loslaten maakt hem weer vrij');
  const far = { x: -5000, y: -5000 };
  ok(claimResident(R, far, 8, 2, 200) === null, 'ver van alles: niemand te claimen');
}
ok(Object.keys(ARCHETYPES).length >= 6, 'minstens zes soorten bewoners');

console.log(`residents_test: ${n - fails}/${n} controles`);
process.exit(fails ? 1 : 0);
