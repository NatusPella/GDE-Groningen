// The new story's text (game/storydata/script.json, built from docs/verhaal/nieuw/09-script-akte*.md
// by scripts/build_story_data.mjs; sharded into index.json + act-*.json at build time by desktop/build.mjs).
//
// A line is `textOnly` when no recording exists for its exact text: it is shown (subtitle, talk
// line, phone card, radio card) with the speaker's name and colour for a readable time and
// nothing is played, so the flow never waits for audio. A line with a recording plays it, found
// under its manifest (`rec`: story, lines or banter) by "<voice name>|<text>".
//
// What this module hands out:
//   storyLines(ids, opts)      cutscene lines [who, text, opts] for missionstory.js (intro, outro, stage scenes)
//   talkLines(id)              lines for storytalk.js, the subtitle talk that runs during a mission
//   radioContacts(step, at)    Radio Nachtstreek fragments for storycontact.js (anchor at 'start' or 'after' a step)
//   appSchedule()/appsAt(step, at)   the silent app texts and the step they arrive on
//   banterExchanges()/banterLineVoice(line)  banter.js exchanges and the recording of each line
//   readingTime(text)          how long a line is up when nothing is played
// Pure apart from the fetch of the data; Node tests call setStoryData().

import { openBank } from './voicebank.js';

const BASE = typeof document !== 'undefined' && typeof location !== 'undefined' ? new URL('../', import.meta.url).href : '';
const BANKS = { story: openBank('story'), lines: openBank('lines'), banter: openBank('banter') };
const DIRS = { story: BANKS.story.dir, lines: BANKS.lines.dir, banter: BANKS.banter.dir };

let syntheticData = null;
let indexData = null;
let indexPromise = null;
let indexMetaById = new Map();
let stepToAct = new Map();
let byId = new Map();
const loadedActs = new Map();
const actPromises = new Map();
const actListeners = new Set();
const manifests = { story: BANKS.story.entries, lines: BANKS.lines.entries, banter: BANKS.banter.entries };

// Used by Node unit tests to inject synthetic story data and optional manifests directly.
export function setStoryData(d, m = null) {
  syntheticData = d;
  byId = new Map((d && d.scenes ? d.scenes : []).map((s) => [s.id, s]));
  if (m) Object.assign(manifests, m);
}

// Subscribe to notifications whenever a new act bundle finishes loading (e.g. banter.js pool refresh).
export function onStoryActLoaded(fn) {
  if (typeof fn === 'function') actListeners.add(fn);
  return () => actListeners.delete(fn);
}

function notifyActLoaded(act) {
  for (const fn of actListeners) {
    try { fn(act); } catch (e) { console.warn('[storytext] act listener error', e); }
  }
}

function populateFromFullScript(d) {
  if (!d || !Array.isArray(d.scenes)) return null;
  const acts = [...new Set(d.scenes.map((s) => s.act))].sort((a, b) => a - b);
  indexData = {
    acts,
    speakers: d.speakers || {},
    scenes: d.scenes.map((s) => ({
      id: s.id, act: s.act, step: s.step, kind: s.kind, lines: s.lines.length,
      ...(s.anchor ? { anchor: s.anchor } : {}),
      ...(s.pool ? { pool: s.pool } : {}),
    })),
    apps: computeAppSchedule(d.scenes),
  };
  indexMetaById = new Map(indexData.scenes.map((s) => [s.id, s]));
  stepToAct = new Map();
  for (const s of indexData.scenes) {
    if (s.step && !stepToAct.has(s.step)) stepToAct.set(s.step, s.act);
  }
  for (const act of acts) {
    const actScenes = d.scenes.filter((s) => s.act === act);
    loadedActs.set(act, actScenes);
    actPromises.set(act, Promise.resolve(true));
    for (const sc of actScenes) byId.set(sc.id, sc);
  }
  for (const act of acts) notifyActLoaded(act);
  return indexData;
}

// Lazily load the lightweight storydata/index.json metadata index (deduplicated).
// Falls back to storydata/script.json on 404 (e.g. un-staged dev checkout without build shards).
function loadStoryIndex() {
  if (syntheticData) return Promise.resolve(syntheticData);
  if (indexData) return Promise.resolve(indexData);
  if (indexPromise) return indexPromise;
  if (typeof fetch !== 'function' || !BASE) return Promise.resolve(null);
  indexPromise = fetch(BASE + 'storydata/index.json')
    .then((r) => {
      if (r.ok) return r.json();
      if (r.status === 404) {
        return fetch(BASE + 'storydata/script.json')
          .then((r2) => (r2.ok ? r2.json() : null))
          .then((d) => (d ? populateFromFullScript(d) : null));
      }
      return null;
    })
    .then((idx) => {
      if (!idx) { indexPromise = null; return null; }
      if (indexData) return indexData; // already populated by script.json fallback
      indexData = idx;
      indexMetaById = new Map((idx.scenes || []).map((s) => [s.id, s]));
      stepToAct = new Map();
      for (const s of idx.scenes || []) {
        if (s.step && !stepToAct.has(s.step)) stepToAct.set(s.step, s.act);
      }
      return idx;
    })
    .catch(() => { indexPromise = null; return null; });
  return indexPromise;
}

// Load a specific act bundle (storydata/act-<N>.json) plus its voice shard, optionally prefetching act N+1.
export async function ensureStoryAct(act, { prefetchNext = true } = {}) {
  if (syntheticData) return true;
  const idx = await loadStoryIndex();
  if (!idx) return false;
  const n = Number(act);
  if (!Number.isInteger(n) || !(idx.acts || []).includes(n)) return false;

  // Ensure story and banter voice banks plus this act's lines shard are loading alongside the act script.
  BANKS.story.load();
  BANKS.banter.load();
  const voiceReady = Promise.all([
    BANKS.lines.loadShard(`story-act-${n}.json`),
    BANKS.lines.loadShard('story-fallback.json'),
  ]);

  let p = actPromises.get(n);
  if (!p) {
    p = fetch(BASE + `storydata/act-${n}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((bundle) => {
        if (!bundle || !Array.isArray(bundle.scenes)) { actPromises.delete(n); return false; }
        loadedActs.set(n, bundle.scenes);
        for (const sc of bundle.scenes) byId.set(sc.id, sc);
        notifyActLoaded(n);
        return true;
      })
      .catch(() => { actPromises.delete(n); return false; });
    actPromises.set(n, p);
  }
  const [ok] = await Promise.all([p, voiceReady]);
  if (ok && prefetchNext && (idx.acts || []).includes(n + 1) && !actPromises.has(n + 1)) {
    // Background prefetch of the next act without blocking the caller or cascading further.
    ensureStoryAct(n + 1, { prefetchNext: false }).catch(() => {});
  }
  return ok;
}

// Resolve the act number for a step ID from the index and ensure its bundle is loaded.
export async function ensureStoryForStep(stepId, opts = {}) {
  if (syntheticData) return true;
  const idx = await loadStoryIndex();
  if (!idx) return false;
  const act = (stepId && stepToAct.get(stepId)) || (opts.fallbackAct || 1);
  return ensureStoryAct(act, opts);
}

// Ensure every act bundle needed for one or more scene IDs is loaded.
export async function ensureStoryForScenes(ids, opts = {}) {
  if (syntheticData) return true;
  const idx = await loadStoryIndex();
  if (!idx) return false;
  const acts = new Set();
  for (const id of [].concat(ids || [])) {
    const meta = id ? indexMetaById.get(id) : null;
    if (meta) acts.add(meta.act);
  }
  if (!acts.size) acts.add(opts.fallbackAct || 1);
  const res = await Promise.all([...acts].map((a) => ensureStoryAct(a, opts)));
  return res.every(Boolean);
}

// Synchronous readiness check for one or more scene IDs; triggers loading if any act is not yet present.
export function scenesReady(ids) {
  if (syntheticData) return true;
  const list = [].concat(ids || []).filter(Boolean);
  if (!list.length) return loadedActs.size > 0;
  if (!indexData) { loadStoryIndex(); return false; }
  let allReady = true;
  for (const id of list) {
    if (byId.has(id)) continue;
    const meta = indexMetaById.get(id);
    if (meta) {
      allReady = false;
      ensureStoryAct(meta.act).catch(() => {});
    }
  }
  return allReady;
}

// Run fn immediately if the requested scenes are loaded; otherwise load their act(s) first and then run fn.
// If story data cannot be fetched (e.g. headless Node tests) or loading fails, calls onFail if provided.
export function onStoryReady(ids, fn, onFail = null) {
  if (scenesReady(ids)) { fn(); return true; }
  if (typeof fetch !== 'function' || !BASE) {
    if (onFail) onFail();
    return false;
  }
  ensureStoryForScenes(ids)
    .then((ok) => { if (ok) fn(); else if (onFail) onFail(); })
    .catch(() => { if (onFail) onFail(); });
  return false;
}

const storyIndexReady = () => !!(syntheticData || indexData);
const loadedStoryActs = () => (syntheticData ? [...new Set(syntheticData.scenes.map((s) => s.act))].sort((a, b) => a - b) : [...loadedActs.keys()].sort((a, b) => a - b));

// { src, dur } of a banter line's recording (src absolute), or null when it has none. The line
// names its own manifest (`rec`); a short reaction without one comes from the banter bank.
const SPEAKER_KEY = { T: 'Tammo', A: 'Anita' };
export function banterLineVoice(l) {
  if (!l) return null;
  const rec = l[3] || 'banter';
  const who = l[4] || SPEAKER_KEY[l[0]] || l[0];
  const v = manifests[rec] && manifests[rec][who + '|' + l[1]];
  return v ? { src: DIRS[rec] + v.src, dur: v.dur } : null;
}

export function storyDataReady(actOrStepOrIds = null) {
  if (syntheticData) return true;
  if (actOrStepOrIds != null) {
    if (Array.isArray(actOrStepOrIds)) return scenesReady(actOrStepOrIds);
    if (typeof actOrStepOrIds === 'number') return loadedActs.has(actOrStepOrIds);
    if (!indexData) { loadStoryIndex(); return false; }
    if (indexMetaById.has(actOrStepOrIds)) return scenesReady(actOrStepOrIds);
    const act = stepToAct.get(actOrStepOrIds);
    return act != null ? loadedActs.has(act) : loadedActs.size > 0;
  }
  return loadedActs.size > 0;
}

export const scene = (id) => byId.get(id) || null;

// All scenes of the script: returns loaded full scenes where available, and lightweight metadata
// entries (with pre-computed konMinder counts for creditsstats.js) for unloaded acts.
export function allScenes() {
  if (syntheticData) return syntheticData.scenes;
  if (!indexData) return [];
  return indexData.scenes.map((meta) => {
    const full = byId.get(meta.id);
    if (full) return full;
    const lines = meta.konMinder
      ? Array.from({ length: meta.konMinder }, () => ({ speaker: 'Tammo', text: 'Kon minder.' }))
      : [];
    return { ...meta, lines };
  });
}

if (typeof window !== 'undefined') {
  window.__storytext = {
    ready: () => storyDataReady(),
    indexReady: () => storyIndexReady(),
    loadedActs: () => loadedStoryActs(),
    ensureAct: (act, opts) => ensureStoryAct(act, opts),
    ensureScenes: (ids, opts) => ensureStoryForScenes(ids, opts),
    counts: () => {
      if (syntheticData) return { scenes: syntheticData.scenes.length, lines: syntheticData.scenes.reduce((a, s) => a + s.lines.length, 0) };
      if (indexData) return { scenes: indexData.scenes.length, lines: indexData.scenes.reduce((a, s) => a + (s.lines || 0), 0) };
      return null;
    },
    talk: (id) => talkLines(id),
    // de id's van alle scènes: de verhaaltest zoekt er een zonder opnames (de TTS-rondes voegen stemmen toe)
    scenes: () => (syntheticData ? syntheticData.scenes.map((s) => s.id) : indexData ? indexData.scenes.map((s) => s.id) : []),
  };
}

// How long a line stays up when nothing is spoken: reading time, a bit slower than the recorded pace.
// Verfijning 22-11: een lange regel kreeg altijd hoogstens 8 s (het plafond viel bij 115 tekens), dus een regel van 200 tekens
// stond in 26 tekens per seconde in beeld. Plafond nu 12 s; de leesstand uit Instellingen (Leestijd: ruim) rekt de tijd van
// een regel zonder opname 1,5 keer op; 'geen timer' telt hier als 'ruim'; het wachten op een toets doet cinematics.js (gesprekspoort.js, #1655).
export const READING_CAP_S = 12;
export const READING_RUIM = 1.5;
export function readingTime(text, mode = 'normaal') {
  const base = Math.max(2.2, Math.min(READING_CAP_S, 1.3 + String(text || '').length * 0.058));
  return mode === 'ruim' || mode === 'geen' ? Math.round(base * READING_RUIM * 100) / 100 : base;
}

// { src, dur } of the recording of a line (src absolute), or null for a text-only line.
function lineVoice(l) {
  if (!l || l.textOnly || !l.rec) return null;
  const v = manifests[l.rec] && manifests[l.rec][(l.voice || l.speaker) + '|' + l.text];
  return v ? { src: DIRS[l.rec] + v.src, dur: v.dur } : null;
}

// The banter manifest's recording of "<speaker>|<text>" with its src relative to the story voice folder
// (audio/voicelines/story/), for a cutscene that only knows story and lines.
export function storyDirRecording(speaker, text) {
  const v = manifests.banter[speaker + '|' + text];
  return v ? { src: '../banter/' + v.src, dur: v.dur } : null;
}

const NAMECARD = { 'duivenmelker bert': 'bert', 'durk & douwe': 'durk', 'jelle terpstra': 'jelle', 'mevrouw hoving': 'bewaarder', sjabbe: 'sjabbe', tessa: 'anita', tammo: 'tammo', berend: 'berend', rikus: 'rikus' };

// The CHARACTERS key whose name card the scene announces for this speaker: reads pre-extracted `cards`
// from sharded bundles/index, falling back to parsing `regie` for synthetic test data.
function cardKeys(sc) {
  if (sc.cards) return sc.cards;
  const meta = indexMetaById.get(sc.id);
  if (meta && meta.cards) return meta.cards;
  const out = {};
  for (const r of sc.regie || []) {
    const m = /Naamkaart(?: voor)?:? ([A-ZÄËÏÖÜ&.,' ]+?)(?:\.|\)|,? in beeld|$)/.exec(r);
    if (!m) continue;
    const key = NAMECARD[m[1].trim().toLowerCase()];
    if (key) out[key === 'anita' ? 'A' : key === 'tammo' ? 'T' : key] = key;
    if (m[1].trim().toLowerCase() === 'durk & douwe') out.douwe = null;
  }
  return out;
}

// The speaker keys of the script (script.json `key`) become the keys of missionstory.js: T and A stay,
// Rikus on the radio is the narrator V, the mission's own NPC is N.
const whoOf = (l, npc) => (l.key === 'rikus' && l.channel === 'radio' ? 'V' : l.key === npc ? 'N' : l.key);

// Lines of one or more scenes (ids), optionally a slice [from, to) of the joined lines, as
// [who, text, opts] for missionstory.js timeline(): opts { tag, radio, phone, card, clue, textOnly }.
export function storyLines(ids, { npc = null, from = 0, to = Infinity, channels = null } = {}) {
  const out = [];
  for (const id of [].concat(ids)) {
    const sc = scene(id);
    if (!sc) {
      if (!syntheticData) ensureStoryForScenes(id).catch(() => {});
      continue;
    }
    const cards = cardKeys(sc);
    const carded = new Set();
    for (const l of sc.lines) {
      if (l.channel === 'app-stil') continue;
      if (channels && !channels.includes(l.channel)) continue;
      const who = whoOf(l, npc);
      const o = { tag: l.tag };
      if (l.channel === 'radio') o.radio = true;
      if (l.channel === 'telefoon') o.phone = true;
      if (l.textOnly) o.textOnly = true;
      if (cards[l.key] && !carded.has(l.key)) { carded.add(l.key); o.card = cards[l.key]; }
      if (l.text === '"Tige tank! – J."') o.clue = true;
      out.push([who, l.text, o]);
    }
  }
  return out.slice(from, to);
}

// All lines of scenes as plain objects (speaker id for the colour, the recording or null).
export function talkLines(ids, { from = 0, to = Infinity } = {}) {
  const out = [];
  for (const id of [].concat(ids)) {
    const sc = scene(id);
    if (!sc) {
      if (!syntheticData) ensureStoryForScenes(id).catch(() => {});
      continue;
    }
    for (const l of sc.lines) {
      if (l.channel === 'app-stil') continue;
      out.push({ speaker: l.voice || l.speaker, text: l.text, voice: lineVoice(l), channel: l.channel, textOnly: !!l.textOnly, ...(l.form ? { form: l.form } : {}) });
    }
  }
  return out.slice(from, to);
}

// Check whether any radio contact anchored at (step, at) belongs to an act bundle not yet loaded.
export function hasUnloadedRadioContacts(step, at) {
  if (syntheticData) return false;
  if (!indexData) { loadStoryIndex(); return true; }
  return indexData.scenes.some((s) => s.kind === 'radio' && s.anchor && s.anchor.step === step && s.anchor.at === at && !byId.has(s.id));
}

// Radio Nachtstreek fragments hung on a step: [{ lines: [[key, text, { tag }]], caller }] for storycontact.js
export function radioContacts(step, at) {
  if (syntheticData) {
    return syntheticData.scenes.filter((s) => s.kind === 'radio' && s.anchor && s.anchor.step === step && s.anchor.at === at).map((s) => ({
      id: s.id,
      lines: s.lines.filter((l) => l.channel !== 'app-stil').map((l) => [l.key, l.text, { tag: l.tag }]),
    }));
  }
  if (!indexData) return [];
  const out = [];
  for (const meta of indexData.scenes) {
    if (meta.kind !== 'radio' || !meta.anchor || meta.anchor.step !== step || meta.anchor.at !== at) continue;
    const s = byId.get(meta.id);
    if (!s) {
      ensureStoryAct(meta.act).catch(() => {});
      continue;
    }
    out.push({
      id: s.id,
      lines: s.lines.filter((l) => l.channel !== 'app-stil').map((l) => [l.key, l.text, { tag: l.tag }]),
    });
  }
  return out;
}

// The silent app texts reach the player on the step they are about. Two sources:
//  - app-stil lines inside a mission scene (Mem's texts in M07.3, M10.4, M11.6, M16.6, M18.4, M21.2, Tammo's in T1):
//    on the scene's own step, after it (EMBEDDED_AT: 'start' where the text opens the step);
//  - the app scenes (A1.1-A5.2, anchored after a step): normally all after that step, but spread over the steps
//    they are about with APP_SCHEDULE: scene id -> per line [step, 'start' | 'after'].
// An app line whose text is already delivered from a mission scene is dropped, so nothing arrives twice.
const EMBEDDED_AT = { 'M21.2': 'start' };
const APP_SCHEDULE = {
  'A1.1': [['M02', 'after'], ['M03', 'after'], ['M05', 'start'], ['M06', 'start'], ['M03', 'start']],
  'A2.1': [['M07', 'after'], ['M10', 'after'], ['M10', 'after'], ['M11', 'after'], ['M11', 'after'], ['M08', 'start']],
  'A3.1': [['M15', 'after'], ['M15', 'after'], ['M16', 'after'], ['M16', 'after'], ['M16', 'after']],
  'A4.1': [['M19', 'after'], ['M19', 'after'], ['M19', 'after'], ['M19', 'after']],
  // inspiratiepakket (21-11): de logeerkamer en Mem, het kasboekje en de lijst, Femke
  'A2.2': [['M08', 'after'], ['M08', 'after'], ['M08', 'after'], ['M08', 'after'], ['M08', 'after'], ['M08', 'after'], ['M10', 'after'], ['M10', 'after'], ['M10', 'after']],
  'A3.4': [['M14', 'after'], ['M14', 'after'], ['M14', 'after'], ['M14', 'after'], ['M15', 'after'], ['M15', 'after'], ['M15', 'after']],
  'A4.2': [['M18', 'after'], ['M18', 'after'], ['M18', 'after']],
};
const NAMES = { FEMKE: 'Femke', TESSA: 'Tessa', TAMMO: 'Tammo', MEM: 'Mem', RIKUS: 'Rikus', JELLE: 'Jelle', SJOERD: 'Sjoerd', SJABBE: 'Sjabbe', HENK: 'Henk', BEREND: 'Berend' };

function computeAppSchedule(scenes) {
  const out = [];
  const embedded = new Set();
  for (const s of scenes) {
    if (s.kind === 'app') continue;
    for (const l of s.lines) if (l.channel === 'app-stil' && s.step) { embedded.add(l.text); out.push({ step: s.step, at: EMBEDDED_AT[s.id] || 'after', from: NAMES[l.from] || l.from, text: l.text }); }
  }
  for (const s of scenes) {
    if (s.kind !== 'app') continue;
    s.lines.filter((l) => l.channel === 'app-stil').forEach((l, k) => {
      if (embedded.has(l.text)) return;
      const sched = APP_SCHEDULE[s.id];
      const [st, when] = sched ? sched[k] || [] : [s.anchor && s.anchor.step, s.anchor && s.anchor.at];
      if (st && when) out.push({ step: st, at: when, from: NAMES[l.from] || l.from, text: l.text });
    });
  }
  return out;
}

// Every silent app text of the script with the step and moment it is due: [{ step, at, from, text }]
export function appSchedule() {
  if (syntheticData) return computeAppSchedule(syntheticData.scenes);
  return indexData && Array.isArray(indexData.apps) ? indexData.apps : [];
}

// The silent app texts due at `step` ('start' or 'after'): [{ from: 'Tessa', text }]. Never read aloud.
export function appsAt(step, at) {
  return appSchedule().filter((a) => a.step === step && a.at === at).map((a) => ({ from: a.from, text: a.text }));
}

// --- banter -----------------------------------------------------------------------------------------

// where a banter pool is heard: after the first mission of the act it follows, until the next act starts
const POOL_GATE = { B1: { until: 'M07' }, B2: { needs: 'M07', until: 'M12' }, B3: { needs: 'M12', until: 'M17' }, B4: { needs: 'M17', until: 'M22' }, B5: { needs: 'M22', until: 'M26' } };
// the exchanges of a pool (the script lists them one after the other)
const POOL_SPLIT = { B1: [2, 3, 5, 4] };

function chunk(lines, sizes) {
  if (sizes) {
    const out = [];
    let i = 0;
    for (const n of sizes) { out.push(lines.slice(i, i + n)); i += n; }
    if (i < lines.length) out.push(lines.slice(i));
    return out;
  }
  // no split given: a new exchange starts where Tammo speaks after Tessa and the one before has two lines at least
  const out = [];
  let cur = [];
  for (const l of lines) {
    if (cur.length >= 2 && l[0] === 'T' && cur[cur.length - 1][0] === 'A') { out.push(cur); cur = []; }
    cur.push(l);
  }
  if (cur.length) out.push(cur);
  return out;
}

// banter.js exchanges for the new arc: the autogesprekken of the script. The pools [B1]-[B5] are
// idle chit-chat in the car (gated per act); an "Autogesprek" scene of a mission is heard in the
// first shared ride after that mission. Lines [speaker 'T' | 'A', text, tag, rec, voice]:
// `rec` is the manifest the recording lives in (story, lines or banter) and `voice` the name
// its key uses (Tessa is 'Anita' in the manifests). banterLineVoice resolves it.
export function banterExchanges() {
  const scenes = syntheticData
    ? syntheticData.scenes
    : indexData
      ? indexData.scenes.filter((m) => m.kind === 'banter').map((m) => byId.get(m.id)).filter(Boolean)
      : [];
  const out = [];
  for (const s of scenes) {
    if (s.kind !== 'banter') continue;
    const lines = s.lines.filter((l) => l.key === 'T' || l.key === 'A').map((l) => [l.key, l.text, l.tag, l.rec, l.voice || l.speaker]);
    if (!lines.length) continue;
    if (s.pool) {
      // een extra pool (B1.1, B2.2, ...) is één uitwisseling en volgt de poort van zijn akte
      const base = s.pool.replace(/\.\d+$/, '');
      const sizes = POOL_SPLIT[s.pool] || (base !== s.pool ? [lines.length] : undefined);
      chunk(lines, sizes).forEach((ex, i) => out.push({ id: `n-${s.pool}-${i}`, trigger: 'idle', ...(POOL_GATE[s.pool] || POOL_GATE[base] || {}), lines: ex }));
    } else {
      out.push({ id: `n-${s.id}`, trigger: `after:${s.step}:pass`, lines });
    }
  }
  return out;
}
