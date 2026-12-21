// Bouwt een Android-APK: stage (tenzij --no-stage), dan gradlew assemble<Variant>.
//
//   node scripts/build.mjs [--rebuild] [--no-stage]              -> android/out/gde-groningen-debug.apk
//   node scripts/build.mjs --release [--rebuild] [--no-stage]    -> android/out/gde-groningen-release.apk
//   node scripts/build.mjs --benchmark [--rebuild] [--no-stage]  -> android/out/gde-groningen-benchmark.apk
//
// debug:     lokale debug-keystore van Gradle, WebView-debugging aan (smoke/ride/CDP leunen erop).
// release:   vaste eigen sleutel (#1610, besluit eigenaar 21-12). De sleutelgegevens komen uit
//            de omgeving (GDE_ANDROID_KEYSTORE, GDE_ANDROID_KEYSTORE_PASSWORD,
//            GDE_ANDROID_KEY_ALIAS, GDE_ANDROID_KEY_PASSWORD; in CI uit GitHub-secrets) of uit
//            android/keystore.properties (gitignored, alleen lokaal). Nooit in de repo.
//            Zonder sleutel stopt dit script: een ongetekende release-APK installeert niet.
// benchmark: release-flags + profileable + debug-handtekening, alleen om eerlijk te meten (#1644).
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { ANDROID, PROJECT, OUT, IS_WIN, mb, toolEnv } from './common.mjs';

const args = process.argv.slice(2);
const variant = args.includes('--release') ? 'release' : args.includes('--benchmark') ? 'benchmark' : 'debug';
const { env, sdk, jdk } = toolEnv();
if (!sdk) throw new Error('Geen Android-SDK gevonden: zet ANDROID_HOME of installeer in ~/android-sdk (docs/ANDROID.md)');
if (!jdk) throw new Error('Geen JDK 21 gevonden: zet JAVA_HOME (docs/ANDROID.md)');

if (variant === 'release') {
  const propsBestand = path.join(ANDROID, 'keystore.properties');
  const uitOmgeving = ['GDE_ANDROID_KEYSTORE', 'GDE_ANDROID_KEYSTORE_PASSWORD', 'GDE_ANDROID_KEY_ALIAS', 'GDE_ANDROID_KEY_PASSWORD']
    .every((naam) => process.env[naam]);
  if (!uitOmgeving && !fs.existsSync(propsBestand)) {
    throw new Error(
      'Geen release-sleutel gevonden: zet GDE_ANDROID_KEYSTORE, GDE_ANDROID_KEYSTORE_PASSWORD, ' +
      'GDE_ANDROID_KEY_ALIAS en GDE_ANDROID_KEY_PASSWORD in de omgeving (CI: GitHub-secrets), ' +
      'of maak android/keystore.properties aan (gitignored). Zie docs/ANDROID.md, "Release-sleutel".'
    );
  }
}

if (!args.includes('--no-stage')) {
  execFileSync(process.execPath, [path.join(ANDROID, 'scripts', 'stage.mjs'), ...args.filter((a) => a === '--rebuild')], { stdio: 'inherit', env });
} else {
  // zonder stage moet de versie alsnog kloppen (#483)
  execFileSync(process.execPath, [path.join(ANDROID, 'scripts', 'version.mjs')], { stdio: 'inherit' });
}

// WebView-debugging alleen in de debug-variant (#1602): de bronconfig
// (android/capacitor.config.json) zet hem niet meer aan; hier zetten we de
// gesyncte asset-config expliciet per variant, zodat smoke/ride/CDP in debug
// blijven werken en release/benchmark nooit inspecteerbaar zijn.
const assetConfig = path.join(PROJECT, 'app', 'src', 'main', 'assets', 'capacitor.config.json');
if (fs.existsSync(assetConfig)) {
  const config = JSON.parse(fs.readFileSync(assetConfig, 'utf8'));
  config.android = config.android || {};
  config.android.webContentsDebuggingEnabled = variant === 'debug';
  config.loggingBehavior = 'debug';
  fs.writeFileSync(assetConfig, JSON.stringify(config, null, 2) + '\n');
} else if (variant !== 'debug') {
  throw new Error('Gesyncte capacitor.config.json niet gevonden; draai eerst zonder --no-stage (stage doet cap sync).');
}

// local.properties staat in .gitignore (pad naar de SDK, per machine)
fs.writeFileSync(path.join(PROJECT, 'local.properties'), 'sdk.dir=' + sdk.split('\\').join('/') + '\n');

const taak = 'assemble' + variant[0].toUpperCase() + variant.slice(1);
const gradlew = path.join(PROJECT, IS_WIN ? 'gradlew.bat' : 'gradlew');
execFileSync(gradlew, [taak, '--console=plain'], { cwd: PROJECT, env, stdio: 'inherit', shell: IS_WIN });

const apk = path.join(PROJECT, 'app', 'build', 'outputs', 'apk', variant, `app-${variant}.apk`);
if (!fs.existsSync(apk)) {
  throw new Error(`Verwachte APK niet gevonden: ${apk} (ongetekende release bouwt app-release-unsigned.apk; controleer de sleutelgegevens)`);
}
fs.mkdirSync(OUT, { recursive: true });
const dst = path.join(OUT, `gde-groningen-${variant}.apk`);
fs.copyFileSync(apk, dst);
console.log(`APK: ${path.relative(path.join(ANDROID, '..'), dst)} (${mb(fs.statSync(dst).size)})`);
