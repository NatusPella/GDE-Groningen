// F4m (#1460): het oordeel van de doorspeeltest van de binnensets (scripts/qa/binnenset_doorspeel.mjs keurSets), puur, zonder Electron,
// en de leesbare haak in stagesets.js (currentStageSet) waarop de meetlaag leunt.
//   node scripts/binnenset_doorspeel_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keurSets, GRENS } from './qa/binnenset_doorspeel.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let n = 0, bad = 0;
const ok = (naam, c, info = '') => { n++; if (!c) { bad++; console.log('FAIL', naam, info); } };

const goed = { wat: 'set-weg', id: 'loket-1', kind: 'loket', fade: true, stap: '2:1', duik: 340, zwartMs: 260, neerOnderZwart: 1, grootsteStap: 0.35, omkeer: false,
  spelerSprongTijdensDuik: 0, take: 300, camBuiten: 0, holdMax: 0.02, gebouw: { punten: 40, inGebouw: 0 }, camPose: { pos: [1, 2, 3], binnen: true } };
const verder = { wat: 'stap', van: '2:1', naar: '2:2' };
let r = keurSets([goed, verder]);
ok('een goede set is goed', r.length === 1 && r[0].ok, JSON.stringify(r));
ok('de volgende stap staat erbij', r[0].naar === '2:2');
const fout = (over, woord) => { const x = keurSets([{ ...goed, ...over }, verder])[0]; ok(`afgekeurd: ${woord}`, !x.ok && x.fouten.some((f) => f.includes(woord)), JSON.stringify(x.fouten)); };
fout({ neerOnderZwart: 0.7 }, 'niet onder volledig zwart');
fout({ omkeer: true }, 'flits');
fout({ grootsteStap: 0.9 }, 'sprong van 0.9');
fout({ zwartMs: GRENS.zwartMaxMs + 1 }, 'ms zwart');
ok('doorlopen tijdens de duik is alleen een melding', (() => { const x = keurSets([{ ...goed, spelerSprongTijdensDuik: 3 }, verder])[0]; return x.ok && x.meldingen.length === 1; })());
ok('een grote stap bij een traag beeld is een haper, geen fout', (() => { const x = keurSets([{ ...goed, grootsteStap: 0.77, traagsteBeeldMs: 185 }, verder])[0]; return x.ok && x.meldingen.some((m) => m.includes('185 ms')); })());
fout({ camPose: { pos: [0, 0, 0], binnen: false } }, 'buiten de kamer');
fout({ camBuiten: 4 }, 'beelden met de kamercamera buiten');
fout({ take: 0 }, 'geen enkel beeld');
fout({ holdMax: 2 }, 'houdplek');
fout({ gebouw: { punten: 40, inGebouw: 6 } }, 'in een echt gebouw');
// een echt pand mag in een gebouw staan
ok('een echt pand telt niet als set in een gebouw', keurSets([{ ...goed, gebouw: { echt: true } }, verder])[0].ok);
// de toast van M16 heeft geen overgang: geen zwart-eisen
ok('zonder overgang geen zwart-eisen', keurSets([{ ...goed, fade: false, neerOnderZwart: 1, zwartMs: null, grootsteStap: 0 }, verder])[0].ok);
// de stap liep niet af
ok('geen volgende stap is een fout', !keurSets([goed])[0].ok);
ok('mislukt (terug naar geen missie) is een fout', !keurSets([goed, { ...verder, naar: '-1:-1' }])[0].ok);

// de haak in stagesets.js: alleen lezen, gezet bij het bouwen en weg bij het opruimen
const src = fs.readFileSync(path.join(HERE, '..', 'game', 'js', 'stagesets.js'), 'utf8');
ok('stagesets.js exporteert currentStageSet', /export const currentStageSet = \(\) => lastSet;/.test(src));
ok('buildStageSet zet lastSet', /lastSet = set;/.test(src));
ok('disposeStageSet ruimt lastSet op', /if \(lastSet === set\) lastSet = null;/.test(src));
// het doel van een houdstap in een kamer (binnenset.js kamerDoel): de kamer zelf als de houdplek ver van het doel ligt
const { kamerDoel } = await import('../game/js/binnenset.js');
const deur = { x: 100, y: 0, label: 'deur' };
ok('bij het doel: het gewone doel', kamerDoel(deur, { hold: { x: 101, y: 0 } }, 6).x === 100);
ok('meeverschoven kamer: het verschoven doel', kamerDoel(deur, { hold: { x: 106, y: 0 }, shift: { x: 6, y: 0 } }, 6).x === 106);
const ver = kamerDoel(deur, { hold: { x: -35, y: 0 } }, 6);
ok('135 m van het doel (M20 tweede deur, doorgespeeld): de kamer is het doel', ver.x === -35 && ver.y === 0 && ver.label === 'deur');
ok('zonder houdplek (serverkamer) het gewone doel', kamerDoel(deur, { hold: null }, 6).x === 100 && kamerDoel(deur, null, 6).x === 100);
const mis = fs.readFileSync(path.join(HERE, '..', 'game', 'js', 'missions.js'), 'utf8');
const ns = mis.slice(mis.indexOf('function nextStage('), mis.indexOf('function skipHeistStage('));
ok('nextStage sluit het paneel van een timingstap die hij verlaat', ns.includes("if (cur && cur.kind === 'timing') closeTiming();"));
ok('de houdstap meet tegen kamerDoel zodra de kamer staat', mis.includes('stageSetShown(S.set) ? kamerDoel(S.target, S.set, st.radius || HOLD_RADIUS)'));
const weer = fs.readFileSync(path.join(HERE, '..', 'game', 'js', 'weather.js'), 'utf8');
ok('de regen krijgt de snede van de binnenvolumes', weer.includes('const mat = applyInteriorCut(new THREE.MeshBasicMaterial'));
const page = fs.readFileSync(path.join(HERE, 'qa', 'binnenset_doorspeel.page.js'), 'utf8');
ok('de meetlaag leest currentStageSet en logt binnenset', page.includes('SS.currentStageSet()') && page.includes("B.log('binnenset'") && page.includes('TP.buildingAt(') && !page.includes('isInsideBuilding('));

console.log(`${n - bad}/${n} binnenset_doorspeel`);
process.exit(bad ? 1 : 0);
