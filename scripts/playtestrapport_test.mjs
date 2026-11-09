// Playtest-rapport-regels (#829):  node scripts/playtestrapport_test.mjs
import { ontleedSave, missieRijen, financienRijen } from './lib/playtestrapport.mjs';

let fails = 0;
const ok = (c, name, extra) => { if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };

const save = {
  speeltijd: 3600,
  financien: { total: { in: { Missies: 500, Bijbaantjes: 200 }, out: { Winkels: 100 } } },
  prestaties: { missionTries: { 3: { fails: 8, done: 2, earned: 400, label: 'M03' }, 10: { fails: 0, done: 4, label: 'M06' }, 11: { fails: 1, done: 1, label: '' } } },
};
const rijen = missieRijen(save);
ok(rijen.length === 3, 'drie missies met pogingen');
ok(rijen[0].label === 'M03' && rijen[0].failRatio === 0.8 && rijen[0].earned === 400, 'de hoogste faalratio staat bovenaan, met inkomsten', rijen[0]);
ok(rijen.find((r) => r.index === 10).failRatio === 0, 'een schone missie heeft ratio 0');
ok(rijen.find((r) => r.index === 11).label === 'missie 12', 'zonder label valt terug op het indexnummer');
const env = ontleedSave(JSON.stringify({ kind: 'GDE-save', v: 1, name: 'Test', exportedAt: '2026-11-09', save }));
ok(env.naam === 'Test' && env.save.prestaties.missionTries['3'].fails === 8, 'de export-envelope wordt herkend');
ok(ontleedSave(JSON.stringify(save)).save.prestaties.missionTries['3'].fails === 8, 'een kale save werkt ook');
let fout = false;
try { ontleedSave('geen json'); } catch (e) { fout = true; }
ok(fout, 'kapotte tekst geeft een fout');
const fin = financienRijen(save);
ok(fin.in[0][0] === 'Missies' && fin.in[0][1] === 500, 'inkomsten gesorteerd');
ok(fin.out[0][0] === 'Winkels', 'uitgaven gesorteerd');
ok(missieRijen({}).length === 0, 'een save zonder prestaties geeft geen rijen');

console.log(fails ? `${fails} FAIL` : 'playtestrapport_test ok');
process.exit(fails ? 1 : 0);


