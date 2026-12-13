// Spelbot-borging (#1460): één korte, vaste run met seed en grenzen die eindigt met ja of nee plus getallen. De bot speelt een
// nieuw spel tot en met M01 (stopt zodra de stap erna begint, GRENZEN.tot), daarna één bijbaanronde (starten, uitbetalen, opnieuw
// starten, zoals scripts/bot/bijbanen_ronde.page.js) en twee minuten vrij rijden door de stad, en meet ondertussen de frametijden
// (histogram per 10 s, buiten laadschermen). De fps telt alleen als er geen tweede Electron draaide: de run kijkt elke 5 s naar de
// slots in ~/gde-locks (slots.json); met een tweede slot bezet is de fps 'niet gemeten' en geen reden voor NEE.
//
//   node scripts/bot/borging.mjs [--out=<map>] [--keur=<map>]
//
// --keur=<map> keurt een bestaande uitvoermap opnieuw (zonder Electron). De grenzen staan in scripts/bot/borging_keur.mjs (GRENZEN).
// Uitvoer in <out>: de gewone botuitvoer (events.jsonl, result.json, run.log, report.md, beelden) en borging.json
// ({ ok, redenen, meldingen, getallen, missies, grenzen, exclusief }). Electron via scripts/bot/run.mjs (slot, --no-sandbox,
// wegwerpprofiel in <out>), met GDE_ELECTRON_FLAGS=--in-process-gpu als die niet al gezet is (op deze machine start Electron alleen zo).
// Exitcodes: 0 ja, 1 nee, 2 verkeerd gebruik of geen uitvoer.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { keurBorging, regel, GRENZEN } from './borging_keur.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const R = createRequire(import.meta.url)('../lib/electronrunner.cjs');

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

// Daarna vrij rijden (borging2): in de auto van de speler, of de Escapade op de dichtstbijzijnde weg, een route over de wegen van het
// spel naar het verste van een paar vaste punten in de stad, gevolgd met de stick zoals een speler (pure pursuit; de stuurrichting wordt
// eerst gemeten). Na een route de volgende. Stopt na s seconden speltijd of 1,8x dat in wandtijd. Een auto die 5 s geen 3 m vooruitkomt,
// steekt achteruit (telt als vast). Logt 'vrij-rijden' met { s, afstand, vast, routes, fout }.
const VRIJ = (sec) => `
{
  const B = window.__bot, world = B.world, player = B.player;
  const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
  const r = { s: 0, afstand: 0, vast: 0, routes: 0 };
  try {
    const VEH = await import('/js/vehicle.js'), RO = await import('/js/routing.js');
    world.devInvuln = true; world.wanted = 0; B.releaseAll();
    const iv = () => player.inVehicle;
    if (iv() && (iv().isBoat || iv().isHeli || iv().isPlane || iv().isBike)) { await B.press('e'); await slaap(1500); }
    if (!iv()) {
      const at = world.map.nearestRoadPoint(player.x, player.y, 400, true, true);
      if (!at) throw new Error('geen weg in de buurt');
      const v = VEH.spawnHeroCarNear(world.map, at.x, at.y);
      if (!v) throw new Error('geen auto te plaatsen');
      v.x = at.x; v.y = at.y; v.speed = 0; v.parked = false; v.road = null;
      if (!world.vehicles.includes(v)) world.vehicles.push(v);
      player.x = v.x; player.y = v.y; player.enterVehicle(v, world);
      await slaap(1200);
    }
    if (!iv()) throw new Error('niet ingestapt');
    const DOELEN = [[213.8, 9.9], [101, 77], [-289, -107], [560, -380], [-120, 420]];
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const nieuweRoute = () => {
      const v = iv();
      const opties = DOELEN.map((d) => ({ d, a: Math.hypot(d[0] - v.x, d[1] - v.y) })).filter((o) => o.a > 250).sort((a, b) => b.a - a.a);
      for (const o of opties) { const q = RO.planLandRoute(world.map, 'drive', [v.x, v.y], o.d); if (q && q.pts && q.pts.length > 1) { r.routes++; return q.pts.map((p) => ({ x: p[0], y: p[1] })); } }
      return null;
    };
    // de stuurrichting meten: rechtdoor op gang, dan even naar rechts (x +0,6) en kijken welke kant de hoek op gaat
    B.stick(0, -0.8); await slaap(1500);
    const a0 = iv().angle; B.stick(0.6, -0.6); await slaap(500); const teken = wrap(iv().angle - a0) >= 0 ? 1 : -1; B.stick(0, 0);
    let pts = nieuweRoute(), i = 0;
    if (!pts) throw new Error('geen route');
    const g0 = B.time(), w0 = performance.now();
    let lx = iv().x, ly = iv().y, cx = lx, cy = ly, ct = B.time();
    while (B.time() - g0 < ${sec} && performance.now() - w0 < ${sec} * 1800) {
      await slaap(100);
      const v = iv();
      if (!v) throw new Error('uit de auto gevallen');
      r.afstand += Math.hypot(v.x - lx, v.y - ly); lx = v.x; ly = v.y;
      while (i < pts.length - 1 && Math.hypot(pts[i].x - v.x, pts[i].y - v.y) < 14) i++;
      if (i >= pts.length - 1) { pts = nieuweRoute(); i = 0; if (!pts) throw new Error('geen volgende route'); continue; }
      const p = pts[i], err = wrap(Math.atan2(p.y - v.y, p.x - v.x) - v.angle), sp = Math.abs(v.speed || 0);
      const doelV = Math.abs(err) > 0.7 ? 6 : 13;
      B.stick(Math.max(-1, Math.min(1, teken * err * 1.6)), sp < doelV ? -0.75 : sp > doelV + 3 ? 0.4 : -0.2);
      if (B.time() - ct >= 5) {
        if (Math.hypot(v.x - cx, v.y - cy) < 3) { r.vast++; B.stick(-teken * Math.sign(err || 1) * 0.8, 1); await slaap(1500); B.stick(0, 0); pts = nieuweRoute() || pts; i = 0; }
        cx = v.x; cy = v.y; ct = B.time();
      }
    }
    r.s = Math.round((B.time() - g0) * 10) / 10;
  } catch (e) { r.fout = String(e && e.message || e).slice(0, 160); }
  B.releaseAll();
  r.afstand = Math.round(r.afstand);
  B.log('vrij-rijden', r);
}
`;

// grenzen.bijbaan: \u00E9\u00E9n id of een lijst (elk een ronde). extra.voor draait naast de bot vanaf het begin (een meter), extra.na na het
// rijden en v\u00F3\u00F3r het einde (de regressieset, scripts/bot/regressie.mjs).
export function paginaScript(grenzen = GRENZEN, extra = {}) {
  const bot = fs.readFileSync(path.join(HERE, 'bot.page.js'), 'utf8').replace(/^\uFEFF/, '');
  const bijbanen = [].concat(grenzen.bijbaan || []);
  return `${METER}${extra.voor || ''}const __borgingBot = await (async () => {\n${bot}\n})();\n${bijbanen.map(BIJBAAN).join('')}${grenzen.vrijRijdenS ? VRIJ(grenzen.vrijRijdenS) : ''}${extra.na || ''}return __borgingBot;\n`;
}

// Hoeveel Electron-slots (~/gde-locks/electron-N) er tegelijk bezet waren: de eigen run telt als één.
export function telSlots(dir = R.locksDir()) {
  try { return fs.readdirSync(dir).filter((n) => R.SLOT_NAMES.includes(n)).length; } catch { return 0; }
}

const leesEvents = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : []);

export function keurMap(out, grenzen = GRENZEN) {
  const events = leesEvents(path.join(out, 'events.jsonl'));
  if (!events.length) return null;
  let result = {};
  try { result = JSON.parse(fs.readFileSync(path.join(out, 'result.json'), 'utf8')); } catch { /* run brak af */ }
  const runLog = fs.existsSync(path.join(out, 'run.log')) ? fs.readFileSync(path.join(out, 'run.log'), 'utf8') : '';
  let slots = null;
  try { slots = JSON.parse(fs.readFileSync(path.join(out, 'slots.json'), 'utf8')); } catch { /* een oude run: geen meting, dan telt de fps zoals vroeger */ }
  const k = keurBorging({ events, result, runLog, grenzen, exclusief: slots ? slots.max <= 1 : true });
  const uit = { ...k, grenzen, slots, wallS: k.getallen.wallS, datum: new Date().toISOString() };
  fs.writeFileSync(path.join(out, 'borging.json'), JSON.stringify(uit, null, 1));
  return uit;
}

async function main(argv) {
  const opt = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  if (opt('keur')) {
    const k = keurMap(path.resolve(opt('keur')));
    if (!k) { console.error('geen events.jsonl in ' + opt('keur')); return 2; }
    console.log(regel(k)); for (const r of [...k.redenen, ...k.meldingen].slice(0, 8)) console.log('  - ' + r);
    return k.ok ? 0 : 1;
  }
  const out = path.resolve(opt('out', path.join(ROOT, '.scr', 'borging-bot')));
  fs.mkdirSync(out, { recursive: true });
  const page = path.join(out, '_borging.page.js');
  fs.writeFileSync(page, paginaScript());
  const g = GRENZEN;
  const args = [path.join(HERE, 'run.mjs'), `--out=${out}`, `--seed=${g.seed}`, `--until=${g.tot}`, `--max-game=${g.maxGameS + 300}`, `--max-wall=${g.maxWallS}`, '--invuln', '--shots=40', `--page=${page}`];
  for (const f of ['events.jsonl', 'result.json', 'slots.json', 'borging.json']) fs.rmSync(path.join(out, f), { force: true });
  const env = { ...process.env, GDE_ELECTRON_FLAGS: process.env.GDE_ELECTRON_FLAGS || '--in-process-gpu' };
  // de slots elke 5 s tellen zolang de run loopt (de eigen run is er één van): meer dan één = een tweede Electron, de fps telt dan niet
  const slots = { max: 0, metingen: 0, vanaf: new Date().toISOString() };
  const meet = () => { const n = telSlots(); slots.max = Math.max(slots.max, n); slots.metingen++; };
  const klok = setInterval(meet, 5000);
  const logPad = fs.openSync(path.join(out, 'borging-run.log'), 'w');
  const status = await new Promise((resolve) => {
    const p = spawn(process.execPath, args, { cwd: ROOT, env, stdio: ['ignore', logPad, logPad], windowsHide: true });
    p.on('error', () => resolve(2));
    p.on('close', (c) => resolve(c ?? 2));
  });
  clearInterval(klok); fs.closeSync(logPad);
  slots.tot = new Date().toISOString();
  fs.writeFileSync(path.join(out, 'slots.json'), JSON.stringify(slots));
  const k = keurMap(out);
  if (!k) { console.error(`geen events.jsonl in ${out} (run.mjs exit ${status}); zie borging-run.log`); return 2; }
  console.log(regel(k)); for (const x of [...k.redenen, ...k.meldingen].slice(0, 8)) console.log('  - ' + x);
  console.log(`uitvoer: ${out}`);
  return k.ok ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e && e.stack || e); process.exit(2); });
