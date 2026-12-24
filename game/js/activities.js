// Free-roam activities outside the story: carbid schieten on a field in the
// Ommelanden (carbid.js), the botsautootjes on the kermis at the Grote Markt
// (kermis.js), the hidden little things around town (geheimen.js), the
// drift zones, and Minigames batch 1: discgolf and pitch & putt around the
// Stadspark, the skatepark there and the kart track at Kardinge; batch 2: the
// swimming pool, the climbing tower and the water-ski lake (standactivity.js); the flying school on Eelde (vliegschool.js). One
// list, so the prompts, the E key, the frame loop, the maps, Ubbo and the
// spot check each have a single hook here instead of one per activity.
//
// An activity: { id, init(w), spots() -> [{ x, y, name, id }], prompt(w),
// secondary(w), interact(w) -> handled, active() -> its minigame runs, quit(w),
// update(dt, w) while active (instead of the player update), tick(dt, w)
// every frame, camera(w) while active, and for the maps: layer, legend
// { kind, label, note }, icon(ctx, s), mapSub(spot, w), ubbo(w) }. An activity
// that is not in todo.js's catalogue yet brings its own row for Activiteiten
// with `todo` { key, group, icon, title, meta, kicker, text, rows, open(w) }
// (#436, the reuzenrad: todoui.js asks activities.js for those rows).
// While a minigame runs, `world.activityGame` is its id; it claims the
// mouse buttons, number keys and Space through `world.minigameUntil`.
import { CARBID } from './carbid.js';
import { relevantActivities } from './activityfilter.js';
import { activityVisible } from './featurereveal.js'; // 22-11: wat bij een wereld hoort die het verhaal nog niet opende, staat niet in de legenda, op de kaart of in Te doen
import { KERMIS } from './kermis.js';
import { HOOGVLIEGER } from './reuzenrad.js';
import { GEHEIMEN } from './geheimen.js';
import { DRIFT_ZONE } from './driftzone.js';
import { DISCGOLF } from './discgolf.js';
import { PITCHPUTT } from './pitchputt.js';
import { TRAINING_ACT } from './voetbaltrainingrun.js';
import { PENALTY } from './penalty.js'; // de penaltyserie in de Euroborg (#981)
import { VOETBAL } from './voetbal.js'; // de voetbalwedstrijd in de Euroborg (#981)
import { SKATEPARK } from './skatepark.js';
import { KARTBAAN } from './kartbaan.js';
import { ZWEMBAD } from './zwembad.js';
import { KLIMTOREN } from './klimtoren.js';
import { WATERSKI } from './waterski.js';
import { CARILLON_GAME } from './carillon.js';
import { PANNENKOEK } from './pannenkoek.js';
import { HENGELEN } from './hengelen.js';
import { BOEREN } from './boerderijgast.js'; // het boerenwerk van een gast op zijn eigen akker (#434)
import { WANDELING } from './wandeling.js';
import { SNACKKETEN } from './snackketen.js';
import { EVENEMENTEN } from './evenementenact.js';
import { REGATTA_GAME } from './regatta.js';
import { RINGRACE } from './ringrace.js';
import { VLIEGSCHOOL } from './vliegschool.js';
import { SAFEHUIS } from './safehuizen.js';
import { PVP_ARENA_ACT } from './multiplayerpvpwereld.js'; // de PvP-minigame in Samen spelen (#454)
import { maakVluchtdienst, vluchtStap, vluchtStand, vluchtUitslag, dichtstbijVeld, puntOpStrip, vluchtTussenVelden } from './arcadeplane.js';
import { maakVaardienst, vaarStap, vaarStand, vaarUitslag } from './zeilvaren.js';
import { kadesLangsRoute, margeVoorDienst, dienstBordRij } from './simdienst.js';
import { departure, approach, vluchtLoon } from './luchtverkeer.js'; // de toren en de beloning van de vluchtdienst (#492)
import { loopbaanVerdien } from './loopbaanlive.js';
import { isExamenBeurt, examenRit, maakExamenDienst, examenStap, examenOordeel, examenRegel, EXAMEN_BONUS, EXAMEN_SET, EXAMEN_STAT } from './examenvlucht.js'; // elke derde vlucht is een examenvlucht langs de velden (#1635, #1693)
import { getStat, recordStat, recordUnique } from './achievements.js';
import { KADEDIENST_NAAM, KADEDIENST_TOETS, isRondvaartboot, kadedienstLoon } from './kadedienst.js'; // kwaliteitsronde 0.70, S11 (#1478)
import { spawnJobBoat } from './sidejobkit.js';
import { BOAT_KINDS } from './boattypes.js';
import { pickTrip, getSharedNet } from './vaarnet.js';
import { ensureVaarnetLoaded } from './vaarload.js';
import { fetchJsonCached } from './jsoncache.js';
import { isShopOpen } from './shopui.js';
import { GAST_ACTIVITEITEN, LICHAAM_LOKAAL, MELDING_ALLEEN_OPENER } from './coopgast.js';
import { waarschuwVoorStart, samenWaarschuwing, samenStatus } from './coopstatus.js';
import { toonEigenPlan } from './samenplan.js'; // (#684) de eigen-plan-kaart voor een gast
import { isCinematicActive, showBanner } from './cinematics.js';
import { getScene } from './scene3d.js';
import { showCard } from './hudcards.js';
import { gameUi, mgThema, createBoard, key, stopPressed } from './minigamekit.js';
import { toonStartkaart, startkaartRegel } from './startkaart.js';
import { standaardTodo } from './activitytodo.js';
import { activityBlock, iconDisc, dienstVoertuigVrij, DIENST_API } from './activitykit.js';
import { figures } from './coopclient.js'; // Samen spelen (#1563): de gasten van deze wereld, voor de dienstboot van de kade
import { dienstBootWeg, dienstBootNodig } from './kadebootplan.js';
import { lichaamVan } from './coopbestuur.js'; // Samen spelen (#1568): de dienst van een gast in zijn eigen voertuig
import { registerBusyProbe, registerQuitHook } from './busy.js';
import { hoofdspeler } from './players.js';
import { getSettings } from './settings.js';
import { cleanDifficulty } from './difficulty.js'; // #800: diensten volgen de moeilijkheidsstand
import { registreerGastReset } from './gastreset.js'; // een gast zonder host houdt zijn dienst niet vast (golf 4, audit B1)
export { activityBlock, iconDisc };

Object.assign(gameUi, { getScene, showBanner, showCard });

// --- simulator services (#444): the flight and the boat service in the world ----------------
// The rules live in simdienst.js, arcadeplane.js and zeilvaren.js (pure, with tests). This is
// only the start: walk to the Kist on the field or to a boat at a jetty, press E (you board and
// the service starts), and the board shows the next stop. The player keeps the controls: the
// activity does not take the game over (active() is false), like the regatta. Backspace stops.
// Samen spelen: the service belongs to whoever opened the game. A guest cannot start it (not in
// GAST_ACTIVITEITEN) and sees no board, because his tick does not run.
let havens = null;
function laadHavens() {
  if (havens || typeof fetch === 'undefined' || typeof location === 'undefined') return;
  havens = [];
  fetchJsonCached('marinas.json').then((j) => { if (j && Array.isArray(j.marinas)) havens = j.marinas; }).catch(() => {});
}

// The nearest marina within the jetties (as the regatta does, regattaplas.js kiesPlek).
function havenBij(w, vk = null) { // vk: het voertuig van een gast (Samen spelen, #1568); zonder: dat van de speler
  const p = hoofdspeler(w), v = vk || p.inVehicle;
  const x = v ? v.x : p.x, y = v ? v.y : p.y;
  let best = null;
  for (const m of havens || []) {
    const d = Math.hypot(m.x - x, m.y - y);
    if (d < 120 && (!best || d < best.d)) best = { m, d };
  }
  return best ? { x: best.m.x, y: best.m.y, naam: best.m.name } : null;
}

// The Kist as arcadeplane.js reads it (v.plane comes from attachPlane).
function vliegtuigStaat(v) {
  const p = v.plane || {};
  return {
    x: v.x, y: v.y, z: v.z, speed: Math.abs(v.speed || 0), onGround: !!v.onGround,
    roll: p.roll || 0, flaps: p.flaps || 0, gear: p.gear !== false, landing: p.landing || null,
    crashed: !!(p.crashed || v.wrecked),
  };
}

function dienstStats(u) {
  const stats = [['Halten', `${u.gehaald}/${u.totaal}`], ['Op tijd', `${u.punctueel}%`], ['Veilig', `${u.veilig}%`], ['Punten', String(u.punten)]];
  if (u.landing) stats.push(['Landing', u.landing === 'zacht' ? 'zacht' : 'hard']);
  if (u.gemist) stats.push(['Gemist', String(u.gemist)]);
  if (u.medaille) stats.push(['Medaille', u.medailleNaam]);
  return stats;
}

// De diensten per id, voor de haken van coopnet.js (een verzoek van een gast, een bericht van de gastheer, E van een gast in zijn voertuig).
function zetDienstHaken(w) {
  w.coopDienstVerzoek = (slot, b) => { const a = b && DIENST_API.get(b.id); return !!a && a.verzoek(w, slot, b); };
  w.coopDienstBericht = (b) => { const a = b && DIENST_API.get(b.id); return !!a && a.bericht(w, b); };
  w.coopDienstE = (slot) => { for (const a of DIENST_API.values()) if (a.e && a.e(w, slot)) return true; return false; };
}

// One service as an activity: the start, the board and the result. cfg supplies the vehicle.
function dienstActiviteit(cfg) {
  let worldRef = null;
  let run = null;
  let board = null;

  const plek = (w, vk = null) => { try { return cfg.plek(w, vk); } catch (e) { return null; } };

  // The vehicle for this service: the one the player is in, or a free one standing at the start
  // spot (the Kist on the field, a boat at the jetty) so E can board it.
  function voertuig(w) {
    const p = hoofdspeler(w);
    if (cfg.inVoertuig(p.inVehicle)) return p.inVehicle;
    let best = null;
    for (const v of w.vehicles) {
      if (!cfg.inVoertuig(v) || !dienstVoertuigVrij(v)) continue;
      const d = Math.hypot(v.x - p.x, v.y - p.y);
      if (d <= cfg.instap && (!best || d < best.d)) best = { v, d };
    }
    return best ? best.v : null;
  }

  function dichtbij(w, v) {
    const s = plek(w);
    const p = v || hoofdspeler(w).inVehicle;
    if (!s || !p) return null;
    return Math.hypot(p.x - s.x, p.y - s.y) <= cfg.reik ? s : null;
  }

  function start(w) {
    if (run) return false;
    const v = hoofdspeler(w).inVehicle;
    if (!cfg.inVoertuig(v)) { w.addMessage(cfg.stapIn, 3); return false; }
    const s = dichtbij(w, v);
    if (!s) { w.addMessage(cfg.geenPlek, 3); return false; }
    // #800: de stand van deze speler bij de start; de diensttijd en de medailles volgen hem
    const mode = cleanDifficulty(getSettings().difficulty);
    const d = cfg.maak(w, v, s, mode);
    if (!d) { w.addMessage(cfg.geenRoute, 3); return false; }
    run = { d, v, mode, flash: '', flashT: 0, bad: false, klok: 0 };
    if (!board) board = createBoard(mgThema(cfg.id) ? cfg.id : cfg.titel, cfg.accent); // een dienst met een thema (#453) haalt titel, kleur en icoon uit de tabel
    board.show();
    // #678: één standaard startkaart (doel, medailles, beloning, samen, record) voor elke dienst
    toonStartkaart(w, cfg.id);
    return true;
  }

  function stop(w, { afgebroken = false } = {}) {
    const r = run;
    if (!r) return;
    run = null;
    if (w.dienstDoel && w.dienstDoel.id === cfg.id) w.dienstDoel = null;
    if (board) board.hide();
    if (afgebroken) { w.addMessage('Dienst gestopt', 2.5); return; }
    // #800: de uitslag en de medaille van deze dienst komen uit de stand van de speler
    toonUitslag(w, cfg.uitslag(r.d, r.mode), r);
  }

  function toonUitslag(w, u, r) {
    // een dienst met een beloning (#492) betaalt pas na een geslaagde dienst; de dienst zelf
    // bepaalt het bedrag (cfg.beloning) en betaalt nooit via world.money
    const geld = cfg.beloning ? cfg.beloning(w, u, r) : 0;
    gameUi.showBanner({
      kind: u.medaille ? 'pass' : 'fail',
      title: (u.medaille === 3 ? `${cfg.label} met goud` : u.medaille ? `${cfg.label} gehaald` : `${cfg.label} zonder medaille`).toUpperCase(),
      reason: u.mislukt === 'gemist' ? `De bestemming is niet gehaald: ${u.gemist ? `${u.gemist} kade(s) gemist` : 'geen landing'}, ${Math.round(u.seconden)} s onderweg`
        : u.medaille ? 'Alle halten van de dienstregeling, zonder brokken' : 'Let op de halten, de tijd en de snelheid',
      stats: dienstStats(u),
      reward: geld || 0,
    });
  }

  function meld(e, run) {
    run.bad = false;
    if (e.soort === 'halte') {
      run.flash = e.opTijd ? `${e.halte.naam}: gehaald, op tijd` : `${e.halte.naam}: gehaald, ${Math.round(e.late)} s te laat`;
      run.flashT = 4;
    } else if (e.soort === 'gemist') {
      run.flash = `${e.halte.naam} gemist`; run.flashT = 5; run.bad = true;
    } else if (e.soort === 'tehard') {
      run.flash = `Te hard: ${e.snelheid} m/s (max ${e.max})`; run.flashT = 4; run.bad = true;
    } else if (e.soort === 'mislukt') {
      run.flash = e.reden === 'crash' ? 'Crash: de dienst stopt' : e.reden === 'gemist' ? 'Bestemming gemist: de dienst stopt' : 'De dienst stopt'; run.flashT = 6; run.bad = true;
    } else if (e.soort === 'klaar') {
      // de vluchtdienst markeert een overvlucht als 'gemist' (#492): dan is er geen landing
      run.flash = run.d.mislukt === 'gemist' ? 'Bestemming gemist: geen beloning' : 'Dienst klaar'; run.flashT = 6;
    }
  }

  // wat het bord toont (het bord zelf, of voor een gast het bericht van de gastheer)
  function bordArgs(v, run) {
    const d = run.d, stand = cfg.stand(d);
    const rows = dienstBordRij(stand, { klok: run.klok, ...(cfg.extra ? cfg.extra(v) : {}) });
    // #623: de toren krijgt een eigen vertrek- en naderingsblok, los van de cijferrijen.
    const toren = cfg.rijen ? cfg.rijen(run.d, v) : [];
    const naar = run.d.naarNaam ? `<span>Naar <b>${run.d.naarNaam}</b></span>` : '';
    return {
      row: naar + rows.map(([k, val]) => `<span>${k} <b>${val}</b></span>`).join(''),
      extra: toren.length ? `<div style="display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font:13px var(--ds-font-tekst);margin:4px 0 2px">${toren.map(([k, val]) => `<b style="color:var(--mk-mission,#e8c93a);font-weight:normal">${k}</b><span>${val}</span>`).join('')}</div>` : undefined,
      cells: d.halten.map((h, i) => ({ t: `${i + 1}`, cls: i < d.i ? (d.gemist.some((g) => g.index === i) ? 'bad' : 'good') : i === d.i ? 'on' : '' })),
      meter: { v: stand.voortgang, text: `${Math.round(stand.voortgang * 100)}%` },
      flash: run.flash,
      bad: run.bad,
      help: cfg.help,
    };
  }
  function teken(v) {
    if (!board || !run) return;
    board.set(bordArgs(v, run));
  }

  // Een dienst met een eigen starttoets (cfg.startToets, de kadedienst): E blijft in- en uitstappen, de dienst start pas met die
  // toets in het juiste voertuig bij de plek. Zonder starttoets startte E de dienst in elke boot bij een jachthaven en stapte de
  // eerste E in de boot niet uit (kwaliteitsronde 0.70, S11).
  function startMetToets(w) {
    const input = w.input;
    if (!input || !input.wasPressed(cfg.startToets)) return;
    const v = hoofdspeler(w).inVehicle;
    if (!cfg.inVoertuig(v)) return;
    input.consume(cfg.startToets);
    if (!dichtbij(w, v) || (cfg.mag && !cfg.mag(w, v))) { w.addMessage(cfg.geenPlek, 3); return; }
    const why = activityBlock(w);
    if (why) { w.addMessage(why, 2.5); return; }
    start(w);
  }

  // ---- Samen spelen (#1568): elke speler kan een dienst doen --------------------------------------------------------------
  // Een gast zit in een vrij toestel of een rondvaartboot dat hij zelf bestuurt (coopbestuur.js). Zijn dienst loopt bij wie het spel opende, per
  // speler (gastRuns): die rekent met dezelfde regels als solo (cfg.stap) en stuurt het bord; de uitslag en de beloning zijn van de gast zelf.
  const gastRuns = new Map(); // gastheer: plek -> run
  let gastMeldt = false;      // gast: een dienst loopt (de gastheer rekent)
  let gastStandGemeld = null; // gast: de stand die de gastheer al kent
  // Zonder host (audit B1): bord en doel van de gast verdwijnen en hij kan opnieuw starten, ook na een hostwissel.
  registreerGastReset('dienst-' + cfg.id, (w) => { if (!gastMeldt && !gastStandGemeld) return; gastMeldt = false; gastStandGemeld = null; if (w.dienstDoel && w.dienstDoel.id === cfg.id) w.dienstDoel = null; if (board) board.hide(); });
  const naarGast = (w, slot, body) => { if (w.coopDienstNaar) w.coopDienstNaar(slot, { id: cfg.id, ...body }); };

  function gastStart(w, slot, stand) {
    const f = lichaamVan(w, slot), v = f && f.inVeh;
    const nee = (tekst) => { naarGast(w, slot, { a: 'nee', tekst }); return false; };
    if (!f || gastRuns.has(slot)) return false;
    if (!cfg.inVoertuig(v)) return nee(cfg.stapIn);
    const s = plek(w, v);
    if (!s || Math.hypot(v.x - s.x, v.y - s.y) > cfg.reik || (cfg.mag && !cfg.mag(w, v))) return nee(cfg.geenPlek);
    const mode = cleanDifficulty(stand);
    const d = cfg.maak(w, v, s, mode);
    if (!d) return nee(cfg.geenRoute);
    gastRuns.set(slot, { d, v, mode, flash: '', flashT: 0, bad: false, klok: 0, zend: 0 });
    naarGast(w, slot, { a: 'start' });
    return true;
  }
  function gastEind(w, slot, afgebroken) {
    const r = gastRuns.get(slot);
    if (!r) return;
    gastRuns.delete(slot);
    naarGast(w, slot, { a: 'eind', afgebroken: !!afgebroken, uit: afgebroken ? null : JSON.parse(JSON.stringify(cfg.uitslag(r.d, r.mode))) });
  }
  function gastHostTick(dt, w) {
    for (const [slot, r] of [...gastRuns]) {
      const f = lichaamVan(w, slot), v = f && f.inVeh;
      if (!v || v !== r.v || !cfg.inVoertuig(v)) { gastEind(w, slot, true); continue; }
      if (r.flashT > 0 && (r.flashT -= dt) <= 0) { r.flash = ''; r.bad = false; }
      r.klok += dt;
      for (const e of cfg.stap(r.d, v, dt)) meld(e, r);
      if (r.d.klaar || r.d.mislukt) { gastEind(w, slot, false); continue; }
      r.zend -= dt;
      if (r.zend <= 0) {
        r.zend = 0.25;
        const h = r.d.halten && r.d.halten[r.d.i];
        naarGast(w, slot, { a: 'hud', b: bordArgs(v, r), doel: h && Number.isFinite(h.x) && Number.isFinite(h.y) ? { x: h.x, y: h.y, name: h.naam || cfg.label } : null });
      }
    }
  }
  // De gastheer: een verzoek van een gast ({ a: 'start' | 'stop' | 'stand' }, coopnet.js 'dienst').
  function gastVerzoek(w, slot, b) {
    if (!b || !(slot > 0)) return false;
    if (b.a === 'stand') { (w.dienstStand || (w.dienstStand = {}))[slot] = b.d; return true; }
    if (b.a === 'start') return gastStart(w, slot, b.d !== undefined ? b.d : (w.dienstStand || {})[slot]);
    if (b.a === 'stop') { if (gastRuns.has(slot)) gastEind(w, slot, true); return true; }
    return false;
  }
  // De gastheer: E van een gast in zijn voertuig bij de plek start de dienst (zoals bij de speler zelf); anders is het gewoon uitstappen.
  function gastE(w, slot) {
    if (cfg.startToets || gastRuns.has(slot)) return false;
    const f = lichaamVan(w, slot), v = f && f.inVeh;
    if (!cfg.inVoertuig(v) || v.schoolKist) return false; // een lesvliegtuig van de vliegschool (#1568) is geen dienstvoertuig
    const s = plek(w, v);
    if (!s || Math.hypot(v.x - s.x, v.y - s.y) > cfg.reik || (cfg.mag && !cfg.mag(w, v))) return false;
    return gastStart(w, slot, (w.dienstStand || {})[slot]);
  }
  // De gast: wat de gastheer meldt.
  function gastBericht(w, b) {
    if (!b) return false;
    if (b.a === 'nee') { w.addMessage(String(b.tekst || '').slice(0, 80), 3); return true; }
    if (b.a === 'start') {
      gastMeldt = true;
      if (!board) board = createBoard(mgThema(cfg.id) ? cfg.id : cfg.titel, cfg.accent);
      board.show();
      toonStartkaart(w, cfg.id);
      return true;
    }
    if (!gastMeldt) return false;
    if (b.a === 'hud') { if (board && b.b) board.set(b.b); w.dienstDoel = b.doel ? { id: cfg.id, ...b.doel } : null; return true; }
    if (b.a === 'eind') {
      gastMeldt = false;
      if (w.dienstDoel && w.dienstDoel.id === cfg.id) w.dienstDoel = null;
      if (board) board.hide();
      if (b.afgebroken || !b.uit) w.addMessage('Dienst gestopt', 2.5); else toonUitslag(w, b.uit, {});
      return true;
    }
    return false;
  }
  // De gast, elk beeld: zijn stand (eenmalig) en de starttoets of stoptoets.
  function gastClientTick(w) {
    const stand = cleanDifficulty(getSettings().difficulty);
    if (stand !== gastStandGemeld && w.coopDienstVraag && w.coopDienstVraag({ id: cfg.id, a: 'stand', d: stand })) gastStandGemeld = stand;
    if (!w.coopInVoertuig || !w.input || !w.coopDienstVraag) return;
    if (cfg.startToets && !gastMeldt && w.input.wasPressed(cfg.startToets)) { w.input.consume(cfg.startToets); w.coopDienstVraag({ id: cfg.id, a: 'start', d: stand }); }
    if (gastMeldt && stopPressed(w.input)) w.coopDienstVraag({ id: cfg.id, a: 'stop' });
  }
  DIENST_API.set(cfg.id, { verzoek: gastVerzoek, bericht: gastBericht, e: gastE });

  function tick(dt, w) {
    worldRef = w;
    zetDienstHaken(w);
    if (w.coopRole === 'client') { gastClientTick(w); return; }
    if (gastRuns.size) gastHostTick(dt, w);
    if (!run && cfg.dienstVoertuig) { try { cfg.dienstVoertuig(w, plek(w)); } catch (e) { console.error('activity', cfg.id, e); } }
    if (!run && cfg.startToets) startMetToets(w);
    if (!run) return;
    if (run.flashT > 0 && (run.flashT -= dt) <= 0) { run.flash = ''; run.bad = false; }
    if (w.pendingRespawn || stopPressed(w.input)) { stop(w, { afgebroken: true }); return; }
    const v = hoofdspeler(w).inVehicle;
    if (!cfg.inVoertuig(v) || v !== run.v) { stop(w, { afgebroken: true }); return; }
    run.klok += dt;
    for (const e of cfg.stap(run.d, v, dt)) meld(e, run);
    // de route (routing.js busyTarget) wijst naar de volgende halte van de dienst, niet naar het verhaal op het land: anders zocht
    // de boot een vaarroute naar een doel op het land en kwam er "Geen vaarroute gevonden" (S13, #1478)
    const h = run.d.halten && run.d.halten[run.d.i];
    w.dienstDoel = h && Number.isFinite(h.x) && Number.isFinite(h.y) ? { id: cfg.id, x: h.x, y: h.y, name: h.naam || cfg.label } : null;
    teken(v);
    if (run.d.klaar || run.d.mislukt) stop(w);
  }

  return {
    id: cfg.id,
    layer: cfg.id,
    legend: { kind: 'act-' + cfg.id, label: cfg.label, note: cfg.note },
    init(w) {
      worldRef = w;
      zetDienstHaken(w);
      window['__' + cfg.id] = {
        spot: () => plek(w),
        start: () => start(w),
        state: () => (run ? cfg.stand(run.d) : null),
        uitslag: () => (run ? cfg.uitslag(run.d) : null),
        quit: () => { if (!run) return false; stop(w, { afgebroken: true }); return true; },
      };
    },
    spots() {
      const s = worldRef ? plek(worldRef) : null;
      return s ? [{ id: cfg.id, name: cfg.naam, x: s.x, y: s.y, mode: cfg.mode }] : [];
    },
    prompt(w) {
      // on foot: E boards the Kist or the boat at the start spot and starts the service; with an own start key E is only boarding
      // (the vehicle prompt), so no ring of our own here
      if (run || hoofdspeler(w).inVehicle || cfg.startToets) return null;
      const s = plek(w);
      if (!s || Math.hypot(hoofdspeler(w).x - s.x, hoofdspeler(w).y - s.y) > cfg.reik) return null;
      const v = voertuig(w);
      if (!v) return null;
      const why = activityBlock(w);
      return { id: cfg.id, x: v.x, y: v.y, h: 2.4, key: 'E', label: cfg.label, sub: why || cfg.stapIn, ring: true, dim: !!why };
    },
    secondary(w) {
      if (run) return [];
      const v = hoofdspeler(w).inVehicle;
      const s = plek(w);
      if (!s) return [];
      // prompts.js stays quiet in a vehicle: a place label says that E starts the service
      if (cfg.inVoertuig(v)) {
        if (!dichtbij(w, v) || (cfg.mag && !cfg.mag(w, v))) return [];
        return [{ id: cfg.id + '-start', x: s.x, y: s.y, h: 2.4, label: cfg.label, sub: cfg.startSub, kind: 'place' }];
      }
      if (Math.hypot(hoofdspeler(w).x - s.x, hoofdspeler(w).y - s.y) > cfg.reik || !voertuig(w)) return [];
      return [{ id: cfg.id + '-2', x: s.x, y: s.y, h: 2.4, label: cfg.naam, sub: cfg.stapIn, kind: 'place' }];
    },
    interact(w) {
      if (run || cfg.startToets) return false; // E is in- en uitstappen; de dienst start met zijn eigen toets (startMetToets)
      const v = hoofdspeler(w).inVehicle;
      if (cfg.inVoertuig(v)) {
        if (!dichtbij(w, v) || (cfg.mag && !cfg.mag(w, v))) return false;
        const why = activityBlock(w);
        if (why) { w.addMessage(why, 2.5); return true; }
        return start(w);
      }
      if (v || hoofdspeler(w).swimming) return false;
      const doel = plek(w) ? voertuig(w) : null; // on foot: step in and start
      if (!doel) return false;
      const why = activityBlock(w);
      if (why) { w.addMessage(why, 2.5); return true; }
      hoofdspeler(w).enterVehicle(doel, w);
      return start(w);
    },
    get tickAlways() { return gastRuns.size > 0; }, // de dienst van een gast loopt ook als de speler zelf ver weg is
    gastTick: true, // ook bij een gast: zijn eigen dienst in zijn eigen voertuig (#1568)
    active: () => false, // the player keeps the controls
    quit: (w) => { if (run) stop(w, { afgebroken: true }); },
    update: () => {},
    tick,
    icon(ctx, s) { iconDisc(ctx, s, cfg.accent); ctx.save(); ctx.scale(s, s); cfg.glyph(ctx); ctx.restore(); },
    mapSub: () => cfg.note,
    ubbo: () => null,
  };
}

const VLUCHTDIENST = dienstActiviteit({
  id: 'vluchtdienst',
  titel: 'VLUCHT',
  label: 'Vluchtdienst',
  naam: 'Vluchtdienst tussen de velden',
  note: 'een vlucht met de Kist van veld naar veld: twee poorten en een landing op het tweede veld, met een medaille',
  accent: mgThema('vluchtdienst').accent, // één bron voor het HUD-thema: minigamekit.js (#453)
  mode: 'air',
  inVoertuig: (v) => !!(v && v.isPlane),
  mag: (w, v) => !!v.onGround,
  // De startplek is het veld waar de Kist staat: Eelde of een van de gemeten velden
  // (w.planeVelden uit planeflight.js, gevuld uit game/vliegplekken.json). Zo kun je na de
  // landing op het tweede veld meteen aan de terugvlucht beginnen.
  plek: (w, vk = null) => {
    const p = vk || hoofdspeler(w).inVehicle || hoofdspeler(w);
    const veld = dichtstbijVeld(w.planeVelden || [], p.x, p.y);
    if (!veld || !veld.strip) return null;
    const q = puntOpStrip(veld.strip, p.x, p.y);
    return { x: q.x, y: q.y, veld };
  },
  reik: 420, // het hele veld: na de landing mag je meteen weer
  instap: 12,
  stapIn: 'Instappen en de vlucht starten',
  startSub: 'Druk E om de vlucht te starten',
  geenPlek: 'Zoek eerst een veld met de Kist op',
  geenRoute: 'De route kon hier niet worden uitgezet',
  help: `${key('W')}${key('S')} gas · ${key('SPATIE')} neus · ${key('BACKSPACE')} stoppen`, // #623: drie toetsen
  kaartTitel: 'Vlucht tussen de velden',
  kaartBody: 'Stijg op, vlieg door de twee poorten (niet te snel, op hoogte) en land zacht op het tweede veld. De klok loopt; te hard vliegen kost veiligheid. [Backspace] stopt.',
  // Eén etappe per dienst, geen eindeloze route: de bestemming komt uit de velden die de wereld al
  // kent (Eelde en de gemeten velden). Vanaf een veld vlieg je terug naar Eelde; terugvliegen is
  // dus een nieuwe dienst.
  maak: (w, v, s, mode) => {
    // elke derde vlucht van de eigen speler vanaf Eelde is het examen: een tocht langs twee velden met een zachte landing op elk veld (examenvlucht.js)
    const lokaal = v === hoofdspeler(w).inVehicle;
    const examen = lokaal && isExamenBeurt(getStat(EXAMEN_STAT)) ? examenRit(w.planeVelden || [], v.x, v.y) : null;
    if (examen) {
      const e = maakExamenDienst(examen);
      if (e) { recordStat(w, EXAMEN_STAT); e.mode = mode; w.addMessage('Examenvlucht: een tocht langs twee velden, op elk veld een zachte landing', 5, { kind: 'tip' }); return margeVoorDienst(e, 14, mode); }
    }
    const rit = vluchtTussenVelden(w.planeVelden || [], v.x, v.y, { thuis: 'eelde' });
    if (!rit) return null;
    const d = margeVoorDienst(maakVluchtdienst(rit), 14, mode);
    d.mode = mode;
    if (lokaal) recordStat(w, EXAMEN_STAT);
    return d;
  },
  stap: (d, v, dt) => { const st = vliegtuigStaat(v), ev = vluchtStap(d, st, { dt }); examenStap(d, ev, st.landing); return ev; },
  stand: (d) => vluchtStand(d),
  uitslag: (d, mode) => vluchtUitslag(d, mode),
  extra: (v) => ({ hoogte: v.z, snelheid: Math.abs(v.speed || 0) }),
  // de toren (#492): één vertrekregel bij het veld van vertrek en één naderingsregel bij de
  // bestemming, deterministisch per veldnaam. De dienst kent beide namen (vanNaam/naarNaam), dus
  // de naderingsregel hoort bij het veld waar je echt naartoe vliegt.
  rijen: (d) => [['Vertrek', departure(d.vanNaam)], ['Nadering', approach(d.naarNaam)]],
  // de beloning (#492) na een geslaagde vlucht: geld en ervaring in het vak 'lucht', nooit bij
  // een afgebroken of mislukte vlucht, en maar één keer per dienst (vluchtLoon zet r.betaald).
  beloning: (w, u, r) => {
    const b = vluchtLoon(u, r);
    if (!b.n) return 0;
    let geld = loopbaanVerdien(w, 'lucht', b.geld, { xp: b.xp, n: b.n, uniek: 'vluchtdienst', deel: false });
    const o = r && r.d ? examenOordeel(r.d, u) : null;   // het examen: een bonus bij een geslaagde vlucht, eenmalig
    if (o) {
      w.addMessage(examenRegel(o), 6, { kind: o.geslaagd ? 'prestatie' : 'tip' });
      if (o.geslaagd && recordUnique(w, EXAMEN_SET, 'geslaagd')) geld += loopbaanVerdien(w, 'lucht', EXAMEN_BONUS.geld, { xp: EXAMEN_BONUS.xp, n: 1, uniek: 'vliegexamen', deel: false });
    }
    return geld;
  },
  glyph(ctx) {
    ctx.fillStyle = '#f2ede0';
    ctx.beginPath();
    ctx.moveTo(0, -3.6); ctx.lineTo(0.8, -1.4); ctx.lineTo(3.6, 0.6); ctx.lineTo(3.6, 1.6); ctx.lineTo(0.8, 0.8);
    ctx.lineTo(0.6, 2.6); ctx.lineTo(1.8, 3.4); ctx.lineTo(1.8, 4); ctx.lineTo(0, 3.5); ctx.lineTo(-1.8, 4); ctx.lineTo(-1.8, 3.4);
    ctx.lineTo(-0.6, 2.6); ctx.lineTo(-0.8, 0.8); ctx.lineTo(-3.6, 1.6); ctx.lineTo(-3.6, 0.6); ctx.lineTo(-0.8, -1.4);
    ctx.closePath(); ctx.fill();
  },
});

// De kadedienst (#444, kwaliteitsronde 0.70 S11): alleen met een rondvaartboot en een eigen starttoets ({G}). Bij elke jachthaven ligt
// een vrije dienstboot klaar (kadeBoot), zodat de dienst te vinden is zonder eerst een boot van €3500 te kopen.
// Samen spelen (#1563): de boot ligt klaar voor elke speler bij de haven (host en gasten), niet alleen voor wie het spel opende.
function kadeBoot(w, s) {
  const p = hoofdspeler(w);
  const gasten = Object.values(figures(w) || {}).filter((f) => f && f.slot >= 1);
  const lichamen = [p, ...gasten];
  const lijst = w.vehicles || [];
  const weg = dienstBootWeg(lichamen, lijst, s);
  if (weg) { const i = lijst.indexOf(weg); if (i >= 0) lijst.splice(i, 1); return; }
  for (const l of lichamen) {
    const haven = l === p ? s : havenBij(w, l);
    if (!dienstBootNodig(l, haven, lijst, isRondvaartboot)) continue;
    const b = spawnJobBoat(w, haven.x, haven.y, 0, { ...BOAT_KINDS.rondvaart });
    if (!b) return;
    b.missionCar = false; b.sideJob = false; b.jobOwner = undefined; // een gewone vrije boot: instappen met E, geen bijbaan
    b.dienstBoot = true;
    b.petty = true; // de dienstboot ligt klaar voor de kadedienst: meenemen is geen diefstal (pedestrians.js theft, S13; in beeld gaf hij "je stal een boot")
    return;
  }
}

const VAARDIENST = dienstActiviteit({
  id: 'vaardienst',
  titel: KADEDIENST_NAAM.toUpperCase(),
  label: KADEDIENST_NAAM,
  naam: `${KADEDIENST_NAAM} bij de jachthaven`,
  note: 'stap in de rondvaartboot bij de jachthaven en vaar drie kades langs volgens de dienstregeling: €100-150 per dienst',
  startToets: KADEDIENST_TOETS,
  dienstVoertuig: kadeBoot,
  accent: mgThema('vaardienst').accent, // één bron voor het HUD-thema: minigamekit.js (#453)
  mode: 'boat',
  inVoertuig: isRondvaartboot,
  plek: (w, vk = null) => { laadHavens(); const h = havenBij(w, vk); if (h) ensureVaarnetLoaded(); return h; },
  reik: 200,
  instap: 12,
  stapIn: 'Stap in de rondvaartboot en druk {G}',
  startSub: '{G} start de kadedienst',
  geenPlek: 'Meer eerst aan bij een jachthaven',
  geenRoute: 'Hier is geen vaarroute in de buurt',
  help: `${key('W')}${key('S')} gas en rem · ${key('A')}${key('D')} sturen · ${key('BACKSPACE')} stoppen`,
  kaartTitel: 'Kadedienst langs drie kades',
  kaartBody: 'Vaar met de rondvaartboot de drie kades in volgorde langs, leg bij elke kade aan (langzaam en stil) en blijf even liggen. Op tijd aankomen loont; te hard varen kost veiligheid. [Backspace] stopt.',
  maak: (w, v, s, mode) => {
    // the route over the waterway net (vaarnet.js) from where the boat lies, to a hub it can sail
    const net = getSharedNet();
    if (!net) { ensureVaarnetLoaded(); return null; }
    const trip = pickTrip(net, v.x, v.y, v.angle, v, Math.random, 220, 2200);
    const kades = trip && trip.pts ? kadesLangsRoute(trip.pts, 3) : [];
    if (kades.length < 2) return null;
    const d = margeVoorDienst(maakVaardienst({ naam: KADEDIENST_NAAM, halten: kades }), 10, mode);
    d.mode = mode;
    return d;
  },
  stap: (d, v, dt) => vaarStap(d, v, { dt }),
  stand: (d) => vaarStand(d),
  uitslag: (d, mode) => vaarUitslag(d, mode),
  extra: (v) => ({ snelheid: Math.abs(v.speed || 0) }),
  // €100-150 per geslaagde dienst met een medaille (kadedienst.js), loopbaanpunten in het vak 'water'; de Activiteit betaalde €0
  beloning: (w, u, r) => {
    const b = kadedienstLoon(u, r);
    if (!b.n) return 0;
    return loopbaanVerdien(w, 'water', b.geld, { xp: b.xp, n: b.n, uniek: 'kadedienst', deel: false });
  },
  glyph(ctx) {
    ctx.fillStyle = '#f2ede0';
    ctx.beginPath(); ctx.moveTo(-3.4, 0.4); ctx.lineTo(3.4, 0.4); ctx.lineTo(2.2, 1.8); ctx.lineTo(-2.2, 1.8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-1.2, -0.2); ctx.lineTo(1.2, -0.2); ctx.lineTo(0.8, 0.6); ctx.lineTo(-0.8, 0.6); ctx.closePath(); ctx.fill();
  },
});

const LIST = [CARBID, KERMIS, HOOGVLIEGER, GEHEIMEN, DRIFT_ZONE, DISCGOLF, PITCHPUTT, PENALTY, VOETBAL, SKATEPARK, KARTBAAN, ZWEMBAD, KLIMTOREN, WATERSKI, CARILLON_GAME, PANNENKOEK, HENGELEN, BOEREN, WANDELING, SNACKKETEN, EVENEMENTEN, REGATTA_GAME, RINGRACE, VLIEGSCHOOL, SAFEHUIS, PVP_ARENA_ACT, VLUCHTDIENST, VAARDIENST];

// Alle id's in de lijst, in dezelfde volgorde: één bron voor de sfeer (#595), de startkaart (#678)
// en de catalogus van "Te doen" (#677), zodat geen activiteit buiten een van die drie kan vallen.
export const ACTIVITEIT_IDS = LIST.map((a) => a.id);

export function initActivities(w) {
  for (const a of LIST) {
    try { a.init(w); } catch (e) { console.error('activity', a.id, e); }
  }
  window.__activities = {
    list: () => LIST.map((a) => ({ id: a.id, spots: a.spots().length, active: a.active(), thema: activityThema(a.id) })),
    get: (id) => LIST.find((a) => a.id === id) || null,
  };
}

// Het HUD-thema van een activiteit (#453): één tabel in minigamekit.js (titel, kleur, icoon). null als de activiteit
// geen eigen thema heeft of niet in de lijst staat.
export function activityThema(id) {
  return LIST.some((a) => a.id === id) ? mgThema(id) : null;
}

// Activiteiten zonder spelplek in de wereld (de voetbaltraining, #1109): ze draaien als activiteit (de speler staat stil) maar staan niet in LIST, dus niet in de legenda, de sfeertabel of Te doen.
const EXTRA = [TRAINING_ACT];
function current() {
  for (const a of LIST) if (a.active()) return a;
  for (const a of EXTRA) if (a.active()) return a;
  return null;
}

export function isActivityActive() {
  return !!current();
}
registerBusyProbe('activity', isActivityActive);

// A loaded save ends a running minigame (savegame.js).
export function quitActivity(w) {
  for (const a of [...LIST, ...EXTRA]) if (a.active() && a.quit) a.quit(w);
  w.activityGame = null;
}
registerQuitHook(quitActivity);

// main.js: instead of player.update while a minigame runs
export function updateActivityGame(dt, w) {
  const a = current();
  if (!a) { w.activityGame = null; return; }
  w.activityGame = a.id;
  w.minigameUntil = w.time + 0.25;
  a.update(dt, w);
  // Neer of opgepakt midden in een minigame: wie dat niet zelf afhandelt (hengelen, zwembad, klimtoren, waterski, carillon, pannenkoek,
  // ringrace) liep bij het ziekenhuis gewoon door tot de stoptoets (audit toestandsmachines 13-12, nr. 13). Samen spelen: lokaal per speler.
  if (w.pendingRespawn && a.active() && a.quit) a.quit(w);
}

// main.js: every frame, minigame or not
// Samen spelen (#434): een gast draait de wereld niet, maar bouwt wel wat de host ook bouwt en waar zijn lichaam tegenaan botst (een safehouse: gastTick)
export function tickActivitiesGast(dt, w) {
  for (const a of DIENST_API.values()) if (a.gastTick) { try { a.gastTick(w, dt); } catch (e) { console.error('dienst', e); } }
  for (const a of LIST) {
    if (!a.gastTick && !(GAST_ACTIVITEITEN.has(a.id) && (a.active() || a.tickAlways || !w.coopInVoertuig || (a.id === 'hengelen' && w.coopBoot)))) continue; // hengelen, pannenkoek, beiaard: ook bij een gast (#429)
    try { a.tick(dt, w); } catch (e) { console.error('activity', a.id, e); }
  }
}

// Samen spelen (#429, #434): een gast speelt een lokale activiteit (GAST_ACTIVITEITEN) op zijn eigen scherm. Zijn lichaam bij de host staat
// stil zolang de activiteit loopt (input.stil), de rest van de wereld komt gewoon via het net. Geeft het id van die activiteit terug, of null.
export function updateActivitiesGast(dt, w) {
  const a = current();
  if (!a || !GAST_ACTIVITEITEN.has(a.id)) return null;
  const bestuurt = !!(a.gastBestuurt && a.gastBestuurt()); // een les in een eigen toestel (vliegschool, #1568): de invoer is voor het toestel
  if (w.input && !bestuurt) w.input.stil = 2;
  if (LICHAAM_LOKAAL.has(a.id)) w.coopLichaamLokaal = (w.time || 0) + 0.5; // G11: zwembad en reuzenrad zetten je lichaam op je eigen scherm (coopclient.js)
  w.activityGame = a.id;
  if (!bestuurt) w.minigameUntil = w.time + 0.25;
  a.update(dt, w);
  return a.id;
}

// E bij een gast: een lokale activiteit start op zijn eigen scherm; bij een andere activiteit hoort hij dat dit alleen bij wie het spel opende kan.
export function tryActivityInteractGast(w) {
  const input = w.input;
  if (!input || current() || isShopOpen() || isCinematicActive() || w.coopInVoertuig) return false;
  for (const a of LIST) {
    if (!a.interact || !activityVisible(a.id)) continue;
    if (GAST_ACTIVITEITEN.has(a.id) || a.gastDeur) { if (a.interact(w)) return true; continue; }
    let dichtbij = false;
    try { dichtbij = !!(a.prompt && a.prompt(w)); } catch (e) { dichtbij = false; }
    if (dichtbij) {
      const sw = samenWaarschuwing(w, 'activiteit', a.id);
      w.addMessage(sw ? sw.tekst : MELDING_ALLEEN_OPENER, 3); // een gast hoort ook dat dit nog niet samen werkt
      toonEigenPlan(w); // (#684) en wat hij intussen zelf kan doen
      return true;
    }
  }
  return false;
}

export function updateActivitiesWorld(dt, w) {
  for (const a of DIENST_API.values()) if (a.hostTick) { try { a.hostTick(dt, w); } catch (e) { console.error('dienst', e); } } // de rit van een gast (hogelandrit)
  zetDienstHaken(w); // Samen spelen (#1568): de haken voor de diensten van gasten staan ook als de speler zelf ver van elke dienst is
  // #654: alleen activiteiten die actief zijn of een spot dichtbij hebben
  const rel = relevantActivities(LIST, hoofdspeler(w));
  for (const a of rel) {
    try { a.tick(dt, w); } catch (e) { console.error('activity', a.id, e); }
  }
  // tickAlways: een activiteit die ook ver weg doortelt (de kassa's van Kroketkoning vullen zich terwijl je speelt, niet alleen in de buurt)
  for (const a of LIST) if (a.tickAlways && !rel.includes(a)) { try { a.tick(dt, w); } catch (e) { console.error('activity', a.id, e); } }
  if (!current()) w.activityGame = null;
}

export function activityCamera(w) {
  const a = current();
  if (a && a.camera) a.camera(w);
}

export function activityPrompt(w) {
  if (current()) return null;
  for (const a of relevantActivities(LIST, hoofdspeler(w))) {
    if (!activityVisible(a.id)) continue;   // audit bezit 0.70: wat het verhaal nog niet opende (Kroketkoning vóór akte 5) heeft ook geen prompt
    const p = a.prompt && a.prompt(w);
    if (p) return p;
  }
  return null;
}

export function activitySecondary(w) {
  if (current()) return [];
  const out = [];
  for (const a of relevantActivities(LIST, hoofdspeler(w))) if (a.secondary) out.push(...a.secondary(w));
  return out;
}

export function tryActivityInteract(w) {
  const input = w.input;
  if (!input || current() || isShopOpen() || isCinematicActive()) return false;
  if (!(input.wasPressed('e') || input.wasPressed('f'))) return false;
  for (const a of LIST) {
    if (!activityVisible(a.id)) continue;   // en geen E: één E kocht vóór akte 5 al een snackbar
    if (a.interact && a.interact(w)) {
      waarschuwVoorStart(w, 'activiteit', a.id); // samen spelen: een melding als dit nog niet (helemaal) samen werkt; de start gaat door
      input.consume('e');
      input.consume('f');
      return true;
    }
  }
  return false;
}

// --- maps, Ubbo, spot check -----------------------------------------------------------

export const ACTIVITY_LEGEND = LIST.filter((a) => a.legend).map((a) => ({ ...a.legend, layer: a.layer }));

// [{ layer, kind, x, y, name, sub }] for the full map and the minimap
export function activityMapIcons(w) {
  const out = [];
  for (const a of LIST) {
    if (!a.legend || !activityVisible(a.id)) continue;
    for (const s of a.spots()) out.push({ id: a.id, layer: a.layer, kind: a.legend.kind, x: s.x, y: s.y, name: s.name, sub: [a.mapSub ? a.mapSub(s, w) : a.legend.note, startkaartRegel(a.id)].filter(Boolean).join(' · ') });
  }
  return out;
}

export function drawActivityMapIcon(ctx, kind, s) {
  const a = LIST.find((q) => q.legend && q.legend.kind === kind);
  if (!a || !a.icon) return false;
  a.icon(ctx, s);
  return true;
}

// Het item onder Activiteiten van een attractie die nog niet in de catalogus van todo.js staat
// (#436, het reuzenrad): de activiteit levert zelf de regel (het `todo`-veld), todoui.js zet hem
// in de lijst. Sinds #677 krijgt elke activiteit zonder eigen `todo` een standaardregel, zodat
// "Te doen" dezelfde bron gebruikt als de kaart en er geen activiteit meer buiten de lijst valt.
export function activityTodoItems(world) {
  const out = [];
  for (const a of LIST) {
    if (!activityVisible(a.id)) continue;
    const t = typeof a.todo === 'function' ? a.todo(world) : a.todo;
    const s = (t && t.spots && t.spots(world)[0]) || a.spots()[0];
    if (!s) continue;
    const samen = samenStatus('activiteit', a.id);
    if (!t || !t.key) {
      const rij = standaardTodo(a, s);
      if (!rij) continue;
      out.push({ ...rij, samen, samenId: a.id });
      continue;
    }
    out.push({
      key: t.key, group: t.group || 'minigames', icon: t.icon || (a.legend && a.legend.kind), title: t.title, code: '',
      meta: t.meta, status: !t.open || t.open(world) ? '' : 'later', medal: null, record: '',
      samen, samenId: a.id,
      x: s.x, y: s.y,
      // een plek als doel: het rad is geen wedstrijd met een uitslag, je gaat erheen en stapt in
      goal: { kind: 'place', id: a.id, name: t.title, sub: s.name, x: s.x, y: s.y },
      detail: { kicker: t.kicker, text: t.text, rows: t.rows || [] },
    });
  }
  return out;
}


// Fixed places the player walks to, for spotcheck.js.
export function activitySpots() {
  const out = [];
  for (const a of LIST) for (const s of a.spots(true)) out.push({ kind: a.id, id: s.name || s.id, x: s.x, y: s.y, mode: s.mode || 'walk' });
  return out;
}
