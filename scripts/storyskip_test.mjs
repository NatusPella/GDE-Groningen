// Missie of stap overslaan bij een soft lock (29-11): de pure regels van storyskip.js en een simulatie over de echte
// stappenlijst: elke stap afzonderlijk overslaan en de rest doorlopen zonder blokkade. node scripts/storyskip_test.mjs
import fs from 'node:fs';
import { STEPS, nextStoryStep, missionIndexOf } from '../game/js/storyarc.js';
import { milestoneFlagsFor } from '../game/js/storymilestones.js';
import {
  stepNoSkip, NO_SKIP_GOALS, skipPay, skipEarned, skipBlockers, skipExplain, simulateSkip, stepFlags,
  SKIP_FAILS, SKIP_GATED_S, SKIP_STUCK_S, SKIP_RELAXED_S, SKIP_PAY_SHARE,
} from '../game/js/storyskip.js';
import { coopStoryHost } from './storyskip_coop.mjs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// --- wanneer: verdiend, nooit te vroeg ---
ok(!skipEarned({}), 'een verse stap is niet over te slaan');
ok(!skipEarned({ idleFor: SKIP_STUCK_S }), 'precies vijf minuten is nog niet genoeg');
ok(skipEarned({ idleFor: SKIP_STUCK_S + 1 }), 'na vijf minuten wel');
ok(skipEarned({ fails: SKIP_FAILS }), 'na een mislukte poging wel');
ok(!skipEarned({ gatedFor: SKIP_GATED_S - 1 }) && skipEarned({ gatedFor: SKIP_GATED_S + 1 }), 'een eis die blijft hangen: na 90 s');
ok(!skipEarned({ gatedFor: -1 }), 'geen eis is geen reden');
ok(!skipEarned({ idleFor: SKIP_RELAXED_S - 1, relaxed: true }) && skipEarned({ idleFor: SKIP_RELAXED_S + 1, relaxed: true }), 'Ontspannen en Verhaalmodus: na een minuut');
ok(SKIP_RELAXED_S < SKIP_STUCK_S, 'Ontspannen is sneller dan standaard');

// --- wat: uitbetaling en uitleg ---
ok(SKIP_PAY_SHARE === 0.5, 'de helft van de beloning');
ok(skipPay(550) === 275 && skipPay(600) === 300 && skipPay(1300) === 650, 'de helft op 5 euro', `${skipPay(550)} ${skipPay(1300)}`);
ok(skipPay(550, true) === 0, 'een al gewonnen missie betaalt niets (geen beloning dubbel)');
ok(skipPay(0) === 0 && skipPay(undefined) === 0 && skipPay(-50) === 0, 'geen negatieve of ontbrekende beloning');
const m1 = STEPS.find((s) => s.kind === 'mission');
const ex = skipExplain(m1, { pay: 275 });
ok(/Missie overslaan/.test(ex.titel) && ex.mist.some((t) => /€275/.test(t)) && ex.mist.some((t) => /rangmoment|medaille/.test(t)) && ex.blijft.length >= 1, 'de bevestiging zegt wat je mist en wat blijft');
ok(/Alle opdrachten/.test(ex.tekst), 'de bevestiging zegt dat de missie later te spelen is');
const ac = STEPS.find((s) => s.kind === 'activity' && !stepNoSkip(s));
ok(/Stap overslaan/.test(skipExplain(ac).titel), 'een activiteit heet een stap');

// --- wat nooit kan ---
const noSkip = STEPS.filter(stepNoSkip);
ok(noSkip.length >= 3, 'er zijn onoverslaanbare stappen (opening, afscheid, slotbeeld)', noSkip.map((s) => s.id).join());
ok(noSkip.every((s) => s.kind === 'activity' && (s.noSkip === true || NO_SKIP_GOALS.includes(s.goal.type))), 'alleen de aangewezen stappen');
ok(STEPS.filter((s) => s.kind === 'mission').every((s) => !stepNoSkip(s)), 'geen enkele missie is onoverslaanbaar (anders zit een speler vast)');
ok(stepNoSkip(STEPS[0]) && STEPS[0].goal.type === 'opening', 'de opening kan niet worden overgeslagen');
ok(stepNoSkip(STEPS[STEPS.length - 1]), 'het slotbeeld (laatste stap) kan niet worden overgeslagen');
ok(stepNoSkip({ id: 'x', kind: 'activity', noSkip: true, goal: { type: 'reis' } }), 'een stap met data noSkip wordt geweigerd');
ok(skipBlockers(STEPS[0]).length > 0, 'noSkip geeft een reden');
ok(skipBlockers(m1, { cinematic: true }).length === 1, 'niet tijdens een film');
ok(skipBlockers(m1, { clientInHostMission: true }).length === 1, 'een gast in de missie van de gastheer stapt eerst uit');
ok(skipBlockers(m1, {}).length === 0, 'een gewone missie mag');
ok(skipBlockers(null, {}).length > 0 && skipBlockers({ end: 'kop' }, {}).length > 0, 'geen stap, geen overslag');

// --- de simulatie over alle stappen ---
const input = { steps: STEPS, nextStep: nextStoryStep, missionIndexOf, milestoneFlagsFor };
let skippable = 0, refused = 0;
const bad = [];
for (const s of STEPS) {
  const r = simulateSkip(input, s.id);
  if (r.noSkip) { refused++; continue; }
  skippable++;
  if (!r.ok) bad.push(`${s.id}: ${r.problems.join('; ')}`);
}
ok(bad.length === 0, 'elke stap afzonderlijk overslaan laat het verhaal doorlopen tot de finale', bad.slice(0, 5).join(' | '));
ok(skippable + refused === STEPS.length && skippable >= 90, 'de simulatie dekt de hele lijst', `${skippable}+${refused}/${STEPS.length}`);
for (const s of STEPS.filter((x) => x.unlocks)) {
  const r = simulateSkip(input, s.id);
  ok(r.noSkip || r.flags.includes(s.unlocks), `${s.id}: vlag ${s.unlocks} staat na de overslag`);
}
ok(stepFlags({ id: 'x', unlocks: 'a' }, () => ['b']).join() === 'a,b', 'stepFlags: unlocks en mijlpalen');
{
  // alles overslaan wat mag, de rest gewoon doen: de keten bereikt de finale
  const done = new Set(), passed = new Set();
  let guard = 0, last = null;
  for (;;) {
    const nx = nextStoryStep((id) => done.has(id), (m) => passed.has(m), null);
    if (!nx || nx.finale || nx.end || guard++ > 300) { last = nx; break; }
    done.add(nx.id);
    if (nx.kind === 'mission' && missionIndexOf(nx.mission) >= 0) passed.add(missionIndexOf(nx.mission));
  }
  ok(guard <= STEPS.length && last && last.finale, 'de wandeling bereikt de finale', String(guard));
}

// --- saves en Samen spelen ---
const src = read('game/js/story.js');
ok(/skipped: \[\.\.\.state\.skipped\]/.test(src) && /state\.skipped = new Set\(ids\(d\.skipped\)\)/.test(src), 'story.js bewaart en laadt skipped (bestaande opslag, geen nieuw veld)');
ok(/skip: \(force\) => skipCurrent\(\{ force: !!force, confirmed: true \}\)/.test(src), 'de testkoppeling slaat expliciet over; de speler altijd met bevestiging');
ok(/if \(!force && !confirmed\) return false/.test(src), 'zonder bevestiging slaat skipCurrent niet over');
ok(/cancelActiveMission\(world\)/.test(src) && !/failActiveMission\(world, 'Missie overgeslagen'/.test(src), 'een lopende missie wordt gestopt, niet mislukt');
const menu = read('game/js/pausemenu.js');
ok(/toonBevestiging\(\{\s*titel: plan\.titel/.test(menu) && /skipCurrent\(\{ confirmed: true \}\)/.test(menu), 'het menu vraagt eerst een bevestiging');
ok(/Vastgelopen\? Sla deze missie over/.test(menu), 'Overzicht heeft Vastgelopen? Sla deze missie over');
// kwaliteitsronde 0.70 (S6): tijd in een activiteit telt niet als vastzitten, en de knop bij de herinnering alleen bij echte stilstand
{
  const st = read('game/js/story.js');
  ok(st.includes('if (playerBusy(w, ACTIVITY_BUSY).busy) rt.enteredAt += dt;'), 'tijd in een bijbaan, wedstrijd of minigame telt niet voor de herinnering en de overslag');
  ok(/const show = rt\.skipUntil > world\.time[^\n]*!playerBusy\(world, ACTIVITY_BUSY\)\.busy/.test(st), 'de overslagknop staat niet over een lopende activiteit');
  ok(st.includes("k === 0 && stall.t >= REMIND_SKIP_STALL_S) rt.skipUntil"), 'de herinnering toont de overslagknop alleen bij stilstand met invoer, niet voor wie onderweg is');
}
// #1475: stapbetaling en overslaggeld volgen de inkomensfactor van de stand, net als een missiebeloning (difficulty.js scaleIncome)
{
  const st = read('game/js/story.js');
  ok(st.includes('const stepEuro = scaleIncome(stepPay(step))'), 'een betaalde verhaalactiviteit schaalt met de inkomensfactor');
  const skips = st.split('scaleIncome(skipPay(').length - 1;
  ok(skips === 2 && st.split('skipPay((def').length - 1 === 2, 'overslaggeld schaalt in het plan en bij de uitbetaling gelijk', skips);
  const D = await import('../game/js/difficulty.js');
  D.setActiveDifficulty({ level: 'ontspannen' });
  ok(D.scaleIncome(skipPay(550)) === 316, 'ontspannen: overslaggeld is een zesde meer (275 wordt 316)', D.scaleIncome(skipPay(550)));
  D.setActiveDifficulty({ level: 'standaard' });
  ok(D.scaleIncome(skipPay(550)) === 275, 'standaard: overslaggeld blijft de helft');
}
const host = coopStoryHost();
ok(host.ok, 'Samen spelen: een gast schrijft alleen in zijn eigen verhaalstand', host.info);

console.log(`storyskip_test: ${n - fails}/${n} ok; ${skippable} stappen over te slaan, ${refused} niet (${noSkip.map((s) => s.id).join(', ')})`);
process.exit(fails ? 1 : 0);
