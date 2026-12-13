// Welke tests horen bij een wijziging (#1654). Pure kern: krijgt een lijst bestanden met hun tekst en
// zoekt via de importgrafiek (game/js, scripts/lib) naar de scripts/*_test.mjs die het bestand raken.
// Geen fs en geen git hier; scripts/tests_voor.mjs doet het lezen.
import path from 'node:path';

const IMPORT_RE = /(?:from\s*|import\s*\(\s*|import\s+|new URL\(\s*)['"`](\.{1,2}\/[^'"`]+?\.(?:m?js|cjs))['"`]/g;

export function importsVan(file, text) {
  const out = new Set();
  const dir = path.posix.dirname(file);
  for (const m of text.matchAll(IMPORT_RE)) out.add(path.posix.normalize(path.posix.join(dir, m[1])));
  return out;
}

// files: { 'game/js/a.js': 'tekst', ... }. Geeft een kaart bestand -> Set van bestanden die het direct importeren.
export function omgekeerdeGrafiek(files) {
  const rev = new Map();
  for (const [f, t] of Object.entries(files)) {
    for (const dep of importsVan(f, t)) {
      if (!rev.has(dep)) rev.set(dep, new Set());
      rev.get(dep).add(f);
    }
  }
  return rev;
}

const isTest = (f) => /^scripts\/(?:.*\/)?[^/]*_test\.mjs$/.test(f);

// changed: lijst paden. Geeft { tests: [...gesorteerd], direct: [...] } waar `direct` de tests zijn die het bestand zelf noemen.
export function testsVoor(changed, files) {
  const rev = omgekeerdeGrafiek(files);
  const tests = new Set();
  const direct = new Set();
  for (const c of changed) {
    if (isTest(c) && files[c] !== undefined) { tests.add(c); direct.add(c); continue; }
    const seen = new Set([c]);
    const queue = [[c, 0]];
    while (queue.length) {
      const [f, d] = queue.shift();
      for (const up of rev.get(f) || []) {
        if (seen.has(up)) continue;
        seen.add(up);
        if (isTest(up)) { tests.add(up); if (d === 0) direct.add(up); }
        queue.push([up, d + 1]);
      }
    }
  }
  return { tests: [...tests].sort(), direct: [...direct].sort() };
}
