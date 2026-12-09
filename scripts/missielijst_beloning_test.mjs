// #1479 (S7): de bedragen in de missielijst (Te doen, telefoon, kaart) zijn wat de uitbetaling geeft op de gekozen stand.
// missions.js betaalt met scaleIncome (#1169); de lijst en de medaillebonussen die nog te halen zijn, tonen nu hetzelfde.
//   node scripts/missielijst_beloning_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './node3d.mjs';
const M = await import('../game/js/missions.js');
const D = await import('../game/js/difficulty.js');
const { GameMap } = await import('../game/js/mapdata.js');
const { loadStadData } = await import('./lib/loadworld.mjs'); // de missies zoeken hun startpunten op de echte stad; zonder provincie-extract: SKIP (GDE_PROVINCE_SRC)
const map = new GameMap(await loadStadData({ extras: true }));

const world = { map, onRespawn: [], addMessage() {}, player: { x: 0, y: 0 }, vehicles: [], pedestrians: [], stats: { pedKills: 0, copKills: 0 } };
M.initMissions(world);
const defs = M.getMissionDefs();
const zonder = (fn) => { try { return fn(); } catch (e) { return null; } };

D.setActiveDifficulty({ level: 'standaard', custom: {} });
const std = M.getMissionList();
assert.ok(std.length > 5, 'de missielijst is er');
for (const m of std) {
  assert.equal(m.reward, defs[m.index].reward, `${m.label}: op Standaard het bedrag uit de definitie`);
}
const stdBonus = zonder(() => M.medalBonusLeft(std[0].index)) || [];

D.setActiveDifficulty({ level: 'standaard', custom: { income: 1.25 } });
assert.equal(D.incomeFactor(), 1.25, 'de inkomensfactor staat op 1,25');
for (const m of M.getMissionList()) {
  const d = defs[m.index];
  assert.equal(m.reward, D.scaleIncome(d.reward), `${m.label}: getoonde beloning = uitbetaling`);
  assert.equal(m.pay, m.done ? m.klusloon : m.reward, `${m.label}: de telefoon toont wat je krijgt`);
  if (d.reward >= 10) assert.notEqual(m.reward, d.reward, `${m.label}: geschaald, niet het Standaard-bedrag`);
}
const hoogBonus = zonder(() => M.medalBonusLeft(std[0].index)) || [];
hoogBonus.forEach((b, k) => assert.equal(b.amount, Math.round(stdBonus[k].amount * 1.25), 'de medaillebonus die nog te halen is, ook geschaald'));
D.setActiveDifficulty({ level: 'standaard', custom: {} });

// Te doen > Verhaal: de beloningsregel van de huidige missiestap gebruikt dezelfde factor
const ui = fs.readFileSync(new URL('../game/js/todoui.js', import.meta.url), 'utf8');
assert.ok(/cur\.kind === 'mission' \? scaleIncome\(cur\.reward\)/.test(ui), 'de verhaalkaart schaalt de missiebeloning');
console.log('missielijst_beloning_test ok');
