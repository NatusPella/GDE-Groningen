// Spelbot-borging (#1460): één korte, vaste run met seed en grenzen die eindigt met ja of nee plus getallen. De bot speelt een
// nieuw spel van M01 t/m M03 (stopt zodra M04 begint), daarna één bijbaanronde (starten, uitbetalen, opnieuw starten, zoals
// scripts/bot/bijbanen_ronde.page.js), en meet ondertussen de frametijden (histogram per 10 s, buiten laadschermen).
//
//   node scripts/bot/borging.mjs [--out=<map>] [--keur=<map>]
//
// --keur=<map> keurt een bestaande uitvoermap opnieuw (zonder Electron). De grenzen staan in scripts/bot/borging_keur.mjs (GRENZEN).
// Uitvoer in <out>: de gewone botuitvoer (events.jsonl, result.json, run.log, report.md, beelden) en borging.json
// ({ ok, redenen, getallen, missies, grenzen }). Electron via scripts/bot/run.mjs (slot, --no-sandbox, wegwerpprofiel in <out>).
// Exitcodes: 0 ja, 1 nee, 2 verkeerd gebruik of geen uitvoer.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { keurBorging, regel, GRENZEN } from './borging_keur.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

// Frametijdmeter: elke 10 s een histogram van de frametijd in hele ms ([[ms, aantal], ...]) als 'fps-hist'-regel in events.jsonl.
// Laadschermen en de eerste 20 s tellen niet mee; een frame boven 2 s is een stilstand (pauze, venster weg) en telt ook niet.
const METER = `{
  const H = new Map(); let n = 0, last = performance.now(); const t0 = last;
  const laden = () => { const l = document.getElementById('load-screen'); return !!(l && l.classList.contains('on')); };
  const tick = (now) => { const dt = now - last; last = now; if (now - t0 > 20000 && dt > 0 && dt < 2000 && !laden()) { const k = Math.round(dt); H.set(k, (H.get(k) || 0) + 1); n++; } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  setInterval(() => { if (!n) return; console.log('[bot-log] ' + JSON.stringify({ type: 'fps-hist', h: [...H.entries()], n, wall: Date.now() })); H.clear(); n = 0; }, 10000);
}
`;

// Na het verhaal één bijbaanronde (de plumbing: start, uitbetaling, herstart), als 'bijbaan-ronde'-regel.
const BIJBAAN = (id) => `
{
  const B = window.__bot, world = B.world, player = B.player, SJ = window.__debug && window.__debug.sidejobs;
  const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
  const r = { id: ${JSON.stringify(id)} };
  try {
    if (!SJ) throw new Error('window.__debug.sidejobs ontbreekt');
    world.devInvuln = true; world.wanted = 0;
    const spot = SJ.spots().find((s) => s.job && s.job.id === r.id);
    if (!spot) throw new Error('geen startplek');
    const mover = () => player.inVehicle || player;
    for (let i = 0; i < 8; i++) { const a = mover(); a.x = spot.x + 2; a.y = spot.y + 2; if ('speed' in a) a.speed = 0; await slaap(900); }
    const geld0 = world.money;
    r.gestart = !!(SJ.start(r.id) && (await slaap(2500), SJ.ctx()));
    if (r.gestart) {
      SJ.ctx().complete({ base: 20, tip: 2, flawless: true, text: 'borging' });
      await slaap(1500);
      r.geldWinst = Math.round((world.money - geld0) * 100) / 100;
      if (SJ.ctx()) { SJ.quit(); await slaap(800); }
      r.herstart = !!(SJ.start(r.id) && (await slaap(1500), SJ.ctx()));
      if (SJ.ctx()) { SJ.quit(); await slaap(600); }
    }
  } catch (e) { r.fout = String(e && e.message || e).slice(0, 160); }
  B.log('bijbaan-ronde', r);
}
`;

export function paginaScript(grenzen = GRENZEN) {
  const bot = fs.readFileSync(path.join(HERE, 'bot.page.js'), 'utf8').replace(/^﻿/, '');
  return `${METER}const __borgingBot = await (async () => {\n${bot}\n})();\n${grenzen.bijbaan ? BIJBAAN(grenzen.bijbaan) : ''}return __borgingBot;\n`;
}

const leesEvents = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : []);

export function keurMap(out, grenzen = GRENZEN) {
  const events = leesEvents(path.join(out, 'events.jsonl'));
  if (!events.length) return null;
  let result = {};
  try { result = JSON.parse(fs.readFileSync(path.join(out, 'result.json'), 'utf8')); } catch { /* run brak af */ }
  const runLog = fs.existsSync(path.join(out, 'run.log')) ? fs.readFileSync(path.join(out, 'run.log'), 'utf8') : '';
  const k = keurBorging({ events, result, runLog, grenzen });
  const uit = { ...k, grenzen, wallS: k.getallen.wallS, datum: new Date().toISOString() };
  fs.writeFileSync(path.join(out, 'borging.json'), JSON.stringify(uit, null, 1));
  return uit;
}

function main(argv) {
  const opt = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  if (opt('keur')) {
    const k = keurMap(path.resolve(opt('keur')));
    if (!k) { console.error('geen events.jsonl in ' + opt('keur')); return 2; }
    console.log(regel(k)); for (const r of k.redenen.slice(0, 8)) console.log('  - ' + r);
    return k.ok ? 0 : 1;
  }
  const out = path.resolve(opt('out', path.join(ROOT, '.scr', 'borging-bot')));
  fs.mkdirSync(out, { recursive: true });
  const page = path.join(out, '_borging.page.js');
  fs.writeFileSync(page, paginaScript());
  const g = GRENZEN;
  const args = [path.join(HERE, 'run.mjs'), `--out=${out}`, `--seed=${g.seed}`, `--until=${g.tot}`, `--max-game=${g.maxGameS + 300}`, `--max-wall=${g.maxWallS}`, '--invuln', '--shots=40', `--page=${page}`];
  const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 64 << 20 });
  fs.writeFileSync(path.join(out, 'borging-run.log'), `${r.stdout || ''}\n${r.stderr || ''}`);
  const k = keurMap(out);
  if (!k) { console.error(`geen events.jsonl in ${out} (run.mjs exit ${r.status}); zie borging-run.log`); return 2; }
  console.log(regel(k)); for (const x of k.redenen.slice(0, 8)) console.log('  - ' + x);
  console.log(`uitvoer: ${out}`);
  return k.ok ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main(process.argv.slice(2)));
