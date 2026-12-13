// De poort van een cutscene: de wereld rond het hele shotpad is klaar voordat het eerste beeld verschijnt (#1354). De cutscene is de strengste
// klant van de definitie van tegel-klaar (tileready.js): alle zes niveaus rond elk punt van het pad (begin, midden, eind, de baan ertussen en
// de plek van de acteurs), want een shot kijkt langer dan een seconde naar hetzelfde beeld en een cut verbergt niets.
//
//   ensureCutsceneReady(poses, { env, shot })  ->  { promise, cancel, regions, gate }
//   promise lost op met { ready, timedOut, waitedMs, text, black } zodra alles klaar is, of na de maximumtijd (terugval: de film gaat door).
//   Wordt het wachten voelbaar (CUT.blackAfterMs), dan duikt het beeld naar zwart: liever een korte zwarte duik dan pop-in in beeld.
//
// Puur op `env` na (geen DOM, geen three.js), zodat scripts/cutsceneready_test.mjs de poort met een nepwereld keurt:
//   env.now() ms; env.counts(regions) -> tellers per niveau (readysensors.js collectReady, plus de tegels rond elk gebied); env.warm(region);
//   env.fade(k, ms) naar zwart (1) of terug (0); env.flags({ loading }) geeft het streamen het laadbudget onder zwart; env.schedule(fn) = volgende frame.
import { shotRegions, createCutsceneGate, CUT, emptyCounts } from './tileready.js';
import { devWarn } from './devwarn.js';

// F4b (#1460): de overgang aan het begin. Gemeten (docs/kwaliteit-0.70/fase4/F4b): voorgeladen scènes bleven 1,5 tot 7,6 s zwart, niet door de
// scène maar door wat de poort meetelde: alle gebouwen en wegen in de hele detailring (streamStat.b/r, ook buiten beeld en in Bourtange tientallen
// zware wegen die per 0,25 s komen) en de vooruit-warm van 200 m rond elk punt (277 gebouwen voor een keuken waar je niet uit kijkt).
//   fadeOutMs/fadeInMs: de duik naar zwart en terug (DS3-ritme, <= 300 ms); minBlackMs: eenmaal zwart blijft het minstens zo lang zwart na de
//   uitduik (een duik die halverwege omkeert is een flits); earlyBlack: mist bij de eerste meting de kaart zelf nog (tegels of rijen), dan
//   begint de duik meteen uit het laatste beeld van het spel in plaats van eerst blackAfterMs een half gebouwd eerste shot te tonen.
//   finishDip: false is de poort van vóór F4b (scripts/cutzwart_test.mjs rekent die als 'oud' door).
export const START = { fadeOutMs: 240, fadeInMs: 260, minBlackMs: 120, earlyBlack: true, finishDip: true };

const nz = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
// De tellers van de poort uit readyCounts (readysensors.js collectReady: niveaus plus detail). Puur.
//   geometry telt alleen de buurt: gebouwen en wegen binnen NEAR_R van het focus (bNear/rNear), de vooruit-warm binnen de nabije straal
//   (prewarmNear) en het platteland en water; wat verder ligt dekt het verre LOD en mag na de cut binnenkomen (tileready: nearM).
//   indoor (een gebouwde kamerset: keuken, kantoor, loket, Oma's keuken, de kamers): de wereld buiten de wanden is niet te zien
//   (interiorisolation.js), dus alleen de kaart (data, colliders) en de shaders van wat er staat (gpu) tellen; geen geometrie, verre laag of bevolking.
//   extra: { data, colliders } van de gebieden van het shotpad (cinematics.js readyEnv).
export function gateCounts(base, { indoor = false, prewarmNear = 0, extra = null } = {}) {
  const out = emptyCounts();
  const b = base || {}, d = b.detail || null;
  out.data = nz(b.data) + nz(extra && extra.data);
  out.colliders = nz(b.colliders) + nz(extra && extra.colliders);
  out.gpu = nz(b.gpu);
  if (indoor) return out;
  out.geometry = d ? nz(d.buildingsNear) + nz(d.roadsNear) + nz(d.country) + nz(d.water) + nz(prewarmNear) : nz(b.geometry);
  out.lod = nz(b.lod);
  out.population = nz(b.population);
  return out;
}

// De camerastanden en acteursplekken uit de bestaande scènedata (cutscript.js compileScene: .sample(t, anchor) -> { camera, actors }); één per seconde,
// hoogstens maxN. Geen eigen scènedata nodig: dit leest alleen uit.
export function posesFromScene(scene, anchor, duration, { stepS = 1, maxN = 120 } = {}) {
  const out = [];
  if (!scene || typeof scene.sample !== 'function') return out;
  try {
    const dur = Number.isFinite(duration) && duration > 0 ? duration : 0;
    const ts = [];
    for (let t = 0; t <= dur + 1e-6 && ts.length < maxN; t += stepS) ts.push(Math.min(t, dur));
    // de shotwissels zelf (vlak voor en na de cut): daar springt de camera
    for (const s of scene.shots || []) if (Number.isFinite(s.t) && s.t <= dur && ts.length < maxN + 20) ts.push(Math.max(0, s.t - 0.05), Math.min(dur, s.t + 0.05));
    ts.sort((a, b) => a - b);
    for (const t of ts) {
      const s = scene.sample(t, anchor), c = s && s.camera;
      if (!c) continue;
      const actors = s.actors ? Object.values(s.actors).filter((a) => a && Number.isFinite(a.x) && Number.isFinite(a.y)).map((a) => ({ x: a.x, y: a.y })) : [];
      out.push({ position: c.position, lookAt: c.lookAt, actors });
    }
  } catch (e) { devWarn('cutsceneready', e); /* een samplefout betekent alleen minder gebieden */ }
  return out;
}

// #1522: een scène die vlak na een andere begint, op dezelfde plek (de acts van de opening, een scène die op een scène volgt), heeft geen poort nodig:
// de wereld rond dat pad stond er net nog en een duik naar zwart zou het einde van de vorige scène juist laten lijken. Puur.
//   prev: de camerastanden van de vorige scène (of null), poses: die van de nieuwe, sinceS: seconden sinds de vorige eindigde.
export const CHAIN_MAX_S = 2.5, CHAIN_MAX_M = 120;
export function gateChained(prev, poses, sinceS, { maxS = CHAIN_MAX_S, maxM = CHAIN_MAX_M } = {}) {
  if (!Array.isArray(prev) || !prev.length || !Array.isArray(poses) || !poses.length) return false;
  if (!(sinceS >= 0 && sinceS <= maxS)) return false;
  const pt = (q) => { const c = q && q.position; return c && Number.isFinite(c.x) && Number.isFinite(c.y) ? c : null; };
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= maxM;
  const pp = prev.map(pt).filter(Boolean);
  if (!pp.length) return false;
  return poses.every((q) => { const c = pt(q); return !!c && pp.some((b) => near(c, b)); });
}

export function ensureCutsceneReady(poses, { env, shot = false, p = CUT, black = true, regions: given = null, start = START } = {}) {
  const regions = given || shotRegions(poses, p);
  const cg = createCutsceneGate({ shot, p });
  const fadeOutMs = start.fadeOutMs ?? p.fadeOutMs ?? 240, fadeInMs = start.fadeInMs ?? p.fadeInMs ?? 260;
  let cancelled = false, blackOn = false, blackAt = 0, loadingOn = false, settled = false, first = true, res, pending = null;
  const promise = new Promise((r) => { res = r; });
  const setLoading = (on) => { if (loadingOn !== on) { loadingOn = on; try { env.flags && env.flags({ loading: on }); } catch (e) { devWarn('cutsceneready', e); /* alleen een vlag */ } } };
  const finish = (out) => {
    if (settled) return;
    settled = true;
    setLoading(false);
    if (blackOn) { blackOn = false; try { env.fade && env.fade(0, fadeInMs); } catch (e) { devWarn('cutsceneready', e); /* geen DOM */ } }
    res(out);
  };
  const goBlack = () => { blackOn = true; blackAt = env.now(); try { env.fade && env.fade(1, fadeOutMs); } catch (e) { devWarn('cutsceneready', e); /* geen DOM */ } };
  for (const g of regions) { try { env.warm && env.warm(g); } catch (e) { devWarn('cutsceneready', e); /* vooruit-warm is een hulpmiddel */ } }
  const tick = () => {
    if (cancelled || settled) return;
    // klaar onder zwart: eerst de uitduik afmaken en kort zwart houden, dan pas terug (geen flits)
    if (pending) {
      if (env.now() - blackAt >= fadeOutMs + (start.minBlackMs || 0)) finish(pending);
      else env.schedule(tick);
      return;
    }
    let r, c;
    try { c = env.counts(regions); r = cg.tick(env.now(), c); } catch (e) { finish({ ready: false, timedOut: true, waitedMs: 0, text: '', black: false, error: String(e && e.message || e) }); return; }
    // F4b: de kaart zelf ontbreekt nog bij de eerste meting: dat wordt een echte wacht, dus meteen uit het spel naar zwart
    const early = first && start.earlyBlack && !r.done && (nz(c && c.data) + nz(c && c.colliders)) > 0;
    first = false;
    if (black && (r.black || early) && !blackOn && !r.done) goBlack();
    if ((r.black || early) && !r.done) setLoading(true); // onder zwart wordt niet getekend: het streamen mag het laadbudget
    if (r.done) {
      const out = { ready: r.phase === 'ready', timedOut: r.phase === 'timeout', waitedMs: r.waitedMs, text: r.text || '', black: blackOn || r.black };
      if (blackOn && start.finishDip !== false && env.now() - blackAt < fadeOutMs + (start.minBlackMs || 0)) { pending = out; setLoading(false); env.schedule(tick); return; }
      finish(out);
      return;
    }
    env.schedule(tick);
  };
  env.schedule(tick);
  return { promise, regions, gate: cg, cancel() { if (settled) return; cancelled = true; finish({ ready: false, timedOut: false, cancelled: true, waitedMs: 0, text: '', black: false }); } };
}
