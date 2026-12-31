// The automatic releases from main (ADR 0124): new changelog lines, the version and the changelog of the build.
//   node scripts/auto_release_test.mjs
import assert from 'node:assert/strict';
import { bumpKind, items, latestTag, newItems, nextAutoVersion, plan, section } from './release/auto_release.mjs';

const released = '## [0.75.0] - 2026-12-30\n\n- Oud.\n';
const log = (unreleased) => `# Changelog\n\n## [Unreleased]\n\n${unreleased}\n${released}`;

// after a release by hand, what it left under [Unreleased] is still to be released
const manual = log('- Bleef liggen.\n');
assert.deepEqual(
  newItems(manual, manual, '0.75.0').map((i) => i.text),
  ['- Bleef liggen.'],
);

// after an automatic release the same lines are out; only the added one is new, also when the file only moved them
const auto = log('- Bleef liggen.\n  Vervolgregel.\n');
assert.equal(newItems(auto, auto, '0.75.1').length, 0);
const next = log('### Nieuw\n\n- Een boot.\n\n### Opgelost\n\n- Bleef liggen. Vervolgregel.\n');
assert.deepEqual(
  newItems(next, auto, '0.75.1').map((i) => [i.heading, i.text]),
  [['Nieuw', '- Een boot.']],
);
assert.equal(newItems(log('- Oud.\n'), auto, '0.75.1').length, 0, 'a line of an older section is not new');

assert.equal(bumpKind(items('- Gerepareerd.')), 'patch');
assert.equal(bumpKind(items('### Nieuw begin\n- Iets.')), 'minor');
assert.equal(bumpKind(items('### Toegevoegd\n- Iets.')), 'minor');
assert.equal(bumpKind(items('- Nieuw: een boot.')), 'minor');
assert.equal(bumpKind(items('- Nieuwe beelden gerepareerd.')), 'patch');
assert.equal(nextAutoVersion('0.75.3', 'patch'), '0.75.4');
assert.equal(nextAutoVersion('0.75.3', 'minor'), '0.76.0');
assert.equal(latestTag(['v0.75.0', 'v0.75.10', 'v0.75.9', 'v0.76.0-proef.1', 'godot-v1.0.0']), 'v0.75.10');

const p = plan({ head: next, previous: auto, tag: 'v0.75.1', date: '2027-01-01' });
assert.equal(p.versie, '0.76.0');
assert.match(section(p.changelog, '0.76.0'), /### Nieuw\n\n- Een boot\./);
assert.doesNotMatch(section(p.changelog, '0.76.0'), /Bleef liggen/);
assert.equal(section(p.changelog, 'Unreleased').trim(), '');
assert.match(section(p.changelog, '0.75.0'), /Oud/);
assert.equal(plan({ head: auto, previous: auto, tag: 'v0.75.1', date: '2027-01-01' }).versie, '');
console.log('auto_release_test: ok');
