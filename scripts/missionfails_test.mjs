// Faal-/succesteller per missie (#829):  node scripts/missionfails_test.mjs
import { recordMissionFail, recordMissionDone, recordMissionEarned, getAchievementSaveData, applyAchievementSaveData } from '../game/js/achievements.js';

let fails = 0;
const ok = (c, name, extra) => { if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };

recordMissionFail(null, 10, 'M06 Het museum');
recordMissionFail(null, 10, 'M06 Het museum');
recordMissionDone(null, 10, 'M06 Het museum');
recordMissionEarned(null, 10, 'M06 Het museum', 400);
let d = getAchievementSaveData();
ok(d.missionTries && d.missionTries[10], 'de teller staat in de prestatieset');
ok(d.missionTries[10].fails === 2 && d.missionTries[10].done === 1, 'fails en done tellen apart', d.missionTries[10]);
ok(d.missionTries[10].label === 'M06 Het museum' && d.missionTries[10].earned === 400, 'label en inkomsten gaan mee voor het rapport');

const saved = (d.missionTries && d.missionTries[10]) || {};
applyAchievementSaveData({ missionTries: { 10: { fails: 5, done: 1, label: 'M06 Het museum' }, 11: { fails: 1, done: 0, label: 'M07' } } });
d = getAchievementSaveData();
ok(d.missionTries[10].fails === 5, 'een save met meer fails wint (max-merge)', d.missionTries[10]);
ok(d.missionTries[10].done === 1, 'done blijft de hoogste');
ok(d.missionTries[11].fails === 1 && d.missionTries[11].label === 'M07', 'nieuwe missies komen erbij');
ok(saved.fails === 2, 'de oude snapshot blijft onveranderd');

ok(recordMissionFail(null, -1) === false, 'een ongeldige index telt niet');
ok(recordMissionDone(null, 1.5) === false, 'een niet-geheel nummer telt niet');

console.log(fails ? `${fails} FAIL` : 'missionfails_test ok');
process.exit(fails ? 1 : 0);

