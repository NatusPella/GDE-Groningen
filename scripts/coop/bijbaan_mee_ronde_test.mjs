// Samen spelen (ADR 0069): start een gast de baan en zegt wie het spel opende J, dan telt de ronde ook in zijn eigen rondeteller.
// Die teller is wat de verhaalstap met een dienst leest (story.js dienstTelling, h3x).   node scripts/coop/bijbaan_mee_ronde_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const S = await import('../../game/js/sidejobs.js');
const rondes = () => S.getSideJobSave().jobs.bezorger?.rounds || 0;
let n = 0;
const eq = (a, b, m) => { n++; assert.equal(a, b, m); };

S.boekMeeRonde(2, false, 'bezorger', 40);
eq(rondes(), 0, 'N op de baan van een gast: geen ronde');
S.boekMeeRonde(0, true, 'bezorger', 40);
eq(rondes(), 0, 'de eigen baan boekt completeRound zelf: niet dubbel');
S.boekMeeRonde(2, true, 'bezorger', 40, { reeks: 1, dienst: 40 });
eq(rondes(), 1, 'J op de baan van een gast: de ronde telt');

const sj = readFileSync(new URL('../../game/js/sidejobs.js', import.meta.url), 'utf8');
eq(sj.includes('boekMeeRonde(owner, hostMee, c.job.id, total, stand);'), true, 'completeRound boekt de meegewerkte ronde');
eq(sj.includes('if (host && hostMee) { try { recordJobDone(world)'), true, 'de naam telt een meegewerkte ronde niet dubbel');
console.log(`bijbaan_mee_ronde_test: ${n}/${n} ok`);
