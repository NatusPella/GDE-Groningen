// Fiets- en step-ronde in het skatepark (#537): de pure regels.
//   node scripts/skatefiets_test.mjs
import { createRun, stepRun, medalFor, progressText, RUN_S, MEDAL_AT } from '../game/js/skatefietsrules.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ` (${info})` : ''}`); } };

const r = createRun();
for (let i = 0; i < 5; i++) stepRun(r, 0.1, { speed: 6, wheelie: true, pitch: 0.4, hop: false });
ok(r.wheelieM > 2.9 && r.wheelieM < 3.1, 'wheelie telt meters', r.wheelieM);
ok(r.score > 0, 'wheelie geeft punten', r.score);
const scoreNaWheelie = r.score;
stepRun(r, 0.1, { speed: 6, wheelie: false, pitch: 0, hop: true });
ok(r.hops === 1, 'sprong telt één keer', r.hops);
ok(r.score === scoreNaWheelie + 40, 'sprong geeft 40 punten', r.score);
stepRun(r, 0.1, { speed: 6, wheelie: false, pitch: -0.3, hop: false });
ok(r.stoppies === 1, 'stoppie telt', r.stoppies);
ok(medalFor(0) === null && medalFor(MEDAL_AT.brons) === 'brons' && medalFor(MEDAL_AT.zilver) === 'zilver' && medalFor(MEDAL_AT.goud) === 'goud', 'medailles');
ok(progressText(r).includes('Fietsronde') && progressText(r).includes('punten'), 'voortgangstekst');
const r2 = createRun();
for (let i = 0; i < 1000 && !r2.done; i++) stepRun(r2, 0.1, { speed: 0, wheelie: false, pitch: 0, hop: false });
ok(r2.done && r2.t >= RUN_S, 'de ronde stopt na de tijd', r2.t);
ok(stepRun(r2, 1, { speed: 9, wheelie: true }).t === r2.t, 'na het einde telt niets meer');


// G42 (kwaliteitsronde 0.70): strook, uitslag, startkaart en stoptoets. Eerst alleen een melding per tien seconden.
await import('./node3d.mjs');
const fs = await import('node:fs');
const S = await import('../game/js/skatebikehud.js');
const { simHudHtml } = await import('../game/js/simhud.js');
const K = await import('../game/js/startkaart.js');
const { medailleTeksten } = await import('../game/js/difficulty_medals.js');
const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
{
  const run = createRun();
  const m = S.skateBikeHudModel(run, { uitleg: true });
  ok(m.id === 'skatefiets' && m.meter.label === '1:00', 'de strook toont de klok vanaf 1:00', m.meter.label);
  ok(m.cijfers[0].primair && m.cijfers[0].waarde === '0', 'de punten zijn de grote waarde');
  ok(m.uitleg.length === 3, 'de eerste keer staat de uitleg erbij');
  ok(/Backspace|BACKSPACE/.test(m.hulp), 'de strook noemt de stoptoets');
  ok(m.cijfers.some((c) => c.label === 'Volgende' && c.waarde === 'brons bij 150'), 'de volgende medaille staat in de strook');
  for (let i = 0; i < 520; i++) stepRun(run, 0.1, { speed: 0, wheelie: false, pitch: 0, hop: false });
  const laat = S.skateBikeHudModel(run);
  ok(laat.meter.staat === 'laag' && laat.meter.label === '0:08', 'de laatste tien seconden kleurt de meter', laat.meter.label);
  ok(S.nowText(run).includes('Nog even'), 'de zin in de laatste seconden');
  ok(simHudHtml(m).includes('Fietsronde'), 'de strook rendert');
  ok(S.trickPop({ hops: 0, stoppies: 0 }, { hops: 1, stoppies: 0 }) === 'Sprongetje +40' && S.trickPop({ hops: 1, stoppies: 0 }, { hops: 1, stoppies: 1 }) === 'Stoppie +20' && S.trickPop({ hops: 1, stoppies: 1 }, { hops: 1, stoppies: 1 }) === '', 'een nieuwe truc springt op');
}
{
  const leeg = createRun();
  const u = S.resultOf(leeg, null);
  ok(!u.telt && u.kind === 'fail' && u.reward === 0, 'een ronde zonder punten telt niet mee en betaalt niets');
  ok(u.stats.some(([k, v]) => k === 'Volgende' && v === 'brons bij 150'), 'de uitslag noemt de volgende trede');
  const goed = { ...createRun(), score: 700, wheelieM: 50, hops: 2, stoppies: 1 };
  const g = S.resultOf(goed, 'goud', { best: 400 });
  ok(g.telt && g.kind === 'pass' && g.title === 'KONING VAN DE FIETSRONDE', 'goud heeft een eigen titel');
  ok(g.stats.some(([k]) => k === 'Record') && !g.stats.some(([k]) => k === 'Volgende'), 'nieuw record, geen volgende trede na goud');
  ok(!S.resultOf(goed, 'goud', { best: 900 }).stats.some(([k]) => k === 'Record'), 'geen record als het oude beter is');
  ok(S.thresholds('standaard').join() === [MEDAL_AT.brons, MEDAL_AT.zilver, MEDAL_AT.goud].join(), 'de thresholds zijn die van de regels');
  ok(S.thresholds('ontspannen')[0] < MEDAL_AT.brons && S.thresholds('uitdagend')[0] > MEDAL_AT.brons, 'de thresholds schuiven met de stand');
}
{
  const spec = K.startkaartSpec('skatefiets');
  ok(spec && spec.title === 'Fietsronde' && /BACKSPACE|Backspace/.test(spec.bodyHtml), 'de fietsronde heeft een startkaart met de stoptoets');
  ok(K.STARTKAART_EXTRA.skatefiets.medailles.join() === ['150 punten', '350 punten', '650 punten'].join() && MEDAL_AT.brons === 150 && MEDAL_AT.zilver === 350 && MEDAL_AT.goud === 650, 'de kaart noemt de echte thresholds');
  ok(medailleTeksten('skatefiets', 'ontspannen')[0] === `${S.thresholds('ontspannen')[0]} punten`, 'de kaart schaalt met de stand zoals het spel');
  ok(!('skatefiets' in K.STARTKAART), 'de activiteitentabel blijft één-op-één met activities.js');
  const live = lees('skatefiets.js');
  ok(/stopPressed\(w\.input\)/.test(live), 'Backspace stopt de ronde (stopconventie)');
  ok(/simHudTik\(0, skateBikeHudModel/.test(live) && /simHudTik\(0, null\)/.test(live), 'de strook gaat aan en weer uit');
  ok(/toonStartkaart\(w, 'skatefiets'/.test(live), 'de ronde opent met de startkaart');
  ok(/if \(u\.telt\) \{[^\n]*\n[^\n]*\n\s*recordStat\(w, 'skatefietsRuns'\)/.test(live), 'alleen een ronde met punten telt mee');
}
console.log(bad ? `skatefiets_test: ${bad} van ${n} mislukt` : `skatefiets_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);

