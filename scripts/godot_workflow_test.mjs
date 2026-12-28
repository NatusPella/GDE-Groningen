// Statische test van de workflows van de Godot-port: niets publiceert bij een gewone push, de Godot-versie is vastgezet
// met controlesommen, en update_manifest en release_notes kennen de Godot-release.
//   node scripts/godot_workflow_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planParts } from '../godot/scripts/data_parts.mjs';
import { bouwManifest } from './update_manifest.mjs';
import { buildNotes } from './release/release_notes.mjs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const workflow = (n) => read(`.github/workflows/${n}.yml`);
const code = (s) => s.replace(/^\s*#.*$/gm, '');

const release = workflow('godot-release');
assert.ok(
  release.includes("tags: ['godot-v*.*.*']") && release.includes("branches: ['ci/godot-release-proef']"),
  'release alleen op een godot-tag of de proefbranch',
);
assert.equal((code(release).match(/contents: write/g) || []).length, 1, 'alleen publiceren mag schrijven');
assert.ok(
  release.includes("needs.plan.outputs.publiceren == 'true'") && release.includes('--prerelease'),
  'publiceren alleen op een tag, als pre-release',
);
assert.ok(release.includes('release_gate.mjs --verify --file=release/gate-bewijs.json'), 'zelfde releasegate');
assert.ok(release.includes("vars.GDE_GODOT_UPDATE == 'true'"), 'update/latest.json alleen na besluit van de eigenaar');
for (const n of ['godot', 'godot-beelden', 'godot-pakket']) {
  // the only secrets outside publishing: the signing key of the Android APK
  assert.ok(
    !/contents: write|gh release (create|upload|edit)|secrets\./.test(code(workflow(n)).replace(/secrets\.ANDROID_\w+/g, '')),
    `${n} publiceert niets`,
  );
}

const setup = read('.github/actions/godot-setup/action.yml');
const version = setup.match(/GODOT_VERSION: '([^']+)'/)[1];
assert.ok(
  read('godot/src/Gde.Game/Gde.Game.csproj').includes(`Godot.NET.Sdk/${version}.0"`),
  'Godot-versie gelijk aan het project',
);
assert.equal((setup.match(/GODOT_SHA_\w+: [0-9a-f]{64}/g) || []).length, 3, 'controlesommen vastgezet');
assert.ok(
  !/godot(engine)?\/releases\/download/.test(code(workflow('godot-pakket') + workflow('godot-beelden'))),
  'Godot alleen via godot-setup',
);

for (const n of ['godot-beelden', 'godot-pakket']) {
  const yml = code(workflow(n));
  assert.ok(
    yml.indexOf('npm run stage') < yml.indexOf('actions/godot-wereld'),
    `${n}: stage wist de wereld, dus eerst`,
  );
}

const files = [
  { file: 'gde/data/wereld/manifest.json', bytes: 1 },
  { file: 'gde/data/wereld/1_1.gtl', bytes: 60 },
  { file: 'gde/data/wereld/1_2.gtl', bytes: 60 },
  { file: 'gde/data/wereld/index.json', bytes: 10 },
];
const parts = planParts(files, 100);
assert.equal(parts.length, 2);
assert.equal(parts[0][0], 'gde/data/wereld/index.json', 'de wereldindex in het eerste deel');
assert.equal(parts[1].at(-1), 'gde/data/wereld/manifest.json', 'het tegelmanifest in het laatste');
assert.equal(parts.flat().length, files.length);

const assets = [
  'GDE-Groningen-1.2.3-windows.zip',
  'GDE-Groningen-1.2.3-mac.tar.gz',
  'GDE-Groningen-1.2.3-linux.tar.gz',
  'GDE-Groningen-1.2.3-data-1.zip',
  'GDE-Groningen-1.2.3-data-2.zip',
  'gde-world.tgz',
  'GDE-Groningen-1.2.3-server-windows.zip',
];
const manifest = bouwManifest({ tag: 'godot-v1.2.3', datum: '2026-01-01', assets });
assert.equal(manifest.versie, '1.2.3');
assert.deepEqual(Object.keys(manifest.downloads).sort(), ['linux', 'mac', 'windows', 'windows-zip']);
const both = bouwManifest({
  tag: 'v1.2.3',
  datum: '2026-01-01',
  assets: ['a-1.2.3-linux.tar.gz', 'a-1.2.3-x86_64.AppImage'],
});
assert.ok(both.downloads.linux.endsWith('.AppImage'), 'de AppImage gaat voor');

const { notes } = buildNotes({ godot: true, tag: 'godot-v1.2.3', version: '1.2.3', section: '- Iets.', assets: [] });
assert.ok(notes.includes('mac.tar.gz') && !notes.includes('windows-setup.exe'), 'Godot-installatieregels');
const served = buildNotes({
  godot: true,
  tag: 'godot-v1.2.3',
  version: '1.2.3',
  section: '- Iets.',
  assets: assets.map((naam) => ({ naam, bytes: 1, sha256: 'x' })),
});
assert.ok(
  served.notes.includes('## Een server hosten') && served.notes.includes('server-windows.zip'),
  'serverregels bij een serverzip',
);
assert.ok(!manifest.downloads['windows-zip'].includes('server'), 'de serverzip is geen spelerdownload');
assert.ok(workflow('godot-pakket').includes('server_pack.sh'), 'de pakketworkflow maakt de serverzip');
assert.ok(
  read('godot/scripts/package.sh').includes('dienstregeling_groningen.json" "$pack/game/data/"'),
  'het pakket neemt de dienstregeling mee (#1731)',
);
console.log('godot_workflow_test: ok');
