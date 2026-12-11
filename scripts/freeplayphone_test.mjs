// De ene wachtrij voor telefoontjes en appjes in vrij spel (game/js/freeplayphone.js, G41, besluit eigenaar 11-12): af en toe (hooguit
// eens per paar minuten) en nooit tijdens actie (wanted, achtervolging, minigame, missie-climax, hard rijden). Puur, plus de bedrading
// in phonefeed.js en de bronnen die bij de handeling horen (direct).
//   node scripts/freeplayphone_test.mjs
import fs from 'node:fs';
import {
  FREEPLAY_GAP_S, CALM_S, FAST_MS, MAX_WAIT_S, MAX_QUEUE, isFreeplayItem, actionReason, createFreeplayQueue, offerFreeplay, stepFreeplay, freeplayWait,
} from '../game/js/freeplayphone.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; process.exitCode = 1; console.log('FAIL', name, info === '' ? '' : `(${info})`); } };

// --- de besluitgetallen
ok(FREEPLAY_GAP_S >= 120 && FREEPLAY_GAP_S <= 300, 'hooguit eens per paar minuten', FREEPLAY_GAP_S);
ok(CALM_S >= 5 && CALM_S <= 15, 'na actie eerst even rust', CALM_S);
ok(FAST_MS * 3.6 >= 50 && FAST_MS * 3.6 <= 90, 'hoge snelheid ligt tussen 50 en 90 km/h', FAST_MS * 3.6);
ok(MAX_WAIT_S >= FREEPLAY_GAP_S * 3, 'een wachtend appje overleeft een paar beurten');

// --- wat in de rij hoort
ok(isFreeplayItem({ from: 'Kiekdoar', text: 'x' }) && isFreeplayItem({ from: 'Henk', lines: [{ text: 'x' }] }), 'nieuws en telefoontjes van vrij spel');
ok(!isFreeplayItem({ text: 'x', story: true }) && !isFreeplayItem({ text: 'x', direct: true }) && !isFreeplayItem(null), 'verhaal en de handeling zelf niet');

// --- actie
ok(actionReason({}) === '', 'rustig');
ok(actionReason({ wanted: 2 }) === 'wanted', 'sterren (achtervolging door de politie)');
ok(actionReason({ busy: true, busyWhy: 'mission' }) === 'mission', 'een missie, ook de climax');
ok(actionReason({ busy: true, busyWhy: 'activityGame' }) === 'activityGame' && actionReason({ busy: true, busyWhy: 'sideJob' }) === 'sideJob', 'minigame en bijbaan');
ok(actionReason({ speed: FAST_MS + 1 }) === 'snel' && actionReason({ speed: -(FAST_MS + 1) }) === 'snel', 'hard rijden, ook achteruit');
ok(actionReason({ speed: FAST_MS - 1 }) === '', 'rustig rijden mag');
ok(actionReason({ paused: true }) === 'pauze' && actionReason({ cinematic: true }) === 'film' && actionReason({ respawn: true }) === 'respawn', 'pauze, film en respawn');

// --- de rij: eens per paar minuten
{
  const q = createFreeplayQueue();
  let t = 0;
  const run = (secs, reason = '') => { const out = []; for (let k = 0; k < secs * 10; k++) { t += 0.1; const r = stepFreeplay(q, 0.1, t, reason); if (r.release) out.push({ t, ...r.release }); } return out; };
  offerFreeplay(q, { text: 'a' }, 'note', t);
  offerFreeplay(q, { text: 'b' }, 'note', t);
  offerFreeplay(q, { from: 'Henk', lines: [{ text: 'c' }] }, 'call', t);
  const eerst = run(CALM_S + 1);
  ok(eerst.length === 1 && eerst[0].item.text === 'a', 'na de rust komt de eerste binnen', eerst.length);
  const daarna = run(FREEPLAY_GAP_S - 2);
  ok(daarna.length === 0, 'de volgende niet binnen de pauze', daarna.length);
  const tweede = run(4);
  ok(tweede.length === 1 && tweede[0].item.text === 'b', 'na de pauze de volgende');
  ok(freeplayWait(q, t) > FREEPLAY_GAP_S - 5, 'de rest wacht weer een paar minuten');
  // actie houdt de rij vast, en na de actie eerst de rust
  const tijdensActie = run(FREEPLAY_GAP_S + 30, 'wanted');
  ok(tijdensActie.length === 0, 'nooit tijdens actie');
  const naActie = run(CALM_S - 1);
  ok(naActie.length === 0, 'niet meteen na de actie');
  const rust = run(2);
  ok(rust.length === 1 && rust[0].kind === 'call', 'na de rust het telefoontje');
  // in een kwartier vrij spel nooit meer dan het kwartier toelaat
  for (let k = 0; k < 20; k++) offerFreeplay(q, { text: 'x' + k, key: 'x' + k }, 'note', t);
  const kwartier = run(900);
  ok(kwartier.length <= Math.ceil(900 / FREEPLAY_GAP_S) + 1, 'een kwartier: hooguit een handvol', kwartier.length);
  for (let k = 1; k < kwartier.length; k++) ok(kwartier[k].t - kwartier[k - 1].t >= FREEPLAY_GAP_S - 0.2, 'elke twee minstens de pauze uit elkaar');
}
// dubbel, vol en te oud: niets verloren (phonefeed.js zet het in de berichten)
{
  const q = createFreeplayQueue();
  offerFreeplay(q, { text: 'zelfde', key: 'k' }, 'note', 0);
  offerFreeplay(q, { text: 'nieuwer', key: 'k' }, 'note', 1);
  ok(q.items.length === 1 && q.items[0].item.text === 'nieuwer', 'dezelfde sleutel: het nieuwste wacht');
  let weg = [];
  for (let k = 0; k < MAX_QUEUE + 3; k++) weg = weg.concat(offerFreeplay(q, { text: 't' + k }, 'note', 2));
  ok(q.items.length === MAX_QUEUE && weg.length === 4, 'de rij heeft een bovengrens; het oudste valt eruit', weg.length);
  const r = stepFreeplay(q, 0.1, MAX_WAIT_S + 10, 'wanted');
  ok(r.expired.length === MAX_QUEUE && !q.items.length && !r.release, 'te oud: uit de rij, naar de berichten');
}

// --- bedrading
const read = (p) => fs.readFileSync(new URL(`../game/js/${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const pf = read('phonefeed.js');
ok(/from '\.\/freeplayphone\.js'/.test(pf), 'phonefeed.js gebruikt de ene rij');
ok(/if \(isFreeplayItem\(n\)\) \{/.test(pf) && /offerFreeplay\(freeplay, n, 'note', w\.time\)/.test(pf), 'appjes van vrij spel gaan via de rij');
ok(/if \(isFreeplayItem\(spec\)\) \{ for \(const d of offerFreeplay\(freeplay, c, 'call', w\.time\)\)/.test(pf), 'telefoontjes van vrij spel ook');
ok(/updateFreeplay\(dt, w\);\n\s+if \(!w\.paused\) updateCall/.test(pf), 'de rij tikt elke frame vóór de gesprekken');
ok(/function dropFreeplay/.test(pf) && /remember\(w,/.test(pf.slice(pf.indexOf('function dropFreeplay'))), 'wat de rij laat vallen, staat in de berichten');
ok(/direct: true/.test(read('missiongates.js')) && /direct: true/.test(read('pg_koe.js')) && /ACCIDENT_LINES[^\n]*direct: true/.test(read('sidejobs.js')), 'de eis bij de start, het minigamegesprek en de baas bij een aanrijding gaan direct');
ok(/story: true/.test(read('story.js')), 'verhaalteksten blijven verhaal');

console.log(`freeplayphone_test: ${n - fails}/${n}`);
