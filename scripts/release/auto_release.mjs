// Automatic releases from main (ADR 0124): which changelog lines are new since the last release tag, which version they
// make, and the changelog a build of that version ships. Nothing is committed: godot-release.yml stamps its own checkout.
//
//   node scripts/release/auto_release.mjs [--changelog-uit=<file>]   prints JSON { vorige, versie, aantal, soort }
//
// `versie` is empty when there is nothing new to release. --changelog-uit writes CHANGELOG.md with the new lines moved
// into "## [versie] - datum".
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const UNRELEASED = '## [Unreleased]';

const lines = (text) => String(text).replace(/\r\n/g, '\n').split('\n');
const key = (item) => item.replace(/\s+/g, ' ').trim();

/** The bullets of a piece of changelog, each with the "###" heading it stands under. */
export function items(text) {
  const out = [];
  let heading = '';
  let open = null;
  for (const l of lines(text)) {
    if (/^#/.test(l)) {
      heading = l.startsWith('### ') ? l.slice(4).trim() : '';
      open = null;
    } else if (/^[-*] /.test(l)) {
      open = { heading, text: l };
      out.push(open);
    } else if (open && /^\s+\S/.test(l)) open.text += `\n${l}`;
    else if (!l.trim()) open = null;
  }
  return out;
}

/** The body of one "## [name]" section (without its heading line). */
export function section(text, name) {
  const all = lines(text);
  const from = all.findIndex((l) => l.startsWith(`## [${name}]`));
  if (from < 0) return null;
  const to = all.findIndex((l, i) => i > from && l.startsWith('## ['));
  return all.slice(from + 1, to < 0 ? all.length : to).join('\n');
}

/**
 * The lines under [Unreleased] that no release has published yet. An automatic release leaves the changelog of its
 * commit as it was, so everything in it is out. A release by hand has its own "## [X.Y.Z]" section, and what it left
 * under [Unreleased] is not out.
 */
export function newItems(head, previous, previousVersion) {
  const manual = section(previous, previousVersion) !== null;
  const waiting = manual ? new Set(items(section(previous, 'Unreleased') || '').map((i) => key(i.text))) : new Set();
  const published = new Set(
    items(previous)
      .map((i) => key(i.text))
      .filter((k) => !waiting.has(k)),
  );
  return items(section(head, 'Unreleased') || '').filter((i) => !published.has(key(i.text)));
}

/** Patch, or minor when a new line is a new feature: under "### Nieuw"/"### Toegevoegd" or starting with "Nieuw:". */
export function bumpKind(fresh) {
  const feature = (i) =>
    /^(nieuw|toegevoegd|added)\b/i.test(i.heading) || /^[-*] +(\*\*)?(nieuw|toegevoegd)(\*\*)?:/i.test(i.text);
  return fresh.some(feature) ? 'minor' : 'patch';
}

export function nextAutoVersion(previous, kind) {
  const [a, b, c] = previous.split('.').map(Number);
  return kind === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
}

/** The newest release tag vX.Y.Z (a proef tag does not count). */
export function latestTag(tags) {
  const parts = (t) => t.slice(1).split('.').map(Number);
  return (
    tags
      .filter((t) => /^v\d+\.\d+\.\d+$/.test(t))
      .sort((x, y) => {
        const [a, b] = [parts(x), parts(y)];
        return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
      })
      .at(-1) || ''
  );
}

/** CHANGELOG.md of the build: an empty [Unreleased] and the new lines under their version. */
export function stampChangelog(text, version, date, fresh) {
  const all = lines(text);
  const from = all.findIndex((l) => l.startsWith(UNRELEASED));
  if (from < 0) throw new Error('CHANGELOG.md has no [Unreleased] section');
  let to = all.findIndex((l, i) => i > from && l.startsWith('## ['));
  if (to < 0) to = all.length;
  const groups = new Map();
  for (const i of fresh) groups.set(i.heading, [...(groups.get(i.heading) || []), i.text]);
  const body = [...groups]
    .sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : 0))
    .flatMap(([heading, list]) => [...(heading ? [`### ${heading}`, ''] : []), ...list, '']);
  return [...all.slice(0, from), UNRELEASED, '', `## [${version}] - ${date}`, '', ...body, ...all.slice(to)].join('\n');
}

export function plan({ head, previous, tag, date }) {
  const fresh = newItems(head, previous, tag.slice(1));
  if (!fresh.length) return { vorige: tag, versie: '', aantal: 0, soort: '', changelog: '' };
  const soort = bumpKind(fresh);
  const versie = nextAutoVersion(tag.slice(1), soort);
  return { vorige: tag, versie, aantal: fresh.length, soort, changelog: stampChangelog(head, versie, date, fresh) };
}

export function main(argv = process.argv.slice(2)) {
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
  const tag = latestTag(git('tag', '--list', 'v*').split('\n').filter(Boolean));
  if (!tag) {
    console.error('no release tag vX.Y.Z found (fetch-depth: 0?)');
    return 1;
  }
  const { changelog, ...out } = plan({
    head: fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'),
    previous: git('show', `${tag}:CHANGELOG.md`),
    tag,
    date: new Date().toISOString().slice(0, 10),
  });
  const file = argv.find((a) => a.startsWith('--changelog-uit='))?.slice('--changelog-uit='.length);
  if (file && changelog) fs.writeFileSync(file, changelog);
  console.log(JSON.stringify(out));
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
