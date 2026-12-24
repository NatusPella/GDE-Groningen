// Instellingen die de speler in het hoofdmenu kiest, blijven van de speler (29-11, eigenaar: "andere instellingen voorgeschoteld").
// Oorzaak: de automatische beeldmeting bij de eerste start (startscreen.js benchmarkFirstRun) liep zodra de beeldinstellingen nog
// gelijk waren aan de standaard, ook als de speler die stand zelf had gekozen (bijvoorbeeld Hoog of Beeld herstellen). Nu telt een
// eigen beeldkeuze als advies-marker. Pure test met een geheugenopslag; schrijft nooit naar echte opslag.
//   node scripts/instellingen_eerste_start_test.mjs
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { firstRunMeasureDue, noteGfxChoiceByPlayer, readAdvice, isDefaultGfx, GFX_KEYS, applyPreset } = await import('../game/js/gfxprofile.js');
const { setSetting, getSettings, flushSettings } = await import('../game/js/settings.js');
let n = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// 1. verse start zonder keuze: de meting is aan de beurt
eq(firstRunMeasureDue({ hasSave: false, isDefault: isDefaultGfx(), advice: readAdvice() }), true, 'verse start, standaardbeeld, geen advies: meten');
// 2. een eigen keuze die toevallig de standaard is, blokkeert de meting
applyPreset('vlot');
eq(noteGfxChoiceByPlayer('quality'), true, 'een beeldsleutel zet de marker');
eq(readAdvice(), 'speler', 'marker in de adviesopslag');
eq(firstRunMeasureDue({ hasSave: false, isDefault: isDefaultGfx(), advice: readAdvice() }), false, 'gekozen Hoog (= standaard): niet overschrijven met de meting');
// 3. een sleutel buiten het beeld zet niets (volume, taal, toetsen)
mem.clear();
for (const k of ['sfxVolume', 'musicVolume', 'keyBinds', 'difficulty', 'language']) eq(noteGfxChoiceByPlayer(k), false, `${k} is geen beeldkeuze`);
eq(readAdvice(), null, 'nog geen marker');
// 4. een bestaand advies blijft staan
localStorage.setItem('gde-gfx-advice', 'toegepast:laag');
eq(noteGfxChoiceByPlayer('shadows'), false, 'bestaand advies niet overschreven');
eq(readAdvice(), 'toegepast:laag', 'advies ongewijzigd');
// 5. een bestaande save meet nooit
eq(firstRunMeasureDue({ hasSave: true, isDefault: true, advice: null }), false, 'bestaande save: geen meting');
// 6. alle beeldsleutels tellen en de instellingen zelf blijven bewaard na de keuze
mem.clear();
for (const k of GFX_KEYS) { mem.delete('gde-gfx-advice'); eq(noteGfxChoiceByPlayer(k), true, `${k} telt als keuze`); }
setSetting('quality', 'laag'); setSetting('shadows', false); setSetting('sfxVolume', 0.3); setSetting('drawDistance', 'kort'); flushSettings();
const bewaard = JSON.parse(mem.get('gde-settings'));
eq([bewaard.quality, bewaard.shadows, bewaard.sfxVolume, bewaard.drawDistance], ['laag', false, 0.3, 'kort'], 'keuzes staan in gde-settings');
eq([getSettings().quality, getSettings().shadows], ['laag', false], 'en in het geheugen');

// 7. #1833: de eerste-start-beeldmeting loopt op de achtergrond zodra het spel rustig draait (geen blokkering op het laadscherm)
const { scheduleFirstRunMeasure, measureAutoPreset, isAutoMeasuring, noteFrame } = await import('../game/js/gfxprofile.js');
const flush = () => new Promise((r) => setTimeout(r, 0));

function nepKlok() {
  let t = 0;
  let nextId = 1;
  const intervals = new Map();
  const timers = new Map();
  return {
    now: () => t,
    setIntervalFn: (fn, ms) => { const id = nextId++; intervals.set(id, { fn, ms }); return id; },
    clearIntervalFn: (id) => { intervals.delete(id); },
    setTimer: (fn, ms) => { const id = nextId++; timers.set(id, { fn, at: t + ms }); return id; },
    clearTimer: (id) => { timers.delete(id); },
    step(ms) {
      t += ms;
      for (const { fn } of [...intervals.values()]) fn();
      for (const [id, tm] of [...timers.entries()]) {
        if (t >= tm.at) { timers.delete(id); tm.fn(); }
      }
    },
    activeCount: () => intervals.size + timers.size,
  };
}

// 7a. wacht op rustig spel (niet tijdens filmpje/laadscherm), meet daarna en schrijft advies + Steam Deck-profiel
{
  const k = nepKlok();
  let ready = false, measured = 0, appliedProfile = null, savedAdvice = null, outcome = null;
  const cancel = scheduleFirstRunMeasure({
    ms: 3500, settleMs: 1500, pollMs: 250, deck: true,
    isReady: () => ready, isDue: () => true,
    getAdvice: () => savedAdvice, saveAdvice: (v) => { savedAdvice = v; },
    applyProfile: (p) => { appliedProfile = p; return true; },
    measure: () => { measured++; return Promise.resolve({ pick: 'vlot' }); },
    onDone: (o) => { outcome = o; },
    ...k,
  });
  eq(typeof cancel, 'function', 'scheduleFirstRunMeasure geeft direct een stopfunctie terug (niet-blokkerend)');
  k.step(1000);
  eq(measured, 0, 'meet nog niet tijdens filmpje of laadscherm');
  ready = true;
  k.step(500);
  ready = false; // korte onderbreking reset de rusttijd
  k.step(500);
  ready = true;
  k.step(500);
  eq(measured, 0, 'wacht volledige rusttijd na onderbreking');
  k.step(1500);
  await flush();
  eq(measured, 1, 'meet zodra het spel rustig loopt');
  eq(appliedProfile, 'steamdeck', 'Steam Deck krijgt zijn profiel na de meting');
  eq(savedAdvice, 'eerste-start:vlot', 'advies opgeslagen na achtergrondmeting');
  eq(outcome, { status: 'measured', pick: 'vlot', profile: 'steamdeck' }, 'uitkomst gemeld');
  eq(k.activeCount(), 0, 'alle timers opgeruimd na meting');
}

// 7b. speler koos beeldinstellingen vóór de meting begon: meting start nooit
{
  const k = nepKlok();
  let measured = 0, outcome = null;
  scheduleFirstRunMeasure({
    ms: 3500, settleMs: 500, pollMs: 250,
    isReady: () => true, isDue: () => false,
    measure: () => { measured++; return Promise.resolve({ pick: 'hoog' }); },
    onDone: (o) => { outcome = o; },
    ...k,
  });
  k.step(1000);
  await flush();
  eq(measured, 0, 'eigen beeldkeuze vóór de meting: niet meten');
  eq(outcome.status, 'player-choice', 'status meldt eigen keuze');
  eq(k.activeCount(), 0, 'geen open timers na eigen keuze');
}

// 7c. speler kiest beeldinstellingen TIJDENS de meting: afbreken zonder de keuze terug te draaien
{
  const k = nepKlok();
  let advice = null, restored = null, outcome = null;
  scheduleFirstRunMeasure({
    ms: 3500, settleMs: 0, pollMs: 250,
    isReady: () => true, isDue: () => !advice,
    getAdvice: () => advice, saveAdvice: (v) => { advice = v; },
    measure: ({ signal, restoreOnAbort }) => new Promise((resolve) => {
      signal.addEventListener('abort', () => { restored = restoreOnAbort(); resolve(null); });
    }),
    onDone: (o) => { outcome = o; },
    ...k,
  });
  advice = 'speler';
  k.step(250);
  await flush();
  eq(restored, false, 'eigen beeldkeuze tijdens de meting wordt niet teruggedraaid');
  eq(advice, 'speler', 'speler-marker blijft intact');
  eq(outcome.status, 'player-choice', 'status meldt eigen keuze');
}

// 7d. verborgen tabblad of pauzemenu tijdens de meting: herstelt instellingen en laat de deur open
{
  const k = nepKlok();
  let ready = true, advice = null, restored = null, outcome = null;
  scheduleFirstRunMeasure({
    ms: 3500, settleMs: 0, pollMs: 250,
    isReady: () => ready, isDue: () => true,
    getAdvice: () => advice, saveAdvice: (v) => { advice = v; },
    measure: ({ signal, restoreOnAbort }) => new Promise((resolve) => {
      signal.addEventListener('abort', () => { restored = restoreOnAbort(); resolve(null); });
    }),
    onDone: (o) => { outcome = o; },
    ...k,
  });
  ready = false;
  k.step(250);
  await flush();
  eq(restored, true, 'onderbroken meting herstelt vorige beeldinstellingen');
  eq(advice, null, 'onderbroken meting schrijft geen advies (deur blijft open)');
  eq(outcome.status, 'interrupted', 'status meldt onderbreking');
}

// 7e. extreem trage machine (time-out terwijl het venster zichtbaar en rustig is): terugval op Laag
{
  const k = nepKlok();
  let applied = null, autoVal = null, advice = null, outcome = null;
  scheduleFirstRunMeasure({
    ms: 3500, settleMs: 0, pollMs: 250, timeoutExtraMs: 7000,
    isReady: () => true, isDue: () => true,
    getAdvice: () => advice, saveAdvice: (v) => { advice = v; },
    apply: (p) => { applied = p; }, setAuto: (p) => { autoVal = p; },
    measure: ({ signal }) => new Promise((resolve) => {
      signal.addEventListener('abort', () => resolve(null));
    }),
    onDone: (o) => { outcome = o; },
    ...k,
  });
  k.step(10500);
  await flush();
  eq(applied, 'laag', 'time-out op zichtbare trage machine kiest Laag');
  eq(autoVal, 'laag', 'gfxAuto krijgt Laag');
  eq(advice, 'eerste-start:laag', 'advies bewaart eerste-start:laag');
  eq(outcome.status, 'measured', 'status is gemeten met terugval');
}

// 7f. tijdens measureAutoPreset laat noteFrame de kwaliteitsregelaar met rust
{
  const prevRaf = globalThis.requestAnimationFrame;
  let rafCb = null;
  globalThis.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  const ctl = new AbortController();
  const p = measureAutoPreset({ ms: 500, signal: ctl.signal, restoreOnAbort: false });
  eq(isAutoMeasuring(), true, 'isAutoMeasuring is aan tijdens meten');
  eq(noteFrame(40, 20), false, 'noteFrame slaat de regelaar over tijdens de achtergrondmeting');
  ctl.abort();
  await p;
  eq(isAutoMeasuring(), false, 'isAutoMeasuring is weer uit na afloop');
  globalThis.requestAnimationFrame = prevRaf;
}

// 7g. de vloertest (#1758) draait na een geslaagde meting, met de regelaar stil; niet na een time-out
for (const geslaagd of [true, false]) {
  const k = nepKlok();
  let gedaan = 0, stil = false, advice = null, outcome = null;
  scheduleFirstRunMeasure({
    ms: 3500, settleMs: 0, pollMs: 250,
    isReady: () => true, isDue: () => true,
    getAdvice: () => advice, saveAdvice: (v) => { advice = v; },
    apply: () => {}, setAuto: () => {}, refine: (p) => p,
    measure: () => Promise.resolve(geslaagd ? { pick: 'hoog' } : null),
    floorTest: async () => { gedaan++; stil = isAutoMeasuring(); },
    onDone: (o) => { outcome = o; },
    ...k,
  });
  await flush(); await flush();
  eq(gedaan, geslaagd ? 1 : 0, 'vloertest alleen na een geslaagde meting');
  if (geslaagd) eq(stil, true, 'de regelaar staat stil tijdens de vloertest');
  eq(isAutoMeasuring(), false, 'de regelaar draait weer');
  eq(outcome.status, 'measured', 'de meting is afgerond');
}

console.log(`instellingen_eerste_start_test: ${n} controles groen`);
