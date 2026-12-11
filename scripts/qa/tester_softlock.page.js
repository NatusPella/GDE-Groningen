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
// een verre sprong zet het laadscherm aan, dat pauzeert het spel. #1450 (G28, 11-12): 60 s was te kort op een drukke machine; M27, M28 en F6
// faalden in de herhaling van batch 262-283 alleen omdat het laadscherm na een sprong van 3 km nog stond (spel op pauze, de teller telt dan
// terecht niet). Nu tot 240 s, en de wachttijd staat in de uitslag (laadWacht).
let laadWacht = 0;
const ready = async () => { const t0 = performance.now(); for (let i = 0; i < 960 && (w.paused || w.uiPaused); i++) await sleep(250); laadWacht = Math.round((performance.now() - t0) / 100) / 10; await sleep(300); };
const calm = async () => { try { w.safetyActions.releaseAll(); } catch (e) { /* weg */ } cine.skipAllCinematics(); w.pendingRespawn = null; await sleep(150); };
const steps = St.steps;
const out = { gestart: true, stappen: steps.length, perStap: [], scenario: {}, fouten: [] };

// Een stap zonder overslag speelt zijn scene in echte tijd: de watchdog moet hem echt beeindigen (film weg na 180 s, daarna na 900 s stilstand afronden)
// #1450 (G28): de live simulatie (quiet uit) telt alleen stilstand met invoer en stelt de vraag "Zit je vast?". Een speler die vastzit
// drukt toetsen in (hier: W, alleen in de toestand van de invoer en alleen tijdens de simulatie, zonder event) en antwoordt Ja op de
// echte knop. Zonder dit bouwde de stilstand niets op en bleef F6 (verre reis, noSkip) op de hint staan: een fout in de test, niet in het spel.
const liveSim = (secs) => { const k = w.input && w.input.keys; const had = k && k.has('KeyW'); if (k && !had) k.add('KeyW'); try { return St.softlockSim(secs, 0.5, false); } finally { if (k && !had) k.delete('KeyW'); } };
const jaKnop = () => { const b = document.querySelector('[data-sk="ja"]'); return b && b.offsetParent !== null ? b : null; };
async function noSkipLive(s, r) {
  try {
    if (!St.jump(s.id === 'E' ? 'h16-oudwoude' : s.id)) { r.fout = 'jump mislukt'; r.ok = false; return r; }
    if (s.id === 'E') { await sleep(1000); if ((St.current() || {}).id === 'h16-oudwoude') St.complete(); await sleep(1500); r.viaAfscheid = (St.current() || {}).id; }
    if (s.id !== 'M00') { const b = body(); b.x += 3000; me().x = b.x; }
    await sleep(1500); await ready();
    r.huidig = (St.current() || {}).id;
    for (let i = 0; i < 60 && !cine.isCinematicActive() && s.id === 'M00'; i++) await sleep(250);
    r.film0 = cine.isCinematicActive();
    let sim = liveSim(260);
    r.vraagGezien = 0;
    await sleep(3000);
    r.film1 = cine.isCinematicActive();
    let rondes = 0;
    for (; rondes < 8 && (St.current() || {}).id === r.huidig; rondes++) { sim = liveSim(400); (r.rondeLog = r.rondeLog || []).push({ t: Math.round(sim.t), rungs: sim.rungs, id: sim.id, film: cine.isCinematicActive(), busy: St.softlockBusy ? St.softlockBusy() : null, gids: w.storyGuide ? Math.round(dist(body(), w.storyGuide)) : null }); await sleep(1500); const b = jaKnop(); if (b) { r.vraagGezien++; if (!r.vraagTekst) r.vraagTekst = (b.parentElement || b).textContent.trim().slice(0, 120); b.click(); } await sleep(13500); }   // echte tijd tussendoor: de aankomstscene speelt en de stap rondt zichzelf af
    r.rondes = rondes;
    r.na = (St.current() || {}).id || (St.current() || {}).end || null;
    r.film2 = cine.isCinematicActive();
    r.gedwongen = r.na !== r.huidig;
    r.terminal = r.gedwongen ? 'afgerond-of-gedwongen' : 'hint';
    r.ok = r.gedwongen;
  } catch (e) { r.fout = String(e && e.message || e).slice(0, 120); r.ok = false; }
  return r;
}

async function perStep(s) {
  const r = { id: s.id, kind: s.kind, goal: s.goal ? s.goal.type : 'mission', noSkip: !!s.noSkip || ['opening', 'afscheid', 'epilogue'].includes(s.goal && s.goal.type) };
  if (r.noSkip) return noSkipLive(s, r);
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
    r.stil1 = Math.round(sim.t);
    r.laadWacht = laadWacht;
    // #1450 (G28): telt de stilstand niet op, dan staat hier waarom (pauze, film, missie, kaart, gesprek, ...)
    if (!r.hint) r.waarom = St.swapInfo ? St.swapInfo() : null;
    sim = St.softlockSim(130);
    const g = w.storyGuide;
    r.naBring = g ? Math.round(dist(body(), g)) : null;
    r.gebracht = !g || r.naBring < 80 || sim.id !== s.id;
    // 2. bij het doel en nog stil: overslaan aangeboden, eis geleend, of (zonder overslag) wachten
    sim = St.softlockSim(250);
    r.terminal = sim.id !== s.id ? 'afgerond' : sim.skipForced ? 'skip-aangeboden' : (r.gate = sim.gate) === null && s.kind === 'mission' ? 'geleend-of-vrij' : sim.canSkip ? 'skip-kan' : 'hint';
    if (sim.id === s.id && sim.canSkip) {
      r.skipOk = St.skip(false);
      for (let i = 0; i < 20 && (St.current() || {}).id === s.id; i++) await sleep(250);   // #1450 (G28): de stap gaat pas door in het volgende verhaalbeeld
      r.naSkip = (St.current() || {}).id || null;
      r.skipDone = St.save ? (((St.save() || {}).done) || []).includes(s.id) : null;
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
if (mode === 'batch') pick.push(...steps.slice(Number(TB.from || 0), Number(TB.to || steps.length)));
else if (TB.ids) for (const id of TB.ids) pick.push(steps.find((x) => x.id === id));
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
if (mode !== 'scenario' && mode !== 'nurscen') {
  const lim = Number(TB.max || 400);
  for (const s of pick.filter(Boolean).slice(0, lim)) out.perStap.push(await perStep(s));
}

// ---- losse scenario's ----
async function scen(name, fn) { try { out.scenario[name] = await fn(); } catch (e) { out.scenario[name] = { ok: false, fout: String(e && e.message || e).slice(0, 160) }; } }
if (mode === 'scenario' || mode === 'nurscen' || mode === 'alles' || TB.scenario) {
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
  // de eis aan het spel zelf: elke eis die het spel kan lenen komt er echt (de winkel, de huurboot, de klok)
  await scen('eisen-lenen', async () => {
    const RQ = await import('/js/missionrequirements.js');
    St.jump('M05'); await sleep(700); await ready(); await calm();
    const res = {};
    for (const key of ['weapon', 'bike', 'car', 'racecar', 'heist', 'boat', 'night']) {
      try {
        if (key === 'night') w.clock = 12;
        const l = St.softlockLend(key);
        await sleep(300);
        const q = RQ.REQUIREMENTS[key];
        res[key] = !!(q && q.met(w)) || !!(l && l.waived);   // gehaald, of door het verhaal vrijgesteld
      } catch (e) { res[key] = 'fout: ' + String(e.message || e).slice(0, 60); }
    }
    return { ok: Object.values(res).every((v) => v === true), res };
  });
  // de kost van M03 (150 euro) zonder geld: het spel schiet voor
  await scen('m03-kost', async () => {
    St.jump('M03'); await sleep(700); await ready(); await calm();
    w.money = 0;
    const cur = (St.current() || {}).id;
    msgs.length = 0;
    const sim = St.softlockSim(700);
    return { ok: cur === 'M03' && w.money >= 150, cur, geld: w.money, melding: msgs.find((m) => /voor/.test(m)) || null, sim };
  });
  // bewaren en laden via de volledige savegame midden in een stap
  await scen('savegame-vol', async () => {
    const SG = await import('/js/savegame.js');
    St.jump('h5d-melken'); await sleep(700); await ready(); await calm();
    const id0 = (St.current() || {}).id;
    const geld0 = w.money = 4321;
    const bewaard = SG.saveGame(w, { toast: false, manual: true });
    await sleep(400);
    w.money = 7; const bb = body(); bb.x += 2500; me().x = bb.x;
    const geladen = SG.loadLatestSave(w);
    await sleep(800); await ready(); await calm();
    const id1 = (St.current() || {}).id;
    const b2 = body(); b2.x += 3000; me().x = b2.x;
    St.softlockSim(300);
    const g = w.storyGuide;
    return { ok: !!bewaard && id0 === id1 && w.money === geld0 && !!g && dist(body(), g) < 80, bewaard: !!bewaard, geladen: !!geladen, id0, id1, geld: w.money, afstand: g ? Math.round(dist(body(), g)) : null };
  });
  // beeld: de melding en het menu met de knop, en de knop echt indrukken
  await scen('beeld-knop', async () => {
    const PM = await import('/js/pausemenu.js');
    St.jump('h1x-kopieer'); const b = body(); b.x += 3000; me().x = b.x; await sleep(700); await ready(); await calm();
    msgs.length = 0;
    St.softlockSim(125);
    await sleep(1500);
    console.log('[capture] softlock-melding');
    await sleep(1500);
    w.addMessage('Zit je vast? Open het menu, kies Spel, Overzicht, Vastgelopen: daar zet je jezelf bij het doel of sla je de stap over.', 9);
    await sleep(1800);
    console.log('[capture] softlock-melding2');
    await sleep(1200);
    PM.openPauseMenu('overzicht'); await sleep(1800);
    const knop = document.querySelector('[data-action="bring-goal"]');
    const vrij = document.querySelector('[data-action="unstuck"]');
    const tekst = knop ? knop.textContent.trim().replace(/\s+/g, ' ') : null;
    if (knop) { knop.scrollIntoView({ block: 'center' }); await sleep(600); }
    console.log('[capture] softlock-menu');
    await sleep(1200);
    const voor = w.storyGuide ? Math.round(dist(body(), w.storyGuide)) : null;
    if (knop) knop.click();
    await sleep(1200); await ready();
    const na = w.storyGuide ? Math.round(dist(body(), w.storyGuide)) : null;
    console.log('[capture] softlock-na-knop');
    await sleep(800);
    return { ok: !!knop && !!vrij && voor > 500 && na !== null && na < 80, tekst, vrij: vrij ? vrij.textContent.trim().replace(/\s+/g, ' ') : null, voor, na, melding: msgs.find((m) => /Vastgelopen/.test(m)) || null };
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
