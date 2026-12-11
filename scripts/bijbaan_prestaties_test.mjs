// De prestaties van de lijndienst en de machinist (G3 C, kwaliteitsronde 0.70, #1460): ze bestaan, ze zijn haalbaar en de bijbaan
// geeft ze bij de juiste uitslag. Samen spelen: de prestatie is van wie reed (de chauffeur, de machinist), in zijn eigen spel.
//   node scripts/bijbaan_prestaties_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ACHIEVEMENTS } from '../game/js/achievements.js';
import { lijnPrestatie } from '../game/js/lijnloon.js';
import { dienstPrestatie, dienstMedaille } from '../game/js/machinistrules.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };
const lees = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

t('de twee prestaties staan in de lijst, bij de bijbanen, zichtbaar en in het Nederlands', () => {
  for (const id of ['sj_lijn', 'sj_machinist']) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    assert.ok(a, id);
    assert.equal(a.cat, 'bijbaan'); assert.ok(!a.hidden && a.title && a.desc, id);
  }
});

t('lijndienst: alleen een perfecte rit geeft de prestatie', () => {
  assert.equal(lijnPrestatie({ perfect: true, share: 1 }), 'sj_lijn');
  for (const s of [{ perfect: false }, {}, null, undefined, { perfect: 'ja' }]) assert.equal(lijnPrestatie(s), null, JSON.stringify(s));
});

t('machinist: goud en de dienst afgemaakt; zilver of afgebroken niet', () => {
  const goud = dienstMedaille({ gemiddelde: 100, halten: 6, opTijd: 100, veilig: 100, fouten: 0 });
  assert.equal(goud.index, 3);
  assert.equal(dienstPrestatie(goud), 'sj_machinist');
  assert.equal(dienstPrestatie(goud, true), null, 'een afgebroken dienst telt niet');
  assert.equal(dienstPrestatie(dienstMedaille({ gemiddelde: 60, halten: 6, opTijd: 60, veilig: 60 })), null);
  assert.equal(dienstPrestatie(null), null);
});

t('de bijbanen geven ze bij de uitslag (en de Steam-lijst kent ze)', () => {
  assert.match(lees('game/js/sidejob_lijn.js'), /lijnPrestatie\(e\.score\)[^\n]*unlockAchievement\(c\.world, pr\)/);
  assert.match(lees('game/js/machinist.js'), /dienstPrestatie\(dm, svc\.abandoned\)[^\n]*unlockAchievement\(world, pr\)/);
  const steam = lees('steam/achievements.json');
  for (const id of ['sj_lijn', 'sj_machinist']) assert.ok(steam.includes(`"${id}"`), id);
});

console.log(`bijbaan_prestaties_test: ${n - fails}/${n}`);
if (fails) process.exit(1);
