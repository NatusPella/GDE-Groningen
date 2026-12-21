// De automatische stand bij de eerste start (gfxprofile.js, besluit eigenaar 23-11): de keuze uit frametijden op Ultra, de opslag
// in gde-settings (gfxAuto '<versie>:<stand>') en de regel in Instellingen > Beeld. Puur: geen opslag, geen GPU.
//   node scripts/autogfx_test.mjs
import assert from 'node:assert/strict';
import { autoPresetFromSample, autoGfxValue, parseAutoGfx, autoGfxNote, AUTO_GFX, AUTO_GFX_VERSION, GFX_PRESETS, gpuKey, govMemoryKey, encodeGovMemory, parseGovMemory, GOV_MEMORY_RE, measureFloorTest } from '../game/js/gfxprofile.js';
import { isValidSetting } from '../game/js/settings.js';

let n = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const frames = (ms, count = 60) => Array(count).fill(ms);

// 1. de keuze uit de frametijden op Ultra, met marge
eq(autoPresetFromSample('hoog', frames(16.7)), 'hoog', '60 fps op Ultra (vsync): Ultra');
eq(autoPresetFromSample('hoog', frames(7)), 'hoog', '144 Hz en ruim: Ultra');
eq(autoPresetFromSample('hoog', frames(18)), 'vlot', 'net onder 60 fps op Ultra: Hoog');
eq(autoPresetFromSample('hoog', frames(21.9)), 'vlot', 'tot 22 ms op Ultra: Hoog (lichter, 600 m)');
eq(autoPresetFromSample('hoog', frames(25)), 'middel', '40 fps op Ultra: Midden');
eq(autoPresetFromSample('hoog', frames(40)), 'laag', '25 fps op Ultra: Laag');
// marge: een mediaan op 60 fps met te veel gemiste beelden (p90 boven 22 ms) is geen Ultra
const schokkerig = [...frames(16.7, 80), ...frames(33.4, 20)];
eq(autoPresetFromSample('hoog', schokkerig), 'vlot', 'Ultra met 20% gemiste beelden: Hoog');
const enkeleHik = [...frames(16.7, 99), ...frames(80, 1)];
eq(autoPresetFromSample('hoog', enkeleHik), 'hoog', 'één haperen op honderd beelden (streaming) kost Ultra niet');
// 21-12: de keuze volgt de 1%-low, niet alleen de mediaan: 3% haperingen van 80 ms op een snelle mediaan geeft geen Ultra en geen Hoog
const driePct = [...frames(16.7, 97), ...frames(80, 3)];
eq(autoPresetFromSample('hoog', driePct), 'middel', 'snelle mediaan maar 1%-low onder 30 fps: Midden');
// de videokaart begrenst
eq(autoPresetFromSample('middel', frames(16.7)), 'middel', 'basis-iGPU die toevallig soepel tekent: hoogstens Midden');
eq(autoPresetFromSample('laag', frames(16.7)), 'middel', 'zwakke gpu maar soepel: één stap, Midden');
eq(autoPresetFromSample('laag', frames(40)), 'laag', 'zwakke gpu en traag: Laag');
// geen of te weinig meting
eq(autoPresetFromSample('hoog', []), null, 'geen beelden: geen keuze');
eq(autoPresetFromSample('hoog', null), null, 'geen lijst: geen keuze');
eq(autoPresetFromSample('hoog', frames(16.7, AUTO_GFX.minFrames - 1)), 'laag', 'minder dan tien beelden in de meettijd: te traag, Laag');
eq(autoPresetFromSample('hoog', [NaN, -1, Infinity]), null, 'onzin telt niet');
// de keuze is altijd een bestaande stand
for (const ms of [5, 12, 17, 19, 23, 29, 31, 60, 200]) for (const tier of ['laag', 'middel', 'vlot', 'hoog']) {
  const p = autoPresetFromSample(tier, frames(ms));
  assert.ok(p && GFX_PRESETS[p], `${tier} ${ms} ms -> ${p}`); n++;
}

// 2. opslag in gde-settings met versie
eq(autoGfxValue('hoog'), `${AUTO_GFX_VERSION}:hoog`, 'waarde met versie');
eq(parseAutoGfx(autoGfxValue('vlot')), { version: AUTO_GFX_VERSION, preset: 'vlot' }, 'terug te lezen');
eq(parseAutoGfx(''), null, 'leeg: nooit automatisch gekozen');
eq(parseAutoGfx('1:ultra'), null, 'onbekende stand');
eq(parseAutoGfx(5), null, 'geen tekst');
eq(isValidSetting('gfxAuto', autoGfxValue('hoog')) && isValidSetting('gfxAuto', ''), true, 'de instelling neemt de waarde aan');
eq(isValidSetting('gfxAuto', 'zomaar iets'), false, 'en weigert rommel');

// 3. de regel in Instellingen > Beeld: alleen zolang de stand nog de gekozen stand is
const st = (preset, auto) => ({ ...GFX_PRESETS[preset], gfxAuto: auto });
eq(autoGfxNote(st('hoog', autoGfxValue('hoog'))), 'Gekozen op basis van je pc: Ultra', 'Ultra gekozen');
eq(autoGfxNote(st('vlot', autoGfxValue('vlot'))), 'Gekozen op basis van je pc: Hoog', 'Hoog gekozen');
eq(autoGfxNote(st('laag', autoGfxValue('hoog'))), '', 'de speler koos daarna zelf iets anders');
eq(autoGfxNote(st('vlot', '')), '', 'bestaande speler zonder automatische keuze');

// 5. #1758: het geheugen van de regelaar per GPU en de vloertest
{
  eq(gpuKey('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)').startsWith('angle-nvidia-nvidia-geforce'), true, 'sleutel: kleine letters en streepjes');
  assert.ok(gpuKey('x'.repeat(200)).length <= 40); n++;
  eq(gpuKey(''), 'onbekend', 'zonder naam: onbekend');
  const key = govMemoryKey('ANGLE (Intel, UHD 620)', 'vlot', 1920, 1080);
  const st = { steps: [6, 7], ceil: 2, pixels: 0 };
  const str = encodeGovMemory(key, st);
  assert.ok(GOV_MEMORY_RE.test(str) && isValidSetting('gfxGov', str), 'geldige instelling: ' + str); n++;
  eq(parseGovMemory(str, key), st, 'heen en terug');
  eq(parseGovMemory(str, govMemoryKey('andere gpu', 'vlot', 1920, 1080)), null, 'andere GPU: niets');
  eq(parseGovMemory('', key), null, 'leeg: niets');
  assert.ok(isValidSetting('gfxGov', '') && !isValidSetting('gfxGov', 'x;y') && !isValidSetting('gfxGov', 5)); n++;
}
{
  // vloertest met een nagebootste machine: frametijd hangt van de schaal af (GPU-gebonden) of niet (CPU-gebonden)
  const run = async (frameMs) => {
    let scale = 1, t = 0;
    const queue = [];
    const raf = (cb) => { queue.push(cb); };
    const p = measureFloorTest({ ms: 800, skipMs: 100, raf, applyScale: (s) => { scale = s; } });
    for (let i = 0; i < 4000 && queue.length; i++) { t += frameMs(scale); queue.shift()(t); await Promise.resolve(); }
    return p;
  };
  const gpu = await run((s) => 24 * s * s);
  assert.ok(gpu && gpu.pixels, 'GPU-gebonden: pixels kosten'); n++;
  const cpu = await run(() => 24);
  assert.ok(cpu && !cpu.pixels, 'CPU-gebonden: pixels kosten niets'); n++;
  eq(await measureFloorTest({ ms: 100, raf: null, applyScale() {} }), null, 'zonder rAF: geen oordeel');
}

console.log(`autogfx_test: ${n} controles groen`);
