// Elke zender is een echte zender (G44, #1499, besluit eigenaar 11-12): muziek, een verzonnen dj, satirische reclame in de toon van de
// zender en nieuws, ook nieuws over wat de speler net deed. node scripts/radiozenders_test.mjs
import { CHANNELS, programmeFor } from '../game/js/radiochannels.js';
import { createFlow, noteRecords, planBreak, noteDynamicNews, profileOf } from '../game/js/radioflow.js';
import { TONE_BY_PROFILE, FIRMS } from '../game/js/radiospotsdata.js';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };
const rng = (() => { let s = 11; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

for (const c of CHANNELS) {
  // een dj met een naam, en praat in elk programma van de dag
  ok(typeof c.dj === 'string' && c.dj.length > 1, 'de zender heeft een dj', c.id);
  for (const h of [1, 8, 13, 19, 23]) {
    const p = programmeFor(c, h);
    ok(p && Array.isArray(p.talk) && p.talk.length > 0, 'elk programma heeft praatpauzes', c.id + ' ' + h);
  }
  // drie speluren luisteren: pauzes na elke 3 nummers (~3,5 min)
  const flow = createFlow();
  const got = { news: 0, spot: 0 };
  const firms = new Set();
  let wrongTone = 0;
  const tones = TONE_BY_PROFILE[profileOf(c.id)] || TONE_BY_PROFILE.stad;
  for (let t = 0; t < 3 * 3600; t += 210) {
    noteRecords(flow, 3);
    const b = planBreak(flow, { now: t, channel: c.id }, rng);
    if (!b) continue;
    got[b.kind]++;
    if (b.kind === 'spot') { firms.add(b.spot.firm); if (!tones.includes(b.spot.tone)) wrongTone++; ok(!!FIRMS[b.spot.firm], 'de spot is van een bedrijf uit de wereld', b.spot.firm); }
  }
  ok(got.news >= 15, 'drie uur: genoeg nieuwsbulletins', c.id + ' ' + got.news);
  ok(got.spot >= 8, 'drie uur: genoeg reclame', c.id + ' ' + got.spot);
  ok(firms.size >= 4, 'afwisselende adverteerders', c.id + ' ' + firms.size);
  ok(wrongTone === 0, 'reclame in de toon van de zender', c.id);
  // wat de speler deed, komt op deze zender in het volgende bulletin
  const f2 = createFlow();
  for (let t = 0; t < 600; t += 210) { noteRecords(f2, 3); planBreak(f2, { now: t, channel: c.id }, rng); }
  noteDynamicNews(f2, { id: 'echo-test-' + c.id, text: 'Iemand heeft iets gedaan wat op de radio hoort.' }, 700);
  let heard = false;
  for (let t = 700; t < 1100 && !heard; t += 30) {
    noteRecords(f2, 1);
    const b = planBreak(f2, { now: t, channel: c.id }, rng);
    if (b && b.kind === 'news' && b.news.items.some((i) => i.cat === 'jij')) heard = true;
  }
  ok(heard, 'nieuws over de speler binnen een paar minuten op de zender', c.id);
}

console.log(fails ? `radiozenders_test: ${fails} van ${n} FOUT` : `radiozenders_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
