// #1428: smaller JavaScript for the web build. There is no minifier in the repo (no esbuild, terser or
// rollup), and GitHub Pages only gzips what it serves, so the modules (22 MB raw, 8 MB gzipped, 1.700
// files, much of it comments) are shrunk here: comments go, indentation and blank lines go, and nothing
// else changes (no renaming, no joining of lines, so ASI, import.meta.url and stack traces keep working).
// A small lexer that knows strings, template literals (with nested ${ }) and regex literals. Pure
// functions, so they are testable on their own (web/strip test: scripts/web_strip_test.mjs).

const REGEX_KEYWORDS = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);
const ID_START = /[A-Za-z_$\u0080-￿]/;
const ID_PART = /[A-Za-z0-9_$\u0080-￿]/;

// Walks the source and calls on(kind, text) for comments ('comment') and everything else in order.
// Returns the list of segments: { t: 'code'|'comment'|'string'|'template'|'regex', s }.
// Only the segments of kind 'code' may be squeezed; the others are copied as they are.
export function segments(src) {
  const out = [];
  const n = src.length;
  let i = 0;
  let code = '';              // pending code text
  let prevKind = 'start';     // start | punct | ident | value  (what the last significant token was)
  let prevWord = '';          // the last identifier, to tell `return /x/` from `a /x/`
  let prevDot = false;        // the last identifier came after a '.', so it is a property name
  const braces = [];          // for ${ } inside templates: depth of '{' to return to the template
  let depth = 0;
  const flush = () => { if (code) { out.push({ t: 'code', s: code }); code = ''; } };
  const regexAllowed = () => prevKind === 'start' || prevKind === 'punct' || (prevKind === 'ident' && !prevDot && REGEX_KEYWORDS.has(prevWord));

  // a template literal starting at i (the backtick); returns when it ends or at '${'
  function template() {
    let j = i + 1;
    while (j < n) {
      const c = src[j];
      if (c === '\\') { j += 2; continue; }
      if (c === '`') { j++; out.push({ t: 'template', s: src.slice(i, j) }); i = j; prevKind = 'value'; return; }
      if (c === '$' && src[j + 1] === '{') {
        j += 2;
        out.push({ t: 'template', s: src.slice(i, j) });
        i = j;
        braces.push(depth); depth = 0;
        prevKind = 'start';
        return;
      }
      j++;
    }
    out.push({ t: 'template', s: src.slice(i) }); i = n;
  }

  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') {
      let j = i + 2;
      while (j < n && src[j] !== '\n' && src[j] !== '\r') j++;
      flush(); out.push({ t: 'comment', s: src.slice(i, j), line: true }); i = j; continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      let j = src.indexOf('*/', i + 2);
      j = j < 0 ? n : j + 2;
      flush(); out.push({ t: 'comment', s: src.slice(i, j) }); i = j; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
      j = Math.min(n, j + 1);
      flush(); out.push({ t: 'string', s: src.slice(i, j) }); i = j; prevKind = 'value'; continue;
    }
    if (c === '`') { flush(); template(); continue; }
    if (c === '/' && regexAllowed()) {
      let j = i + 1, cls = false;
      while (j < n && src[j] !== '\n') {
        const d = src[j];
        if (d === '\\') { j += 2; continue; }
        if (d === '[') cls = true; else if (d === ']') cls = false;
        else if (d === '/' && !cls) break;
        j++;
      }
      j++;
      while (j < n && ID_PART.test(src[j])) j++;
      flush(); out.push({ t: 'regex', s: src.slice(i, j) }); i = j; prevKind = 'value'; continue;
    }
    if (c === '{') { depth++; code += c; i++; prevKind = 'punct'; continue; }
    if (c === '}') {
      if (depth === 0 && braces.length) {   // the end of ${ }: back into the template
        flush();
        depth = braces.pop();
        // the rest of the template starts after this '}'
        let j = i + 1;
        const start = i;
        let ended = false;
        while (j < n) {
          const d = src[j];
          if (d === '\\') { j += 2; continue; }
          if (d === '`') { j++; ended = true; break; }
          if (d === '$' && src[j + 1] === '{') { j += 2; break; }
          j++;
        }
        out.push({ t: 'template', s: src.slice(start, j) }); i = j;
        if (ended) prevKind = 'value'; else { braces.push(depth); depth = 0; prevKind = 'start'; }
        continue;
      }
      depth--; code += c; i++; prevKind = 'value'; continue;
    }
    if (ID_START.test(c)) {
      let j = i + 1;
      while (j < n && ID_PART.test(src[j])) j++;
      const word = src.slice(i, j);
      prevDot = /\.\s*$/.test(code) && !/\.\.\.\s*$/.test(code);
      prevWord = word; prevKind = 'ident';
      code += word; i = j; continue;
    }
    if (c >= '0' && c <= '9') {
      let j = i + 1;
      while (j < n && /[0-9A-Za-z_.]/.test(src[j])) j++;
      code += src.slice(i, j); i = j; prevKind = 'value'; continue;
    }
    if (c === ')' || c === ']') { prevKind = 'value'; code += c; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f' || c === '\v') { code += c; i++; continue; }
    if ((c === '+' || c === '-') && src[i + 1] === c) { prevKind = 'value'; code += c + c; i += 2; continue; } // a++ / b: a division
    prevKind = 'punct'; code += c; i++;
  }
  flush();
  return out;
}

export function stripJs(src) {
  const out = [];
  let last = '\n';   // the last character written
  const blanks = []; // blanks since the last real character: dropped before a newline (always code, never inside a string or template)
  const put = (text) => { if (text) { out.push(text); last = text[text.length - 1]; } };
  const flushBlanks = () => { if (blanks.length) { put(blanks.join('')); blanks.length = 0; } };
  const emit = (c) => {
    if (c === '\n') {
      blanks.length = 0;
      if (last !== '\n') put('\n');
    } else if (c === ' ' || c === '\t') {
      if (last !== '\n' && !blanks.length) blanks.push(' ');   // no indentation; a run of blanks becomes one space
    } else {
      flushBlanks();
      put(c);
    }
  };
  for (const g of segments(src)) {
    if (g.t === 'comment') {
      if (/^\/\*!/.test(g.s)) { flushBlanks(); put(g.s); continue; }   // license comments stay
      if (!g.line) emit(g.s.includes('\n') ? '\n' : ' ');
      continue;
    }
    if (g.t === 'code') { for (const c of g.s) if (c !== '\r') emit(c); continue; }
    flushBlanks();
    put(g.s);
  }
  return out.join('');
}

// the non-whitespace, non-comment tokens, for the test that checks stripping changes nothing else
export function tokens(src) {
  const t = [];
  for (const g of segments(src)) {
    if (g.t === 'comment') continue;
    if (g.t === 'code') { for (const m of g.s.matchAll(/[A-Za-z0-9_$\u0080-￿]+|[^\sA-Za-z0-9_$\u0080-￿]/g)) t.push(m[0]); } else t.push(g.s);
  }
  return t;
}
