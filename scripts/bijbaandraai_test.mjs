// Een eigen draai van een verhaalstap op een bijbaan (sidejobbeats.js draaiPraatje, goal.draai): vaste klant met een eigen praatje per klus.
import assert from 'node:assert/strict';
import { draaiPraatje, klantPraatje } from '../game/js/sidejobbeats.js';
import { STEPS } from '../game/js/storyarc.js';
import fs from 'node:fs';
const dir = new URL('../game/js/', import.meta.url);
const jobsSrc = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(new URL(f, dir), 'utf8')).join(' ');
let n = 0; const t = (m, f) => { f(); n++; };
t('draaiPraatje: per ronde een regel, rond, met de klant ervoor', () => {
  const d = { job: 'lijn', klant: 'Mevrouw Wassink', praatjes: ['a', 'b'] };
  assert.equal(draaiPraatje(d, 'lijn', 0), 'Mevrouw Wassink: a'); assert.equal(draaiPraatje(d, 'lijn', 3), 'Mevrouw Wassink: b');
  assert.equal(draaiPraatje({ ...d, klant: '' }, 'lijn', 1), 'b');
});
t('zonder draai, voor een andere baan of zonder lijnen: null (dan geldt het gewone klantpraatje)', () => {
  assert.equal(draaiPraatje(null, 'lijn', 0), null); assert.equal(draaiPraatje({ job: 'lijn', praatjes: ['a'] }, 'bezorger', 0), null); assert.equal(draaiPraatje({ job: 'lijn', praatjes: [] }, 'lijn', 0), null);
  assert.equal(typeof klantPraatje, 'function');
});
t('elke draai in het verhaal hoort bij de baan van zijn stap, heeft een klant en minstens drie regels', () => {
  const metDraai = STEPS.filter((s) => s.goal && s.goal.draai);
  assert.ok(metDraai.length >= 8, 'minstens acht stappen met een eigen draai: ' + metDraai.length);
    for (const s of metDraai) {
    const d = s.goal.draai, jobs = Array.isArray(s.goal.job) ? s.goal.job : [s.goal.job];
    assert.ok(jobs.includes(d.job) && (jobsSrc.includes("id: '" + d.job + "'") || jobsSrc.includes(d.job + ': [')), s.id + ': de baan klopt');
    assert.ok(d.klant && d.praatjes.length >= 3 && d.praatjes.every((p) => p.length > 15 && p.length < 90), s.id + ': klant en regels');
    assert.ok(!/\bde Grunn\b/.test(JSON.stringify(d)), s.id);
  }
});
t('de draai verandert geen rondes of beloning van de stap', () => { for (const s of STEPS.filter((x) => x.goal && x.goal.draai)) assert.ok(Number.isFinite(s.goal.rounds) && !('reward' in s.goal)); });
console.log(`bijbaandraai_test: ${n} controles ok`);
