// Mechanische DS3-scan voor docs/reviews/CODE-REVIEW-21-11-ds3-compliance.md (alleen lezen).
//   node docs/reviews/ds3-scan.mjs [--json=<bestand>]
// Telt per bestand: harde kleuren, lettergroottes, lettertypen, beweging, emoji/symbolen in game/js (css, js, index.html).
// Grove heuristiek (regexen, geen parser): getallen zijn ondergrenzen/indicaties; elke bevinding in het rapport is met de hand nagelopen.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', '..');
const GJ = path.join(ROOT, 'game', 'js');
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!/^(audio|sfx|scene3d|net|police|vehicle|scene)$/.test(e.name)) walk(p); } else if (/\.(css|js|mjs)$/.test(e.name)) files.push(p);
  }
})(GJ);
files.push(path.join(ROOT, 'game', 'index.html'));

const NAMED = 'white|black|red|green|blue|yellow|orange|gray|grey|silver|gold|cyan|magenta|purple|pink|brown|lime|navy|teal|maroon|olive|aqua|crimson|tomato|coral|salmon|khaki|ivory|beige';
const RE_HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
const RE_FN = /\b(?:rgba?|hsla?)\(/g;
const RE_NAMED = new RegExp(`(?:color|background(?:-color)?|border(?:-[a-z]+)*|outline|fill|stroke|box-shadow|text-shadow)\\s*:[^;{}'"\`]*\\b(?:${NAMED})\\b`, 'gi');
const RE_FS = /font-size\s*:\s*([^;}'"`]+)/gi;
const RE_FFAM = /font-family\s*:\s*([^;}'"`]+)/gi;
const RE_FONT = /\bfont\s*:\s*([^;}'"`]+)/gi;
const RE_ANIM_INF = /animation[^;{}]*\binfinite\b/gi;
const RE_DUR = /(?:transition|animation)(?:-duration)?\s*:[^;}'"`]*?(\d*\.?\d+)(ms|s)\b/gi;
const RE_TRANS_LAYOUT = /transition(?:-property)?\s*:[^;}]*\b(?:all|width|height|top|left|right|bottom|margin[\w-]*|padding[\w-]*|max-height)\b/gi;
const RE_EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{25A0}-\u{25FF}\u{2713}\u{2714}\u{2715}\u{2716}\u{00D7}\u{FE0F}]/gu;
const RE_FIXED = /position\s*:\s*(?:fixed|absolute)/gi;
const RE_OUTLINE0 = /outline\s*:\s*(?:none|0)\b/gi;

function stripComments(s, css) {
  s = s.replace(/\/\*[\s\S]*?\*\//g, ' ');
  if (!css) s = s.replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  return s;
}
const rows = [];
for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  const isCss = f.endsWith('.css');
  const isHtml = f.endsWith('.html');
  let raw = fs.readFileSync(f, 'utf8');
  const src = stripComments(raw, isCss || isHtml);
  const r = { f: rel, kind: isCss ? 'css' : isHtml ? 'html' : 'js', hex: 0, fn: 0, named: 0, fsLow: [], fsPx: 0, fsRel: 0, fsVar: 0, fam: [], dur: [], inf: 0, layoutTr: 0, emoji: 0, fixed: 0, outline0: 0, reduced: /prefers-reduced-motion|reduce-motion|rustig-drukwerk/.test(src), anim: /@keyframes|animation\s*:|transition\s*:/.test(src), hasCssText: false };
  // JS: alleen regels die op CSS lijken (een declaratie of fillStyle) tellen voor kleur; id-selectors als #hud (3 hex-tekens: #add) vallen af.
  const lines = src.split('\n');
  for (const ln of lines) {
    const cssLike = isCss || isHtml || /[a-z-]+\s*:\s*[^;]+;|fillStyle|strokeStyle|shadowColor|\.style\.|cssText|color\s*[:=]/.test(ln);
    if (!cssLike) continue;
    const hexes = (ln.match(RE_HEX) || []).filter((h) => {
      if (isCss || isHtml) return true;
      if (!/(?:color|background|border|shadow|outline|fill|stroke|gradient)[a-z-]*\s*[:(]/i.test(ln)) return false;
      // in JS: sluit selectors uit (#id met letters buiten a-f)
      return /^#[0-9a-fA-F]+$/.test(h) && (h.length === 7 || h.length === 4 || h.length === 9 || h.length === 5) && !new RegExp(`${h}[\\w-]`).test(ln);
    });
    // tokens met var(--x, #hex) terugval tellen apart als hex
    r.hex += hexes.length;
    r.fn += (ln.match(RE_FN) || []).length;
    r.named += (ln.match(RE_NAMED) || []).length;
    let m;
    RE_FS.lastIndex = 0;
    while ((m = RE_FS.exec(ln))) {
      const v = m[1].trim();
      if (/var\(--ds-t|var\(--hud|var\(--menu|var\(--ds-/.test(v)) { r.fsVar++; continue; }
      const px = v.match(/^(\d*\.?\d+)px\b/);
      if (px) { r.fsPx++; if (parseFloat(px[1]) < 13) r.fsLow.push(v.slice(0, 30)); continue; }
      const mx = [...v.matchAll(/(\d*\.?\d+)px/g)].map((x) => parseFloat(x[1]));
      if (mx.length && Math.min(...mx) < 13 && /max\(|clamp\(|calc\(/.test(v)) { r.fsLow.push(v.slice(0, 40)); }
      r.fsRel++;
    }
    RE_FFAM.lastIndex = 0;
    while ((m = RE_FFAM.exec(ln))) {
      const v = m[1].trim();
      if (!/--ds-font|inherit|--font/.test(v)) r.fam.push(v.slice(0, 60));
    }
    RE_FONT.lastIndex = 0;
    while ((m = RE_FONT.exec(ln))) {
      const v = m[1].trim();
      if (/\d+px/.test(v) && !/--ds-/.test(v)) r.fam.push('font: ' + v.slice(0, 55));
    }
    r.inf += (ln.match(RE_ANIM_INF) || []).length;
    RE_DUR.lastIndex = 0;
    while ((m = RE_DUR.exec(ln))) {
      const ms = m[2] === 's' ? parseFloat(m[1]) * 1000 : parseFloat(m[1]);
      if (ms > 250) r.dur.push(ms);
    }
    r.layoutTr += (ln.match(RE_TRANS_LAYOUT) || []).length;
    r.fixed += (ln.match(RE_FIXED) || []).length;
    r.outline0 += (ln.match(RE_OUTLINE0) || []).length;
  }
  r.emoji = (src.match(RE_EMOJI) || []).length;
  rows.push(r);
}
const sum = (k) => rows.reduce((a, r) => a + (typeof r[k] === 'number' ? r[k] : Array.isArray(r[k]) ? r[k].length : 0), 0);
const out = { files: rows.length, totals: { hex: sum('hex'), fn: sum('fn'), named: sum('named'), fsLow: sum('fsLow'), fsPx: sum('fsPx'), fsVar: sum('fsVar'), fsRel: sum('fsRel'), fam: sum('fam'), dur: sum('dur'), inf: sum('inf'), layoutTr: sum('layoutTr'), emoji: sum('emoji'), fixed: sum('fixed'), outline0: sum('outline0') }, rows };
const j = process.argv.find((a) => a.startsWith('--json='));
if (j) fs.writeFileSync(j.slice(7), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.totals));
const top = (k, n = 12) => rows.filter((r) => (Array.isArray(r[k]) ? r[k].length : r[k]) > 0).sort((a, b) => (Array.isArray(b[k]) ? b[k].length : b[k]) - (Array.isArray(a[k]) ? a[k].length : a[k])).slice(0, n).map((r) => `${r.f}:${Array.isArray(r[k]) ? r[k].length : r[k]}`).join('  ');
for (const k of ['hex', 'fn', 'named', 'fsLow', 'fam', 'dur', 'inf', 'layoutTr', 'emoji', 'outline0']) console.log(k.padEnd(9), top(k));
const css = rows.filter((r) => r.kind !== 'js');
console.log('CSS/html bestanden', css.length, 'hex', css.reduce((a, r) => a + r.hex, 0), 'fn', css.reduce((a, r) => a + r.fn, 0), 'fsLow', css.reduce((a, r) => a + r.fsLow.length, 0));
const withAnimNoReduce = rows.filter((r) => r.anim && !r.reduced).map((r) => r.f);
console.log('animatie zonder reduce-regel:', withAnimNoReduce.length, withAnimNoReduce.slice(0, 40).join(' '));
