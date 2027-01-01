// Fetches the official Sentry SDK for Godot (native crash capture, ADR 0130) into a Godot project, outside git.
// Usage: node fetch_sentry.mjs <project folder>...        put addons/sentry there
//        node fetch_sentry.mjs --remove <project folder>...   take it out again (Android keeps our own sender)
// Pinned release with its SHA-256. Only what the desktop exports need is kept: no .NET layer (the game talks to the
// singleton of the extension), no Android, iOS or web.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SENTRY_GODOT = {
  version: '2.6.1',
  url: 'https://github.com/getsentry/sentry-godot/releases/download/2.6.1/sentry-godot-2.6.1%2B0806611.zip',
  sha256: '13054d7980b72d4a3feb116c6afcc9034a78323b74f4b46b9bd5f578cb81b6a8',
};
const KEEP = ['sentry.gdextension', 'LICENSE.md', 'bin/windows/x86_64', 'bin/linux/x86_64', 'bin/macos'];

const sha256 = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function download() {
  const cache = process.env.GDE_SENTRY_CACHE || path.join(os.tmpdir(), 'gde-sentry');
  const zip = path.join(cache, `sentry-godot-${SENTRY_GODOT.version}.zip`);
  if (fs.existsSync(zip) && sha256(zip) === SENTRY_GODOT.sha256) return zip;
  fs.mkdirSync(cache, { recursive: true });
  const answer = await fetch(SENTRY_GODOT.url);
  if (!answer.ok) throw new Error(`download failed: ${answer.status} ${SENTRY_GODOT.url}`);
  fs.writeFileSync(zip, Buffer.from(await answer.arrayBuffer()));
  const found = sha256(zip);
  if (found !== SENTRY_GODOT.sha256) {
    fs.rmSync(zip);
    throw new Error(`checksum of sentry-godot differs: ${found}, expected ${SENTRY_GODOT.sha256}`);
  }
  return zip;
}

function unzip(zip, into) {
  // Git Bash has no unzip; the tar of Windows reads zips
  const [program, args] = process.platform === 'win32'
    ? [path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-xf', zip, '-C', into]]
    : ['unzip', ['-q', zip, '-d', into]];
  if (spawnSync(program, args, { stdio: 'inherit' }).status !== 0) throw new Error(`cannot unpack ${zip}`);
}

const arguments_ = process.argv.slice(2);
const remove = arguments_[0] === '--remove';
const projects = remove ? arguments_.slice(1) : arguments_;
if (!projects.length || projects.some((p) => !fs.existsSync(path.join(p, 'project.godot'))))
  throw new Error('usage: fetch_sentry.mjs [--remove] <folder with project.godot>...');

const unpacked = remove ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'gde-sentry-'));
if (unpacked) unzip(await download(), unpacked);
for (const project of projects) {
  const target = path.join(project, 'addons', 'sentry');
  fs.rmSync(target, { recursive: true, force: true });
  // Godot lists the extensions it found; a listed one that is gone gives an error at every start
  const list = path.join(project, '.godot', 'extension_list.cfg');
  if (fs.existsSync(list)) {
    const others = fs.readFileSync(list, 'utf8').split('\n').filter((line) => line && !line.includes('/addons/sentry/'));
    fs.writeFileSync(list, others.map((line) => `${line}\n`).join(''));
  }
  if (!unpacked) continue;
  for (const kept of KEEP) fs.cpSync(path.join(unpacked, 'addons', 'sentry', kept), path.join(target, kept), { recursive: true });
  console.log(`sentry-godot ${SENTRY_GODOT.version} in ${target}`);
}
if (unpacked) fs.rmSync(unpacked, { recursive: true, force: true });
