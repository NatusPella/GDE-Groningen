// node scripts/gfx_profile_test.mjs: the GPU classification, the first-run
// advice and the benchmark recommendation (game/js/gfxprofile.js).
import { classifyGpu, adviseFromSample, presetFromSample, recommendPreset, describePreset, describeChanges, noteFrame, startGrace, resetDynamic, dynamicScale, cpuLevel, currentPreset, isDefaultGfx, mobileProfileFor, MOBILE_PROFILES, noteBatchWork, perfSnapshot, resetPerfCounter, perfCounterOn } from '../game/js/gfxprofile.js';
import { setGovernorOn } from '../game/js/gfxprofile.js';
// de oude oordeelregel per seconde (?perfoff=regelaar); de regelaar per frame toetst scripts/qualitygovernor_test.mjs (#1460)
setGovernorOn(false);
import { setSetting, QUALITY_PRESETS } from '../game/js/settings.js';
import { VIEW_DISTANCES, viewDistanceFor, propRadius } from '../game/js/viewdist.js';

let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${JSON.stringify(got)}${ok ? '' : ` (want ${JSON.stringify(want)})`}`);
};
const tier = (renderer, extra = {}) => classifyGpu({ renderer, maxTexture: 16384, cores: 8, memory: 8, ...extra }).tier;

const GPUS = [
  ['ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'laag'],
  ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'laag'],
  ['ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'laag'],
  ['ANGLE (Intel, Mesa Intel(R) UHD Graphics 600 (GLK 2), OpenGL 4.6)', 'laag'],
  ['ANGLE (Intel, Intel(R) Arc(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'middel'],
  ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'hoog'],
  ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'laag'],
  ['ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)', 'laag'],
  ['Mali-G52', 'laag'],
  ['ANGLE (Qualcomm, Adreno (TM) 618, OpenGL ES 3.2)', 'laag'],
  ['ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'middel'],
  ['ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'hoog'],
  ['ANGLE (NVIDIA, NVIDIA GeForce MX250 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'middel'],
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)', 'hoog'],
  ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', 'middel'],
  ['', 'hoog'],
];
for (const [r, want] of GPUS) eq(r || '(masked)', tier(r), want);
eq('RTX on 4 cores', tier('NVIDIA GeForce RTX 3060', { cores: 4 }), 'middel');
eq('RTX with 4 GB', tier('NVIDIA GeForce RTX 3060', { memory: 4 }), 'middel');
eq('2 cores', tier('NVIDIA GeForce RTX 3060', { cores: 2 }), 'laag');
eq('small textures', tier('Apple M1', { maxTexture: 4096 }), 'laag');
eq('Apple M1 Pro blijft hoog', tier('ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)'), 'hoog');
eq('Apple M2 Max blijft hoog', tier('ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)'), 'hoog');
// #804: de goedkopere hoog-stand op Retina (op dpr 1 blijft de uitkomst gelijk door de min met dpr)
eq('hoog rendert op Retina 1,5x i.p.v. 2x', QUALITY_PRESETS.hoog.pixelRatio, 1.5);

eq('weak GPU, slow frames', adviseFromSample('laag', 45, 'hoog'), 'laag');
eq('weak GPU, smooth frames', adviseFromSample('laag', 15, 'hoog'), 'middel');
eq('strong GPU, smooth', adviseFromSample('hoog', 16, 'hoog'), null);
eq('strong GPU, busy machine', adviseFromSample('hoog', 25, 'hoog'), 'middel');
eq('strong GPU, just short of 60 fps', adviseFromSample('hoog', 19, 'hoog'), 'vlot');
eq('vlot stays on vlot', adviseFromSample('hoog', 19, 'vlot'), null);
eq('describe vlot', describePreset('vlot'), 'schaduwen aan · resolutie 100%, automatisch · zichtafstand normaal · straat druk');
eq('already laag', adviseFromSample('laag', 45, 'laag'), null);
eq('sample: strong machine keeps hoog', presetFromSample('hoog', Array(12).fill(16), 'hoog'), null);
eq('sample: weak gpu, slow frames -> laag', presetFromSample('laag', Array(12).fill(45), 'hoog'), 'laag');
eq('sample: 60 fps boundary -> vlot', presetFromSample('hoog', Array(12).fill(19), 'hoog'), 'vlot');
eq('sample: fewer than ten frames is no measurement', presetFromSample('hoog', [16, 16, 16], 'hoog'), null);
eq('sample: no times', presetFromSample('hoog', null, 'hoog'), null);
eq('sample: mixed frames, median 19 -> vlot', presetFromSample('hoog', [16, 16, 16, 40, 40, 19, 19, 19, 19, 19], 'hoog'), 'vlot');
eq('sample: exactly ten frames', presetFromSample('hoog', Array(10).fill(16), 'hoog'), null);
eq('sample: current null uses hoog', presetFromSample('hoog', Array(12).fill(19), null), 'vlot');
eq('boundary 17.5 -> hoog', adviseFromSample('hoog', 17.5, 'hoog'), null);
eq('boundary 17.6 -> vlot', adviseFromSample('hoog', 17.6, 'hoog'), 'vlot');
eq('boundary 22 -> vlot', adviseFromSample('hoog', 22, 'hoog'), 'vlot');
eq('boundary 22.1 -> middel', adviseFromSample('hoog', 22.1, 'hoog'), 'middel');
eq('boundary 30 -> middel', adviseFromSample('hoog', 30, 'hoog'), 'middel');
eq('boundary 30.1 -> laag', adviseFromSample('hoog', 30.1, 'hoog'), 'laag');

eq('rec: hoog smooth', recommendPreset({ hoog: 60, middel: 61, laag: 62 }, 'hoog'), null);
eq('rec: laag only smooth', recommendPreset({ hoog: 23, middel: 35, laag: 56 }, 'hoog'), 'laag');
eq('rec: nothing smooth', recommendPreset({ hoog: 12, middel: 18, laag: 30 }, 'hoog'), 'laag');
eq('rec: room to go up', recommendPreset({ hoog: 70, middel: 90, laag: 120 }, 'laag'), 'hoog');
eq('rec: one measured', recommendPreset({ hoog: 40 }, 'hoog'), null);

eq('describe laag', describePreset('laag'), 'schaduwen uit · resolutie 75%, automatisch · zichtafstand kort · straat rustig');
eq('describe hoog', describePreset('hoog'), 'schaduwen aan · resolutie 100%, automatisch · zichtafstand heel ver · straat druk');
const OLD_HOOG = { quality: 'hoog', shadows: true, drawDistance: 'normaal', resolution: 1, autoResolution: true, worldDensity: 'druk' }; // 13-12: de drukte hoort bij de stand (qualityladder.js)
eq('default is de preset Vlot', currentPreset(OLD_HOOG), 'vlot');
eq('default is the default', isDefaultGfx(OLD_HOOG), true);
eq('hoog is hoog', currentPreset({ ...OLD_HOOG, drawDistance: 'heelver' }), 'hoog');
eq('hoog is not the default', isDefaultGfx({ ...OLD_HOOG, drawDistance: 'heelver' }), false);
eq('changes vlot->hoog', describeChanges('hoog', OLD_HOOG), 'zichtafstand heel ver');

// view distance: 'heel ver' only while adaptive quality has not stepped down
eq('view distances', Object.values(VIEW_DISTANCES), [150, 350, 600, 900]);
eq('heel ver at full scale', viewDistanceFor('heelver', 1, 0), 900);
eq('heel ver at 95%', viewDistanceFor('heelver', 0.95, 0), 900);
eq('heel ver at 85% stays heel ver (Ultra blijft Ultra, de resolutie neemt de klap)', viewDistanceFor('heelver', 0.85, 0), 900);
eq('heel ver on cpuLevel 1 stays heel ver', viewDistanceFor('heelver', 1, 1), 900);
eq('heel ver on cpuLevel 2 -> ver', viewDistanceFor('heelver', 1, 2), 600);
eq('ver stays ver when scaled', viewDistanceFor('ver', 0.6, 2), 600);
eq('unknown -> normaal', viewDistanceFor('reuzever'), 350);
eq('prop radius per setting', Object.values(VIEW_DISTANCES).map(propRadius), [260, 410, 620, 855]);

eq('changes vlot->laag', describeChanges('laag', OLD_HOOG), 'kwaliteit laag · schaduwen uit · zichtafstand kort · resolutie 75% · straat rustig');

// adaptive resolution: frames(i) -> [interval ms, main-thread ms]; the scale
// steps taken over `secs` seconds of play
// warm: eerst zoveel seconden vlotte beelden (24-11: cpuLevel stapt niet in de eerste 45 s van het oordelen, gfxprofile.js CPU_WARM_MS)
function steps(secs, frames, warm = 0) {
  resetDynamic();
  const seen = [];
  for (let w = 0; w < warm * 1000; w += 10) noteFrame(10, 5);
  let t = 0;
  for (let i = 0; t < secs * 1000; i++) {
    const [ms, cpu] = frames(i);
    t += ms;
    if (noteFrame(ms, cpu)) seen.push(`${dynamicScale()}/${cpuLevel()}`);
  }
  return seen;
}
eq('fast GPU with hitches: no steps', steps(120, (i) => (i % 40 === 0 ? [180, 170] : i % 9 === 0 ? [60, 12] : [7, 4])), []);
eq('fast GPU, a slow second now and then: no steps', steps(120, (i) => (i % 1000 < 30 ? [34, 6] : [7, 4])), []);
eq('GPU-bound on hoog: steps after 3 s', steps(4.5, () => [35, 8]), ['0.9/0']);
eq('CPU-bound in de opwarming (de eerste 45 s): geen cpuLevel', steps(20, () => [35, 30]), []);
eq('CPU-bound: detail first, not resolution', steps(5, () => [35, 30], 46), ['1/1']);
eq('weak machine (CPU-bound for good): level 1, 2, then 3', steps(30, () => [80, 70], 46), ['1/1', '1/2', '1/3']);
eq('weak machine stays on level 3', cpuLevel(), 3);
eq('a machine at 3 fps is not ignored: a step within 4 s, two within 10 s', steps(4, () => [330, 300], 46).length >= 1 && steps(10, () => [330, 300], 46).length >= 2, true);
eq('far over budget steps faster than 35 ms frames', steps(4, () => [90, 80], 46)[0], '1/1');
// 24-11: cpuLevel 3 zakt hooguit één trap en nooit onder 'normaal' (geen mistsoep op Hoog onder last)
eq('level 3: one step down from heel ver', viewDistanceFor('heelver', 1, 3), 600);
eq('level 3: ver goes to normaal, not kort', viewDistanceFor('ver', 1, 3), 350);
eq('level 3: normaal stays normaal', viewDistanceFor('normaal', 1, 3), 350);
// slow for 4 s every 30 s: it settles low; each step back up waits longer
eq('flapping: at most 9 steps in 3 min', steps(180, (i) => (i % 2350 < 115 ? [35, 8] : [12, 6])).length <= 9, true);
// #561: de zuinige modus is een bewuste beeldcap, geen trage GPU. De cap levert op 60 Hz ~33,4 ms
// per getekend beeld; noteFrame trekt dat wachten eraf, dus de renderschaal blijft staan.
setSetting('zuinig', true);
eq('zuinige modus op een snelle machine: geen stap omlaag', steps(120, () => [33.4, 5]), []);
eq('zuinige modus op een 144 Hz-scherm: ook geen stap omlaag', steps(120, () => [34.7, 5]), []);
eq('zuinige modus op een trage machine: een echt traag beeld stapt wel', steps(6, () => [80, 60], 46).length > 0, true);
setSetting('zuinig', false);
eq('zonder zuinige modus is 33,4 ms wel traag', steps(6, () => [33.4, 5]).length > 0, true);
resetDynamic();
eq('mobile: phone', mobileProfileFor({ width: 390, height: 844 }), 'telefoon');
eq('mobile: phone landscape', mobileProfileFor({ width: 844, height: 390 }), 'telefoon');
eq('mobile: weak phone (memory)', mobileProfileFor({ width: 844, height: 390, cores: 8, memory: 2 }), 'telefoonZwak');
eq('mobile: weak phone (cores)', mobileProfileFor({ width: 844, height: 390, cores: 4, memory: 6 }), 'telefoonZwak');
eq('mobile: good phone', mobileProfileFor({ width: 844, height: 390, cores: 8, memory: 8 }), 'telefoon');
eq('mobile: tablet', mobileProfileFor({ width: 820, height: 1180, cores: 6, memory: 4 }), 'tablet');
eq('mobile: strong tablet', mobileProfileFor({ width: 1024, height: 1366, cores: 8, memory: 8 }), 'tabletKrachtig');
eq('mobile: unknown screen', mobileProfileFor({}), 'tablet');
eq('mobile: profiles in range', Object.values(MOBILE_PROFILES).every((p) => p.resolution >= 0.5 && p.resolution <= 1 && ['laag', 'middel', 'hoog'].includes(p.quality)), true);

// per-frame counter (dev and benchmark only, #246): the draws of every render of the frame, the
// main-thread time and the work of the static batches; a player pays nothing
eq('counter: off without a dev run', perfCounterOn(), false);
noteBatchWork(5, 0.5);
noteFrame(16, 5);
eq('counter: nothing recorded for a player', perfSnapshot(), null);
globalThis.window = globalThis;
window.__gfxPerfAan = true;
eq('counter: on with the window flag (?dev, ?benchmark, ?perf)', perfCounterOn(), true);
let renderCalls = 0;
const counterRenderer = { info: { render: { calls: 0 } }, render(n) { renderCalls++; this.info.render.calls = n; } };
window.__scene3d = { renderer: counterRenderer };
for (let f = 0; f < 36; f++) { noteBatchWork(7, 0.25); counterRenderer.render(150 + f); counterRenderer.render(3); noteFrame(16.7, 6.5); }
const counterSnap = perfSnapshot();
eq('counter: the draws of every render of the frame add up', counterSnap.draws[35], 188);
eq('counter: the main-thread time of the frame', counterSnap.cpu[35], 6.5);
eq('counter: the work of the static batches per frame', [counterSnap.batchMeshes[35], Math.round(counterSnap.batchMs[35] * 100) / 100], [7, 0.25]);
eq('counter: averages on window.__gfxPerf', window.__gfxPerf.avgDraws > 100 && window.__gfxPerf.frames === 36, true);
eq('counter: the renderer is hooked once, not per frame', renderCalls, 72);
resetPerfCounter();
eq('counter: reset stops it', [perfSnapshot(), window.__gfxPerf], [null, undefined]);
delete window.__gfxPerfAan;
resetDynamic();

process.exit(fail ? 1 : 0);
