// P28 (B5): een systeem dat elk beeld faalt wordt niet alleen geteld maar escaleert; het softlockvangnet draait in een eigen guard.
//   node scripts/framesafe_escaleer_test.mjs
import { readFileSync } from 'node:fs';
import { createFrameGuard } from '../game/js/framesafe.js';
import { frameEscalatieTekst, FRAME_ESCALATE_AFTER } from '../game/js/framesafetekst.js';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const gezien = [];
const g = createFrameGuard({ escalate: { after: 5, fn: (naam, k) => gezien.push([naam, k]) } });
const boem = () => { throw new Error('x'); };
for (let i = 0; i < 4; i++) g.run('updateMissions', boem);
ok(gezien.length === 0, 'vier fouten achter elkaar: nog geen escalatie');
g.run('updateMissions', () => 1);
for (let i = 0; i < 4; i++) g.run('updateMissions', boem);
ok(gezien.length === 0, 'een goed beeld breekt de reeks');
g.run('updateMissions', boem);
ok(gezien.length === 1 && gezien[0][0] === 'updateMissions' && gezien[0][1] === 5, 'vijf achter elkaar: één escalatie', gezien);
for (let i = 0; i < 20; i++) g.run('updateMissions', boem);
ok(gezien.length === 1, 'en niet vaker per naam');
for (let i = 0; i < 5; i++) g.run('updateHud', boem);
ok(gezien.length === 2 && gezien[1][0] === 'updateHud', 'een ander systeem escaleert apart');
const stil = createFrameGuard({ escalate: { after: 2, fn: () => { throw new Error('mag niet doorwerken'); } } });
let werkt = true; try { stil.run('a', boem); stil.run('a', boem); stil.run('a', boem); } catch (e) { werkt = false; }
ok(werkt, 'een falende escalatie legt de guard niet stil');
const zonder = createFrameGuard(); zonder.run('a', boem); ok(zonder.snapshot().total === 1, 'zonder escalate werkt alles als eerder');
ok(FRAME_ESCALATE_AFTER >= 60 && /gestopt/.test(frameEscalatieTekst('updateMissions')) && /Bewaar/.test(frameEscalatieTekst('onbekend')), 'de kaart zegt wat er stopte en wat te doen');
const main = readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
ok(/escalate: \{ after: FRAME_ESCALATE_AFTER/.test(main) && /frameGuard\.run\('softlock', updateSoftlock/.test(main), 'main.js: escalatie bedraad en softlock in een eigen guard');
const story = readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
const upd = story.slice(story.indexOf('export function updateStory'), story.indexOf('export function updateStory') + 6000);
ok(!/softlockTick\(dt, w, step\)/.test(upd.slice(0, upd.indexOf('\nexport function ') > 0 ? upd.indexOf('\nexport function ') : 6000)), 'updateStory roept softlockTick zelf niet meer aan');
// #1758: het meetpunt van de perfhook: zonder probe niets, met probe een tijd per naam, ook bij een fout
{
  const g = createFrameGuard();
  const seen = [];
  ok(g.probe === null, 'standaard geen probe');
  g.run('a', () => 1);
  g.probe = (naam, ms) => seen.push([naam, ms]);
  g.run('b', () => 2); g.run('c', () => { throw new Error('x'); });
  ok(seen.length === 2 && seen[0][0] === 'b' && seen[1][0] === 'c' && seen.every((x) => x[1] >= 0), 'probe telt elke run, ook een mislukte', seen);
}
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
