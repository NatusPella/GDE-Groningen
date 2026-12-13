// De regressieset van de spelbot (QA 13-12): vaste routes door het begin van het spel, elk met ja of nee en getallen.
//   node scripts/bot/regressie.mjs [--route=opening,bijbanen,halfuur] [--out=<map>] [--lijst]
//   node scripts/bot/regressie.mjs --keur=<map>      keurt bestaande uitvoer opnieuw (zonder Electron); <map>/<route>/events.jsonl
// Bouwt op de borging (scripts/bot/borging.mjs en borging_keur.mjs): dezelfde bot, dezelfde bijbaanronde en hetzelfde vrij rijden,
// met per route eigen grenzen uit scripts/bot/regressieset.json. Erbij komt de invariantenwacht van het spel
// (game/js/invariantswatch.js via game/js/invariantpanel.js): elke nieuwe schending wordt een 'invariant'-regel in events.jsonl en aan het
// eind staat het totaal in 'invarianten'. Een schending met ernst fout maakt de route NEE.
// De routes draaien NA elkaar, elk in één Electron (slot, wegwerpprofiel in de uitvoermap). Vereist een gestagede build
// (cd desktop && npm run stage). Uitvoer: <out>/<route>/ (de gewone botuitvoer plus regressie.json) en <out>/regressie.md.
// Exitcodes: 0 alles ja, 1 een route nee, 2 verkeerd gebruik of geen uitvoer.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { paginaScript, telSlots } from './borging.mjs';
import { keurBorging, regel, GRENZEN } from './borging_keur.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
export const leesSet = (bestand = path.join(HERE, 'regressieset.json')) => JSON.parse(fs.readFileSync(bestand, 'utf8'));

// De wacht in de pagina: wacht op de wereld van de bot, zet de invariantenwacht aan als het spel dat zelf niet deed (zonder ?dev)
// en meldt elke nieuwe schending één keer. Draait naast de bot; stopt nooit het spel.
export const WACHT = `{
  const gemeld = new Set();
  const meld = (type, o) => console.log('[bot-log] ' + JSON.stringify({ type, ...o, wall: Date.now() }));
  let bezig = false;
  setInterval(async () => {
    try {
      const B = window.__bot;
      if (!B || !B.world) return;
      if (!window.__invarianten) { if (bezig) return; bezig = true; const m = await import('/js/invariantpanel.js'); if (!window.__invarianten) m.initInvariantPanel(B.world); return; }
      const t = window.__invarianten.totals();
      for (const v of t.list) if (!gemeld.has(v.id)) { gemeld.add(v.id); meld('invariant', { id: v.id, ernst: v.ernst, tekst: String(v.eerst || '').slice(0, 200), t: B.time() }); }
      window.__regressieInvarianten = t;
    } catch (e) { if (!gemeld.has('__fout')) { gemeld.add('__fout'); meld('invariant-fout', { fout: String(e && e.message || e).slice(0, 160) }); } }
  }, 2000);
}
`;
// Aan het eind: het totaal (hoe vaak gekeurd, welke schendingen hoe vaak).
export const SLOT = `{
  const t = window.__invarianten ? window.__invarianten.totals() : null;
  window.__bot.log('invarianten', t ? { checks: t.checks, lijst: t.list.map((v) => ({ id: v.id, ernst: v.ernst, n: v.n })) } : { checks: 0, lijst: [], fout: 'de wacht draaide niet' });
}
`;

export const grenzenVan = (route) => ({ ...GRENZEN, ...route });
export const paginaVoor = (route) => paginaScript(grenzenVan(route), { voor: WACHT, na: SLOT });

// De argumenten voor scripts/bot/run.mjs. Een route op tijd heeft geen --until: de bot stopt op --max-game.
export function botArgs(route, out, page) {
  const g = grenzenVan(route);
  const a = [path.join(HERE, 'run.mjs'), `--out=${out}`, `--seed=${g.seed}`, `--max-wall=${g.maxWallS}`, '--invuln', '--shots=40', `--page=${page}`];
  if (route.opTijd) a.push(`--max-game=${g.maxGameS}`); else a.push(`--until=${g.tot}`, `--max-game=${g.maxGameS + 300}`);
  return a;
}

// Het oordeel over één route: de borging met de grenzen van de route, plus de invarianten en (op tijd) het aantal stappen. Puur.
export function keurRoute(route, { events = [], result = {}, runLog = '', exclusief = true } = {}) {
  const g = grenzenVan(route);
  const k = keurBorging({ events, result, runLog, grenzen: g, exclusief });
  let redenen = k.redenen.slice();
  const meldingen = k.meldingen.slice();
  const stappen = events.filter((e) => e && e.type === 'step' && e.event === 'end' && e.outcome === 'klaar').length;
  if (route.opTijd) {
    // de route stopt op de klok: "stap niet bereikt" en "speltijd te lang" zijn hier geen redenen
    redenen = redenen.filter((r) => !/^stap .* niet bereikt/.test(r) && !/^speltijd \d+ s > /.test(r));
    if (route.minStappen == null) meldingen.push(`${stappen} stappen gehaald (nog geen ondergrens: zet minStappen in regressieset.json na een goede run)`);
    else if (stappen < route.minStappen) redenen.push(`${stappen} stappen gehaald < ${route.minStappen}`);
  }
  const eind = events.filter((e) => e && e.type === 'invarianten').pop();
  const gezien = new Map();
  for (const e of events) if (e && e.type === 'invariant') gezien.set(e.id, e);
  for (const v of (eind && eind.lijst) || []) if (!gezien.has(v.id)) gezien.set(v.id, v);
  const fouten = [...gezien.values()].filter((v) => v.ernst === 'fout'), waarschuwingen = [...gezien.values()].filter((v) => v.ernst !== 'fout');
  if (!eind || !(eind.checks > 0)) redenen.push('invarianten: de wacht heeft niets gekeurd' + (eind && eind.fout ? ` (${eind.fout})` : ''));
  if (fouten.length > (route.maxInvariantFouten ?? 0)) redenen.push(`invarianten: ${fouten.map((v) => v.id).join(', ')}`);
  if (waarschuwingen.length) meldingen.push(`invarianten, let op: ${waarschuwingen.map((v) => v.id).join(', ')}`);
  return { id: route.id, ok: redenen.length === 0, redenen, meldingen, missies: k.missies, exclusief: k.exclusief,
    getallen: { ...k.getallen, stappen, invariantChecks: eind ? eind.checks || 0 : 0, invariantFouten: fouten.length, invariantWaarschuwingen: waarschuwingen.length } };
}

export const regelVan = (k) => `${k.id}: ${regel(k).replace(/^spelbot-borging: /, '')}, stappen ${k.getallen.stappen}, invarianten ${k.getallen.invariantFouten} fout en ${k.getallen.invariantWaarschuwingen} let op (${k.getallen.invariantChecks} keer gekeurd)`;

export function rapportMarkdown(uitslagen) {
  const r = ['# Regressieset spelbot', '', `${uitslagen.filter((k) => k.ok).length} van ${uitslagen.length} routes ja.`, ''];
  for (const k of uitslagen) { r.push(`- ${regelVan(k)}`); for (const x of k.redenen) r.push(`  - NEE: ${x}`); for (const x of k.meldingen) r.push(`  - ${x}`); }
  return r.join('\n') + '\n';
}

const leesEvents = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : []);

export function keurMap(route, out) {
  const events = leesEvents(path.join(out, 'events.jsonl'));
  if (!events.length) return null;
  let result = {}, slots = null;
  try { result = JSON.parse(fs.readFileSync(path.join(out, 'result.json'), 'utf8')); } catch { /* run brak af */ }
  try { slots = JSON.parse(fs.readFileSync(path.join(out, 'slots.json'), 'utf8')); } catch { /* geen meting */ }
  const runLog = fs.existsSync(path.join(out, 'run.log')) ? fs.readFileSync(path.join(out, 'run.log'), 'utf8') : '';
  const k = keurRoute(route, { events, result, runLog, exclusief: slots ? slots.max <= 1 : true });
  fs.writeFileSync(path.join(out, 'regressie.json'), JSON.stringify({ ...k, route, datum: new Date().toISOString() }, null, 1));
  return k;
}

async function draai(route, out) {
  fs.mkdirSync(out, { recursive: true });
  const page = path.join(out, '_regressie.page.js');
  fs.writeFileSync(page, paginaVoor(route));
  for (const f of ['events.jsonl', 'result.json', 'slots.json', 'regressie.json']) fs.rmSync(path.join(out, f), { force: true });
  const env = { ...process.env, GDE_ELECTRON_FLAGS: process.env.GDE_ELECTRON_FLAGS || '--in-process-gpu' };
  const slots = { max: 0, metingen: 0 };
  const klok = setInterval(() => { slots.max = Math.max(slots.max, telSlots()); slots.metingen++; }, 5000);
  const logPad = fs.openSync(path.join(out, 'regressie-run.log'), 'w');
  const status = await new Promise((resolve) => {
    const p = spawn(process.execPath, botArgs(route, out, page), { cwd: ROOT, env, stdio: ['ignore', logPad, logPad], windowsHide: true });
    p.on('error', () => resolve(2));
    p.on('close', (c) => resolve(c ?? 2));
  });
  clearInterval(klok); fs.closeSync(logPad);
  fs.writeFileSync(path.join(out, 'slots.json'), JSON.stringify(slots));
  return status;
}

async function main(argv) {
  const opt = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const set = leesSet();
  const kies = opt('route') ? opt('route').split(',') : set.routes.map((r) => r.id);
  const routes = kies.map((id) => set.routes.find((r) => r.id === id));
  if (routes.some((r) => !r)) { console.error(`onbekende route; kies uit ${set.routes.map((r) => r.id).join(', ')}`); return 2; }
  if (argv.includes('--lijst')) { for (const r of routes) console.log(`${r.id}: ${r.titel}`); return 0; }
  const basis = path.resolve(opt('keur') || opt('out', path.join(ROOT, '.scr', 'regressie-bot')));
  const uitslagen = [];
  for (const route of routes) {
    const out = path.join(basis, route.id);
    if (!opt('keur')) { const status = await draai(route, out); if (!fs.existsSync(path.join(out, 'events.jsonl'))) { console.error(`${route.id}: geen events.jsonl (run.mjs exit ${status}); zie ${path.join(out, 'regressie-run.log')}`); return 2; } }
    const k = keurMap(route, out);
    if (!k) { console.error(`${route.id}: geen events.jsonl in ${out}`); return 2; }
    uitslagen.push(k);
    console.log(regelVan(k)); for (const x of [...k.redenen, ...k.meldingen].slice(0, 8)) console.log('  - ' + x);
  }
  fs.writeFileSync(path.join(basis, 'regressie.md'), rapportMarkdown(uitslagen));
  console.log(`uitvoer: ${basis}`);
  return uitslagen.every((k) => k.ok) ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e && e.stack || e); process.exit(2); });
