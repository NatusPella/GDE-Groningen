// Controlleraudit in een echte DOM (29-11): de echte menucode en de echte gamepad-laag in headless Chrome, zonder Electron en zonder nieuwe stage.
// Dient game/ van deze uitcheck op een poort >= 9150 en leent wereld, audio en modellen van een bestaande stage (GDE_STAGE_DIR).
//   node scripts/qa/controller_dom_audit.mjs [--json=<bestand>] [--scherm=<deel van id>] [--shots=<map>]
// Zonder Chrome of zonder stage: exitcode 2 (de test controller_dom_test.mjs slaat dan over en zegt dat eerlijk).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer, launchChrome, tmpProfile } from './chrome_page_harness.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const STAGE = process.env.GDE_STAGE_DIR || '';
const CHROME = process.env.CHROME_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
if (!STAGE || !fs.existsSync(path.join(STAGE, 'world')) || !fs.existsSync(CHROME)) { console.log('geen stage of geen Chrome: ' + STAGE); process.exit(2); }
const PORT = Number(arg('port', 9150)), DEBUG = Number(arg('debug', 9187));
const only = arg('scherm', '');
const shots = arg('shots', '');
if (shots) fs.mkdirSync(shots, { recursive: true });

const srv = await startServer({ port: PORT, stageDir: STAGE });
const prof = tmpProfile('gde-ctl');
const c = await launchChrome({ debugPort: DEBUG, profileDir: prof, url: `http://localhost:${PORT}/index.html?startkeuze=alleen` });
const page = fs.readFileSync(path.join(HERE, 'controller_dom_audit.page.js'), 'utf8');
const scenario = fs.readFileSync(path.join(HERE, 'controller_dom_audit.scenario.js'), 'utf8');
let uit;
try {
  for (let i = 0; i < 60; i++) { if (await c.evalJs('!!(window.__debug && window.__debug.world)').catch(() => false)) break; await new Promise((r) => setTimeout(r, 2000)); }
  await c.evalJs(`(async()=>{${page}})()`);
  await c.evalJs(`window.__only=${JSON.stringify(only)}; window.__shotsOn=${!!shots}; 0`);
  // het scenario meldt screenshots via een wachtrij; wij halen ze hier op
  const run = c.evalJs(`(async()=>{${scenario}})()`, 1400000);
  const poll = setInterval(async () => {
    try { const q = await c.evalJs('(window.__shotQ||[]).splice(0).join("|")'); for (const n of q.split('|').filter(Boolean)) await c.shot(path.join(shots, n + '.png')); } catch { /* volgende ronde */ }
  }, 400);
  let getoond = 0; let window_dbg = '';
  const voortgang = setInterval(async () => { try { const dbg = await c.evalJs('JSON.stringify(window.__audit.uit.debug||[]) + " | " + (window.__audit.uit.stap||"")'); if (dbg !== window_dbg) { window_dbg = dbg; console.log('  dbg ' + dbg); } const n = await c.evalJs('window.__audit.uit.schermen.length'); if (n > getoond) { console.log('  ...' + n + ' schermen klaar'); getoond = n; const j = arg('json', ''); if (j) fs.writeFileSync(j, await c.evalJs('JSON.stringify(window.__audit.uit)')); } } catch { /* volgende ronde */ } }, 5000);
  await run; clearInterval(poll); clearInterval(voortgang);
  uit = JSON.parse(await c.evalJs('JSON.stringify(window.__audit.uit)'));
} finally { await c.close(); srv.close(); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* profiel blijft */ } }
const j = arg('json', '');
if (j) fs.writeFileSync(j, JSON.stringify(uit, null, 1));
// de knoppen van de voettekst (button.m-hint, tabindex -1) zijn bewust buiten de D-pad: aanraak- en muisknoppen voor dezelfde acties die op
// de controller zelf op A, B, de bumpers en Start staan (S7, #1479). Ze tellen apart, zodat het totaal alleen echte missers telt.
const voet = (o) => o.startsWith('button.m-hint');
let mist = 0, bewust = 0;
for (const s of uit.schermen) {
  const m = (s.onbereikbaar || []).filter((o) => !voet(o)).length + (s.klikzonderfocus || []).length;
  bewust += (s.onbereikbaar || []).filter(voet).length;
  mist += m;
  console.log(`${s.fout ? 'FOUT ' : m ? 'MIST ' : 'ok   '}${s.id}: interactief ${s.interactief ?? '-'}, bereikbaar ${s.bereikbaar ?? '-'}${s.fout ? ' ' + s.fout : ''}`);
  for (const o of s.onbereikbaar || []) console.log('       onbereikbaar: ' + o);
  for (const o of s.klikzonderfocus || []) console.log('       klikdoel zonder focus: ' + o);
  for (const o of s.geenRing || []) console.log('       geen focusring: ' + o);
  for (const o of s.uitBeeld || []) console.log('       focus buiten beeld: ' + o);
  if ((s.kaartOpent || []).length) console.log('       kaart geopend door pijl op: ' + s.kaartOpent.join(' | '));
  if (s.diag) console.log('       diag: ' + JSON.stringify(s.diag));
  if (s.extra) console.log('       extra: ' + JSON.stringify(s.extra));
}
if (uit.debug) console.log('debug: ' + JSON.stringify(uit.debug, null, 1));
console.log(`totaal: ${uit.schermen.length} schermen, ${mist} onbereikbaar (plus ${bewust} voettekstknoppen, bewust buiten de D-pad: hun actie staat op de controller zelf)`);
process.exit(0);
