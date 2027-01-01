// Statische test van de workflows van de Godot-port: niets publiceert bij een gewone push, de Godot-versie is vastgezet
// met controlesommen, en update_manifest en release_notes kennen de Godot-release.
//   node scripts/godot_workflow_test.mjs
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planParts } from '../godot/scripts/data_parts.mjs';
import { launcherManifest } from '../godot/scripts/launcher_manifest.mjs';
import { checkRelease } from './release/ci_checks.mjs';
import { bouwManifest } from './update_manifest.mjs';
import { buildNotes, main as notities } from './release/release_notes.mjs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const workflow = (n) => read(`.github/workflows/${n}.yml`);
const code = (s) => s.replace(/^\s*#.*$/gm, '');

const release = workflow('godot-release');
assert.ok(
  release.includes("tags: ['v*.*.*']") && release.includes("branches: [main, 'ci/godot-release-proef']"),
  'release op een versietag, vanaf main of als droogloop op de proefbranch (ADR 0114, 0124)',
);
for (const n of fs.readdirSync(new URL('../.github/workflows/', import.meta.url))) {
  if (n !== 'godot-release.yml')
    assert.ok(!/^ {4}tags:/m.test(code(workflow(n.replace(/\.yml$/, '')))), `${n} start op een tag`);
}
assert.equal((code(release).match(/contents: write/g) || []).length, 1, 'alleen publiceren mag schrijven');
assert.ok(
  release.includes("needs.plan.outputs.publiceren == 'true'") && release.includes('--prerelease'),
  'publiceren alleen op een tag, als pre-release',
);
assert.ok(
  release.includes('release_gate.mjs --verify --file=release/gate-bewijs.json --allow-release-commit --doel=godot'),
  'zelfde releasegate',
);
assert.ok(release.includes("vars.GDE_UPDATE_UIT != 'true'"), 'update/latest.json is uit te zetten');
for (const n of ['godot', 'godot-beelden', 'godot-pakket', 'godot-rook']) {
  assert.ok(!/contents: write|gh release (create|upload|edit)/.test(code(workflow(n))), `${n} publiceert niets`);
  // the only secrets are the Android signing key
  assert.ok(!/secrets\.(?!ANDROID_)/.test(code(workflow(n))), `${n} gebruikt geen andere geheimen`);
}

// the launcher (ADR 0115): built per desktop system, part of the release, with launcher.json in the checksums
assert.ok(release.includes('package_launcher.sh --preset="$PRESET"'), 'de release bouwt de launcher');
for (const preset of ['Linux', 'Windows', 'macOS']) {
  assert.ok(new RegExp(`launcher:[^]*?- preset: ${preset}\n[^]*?notities:`).test(release), `launcher voor ${preset}`);
}
assert.ok(release.includes('name: build-godot-launcher-${{ matrix.preset }}'), 'de launcher gaat mee met de bijlagen');
assert.ok(
  /needs: \[[^\]]*launcher\]/.test(release) && release.includes("needs.launcher.result == 'success'"),
  'zonder launcher geen release',
);
const manifestAt = release.indexOf('launcher_manifest.mjs bijlagen');
assert.ok(manifestAt > 0 && manifestAt < release.indexOf('--sums-uit='), 'launcher.json staat in SHA256SUMS.txt');
assert.ok(release.includes('cp bijlagen/launcher.json uit/'), 'launcher.json is een bijlage van de release');
assert.match(read('godot/src/Gde.Launcher.App/project.godot'), /import_etc2_astc=true/, 'nodig voor de macOS-export');
assert.equal(launcherManifest().schema, 1);
assert.ok(Number.isInteger(launcherManifest().protocol), 'protocolnummer uit Protocol.cs');
// ADR 0129: the launcher has its own number in the file names; the game's stays in the names of the game
assert.equal((release.match(/VERSIE: \$\{\{ needs\.plan\.outputs\.launcher_versie \}\}/g) || []).length, 3, 'launcher en installer');
assert.ok(read('godot/scripts/package_launcher.sh').includes('$GODOT_DIR/LAUNCHER_VERSION'), 'een bron voor de versie');
assert.ok(release.includes('refs/tags/$NAAM'), 'de run tagt een nieuwe launcherversie');
for (const n of fs.readdirSync(new URL('../.github/workflows/', import.meta.url))) {
  const on = code(workflow(n.replace(/\.yml$/, ''))).split(/^jobs:/m)[0];
  // a push without a branch or tag filter, or a create event, would also run on the tag launcher-vX.Y.Z
  assert.ok(!/^ {2}create:/m.test(on), `${n} start op een nieuwe tag`);
  if (/^ {2}push:/m.test(on)) assert.match(on, /^ {2}push:\n(?: {4}#.*\n|[ \t\r]*\n)* {4}(branches|tags):/m, `${n}: push zonder filter`);
}
const eigen = buildNotes({
  godot: true,
  tag: 'v1.2.3',
  version: '1.2.3',
  section: '- Iets.',
  assets: ['windows-setup.exe', 'linux.tar.gz'].map((n) => ({ naam: `GDE-Groningen-Launcher-7.0.1-${n}`, bytes: 1, sha256: 'x' })),
}).notes;
assert.ok(eigen.includes('Download dit') && eigen.includes('`GDE-Groningen-Launcher-7.0.1-windows-setup.exe`'), 'eigen nummer');
// the names Releases.cs asks for
const releases = read('godot/src/Gde.Launcher/Releases.cs');
for (const end of ['-windows.zip', '-mac.tar.gz', '-linux.tar.gz', '-data-', 'SHA256SUMS.txt', 'launcher.json']) {
  assert.ok(releases.includes(end), `de launcher vraagt ${end}`);
}
// the Android launcher (ADR 0131): built and signed in the Android job, and never taken for the APK of the game
const apkTaak = workflow('godot-pakket');
assert.ok(release.includes('android_launcher: true'), 'de release vraagt de Android-launcher');
const launcherStep = apkTaak.indexOf('package_launcher.sh --preset=Android');
assert.ok(launcherStep > apkTaak.indexOf('Release-sleutel klaarzetten') && launcherStep < apkTaak.indexOf('Sleutel opruimen'), 'dezelfde sleutel');
const beide = ['GDE-Groningen-Launcher-1.0.0-android.apk', 'GDE-Groningen-1.2.3-android.apk'];
const telefoon = bouwManifest({ tag: 'v1.2.3', datum: '2026-01-01', assets: beide });
assert.ok(telefoon.apk.endsWith('/GDE-Groningen-1.2.3-android.apk'), 'de APK van het spel');
assert.ok(telefoon.launcher.android.endsWith('-Launcher-1.0.0-android.apk'));
const notitie = buildNotes({
  godot: true,
  tag: 'v1.2.3',
  version: '1.2.3',
  section: '- Iets.',
  assets: beide.map((naam) => ({ naam, bytes: 1, sha256: 'x' })),
}).notes;
assert.ok(notitie.includes('Android zonder launcher:** installeer `GDE-Groningen-1.2.3-android.apk`'), 'launcher eerst');
const launcherZips = ['windows.zip', 'mac.tar.gz', 'linux.tar.gz'].map((n) => `GDE-Groningen-Launcher-1.2.3-${n}`);
assert.deepEqual(
  bouwManifest({ tag: 'v1.2.3', datum: '2026-01-01', assets: launcherZips }).downloads,
  {},
  'de launcher is geen spelbestand',
);
const metLauncher = buildNotes({
  godot: true,
  tag: 'v1.2.3',
  version: '1.2.3',
  section: '- Iets.',
  assets: launcherZips.map((naam) => ({ naam, bytes: 1, sha256: 'x' })),
}).notes;
assert.ok(
  metLauncher.includes('De launcher') && launcherZips.every((n) => metLauncher.includes(n)),
  'launcher in de notities',
);

const setup = read('.github/actions/godot-setup/action.yml');
const version = setup.match(/GODOT_VERSION: '([^']+)'/)[1];
assert.ok(
  read('godot/src/Gde.Game/Gde.Game.csproj').includes(`Godot.NET.Sdk/${version}.0"`),
  'Godot-versie gelijk aan het project',
);
assert.equal((setup.match(/GODOT_SHA_\w+: [0-9a-f]{64}/g) || []).length, 4, 'controlesommen vastgezet');
assert.ok(
  !/godot(engine)?\/releases\/download/.test(code(workflow('godot-pakket') + workflow('godot-beelden'))),
  'Godot alleen via godot-setup',
);

// the bake needs no code of the JavaScript game, so no staged build of it either
for (const n of ['godot-beelden', 'godot-pakket', 'godot-release']) {
  assert.ok(!code(workflow(n)).includes('npm run stage'), `${n}: geen stage van de JavaScript-game`);
}

// the smoke test of the packages (godot-rook.yml): its own branch or by hand, every platform, no secrets
const rook = workflow('godot-rook');
assert.ok(
  rook.includes("branches: ['ci/godot-android-proef']") && rook.includes('workflow_dispatch:'),
  'eigen proefbranch',
);
assert.ok(!/secrets[.:]/.test(code(rook)), 'de rooktest heeft geen geheimen nodig');
assert.ok(rook.includes('uses: ./.github/workflows/godot-pakket.yml'), 'dezelfde pakketten als de release');
assert.ok(!release.includes('android_x86_64'), 'de release-APK blijft arm64');
// Godot 4.8 kent geen permissions/request_install_packages: zo'n regel doet niets, dus het recht staat bij de eigen rechten
for (const preset of ['godot/src/Gde.Game/export_presets.cfg', 'godot/src/Gde.Launcher.App/export_presets.cfg']) {
  assert.match(read(preset), /custom_permissions=PackedStringArray\("android\.permission\.REQUEST_INSTALL_PACKAGES"/, preset);
}
assert.match(read('godot/src/Gde.Game/export_presets.cfg'), /architectures\/x86_64=false/);
for (const naam of ['Linux', 'macOS', 'Windows-zip']) {
  assert.ok(rook.includes(`- naam: ${naam}\n`), `rooktest voor ${naam}`);
}
// OpenGL judges the Android run; the software Vulkan of the emulator only reports
assert.match(rook, /renderer: \[opengl, vulkan\]/);
assert.match(read('godot/scripts/smoke_android.sh'), /if \[ "\$renderer" = vulkan \]; then/);
// adb waits forever for a device that is gone: every call has a limit
assert.match(read('godot/scripts/smoke_android.sh'), /^adb\(\) \{ timeout -k 10 /m);
for (const line of read('.github/workflows/godot-rook.yml').split('\n')) {
  if (/^\s*adb /.test(line)) assert.fail(`adb without a time limit: ${line.trim()}`);
}
assert.match(read('.github/workflows/godot-rook.yml'), /Diagnose bij mislukking/);
// not the legacy OpenGL ES of SwiftShader, which cannot link the scene shader
assert.match(read('.github/workflows/godot-rook.yml'), /gpu=swangle$/m);
assert.match(rook, /-feature -Vulkan/);
// the arm64 macOS pool left every smoke job without a runner; the universal package also runs on Intel
assert.doesNotMatch(rook, /runner: macos-latest/);
// so does the macOS package, which stays universal
assert.doesNotMatch(workflow('godot-pakket'), /runner: macos-latest/);
assert.match(workflow('godot-pakket'), /lipo -archs/);
// a release may not hang on that pool either
assert.doesNotMatch(workflow('godot-release'), /runner: macos-latest/);
assert.match(read('.github/actions/godot-setup/action.yml'), /RUNNER_ARCH/);
for (const script of ['smoke_desktop.sh game', 'smoke_desktop.sh launcher', 'smoke_android.sh']) {
  assert.ok(rook.includes(script), `de rooktest draait ${script}`);
}
// only actions of GitHub itself and of this repository; anything else is pinned to a commit
for (const [, action] of code(rook).matchAll(/uses: (\S+)/g)) {
  assert.ok(/^(actions\/|\.\/)|@[0-9a-f]{40}$/.test(action), `${action} niet vastgezet`);
}
// the test arguments the smoke scripts rely on are still read by the game
const testArgs = read('godot/src/Gde.Game/Main.Test.cs');
for (const arg of ['--shots', '--shot-at', '--press', '--open', '--title', '--demo']) {
  assert.ok(testArgs.includes(`"${arg}"`), `het spel leest ${arg}`);
}

// update_manifest does not need game/js
assert.ok(!read('scripts/update_manifest.mjs').includes('../game/js/'), 'update_manifest zonder game/js');

// ADR 0134: a disk image for the game and for the launcher, next to the tar.gz that installed launchers use
for (const n of ['godot-pakket', 'godot-release']) {
  assert.match(workflow(n), /tar czf "\$stem-mac\.tar\.gz" \.\n +bash "\$GITHUB_WORKSPACE\/godot\/scripts\/make_dmg\.sh" \. "\$stem-mac\.dmg"/, n);
}
assert.ok(!/brew |create-dmg|pip install/.test(read('godot/scripts/make_dmg.sh')), 'only tools of macOS');

// the AppImage: pinned tools with checksums, the tar.gz stays (the launcher installs that one)
const pakket = workflow('godot-pakket');
assert.ok(pakket.includes('godot/scripts/appimage.sh'), 'de pakketworkflow maakt de AppImage');
for (const pin of [/APPIMAGETOOL_SHA256: [0-9a-f]{64}\n/, /RUNTIME_SHA256: [0-9a-f]{64}\n/]) assert.match(pakket, pin);
assert.ok(!/releases\/download\/continuous/.test(pakket), 'vaste versies');
assert.match(read('godot/scripts/appimage.sh'), /--runtime-file "\$APPIMAGE_RUNTIME"/);
assert.match(read('godot/src/Gde.Game/GamePaths.cs'), /"APPIMAGE"/);
const appimage = buildNotes({ godot: true, tag: 'v1.2.3', version: '1.2.3', section: '- Iets.', assets: [] }).notes;
assert.ok(appimage.includes('GDE-Groningen-1.2.3-x86_64.AppImage') && appimage.includes('linux.tar.gz'));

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
assert.deepEqual(Object.keys(manifest.downloads).sort(), ['windows', 'windows-zip'], 'mac en linux: de releasepagina');
const full = bouwManifest({
  tag: 'v1.2.3',
  datum: '2026-01-01',
  assets: [...assets, 'GDE-Groningen-1.2.3-windows-setup.exe', 'GDE-Groningen-1.2.3-android.apk'],
});
assert.ok(full.downloads.windows.endsWith('-windows-setup.exe') && full.downloads.android === full.pagina);
assert.ok(full.apk.endsWith('-android.apk'));
const met = bouwManifest({
  tag: 'v1.2.3',
  datum: '2026-01-01',
  assets: [...assets, 'GDE-Groningen-1.2.3-windows-setup.exe', 'GDE-Groningen-Launcher-1.2.3-windows-setup.exe'],
});
assert.ok(met.downloads.windows.endsWith('-Launcher-1.2.3-windows-setup.exe'), 'de launcher gaat voor');
assert.ok(!full.downloads['windows-portable'], 'geen portable');
const split = bouwManifest({
  tag: 'v1.2.3',
  datum: '2026-01-01',
  assets: [...assets, 'GDE-Groningen-1.2.3-android.apk'],
});
assert.equal(split.downloads['windows-zip'], split.pagina, 'een zip zonder wereld: de releasepagina');
assert.equal(split.downloads.android, split.pagina, 'eerst de saves exporteren: de releasepagina');
const both = bouwManifest({
  tag: 'v1.2.3',
  datum: '2026-01-01',
  assets: ['a-1.2.3-linux.tar.gz', 'a-1.2.3-x86_64.AppImage'],
});
assert.ok(both.downloads.linux.endsWith('.AppImage'), 'de AppImage gaat voor');

const { notes } = buildNotes({ godot: true, tag: 'godot-v1.2.3', version: '1.2.3', section: '- Iets.', assets: [] });
assert.ok(
  notes.includes('mac.tar.gz') &&
    notes.includes('windows.zip') &&
    notes.includes('Spel exporteren') &&
    notes.includes('exporteer eerst, installeer dan pas'),
  'Godot-installatieregels',
);
const offered = ['windows-setup.exe', 'windows.zip', 'mac.tar.gz', 'linux.tar.gz']
  .map((end) => `GDE-Groningen-Launcher-1.2.3-${end}`)
  .concat('GDE-Groningen-1.2.3-android.apk', assets[0]);
const eerst = buildNotes({
  godot: true,
  tag: 'v1.2.3',
  version: '1.2.3',
  section: '- Iets.',
  assets: offered.map((naam) => ({ naam, bytes: 1, sha256: 'x' })),
}).notes.split('### Losse bestanden');
for (const n of offered.filter((_, i) => i !== 1 && i !== 5)) assert.ok(eerst[0].includes(n), `eerst: ${n}`);
assert.ok(!eerst[0].includes(assets[0]) && eerst[1].includes(assets[0]), 'het spel zelf bij de losse bestanden');
assert.ok(
  !notes.includes('portable') && !notes.includes('saves en instellingen blijven gewoon staan'),
  'geen portable, eerlijk over saves',
);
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
// godot-release.yml geeft de tag vX.Y.Z door (ADR 0114), ook die van een proef of droogloop
const pkg = { version: read('godot/VERSION').trim() };
for (const tag of [`v${pkg.version}`, `v${pkg.version}-proef.1`, `v${pkg.version}-droog`, `godot-v${pkg.version}`])
  assert.equal(
    notities(['--godot', `--tag=${tag}`, `--out=${path.join(os.tmpdir(), 'gde-notities-test.md')}`]),
    0,
    tag,
  );
// the one installer of a release is that of the launcher (ADR 0127)
const installer = read('godot/installer/launcher.iss');
assert.ok(
  installer.includes('PrivilegesRequired=lowest') && installer.includes('Languages\\Dutch.isl'),
  'per gebruiker, Nederlands',
);
assert.ok(!/userappdata|\{userappdata|\{commonappdata/i.test(installer), 'de installer raakt %APPDATA% niet');
const removed = installer.split('[UninstallDelete]')[1].split('[Code]')[0].split('\n').filter((l) => l.startsWith('Type:'));
assert.deepEqual(
  removed.map((l) => `${/Type: (\w+)/.exec(l)[1]} ${/Name: "([^"]*)"/.exec(l)[1]}`),
  ['filesandordirs {#Home}\\versions', 'filesandordirs {#Home}\\downloads', 'filesandordirs {#Home}\\self', 'dirifempty {#Home}'],
  'verwijderen haalt alleen weg wat opnieuw te downloaden is',
);
assert.ok(installer.includes('OutputBaseFilename=GDE-Groningen-Launcher-{#Version}-windows-setup'));
assert.ok(release.includes('godot\\installer\\launcher.iss'), 'de releaseworkflow bouwt de installer');
assert.ok(release.includes('name: build-godot-launcher-installer'), 'en zet hem in SHA256SUMS en de release');
// the launcher updates itself with the setup (ADR 0130): the setup, the launcher and the smoke test agree
const selfUpdate = read('godot/src/Gde.Launcher/SelfUpdate.cs');
for (const part of [installer, selfUpdate, release]) assert.ok(/relaunch/.test(part), 'opnieuw starten na bijwerken');
assert.ok(selfUpdate.includes('"/relaunch=1"') && release.includes("'/relaunch=1'"), 'de rookproef werkt bij zoals de launcher');
assert.match(release, /needs: \[plan, bewijs, godot-tests, wereld, pakket, launcher, launcher-installer\]/);
assert.ok(!/gde\.iss|build-godot-installer/.test(workflow('godot-pakket') + rook), 'geen installer van het spel meer');
// a Linux runner cannot run the Windows export: its server check is a job on Windows
assert.match(workflow('godot-pakket'), /serverproef-windows:[\s\S]*?runs-on: windows-latest[\s\S]*?--server --check/);
assert.match(workflow('godot-pakket'), /if: matrix\.preset != 'Windows'/);

const base = {
  tag: 'v1.2.3',
  desktop: { version: '1.2.3' },
  android: { version: '1.2.3' },
  changelog: '## [1.2.3]\n- x\n',
};
const project = 'config/version="1.2.3"\n';
assert.equal(checkRelease({ ...base, project, presets: 'platform="Android"\n' }).length, 0);
assert.equal(
  checkRelease({ ...base, project, presets: 'platform="Linux"\n' }).length,
  1,
  'echte release zonder Android',
);
assert.equal(
  checkRelease({ ...base, tag: 'v1.2.3-droog', project, presets: '' }).length,
  0,
  'droogloop mag zonder Android',
);
assert.equal(checkRelease({ ...base, project: 'config/version="1.0.0"\n', presets: 'platform="Android"\n' }).length, 1);
// automatic releases (ADR 0124): only from main with the switch on, the tag made by the run itself
assert.ok(release.includes('AUTO_AAN: ${{ vars.GDE_AUTO_RELEASE }}'), 'uit tenzij GDE_AUTO_RELEASE true is');
assert.match(release, /\[ "\$REF" = "refs\/heads\/main" \] && \[ "\$AUTO_AAN" = "true" \]/);
assert.ok(release.includes('release/auto_release.mjs'), 'versie en regels uit de changelog');
assert.ok(release.includes('DOEL=(--verify-tag)') && release.includes('DOEL=(--target "$GITHUB_SHA")'));
assert.deepEqual([...new Set([...code(release).matchAll(/secrets\.(\w+)/g)].map((m) => m[1]))], ['GDE_RELEASE_TOKEN']);
assert.ok(release.includes('wereldtests: true') && release.includes('beeldproef: true'), 'wereldtests en rookbeeld');
assert.doesNotMatch(workflow('godot'), /  push:\n(    #.*\n)*    branches: \['?main/, 'godot: main loopt via de release');
assert.match(pakket, /pakket-mac:[\s\S]*?steps: \*pakketstappen/);
const auto = buildNotes({ godot: true, auto: true, tag: 'v1.2.3', version: '1.2.3', section: '- Iets.', assets: [] });
assert.ok(auto.notes.includes('<!-- gde-auto-release -->') && auto.notes.includes('AI-code-review'));
assert.ok(!auto.notes.includes('geen bewijs') && !auto.notes.includes('pc van de ontwikkelaar'));
assert.ok(workflow('godot').includes("format('{0}/4', matrix.deel)"), 'de tests op de gebakken wereld in vier delen');
assert.ok(read('godot/tests/Gde.Tests/Harness.cs').includes('"GDE_TEST_SHARD"'), 'de testloper kent de delen');
console.log('godot_workflow_test: ok');
