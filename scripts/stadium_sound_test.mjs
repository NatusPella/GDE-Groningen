// Test voor het stadiongeluid (29-11): elk voetbalevent (aftrap, doelpunt, paal, overtreding, fluit, einde, ...) triggert een geluid, de stemlimiet houdt,
// het gezoem groeit met de spanning en wordt gedempt buiten het stadion, en stadiumlive.js zet de klanken en de reactie echt in de rij van de wereld.
//   node scripts/stadium_sound_test.mjs
import * as M from '../game/js/sfx/stadiumsound.js';
import * as L from '../game/js/stadiumlive.js';
import { auditBank, auditVoices, auditKeys } from './audio_stadium_audit.mjs';

let failed = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.log('FAIL ' + m); } };

// 1. elk wedstrijdevent heeft een geluid (op een gevuld stadion; wissel en blessure mogen stil zijn op een leeg stadion)
for (const t of M.MATCH_EVENTS) {
  ok(M.hasSound(t, 0.9), `${t}: geluid in een vol stadion`);
  if (!M.SILENT_OK.has(t)) ok(M.hasSound(t, 0), `${t}: ook zonder publiek een geluid (fluit, bal of voet)`);
}
for (const must of ['aftrap', 'goal', 'paal', 'overtreding', 'fluit', 'einde', 'hervat', 'schop', 'redding']) ok(M.MATCH_EVENTS.includes(must), `${must} staat in de lijst`);
const keysOf = (ev, ctx) => M.cuesFor(ev, ctx).map((c) => c.key);
ok(keysOf({ type: 'goal' }, { fill: 0.9, home: true }).includes('stadion_juich'), 'doelpunt thuis: gejuich');
ok(!keysOf({ type: 'goal' }, { fill: 0.9, home: false }).includes('stadion_juich') && keysOf({ type: 'goal' }, { fill: 0.9, home: false }).includes('stadion_ooh'), 'doelpunt tegen: geen gejuich, wel teleurstelling');
ok(keysOf({ type: 'goal' }, { fill: 0.9, home: true, leadHome: 2 }).includes('stadion_golf'), 'de golf bij 2 voorsprong');
ok(!keysOf({ type: 'goal' }, { fill: 0.9, home: true, leadHome: 1 }).includes('stadion_golf'), 'geen golf bij 1 voorsprong');
ok(keysOf({ type: 'paal' }, { fill: 0.9 }).includes('stadion_ooh') && keysOf({ type: 'paal' }, { fill: 0.9 }).includes('stadion_paal'), 'paal: metaal en oooh');
ok(keysOf({ type: 'overtreding' }, { fill: 0.9 }).includes('stadion_boe') && keysOf({ type: 'overtreding' }, { fill: 0.9 }).includes('stadion_fluit_overtreding'), 'overtreding: fluit en boe');
ok(keysOf({ type: 'schop', soort: 'schot', sterkte: 0.9 }, { fill: 0 })[0] === 'stadion_trap_hard' && keysOf({ type: 'schop', soort: 'pass', sterkte: 0.4 }, { fill: 0 })[0] === 'stadion_trap_zacht', 'harde en zachte trap');
ok(keysOf({ type: 'einde' }, { fill: 0.9 })[0] === 'stadion_fluit_drie' && keysOf({ type: 'aftrap' }, { fill: 0.9 })[0] === 'stadion_fluit_lang', 'lang bij aftrap en drie keer bij het einde');
ok(keysOf({ type: 'hervat' }, {})[0] === 'stadion_fluit_kort', 'kort fluitje bij een hervatting');
ok(M.cuesFor({ type: 'goal' }, { fill: 0.9, home: true, vol: 0 }).every((c) => c.gain === 0), 'het effectvolume van de speler dempt alles');
ok(M.cuesFor({ type: 'goal' }, { fill: 0.9, home: true, leadHome: 2 }).length <= M.LIMITS.perEvent, 'hooguit vier klanken per gebeurtenis');
ok(M.cuesFor({ type: 'onbekend' }, {}).length === 0 && M.cuesFor(null, {}).length === 0, 'een onbekend event of null geeft niets en gooit niet');
ok(!keysOf({ type: 'aftrap' }, { fill: 0.05 }).includes('stadion_trommel'), 'op een leeg stadion geen trommel');

// 2. de bank, de lusstem en de stemlimiet
const bank = auditBank(), voices = auditVoices(), keys = auditKeys();
ok(bank.fouten.length === 0, 'bank: ' + bank.fouten.join('; '));
ok(voices.fouten.length === 0, 'stemmen: ' + voices.fouten.join('; '));
ok(keys.fouten.length === 0, 'sleutels: ' + keys.fouten.join('; '));
ok(bank.aantal >= 30, `minstens 30 stadiongeluiden (${bank.aantal})`);
const lim = M.makeVoiceLimiter();
ok(M.admit(lim, 'stadion_juich', 0) && M.admit(lim, 'stadion_boe', 0.2), 'twee publieksstemmen mogen');
ok(!M.admit(lim, 'stadion_klap', 0.4), 'een derde publieksstem niet');
ok(!M.admit(lim, 'stadion_boe', 0.25), 'dezelfde klank binnen de afkoeltijd niet');
ok(M.admit(lim, 'stadion_klap', 5), 'wel als de eerste uitgeklonken zijn');

// 3. het gezoem groeit met de spanning en is buiten gedempt
const calm = M.bedLevel({ fill: 0.9, tension: 0 }), tense = M.bedLevel({ fill: 0.9, tension: 1 });
ok(tense > calm && tense <= 1, `meer spanning is luider (${calm} < ${tense})`);
ok(M.bedLevel({ fill: 0 }) === 0 && M.bedLevel({ fill: 0.01 }) === 0 && M.bedLevel({ fill: 0.1 }) < calm, 'leeg stadion stil, bijna leeg zacht');
ok(M.bedLevel({ fill: 0.9, tension: 0.3, sinceGoal: 3 }) > M.bedLevel({ fill: 0.9, tension: 0.3, sinceGoal: 20 }), 'een doelpunt geeft een piek');
const tens = (klok, helft, score) => M.tensionOfSim({ klok, duurHelft: 45, helft, score });
ok(tens(5, 2, [1, 1]) > tens(40, 1, [0, 0]) && tens(5, 2, [3, 0]) < tens(5, 2, [1, 1]), 'de laatste minuten bij gelijke stand zijn het spannendst');
ok(M.tensionOfSim(null) === 0, 'zonder sim geen spanning');
let prev = Infinity, mono = true;
for (const d of [10, 52, 55, 80, 150, 300, 500, 650, 800]) { const m = M.outsideMix(d); if (m.level > prev + 1e-9) mono = false; prev = m.level; }
ok(mono && M.outsideMix(10).level === 1 && M.outsideMix(800).level === 0, 'afstandsdemping loopt af van 1 tot 0');
ok(M.outsideMix(80).lp < 5000 && M.outsideMix(80).level < 0.4, 'buiten dempt de gevel de hoge tonen en het niveau');
ok(M.outsideMix(80, { indoors: true }).level < M.outsideMix(80).level && M.outsideMix(80, { closed: true }).level < M.outsideMix(80).level, 'in een gebouw of voertuig nog zachter');
ok(M.bedTarget(1, M.outsideMix(10)) <= M.BED_PEAK && M.bedTarget(1, M.outsideMix(10)) > 0, 'het doelniveau blijft onder de top van de omgevingsbus');
ok(M.stepInterval(2) === Infinity && M.stepInterval(7) < M.stepInterval(4.5) && M.stepInterval(10) >= 0.22, 'voetstappen: sneller rennen is vaker een stap, wandelen is stil');

// 4. stadiumlive: events zetten klanken in de rij van de wereld en sturen de reactie
L.resetLive();
const world = { audioEvents: [], dayNight: { hour: 19, night: 0.1 }, calendar: { day: 2 }, voetbalGame: null };
const sim = { score: [0, 0], klok: 40, duurHelft: 45, helft: 1, fase: 'spel', bal: { x: 3, y: -10 }, mensen: [{ ctl: 0 }], spelers: [{ speed: 6.5, x: 1, y: 2 }], teams: [{ kort: 'A' }, { kort: 'B' }] };
world.voetbalGame = { sim, career: null };
L.stadiumTick(world, 0.1);
ok(L.live.inMatch && L.live.occ.kind === 'oefen', 'vrij spel in de Euroborg is een oefenwedstrijd');
world.voetbalGame.career = { match: { kind: 'league', division: 'kroon', rank: 2 } };
L.stadiumTick(world, 0.1);
ok(L.live.occ.kind === 'wedstrijd' && L.live.occ.fill >= 0.8, 'een competitiewedstrijd vult het stadion');
for (let i = 0; i < 20; i++) L.stadiumTick(world, 0.1);
ok(world.audioEvents.some((e) => /^stadion_stap_gras_/.test(e.name)), 'een sprint geeft voetstappen op gras');
const spel = (t, extra = {}) => { world.audioEvents.length = 0; const c = L.stadiumEvent(world, { type: t, ...extra }, sim); L.stadiumTick(world, 0.1); return c; };
for (const [t, extra] of [['aftrap', {}], ['goal', { team: 0 }], ['paal', {}], ['lat', {}], ['overtreding', {}], ['fluit', { helft: 1 }], ['einde', { winnaar: 0 }], ['hervat', {}], ['schop', { soort: 'schot', sterkte: 0.9 }], ['redding', {}], ['kaart', { kleur: 'rood' }], ['tackle', {}]]) {
  L.live.lim = M.makeVoiceLimiter(); L.live.pending.length = 0;
  const c = spel(t, extra);
  ok(c.length > 0 && (world.audioEvents.length > 0 || L.live.pending.length > 0), `${t}: de wereld krijgt een klank in de rij (${world.audioEvents.map((e) => e.name).join(',')})`);
  ok(world.audioEvents.every((e) => e.kind === 'fx' && Number.isFinite(e.x) && Number.isFinite(e.y)), `${t}: klanken hebben een plek`);
}
// een doelpunt: de reactie start en het gejuich komt (een deel uitgesteld: toeter en trommel)
L.live.lim = M.makeVoiceLimiter(); L.live.pending.length = 0; world.audioEvents.length = 0; sim.score = [2, 0];
L.stadiumEvent(world, { type: 'goal', team: 0 }, sim);
ok(L.live.reaction.goalSide === 0 && L.live.reaction.waveAt > L.live.now, 'doelpunt: de reactie en de golf (2 voorsprong) zijn gepland');
ok(world.audioEvents.some((e) => e.name === 'stadion_juich_0'), 'doelpunt: gejuich meteen');
ok(L.live.pending.length > 0, 'doelpunt: toeter, trommel en golfgeluid volgen later');
for (let i = 0; i < 60; i++) L.stadiumTick(world, 0.1);
ok(world.audioEvents.some((e) => /stadion_toeter|stadion_trommel/.test(e.name)), 'de uitgestelde klanken klinken');
// op een sportpark en zonder wereld gebeurt er niets
const n0 = world.audioEvents.length;
L.stadiumEvent({ audioEvents: [], voetbalGame: { sim, career: { site: { x: 1, y: 2 } } } }, { type: 'goal', team: 0 }, sim);
ok(world.audioEvents.length === n0, 'op een sportpark geen stadionpubliek');
ok(L.stadiumEvent(null, { type: 'aftrap' }, sim).length >= 0, 'zonder wereld geen fout');
ok(L.stadiumEvent(world, null, sim).length === 0, 'zonder event geen klank');
// het gezoem volgt de gelegenheid en de plek
const bed = L.stadiumBed(1804, 1458, {}), buiten = L.stadiumBed(1804 + 120, 1458, {}), ver = L.stadiumBed(1804 + 900, 1458, {});
ok(bed.target > buiten.target && buiten.target > 0 && ver.target === 0, `gezoem: in de kom ${bed.target} > buiten ${buiten.target} > ver ${ver.target}`);
ok(buiten.lp < bed.lp, 'buiten klinkt het dof');
world.voetbalGame = null; world.dayNight.hour = 3; L.stadiumTick(world, 0.1);
ok(L.stadiumBed(1804, 1458, {}).target === 0, 's nachts is het stadion stil');
world.dayNight.hour = 18.8; world.calendar.day = 2; L.stadiumTick(world, 0.1);
ok(L.live.occ.kind === 'wedstrijddag' && L.stadiumBed(1804 + 100, 1458, {}).target > 0, 'op een thuiswedstrijddag hoor je het stadion van buiten');
world.calendar.day = 3; world.dayNight.hour = 12; L.stadiumTick(world, 0.1);
ok(L.stadiumBed(1804 + 100, 1458, {}).target === 0, 'op een lege dag niet');

console.log(failed ? `stadium_sound_test: ${failed} van ${n} gefaald` : `stadium_sound_test: alles goed (${n} controles)`);
process.exit(failed ? 1 : 0);
