// P28 (B6, B7): twee gaten in het softlockvangnet: rondlopen bij een onbereikbaar doel en een bezigheid die achter een menu doortelt.
//   node scripts/softlock_gaten_test.mjs
import { readFileSync } from 'node:fs';
import { nieuwStall, stepStall, ACTIVITY_MAX_S, NEAR_ASK_S, NEAR_RING_M, STALL_MOVE_M, SOFTLOCK_TEXT } from '../game/js/softlock.js';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };

// B6: de speler loopt steeds 30 m heen en weer (de stilstandsteller begint telkens opnieuw) op 100 m van een doel dat hij niet bereikt
{
  const st = nieuwStall(); let t = 0, vuur = null, x = 0;
  for (let s = 0; s < 4000 && !vuur; s++) {
    x = (s % 20) < 10 ? x + 3 : x - 3;                       // 30 m heen, 30 m terug
    const r = stepStall(st, 1, { key: 'M12', x, y: 0, busy: false, narrative: false, activity: false, input: true, nearRing: true });
    t++; if (r.fire) vuur = { fire: r.fire, via: r.via, t };
  }
  ok(vuur && vuur.via === 'near' && vuur.t >= NEAR_ASK_S && vuur.t <= NEAR_ASK_S + 2, 'rondlopen bij het doel: na NEAR_ASK_S een ingreep (de gewone ladder: de vraag eerst)', vuur);
  const zonder = nieuwStall(); let f = null;
  for (let s = 0; s < 4000 && !f; s++) { const xx = (s % 20) < 10 ? s % 20 * 3 : (20 - s % 20) * 3; const r = stepStall(zonder, 1, { key: 'M12', x: xx, y: 0, busy: false, narrative: false, activity: false, input: true, nearRing: false }); if (r.fire) f = r.fire; }
  ok(f === null, 'zonder de tweede teller bouwt rondlopen nooit stilstand op (het gat)', f);
  const weg = nieuwStall(); let w2 = null;
  for (let s = 0; s < 1000; s++) { const r = stepStall(weg, 1, { key: 'M12', x: (s % 20) * 3, y: 0, busy: false, activity: false, input: true, nearRing: s % 400 < 200 }); if (r.via === 'near') w2 = s; }
  ok(w2 === null, 'verlaat de speler de ring tussendoor, dan begint de teller opnieuw');
  const idle = nieuwStall(); let i2 = null;
  for (let s = 0; s < 3000 && !i2; s++) { const r = stepStall(idle, 1, { key: 'M12', x: (s % 20) * 3, y: 0, busy: false, activity: false, input: false, nearRing: true }); if (r.via === 'near') i2 = s; }
  ok(i2 === null, 'AFK bij het doel telt niet (geen invoer)');
  const nieuwe = nieuwStall(); stepStall(nieuwe, 1, { key: 'A', x: 0, y: 0, input: true, nearRing: true }); nieuwe.near = 200;
  stepStall(nieuwe, 1, { key: 'B', x: 0, y: 0, input: true, nearRing: true });
  ok(nieuwe.near <= 1, 'een nieuwe stap zet de tweede teller terug');
  ok(NEAR_RING_M > 60 && NEAR_RING_M <= 300 && NEAR_ASK_S >= 180 && STALL_MOVE_M === 12, 'de grenzen zijn redelijk');
}
// B7: een missie in Samen spelen terwijl de speler in het menu of de kaart zit (de wereld loopt door) telt niet door naar de kwartiergrens
{
  const st = nieuwStall(); let vuur = null;
  for (let s = 0; s < ACTIVITY_MAX_S * 2 && !vuur; s++) { const r = stepStall(st, 1, { key: 'M3', x: 5, y: 5, busy: true, activity: true, input: false, paused: true }); if (r.fire) vuur = r.fire; }
  ok(vuur === null, 'twee kwartier achter een menu: de bezigheid wordt niet gestopt', vuur);
  const echt = nieuwStall(); let f = null, t = 0;
  for (let s = 0; s < ACTIVITY_MAX_S + 20 && !f; s++) { t++; const r = stepStall(echt, 1, { key: 'M3', x: 5, y: 5, busy: true, activity: true, input: true, paused: false }); if (r.fire) f = r.fire; }
  ok(f === 'unblock-narrative' && t >= ACTIVITY_MAX_S, 'een echt vastgelopen bezigheid wordt na een kwartier nog steeds gestopt', { f, t });
  const half = nieuwStall(); let g2 = null;
  for (let s = 0; s < ACTIVITY_MAX_S + 300 && !g2; s++) { const r = stepStall(half, 1, { key: 'M3', x: 5, y: 5, busy: true, activity: true, input: true, paused: s >= 600 && s < 700 }); if (r.fire) g2 = s; }
  ok(g2 !== null && g2 >= ACTIVITY_MAX_S + 90, 'de pauze telt niet mee, de teller blijft staan en loopt daarna door', g2);
}
ok(/activityStopped/.test(readFileSync(new URL('../game/js/softlock.js', import.meta.url), 'utf8')) && SOFTLOCK_TEXT.activityStopped.length > 20, 'een bezigheid zonder missie krijgt een melding bij het stoppen');
const story = readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
ok(/SOFTLOCK_TEXT\.activityStopped/.test(story) && /paused: !!w\.paused \|\| !!w\.uiPaused/.test(story) && /nearRing: nearRing && !busy && input/.test(story), 'story.js voert paused, nearRing en de melding in');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
