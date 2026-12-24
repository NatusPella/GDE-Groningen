// Biome-ratel: blokkeert alleen nieuwe Biome-fouten in gewijzigde of gestagede JS/CSS-bestanden,
// niet bestaande fouten die al op de basisversie aanwezig waren.
// Gebruik:
//   node scripts/biome_ratchet.mjs [--since=<ref>] [--staged] [--quiet]
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DEFAULT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIOME_EXT_RE = /\.(js|mjs|cjs|css)$/i;
const MAX_BUF = 64 * 1024 * 1024;

export function isBiomeTarget(relPath) {
  return BIOME_EXT_RE.test(relPath) && !/(^|[/\\])node_modules[/\\]/.test(relPath);
}

export function normalizeRelPath(filePath) {
  return String(filePath || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '');
}

/**
 * Parses `git diff --name-status -M -z --diff-filter=ACMR` output into changed entries.
 * Each entry has `{ status, oldPath, path }`.
 */
export function parseNameStatusZ(raw) {
  const tokens = raw.split('\0');
  const entries = [];
  for (let i = 0; i < tokens.length; ) {
    const statusToken = tokens[i++];
    if (!statusToken) continue;
    const status = statusToken[0];
    if (status === 'R' || status === 'C') {
      const oldPath = tokens[i++];
      const newPath = tokens[i++];
      if (newPath && isBiomeTarget(newPath)) {
        entries.push({ status, oldPath: oldPath || null, path: newPath });
      }
    } else {
      const filePath = tokens[i++];
      if (filePath && isBiomeTarget(filePath)) {
        entries.push({ status, oldPath: status === 'A' ? null : filePath, path: filePath });
      }
    }
  }
  return entries;
}

/**
 * Groups error/fatal diagnostics by normalized relative path and category.
 */
export function countErrorsByFileAndCategory(diagnostics) {
  const byFile = new Map();
  for (const diag of diagnostics || []) {
    if (diag.severity !== 'error' && diag.severity !== 'fatal') continue;
    const file = normalizeRelPath(diag.location?.path || '<onbekend>');
    const category = diag.category || 'unknown';
    let byCat = byFile.get(file);
    if (!byCat) {
      byCat = new Map();
      byFile.set(file, byCat);
    }
    let list = byCat.get(category);
    if (!list) {
      list = [];
      byCat.set(category, list);
    }
    list.push(diag);
  }
  return byFile;
}

/**
 * Compares error counts per (file, category) between base and current diagnostics.
 * Only increases (`curCount > baseCount`) fail the ratchet.
 */
export function compareRatchet(entries, baseDiagnostics, currentDiagnostics) {
  const baseByFile = countErrorsByFileAndCategory(baseDiagnostics);
  const curByFile = countErrorsByFileAndCategory(currentDiagnostics);
  const regressions = [];
  let existingTolerated = 0;
  let fixedCount = 0;

  for (const entry of entries) {
    const curPath = normalizeRelPath(entry.path);
    const oldPath = entry.oldPath ? normalizeRelPath(entry.oldPath) : null;
    const curCats = curByFile.get(curPath) || new Map();
    const baseCats = (oldPath && baseByFile.get(oldPath)) || new Map();
    const allCats = new Set([...baseCats.keys(), ...curCats.keys()]);

    for (const category of allCats) {
      const baseCount = (baseCats.get(category) || []).length;
      const curList = curCats.get(category) || [];
      const curCount = curList.length;
      if (curCount > baseCount) {
        regressions.push({
          file: curPath,
          category,
          baseCount,
          curCount,
          added: curCount - baseCount,
          diagnostics: curList,
        });
        existingTolerated += baseCount;
      } else {
        existingTolerated += curCount;
        fixedCount += baseCount - curCount;
      }
    }
  }

  return {
    ok: regressions.length === 0,
    regressions,
    existingTolerated,
    fixedCount,
  };
}

export function findBiome(root = ROOT_DEFAULT) {
  const binName = process.platform === 'win32' ? 'biome.cmd' : 'biome';
  const localBin = path.join(root, 'desktop', 'node_modules', '.bin', binName);
  if (fs.existsSync(localBin)) return localBin;
  const probe = spawnSync('biome', ['--version'], { encoding: 'utf8' });
  if (probe.status === 0) return 'biome';
  return null;
}

function gitOk(root, args) {
  const res = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  return res.status === 0 ? res.stdout.trim() : null;
}

export function resolveBaseRef(root, sinceArg) {
  if (sinceArg) return sinceArg;
  if (process.env.GDE_RULES_BASE) return process.env.GDE_RULES_BASE;
  for (const branch of ['origin/main', 'main']) {
    if (gitOk(root, ['rev-parse', '--verify', branch])) {
      const mb = gitOk(root, ['merge-base', 'HEAD', branch]);
      if (mb) return mb;
    }
  }
  if (gitOk(root, ['rev-parse', '--verify', 'HEAD~1'])) return 'HEAD~1';
  return null;
}

function listChangedEntries(root, { staged, since }) {
  if (staged) {
    const hasHead = Boolean(gitOk(root, ['rev-parse', '--verify', 'HEAD']));
    if (!hasHead) {
      const raw = execFileSync('git', ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'], {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: MAX_BUF,
      });
      return {
        baseRef: null,
        entries: raw
          .split('\0')
          .filter((f) => f && isBiomeTarget(f))
          .map((f) => ({ status: 'A', oldPath: null, path: f })),
      };
    }
    const raw = execFileSync('git', ['diff', '--cached', '--name-status', '-M', '-z', '--diff-filter=ACMR'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: MAX_BUF,
    });
    return { baseRef: 'HEAD', entries: parseNameStatusZ(raw) };
  }

  const baseRef = resolveBaseRef(root, since);
  if (!baseRef) {
    return { baseRef: null, entries: [] };
  }
  const raw = execFileSync('git', ['diff', '--name-status', '-M', '-z', '--diff-filter=ACMR', baseRef], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: MAX_BUF,
  });
  return { baseRef, entries: parseNameStatusZ(raw) };
}

function gitShowBuffer(root, spec) {
  const res = spawnSync('git', ['show', spec], { cwd: root, maxBuffer: MAX_BUF });
  return res.status === 0 ? res.stdout : null;
}

function runBiomeJson(biomeBin, cwd, relPaths) {
  if (!relPaths.length) return [];
  const res = spawnSync(
    biomeBin,
    [
      'check',
      '--vcs-enabled=false',
      '--reporter=json',
      '--max-diagnostics=none',
      '--no-errors-on-unmatched',
      ...relPaths,
    ],
    { cwd, encoding: 'utf8', maxBuffer: MAX_BUF },
  );
  if (res.error) throw res.error;
  const out = (res.stdout || '').trim();
  if (!out) {
    if (res.status === 0) return [];
    throw new Error(`Biome gaf geen JSON-uitvoer (exit ${res.status}): ${(res.stderr || '').trim()}`);
  }
  const parsed = JSON.parse(out);
  return parsed.diagnostics || [];
}

function writeSnapshotDir(biomeConfigPath, files) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-biome-ratchet-'));
  fs.copyFileSync(biomeConfigPath, path.join(tmpDir, 'biome.json'));
  const written = [];
  for (const { relPath, buf } of files) {
    if (buf === null) continue;
    const dest = path.join(tmpDir, relPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    written.push(relPath);
  }
  return { tmpDir, written };
}

export function runBiomeRatchet({ root = ROOT_DEFAULT, staged = false, since = '', biomeBin = findBiome(root) } = {}) {
  if (!biomeBin) {
    throw new Error('Biome niet gevonden (draai: npm --prefix desktop ci --ignore-scripts)');
  }
  const biomeConfigPath = path.join(root, 'biome.json');
  if (!fs.existsSync(biomeConfigPath)) {
    throw new Error(`biome.json niet gevonden in ${root}`);
  }

  const { baseRef, entries } = listChangedEntries(root, { staged, since });
  if (!entries.length) {
    return {
      ok: true,
      checkedFiles: 0,
      baseRef,
      regressions: [],
      existingTolerated: 0,
      fixedCount: 0,
    };
  }

  const tmpDirs = [];
  try {
    let baseDiagnostics = [];
    if (baseRef) {
      const baseFiles = [];
      for (const entry of entries) {
        if (!entry.oldPath) continue;
        const buf = gitShowBuffer(root, `${baseRef}:${entry.oldPath}`);
        if (buf !== null) baseFiles.push({ relPath: entry.oldPath, buf });
      }
      if (baseFiles.length) {
        const snap = writeSnapshotDir(biomeConfigPath, baseFiles);
        tmpDirs.push(snap.tmpDir);
        baseDiagnostics = runBiomeJson(biomeBin, snap.tmpDir, snap.written);
      }
    }

    let currentDiagnostics = [];
    if (staged) {
      const stagedFiles = entries.map((entry) => ({
        relPath: entry.path,
        buf: gitShowBuffer(root, `:${entry.path}`),
      }));
      const snap = writeSnapshotDir(biomeConfigPath, stagedFiles);
      tmpDirs.push(snap.tmpDir);
      currentDiagnostics = runBiomeJson(biomeBin, snap.tmpDir, snap.written);
    } else {
      const existingPaths = entries.map((e) => e.path).filter((p) => fs.existsSync(path.join(root, p)));
      currentDiagnostics = runBiomeJson(biomeBin, root, existingPaths);
    }

    const comparison = compareRatchet(entries, baseDiagnostics, currentDiagnostics);
    return {
      ...comparison,
      checkedFiles: entries.length,
      baseRef,
    };
  } finally {
    for (const dir of tmpDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}

function formatRegressions(regressions) {
  const lines = [];
  for (const reg of regressions) {
    lines.push(
      `  ${reg.file} [${reg.category}]: ${reg.baseCount} -> ${reg.curCount} (+${reg.added} nieuwe fout${reg.added === 1 ? '' : 'en'})`,
    );
    const shown = reg.diagnostics.slice(0, 5);
    for (const d of shown) {
      const loc = d.location?.start ? `:${d.location.start.line}:${d.location.start.column}` : '';
      const msg = (d.message || '').replace(/\s+/g, ' ').trim();
      lines.push(`    ${reg.file}${loc}: ${msg}`);
    }
    if (reg.diagnostics.length > shown.length) {
      lines.push(`    ... (+${reg.diagnostics.length - shown.length} meer)`);
    }
  }
  return lines.join('\n');
}

function main() {
  const argv = process.argv.slice(2);
  const staged = argv.includes('--staged');
  const quiet = argv.includes('--quiet');
  const sinceArg = (argv.find((a) => a.startsWith('--since=')) || '').slice('--since='.length);

  try {
    const result = runBiomeRatchet({ staged, since: sinceArg });
    if (!result.ok) {
      console.error(
        `FAIL biome-ratel: nieuwe Biome-fouten gevonden in ${result.checkedFiles} gewijzigde JS/CSS-bestand(en):`,
      );
      console.error(formatRegressions(result.regressions));
      const files = [...new Set(result.regressions.map((r) => r.file))].join(' ');
      console.error(`\nHerstel met: ./desktop/node_modules/.bin/biome check --write ${files}`);
      process.exit(1);
    }
    if (!quiet) {
      const extra = [];
      if (result.existingTolerated > 0) extra.push(`${result.existingTolerated} bestaande ongewijzigd`);
      if (result.fixedCount > 0) extra.push(`${result.fixedCount} opgelost`);
      const suffix = extra.length ? ` (${extra.join(', ')})` : '';
      console.log(
        `PASS biome-ratel: ${result.checkedFiles} gewijzigde JS/CSS-bestand(en) zonder nieuwe fouten${suffix}`,
      );
    }
  } catch (err) {
    console.error(`FAIL biome-ratel: ${err.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
