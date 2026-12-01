// Page half van scripts/qa/tester_bugs.mjs --check=softlock (01-12, docs/SOFTLOCK-VRIJ-01-12.md): het softlockvangnet in het echte spel.
// Per verhaalstap (alle stappen van akte 1, een steekproef uit de rest en elk doeltype): spring erheen, zet de speler 3 km weg,
// laat het vangnet seconden stilstand doorlopen (story.js softlockTick via __story.softlockSim) en meet: de hint, het naar het doel
// brengen, het overslaan aanbieden (en echt overslaan), het lenen van een eis, het gedwongen afronden van een stap zonder overslag.
// Daarna losse scenario's: een hangende film, een lopende missie (Missie stoppen en stilstand), doodgaan, bewaren en laden midden in een stap.
// Opties (--opts): {"mode":"akte1"|"steekproef"|"scenario"|"alles","max":n,"ids":["M05",...]}. Uitvoer: JSON in de [perf-script]-regel (results.softlock).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const TB = window.__tb || {};
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d); i++) await sleep(500);
const D = window.__debug; const w = D.world;
const cine = await import('/js/cinematics.js');
const { hoofdspeler } = await import('/js/players.js');
const St = window.__story;
const msgs = [];
const addMsg = w.addMessage.bind(w);
w.addMessage = (t, ...r) => { msgs.push(String(t).slice(0, 90)); return addMsg(t, ...r); };

const ss = document.getElementById('start-screen');
for (let i = 0; i < 120; i++) {
  if (ss && ss.classList.contains('visible')) { if (window.__menuStart) window.__menuStart('nieuw'); await sleep(2500); if (!ss.classList.contains('visible')) break; } else await sleep(500);
}
for (let i = 0; i < 60 && !document.body.classList.contains('game-started'); i++) await sleep(500);
await sleep(2000);
const me = () => hoofdspeler(w);
const body = () => me().inVehicle || me();
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const ready = async () => { for (let i = 0; i < 240 && (w.paused || w.uiPaused); i++) await sleep(250); await sleep(300); };   // een verre sprong zet het laadscherm aan, dat pauzeert het spel
const calm = async () => { try { w.safetyActions.releaseAll(); } catch (e) { /* weg */ } cine.skipAllCinematics(); w.pendingRespawn = null; await sleep(150); };
const steps = St.steps;
const out = { gestart: true, stappen: steps.length, perStap: [], scenario: {}, fouten: [] };

async function perStep(s) {
  const r = { id: s.id, kind: s.kind, goal: s.goal ? s.goal.type : 'mission', noSkip: !!s.noSkip || ['opening', 'afscheid', 'epilogue'].includes(s.goal && s.goal.type) };
  try {
    if (!St.jump(s.id)) { r.fout = 'jump mislukt'; return r; }
    // meteen weg, voor het eerste beeld: een reisstap is anders al af omdat de sprong je naast het doel zet
    const b = body(); b.x += 3000; b.y += 1500; me().x = b.x; me().y = b.y;
    await sleep(700); await ready(); await calm();
    const g0 = w.storyGuide;
    r.gids = !!g0;
    r.huidig = (St.current() || {}).id;
    if (r.huidig !== s.id) { r.fout = 'stap niet aan de beurt na de sprong: ' + r.huidig; }
    msgs.length = 0;
   
    let sim = St.softlockSim(130);

    r.hint = msgs.some((m) => /Vastgelopen/.test(m));
    sim = St.softlockSim(130);
    const g = w.storyGuide;
    r.naBring = g ? Math.round(dist(body(), g)) : null;
    r.gebracht = !g || r.naBring < 80 || sim.id !== s.id;
    // 2. bij het doel en nog stil: overslaan aangeboden, eis geleend, of (zonder overslag) wachten
    sim = St.softlockSim(250);
    r.terminal = sim.id !== s.id ? 'afgerond' : sim.skipForced ? 'skip-aangeboden' : (r.gate = sim.gate) === null && s.kind === 'mission' ? 'geleend-of-vrij' : sim.canSkip ? 'skip-kan' : 'hint';
    if (sim.id === s.id && sim.canSkip) {
      r.skipOk = St.skip(false);
      await sleep(200);
      r.naSkip = (St.current() || {}).id || null;
      r.skipEchtVerder = r.naSkip !== s.id;
    }
    // 3. een stap zonder overslag: na een kwartier stilstand gedwongen af
    if (r.noSkip && sim.id === s.id) {
      await calm();
      sim = St.softlockSim(1000);
      r.gedwongen = sim.id !== s.id;
    }
    r.ok = r.gebracht && (r.terminal !== 'hint' || r.noSkip) && (r.skipOk === undefined || (r.skipOk && r.skipEchtVerder)) && (!r.noSkip || r.gedwongen !== false);
  } catch (e) { r.fout = String(e && e.message || e).slice(0, 120); r.ok = false; }
  return r;
}

const mode = TB.mode || 'akte1';
const pick = [];
if (TB.ids) for (const id of TB.ids) pick.push(steps.find((x) => x.id === id));
else {
  const firstPart = steps[0].part;
  const akte1 = steps.filter((x) => x.part === firstPart);
  const rest = steps.filter((x) => x.part !== firstPart);
  const types = new Map();
  for (const x of rest) { const k = x.kind === 'mission' ? 'mission' : x.goal.type; if (!types.has(k)) types.set(k, x); }
  const sample = rest.filter((_, i) => i % 9 === 0);
  const set = new Set();
  if (mode === 'akte1' || mode === 'alles') akte1.forEach((x) => set.add(x));
  if (mode === 'steekproef' || mode === 'alles') { [...types.values(), ...sample].forEach((x) => set.add(x)); steps.filter((x) => x.noSkip || x.goal && ['opening', 'afscheid', 'epilogue'].includes(x.goal.type)).forEach((x) => set.add(x)); }
  pick.push(...[...set]);
}
if (mode !== 'scenario') {
  const lim = Number(TB.max || 400);
  for (const s of pick.filter(Boolean).slice(0, lim)) out.perStap.push(await perStep(s));
}

// ---- losse scenario's ----
async function scen(name, fn) { try { out.scenario[name] = await fn(); } catch (e) { out.scenario[name] = { ok: false, fout: String(e && e.message || e).slice(0, 160) }; } }
if (mode === 'scenario' || mode === 'alles' || TB.scenario) {
  // een hangende film wordt weggehaald (releaseAll) en na de limiet ook door het vangnet
  await scen('film-hangt', async () => {
    St.jump('M01'); await sleep(700); await calm();
    const ok = cine.playCinematic({ id: 'softlock-test', priority: 5, duration: 9999, pause: false, letterbox: true, skippable: false, lines: [] });
    await sleep(300);
    const voor = cine.isCinematicActive();
    w.safetyActions.releaseAll(); await sleep(200);
    return { ok: !!voor && !cine.isCinematicActive(), gestart: ok, voor, na: cine.isCinematicActive() };
  });
  // Missie stoppen werkt: tijdens een lopende missie, met een film erbovenop en in een voertuig
  await scen('missie-stoppen', async () => {
    St.jump('M01', { start: true }); await sleep(1500);
    const actief = w.safetyActions.missionActive();
    const r1 = actief && w.safetyActions.cancelMission();
    await sleep(300);
    const na = w.safetyActions.missionActive();
    St.jump('M01', { start: true }); await sleep(1500);
    cine.playCinematic({ id: 'softlock-test2', priority: 5, duration: 9999, skippable: false, lines: [] });
    await sleep(200);
    w.safetyActions.releaseAll();
    const r2 = w.safetyActions.missionActive() ? w.safetyActions.cancelMission() : null;
    await sleep(300);
    return { ok: !!actief && !!r1 && !na && !w.safetyActions.missionActive(), actief, r1, na, metFilm: { r2, nog: w.safetyActions.missionActive() } };
  });
  // een missie waarin de speler een kwartier stilstaat wordt gestopt (een fase die nooit eindigt)
  await scen('missie-fase-vast', async () => {
    St.jump('M01', { start: true }); await sleep(1500);
    const actief = w.safetyActions.missionActive();
    msgs.length = 0;
    const sim = St.softlockSim(1000);
    await sleep(200);
    return { ok: !!actief && !w.safetyActions.missionActive() && msgs.some((m) => /lang stilstond/.test(m)), actief, nog: w.safetyActions.missionActive(), melding: msgs.find((m) => /lang stilstond/.test(m)) || null, sim };
  });
  // doodgaan midden in een stap: de stap blijft, de speler staat weer op straat
  await scen('doodgaan', async () => {
    St.jump('N1'); const bb0 = body(); bb0.x += 2500; me().x = bb0.x; await sleep(700); await ready(); await calm();
    const id0 = (St.current() || {}).id;
    w.health = 0;
    for (let i = 0; i < 80 && !(w.health > 0 && !w.pendingRespawn); i++) await sleep(250);
    await sleep(500);
    return { ok: w.health > 0 && !w.pendingRespawn && (St.current() || {}).id === id0, health: w.health, stap: (St.current() || {}).id, id0 };
  });
  // Vastgelopen, Breng me bij het doel: de knop werkt midden in een voertuig en met geld op 0
  await scen('knop-bring', async () => {
    St.jump('h1x-kopieer'); const b = body(); b.x += 4000; me().x = b.x; await sleep(700); await calm();
    w.money = 0;
    const diag = { soft: St.softlock(), cur: (St.current() || {}).id, guide: !!w.storyGuide, pend: !!w.pendingRespawn, missie: w.safetyActions.missionActive() };
    const ok = w.safetyActions.bringToGoal();
    await sleep(300);
    const g = w.storyGuide;
    return { ok: !!ok && !!g && dist(body(), g) < 80, ok0: ok, diag, afstand: g ? Math.round(dist(body(), g)) : null, kan: w.safetyActions.canBringToGoal() };
  });
  // Vastgelopen, Zet me vrij: haalt ook een minigame weg (de activiteiten-haak) en werkt met een open pauzemenu-staat
  await scen('zet-me-vrij', async () => {
    St.jump('N1'); await sleep(700); await calm();
    w.activityGame = 'test'; w.minigameUntil = w.time + 99;
    const ok = w.safetyActions.unstuck();
    await sleep(300);
    return { ok: !!ok && !w.activityGame && !(w.minigameUntil > w.time), ok0: ok, activityGame: w.activityGame };
  });
  // bewaren en laden midden in een stap: dezelfde stap, het vangnet blijft werken
  await scen('bewaar-laad', async () => {
    St.jump('h5d-melken'); await sleep(700); await ready(); await calm();
    const S = await import('/js/story.js');
    const id0 = (St.current() || {}).id;
    const d = JSON.parse(JSON.stringify(S.getStorySave()));
    S.applyStorySave(d); await sleep(500); await ready(); await calm();
    const id1 = (St.current() || {}).id;
    const b = body(); b.x += 3000; me().x = b.x;
    const sim = St.softlockSim(300);
    const g = w.storyGuide;
    return { ok: id0 === id1 && !!id0 && !!g && dist(body(), g) < 80, id0, id1, sim, afstand: g ? Math.round(dist(body(), g)) : null };
  });
  // een stap zonder overslag wordt gedwongen afgerond (de opening, het afscheid, de laatste kaart, het slot): het echte afrondpad
  await scen('gedwongen', async () => {
    const res = [];
    for (const id of ['F6', 'E', 'h16-oudwoude']) {
      if (!steps.find((x) => x.id === id)) continue;
      St.jump(id); await sleep(700); await ready(); await calm();
      const voor = (St.current() || {}).id;
      const klaar = St.softlockForce();
      await sleep(400);
      res.push({ id, voor, klaar, na: (St.current() || {}).id || (St.current() || {}).end || null });
    }
    return { ok: res.some((x) => x.klaar), res };   // de opening en F6 spelen in echte tijd door en eindigen dan zelf; hier telt dat het afrondpad werkt
  });
  // geld op 0 bij een eis (een wapen): het spel leent in plaats van over te slaan
  await scen('geldtekort-eis', async () => {
    const gated = steps.filter((x) => x.kind === 'mission').find((x) => ['M07', 'M12', 'M15'].includes(x.id)) || steps.find((x) => x.kind === 'mission');
    const res = [];
    for (const id of ['M06', 'M05', 'M11', 'M07']) {
      if (!steps.find((x) => x.id === id)) continue;
      St.jump(id); await sleep(700); await ready(); await calm();
      w.money = 0; w.clock = 12;   // overdag: een missie die de nacht nodig heeft heeft nu een eis
      let sim0 = St.softlockSim(0.5);
      for (let i = 0; i < 40 && !sim0.gate; i++) { await sleep(300); sim0 = St.softlockSim(0.5); }
      if (!sim0.gate) { res.push({ id, gate: null }); continue; }
      const bb = body(); bb.x += 100; me().x = bb.x; // dichtbij, maar niet erop
      msgs.length = 0;
      const sim = St.softlockSim(600);
      res.push({ id, gate: sim0.gate, na: sim.gate, geleend: msgs.some((m) => /geleend|voor/.test(m)), skipForced: sim.skipForced });
    }
    return { ok: res.filter((x) => x.gate).every((x) => x.na === null), res, gated: gated && gated.id };
  });
}
out.verloren = out.perStap.filter((x) => !x.ok).map((x) => x.id);
out.samenvatting = { stappen: out.perStap.length, ok: out.perStap.filter((x) => x.ok).length, verloren: out.verloren.length };
return JSON.stringify({ results: { softlock: out } });
