// Pure configtest voor de Android-releaseketen (#1610, #1602, #1644): de vaste
// release-sleutel komt alleen uit omgeving/secrets of een gitignored properties-bestand,
// WebView-debugging staat nergens onvoorwaardelijk aan, R8 staat aan in release en de
// benchmark-variant is profileable. Leest alleen bestanden, bouwt niets.
// Gebruik: node scripts/android_release_config_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rd = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
let n = 0;
const ok = (naam, f) => { f(); n++; };

const gradle = rd('../android/android/app/build.gradle');
const capConfig = JSON.parse(rd('../android/capacitor.config.json'));
const buildMjs = rd('../android/scripts/build.mjs');
const workflow = rd('../.github/workflows/android-build.yml');
const releaseWorkflow = rd('../.github/workflows/android-release.yml');
const gitignore = rd('../.gitignore');
const androidGitignore = rd('../android/.gitignore');
const benchmarkManifest = rd('../android/android/app/src/benchmark/AndroidManifest.xml');

ok('sleutel alleen uit omgeving of gitignored properties', () => {
  for (const naam of ['GDE_ANDROID_KEYSTORE', 'GDE_ANDROID_KEYSTORE_PASSWORD', 'GDE_ANDROID_KEY_ALIAS', 'GDE_ANDROID_KEY_PASSWORD']) {
    assert.ok(gradle.includes(naam), `build.gradle leest ${naam}`);
  }
  assert.ok(gradle.includes('keystore.properties'), 'lokale terugval via keystore.properties');
  assert.ok(!/storePassword\s+['"][^'"]+['"]/.test(gradle), 'geen wachtwoord als letterlijke tekst in build.gradle');
  assert.ok(!/keyPassword\s+['"][^'"]+['"]/.test(gradle), 'geen sleutelwachtwoord als letterlijke tekst in build.gradle');
  assert.ok(gitignore.includes('*.keystore') && gitignore.includes('android/keystore.properties'), 'root-.gitignore dekt keystore');
  assert.ok(androidGitignore.includes('keystore.properties'), 'android/.gitignore dekt keystore.properties');
});

ok('release: R8 aan, geen shrinkResources, tekenen alleen met sleutel', () => {
  assert.ok(/release\s*\{[^}]*minifyEnabled true/.test(gradle), 'minifyEnabled true in release');
  assert.ok(gradle.includes('proguard-android-optimize.txt'), 'optimize-variant van de proguard-regels');
  assert.ok(/shrinkResources false/.test(gradle), 'shrinkResources bewust uit (Capacitor-naamverwijzingen)');
  assert.ok(gradle.includes('signingConfig signingConfigs.release'), 'release tekent met de vaste sleutel als die er is');
});

ok('benchmark-variant is profileable en niet debuggable', () => {
  assert.ok(/benchmark\s*\{[^}]*initWith release/.test(gradle), 'benchmark erft van release');
  assert.ok(/benchmark\s*\{[^}]*debuggable false/.test(gradle), 'benchmark is niet debuggable');
  assert.ok(benchmarkManifest.includes('<profileable android:shell="true"'), 'profileable in het benchmark-manifest');
});

ok('WebView-debugging nooit onvoorwaardelijk aan', () => {
  assert.notEqual(capConfig.android?.webContentsDebuggingEnabled, true, 'bronconfig zet debugging niet aan');
  assert.equal(capConfig.loggingBehavior, 'debug', 'logging alleen in debug-builds');
  assert.ok(buildMjs.includes("webContentsDebuggingEnabled = variant === 'debug'"), 'build.mjs zet debugging alleen in debug aan');
});

ok('build.mjs kent de drie varianten en weigert release zonder sleutel', () => {
  for (const vlag of ['--release', '--benchmark']) assert.ok(buildMjs.includes(vlag), `build.mjs kent ${vlag}`);
  assert.ok(buildMjs.includes('Geen release-sleutel gevonden'), 'release zonder sleutel stopt met uitleg');
});

ok('workflow: secrets geven release, anders debug met waarschuwing', () => {
  const callBlock = (workflow.split(/^\s*workflow_call:\n/m)[1] || '').split(/^\S/m)[0];
  const secretsBlock = (callBlock.split(/^ {4}secrets:\n/m)[1] || '').split(/^ {4}\S/m)[0];
  for (const secret of ['ANDROID_KEYSTORE_BASE64', 'ANDROID_KEYSTORE_PASSWORD', 'ANDROID_KEY_ALIAS', 'ANDROID_KEY_PASSWORD']) {
    assert.ok(new RegExp(`^ {6}${secret}:`, 'm').test(secretsBlock), `workflow_call declareert secret ${secret}`);
    assert.ok(workflow.includes(`secrets.${secret}`), `workflow gebruikt secret ${secret}`);
  }
  for (const envVar of ['GDE_ANDROID_KEYSTORE', 'GDE_ANDROID_KEYSTORE_PASSWORD', 'GDE_ANDROID_KEY_ALIAS', 'GDE_ANDROID_KEY_PASSWORD']) {
    assert.ok(!new RegExp(`${envVar}=.*GITHUB_ENV`).test(workflow), `${envVar} wordt niet naar GITHUB_ENV geschreven`);
  }
  assert.ok(workflow.includes('chmod 600 "$RUNNER_TEMP/gde-release.jks"'), 'keystore-bestand krijgt chmod 600');
  assert.ok(/if:\s*always\(\)\n\s*run:\s*rm -f "\$RUNNER_TEMP\/gde-release\.jks"/.test(workflow), 'keystore-bestand wordt altijd opgeruimd');
  assert.ok(workflow.includes('::warning::'), 'terugval op debug waarschuwt zichtbaar');
  assert.ok(workflow.includes('application-debuggable'), 'CI faalt als release toch debuggable is');
  assert.ok(workflow.includes('apksigner'), 'CI controleert de handtekening');
  assert.ok(releaseWorkflow.includes('uses: ./.github/workflows/android-build.yml') && releaseWorkflow.includes('secrets: inherit'), 'android-release.yml geeft de sleutel-secrets door aan android-build.yml');
});

console.log(`android_release_config_test: ${n} blokken groen`);
