// Framebudget per deelsysteem (ADR 0075): een ms-budget per systeem, een goedkoop meetpunt, een telling van overschrijdingen
// en werk dat zichzelf over frames spreidt als het budget op is. Puur: geen DOM, geen three.js, geen eigen timers; de klok
// is injecteerbaar, zodat scripts/framebudget_test.mjs elke regel zonder browser keurt.
//
// Verhouding tot wat er al is:
//  - game/js/hitchprobe.js levert de meetpunten (probe.mark); dit bestand krijgt ze via probe.setMeter() en rekent ze op
//    naar deelsysteem (LABELS), zonder dat een aanroeper iets hoeft te wijzigen. Allocatievrij na de eerste frame.
//  - game/js/streamplanner.js blijft de baas over het streamingwerk (tegels, gebouwen, wegen: token bucket per klasse); het
//    budget 'streaming' hieronder is de bovengrens waar die planner onder hoort te blijven.
//  - scripts/perf/frame_budget.json (#1321) is de waakhond per sectiegroep op de huidige stand; dit is het ONTWERPBUDGET
//    (som <= FRAME_BUDGET_MS) waar de stand naartoe moet. scripts/perf/budget_report.mjs zet gemeten naast budget.
// Samen spelen: alles is lokaal per speler (elke speler draait zijn eigen frame); er gaat niets over het net.

// 14 ms werk per frame laat bij 60 Hz (16,7 ms) 2,7 ms voor GPU-wacht en compositor. De norm (ADR 0037) is wandklok-p95
// <= 37 ms en werktijd-p95 <= 35 ms; het framebudget is strenger omdat het de bovengrens van een gezond frame is.
export const FRAME_BUDGET_MS = 14;

export const SYSTEMS = Object.freeze(['render', 'vehicles', 'traffic', 'streaming', 'physics', 'audio', 'hud', 'network', 'ai', 'ui', 'other']);
export const SYS = Object.freeze(Object.fromEntries(SYSTEMS.map((n, i) => [n, i])));

const SYSTEM_INFO = Object.freeze({
  render: 'Render en scène (tekenaanroepen, camera, licht, schaduw)',
  vehicles: 'Voertuigen (tekenen en bijwerken van fiets, bus, scooter, motor, boot, effecten)',
  traffic: 'Verkeer (AI van auto\'s, verkeerslichten, wegenquery\'s)',
  streaming: 'Wereldstreaming en populate (tegels, gebouwen, wegen, gras, props, kaartvolgen)',
  physics: 'Fysica en botsingen (speler, politie en botsing, gevecht, breekbare dingen)',
  audio: 'Audio',
  hud: 'HUD en minikaart',
  network: 'Netwerk (Samen spelen)',
  ai: 'AI en NPC\'s (voetgangers, dieren, straatleven, vliegverkeer)',
  ui: 'UI en spelregels (verhaal, missies, telefoon, effecten)',
  other: 'Niet toegewezen secties (rapportage, geen budget)',
});

// Gemiddelde ms werk per frame per systeem. De som blijft <= FRAME_BUDGET_MS (de test keurt dat). Herkomst en waar de stand
// nu staat: docs/PERF-FRAMEBUDGET-16-12.md. 'other' heeft geen budget: een sectie zonder systeem hoort in LABELS.
export const BUDGET_MS = Object.freeze({
  render: 5.5, vehicles: 1.0, traffic: 1.2, streaming: 2.5, physics: 0.8, audio: 0.3, hud: 1.0, network: 0.2, ai: 0.9, ui: 0.6, other: 0,
});

// Sectielabel (probe.mark) -> systeem. De eerste treffer wint; 'x*' is een voorvoegsel. 'frame' en 'gl:*' tellen nooit mee.
export const LABELS = Object.freeze([
  ['render', ['3d:render*', '3d:camera', '3d:tod+weather', '3d:env', '3d:lights', '3d:drawhub', '3d:batch', '3d:horeca', '3d:markers+combat', '3d:players', 'r-*']],
  ['vehicles', ['3d:vehicles', '3d:vehfx', 'pop-bikes', 'pop-bus', 'pop-scooters', 'pop-motors', 'pop-boats']],
  ['traffic', ['traffic', 'pop-traffic', 't-verkeer*', 'roads-query', 'roads-net', 'roads-entry', 'roadnet-entry']],
  ['streaming', ['3d:buildings', '3d:syncbuildings', '3d:farlod', '3d:grass', '3d:velden', '3d:roads:*', '3d:water', '3d:rail+country', '3d:trees',
    '3d:props+wildlife', '3d:prewarm', 'mapfollow', 'pre:idlecompile', 'pre:mapview', 'pre:voertuigindex', 'populate*', 'cp-*', 'road-*', 't-spoor+bruggen']],
  ['physics', ['player', 'police+collide', 'combat', 'br-*']],
  ['audio', ['audio', 't-audio*']],
  ['hud', ['hud*', 'minimap*']],
  ['network', ['net*', 'pre:sessie']],
  ['ai', ['peds', 'pop-peds', '3d:peds', 'wildlife', 't-voetgangers*', 't-dieren*', 'cityprops', 'ambientaircraft', 'parcelambience', 'arenacrowd']],
  ['ui', ['story', 'systems', 'phone+save', 'fx+gore', 't-voor']],
]);

const cache = new Map();
const matches = (pat, label) => (pat.charCodeAt(pat.length - 1) === 42 ? label.startsWith(pat.slice(0, -1)) : label === pat);
// label -> index in SYSTEMS (cache per label: na de eerste frame een Map-opzoeking en geen allocatie); -1 voor 'frame' en 'gl:*'
export function systemOfLabel(label) {
  let i = cache.get(label);
  if (i !== undefined) return i;
  i = SYS.other;
  if (label === 'frame' || label.startsWith('gl:')) i = -1;
  else {
    for (const [name, pats] of LABELS) {
      if (pats.some((p) => matches(p, label))) { i = SYS[name]; break; }
    }
  }
  cache.set(label, i);
  return i;
}

const CFG = {
  emaK: 0.1,          // gewicht van een nieuwe waarde in de gemiddelden (werktijd per frame, per systeem)
  staleMs: 1000,      // zonder frame-einde zolang is het meetpunt "uit" (pauze, verborgen venster): taken lopen op hun vaste ritme
  minScale: 0.25,     // bij hoge frametijd krimpt de ruimte voor uitstelbaar werk hoogstens tot dit deel
  starveFrames: 8,    // zoveel frames niet gelopen terwijl er werk wacht: een eenheid mag toch (nooit verhongeren)
  minUnitMs: 0.5,     // de eenheid die een uitgehongerde taak krijgt
  heavyMs: 2,         // een stuk werk waarvan de schatting hierboven ligt is "duur": hoogstens één per frame
  ageRankPerFrame: 3, // een wachtende taak schuift per frame zoveel rangen op (tegen verhongering door rang)
  tickStretch: 3,     // een budgetgestuurde tik wacht hoogstens zoveel keer zijn interval op ruimte
};

const HIST = 64; // werktijdhistogram: 1 ms per emmer, de laatste emmer is >= 63 ms

export function createFrameBudget(opts = {}) {
  const budgets = Float64Array.from(SYSTEMS, (n) => (opts.budgets && opts.budgets[n] !== undefined ? opts.budgets[n] : BUDGET_MS[n]));
  const frameBudget = opts.frameMs || FRAME_BUDGET_MS;
  const clock = opts.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const cfg = { ...CFG, ...(opts.cfg || {}) };
  const N = SYSTEMS.length;

  const used = new Float64Array(N);   // ms in het lopende frame
  const enteredAt = new Float64Array(N);
  const sum = new Float64Array(N);
  const max = new Float64Array(N);
  const ema = new Float64Array(N);
  const exceedCount = new Uint32Array(N);
  const excessMs = new Float64Array(N);
  const hist = new Uint32Array(HIST);
  // de doubles staan in een Float64Array (een objectveld met een double wordt bij elke schrijfbeurt een nieuw heapgetal: afval per frame)
  const A = new Float64Array(7); // t0, lastEndAt, workSum, workMax, workEma, wallSum, carve
  const T0 = 0, LAST = 1, WSUM = 2, WMAX = 3, WEMA = 4, WALL = 5, CARVE = 6;
  A[LAST] = -Infinity;
  const st = { frames: 0, frameNo: 0, open: false, workOver: 0, ticksRun: 0, ticksDeferred: 0, ran: 0, blocked: 0, starved: 0, heavySkipped: 0 };
  let heavyThisFrame = false;
  const queue = [];
  let seq = 0;

  // ---- meten ----
  function openFrame() {
    st.open = true; st.frameNo++; heavyThisFrame = false;
    used.fill(0);
    A[T0] = clock(); A[CARVE] = 0;
  }
  // ms van één sectie (de probe geeft het verschil sinds de vorige mark)
  // Tijd die timed()/leave() al op een systeem zette zit ook in het verschil dat de probe voor de eerstvolgende sectie geeft: die gaat eraf,
  // zodat niets dubbel telt.
  function mark(label, ms) {
    if (A[CARVE] > 0) { ms = ms > A[CARVE] ? ms - A[CARVE] : 0; A[CARVE] = 0; }
    const i = systemOfLabel(label);
    if (i >= 0) used[i] += ms;
  }
  function add(sys, ms) { used[sys] += ms; }
  // meet fn(a, b) op een systeem, ook als fn een fout gooit; geen closure of array per aanroep (add() rekent niets af van de probe)
  function timed(sys, fn, a, b) {
    const t = clock();
    try { return fn(a, b); } finally { const d = clock() - t; used[sys] += d; A[CARVE] += d; }
  }
  function enter(sys) { enteredAt[sys] = clock(); }
  function leave(sys) { const d = clock() - enteredAt[sys]; used[sys] += d; A[CARVE] += d; }

  function closeFrame(gapMs = 0) {
    if (!st.open) return;
    const now = clock();
    const work = now - A[T0];
    st.open = false; A[LAST] = now; st.frames++;
    A[WSUM] += work; A[WALL] += gapMs > 0 ? gapMs : 0;
    if (work > A[WMAX]) A[WMAX] = work;
    if (work > frameBudget) st.workOver++;
    A[WEMA] = st.frames === 1 ? work : A[WEMA] + (work - A[WEMA]) * cfg.emaK;
    hist[work >= HIST - 1 ? HIST - 1 : (work | 0)]++;
    for (let i = 0; i < N; i++) {
      const u = used[i];
      sum[i] += u;
      if (u > max[i]) max[i] = u;
      ema[i] += (u - ema[i]) * cfg.emaK;
      if (budgets[i] > 0 && u > budgets[i]) { exceedCount[i]++; excessMs[i] += u - budgets[i]; }
    }
  }

  // ---- besturen ----
  // Meet het meetpunt echt frames? Zo niet (tests, titelscherm zonder probe, lange pauze) dan blijft alles zoals voor dit systeem:
  // vaste intervallen en geen uitstel.
  function active() { return st.frames > 0 && clock() - A[LAST] < cfg.staleMs; }
  // 1 bij een gezonde frametijd, krimpt naar minScale bij een werktijd van 2 x het budget of meer
  function scale() {
    if (A[WEMA] <= frameBudget) return 1;
    const f = 1 - (A[WEMA] - frameBudget) / frameBudget;
    return f < cfg.minScale ? cfg.minScale : f;
  }
  const elapsed = () => (st.open ? clock() - A[T0] : 0);
  // ms die dit systeem in dit frame nog mag (en het frame als geheel)
  function remaining(sys) {
    if (!active()) return budgets[sys];
    const sysLeft = budgets[sys] * scale() - used[sys];
    const frameLeft = frameBudget - elapsed();
    const r = sysLeft < frameLeft ? sysLeft : frameLeft;
    return r > 0 ? r : 0;
  }
  // mag werk van ~estMs nu? Zonder levend meetpunt altijd (geen gedragswijziging).
  function canRun(sys, estMs = 0) {
    if (!active()) return true;
    return used[sys] + estMs <= budgets[sys] * scale() && elapsed() + estMs <= frameBudget;
  }
  // Een tik die op zijn interval komt, maar bij een leeg budget hoogstens tickStretch x het interval wacht. Binnen budget is dit
  // dezelfde regel als makeTick (tickbudget.js).
  function tick(sys, intervalMs, o = {}) {
    const stretch = o.stretch || cfg.tickStretch, est = o.est || 0;
    let at = -Infinity;
    return (nowMs) => {
      const since = nowMs - at;
      if (since < intervalMs) return false;
      if (since < intervalMs * stretch && !canRun(sys, est)) { st.ticksDeferred++; return false; }
      at = nowMs; st.ticksRun++;
      return true;
    };
  }

  // ---- de uitstelbare wachtrij ----
  // item: { sys, step(deadline, now) -> true als af, rank?, est? }; rank laag = eerst. Een zwaar werk (bv. een tegel opbouwen)
  // splitst zich in stappen en geeft elke stap terug; runDeferred voert per frame zoveel uit als het budget van het systeem toelaat.
  function submit(item) {
    const it = { sys: item.sys, step: item.step, rank: item.rank || 0, est: item.est || 0, id: item.id, born: st.frameNo, lastRun: st.frameNo, seq: seq++, heavy: (item.est || 0) > cfg.heavyMs };
    queue.push(it);
    return it;
  }
  const effective = (it) => it.rank - (st.frameNo - it.born) * cfg.ageRankPerFrame;
  // Voert wachtend werk van `sys` (of alle systemen bij -1) uit binnen wat dat systeem nog mag. Geeft het aantal uitgevoerde stappen
  // terug. { charge: true } rekent de gebruikte tijd op het systeem; laat dat uit als de aanroeper zelf al in een gemeten sectie zit.
  function runDeferred(sys = -1, o = {}) {
    let mine = null;
    for (const it of queue) if (sys < 0 || it.sys === sys) (mine || (mine = [])).push(it);
    if (!mine) return 0;
    const now = o.now || clock;
    const room = sys >= 0 ? remaining(sys) : frameBudget - elapsed();
    mine.sort((a, b) => effective(a) - effective(b) || a.seq - b.seq);
    const t0 = now();
    let deadline = t0 + room;
    let n = 0;
    for (const it of mine) {
      const starving = st.frameNo - it.lastRun >= cfg.starveFrames;
      const t = now();
      if (t >= deadline) {
        if (!starving || n > 0) { st.blocked++; continue; }
        deadline = t + cfg.minUnitMs; st.starved++; // niets verhongeren: één eenheid, ook bij een leeg budget
      }
      if (it.heavy && heavyThisFrame && !starving) { st.heavySkipped++; continue; }
      if (it.heavy) heavyThisFrame = true;
      const done = it.step(deadline, t);
      it.lastRun = st.frameNo;
      n++; st.ran++;
      if (o.charge) used[it.sys] += now() - t;
      if (done) queue.splice(queue.indexOf(it), 1);
    }
    return n;
  }

  // ---- rapport ----
  function p95() {
    let total = 0;
    for (let i = 0; i < HIST; i++) total += hist[i];
    if (!total) return 0;
    const want = total * 0.95;
    let c = 0;
    for (let i = 0; i < HIST; i++) { c += hist[i]; if (c >= want) return i + 1; } // bovengrens van de emmer
    return HIST;
  }
  function snapshot() {
    const f = Math.max(1, st.frames);
    const systems = {};
    for (let i = 0; i < N; i++) {
      systems[SYSTEMS[i]] = { budgetMs: budgets[i], avgMs: +(sum[i] / f).toFixed(3), emaMs: +ema[i].toFixed(3), maxMs: +max[i].toFixed(2), overFrames: exceedCount[i], excessMs: +excessMs[i].toFixed(1) };
    }
    return {
      frames: st.frames, frameBudgetMs: frameBudget, workAvgMs: +(A[WSUM] / f).toFixed(3), workP95Ms: p95(), workMaxMs: +A[WMAX].toFixed(2),
      workOverFrames: st.workOver, wallAvgMs: +(A[WALL] / f).toFixed(2), systems,
      ticks: { run: st.ticksRun, deferred: st.ticksDeferred },
      queue: { pending: queue.length, ran: st.ran, blocked: st.blocked, starved: st.starved, heavySkipped: st.heavySkipped },
    };
  }
  function reset() {
    used.fill(0); sum.fill(0); max.fill(0); ema.fill(0); exceedCount.fill(0); excessMs.fill(0); hist.fill(0);
    A.fill(0); A[LAST] = -Infinity;
    Object.assign(st, { frames: 0, open: false, workOver: 0, ticksRun: 0, ticksDeferred: 0, ran: 0, blocked: 0, starved: 0, heavySkipped: 0 });
  }

  return { openFrame, mark, closeFrame, add, timed, enter, leave, active, scale, remaining, canRun, tick, submit, runDeferred, snapshot, reset, budgets, frameBudget, pending: () => queue.length, frameNo: () => st.frameNo };
}

// Het ene exemplaar van het spel. main.js koppelt het aan de probe (probe.setMeter) en zet het op window.__frameBudget.
export const frameBudget = createFrameBudget();
