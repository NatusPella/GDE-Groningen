// Unit tests for scripts/release/update_sha256sums.mjs:
// exact basename replacement, duplicate zip replacement on Windows re-runs,
// multi-platform merges preserving gde-world.tgz and other platforms,
// deterministic sorting, sha256sum -c format compatibility, and error handling.
//   node scripts/update_sha256sums_test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  parseChecksumLine,
  mergeChecksums,
  updateSha256Sums,
  updateReleaseSums,
  main,
} from './release/update_sha256sums.mjs';

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
}

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-sha256sums-test-'));

try {
  await test('parseChecksumLine parses standard two-space and binary-mode lines', () => {
    const h = 'a'.repeat(64);
    assert.deepEqual(parseChecksumLine(`${h}  GDE-Groningen-0.71.0-windows.zip`), {
      hash: h,
      name: 'GDE-Groningen-0.71.0-windows.zip',
    });
    assert.deepEqual(parseChecksumLine(`${h.toUpperCase()} *gde-world.tgz\r`), {
      hash: h,
      name: 'gde-world.tgz',
    });
    assert.equal(parseChecksumLine(''), null);
    assert.equal(parseChecksumLine('   '), null);
    assert.equal(parseChecksumLine('not-a-hash  file.zip'), null);
  });

  await test('replaces duplicate Windows zip checksums cleanly on re-run', () => {
    const oldSetup = '1'.repeat(64);
    const oldZip1 = '2'.repeat(64);
    const oldZip2 = '3'.repeat(64);
    const oldServerZip1 = '4'.repeat(64);
    const oldServerZip2 = '5'.repeat(64);
    const oldPortable = '6'.repeat(64);
    const worldHash = '7'.repeat(64);

    // Simulates a corrupted SHA256SUMS.txt from previous broken grep -v -E runs
    const existing =
      [
        `${oldSetup}  GDE-Groningen-0.71.0-windows-setup.exe`,
        `${oldZip1}  GDE-Groningen-0.71.0-windows.zip`,
        `${oldZip2}  GDE-Groningen-0.71.0-windows.zip`,
        `${oldServerZip1}  GDE-Groningen-0.71.0-server-windows.zip`,
        `${oldServerZip2}  GDE-Groningen-0.71.0-server-windows.zip`,
        `${oldPortable}  GDE-Groningen-0.71.0-windows-portable.exe`,
        `${worldHash}  gde-world.tgz`,
      ].join('\r\n') + '\r\n';

    const newSetup = 'a'.repeat(64);
    const newZip = 'b'.repeat(64);
    const newServerZip = 'c'.repeat(64);
    const newPortable = 'd'.repeat(64);

    const merged = mergeChecksums(existing, [
      { hash: newSetup, name: 'dist/GDE-Groningen-0.71.0-windows-setup.exe' },
      { hash: newZip, name: 'dist/GDE-Groningen-0.71.0-windows.zip' },
      { hash: newServerZip, name: 'dist/GDE-Groningen-0.71.0-server-windows.zip' },
      { hash: newPortable, name: 'dist/GDE-Groningen-0.71.0-windows-portable.exe' },
    ]);

    const lines = merged.trim().split('\n');
    assert.equal(lines.length, 5);
    assert.deepEqual(lines, [
      `${newServerZip}  GDE-Groningen-0.71.0-server-windows.zip`,
      `${newPortable}  GDE-Groningen-0.71.0-windows-portable.exe`,
      `${newSetup}  GDE-Groningen-0.71.0-windows-setup.exe`,
      `${newZip}  GDE-Groningen-0.71.0-windows.zip`,
      `${worldHash}  gde-world.tgz`,
    ]);
    assert.ok(merged.endsWith('\n'));
    assert.ok(!merged.includes('\r'));
  });

  await test('multi-platform merges preserve gde-world.tgz and all other platforms', async () => {
    const distDir = path.join(tmpDir, 'multi');
    fs.mkdirSync(distDir, { recursive: true });
    const sumsFile = path.join(distDir, 'SHA256SUMS.txt');

    const writeAsset = (name, body) => {
      const full = path.join(distDir, name);
      fs.writeFileSync(full, body, 'utf8');
      return full;
    };

    const worldFile = writeAsset('gde-world.tgz', 'world-v1');
    const winSetup = writeAsset('GDE-Groningen-0.71.0-windows-setup.exe', 'win-setup-v1');
    const winZip = writeAsset('GDE-Groningen-0.71.0-windows.zip', 'win-zip-v1');
    const winServer = writeAsset('GDE-Groningen-0.71.0-server-windows.zip', 'win-server-v1');
    const macDmg = writeAsset('GDE-Groningen-0.71.0-mac.dmg', 'mac-dmg-v1');
    const macServer = writeAsset('GDE-Groningen-0.71.0-server-macos.zip', 'mac-server-v1');
    const linuxApp = writeAsset('GDE-Groningen-0.71.0-x86_64.AppImage', 'linux-app-v1');
    const linuxTar = writeAsset('GDE-Groningen-0.71.0-linux.tar.gz', 'linux-tar-v1');
    const androidApk = writeAsset('GDE-Groningen-0.71.0-android-debug.apk', 'android-apk-v1');

    // Initial Windows + world release
    await updateSha256Sums({ sumsFile, files: [worldFile, winSetup, winZip, winServer] });
    // Standalone macOS run
    await updateSha256Sums({ sumsFile, files: [macDmg, macServer] });
    // Standalone Linux run
    await updateSha256Sums({ sumsFile, files: [linuxApp, linuxTar] });
    // Standalone Android run
    await updateSha256Sums({ sumsFile, files: [androidApk] });

    // Re-run Windows with updated zip and server zip
    fs.writeFileSync(winZip, 'win-zip-v2', 'utf8');
    fs.writeFileSync(winServer, 'win-server-v2', 'utf8');
    const finalText = await updateSha256Sums({ sumsFile, files: [winSetup, winZip, winServer] });

    const expectedLines = [
      `${sha256('android-apk-v1')}  GDE-Groningen-0.71.0-android-debug.apk`,
      `${sha256('linux-tar-v1')}  GDE-Groningen-0.71.0-linux.tar.gz`,
      `${sha256('mac-dmg-v1')}  GDE-Groningen-0.71.0-mac.dmg`,
      `${sha256('mac-server-v1')}  GDE-Groningen-0.71.0-server-macos.zip`,
      `${sha256('win-server-v2')}  GDE-Groningen-0.71.0-server-windows.zip`,
      `${sha256('win-setup-v1')}  GDE-Groningen-0.71.0-windows-setup.exe`,
      `${sha256('win-zip-v2')}  GDE-Groningen-0.71.0-windows.zip`,
      `${sha256('linux-app-v1')}  GDE-Groningen-0.71.0-x86_64.AppImage`,
      `${sha256('world-v1')}  gde-world.tgz`,
    ];
    assert.deepEqual(finalText.trim().split('\n'), expectedLines);

    // Verify compatibility with real sha256sum -c when available on PATH
    if (process.platform !== 'win32') {
      execFileSync('sha256sum', ['-c', 'SHA256SUMS.txt'], { cwd: distDir, stdio: 'pipe' });
    }
  });

  await test('CLI exits cleanly on valid invocation and fails on missing input file', async () => {
    const cliDir = path.join(tmpDir, 'cli');
    fs.mkdirSync(cliDir, { recursive: true });
    const sumsFile = path.join(cliDir, 'SHA256SUMS.txt');
    const apk = path.join(cliDir, 'GDE-Groningen-0.71.0-android.apk');
    fs.writeFileSync(apk, 'apk-bytes', 'utf8');

    const okCode = await main([`--sums=${sumsFile}`, apk]);
    assert.equal(okCode, 0);
    assert.equal(fs.readFileSync(sumsFile, 'utf8'), `${sha256('apk-bytes')}  GDE-Groningen-0.71.0-android.apk\n`);

    const missingCode = await main([`--sums=${sumsFile}`, path.join(cliDir, 'does-not-exist.apk')]);
    assert.equal(missingCode, 1);

    const badUsageCode = await main([`--sums=${sumsFile}`]);
    assert.equal(badUsageCode, 2);
  });

  await test('release mode keeps other lines, retries after a lost update and never overwrites on a failed download', async () => {
    const dir = path.join(tmpDir, 'release');
    fs.mkdirSync(dir, { recursive: true });
    const apk = path.join(dir, 'GDE-Groningen-0.71.0-android.apk');
    fs.writeFileSync(apk, 'apk', 'utf8');
    const andere = `${'7'.repeat(64)}  gde-world.tgz\n`;
    let remote = andere,
      uploads = 0,
      stuk = false;
    const gh = (args) => {
      if (args[1] === 'view') return JSON.stringify({ assets: [{ name: 'SHA256SUMS.txt' }] });
      if (args[1] === 'download') {
        if (stuk) throw new Error('netwerk');
        fs.writeFileSync(path.join(args[args.indexOf('-D') + 1], 'SHA256SUMS.txt'), remote);
        return '';
      }
      uploads++;
      // de eerste upload wordt overschreven door een andere run
      remote = uploads === 1 ? andere : fs.readFileSync(args[3], 'utf8');
      return '';
    };
    const sleep = async () => {};
    await updateReleaseSums({ tag: 'v0.71.0', files: [apk], gh, sleep });
    assert.equal(uploads, 2);
    assert.ok(
      remote.includes('gde-world.tgz') && remote.includes(`${sha256('apk')}  GDE-Groningen-0.71.0-android.apk`),
    );
    stuk = true;
    await assert.rejects(updateReleaseSums({ tag: 'v0.71.0', files: [apk], gh, sleep }), /niet bijgewerkt/);
    assert.equal(uploads, 2);
  });

  console.log(`update_sha256sums_test: ${passed}/${passed} ok`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
