#!/usr/bin/env node
// Guards the coverage register of the Godot port (godot/dekking/): every module of the frozen list has a line,
// every line has a known status with what that status needs. Usage: node scripts/godot_dekking_check.mjs [--partial]
// --partial: a part file (deel-N.tsv) that does not exist yet is reported, not an error.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STATUSES = ['csharp', 'godot', 'niet-overgenomen', 'ontbreekt'];
export const PARTS = [1, 2, 3, 4, 5].map((n) => `deel-${n}.tsv`);
const EXTRA = 'overig.tsv';
// bewijs may be written from the root of the repository, from godot/ or from godot/src/
const BASES = ['', 'godot', 'godot/src'];

const moduleName = (m) => (m.startsWith('game/') || !/^[^/]+\.m?js$|^(net|sfx)\//.test(m) ? m : `game/js/${m}`);

const FILE =
  /\.(cs|csproj|sln|gd|gdshader|gdshaderinc|tscn|tres|godot|cfg|json|mjs|js|sh|ps1|py|md|txt|tsv|yml|yaml|xml|svg|png|csv)$/i;

/**
 * The files named in a bewijs cell: separated by ; , or +, each may carry ":line", ":Symbol", "#anchor" or a
 * remark, and may start with "tak origin/godot/x:". Words such as "Engine.MaxFps" are not files.
 */
export function pathsIn(bewijs) {
  return bewijs
    .replace(/\btak (origin\/)?godot\/[\w-]+:/g, ';')
    .split(/[;,+]/)
    .map((part) =>
      part
        .trim()
        .split(/\s+/)[0]
        .replace(/[#([].*$/, '')
        .replace(/:.*$/, '')
        .replace(/[).]+$/, ''),
    )
    .filter((p) => !p.includes('://') && (FILE.test(p) || (p.includes('/') && p.endsWith('/'))));
}

/** The port branches a row names: "branch godot/x", "tak origin/godot/x", "branch x", "[x]" or "(ook x: ...)". */
export function branchesIn(text) {
  const names = new Set();
  for (const m of text.matchAll(/(?:\b(?:branch|tak|ook)\s+|\[)(?:origin\/)?(?:godot\/)?([a-z][\w]*(?:-[\w]+)+)/g))
    names.add(m[1]);
  return [...names];
}

function onBranch(root, branch, file) {
  return ['origin/godot/', 'godot/'].some((ref) =>
    BASES.some((base) => {
      try {
        execFileSync('git', ['cat-file', '-e', `${ref}${branch}:${path.posix.join(base, file)}`], {
          cwd: root,
          stdio: 'ignore',
        });
        return true;
      } catch {
        return false;
      }
    }),
  );
}

export function check(root, { partial = false } = {}) {
  const dir = path.join(root, 'godot', 'dekking');
  const errors = [];
  const warnings = [];
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  const lines = (file) => fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/);
  const exists = (p) => BASES.some((base) => fs.existsSync(path.join(root, base, p)));

  const seen = new Set();
  let missingParts = 0;
  for (const file of [...PARTS, EXTRA]) {
    if (!fs.existsSync(path.join(dir, file))) {
      if (partial && file !== EXTRA) {
        missingParts++;
        warnings.push(`${file} ontbreekt (--partial)`);
      } else errors.push(`${file} ontbreekt`);
      continue;
    }
    lines(file).forEach((line, i) => {
      if (!line.trim() || line.startsWith('#') || (i === 0 && line.startsWith('module\t'))) return;
      const at = `${file}:${i + 1}`;
      const [module = '', feature = '', status = '', bewijs = '', reden = '', vraag = ''] = line
        .split('\t')
        .map((c) => c.trim());
      if (!module || !feature) errors.push(`${at}: module of feature is leeg`);
      if (file !== EXTRA) seen.add(moduleName(module)); // overig.tsv is about features, it does not cover a module
      if (!STATUSES.includes(status)) {
        errors.push(`${at}: ongeldige status "${status}"`);
        return;
      }
      counts[status]++;
      if (status === 'csharp' || status === 'godot') {
        const paths = pathsIn(bewijs);
        if (!paths.length) errors.push(`${at}: ${status} zonder bewijs`);
        const branches = branchesIn(`${feature} ${bewijs} ${reden}`);
        for (const p of paths) {
          if (exists(p) || branches.some((b) => onBranch(root, b, p))) continue;
          errors.push(`${at}: bewijs bestaat niet: ${p}`);
        }
      }
      if (status === 'niet-overgenomen' && (!reden || !vraag))
        errors.push(`${at}: niet-overgenomen zonder reden of vraag`);
    });
  }

  let modules = [];
  if (fs.existsSync(path.join(dir, 'modules.txt')))
    modules = lines('modules.txt')
      .map((l) => l.trim())
      .filter(Boolean);
  else errors.push('modules.txt ontbreekt');
  const open = modules.filter((m) => !seen.has(m));
  if (open.length && missingParts) warnings.push(`${open.length} modules zonder regel (--partial)`);
  else for (const m of open) errors.push(`geen regel voor ${m}`);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const percent = (n) => (total ? Math.round((n / total) * 1000) / 10 : 0);
  return {
    errors,
    warnings,
    counts,
    total,
    modules: modules.length,
    modulesCovered: modules.length - open.length,
    coverage: percent(counts.csharp + counts.godot),
    registered: percent(total - counts.ontbreekt),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const result = check(root, { partial: process.argv.includes('--partial') });
  for (const w of result.warnings) console.log(`let op: ${w}`);
  for (const e of result.errors.slice(0, 50)) console.error(`fout: ${e}`);
  if (result.errors.length > 50) console.error(`fout: ... en nog ${result.errors.length - 50}`);
  console.log(`modules met een regel: ${result.modulesCovered} van ${result.modules}`);
  console.log(`regels: ${result.total} (${STATUSES.map((s) => `${s} ${result.counts[s]}`).join(', ')})`);
  console.log(`dekking (csharp en godot): ${result.coverage}%; met niet-overgenomen erbij: ${result.registered}%`);
  if (result.errors.length) process.exit(1);
}
