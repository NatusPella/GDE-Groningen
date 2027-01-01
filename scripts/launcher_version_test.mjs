// The launcher has its own version (ADR 0129): the check on the real repository, and what it catches in a throwaway one.
//   node scripts/launcher_version_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { check, write, launcherVersion, PROJECT, VERSION_FILE } from './release/launcher_version.mjs';

assert.deepEqual(check(), [], 'de launcherversie van deze repo');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-launcher-version-'));
try {
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@test.invalid', '-c', 'core.autocrlf=false', ...args], {
      cwd: dir,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  const put = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };
  const commit = () => (git('add', '-A'), git('commit', '-qm', 'x'));
  git('init', '-q', '-b', 'main');
  git('config', 'core.autocrlf', 'false');
  put(VERSION_FILE, '1.0.0\n');
  put(PROJECT, 'config/version="1.0.0"\n');
  put('godot/src/Gde.Launcher/A.cs', 'a\n');
  put('godot/src/Gde.Game/B.cs', 'b\n');
  commit();
  put('godot/src/Gde.Launcher/A.cs', 'a2\n');
  assert.deepEqual(check(dir), [], 'nog niet uitgebracht: vrij te wijzigen');
  commit();
  git('tag', 'launcher-v1.0.0');
  git('branch', 'oud', 'HEAD~1');

  put('godot/src/Gde.Game/B.cs', 'b2\n');
  assert.deepEqual(check(dir), [], 'het spel verandert niets aan de launcher');
  put('godot/src/Gde.Launcher/A.cs', 'a3\n');
  assert.match(check(dir)[0], /veranderd sinds launcher-v1\.0\.0[^]*A\.cs/, 'niet gecommit telt ook');
  commit();
  assert.match(check(dir)[0], /veranderd sinds/);
  assert.equal(write('patch', dir), '1.0.1');
  assert.equal(launcherVersion(dir), '1.0.1');
  assert.deepEqual(check(dir), [], 'met een hogere versie mag het');
  put(PROJECT, 'config/version="1.0.0"\n');
  assert.match(check(dir)[0], /project\.godot heeft versie 1\.0\.0/);
  write('1.0.1', dir);
  commit();
  git('tag', 'launcher-v1.0.1');
  write('1.0.0', dir);
  assert.ok(check(dir).some((p) => p.includes('lager dan de al uitgebrachte 1.0.1')));
  write('0.80.0', dir);
  assert.ok(check(dir).some((p) => p.includes('lager dan 1.0.0')));

  // a branch from before the release is not blamed for what main changed since
  git('checkout', '-qf', 'oud');
  put('godot/src/Gde.Game/B.cs', 'b3\n');
  assert.deepEqual(check(dir), []);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('launcher_version_test: ALLES OK');
