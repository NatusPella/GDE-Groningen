// Het softlock-vangnet (01-12): elke verhaalstap heeft een uitweg.   node scripts/softlock_net_test.mjs
// - de inventaris: elke stap van de echte lijst heeft risicoklassen, een herstelplan en een terminale actie; een nieuw doeltype
//   zonder classificatie laat deze test falen (dan weet wie het toevoegt dat hij het vangnet moet kennen)
// - elk risico van elke stap wordt door een actie van het plan genezen
// - de stilstandsteller: loopt, rijdt of speelt de speler, dan telt hij niet; staat hij stil, dan komen hint en ingreep op tijd
// - de fouttoestanden: voor elke stap en elke (combinatie van) fout(en) loopt de ladder in de tijd naar een stap die af te maken is
// - de bedrading: story.js, safety.js en het menu gebruiken precies deze regels, en de knop Vastgelopen werkt altijd
import fs from 'node:fs';
import './node3d.mjs';
const { STEPS } = await import('../game/js/storyarc.js');
const { stepNoSkip } = await import('../game/js/storyskip.js');
const S = await import('../game/js/softlock.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; if (fails < 40) console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// --- de inventaris ---
const perType = {};
for (const s of STEPS) { const k = S.goalKey(s); (perType[k] ||= []).push(s.id); }
const unknown = Object.keys(perType).filter((k) => !S.GOAL_RISKS[k]);
ok(unknown.length === 0, 'elk doeltype van de stappenlijst is geclassificeerd in softlock.js GOAL_RISKS', unknown.join());
ok(STEPS.length >= 280, 'de hele lijst wordt gedekt', String(STEPS.length));
for (const s of STEPS) {
  const plan = S.recoveryPlan(s);
  ok(plan.risks.length >= 2, `${s.id}: risicoklassen`, plan.risks.join());
  ok(plan.risks.every((r) => S.RISKS[r]), `${s.id}: bekende risicoklassen`);
  ok(S.TERMINAL.includes(plan.terminal) && plan.actions[plan.actions.length - 1] === plan.terminal, `${s.id}: het plan eindigt op een terminale actie`);
  ok(plan.noSkip === stepNoSkip(s), `${s.id}: noSkip gelijk aan storyskip.js`);
  ok(plan.noSkip ? plan.terminal === 'force' : plan.terminal === 'offer-skip', `${s.id}: een stap zonder overslag wordt gedwongen, de rest aangeboden`);
  for (const r of plan.risks) {
    const h = S.healersOf(s, r);
    ok(h.length >= 1 && S.TERMINAL.includes(h[h.length - 1]), `${s.id}: risico ${r} heeft een genezer`);
    ok(h.every((a) => plan.actions.includes(a)), `${s.id}: genezers van ${r} zitten in het plan`);
  }
}
ok(STEPS.filter((s) => S.noSkipStep(s)).length >= 3, 'er zijn stappen zonder overslag (en die hebben een gedwongen afronding)');

// --- de stilstandsteller ---
{
  const st = S.nieuwStall();
  const run = (secs, i, dt = 1) => { const fired = []; for (let k = 0; k < secs; k++) { const r = S.stepStall(st, dt, i); if (r.fire) fired.push([r.fire, Math.round(r.t)]); } return fired; };
  const still = { key: 'A', x: 10, y: 10, busy: false, narrative: false };
  const f = run(700, still);
  ok(f[0] && f[0][0] === 'hint' && f[0][1] === S.STALL_HINT_S, 'de hint komt na 120 s stilstand', JSON.stringify(f[0]));
  ok(f[1] && f[1][0] === 'assist' && f[1][1] === S.STALL_ASSIST_S, 'het ingrijpen komt na 240 s', JSON.stringify(f[1]));
  ok(f[2] && f[2][0] === 'assist' && f[2][1] === S.STALL_ASSIST_S + S.STALL_EVERY_S, 'daarna elke 120 s opnieuw', JSON.stringify(f[2]));
  const g = S.nieuwStall();
  let fired = 0;
  for (let k = 0; k < 2000; k++) { const r = S.stepStall(g, 0.5, { key: 'A', x: k * 0.5, y: 0, busy: false }); if (r.fire) fired++; }
  ok(fired === 0, 'wie loopt of rijdt bouwt geen stilstand op');
  const h = S.nieuwStall();
  fired = 0;
  for (let k = 0; k < 3000; k++) { const r = S.stepStall(h, 1, { key: 'A', x: 0, y: 0, busy: true, narrative: false }); if (r.fire) fired++; }
  ok(fired === 0, 'een menu, minigame, missie of bijbaan (bezet) bouwt geen stilstand op');
  const j = S.nieuwStall();
  let t = 0; fired = 0;
  for (let k = 0; k < 1000; k++) { t++; const r = S.stepStall(j, 1, { key: 'S' + Math.floor(k / 100), x: 0, y: 0, busy: false }); if (r.fire) fired++; }
  ok(fired === 0, 'een stap die verandert zet de teller terug');
  const q = S.nieuwStall();
  let narr = null;
  for (let k = 0; k < 400 && !narr; k++) { const r = S.stepStall(q, 1, { key: 'A', x: 0, y: 0, busy: true, narrative: true }); if (r.fire) narr = [r.fire, k]; }
  ok(narr && narr[0] === 'unblock-narrative' && narr[1] >= S.NARRATIVE_MAX_S - 1 && narr[1] <= S.NARRATIVE_MAX_S + 2, 'een gesprek of film dat blijft hangen wordt na 180 s weggehaald', JSON.stringify(narr));
  const z = S.nieuwStall();
  for (let k = 0; k < 20; k++) S.stepStall(z, NaN, { key: 'A', x: 0, y: 0 });
  ok(z.t === 0, 'een NaN-stap telt niet');
  const big = S.nieuwStall();
  S.stepStall(big, 5, { key: 'A', x: 0, y: 0 });
  ok(big.t <= 1, 'een hapering van seconden telt niet als stilstand');
}

// --- de beslissing ---
{
  const d = S.decideAssist;
  ok(d({ blockers: ['minigame'], hasPlace: true, nearGoal: false, stalledS: 240 }).join() === 'unblock', 'eerst wat de speler vasthoudt');
  ok(d({ blockers: [], hasPlace: true, nearGoal: false, stalledS: 240 }).join() === 'bring', 'dan de afstand');
  ok(d({ blockers: [], hasPlace: true, nearGoal: true, placeOk: false, stalledS: 240 }).join() === 'rescue-goal', 'een doel dat niet klopt wordt hersteld');
  ok(d({ blockers: [], hasPlace: true, nearGoal: true, placeOk: true, stalledS: 240 }).join() === 'offer-skip', 'bij het doel en niets helpt: overslaan');
  ok(d({ blockers: [], hasPlace: true, nearGoal: true, placeOk: false, rescued: true, stalledS: 240 }).join() === 'offer-skip', 'een doel dat in een gebouw ligt wordt maar een keer hersteld, daarna overslaan (live gevonden)');
  ok(d({ blockers: [], hasPlace: true, nearGoal: true, placeOk: false, rescued: true, noSkip: true, stalledS: S.STALL_FORCE_S, calm: true }).join() === 'force', 'ook dan wordt een stap zonder overslag gedwongen');
  ok(d({ blockers: [], hasPlace: true, nearGoal: true, gated: true, placeOk: true, stalledS: 240 }).join() === 'lend', 'een eis die niet gehaald is wordt geleend, niet overgeslagen');
  ok(d({ blockers: [], hasPlace: false, noSkip: false, stalledS: 240 }).join() === 'offer-skip', 'zonder plek: overslaan');
  ok(d({ blockers: [], hasPlace: false, noSkip: true, stalledS: 240 }).join() === 'hint', 'een stap zonder overslag wacht eerst nog');
  ok(d({ blockers: [], hasPlace: false, noSkip: true, stalledS: S.STALL_FORCE_S, calm: true }).join() === 'force', 'na 15 minuten wordt hij gedwongen');
  ok(d({ blockers: ['cinematic'], noSkip: true, stalledS: S.STALL_FORCE_S, calm: true }).join() === 'unblock,force', 'gedwongen na het opruimen');
  ok(d({ blockers: [], noSkip: true, stalledS: S.STALL_FORCE_S, calm: false, hasPlace: false }).join() === 'hint', 'niet gedwongen terwijl een respawn loopt');
}

// --- de fouttoestanden: elke stap, elke fout en elk paar fouten ---
{
  let worst = 0, worstId = '';
  const noExit = [];
  const pairs = [];
  for (let a = 0; a < S.FAULTS.length; a++) { pairs.push([S.FAULTS[a]]); for (let b = a + 1; b < S.FAULTS.length; b++) pairs.push([S.FAULTS[a], S.FAULTS[b]]); }
  for (const s of STEPS) {
    for (const f of pairs) {
      const r = S.simulateRescue(s, f);
      if (!r.ok) noExit.push(`${s.id}[${f.join('+')}]`);
      else if (r.seconds > worst) { worst = r.seconds; worstId = `${s.id}[${f.join('+')}]`; }
    }
  }
  ok(noExit.length === 0, `elke stap komt uit elke fout (${STEPS.length} stappen, ${pairs.length} toestanden)`, noExit.slice(0, 6).join(' '));
  ok(worst <= S.STALL_FORCE_S + S.ACTIVITY_MAX_S + S.STALL_ASSIST_S, 'de langste uitweg zonder dat de speler iets doet duurt hooguit ~35 minuten', `${worst} s bij ${worstId}`);
  // een stap die over te slaan is, is binnen 5 minuten uit elke fout
  let slow = '';
  for (const s of STEPS.filter((x) => !S.noSkipStep(x))) for (const f of pairs) { const r = S.simulateRescue(s, f); if (r.ok && r.seconds > S.ACTIVITY_MAX_S + 4 * S.STALL_ASSIST_S) slow = `${s.id}[${f.join('+')}] ${r.seconds}`; }
  ok(slow === '', 'een overslaanbare stap is binnen 31 minuten uit elke fout (zonder een knop)', slow);
  const fz = S.simulateRescue(STEPS[0], ['cinematic']);
  ok(fz.ok && fz.log.some((l) => l[0] === 'unblock-narrative'), 'een film die nooit eindigt wordt weggehaald (opening)', JSON.stringify(fz.log));
  const nf = S.simulateRescue(STEPS.find((x) => x.id === 'F6'), ['far', 'bad-place']);
  ok(nf.ok && nf.log.length >= 1, 'F6 (geen overslag) komt uit een onbereikbaar doel');
}

// --- na een redding is overslaan verdiend ---
{
  const K = await import('../game/js/storyskip.js');
  ok(!K.skipEarned({ rescuedFor: -1 }) && !K.skipEarned({ rescuedFor: K.SKIP_RESCUED_S }) && K.skipEarned({ rescuedFor: K.SKIP_RESCUED_S + 1 }), 'een minuut na een redding zonder voortgang mag overslaan');
  ok(K.skipEarned({ rescuedFor: 1e9 }), 'het vangnet kan overslaan direct verdienen');
}

// --- de bedrading in de bron ---
const story = read('game/js/story.js'), safety = read('game/js/safety.js'), menu = read('game/js/pausemenu.js');
ok(/from '\.\/softlock\.js'/.test(story) && /softlockTick\(/.test(story), 'story.js tikt het vangnet elke frame');
ok(/function storyRescue\(/.test(story) && /storyRescue,|export function storyRescue/.test(story), 'story.js heeft storyRescue (de speler bij het doel zetten)');
ok(/force-finish|forceFinish\(/.test(story), 'story.js kan een stap zonder overslag gedwongen afronden');
ok(/rescuedAt/.test(story) && /rescuedFor/.test(read('game/js/storyskip.js')), 'na een redding zonder voortgang is overslaan verdiend');
ok(/bringToGoal/.test(safety) && /releaseAll/.test(safety), 'safety.js biedt bringToGoal en releaseAll');
ok(/unstuck\(w = world\) \{[\s\S]{0,400}releaseAll\(w\)/.test(safety), 'Vastgelopen ruimt eerst elke minigame, bijbaan en film op');
ok(/'bring-goal'/.test(menu) && /Breng me bij het doel/.test(menu), 'het menu heeft Vastgelopen? Breng me bij het doel');
ok(/out\.push\(\['unstuck'/.test(menu) && !/if \(plan\) out\.push\(\['unstuck'/.test(menu), 'Vastgelopen staat altijd in het menu');
ok(/noSkip|force/.test(read('game/js/softlock.js')), 'softlock.js kent de gedwongen afronding');
ok(!/egg: \{\s*begin: \(st, b\) => \{ b\.eggs = eggsFound\(\); \},\s*met: \(st, b\) => eggsFound\(\) > \(b\.eggs \?\? Infinity\),/.test(story), 'de eierbalstap is af als er geen eierbal meer te vinden is');

// --- #1450: alleen stilstand met invoer telt, en het vangnet vraagt eerst ---
{
  const run = (secs, input) => { const st = S.nieuwStall(); const fired = []; for (let k = 0; k < secs; k++) { const r = S.stepStall(st, 1, { key: 'A', x: 0, y: 0, busy: false, input: typeof input === 'function' ? input(k) : input }); if (r.fire) fired.push([r.fire, k]); } return { st, fired }; };
  ok(run(1200, false).fired.length === 0, 'AFK (geen invoer) bouwt in 20 minuten geen stilstand op: geen hint, geen ingreep');
  const vast = run(260, true);
  ok(vast.fired.length === 2 && vast.fired[0][0] === 'hint' && vast.fired[1][0] === 'assist', 'wie het blijft proberen en niet verder komt krijgt hint en ingreep', JSON.stringify(vast.fired));
  const tik = run(400, (k) => k % 8 === 0);   // af en toe een toets (elke 8 s): binnen de genade, dat telt als proberen
  ok(tik.fired.some((f) => f[0] === 'assist'), 'af en toe een toets telt als proberen (binnen INPUT_GRACE_S)');
  const kijk = run(400, (k) => k < 30);       // eerst iets proberen, daarna alleen rondkijken
  ok(kijk.st.t <= 30 + S.INPUT_GRACE_S + 1 && !kijk.fired.some((f) => f[0] === 'assist'), 'stoppen met invoer stopt de teller', kijk.st.t);
  const st = S.nieuwStall();
  for (let k = 0; k < 250; k++) S.stepStall(st, 1, { key: 'A', x: 0, y: 0, busy: false, input: true });
  S.declineStall(st);
  ok(st.t === 0 && st.rungs === 0 && st.nextAt === S.STALL_HINT_S, '"Nee, ik kijk rond" zet de teller terug');
  ok(S.inputTrying({ axis: [0, -1] }) && S.inputTrying({ keys: 1 }) && S.inputTrying({ mouseDown: true }) && !S.inputTrying({ axis: [0, 0], keys: 0 }) && !S.inputTrying(null), 'inputTrying: lopen, een toets of klikken telt; niets of alleen rondkijken niet');
  ok(['bring', 'rescue-goal', 'offer-skip', 'force'].every(S.needsAsk) && !['hint', 'lend', 'unblock'].some(S.needsAsk), 'verplaatsen, overslaan en afronden vragen eerst; hint, lenen en weghalen niet');
  ok(S.SOFTLOCK_TEXT.ask === 'Zit je vast?' && S.SOFTLOCK_TEXT.askNo && S.SOFTLOCK_TEXT.askBring, 'de vraag en de knoppen hebben een tekst');
  const tick = story.slice(story.indexOf('function softlockTick'), story.indexOf('const gateOpenNow'));
  ok(tick.includes('filter(needsAsk)') && tick.includes('rt.stuckAsk = {') && !tick.includes('coopRole'), 'softlockTick vraagt eerst, voor iedereen (ook in Samen spelen: geen rol, nooit zonder vraag)');
  ok(tick.includes('inputTrying(') && tick.includes('activity, input, paused:'), 'softlockTick geeft de invoer door aan de teller');
  const answer = story.slice(story.indexOf('function answerStuck(yes)'), story.indexOf('function updateStuckUi'));
  ok(answer.includes('declineStall(stall)') && answer.includes('runAssist('), 'ja voert de hulp uit, nee zet de teller terug');
  ok(story.includes("ask.id = 'story-stuck'") && read('game/js/hud_panel.css').includes('#story-stuck {'), 'de vraag heeft een element en een stijl');
}

console.log(`softlock_net_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
