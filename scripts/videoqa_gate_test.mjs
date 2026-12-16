// Test van de 30-minutenpoort van de video-QA (#1302): pure beoordeling met nagebootste uitvoer, plus het scenariobestand.
//   node scripts/videoqa_gate_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beoordeelRun, leesScenario, leesRun } from './videoqa/gate_bewijs.mjs';

const sc = leesScenario();
assert.equal(sc.minMinuten, 30);
assert.ok(sc.harde.length >= 3);
let n = 2;

const stat = (o = {}) => ({ zwart: 0, nanRegels: 0, consoleGroepen: {}, ...o });
const deel = (naam, s = stat(), kand = []) => ({ naam, analyse: { stat: s, kandidaten: kand } });
const goed = { opgenomenSeconden: 1800, doelSeconden: 1800, doelGehaald: true };
const drie = () => [deel('deel-01'), deel('deel-02'), deel('deel-03')];

// goed
let r = beoordeelRun(goed, drie(), sc); assert.ok(r.ok, r.redenen.join()); n++;
// pop-in en overlap zijn kandidaten voor het oog, geen afkeuring
r = beoordeelRun(goed, [deel('deel-01', stat(), [{ kind: 'pop-in' }, { kind: 'tekst-overlap' }]), deel('deel-02'), deel('deel-03')], sc);
assert.ok(r.ok); assert.equal(r.cijfers.kandidatenVoorHetOog, 2); n += 2;
// te kort
r = beoordeelRun({ ...goed, opgenomenSeconden: 600, doelGehaald: false }, [deel('deel-01')], sc);
assert.ok(!r.ok); assert.ok(r.redenen.some((x) => /min opgenomen/.test(x))); n += 2;
// geen run: nooit stil groen
r = beoordeelRun(null, [], sc); assert.ok(!r.ok); n++;
// een deel zonder analyse
r = beoordeelRun(goed, [deel('deel-01'), { naam: 'deel-02', analyse: null }, deel('deel-03')], sc);
assert.ok(!r.ok); assert.ok(r.redenen.some((x) => /deel-02: geen analyse/.test(x))); n += 2;
// harde problemen
r = beoordeelRun(goed, [deel('deel-01', stat({ zwart: 2 })), deel('deel-02'), deel('deel-03')], sc); assert.ok(!r.ok && /zwart/.test(r.redenen[0])); n++;
r = beoordeelRun(goed, [deel('deel-01', stat({ nanRegels: 1 })), deel('deel-02'), deel('deel-03')], sc); assert.ok(!r.ok && /nanRegels/.test(r.redenen[0])); n++;
r = beoordeelRun(goed, [deel('deel-01', stat({ consoleGroepen: { 'console-error x': 3 } })), deel('deel-02'), deel('deel-03')], sc); assert.ok(!r.ok && /console-error/.test(r.redenen[0])); n++;
r = beoordeelRun(goed, [deel('deel-01', stat(), [{ kind: 'tekenwerk-instorting' }]), deel('deel-02'), deel('deel-03')], sc); assert.ok(!r.ok && /tekenwerk/.test(r.redenen[0])); n++;

// leesRun leest een echte mapindeling
const map = fs.mkdtempSync(path.join(os.tmpdir(), 'vqa-gate-'));
try {
  fs.writeFileSync(path.join(map, 'samenvatting.json'), JSON.stringify(goed));
  fs.writeFileSync(path.join(map, 'run-state.json'), JSON.stringify({ delen: [{ naam: 'deel-01' }, { naam: 'deel-02' }, { naam: 'deel-03' }] }));
  for (const d of ['deel-01', 'deel-02', 'deel-03']) { fs.mkdirSync(path.join(map, d)); fs.writeFileSync(path.join(map, d, 'analyse.json'), JSON.stringify({ stat: stat(), kandidaten: [] })); }
  const g = leesRun(map);
  assert.equal(g.delen.length, 3);
  assert.ok(beoordeelRun(g.samenvatting, g.delen, sc).ok); n += 2;
  assert.equal(leesRun(path.join(map, 'bestaat-niet')).samenvatting, null); n++;
} finally { fs.rmSync(map, { recursive: true, force: true }); }

console.log(`videoqa_gate_test: ${n} controles ok`);
