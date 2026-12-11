// #835: de Hogelandrit — één streekuitdaging met een voertuig van Warffum via Usquert naar
// Uithuizen. Pure route/medaille plus bronchecks op de wiring.
//   node scripts/streekuitdaging_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { STREEKUITDAGING, checkpoints, startpunt, doelBij, startBij, medailleVoor } from '../game/js/streekuitdaging.js';

const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

t('de route heeft een start en twee etappes', () => {
  assert.equal(checkpoints().length, 2);
  assert.equal(checkpoints()[0].naam, 'Usquert, kerk');
  assert.equal(checkpoints()[1].naam, 'Uithuizen, station');
  assert.ok(startBij(startpunt().x, startpunt().y));
  assert.equal(startBij(startpunt().x + 100, startpunt().y), false);
});

t('de etappes en de medailles kloppen', () => {
  const c = checkpoints()[0];
  assert.equal(doelBij(c.x, c.y, 0), true);
  assert.equal(doelBij(c.x, c.y, 1), false);
  assert.equal(medailleVoor(STREEKUITDAGING.time.goud - 1), 3);
  assert.equal(medailleVoor(STREEKUITDAGING.time.zilver - 1), 2);
  assert.equal(medailleVoor(STREEKUITDAGING.time.brons - 1), 1);
  assert.equal(medailleVoor(STREEKUITDAGING.time.brons + 1), 0);
});

t('de rit is gewired en gebruikt de bestaande waypoint en medailles', () => {
  const live = lees('streekuitdaginglive.js');
  assert.match(live, /setUserWaypoint\(checkpoints\(\)\[0\]/);
  assert.match(live, /recordChallengeResult\(world, STREEKUITDAGING\.id/);
  assert.match(lees('main.js'), /tryStreekuitdaging\(world\)/);
  assert.match(lees('main.js'), /updateStreekuitdaging\(world, dt\)/);
});


// G42 (kwaliteitsronde 0.70): klok in beeld, uitslagbanner, stoppen en een tijdslimiet.
const R = await import('../game/js/streekuitdaging.js');
await import('./node3d.mjs');
const K = await import('../game/js/startkaart.js');

t('de strook toont de klok, de etappe en de tijd voor de volgende medaille', () => {
  const m = R.hogelandHudModel({ t: 65, index: 0 });
  assert.equal(m.primair.waarde, '1:05');
  assert.equal(m.cijfers[0].waarde, '1 van 2');
  assert.match(m.meter.label, /^goud nog 1:55$/);
  assert.equal(m.stappen.filter((s) => s.stand === 'nu').length, 1);
  assert.match(m.nu, /Usquert/);
  assert.match(m.hulp, /BACKSPACE/);
  assert.match(R.hogelandHudModel({ t: 200, index: 1 }).meter.label, /^zilver nog 0:40$/);
  const traag = R.hogelandHudModel({ t: 400, index: 1 });
  assert.equal(traag.meter.label, 'Geen medaille meer');
  assert.equal(traag.slecht, true);
  assert.equal(R.hogelandHudModel(null), null);
});

t('na een kwartier stopt de rit; de klok rekent in minuten en seconden', () => {
  assert.equal(R.isOverTime(R.TIME_LIMIT_S - 1), false);
  assert.equal(R.isOverTime(R.TIME_LIMIT_S), true);
  assert.ok(R.TIME_LIMIT_S > STREEKUITDAGING.time.brons * 2, 'ruim na brons');
  assert.equal(R.clock(330), '5:30');
});

t('de uitslag noemt tijd, medaille, prijzengeld en de volgende trede', () => {
  const goud = R.hogelandResult(170, 3, 200, { prev: 200 });
  assert.equal(goud.kind, 'pass');
  assert.equal(goud.reward, 200);
  assert.ok(goud.stats.some(([k, v]) => k === 'Record' && v === 'Nieuw!'));
  assert.ok(!goud.stats.some(([k]) => k === 'Volgende'));
  const brons = R.hogelandResult(300, 1, 100, { prev: 250 });
  assert.ok(brons.stats.some(([k, v]) => k === 'Volgende' && v === 'zilver binnen 4:00'));
  assert.ok(!brons.stats.some(([k]) => k === 'Record'));
  const niets = R.hogelandResult(500, 0, 0);
  assert.equal(niets.kind, 'fail');
  assert.equal(niets.reward, 0);
  assert.ok(niets.stats.some(([k, v]) => k === 'Volgende' && v === 'brons binnen 5:30'));
});

t('de startkaart noemt de echte tijden en bedragen', () => {
  const k = K.STARTKAART_EXTRA.hogelandrit;
  assert.deepEqual(k.medailles, [STREEKUITDAGING.time.brons, STREEKUITDAGING.time.zilver, STREEKUITDAGING.time.goud].map((s) => `binnen ${R.clock(s)}`));
  const E = fs.readFileSync(new URL('../game/js/economy.js', import.meta.url), 'utf8');
  const prijs = E.match(/HOGELAND_PRIZE = \[0, (\d+), (\d+), (\d+)\]/).slice(1);
  assert.equal(k.beloning.startsWith(`€${prijs[0]}, €${prijs[1]} of €${prijs[2]}`), true, k.beloning);
  assert.ok(K.startkaartSpec('hogelandrit'), 'de kaart bestaat');
  assert.ok(!('hogelandrit' in K.STARTKAART), 'de activiteitentabel blijft één-op-één met activities.js');
});

t('de live-rit gebruikt strook, banner, startkaart en de stoptoets', () => {
  const live = lees('streekuitdaginglive.js');
  assert.match(live, /stopPressed\(world\.input\)/);
  assert.match(live, /simHudTik\(0, hogelandHudModel\(run\)\)/);
  assert.match(live, /showBanner\(\{ \.\.\.hogelandResult/);
  assert.match(live, /toonStartkaart\(world, 'hogelandrit'/);
  assert.match(live, /isOverTime\(run\.t\)/);
  assert.match(live, /deel: false/, 'het prijzengeld gaat niet naar wie niet meerijdt');
  assert.doesNotMatch(live, /De klok loopt!/, 'geen losse melding meer in plaats van een klok');
});
console.log(`streekuitdaging_test: ${n}/${n} ok`);
