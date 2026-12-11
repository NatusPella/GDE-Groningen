// G42 (kwaliteitsronde 0.70, #1460): premies en startkaarten van de minigames zeggen wat het spel doet.
// De penaltyserie betaalde €10 ook voor vijf schoten naast, pitch & putt toonde €0 in de uitslag terwijl er €15 binnenkwam,
// en het reuzenrad beloofde medailles voor 1, 3 en 5 ritjes die niet bestaan.
//   node scripts/premie_eerlijk_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
const L = await import('../game/js/loopbaan.js');
const S = await import('../game/js/startkaart.js');

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', String(e.message).split('\n')[0]); } };

t('de penaltyserie betaalt de premie pas vanaf brons en toont hem in de uitslag', () => {
  assert.equal(L.STAT_VAK.penaltySeries.premieBijMedaille, true);
  const p = lees('penalty.js');
  assert.match(p, /const premie = loopbaanPremie\(w, 'penaltySeries', medal\)/);
  assert.match(p, /'Mik in de hoek en schiet niet te hard of te zacht', reward: premie, stats/);
  assert.match(S.STARTKAART.penalty.beloning, /€10 premie vanaf brons/);
});

t('pitch & putt toont de premie in de uitslag, zoals discgolf', () => {
  const p = lees('pitchputt.js');
  assert.match(p, /premieVanLaatste\('pitchputtRounds'\);\n\s*recordStat\(w, 'pitchputtRounds'\);\n\s*const premie = premieVanLaatste\('pitchputtRounds'\)/);
  assert.match(p, /lees de pijltjes op de green', reward: premie, stats/);
  assert.match(S.STARTKAART.pitchputt.beloning, new RegExp(`€${L.STAT_VAK.pitchputtRounds.premie} premie per ronde`));
  assert.match(S.STARTKAART.discgolf.beloning, new RegExp(`€${L.STAT_VAK.discgolfRounds.premie} premie per ronde`));
});

t('een premie vanaf brons staat zo op de startkaart', () => {
  const kaart = { skateRuns: 'skatepark', skiRuns: 'waterski', penaltySeries: 'penalty' };
  for (const [key, id] of Object.entries(kaart)) {
    assert.equal(L.STAT_VAK[key].premieBijMedaille, true, key);
    assert.match(S.STARTKAART[id].beloning, new RegExp(`€${L.STAT_VAK[key].premie} premie vanaf brons`), id);
  }
});

t('het reuzenrad belooft geen medailles die niet bestaan', () => {
  assert.equal(S.STARTKAART.hoogvlieger.medailles, null);
  assert.equal(S.medaillesVoorStand('hoogvlieger'), null);
  assert.doesNotMatch(S.startkaartRegels('hoogvlieger').join(' | '), /Medailles/);
  const ach = lees('achievements.js');
  for (const goal of [1, 5]) assert.match(ach, new RegExp(`stat: 'reuzenradRides', goal: ${goal} `), `prestatie bij ${goal} ritjes`);
  assert.match(S.STARTKAART.hoogvlieger.beloning, /prestaties bij 1 en 5 ritjes/);
});

console.log(`premie_eerlijk_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
