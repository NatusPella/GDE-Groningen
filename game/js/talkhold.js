import { devWarn } from './devwarn.js';
// A conversation that has the screen and the voice itself (Beppe's kitchen table, beppe_gesprek.js) holds the story's own talk
// (storytalk.js: a bridge scene, a remark). F3j (kwaliteitsronde 0.70): without it a bridge (O1 "Het kaartje") that was running at
// her door went on underneath, its subtitles over her panel and its voices in the gaps between her lines. Pure; tested by
// scripts/talkhold_test.mjs.

// holds(): a set of probes; held() is true while any of them says so. A probe that throws holds nothing.
export function createTalkHold() {
  const probes = new Set();
  return {
    add(fn) { probes.add(fn); return () => probes.delete(fn); },
    held() {
      for (const fn of probes) { try { if (fn()) return true; } catch (e) { /* a broken probe holds nothing */ devWarn('talkhold', e); } }
      return false;
    },
  };
}

// The talk record `c` ({ i, t, until, el, shownLine }) when the hold starts: the line that was up stops (stop(c.el): voice) and is
// played again from the start when the hold is over (i steps back, so the next step plays the same line after `gap`); `quiet`
// keeps its subtitle off until then. Once per hold (c.rewound; the caller clears it when the hold is over). True when it rewound.
export function rewindHeldLine(c, stop = null, gap = 0.25) {
  if (!c || c.rewound) return false;
  c.rewound = true;
  if (c.i < 0) return false; // still in the delay before the first line: nothing to take back
  if (stop && c.el) stop(c.el);
  c.el = null;
  c.i -= 1;
  c.t = 0;
  c.until = gap;
  c.shownLine = null;
  c.quiet = true;
  return true;
}
