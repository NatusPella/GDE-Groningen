// Lokale haperingenlog (#1534, epic #1543): elk beeld dat 250 ms of langer duurt komt met tijdstempel, plek, geheugen, de zwaarste
// onderdelen van dat beeld en de dingen die er net werden geladen of gebouwd in een ringbuffer. Alles blijft op dit apparaat
// (constitutie 4): niets wordt verstuurd; "Hapering melden" in het pauzemenu bewaart de laatste metingen lokaal.
import { KEYS } from './storagekeys.js';

// Pure kern (createHitchLog) met een gedeelde instantie (hitchlog) die main.js voedt; scripts/hitchlog_test.mjs dekt de kern.

export const HITCH_MS = 250; // een beeld (of een gat tussen twee beelden) vanaf zoveel ms is een hapering
const MAX_ENTRIES = 40;
const MAX_NOTES = 60;
const NOTE_WINDOW_MS = 4000; // gebeurtenissen van de laatste 4 s vóór de hapering horen erbij

export function createHitchLog({ thresholdMs = HITCH_MS, maxEntries = MAX_ENTRIES, maxNotes = MAX_NOTES, now = () => performance.now(), wall = () => Date.now() } = {}) {
  let on = false;
  let threshold = thresholdMs;
  let context = () => ({});
  let memory = () => null;
  let onEntry = null; // meetrun (?hitch): elke vastgelegde hapering ook naar de console van de run
  const entries = [];
  const notes = []; // { at (ms, klok van now()), label, ms }
  let totalSeen = 0;

  function note(label, ms = 0) {
    if (!on) return;
    notes.push({ at: now(), label: String(label), ms: +(+ms || 0).toFixed(1) });
    if (notes.length > maxNotes) notes.splice(0, notes.length - maxNotes);
  }

  // Een beeld klaar: gap = tijd sinds het vorige beeld, cpu = werk van dit beeld, top = [[label, ms], ...] zwaarste onderdelen.
  // hidden: tabblad of venster was niet zichtbaar (dan is een lang gat geen hapering).
  function frame({ gap = 0, cpu = 0, top = [], hidden = false, programs = 0 } = {}) {
    if (!on || hidden) return null;
    const worst = Math.max(gap, cpu);
    if (!(worst >= threshold)) return null;
    totalSeen++;
    const t = now();
    const near = notes.filter((n) => t - n.at <= Math.max(NOTE_WINDOW_MS, gap)).map((n) => ({ ago: +((t - n.at) / 1000).toFixed(2), label: n.label, ms: n.ms }));
    let ctx = {};
    try { ctx = context() || {}; } catch (e) { ctx = {}; }
    let mem = null;
    try { mem = memory(); } catch (e) { mem = null; }
    const entry = {
      t: new Date(wall()).toISOString(),
      gap: +gap.toFixed(0),
      cpu: +cpu.toFixed(0),
      top: top.slice(0, 6).map(([l, ms]) => `${l} ${(+ms).toFixed(0)}`),
      ctx,
      heapMB: mem && mem.heapMB !== undefined ? +mem.heapMB.toFixed(0) : null,
      mem: mem && mem.extra ? mem.extra : undefined,
      programs: programs || 0,
      recent: near.slice(-12),
    };
    entries.push(entry);
    if (entries.length > maxEntries) entries.shift();
    if (onEntry) { try { onEntry(entry); } catch (e) { onEntry = null; /* een meetfout stoort het spel niet */ } }
    return entry;
  }

  const lines = (list = entries) => list.slice().reverse().map((e) => {
    const where = [e.ctx.plek, e.ctx.scene].filter(Boolean).join(', ');
    const rec = e.recent.length ? ` · net daarvoor: ${e.recent.map((r) => `${r.label}${r.ms ? ' ' + r.ms + ' ms' : ''} (${r.ago} s)`).join(', ')}` : '';
    return `${e.t.slice(11, 19)} · beeld ${e.gap} ms (werk ${e.cpu} ms)${where ? ' · ' + where : ''}${e.heapMB !== null ? ` · geheugen ${e.heapMB} MB` : ''}${e.top.length ? ' · zwaarst: ' + e.top.join(', ') : ''}${e.programs ? ` · ${e.programs} shaders` : ''}${rec}`;
  });

  return {
    note,
    frame,
    configure(opts = {}) {
      if (opts.on !== undefined) on = !!opts.on;
      if (opts.threshold) threshold = opts.threshold;
      if (opts.context) context = opts.context;
      if (opts.memory) memory = opts.memory;
      if (opts.onEntry !== undefined) onEntry = opts.onEntry;
    },
    get on() { return on; },
    get threshold() { return threshold; },
    entries: () => entries.slice(),
    seen: () => totalSeen,
    clear() { entries.length = 0; notes.length = 0; totalSeen = 0; },
    lines,
    // De laatste metingen als platte tekst (voor het rapport en het bestand).
    report() {
      const head = `Haperingen (beelden van ${threshold} ms of meer): ${entries.length} bewaard${totalSeen > entries.length ? `, ${totalSeen} gezien` : ''}. Alleen op dit apparaat.`;
      return [head, ...lines()].join('\n');
    },
    // Een momentopname om lokaal te bewaren (JSON-vriendelijk).
    snapshot() { return { savedAt: new Date(wall()).toISOString(), threshold, seen: totalSeen, entries: entries.slice() }; },
  };
}

export const hitchlog = createHitchLog();

// Lokale bewaarplek voor "Hapering melden": de laatste paar momentopnamen onder een eigen sleutel. Alleen als de aanroeper een opslag
// meegeeft (tests geven er een in het geheugen mee; de echte sleutel blijft buiten de testbank).
export const HITCH_STORE_KEY = KEYS.hitchLog;
const KEEP_SNAPSHOTS = 5;
export function storeHitchSnapshot(ls, snap, key = HITCH_STORE_KEY) {
  try {
    let list = [];
    try { list = JSON.parse(ls.getItem(key) || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    list.push(snap);
    while (list.length > KEEP_SNAPSHOTS) list.shift();
    ls.setItem(key, JSON.stringify(list));
    return list.length;
  } catch (e) {
    return 0;
  }
}
