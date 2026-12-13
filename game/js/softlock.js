// Het softlock-vangnet (01-12, docs/SOFTLOCK-VRIJ-01-12.md): geen enkele verhaalstap kan de speler voorgoed vasthouden.
// Pure regels, geen DOM, geen wereld, geen THREE: scripts/softlock_net_test.mjs loopt ze in node over de echte stappenlijst
// met elke fouttoestand. story.js (softlockTick) voert de acties uit, safety.js en het menu bieden dezelfde acties met de hand.
//
// Het idee in vier lagen, van mild naar hard (elke laag is er ook als knop onder Esc, Spel, Overzicht, Vastgelopen):
//   1. hint      na STALL_HINT_S stilstand zonder voortgang: een melding die de knop noemt
//   2. unblock   wat de speler vasthoudt weghalen: een minigame, een hangende film of gesprek, een winkelmenu, de duif
//   3. bring     de speler op een veilige plek bij het doel zetten (een doel dat te ver, of onbereikbaar lijkt)
//   4. skip      de stap overslaan (storyskip.js; verdiend zodra de laag ervoor niets deed); voor een stap die niet over te
//                slaan is (de opening, het afscheid, het slot, de laatste kaart) na STALL_FORCE_S een gedwongen afronding
// Een stap is "stil" als de speler er niet meer doorheen komt: hij loopt niet meer (minder dan STALL_MOVE_M van het anker), het
// scherm is niet bezet (menu, film, minigame, missie, bijbaan) en de stap veranderde niet. Wie speelt, rijdt of in een minigame zit,
// bouwt dus nooit stilstand op; wie een minigame niet meer uit komt, heeft de knop Vastgelopen.
// Vraag eerst (#1450, kwaliteitsronde 0.70): de stilstand telt alleen als de speler iets probeert (invoer in de laatste INPUT_GRACE_S
// seconden: lopen, sturen, gas, een toets) en toch niet verder komt. Wie AFK is, met een vriend praat of alleen rondkijkt, bouwt niets op.
// Wat de speler verplaatst of de stap beeindigt (ASK_ACTIONS) gebeurt nooit zonder vraag: story.js toont "Zit je vast?" en doet het pas
// na een ja. Een nee zet de teller terug; geen antwoord doet niets (de volgende poging vraagt opnieuw).
// Samen spelen: alles werkt op het eigen lichaam en het eigen verhaal van wie het doet (voortgang per speler, #429); een gast die
// in de missie van de gastheer zit, stapt eerst uit (storyskip.js). Er verandert niets aan de wereld van de gastheer.

export const STALL_HINT_S = 120;      // stilstand voordat de hint komt
export const STALL_ASSIST_S = 240;    // stilstand voordat het vangnet zelf ingrijpt (laag 2 en 3)
export const STALL_EVERY_S = 120;     // daarna elke zo veel seconden een nieuwe poging, bij een andere laag
export const STALL_FORCE_S = 900;     // een stap die niet over te slaan is: zo lang stil voordat hij gedwongen af is
export const STALL_MOVE_M = 12;       // verder dan dit van het anker gelopen of gereden = geen stilstand
export const NARRATIVE_MAX_S = 180;   // een gesprek, telefoontje of film dat zo lang niet eindigt wordt weggehaald
export const ACTIVITY_MAX_S = 900;    // een minigame of bijbaan waarin de speler zo lang geen meter beweegt wordt gestopt
export const NEAR_RING_M = 150;       // P28 (B6): binnen deze afstand van het doel loopt de tweede teller (rondlopen bij een onbereikbaar doel)
export const NEAR_ASK_S = 240;        // zo lang rondlopen bij het doel zonder dat de stap vordert voordat "Zit je vast?" komt
export const NEAR_GOAL_M = 60;        // dichter dan dit bij het doel telt als "bij het doel": dan helpt verplaatsen niet meer
export const RESCUE_EARNED_S = 60;    // na een redding en zo lang geen voortgang is overslaan verdiend
export const INPUT_GRACE_S = 10;      // invoer van zo kort geleden telt nog als "de speler probeert het"
export const ASK_TIMEOUT_S = 30;      // zo lang staat de vraag "Zit je vast?" in beeld; daarna verdwijnt hij zonder iets te doen

// De risicoklassen waar een stap last van kan hebben (de inventaris van het document).
export const RISKS = Object.freeze({
  'target-gone': 'het doelvoorwerp, de NPC of de plek bestaat niet meer of is onbereikbaar',
  'wrong-state': 'de speler zit in een andere toestand: ander voertuig, in een gebouw, in het water, op een dak, een ander personage',
  'one-shot': 'een trigger die maar een keer vuurt, of een scene die nooit eindigt',
  'time-window': 'een tijdvenster zonder wachtmogelijkheid: de nacht, een winkel die dicht is',
  'cost': 'een kost die de speler niet kan opbrengen',
  'order': 'een volgorde-afhankelijkheid: iets eerder weggegeven, een eerdere stap overgeslagen',
  'minigame': 'de speler zit in een minigame, bijbaan of ander spel dat hem vasthoudt',
  'save-load': 'bewaren en laden midden in de stap',
  'travel': 'het doel ligt ver weg of achter water',
  'coop': 'Samen spelen: een gast valt weg, wie het spel opende wisselt, een gast sluit later aan',
});

// De acties van het vangnet. `TERMINAL` beeindigen de stap altijd.
export const ACTIONS = Object.freeze(['hint', 'unblock', 'bring', 'rescue-goal', 'lend', 'offer-skip', 'force']);
export const TERMINAL = Object.freeze(['offer-skip', 'force']);
// Wat de speler verplaatst of de stap beeindigt: altijd eerst de vraag "Zit je vast?" (#1450). Een hint, het lenen van een eis en het
// weghalen van een hangende scene vragen niets.
export const ASK_ACTIONS = Object.freeze(['bring', 'rescue-goal', 'offer-skip', 'force']);
export const needsAsk = (action) => ASK_ACTIONS.includes(action);

// Welke risico's bij welk doeltype horen (`goal.type` van een activiteit; een missie heeft zijn eigen rij).
export const GOAL_RISKS = Object.freeze({
  mission: ['target-gone', 'wrong-state', 'cost', 'time-window', 'order', 'minigame', 'save-load', 'coop', 'travel'],
  opening: ['one-shot', 'save-load', 'coop'],
  reis: ['travel', 'wrong-state', 'target-gone', 'save-load', 'coop'],
  sideJob: ['target-gone', 'wrong-state', 'time-window', 'minigame', 'order', 'save-load', 'coop', 'travel'],
  landmarks: ['target-gone', 'travel', 'save-load', 'coop'],
  home: ['time-window', 'wrong-state', 'travel', 'save-load', 'coop'],
  night: ['time-window', 'wrong-state', 'travel', 'save-load', 'coop'],
  padel: ['minigame', 'target-gone', 'travel', 'coop', 'save-load'],
  egg: ['target-gone', 'travel', 'order', 'save-load'],
  dienst: ['travel', 'minigame', 'target-gone', 'wrong-state', 'save-load', 'coop'],
  shop: ['cost', 'time-window', 'target-gone', 'travel', 'save-load'],
  kermis: ['minigame', 'target-gone', 'travel', 'coop', 'save-load'],
  afscheid: ['one-shot', 'save-load', 'coop'],
  epilogue: ['one-shot', 'save-load', 'coop'],
});

// Welke acties een risico genezen zonder de stap over te slaan; de terminale acties genezen alles.
export const HEALS = Object.freeze({
  'target-gone': ['bring', 'rescue-goal'],
  'wrong-state': ['unblock', 'bring'],
  'one-shot': ['unblock'],
  'time-window': ['bring'],
  'cost': ['lend'],
  'order': [],
  'minigame': ['unblock'],
  'save-load': [],
  'travel': ['bring'],
  'coop': ['unblock'],
});

export const goalKey = (step) => (!step ? null : step.kind === 'mission' ? 'mission' : step.goal ? step.goal.type : null);

// Alle risicoklassen van een stap: die van het doeltype plus wat de gegevens van de stap zelf aanwijzen.
export function stepRisks(step) {
  if (!step) return [];
  const out = new Set(GOAL_RISKS[goalKey(step)] || []);
  if (step.cost) out.add('cost');
  if (step.homeScene) out.add('time-window');
  if (step.player) out.add('wrong-state');
  if (step.lateMove || step.passedFrom || step.mootAfter || step.mootNot || step.mootBoth) out.add('order');
  return [...out];
}

// Spiegel van storyskip.js stepNoSkip, zonder dat module te importeren (de test bewaakt dat ze gelijk blijven).
const NO_SKIP_GOALS = ['opening', 'afscheid', 'epilogue'];
export const noSkipStep = (step) => !!step && (step.noSkip === true || NO_SKIP_GOALS.includes(step.goal && step.goal.type));

// Heeft de stap een plek waar het doel ligt (de gids wijst ernaartoe)? Een stap zonder plek kan niet "ver weg" zijn.
export const stepHasPlace = (step) => !!step && !step.end && !NO_SKIP_GOALS.includes(step.goal && step.goal.type);

// Kan deze stap op een eis wachten (een missie met uitrusting, een aankoop, een kost)?
export const stepCanBeGated = (step) => !!step && !step.end && (step.kind === 'mission' || !!step.cost || !!(step.goal && (step.goal.buy || step.goal.type === 'shop' || step.goal.type === 'require')));

// Het herstelplan van een stap: de acties in volgorde van mild naar hard en de terminale actie.
export function recoveryPlan(step) {
  const noSkip = noSkipStep(step);
  const actions = ['hint', 'unblock'];
  if (stepHasPlace(step)) actions.push('bring', 'rescue-goal');
  if (stepCanBeGated(step)) actions.push('lend');   // de eis (geld, wapen, voertuig, boot, nacht) wordt door het spel haalbaar gemaakt
  actions.push(noSkip ? 'force' : 'offer-skip');
  return { risks: stepRisks(step), actions, terminal: noSkip ? 'force' : 'offer-skip', noSkip };
}

// De acties die een risico van deze stap genezen, met de terminale als laatste redmiddel.
export function healersOf(step, risk) {
  const plan = recoveryPlan(step);
  return [...(HEALS[risk] || []).filter((a) => plan.actions.includes(a)), plan.terminal];
}

// --- stilstand ------------------------------------------------------------------------------------------------

export const nieuwStall = () => ({ t: 0, key: '', ax: NaN, ay: NaN, rungs: 0, nextAt: STALL_HINT_S, narr: 0, episode: 0, inputAgo: 0, near: 0, nearDone: false });

// De speler zei "Nee, ik kijk rond": de teller begint opnieuw (de hint en de vraag komen pas na een nieuwe stilstand).
export function declineStall(st) { st.t = 0; st.rungs = 0; st.nextAt = STALL_HINT_S; st.episode++; }

// Probeert de speler iets? input: { axis: [x, y], keys: aantal ingedrukte toetsen, mouseDown }. Rondkijken met de muis telt niet.
export const inputTrying = (i) => !!i && ((Array.isArray(i.axis) && (Math.abs(i.axis[0] || 0) > 0.05 || Math.abs(i.axis[1] || 0) > 0.05)) || (i.keys || 0) > 0 || !!i.mouseDown);

// Een frame. i: { key (de stap), x, y (de speler of zijn voertuig), busy (menu, film, minigame, missie, bijbaan, respawn: de stilstand
// telt dan niet door), narrative (een gesprek, telefoontje of scene speelt), input (de speler probeert iets deze frame; weggelaten telt
// als ja, zoals in het model: een speler die vastzit en het blijft proberen) }.
// Geeft { fire: null | 'hint' | 'assist' | 'unblock-narrative', t } terug en werkt `st` bij.
export function stepStall(st, dt, i) {
  dt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 1) : 0;   // een hapering van seconden telt niet als stilstand
  const reset = () => { st.t = 0; st.rungs = 0; st.nextAt = STALL_HINT_S; st.narr = 0; st.act = 0; st.episode++; };
  if (st.key !== i.key) { st.key = i.key; st.ax = i.x; st.ay = i.y; st.near = 0; st.nearDone = false; reset(); }
  if (!Number.isFinite(st.ax) || Math.hypot((i.x || 0) - st.ax, (i.y || 0) - st.ay) > STALL_MOVE_M) { st.ax = i.x; st.ay = i.y; reset(); }
  // een gesprek of film dat niet meer eindigt: apart bijgehouden, want de stilstand telt niet tijdens een scene
  st.narr = i.narrative ? st.narr + dt : 0;
  if (st.narr > NARRATIVE_MAX_S) { st.narr = 0; return { fire: 'unblock-narrative', t: st.t }; }
  // een minigame of bijbaan waarin de speler een kwartier niet meer beweegt (zijn eigen uitgang kapot): ook die gaat weg
  // P28 (B7): achter een menu of de kaart (i.paused, ook in Samen spelen waar de wereld doorloopt) telt de bezigheid niet door en blijft de teller staan
  st.act = i.paused ? (st.act || 0) : i.activity ? (st.act || 0) + dt : 0;
  if (st.act > ACTIVITY_MAX_S) { st.act = 0; return { fire: 'unblock-narrative', t: st.t }; }
  if (i.busy) return { fire: null, t: st.t };
  // alleen stilstand met invoer telt (#1450): AFK, praten of rondkijken bouwt niets op
  st.inputAgo = i.input === false ? (st.inputAgo || 0) + dt : 0;
  if (st.inputAgo > INPUT_GRACE_S) return { fire: null, t: st.t };
  // P28 (B6): de klassieke "ik kan er niet bij" (een doel achter water, op een dak, in een pand zonder deur): de speler loopt of rijdt steeds
  // rond binnen NEAR_RING_M van het doel en bouwt nooit stilstand op. Een tweede teller telt de tijd dichtbij het doel zonder dat de stap
  // vordert (met invoer); na NEAR_ASK_S volgt de gewone ladder, dus altijd de vraag eerst, nooit iets zonder ja.
  st.near = i.nearRing ? st.near + dt : 0;
  if (!st.nearDone && st.near >= NEAR_ASK_S) { st.nearDone = true; return { fire: 'assist', t: st.near, via: 'near' }; }
  st.t += dt;
  if (st.t >= st.nextAt) {
    const first = st.rungs === 0;
    st.rungs++;
    // de eerste keer de hint (120 s), de tweede het ingrijpen (240 s), daarna elke 120 s opnieuw
    st.nextAt = st.rungs === 1 ? STALL_ASSIST_S : st.nextAt + STALL_EVERY_S;
    return { fire: first ? 'hint' : 'assist', t: st.t };
  }
  return { fire: null, t: st.t };
}

// Wat het vangnet doet bij een ingreep. ctx: { stalledS, nearGoal, hasPlace, placeOk, blockers (lijst), noSkip, calm }
// Geeft een lijst acties terug, nooit leeg. De volgorde is de strategie: eerst wat de speler vasthoudt, dan de afstand, dan het
// doel zelf, dan overslaan; een stap die niet over te slaan is wordt na STALL_FORCE_S gedwongen afgerond (alleen als het rustig is).
export function decideAssist(ctx) {
  const out = [];
  if (ctx.blockers && ctx.blockers.length) out.push('unblock');
  if (ctx.noSkip && ctx.stalledS >= STALL_FORCE_S && ctx.calm !== false) { out.push('force'); return out; }
  if (out.length) return out;
  if (ctx.hasPlace && !ctx.nearGoal) out.push('bring');
  else if (ctx.gated) out.push('lend');   // bij de winkel en de eis is nog niet gehaald: het spel leent of schenkt wat nodig is (geen overslag)
  else if (ctx.hasPlace && ctx.placeOk === false && !ctx.rescued) out.push('rescue-goal');   // een keer: een doel dat nu eenmaal in een gebouw ligt (een herkenningspunt) blijft anders eeuwig "te herstellen" (live gevonden, 01-12)
  else out.push(ctx.noSkip ? 'hint' : 'offer-skip');
  return out;
}

// --- het model voor de test --------------------------------------------------------------------------------------
// Een fouttoestand is een verzameling vlaggen; een actie haalt er vlaggen af. De stap is af te maken zodra er geen vlag meer staat
// of er is overgeslagen of gedwongen. Zo bewijst scripts/softlock_net_test.mjs dat decideAssist elke fout opruimt.
export const FAULTS = Object.freeze(['goal-gone', 'far', 'bad-place', 'minigame', 'cinematic', 'shop', 'pigeon', 'respawn', 'mission-other', 'wrong-char', 'no-money']);
const BLOCKING = ['minigame', 'cinematic', 'shop', 'pigeon', 'respawn', 'mission-other', 'wrong-char'];

export function applyAction(model, action) {
  const f = new Set(model.faults);
  let done = !!model.done;
  if (action === 'unblock') for (const k of ['minigame', 'cinematic', 'shop', 'pigeon', 'wrong-char', 'mission-other']) f.delete(k);
  else if (action === 'bring') { f.delete('far'); f.delete('bad-place'); f.delete('wrong-char'); }
  else if (action === 'rescue-goal') { f.delete('bad-place'); f.delete('goal-gone'); }
  else if (action === 'lend') f.delete('no-money');
  else if (action === 'offer-skip' || action === 'force') done = true;
  return { faults: f, done };
}

// Een speler in een fouttoestand die niets doet: loop de ladder in de tijd en geef terug na hoeveel seconden de stap af te maken is.
// Zonder uitweg voor een stap is dat Infinity (de test faalt dan). 'respawn' ruimt de wachter in safety.js na 25 s zelf op.
export function simulateRescue(step, faults, { dt = 1, maxS = 3600 } = {}) {
  const st = nieuwStall();
  const plan = recoveryPlan(step);
  let model = { faults: new Set(faults), done: false };
  let rescued = false;
  const log = [];
  if (!model.faults.size) return { ok: true, seconds: 0, log };
  for (let s = 0; s < maxS; s++) {
    if (model.faults.has('respawn') && s >= 25) model.faults.delete('respawn');
    // een film of gesprek dat blijft hangen telt als een scene: de stilstand loopt niet, de film heeft zijn eigen limiet
    const narrative = model.faults.has('cinematic');
    const activity = model.faults.has('minigame');
    const r = stepStall(st, dt, { key: step.id, x: 0, y: 0, busy: narrative || activity, narrative, activity });
    if (r.fire === 'unblock-narrative') { model = applyAction(model, 'unblock'); log.push(['unblock-narrative', s]); }
    else if (r.fire === 'assist') {
      const acts = decideAssist({
        stalledS: r.t, nearGoal: !model.faults.has('far'), hasPlace: stepHasPlace(step),
        placeOk: !model.faults.has('bad-place') && !model.faults.has('goal-gone'),
        gated: model.faults.has('no-money') && plan.actions.includes('lend'), rescued,
        blockers: BLOCKING.filter((k) => k !== 'respawn' && model.faults.has(k)), noSkip: plan.noSkip, calm: !model.faults.has('respawn'),
      });
      for (const a of acts) { model = applyAction(model, a); log.push([a, s]); if (a === 'bring' || a === 'rescue-goal') rescued = true; }
      if (a_done(model)) return { ok: true, seconds: s, log };
    }
    if (!model.faults.size) return { ok: true, seconds: s, log };
  }
  return { ok: false, seconds: Infinity, log };
}
const a_done = (m) => m.done;

export const SOFTLOCK_TEXT = Object.freeze({
  hint: 'Zit je vast? Open het menu, kies Spel, Overzicht, Vastgelopen: daar zet je jezelf bij het doel of sla je de stap over.',
  ask: 'Zit je vast?',
  askBring: 'Breng me bij het doel',
  askSkip: 'Help me verder',
  askNo: 'Nee, ik kijk rond',
  bring: 'Het verhaal zette je bij het doel.',
  skip: 'Deze stap lijkt vast te zitten. Kies in het menu Spel, Overzicht, Vastgelopen om hem over te slaan.',
  force: 'Verder met het verhaal.',
  lend: 'Het verhaal regelt wat je nodig hebt: de eis voor deze opdracht is voor je geleend.',
  lendMoney: 'Het verhaal schiet je het geld voor.',
  activityStopped: 'De bezigheid is gestopt omdat je lang niets deed. Je kunt hem opnieuw beginnen.',
  missionStopped: 'De opdracht is gestopt omdat je lang stilstond. Begin hem opnieuw bij de startplek.',
});
