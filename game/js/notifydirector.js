// The notification director (eigenaarsmelding 29-11: "soms heel veel meldingen na elkaar en dan een hele tijd niks"). It is the rhythm
// on top of the one queue (notifyqueue.js): the queue decides what is next and what holds it back (loading, cutscene, dialogue,
// menu, a high-intensity moment), the director decides WHEN a non-critical notice may come, so the whole is even instead of
// clusters and silence. Pure: no DOM, no real clock (the queue ticks it), no storage. Test: scripts/notifydirector_test.mjs,
// the before/after proof on a synthetic session: scripts/notifydirector_sim.mjs.
//
//   categories   critical     danger, police, wanted: never held back, never counted, may cut across a running notice
//                important    mission, side job, goal, reward (money), story phone texts, key tips: only a short gap of their own
//                informational discovery, achievement, city news, vehicle, outfit, normal tips: a gap of 20 s (Normaal)
//                ambience     radio, phone side talk: a gap of 60 s (Normaal)
//                system       menu notice, name card, map reveal: they live in their own context (pause menu, a film), outside the rhythm
//   rhythm       a minimum gap between any two non-critical notices (Normaal 10 s, so at most one in view and one per 10 s), per category a
//                minimum gap since the last one of that category, and a global limit of non-critical notices per minute; important ones win
//                the free place first (priority), a mission card (queue prio 7) is never held by the rhythm
//   spreading    a notice that may not come yet waits (and a different category may pass it); one that waits longer than its
//                age limit lapses and goes to the log "Gemiste meldingen" (the last 30), so nothing is lost silently
//   setting      Instellingen > Hints & uitleg > Meldingen: Veel, Normaal (default), Weinig, Alleen belangrijk
// Samen spelen: local per player (every player has his own queue and director), nothing goes over the net.

const CATEGORIES = Object.freeze(['critical', 'important', 'informational', 'ambience', 'system']);
export const LEVELS = Object.freeze(['veel', 'normaal', 'weinig', 'belangrijk']);
const DEFAULT_LEVEL = 'normaal';
const LOG_MAX = 30;
const RATE_WINDOW_S = 60;

// per level: gap (s: `any` since the last non-critical notice of any category, and per category since the last one of that category), perMinute (every non-critical category, as docs/MELDINGEN-21-11.md says), age (s, how long a
// waiting notice may wait before it lapses), allow (the categories that come at all; the rest goes to the log).
export const PROFILES = Object.freeze({
  veel: { gap: { any: 6, important: 3, informational: 10, ambience: 30 }, perMinute: 7, age: { important: 60, informational: 45, ambience: 30 }, allow: ['critical', 'important', 'informational', 'ambience', 'system'] },
  normaal: { gap: { any: 10, important: 5, informational: 20, ambience: 60 }, perMinute: 4, age: { important: 60, informational: 30, ambience: 20 }, allow: ['critical', 'important', 'informational', 'ambience', 'system'] },
  weinig: { gap: { any: 15, important: 8, informational: 40, ambience: 120 }, perMinute: 2, age: { important: 60, informational: 30, ambience: 15 }, allow: ['critical', 'important', 'informational', 'system'] },
  belangrijk: { gap: { any: 15, important: 8, informational: 60, ambience: 120 }, perMinute: 1, age: { important: 60, informational: 30, ambience: 10 }, allow: ['critical', 'important', 'system'] },
});

// The category of a queue kind (KINDS of notifyqueue.js). A source may say so itself with `category`.
const KIND_CATEGORY = Object.freeze({
  danger: 'critical', police: 'critical', wanted: 'critical',
  mission: 'important', sidejob: 'important', goal: 'important', money: 'important',
  achievement: 'informational', unlock: 'informational', outfit: 'informational', vehicle: 'informational', area: 'informational',
  sighted: 'informational', discovery: 'informational', tip: 'informational', hint: 'informational', news: 'informational',
  radio: 'ambience',
  menu: 'system', namecard: 'system', reveal: 'system',
});

// it: a queue item { kind, prio?, keep?, category? }. A phone text from the story (prio 5+) and a tip or hint that must not be missed (keep)
// are important; other phone texts are ambience.
export function categoryOf(it) {
  if (!it) return 'informational';
  if (CATEGORIES.includes(it.category)) return it.category;
  if (it.kind === 'phone') return Number.isFinite(it.prio) && it.prio >= 5 ? 'important' : 'ambience';
  if ((it.kind === 'tip' || it.kind === 'hint') && it.keep) return 'important';
  return KIND_CATEGORY[it.kind] || 'informational';
}

export const validLevel = (v) => (LEVELS.includes(v) ? v : DEFAULT_LEVEL);

// levelOf: () => level (the setting; read at every question, so a change in Instellingen counts at once).
export function createDirector({ levelOf = () => DEFAULT_LEVEL, logMax = LOG_MAX } = {}) {
  let t = 0;                          // seconds since the start (the queue ticks it)
  const last = {};                    // category -> time of the last notice shown (and `any`: of any non-critical one)
  let recent = [];                    // times of the shown notices that count for the limit (important, informational, ambience)
  let log = [];                       // newest first: { at, kind, category, text, reason }
  let seq = 0;
  const stat = { shown: 0, missed: 0, suppressed: 0 };

  const profile = () => PROFILES[validLevel(levelOf())];
  const prune = () => { recent = recent.filter((x) => t - x < RATE_WINDOW_S); };

  const api = {
    categoryOf,
    get level() { return validLevel(levelOf()); },
    get now() { return t; },
    tick(dt) { if (Number.isFinite(dt) && dt > 0) { t += dt; prune(); } },

    // Does the level let this category come at all? Something the queue never loses (a first achievement) still comes, at the pace of the rhythm.
    suppressed(it, neverLost = false) {
      const cat = it.category || categoryOf(it);
      return !neverLost && !profile().allow.includes(cat);
    },

    // May this notice come now? (the queue asks it for everything that waits)
    mayShow(it) {
      const cat = it.category || categoryOf(it);
      if (cat === 'critical' || cat === 'system') return true;
      const p = profile();
      const since = t - (last[cat] === undefined ? -Infinity : last[cat]);
      const ok = since >= (p.gap[cat] || 0) && t - (last.any === undefined ? -Infinity : last.any) >= p.gap.any && (prune(), recent.length < p.perMinute);

      return ok;
    },

    // How long may it wait? Seconds; `Infinity` for critical and system (the queue's own rules decide).
    ageLimit(it) {
      const cat = it.category || categoryOf(it);
      if (cat === 'critical' || cat === 'system') return Infinity;
      return profile().age[cat] || 60;
    },

    shown(it) {
      const cat = it.category || categoryOf(it);
      stat.shown++;
      if (cat === 'critical' || cat === 'system') return;
      last[cat] = last.any = t;
      recent.push(t);
    },

    // A notice the player did not get: suppressed by the level, lapsed (too old), folded or capped. Goes to the log.
    missed(it, reason = 'verlopen') {
      const cat = it.category || categoryOf(it);
      const text = String(it.text || '').trim();
      if (cat === 'system' || !text) return;
      stat.missed++;
      if (reason === 'onderdrukt') stat.suppressed++;
      log.unshift({ id: ++seq, at: t, kind: it.kind, category: cat, text, reason });
      if (log.length > logMax) log.length = logMax;
    },

    getLog() { return log.slice(); },
    clearLog() { log = []; },
    stats() { return { ...stat, recent: recent.length }; },
    reset() { t = 0; for (const k of Object.keys(last)) delete last[k]; recent = []; log = []; seq = 0; stat.shown = stat.missed = stat.suppressed = 0; },
  };
  return api;
}

// Dutch label of a reason in the log
const REASON_LABEL = Object.freeze({ verlopen: 'te laat', onderdrukt: 'uit door de instelling', samengevoegd: 'samengevoegd', afgekapt: 'vervangen' });

// The lines of the log for the menu: "Tekst (reden)", newest first, at most 30. Pure, so the test needs no DOM.
export function missedNoticeLines(log) {
  return (Array.isArray(log) ? log : []).slice(0, LOG_MAX).map((e) => {
    const t = String(e.text || '').replace(/\s+/g, ' ').trim();
    const why = REASON_LABEL[e.reason];
    return why ? `${t} (${why})` : t;
  }).filter(Boolean);
}
