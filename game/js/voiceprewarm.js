// Stemmen vooraf laden (audio-audit 13-12, nr. 6): elke regel maakte pas op het moment van de ondertitel een Audio-element, zodat de
// stem op een trage schijf of in de webversie een tel later begon en het eind van een zin kon wegvallen. Een scène of gesprek vraagt
// hier om de eerstvolgende opnames: de browser haalt het bestand binnen en bewaart het, het afspelen zelf blijft zoals het was.
// Puur: audio.js geeft een fabriek voor het element (new Audio) en een opruimer; zo draait de test zonder browser.

import { devWarn } from './devwarn.js';

// de eerstvolgende `n` opnames vanaf regel `from`; srcOf haalt het bestand uit een regel (standaard l.voice als tekst)
export function upcomingVoiceSrcs(lines, from, n = 2, srcOf = (l) => (l && typeof l.voice === 'string' ? l.voice : null)) {
  if (!Array.isArray(lines)) return [];
  const uit = [];
  for (let i = Math.max(0, from | 0); i < lines.length && uit.length < n; i++) {
    const s = srcOf(lines[i]);
    if (typeof s === 'string' && s && !uit.includes(s)) uit.push(s);
  }
  return uit;
}

// bewaart hooguit `cap` elementen (de oudste gaat eruit): Chromium weigert nieuwe spelers als er te veel tegelijk leven
export function createVoicePreloader(makeEl, release, { cap = 4 } = {}) {
  const els = new Map();
  return {
    preload(srcs) {
      let nieuw = 0;
      for (const src of Array.isArray(srcs) ? srcs : []) {
        if (typeof src !== 'string' || !src) continue;
        if (els.has(src)) { const e = els.get(src); els.delete(src); els.set(src, e); continue; } // recent gebruikt: achteraan
        let el = null;
        try { el = makeEl(src); } catch (e) { el = null; }
        if (!el) continue;
        els.set(src, el);
        nieuw++;
        while (els.size > cap) {
          const oud = els.keys().next().value;
          try { release(els.get(oud)); } catch (e) { /* al weg */ devWarn('voiceprewarm', e); }
          els.delete(oud);
        }
      }
      return nieuw;
    },
    has: (src) => els.has(src),
    size: () => els.size,
    clear() { for (const e of els.values()) { try { release(e); } catch (x) { /* al weg */ devWarn('voiceprewarm', x); } } els.clear(); },
  };
}
