// A release list on 127.0.0.1 for trying the launcher by hand and for screenshots (editor build only, see
// README "Launcher"). Publishes nothing. The "game" is the program you give, under the name of the game.
// Usage: node launcher_fake_releases.mjs <empty folder> <program> [--port=8765] [--data-mb=40] [--kbps=0] [--bad-sum]
//   --kbps slows the data part down (to see the progress bar), --bad-sum lists a wrong checksum for it, --limit
//   answers the list as GitHub does after too many questions, --old adds two versions of the JavaScript game (listed only), --launcher=L.M.N offers a newer launcher (a dummy file).
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { zipFiles } from './zip.mjs';

const args = process.argv.slice(2);
const [folder, program] = args.filter((a) => !a.startsWith('--'));
if (!folder || !program) throw new Error('usage: launcher_fake_releases.mjs <empty folder> <program> [options]');
const option = (name, fallback) => Number(args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback);
const port = option('port', 8765);
const kbps = option('kbps', 0);
const version = '0.75.0';
const stem = `GDE-Groningen-${version}`;
const work = path.resolve(folder);

const content = path.join(work, 'content');
fs.mkdirSync(path.join(content, 'gde', 'data', 'wereld'), { recursive: true });
fs.writeFileSync(
  path.join(content, 'gde', 'data', 'wereld', 'index.json'),
  crypto.randomBytes(option('data-mb', 40) * 1e6),
);
const served = path.join(work, 'served');
fs.mkdirSync(served, { recursive: true });
let programName;
if (process.platform === 'win32') {
  fs.copyFileSync(program, path.join(content, 'GDE Groningen.exe'));
  programName = `${stem}-windows.zip`;
  zipFiles(content, path.join(served, programName), ['GDE Groningen.exe'], 1);
} else {
  fs.copyFileSync(program, path.join(content, 'gde-groningen'));
  fs.chmodSync(path.join(content, 'gde-groningen'), 0o755);
  programName = `${stem}-linux.tar.gz`;
  execFileSync('tar', ['czf', path.join(served, programName), 'gde-groningen'], { cwd: content });
}
const dataName = `${stem}-data-1.zip`;
zipFiles(content, path.join(served, dataName), ['gde/data/wereld/index.json'], 1);
fs.writeFileSync(path.join(served, 'launcher.json'), '{"schema":1,"protocol":15}');

const sha = (name) =>
  crypto
    .createHash('sha256')
    .update(fs.readFileSync(path.join(served, name)))
    .digest('hex');
const names = [programName, dataName, 'launcher.json'];
const newer = args.find((a) => a.startsWith('--launcher='))?.split('=')[1];
// the APK of the game, for the screen of the Android launcher (GDE_LAUNCHER_PHONE=1); a dummy file
const apkName = `${stem}-android.apk`;
names.push(apkName);
fs.writeFileSync(path.join(served, apkName), crypto.randomBytes(2e6));
if (newer)
  for (const end of ['windows-setup.exe', 'linux.tar.gz', 'mac.tar.gz', 'android.apk']) {
    names.push(`GDE-Groningen-Launcher-${newer}-${end}`);
    fs.writeFileSync(path.join(served, names.at(-1)), 'dummy');
  }
const sums = names.map((n) => `${n === dataName && args.includes('--bad-sum') ? '0'.repeat(64) : sha(n)}  ${n}\n`);
fs.writeFileSync(path.join(served, 'SHA256SUMS.txt'), sums.join(''));

// versions of the JavaScript game as their releases have them: one program, and the checksum GitHub computed
const old = (args.includes('--old') ? ['0.74.1', '0.0.0'] : []).map((v) => ({
  tag_name: `v${v}`,
  draft: false,
  assets: [
    {
      name: `GDE-Groningen-${v}-windows-portable.exe`,
      size: 1e8,
      digest: `sha256:${'0'.repeat(64)}`,
      browser_download_url: `http://127.0.0.1:${port}/old`,
    },
    {
      name: `GDE-Groningen-${v}-android-debug.apk`,
      size: 5e8,
      digest: `sha256:${'0'.repeat(64)}`,
      browser_download_url: `http://127.0.0.1:${port}/old`,
    },
  ],
}));
const list = JSON.stringify([
  {
    tag_name: `v${version}`,
    published_at: '2026-12-29T10:00:00Z',
    draft: false,
    body: '## Wijzigingen in deze versie\n\n- Een proefversie van een nagebootste releaseserver.\n- Er wordt niets gepubliceerd.',
    assets: [...names, 'SHA256SUMS.txt'].map((name) => ({
      name,
      size: fs.statSync(path.join(served, name)).size,
      browser_download_url: `http://127.0.0.1:${port}/${name}`,
    })),
  },
  ...old,
]);

http
  .createServer((request, response) => {
    const name = decodeURIComponent(request.url.split('?')[0].slice(1));
    if (name === 'releases') {
      if (args.includes('--limit')) response.statusCode = 403;
      return response.end(list);
    }
    // only the files listed above are served: the request never becomes part of a path
    const file = [...names, 'SHA256SUMS.txt'].find((known) => known === name);
    if (!file) {
      response.statusCode = 404;
      return response.end();
    }
    const bytes = fs.readFileSync(path.join(served, file));
    const from = Number(/^bytes=(\d+)-/.exec(request.headers.range ?? '')?.[1] ?? 0);
    if (from > 0) {
      response.statusCode = 206;
      response.setHeader('Content-Range', `bytes ${from}-${bytes.length - 1}/${bytes.length}`);
    }
    response.setHeader('Content-Length', bytes.length - from);
    if (kbps <= 0 || name !== dataName) return response.end(bytes.subarray(from));
    let at = from;
    const step = () => {
      if (response.destroyed) return;
      const next = Math.min(bytes.length, at + kbps * 100);
      response.write(bytes.subarray(at, next));
      at = next;
      if (at < bytes.length) setTimeout(step, 100);
      else response.end();
    };
    step();
  })
  .listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/releases`));
