// Prestatienorm (ADR 0079: harde grens 30 fps en geen freeze; ADR 0095: doel stabiel 60 fps): extrapolatie, oordeel, config, kijkafstanden, pop-in en het meetplan van de gate.  node scripts/norm30_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateConfig, roundUp, profileFactors, normLimits, extrapolateFrame, steadyIndices, judgeRoute, judgeProfile, candidateSettings, viewDistances, meetsFloors, chooseDefaultStand, popinClass, shareBelow, judgePopin, overallVerdict, reportMarkdown, STATUS } from './perf/norm30_rules.mjs';
import { plan, runName, loadConfig } from './perf/norm30.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
let fails = 0;
const ok = (c, name, extra) => { if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
const cfg = loadConfig();
const clone = (x) => JSON.parse(JSON.stringify(x));

// --- config ---
ok(validateConfig(cfg).ok, 'referentie.json is geldig', validateConfig(cfg).errors);
{ const c = clone(cfg); c.norm.fpsMin = 25; ok(!validateConfig(c).ok, 'de 30 fps ligt vast (geen herijking zonder besluit)'); }
{ const c = clone(cfg); c.norm.hitchesPerMin = 2; ok(!validateConfig(c).ok, 'meer dan 0,5 haperingen per minuut is geen geldige norm'); }
{ const c = clone(cfg); c.norm.vastloperMs = 250; ok(!validateConfig(c).ok, 'de vastlopergrens is hoogstens 100 ms'); }
{ const c = clone(cfg); c.profielen.zwak.rol = 'norm'; ok(!validateConfig(c).ok, 'precies één normprofiel'); }
{ const c = clone(cfg); delete c.kijkafstand.ondergrens.bomenM; ok(!validateConfig(c).ok, 'alle kijkafstand-ondergrenzen zijn verplicht'); }
{ const c = clone(cfg); c.standaardStand.kandidaten.push('ultra-plus'); ok(!validateConfig(c).ok, 'onbekende kandidaat'); }
ok(!validateConfig(null).ok && !validateConfig({}).ok, 'leeg is ongeldig');

// --- extrapolatie ---
ok(roundUp(1.317, 0.25) === 1.5 && roundUp(1.3166, 0.01) === 1.32 && roundUp(1.5, 0.25) === 1.5 && roundUp(1.0, 0.25) === 1 && roundUp(2.15, 0.05) === 2.15 && roundUp(2.151, 0.05) === 2.2, 'naar boven afronden op de stap');
const ref = profileFactors(cfg, 'referentie');
ok(ref.throttle === 1.32 && ref.cpuRatio === 1.32, 'referentie: 3357/2549 = 1,32 -> throttle 1,32x', ref);
ok(ref.gpuRatio === 1 && ref.gpuFactor === 1.2, 'referentie-GPU = RTX 3060: verhouding 1, met veiligheid 1,2', ref);
const zwak = profileFactors(cfg, 'zwak');
ok(zwak.throttle === 1.88 && zwak.cpuRatio === 1.88, 'zwak: 3357/2233 x 1,25 = 1,88 -> 1,88x', zwak);
ok(zwak.gpuRatio === 2.15 && zwak.gpuFactor === 2.58, 'zwak: 16871/7860 = 2,15, x 1,2 = 2,58', zwak);
{ const c = clone(cfg); c.profielen.referentie.gpuG3d = 30000; ok(profileFactors(c, 'referentie').gpuRatio === 1, 'een snellere referentie-GPU extrapoleert niet naar beneden'); }
const L = normLimits(cfg.norm);
ok(L.slowMs === 33.8 && L.p99Ms === 33.8 && L.noiseMs === 41.6 && L.freezeMs === 100 && L.hitchesPerMin === 0.5, 'de grenzen', L);
ok(extrapolateFrame(16.7, 10, 12, ref) === 16.7 * 1 || extrapolateFrame(16.7, 10, 12, ref) > 14, 'nooit sneller dan gemeten');
ok(Math.abs(extrapolateFrame(16.7, 10, 20, ref) - 24) < 1e-9, 'GPU 20 ms x 1,2 = 24 ms');
ok(Math.abs(extrapolateFrame(16.7, 10, 14, zwak) - 14 * 2.58) < 1e-9, 'zwak: GPU 14 ms x 2,58');
ok(extrapolateFrame(16.7, 10, -1, zwak) === 16.7, 'onbekende GPU-tijd (-1) telt niet');

// --- gesimuleerde reeksen ---
// n frames van dt ms, werk cpu, gpu; boot0 na het laadvenster; extra: { index: [dt, oorzaak] }
function series(n, { dt = 16.7, cpu = 8, gpu = 6, boot0 = 60000, extra = {}, load = [] } = {}) {
  const s = { boot0, t: [], dt: [], cpu: [], gpu: [], load: [], cause: {} };
  let t = 0;
  for (let k = 0; k < n; k++) {
    const e = extra[k];
    const d = e ? e[0] : dt;
    s.t.push(t); s.dt.push(d); s.cpu.push(cpu); s.gpu.push(gpu); s.load.push(load.includes(k) ? 1 : 0);
    if (e && e[1] !== undefined) s.cause[k] = e[1];
    t += d;
  }
  return s;
}
const twoMin = (o) => ({ frames: 1, gpuAvg: 6, series: series(Math.round(45000 / 16.7), o) }); // 45 s per route
const routesOf = (a, b = twoMin(), c = twoMin(), d = twoMin()) => ({ ring: a, spoor: b, a7: c, foot: d });

let r = judgeRoute(twoMin(), ref, cfg.norm);
ok(r.status === STATUS.GREEN && r.measured.slow === 0 && r.extrapolated.p99 < 33.8, 'een schone 60 fps-route is groen', r);
let p = judgeProfile(routesOf(twoMin()), ref, cfg);
ok(p.status === STATUS.GREEN && p.minutes > 2, 'vier schone routes: groen, ruim 2 min stabiel', p.minutes);

// één verklaarde hapering van 50 ms (streaming) in ruim 2 minuten: toegestaan
p = judgeProfile(routesOf(twoMin({ extra: { 1000: [50, 'streaming'] } })), ref, cfg);
ok(p.status === STATUS.GREEN && p.slowMeasured === 1, 'één verklaarde hapering per 2 minuten is groen', p.reasons);
// dezelfde hapering zonder bron: boven de ruisruimte van 41,6 ms is dat rood
p = judgeProfile(routesOf(twoMin({ extra: { 1000: [50] } })), ref, cfg);
ok(p.status === STATUS.RED && p.reasons.some((q) => /zonder bekende bron/.test(q)), 'een onverklaarde hapering van 50 ms is rood', p.reasons);
// een frame van 38 ms (binnen de ruisruimte) zonder bron telt als hapering, niet als rood op zich
p = judgeProfile(routesOf(twoMin({ extra: { 1000: [38] } })), ref, cfg);
ok(p.status === STATUS.GREEN && p.slowMeasured === 1, 'een frame van 38 ms valt binnen de ruisruimte', p.reasons);
// twee verklaarde haperingen in 2 minuten: boven 0,5 per minuut
p = judgeProfile(routesOf(twoMin({ extra: { 1000: [50, 'gc'] } }), twoMin({ extra: { 500: [50, 'shader'] } })), ref, cfg);
ok(p.status === STATUS.RED && p.reasons.some((q) => /per min/.test(q)), 'twee haperingen in ruim 2 minuten zijn rood', p.reasons);
// één frame van 120 ms, ook met een bron: vastloper = rood
p = judgeProfile(routesOf(twoMin({ extra: { 1000: [120, 'streaming'] } })), ref, cfg);
ok(p.status === STATUS.RED && p.reasons.some((q) => /vastloper/.test(q)), 'één frame van 120 ms is rood', p.reasons);
// constant 33,3 ms (30 fps vast): groen; constant 50 ms (20 fps): rood
p = judgeProfile(routesOf(twoMin({ dt: 33.3 }), twoMin({ dt: 33.3 }), twoMin({ dt: 33.3 })), ref, cfg);
ok(p.status === STATUS.GREEN, 'vast 30 fps is groen (de norm is een ondergrens)', p.reasons);
p = judgeProfile(routesOf(twoMin({ dt: 50 })), ref, cfg);
ok(p.status === STATUS.RED, 'vast 20 fps is rood');
// gemeten groen, geëxtrapoleerd rood: GPU 30 ms x 1,2 = 36 ms per frame
p = judgeProfile(routesOf(twoMin({ gpu: 30 })), ref, cfg);
ok(p.status === STATUS.RED && p.reasons.some((q) => /geëxtrapoleerd: p99/.test(q)), 'de GPU-extrapolatie kan rood maken', p.reasons);
ok(judgeProfile(routesOf(twoMin({ gpu: 12 })), zwak, cfg).status === STATUS.GREEN && judgeProfile(routesOf(twoMin({ gpu: 14 })), zwak, cfg).status === STATUS.RED, 'zwak profiel: GPU 12 ms past (31 ms), 14 ms niet (36 ms)');
// laadvenster, opwarming en laadscherm tellen niet
r = judgeRoute({ series: series(2700, { boot0: 0, extra: { 10: [200], 600: [200] } }) }, ref, cfg.norm);
ok(r.status === STATUS.GREEN && r.measured.max < 20, 'frames in de eerste 15 s na de boot tellen niet', r.reasons);
r = judgeRoute({ series: series(2700, { extra: { 30: [200] } }) }, ref, cfg.norm);
ok(r.status === STATUS.GREEN, 'de opwarming (eerste 2 s van de route) telt niet', r.reasons);
r = judgeRoute({ series: series(2700, { extra: { 1500: [400] }, load: [1500] }) }, ref, cfg.norm);
ok(r.status === STATUS.GREEN, 'een frame onder een laadscherm telt niet', r.reasons);
ok(steadyIndices(series(10, { boot0: 0 }), cfg.norm).length === 0, 'alles binnen het laadvenster: niets stabiel');
// ontbrekend is nooit groen
ok(judgeRoute({ p95: 16 }, ref, cfg.norm).status === STATUS.INCOMPLETE, 'zonder framereeks: onvolledig');
ok(judgeRoute({ series: series(50) }, ref, cfg.norm).status === STATUS.INCOMPLETE, 'te weinig frames: onvolledig');
p = judgeProfile({ ring: twoMin(), spoor: twoMin() }, ref, cfg);
ok(p.status === STATUS.INCOMPLETE && p.reasons.some((q) => /a7/.test(q)), 'een ontbrekende route: onvolledig', p.reasons);
p = judgeProfile({ ...routesOf(twoMin()), foot: { series: series(400, { dt: 200 }) } }, ref, cfg);
ok(p.status !== STATUS.GREEN && p.routes.foot && !p.routes.foot.informative, 'foot is blokkerend (#1758): een trage voetroute is niet groen');
{ const s = series(2700); s.gpu = s.gpu.map(() => -1); ok(judgeRoute({ series: s }, ref, cfg.norm).status === STATUS.INCOMPLETE, 'zonder GPU-tijd en GPU-factor > 1: onvolledig, niet groen'); }

// --- kijkafstanden en de standaardstand ---
const F = cfg.kijkafstand.ondergrens;
ok(!meetsFloors(candidateSettings(cfg, 'laag'), F).ok, 'Laag (zicht kort, 150 m) haalt de kijkafstanden niet');
for (const c of cfg.standaardStand.kandidaten) ok(meetsFloors(candidateSettings(cfg, c), F).ok, `kandidaat ${c} haalt de kijkafstanden`, viewDistances(candidateSettings(cfg, c)));
ok(viewDistances(candidateSettings(cfg, 'hoog')).zichtM === 900 && viewDistances(candidateSettings(cfg, 'middel')).gebouwDetailM === 160, 'kijkafstanden uit viewdist.js');
ok(candidateSettings(cfg, 'vlot-85').resolution === 0.85 && candidateSettings(cfg, 'vlot-85').shadows === false && candidateSettings(cfg, 'vlot').autoResolution === false, 'varianten en vaste resolutie');
let d = chooseDefaultStand(cfg, { hoog: 'rood', vlot: 'rood', 'vlot-zonder-schaduw': 'groen' });
ok(d.stand === 'vlot-zonder-schaduw', 'eerst schaduwen weg, niet meteen een lagere stand', d);
d = chooseDefaultStand(cfg, { hoog: 'groen' });
ok(d.stand === 'hoog', 'Ultra als hij het haalt');
d = chooseDefaultStand(cfg, { hoog: 'rood' });
ok(d.stand === null && /niet gemeten/.test(d.reason), 'niet gemeten: geen keuze', d);
d = chooseDefaultStand(cfg, Object.fromEntries(cfg.standaardStand.kandidaten.map((c) => [c, 'rood'])));
ok(d.stand === null && /GEEN kandidaat/.test(d.reason) && d.tried.length === cfg.standaardStand.kandidaten.length, 'niets haalbaar: expliciet gemeld, ondergrens blijft', d);
{ const c = clone(cfg); c.standaardStand.kandidaten = ['laag', 'middel']; const q = chooseDefaultStand(c, { laag: 'groen', middel: 'groen' }); ok(q.stand === 'middel' && q.tried[0].floors === false, 'een stand onder de kijkafstand wordt overgeslagen, ook als hij groen is', q); }

// --- pop-in ---
ok(popinClass('green-chunk') === 'gras' && popinClass('tree-canopy') === 'bomen' && popinClass('parked-cars') === 'figuren' && popinClass('building') === 'gebouwen' && popinClass('streetfurniture') === 'props' && popinClass('xyz') === null, 'pop-in-klassen');
const EDGES = [0, 10, 20, 30, 45, 60, 90, 130, 190, 260, 400, 700, 1e9];
ok(shareBelow([0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0], EDGES, 90) === 0 && shareBelow([10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], EDGES, 90) === 1, 'aandeel onder de grens');
ok(Math.abs(shareBelow([0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 0, 0], EDGES, 75) - 0.5) < 1e-9, 'een emmer over de grens telt naar rato');
const b = (i, n = 10) => { const a = new Array(12).fill(0); a[i] = n; return a; };
const popRoute = (o = {}) => ({ dur: 30, visTotal: 300, visNear60: 60, edges: EDGES, lod: { holes: 0 }, cats: { building: { b: b(7) }, 'tree-canopy': { b: b(8) }, 'green-chunk': { b: b(3) } }, ...o });
let pj = judgePopin({ routes: { foot: popRoute(), a7: popRoute() } }, cfg);
ok(pj.status === STATUS.GREEN, 'pop-in binnen de grenzen', pj.reasons);
pj = judgePopin({ routes: { foot: popRoute({ cats: { building: { b: b(2) } } }), a7: popRoute() } }, cfg);
ok(pj.status === STATUS.RED && pj.reasons.some((q) => /gebouwen/.test(q)), 'gebouwen die op 20 m verschijnen: rood', pj.reasons);
pj = judgePopin({ routes: { foot: popRoute({ visNear60: 200 }), a7: popRoute() } }, cfg);
ok(pj.status === STATUS.RED, '400 pop-ins binnen 60 m per minuut: rood');
pj = judgePopin({ routes: { foot: popRoute({ lod: { holes: 3 } }), a7: popRoute() } }, cfg);
ok(pj.status === STATUS.RED, 'LOD-gaten: rood');
ok(judgePopin({ routes: { foot: popRoute() } }, cfg).status === STATUS.INCOMPLETE, 'een ontbrekende pop-in-route: onvolledig');

// --- het geheel ---
const gp = judgeProfile(routesOf(twoMin()), ref, cfg);
const gpop = judgePopin({ routes: { foot: popRoute(), a7: popRoute() } }, cfg);
const fl = meetsFloors(candidateSettings(cfg, 'vlot'), F);
let v = overallVerdict({ profiles: [gp, judgeProfile(routesOf(twoMin({ dt: 50 })), zwak, cfg)], popin: gpop, floors: fl });
ok(v.status === STATUS.GREEN && v.exit === 0, 'het zwakke profiel is alleen rapport', v);
ok(overallVerdict({ profiles: [gp], popin: null, floors: fl }).status === STATUS.INCOMPLETE, 'zonder pop-in-meting: onvolledig');
ok(overallVerdict({ profiles: [], popin: gpop, floors: fl }).exit === 3, 'zonder referentieprofiel: onvolledig (exit 3)');
ok(overallVerdict({ profiles: [gp], popin: gpop, floors: meetsFloors(candidateSettings(cfg, 'laag'), F) }).status === STATUS.RED, 'een stand onder de kijkafstand is rood');
const md = reportMarkdown({ verdict: v, stand: 'vlot', floors: fl, profiles: [gp], popin: gpop, standaard: chooseDefaultStand(cfg, { hoog: 'rood', vlot: 'groen' }) });
ok(/Prestatienorm/.test(md) && /Stabiel 60 fps/.test(md) && /CPU-throttle 1.32x/.test(md) && /Standaardstand/.test(md), 'het rapport', md.slice(0, 300));

// --- het meetplan (dry-run) en de gate ---
const pl = plan(cfg, { stand: 'vlot', profiles: ['referentie', 'zwak'] });
ok(pl.runs.length === 2 && pl.runs[0].name === runName('vlot', 'referentie') && pl.runs[0].args.includes('--cpu-throttle=1.32') && pl.runs[1].args.includes('--cpu-throttle=1.88'), 'het plan zet de throttle per profiel', pl.runs);
ok(pl.runs[0].env.PERF_FRAMES === '1' && pl.runs[0].env.PERF_DUR === '45000' && pl.runs[0].env.PERF_SIM === '0' && /ring,spoor,a7,foot/.test(pl.runs[0].env.PERF_ONLY), 'het plan vraagt de framereeks en de routes', pl.runs[0].env);
ok(pl.runs[0].args.some((a) => /^--preset=.*autoResolution:false/.test(a)) && pl.popin && pl.popin.args.some((a) => a.startsWith('--settings=quality:hoog')), 'vaste resolutie en dezelfde stand voor de pop-in', pl);
const dry = spawnSync(process.execPath, [path.join(HERE, 'perf', 'norm30.mjs'), '--dry-run', '--stand=middel'], { encoding: 'utf8' });
ok(dry.status === 0 && /norm30-middel-referentie/.test(dry.stdout), 'dry-run werkt zonder Electron', dry.stderr);
const bad = spawnSync(process.execPath, [path.join(HERE, 'perf', 'norm30.mjs'), '--dry-run', '--stand=nergens'], { encoding: 'utf8' });
ok(bad.status === 2, 'onbekende stand: exit 2');
const gate = fs.readFileSync(path.join(ROOT, 'scripts', 'release_gate.mjs'), 'utf8');
ok(/scripts\/perf\/norm30\.mjs/.test(gate), 'de perf-fase van de releasegate roept norm30.mjs aan');
const { TIJDELIJKE_NORMEN } = await import('./perf/normrules.mjs');
ok(Object.keys(TIJDELIJKE_NORMEN).length === 0, 'de tijdelijke norm 52 ms (#1184) is weg');

// --- aparte uitkomst 'geen freeze' (ADR 0079 aanvulling) ---
r = judgeRoute(twoMin(), ref, cfg.norm);
ok(r.freeze && r.freeze.status === STATUS.GREEN, 'schone route: geen freeze');
r = judgeRoute({ series: series(2700, { extra: { 1500: [120] } }) }, ref, cfg.norm);
ok(r.freeze.status === STATUS.RED && r.freeze.reasons.some((q) => /120/.test(q)), 'een frame van 120 ms is een freeze', r.freeze);
r = judgeRoute({ series: series(2700, { extra: { 1500: [60], 1501: [60], 1502: [60] } }) }, ref, cfg.norm);
ok(r.freeze.status === STATUS.RED && r.freeze.reasons.some((q) => /achter elkaar/.test(q)), 'drie frames > 50 ms achter elkaar is een dip onder 20 fps', r.freeze);
r = judgeRoute({ series: series(2700, { extra: { 1500: [60], 1700: [60], 1900: [45] } }) }, ref, cfg.norm);
ok(r.freeze.status === STATUS.GREEN, 'losse frames van 60 ms (p99.9 onder 50) zijn geen freeze', r.freeze);
r = judgeRoute({ series: series(2700, { extra: Object.fromEntries([...Array(6).keys()].map((i) => [300 + i * 300, [70]])) }) }, ref, cfg.norm);
ok(r.freeze.status === STATUS.RED && r.freeze.reasons.some((q) => /p99\.9/.test(q)), 'zes losse frames van 70 ms: p99.9 boven 50', r.freeze);
p = judgeProfile(routesOf(twoMin({}), twoMin(), { frames: 1, gpuAvg: 6, series: series(2700, { extra: { 1500: [150] } }) }), ref, cfg);
ok(p.freeze.status === STATUS.RED && p.freeze.reasons.some((q) => /^a7:/.test(q)), 'profiel: freeze op a7 wordt gemeld', p.freeze);

// --- doel stabiel 60 fps (ADR 0095): pass/fail in het rapport, de harde grenzen blijven staan ---
{
  const L = normLimits(cfg.norm);
  ok(L.d60P50Ms === 16.8 && L.d60P99Ms === 20, 'doel 60: p50 16,8 en p99 20 ms', L);
  r = judgeRoute(twoMin(), ref, cfg.norm);
  ok(r.doel60 && r.doel60.status === STATUS.GREEN, 'schone 60 fps-route haalt het doel', r.doel60);
  const dt30 = judgeRoute(twoMin({ dt: 33.3 }), ref, cfg.norm);
  ok(dt30.status === STATUS.GREEN && dt30.freeze.status === STATUS.GREEN && dt30.doel60.status === STATUS.RED, 'constant 30 fps: harde grens groen, doel 60 rood', dt30.doel60);
  const hik = judgeRoute(twoMin({ extra: Object.fromEntries([...Array(40).keys()].map((i) => [100 + i * 30, [24]])) }), ref, cfg.norm);
  ok(hik.doel60.status === STATUS.RED && hik.doel60.reasons.some((q) => /1%-low/.test(q)), 'te veel frames boven 20 ms: 1%-low rood', hik.doel60);
  p = judgeProfile(routesOf(twoMin()), ref, cfg);
  ok(p.doel60.status === STATUS.GREEN && p.doel60.routes.length === 4, 'profiel: doel groen over vier routes', p.doel60);
  p = judgeProfile(routesOf(twoMin({ dt: 33.3 })), ref, cfg);
  ok(p.doel60.status === STATUS.RED, 'profiel: doel rood op ring', p.doel60);
  { const c = clone(cfg); c.norm.doel60.p99Ms = 30; ok(!validateConfig(c).ok, 'het doel mag niet verruimd worden voorbij 20 ms'); }
  { const c = clone(cfg); delete c.norm.doel60; ok(!validateConfig(c).ok, 'doel60 ontbreekt: ongeldig'); }
}

if (fails) { console.log(`${fails} fout(en)`); process.exit(1); }
console.log('norm30_test: alles groen');
