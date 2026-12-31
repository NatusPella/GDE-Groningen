// A shared session played by bots: a dedicated server and a few game windows with roles (Main.QaBot.cs), with a
// timestamped log per process, a video of every window, frames and contact sheets, and a report of what went wrong.
// Usage: node godot/scripts/qa/samen_qa.mjs --out=dir [--scenario=proef|kort|hostwissel] [--minutes=12] [--port=24655]
//        [--world=dir] [--min-free=MB] [--report-only] [--linux=dir] [--distro=Ubuntu] [--linux-renderer=opengl3]
//        [--net=slecht|erg|wisselend (net_relay.mjs)]
// A client or server with linux: true runs in WSL from an exported Linux package: --linux names its folder there
// (package.sh --preset=Linux, copied into the distribution). Its window is a WSLg window, filmed from Windows.
// Needs a built game (dotnet build), imported assets, the baked world, ffmpeg (gfxcapture, ffmpeg 8 or newer) and
// GODOT pointing at the Godot .NET program. Windows only for the videos; without ffmpeg there are no videos.
// Never public: no --online, no internet in the server. Stops only the processes it started.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { startRelay } from './net_relay.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const godotDir = path.resolve(here, '..', '..');
const gameDir = path.join(godotDir, 'src', 'Gde.Game');
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.join('=')];
}));

const out = path.resolve(args.out || path.join(godotDir, 'reports', 'samen-qa'));
const world = path.resolve(args.world || path.join(godotDir, 'data', 'wereld'));
const minutes = Number(args.minutes || 12);
const port = Number(args.port || 24655);
const scenario = args.scenario || 'proef';
// a next window only starts with this much memory free (a game takes about 1 GB)
const minFree = Number(args['min-free'] || 1500);
const code = 'QATEST23';
const size = { w: 896, h: 500 };
const places = ['16,40', '944,40', '16,576', '944,576'];
const distro = args.distro || 'Ubuntu';
const linuxDir = args.linux || '';
const renderer = args['linux-renderer'] ?? 'opengl3';
// WSLg draws OpenGL with the graphics card only through the d3d12 driver; without it everything is software
const linuxEnv = (args['linux-env'] ?? 'GALLIUM_DRIVER=d3d12 MESA_D3D12_DEFAULT_ADAPTER_NAME=NVIDIA').split(' ').filter(Boolean);
const wsl = (list, options) => spawnSync('wsl.exe', ['-d', distro, '--exec', ...list], { encoding: 'utf8', ...options });
// the same file as seen from inside WSL
const inLinux = (p) => path.resolve(p).replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replace(/\\/g, '/');
let linuxIp = '';
const consoleGodot = process.env.GODOT || 'godot';
// the windowed program: its process owns the window that is filmed and that may be stopped
const windowGodot = consoleGodot.replace(/_console(\.exe)?$/i, '$1');
const start = Date.now();
const seconds = () => (Date.now() - start) / 1000;
const stamp = () => `${new Date().toISOString().slice(11, 23)} +${seconds().toFixed(1).padStart(7)}`;
const clients = new Map();
const events = [];
let server, relay;
// the windows join through the relay when a bad network is asked for
const joinPort = args.net ? port + 100 : port;

// who plays: from and to in seconds after the start; kill: stopped without a goodbye (a crash or a pulled cable)
const all = minutes * 60;
const plans = {
  proef: {
    server: true,
    clients: [
      { name: 'verhaal', part: 'qa-story', from: 0, to: all },
      { name: 'mee', part: 'qa-mate', from: 15, to: all },
      { name: 'chaos', part: 'qa-chaos', from: all * 0.25, to: all * 0.55, kill: true },
      { name: 'zijwerk', part: 'qa-side', from: all * 0.62, to: all },
    ],
  },
  // mixed platforms, with the dedicated server on Linux. A client takes about 6 GB, so on a 16 GB machine there are
  // never more than one Windows and one Linux client at a time.
  verhaalgroep: {
    server: true,
    linuxServer: true,
    clients: [
      { name: 'verhaal', part: 'qa-story', from: 0, to: all },
      { name: 'mee', part: 'qa-mate', from: 15, to: all, linux: true },
    ],
  },
  // side jobs and outings, with trouble that drops without a goodbye and somebody who joins late
  zijgroep: {
    server: true,
    linuxServer: true,
    clients: [
      { name: 'zijlinux', part: 'qa-side', from: 0, to: all, linux: true },
      { name: 'chaos', part: 'qa-chaos', from: 15, to: all * 0.5, kill: true },
      { name: 'laat', part: 'qa-side', from: all * 0.55, to: all },
    ],
  },
  // a Linux player hosts and drops without a goodbye: somebody else takes over
  linuxhost: {
    server: false,
    clients: [
      { name: 'gastheer', part: 'qa-story', from: 0, to: all * 0.55, host: true, linux: true, kill: true },
      { name: 'mee', part: 'qa-mate', from: 5, to: all, follow: 'gastheer' },
    ],
  },
  // two windows only, for checking a fix: the second one is the guest in another seat
  kort: {
    server: true,
    clients: [
      { name: 'verhaal', part: 'qa-story', from: 0, to: all },
      { name: 'mee', part: 'qa-mate', from: 10, to: all },
    ],
  },
  // one window goes without a goodbye and comes back with the same profile; best together with --net=wisselend
  net: {
    server: true,
    clients: [
      { name: 'verhaal', part: 'qa-story', from: 0, to: all },
      { name: 'mee', part: 'qa-mate', from: 10, to: all * 0.4, kill: true },
      { name: 'mee-terug', profile: 'mee', part: 'qa-mate', from: all * 0.5, to: all },
    ],
  },
  // the first player hosts and leaves halfway: somebody else takes over
  hostwissel: {
    server: false,
    clients: [
      { name: 'gastheer', part: 'qa-story', from: 0, to: all * 0.5, host: true },
      { name: 'mee', part: 'qa-mate', from: 5, to: all, follow: 'gastheer' },
      { name: 'zijwerk', part: 'qa-side', from: 10, to: all },
    ],
  },
};

function note(who, text) {
  const line = `${stamp()} ${text}`;
  events.push({ t: seconds(), who, text });
  console.log(`[${who}] ${line}`);
}

// every line of a process, with the time, in its own log
function logged(child, file) {
  const stream = fs.createWriteStream(file, { flags: 'a' });
  for (const pipe of [child.stdout, child.stderr]) {
    let rest = '';
    pipe.setEncoding('utf8');
    pipe.on('data', (chunk) => {
      const lines = (rest + chunk).split(/\r?\n/);
      rest = lines.pop();
      for (const line of lines) stream.write(`${stamp()} ${line}\n`);
    });
    pipe.on('end', () => { if (rest) stream.write(`${stamp()} ${rest}\n`); });
  }
}

function startServer() {
  const saves = path.join(out, 'server', 'saves');
  fs.mkdirSync(saves, { recursive: true });
  const config = path.join(out, 'server', 'server.config.json');
  fs.writeFileSync(config, JSON.stringify({ sessienaam: 'QA-proef', maxSpelers: 8, internet: false, openbaar: false, poort: port, logNiveau: 'debug' }, null, 2));
  if (plans[scenario].linuxServer) {
    server = linuxSpawn(path.join(out, 'server'), ['--headless', '--audio-driver', 'Dummy', '--', '--server',
      `--world=${linuxDir}/gde/data/wereld`, `--saves=${inLinux(saves)}`, `--config=${inLinux(config)}`, `--code=${code}`]);
  } else {
    server = spawn(consoleGodot, ['--headless', '--audio-driver', 'Dummy', '--path', gameDir, '--', '--server',
      `--world=${world}`, `--saves=${saves}`, `--config=${config}`, `--code=${code}`],
    { env: userEnv(path.join(out, 'server')), windowsHide: true });
  }
  logged(server, path.join(out, 'server.log'));
  server.stdin.on('error', () => {});
  server.done = new Promise((resolve) => server.on('exit', (c) => { note('server', `gestopt, code ${c}`); resolve(c); }));
  note('server', `gestart, pid ${server.pid}`);
}

function userEnv(dir) {
  const user = path.join(dir, 'user');
  fs.mkdirSync(user, { recursive: true });
  return { ...process.env, APPDATA: user, XDG_DATA_HOME: user, XDG_CONFIG_HOME: user, GDE_NO_MOUSE: '1' };
}

// --exec: without it wsl.exe hands the command to a shell that fills in $$ and "$@" itself
// the exported program in WSL, with a user folder of its own inside the distribution; its first line is its pid,
// so that only this process is ever stopped
function linuxSpawn(dir, list) {
  const user = `/tmp/gde-qa-user/${path.basename(out)}/${path.basename(dir)}`;
  return spawn('wsl.exe', ['-d', distro, '--cd', linuxDir, '--exec', 'env', `XDG_DATA_HOME=${user}`, `XDG_CONFIG_HOME=${user}`, 'GDE_NO_MOUSE=1', ...linuxEnv,
    'sh', '-c', 'mkdir -p "$XDG_DATA_HOME"; echo "linux-pid $$"; exec ./gde-groningen "$@"', 'gde', ...list]);
}

const linuxPid = (file) => Number(read(file).match(/linux-pid (\d+)/)?.[1] || 0);

// stopped without a goodbye: a Windows process directly, a Linux one by its own pid
function stopClient(client) {
  const pid = client.plan.linux ? linuxPid(path.join(out, `${client.plan.name}.log`)) : 0;
  if (pid) wsl(['kill', '-9', String(pid)]);
  else client.child.kill();
}

function startClient(plan, place) {
  const dir = path.join(out, plan.name);
  const home = path.join(out, plan.profile || plan.name);
  fs.mkdirSync(dir, { recursive: true });
  const life = Math.max(60, plan.to - seconds());
  const here_ = plan.linux ? inLinux : (p) => p;
  const data = plan.linux ? `${linuxDir}/gde/data/wereld` : world;
  const game = [`--world=${data}`, `--data=${data}`, '--quality=Laag', `--playbot=${here_(dir)}`, `--playbot-name=${plan.name}`,
    `--playbot-parts=${plan.part}`, `--playbot-seconds=${Math.round(plan.kill ? life + 600 : life)}`, '--playbot-shots',
    '--playbot-fuzz=30', '--qa-state', `--name=${plan.profile || plan.name}`];
  if (plan.follow) game.push(`--qa-follow=${plan.follow}`);
  if (plan.host) game.push('--host', `--playbot-guests=1`, `--playbot-code=${here_(path.join(out, 'code.txt'))}`);
  else {
    const room = plans[scenario].server ? code : fs.readFileSync(path.join(out, 'code.txt'), 'utf8').trim();
    // a Linux side: reached from Windows by the address of the distribution (the game is UDP)
    const host = plans[scenario].server ? plans[scenario].linuxServer : plans[scenario].clients.find((c) => c.host)?.linux;
    const address = host && !plan.linux ? linuxIp : '127.0.0.1';
    game.push(`--join=${room}`, `--address=${address}:${plans[scenario].server ? joinPort : 24640}`);
  }
  const window = ['--position', place, '--resolution', `${size.w}x${size.h}`, '--audio-driver', 'Dummy'];
  const before = plan.linux ? railWindows() : [];
  const child = plan.linux
    ? linuxSpawn(dir, ['--display-driver', 'x11', ...(renderer ? ['--rendering-driver', renderer, '--rendering-method', renderer === 'vulkan' ? 'forward_plus' : 'gl_compatibility'] : []),
      ...window, '--log-file', inLinux(path.join(dir, 'godot.log')), '--', ...game])
    : spawn(windowGodot, ['--path', gameDir, ...window, '--log-file', path.join(dir, 'godot.log'), '--', ...game], { env: userEnv(home) });
  logged(child, path.join(out, `${plan.name}.log`));
  const client = { plan, child, before, started: seconds(), dir, videos: [] };
  client.done = new Promise((resolve) => child.on('exit', (c) => {
    client.ended = seconds();
    client.code = c;
    note(plan.name, `gestopt, code ${c}${client.killed ? ' (door het harnas, zonder afmelden)' : ''}`);
    resolve(c);
  }));
  clients.set(plan.name, client);
  note(plan.name, `gestart, pid ${child.pid}, rol ${plan.part}`);
  film(client);
}

// the game window, shown again without focus when the scripted run has hidden it
function windowOf(pid) {
  const found = spawnSync('pwsh', ['-NoProfile', '-File', path.join(here, 'window_of.ps1'), '-Id', String(pid)], { encoding: 'utf8', timeout: 20000 });
  return Number((found.stdout || '').trim()) || 0;
}

// the windows of WSLg live in the remote desktop client of Windows, not in a process of the game
function railWindows() {
  const found = spawnSync('pwsh', ['-NoProfile', '-File', path.join(here, 'window_of.ps1'), '-Rail'], { encoding: 'utf8', timeout: 20000 });
  return (found.stdout || '').split(/\s+/).filter(Boolean).map(Number);
}

async function film(client) {
  // the game hides its window in its first seconds: film only after that
  await sleep(7000);
  for (let i = 0; i < 60 && client.child.exitCode === null; i++) {
    const hwnd = client.plan.linux
      ? railWindows().find((h) => !client.before.includes(h) && ![...clients.values()].some((c) => c.hwnd === h))
      : windowOf(client.child.pid);
    if (!hwnd) { await sleep(1000); continue; }
    client.hwnd = hwnd;
    const file = path.join(out, 'video', `${client.plan.name}.mkv`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const recorder = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'warning', '-y', '-f', 'lavfi', '-i',
      `gfxcapture=hwnd=${hwnd}:max_framerate=8:capture_cursor=0:resize_mode=scale_aspect,hwdownload,format=bgra`,
      '-vf', 'fps=8,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'h264_nvenc', '-pix_fmt', 'yuv420p', '-b:v', '1200k', file]);
    logged(recorder, path.join(out, 'video', `${client.plan.name}.ffmpeg.log`));
    // the window may be gone before the q arrives
    recorder.stdin.on('error', () => {});
    const video = { file, from: seconds(), recorder };
    video.done = new Promise((resolve) => recorder.on('exit', (c) => { note(client.plan.name, `opname klaar, code ${c}`); resolve(); }));
    client.videos.push(video);
    note(client.plan.name, `opname gestart (venster ${hwnd})`);
    client.child.on('exit', () => stopRecorder(recorder));
    return;
  }
  note(client.plan.name, 'geen venster gevonden: geen opname');
}

function stopRecorder(recorder) {
  if (recorder.exitCode !== null) return;
  try { recorder.stdin.write('q'); } catch { /* already closed */ }
  setTimeout(() => { if (recorder.exitCode === null) recorder.kill(); }, 8000).unref();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function play() {
  const plan = plans[scenario];
  if (!plan) throw new Error(`onbekend scenario ${scenario}`);
  if (!fs.existsSync(path.join(world, 'manifest.json'))) throw new Error(`geen gebakken wereld in ${world}`);
  if (fs.existsSync(path.join(out, 'events.json'))) throw new Error(`${out} is al gebruikt; kies een nieuwe map`);
  fs.mkdirSync(out, { recursive: true });
  if (plan.linuxServer || plan.clients.some((c) => c.linux)) {
    if (!linuxDir || wsl(['test', '-x', `${linuxDir}/gde-groningen`]).status !== 0) throw new Error('geef met --linux de map van het Linux-pakket in WSL');
    linuxIp = (wsl(['hostname', '-I']).stdout || '').trim().split(' ')[0];
  }
  note('harnas', `scenario ${scenario}, ${minutes} min, vrij geheugen ${Math.round(os.freemem() / 1048576)} MB`);
  if (plan.server) {
    startServer();
    for (let i = 0; i < 120 && !/GDE|poort|UITNODIGING/.test(read(path.join(out, 'server.log'))); i++) await sleep(1000);
    await sleep(5000);
    if (server.exitCode !== null) throw new Error('de server startte niet, zie server.log');
    if (args.net) relay = startRelay({ listen: joinPort, target: port, net: args.net, log: (text) => note('net', text) });
  }
  const waiting = [...plan.clients];
  let next = 0, lastState = 0, low = 0;
  const limit = all + 240;
  while (seconds() < limit) {
    for (const c of [...waiting]) {
      if (seconds() < c.from) continue;
      if (!plan.server && !c.host && !fs.existsSync(path.join(out, 'code.txt'))) continue;
      const free = os.freemem() / 1048576;
      if (free < minFree) continue;
      waiting.splice(waiting.indexOf(c), 1);
      // a window that has gone leaves its place free
      const taken = [...clients.values()].filter((x) => x.child.exitCode === null).map((x) => x.place);
      const place = places.find((p) => !taken.includes(p)) || places[next % places.length];
      next++;
      startClient(c, place);
      clients.get(c.name).place = place;
      // one loading game at a time
      await sleep(20000);
    }
    for (const client of clients.values()) {
      if (client.plan.kill && !client.killed && client.child.exitCode === null && seconds() >= client.plan.to) {
        client.killed = true;
        note(client.plan.name, 'wordt hard afgebroken');
        stopClient(client);
      }
    }
    if (seconds() - lastState > 30) {
      lastState = seconds();
      const free = Math.round(os.freemem() / 1048576);
      note('harnas', `vrij geheugen ${free} MB`);
      if (server && server.exitCode === null) server.stdin.write('status\nspelers\n');
      low = free < 400 ? low + 1 : 0;
      if (low >= 3) { note('harnas', 'AFGEBROKEN: te weinig vrij geheugen'); break; }
    }
    if (waiting.length === 0 && [...clients.values()].every((c) => c.ended !== undefined)) break;
    await sleep(1000);
  }
  for (const c of waiting) note(c.name, 'niet gestart (tijd of geheugen)');
  await stopAll();
  fs.writeFileSync(path.join(out, 'events.json'), JSON.stringify({
    scenario, minutes, events,
    clients: [...clients.values()].map((c) => ({ name: c.plan.name, part: c.plan.part, started: c.started, ended: c.ended, code: c.code, killed: !!c.killed, videos: c.videos.map((v) => ({ file: v.file, from: v.from })) })),
  }, null, 1));
}

async function stopAll() {
  relay?.stop();
  relay = undefined;
  for (const c of clients.values()) {
    if (c.child.exitCode !== null) continue;
    note(c.plan.name, 'liep nog aan het eind en wordt gestopt');
    c.killed = true;
    stopClient(c);
  }
  await Promise.all([...clients.values()].map((c) => c.done));
  for (const c of clients.values()) for (const v of c.videos) stopRecorder(v.recorder);
  await Promise.all([...clients.values()].flatMap((c) => c.videos.map((v) => v.done)));
  if (server && server.exitCode === null) {
    server.stdin.write('stop\n');
    await Promise.race([server.done, sleep(20000)]);
    if (server.exitCode === null) server.kill();
  }
}

const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');

const hms = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// a contact sheet of every video (a picture each 10 s, with the time in the video) and full frames each minute
function frames(data) {
  for (const c of data.clients) {
    for (const v of c.videos) {
      if (!fs.existsSync(v.file) || fs.statSync(v.file).size < 10000) continue;
      const dir = path.join(out, 'beelden', c.name);
      fs.mkdirSync(dir, { recursive: true });
      const time = "drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':text='%{pts\\:hms}':x=6:y=6:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6";
      ffmpeg(['-i', v.file, '-vf', `fps=1/10,scale=448:-2,${time},tile=4x5`, '-q:v', '4', path.join(dir, 'blad-%02d.jpg')]);
      ffmpeg(['-i', v.file, '-vf', `fps=1/60,${time}`, '-q:v', '3', path.join(dir, 'minuut-%03d.jpg')]);
    }
  }
}

function ffmpeg(list) {
  const done = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...list], { encoding: 'utf8' });
  if (done.status !== 0) console.log(done.stderr);
}

// what in the logs looks like a problem, with the time since the start and the time in the video
function report(data) {
  const patterns = [
    [/playbot [\d.]+: (\w+) (.*)/, 'bot'],
    [/(SCRIPT ERROR|USER ERROR|^ERROR|Unhandled exception|Exception:)(.*)/, 'fout'],
    [/(^WARNING|USER WARNING)(.*)/, 'waarschuwing'],
    [/(multiplayer\.(?:ended|kicked|not_found|connect_failed|waiting|took_over|internet_failed|host_failed))(.*)/, 'verbinding'],
  ];
  const rows = [];
  const files = [...(fs.existsSync(path.join(out, 'server.log')) ? ['server'] : []), ...data.clients.map((c) => c.name)];
  for (const name of files) {
    const client = data.clients.find((c) => c.name === name);
    for (const line of read(path.join(out, `${name}.log`)).split('\n')) {
      const m = line.match(/^\S+ \+\s*([\d.]+) (.*)$/);
      if (!m) continue;
      const [t, text] = [Number(m[1]), m[2]];
      for (const [pattern, kind] of patterns) {
        if (!pattern.test(text)) continue;
        const video = client?.videos[0];
        rows.push({ name, t, kind, text: text.slice(0, 300), video: video ? Math.max(0, t - video.from) : null });
        break;
      }
    }
  }
  const lines = [`# Samen spelen, QA-run (${data.scenario}, ${data.minutes} min)`, '', '## Spelers', ''];
  for (const c of data.clients) {
    lines.push(`- ${c.name} (${c.part}): van ${hms(c.started)} tot ${hms(c.ended ?? 0)}, exitcode ${c.code}${c.killed ? ', hard gestopt' : ''}, video: ${c.videos.map((v) => `${path.relative(out, v.file)} (begint op ${hms(v.from)})`).join(', ') || 'geen'}`);
  }
  lines.push('', '## Problemen (gelijke regels samengevoegd)', '', '| eerste keer | in video | wie | soort | aantal | regel |', '|---|---|---|---|---|---|');
  const groups = new Map();
  for (const r of rows) {
    // a playbot line starts with its own clock: without the numbers equal findings fall together
    const key = `${r.name}|${r.kind}|${r.text.replace(/-?\d+(\.\d+)?/g, '#')}`;
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { ...r, count: 1 });
  }
  for (const g of [...groups.values()].sort((a, b) => a.t - b.t)) {
    lines.push(`| ${hms(g.t)} | ${g.video === null ? '-' : hms(g.video)} | ${g.name} | ${g.kind} | ${g.count} | ${g.text.replace(/\|/g, '/')} |`);
  }
  lines.push('', '## Verslagen van de speelbot', '');
  for (const c of data.clients) {
    const file = path.join(out, c.name, `speelbot-${c.name}.md`);
    lines.push(fs.existsSync(file) ? `- ${path.relative(out, file)}` : `- ${c.name}: geen verslag (niet netjes afgesloten)`);
  }
  lines.push('', '## Verloop', '', ...data.events.map((e) => `- ${hms(e.t)} ${e.who}: ${e.text}`));
  fs.writeFileSync(path.join(out, 'rapport.md'), lines.join('\n') + '\n');
  console.log(`Rapport: ${path.join(out, 'rapport.md')} (${groups.size} regels)`);
}

process.on('SIGINT', () => { stopAll().then(() => process.exit(130)); });
try {
  if (!('report-only' in args)) await play();
  const data = JSON.parse(fs.readFileSync(path.join(out, 'events.json'), 'utf8'));
  frames(data);
  report(data);
} catch (e) {
  console.error(e);
  await stopAll();
  process.exit(1);
}
