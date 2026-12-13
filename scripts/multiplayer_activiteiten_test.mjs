// Samen spelen: elke open activiteit heeft een Samen-regel (G4, kwaliteitsronde 0.70, #1460), en de kleine gevallen die gebouwd zijn kloppen met het register.
// docs/COOP-GAST.md "Open activiteiten: de Samen-regel per stuk" heeft een rij per onderdeel; carbid schieten doet iedereen lokaal en verzet de klok niet
// in een sessie; de gastregel over missies zegt niet meer dat alleen wie het spel opende het verhaal speelt.
//   node scripts/multiplayer_activiteiten_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAST_ACTIVITEITEN, GAST_REGELS } from '../game/js/coopgast.js';
import * as S from '../game/js/coopstatus.js';
import { klokSprongMag } from '../game/js/coopgroep.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const doc = lees('docs/COOP-GAST.md');
const kop = '## Open activiteiten: de Samen-regel per stuk (G4, 10-12)';
const sectie = doc.slice(doc.indexOf(kop), doc.indexOf('\n## ', doc.indexOf(kop) + 5));

// de open punten uit de kwaliteitsronde (open-punten-10-12, sectie 2): elk onderdeel heeft een rij
const OPEN = ['carbid', 'fietsdepot', 'boa', 'strandpost', 'kermisdraai', 'brugdienst', 'telefoonrave', 'stemKeuze', 'kermis', 'hoogvlieger', 'drift', 'pg_fierljep', 'pg_koe', 'pg_skutsje',
  'zwembad', 'waterski', 'vliegschool', 'wrakduik', 'hogelandrit', 'wandeling', 'racers', 'duif', 'dorpsuitjes.js', 'home', 'safehuis'];
const ZINNEN = ['Fotomodus', 'Te doen', 'Fietsronde', 'Perronronde', 'Stadsbus lijn 3', 'Vluchtdienst en Kadedienst', 'Evenementen, geheimen en snackketen', 'Een pand kopen', 'Reizen via de kaart'];

t('de sectie bestaat en heeft een rij per open onderdeel, met doel en stand', () => {
  assert.ok(doc.includes(kop), 'de sectie staat in COOP-GAST.md');
  for (const id of OPEN) assert.ok(sectie.includes('`' + id + '`'), 'geen rij voor ' + id);
  for (const z of ZINNEN) assert.ok(sectie.includes('| ' + z), 'geen rij voor ' + z);
  const rijen = sectie.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Onderdeel') && !l.startsWith('|---'));
  for (const r of rijen) {
    const cel = r.split('|').map((c) => c.trim()).filter(Boolean);
    assert.equal(cel.length, 5, 'vijf kolommen: ' + r.slice(0, 50));
    assert.match(cel[1], /^(iedereen lokaal|gast doet mee|van de wereld|wedstrijd|gezamenlijke keuze|per speler, met claim)$/, 'een bekend doel: ' + cel[1]);
  }
});
t('carbid: iedereen lokaal, ook in het register en de eigen-plan-kaart', () => {
  assert.ok(GAST_ACTIVITEITEN.has('carbid'));
  assert.equal(S.samenStatus('activiteit', 'carbid'), 'werkt');
  assert.equal(S.samenStatus('minigame', 'carbid'), 'werkt');
  assert.ok(S.EIGEN_PLAN.some(([naam]) => naam === 'carbid schieten'));
});
t('carbid verzet de klok niet als je samen speelt (de klok is van iedereen)', () => {
  const src = lees('game/js/carbid.js');
  assert.match(src, /if \(h >= 8 && h < DUSK && klokSprongMag\(w\)\) \{\s*w\.clock = DUSK;/);
  assert.equal(klokSprongMag({ coopNet: { role: 'client' } }), false);
  assert.equal(klokSprongMag({}), true);
});
t('de gastregel over missies volgt de visie: wie de opdracht startte, met wie J zei', () => {
  const m = GAST_REGELS.find((r) => r.actie === 'missies');
  assert.ok(!/Missies en het verhaal speelt wie het spel opende/.test(m.regel));
  assert.match(m.regel, /Meedoen\?/);
  assert.match(GAST_REGELS.find((r) => r.actie === 'minigames').regel, /carbid schieten/);
});

console.log(`multiplayer_activiteiten_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
