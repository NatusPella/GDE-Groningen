// Controllertest in een echte DOM (29-11): draait scripts/qa/controller_dom_audit.mjs (headless Chrome, echte menucode, echte gamepad-laag met een
// nagebootste Gamepad-API) en faalt zodra een interactieve optie in het hoofdmenu, het pauzemenu of een kaart die vanzelf opent
// niet met D-pad of linkerstick te bereiken is. Nieuwe uitzonderingen alleen met reden hieronder. Zonder Chrome of stage: overgeslagen (exit 0, met melding).
//   node scripts/controller_dom_test.mjs [--rapport=<json van een eerdere run>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// scherm-id (deel) | naam-deel van het element | reden. Leeg houden waar het kan: een onbereikbare optie is een gebrek.
const UITZONDERINGEN = [];

const rapportArg = process.argv.find((a) => a.startsWith('--rapport='));
let uit;
if (rapportArg) uit = JSON.parse(fs.readFileSync(rapportArg.slice(10), 'utf8'));
else {
  const out = path.join(os.tmpdir(), 'gde-controller-dom-' + process.pid + '.json');
  const r = spawnSync(process.execPath, [path.join(HERE, 'qa', 'controller_dom_audit.mjs'), '--json=' + out], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 1500000 });
  if (r.status === 2) { console.log('controller_dom_test: overgeslagen (geen Chrome of geen stage; zet GDE_STAGE_DIR en CHROME_EXE)'); process.exit(0); }
  if (!fs.existsSync(out)) { console.log('controller_dom_test: FOUT, geen rapport\n' + (r.stdout || '').slice(-1500) + (r.stderr || '').slice(-800)); process.exit(1); }
  uit = JSON.parse(fs.readFileSync(out, 'utf8')); fs.rmSync(out, { force: true });
}
let n = 0, fout = 0;
const ok = (c, m) => { n++; if (!c) { fout++; console.log('FOUT ' + m); } };
ok(uit.schermen.length >= 30, `de audit dekt minstens 30 schermen (${uit.schermen.length})`);
for (const s of uit.schermen) {
  ok(!s.fout, `${s.id}: scherm gemeten (${s.fout || ''})`);
  for (const o of [...(s.onbereikbaar || []), ...(s.klikzonderfocus || [])]) {
    const u = UITZONDERINGEN.find(([id, deel]) => s.id.includes(id) && o.includes(deel));
    ok(!!u, `${s.id}: onbereikbaar met D-pad/stick: ${o}`);
  }
}
for (const u of UITZONDERINGEN) ok(uit.schermen.some((s) => s.id.includes(u[0]) && [...(s.onbereikbaar || []), ...(s.klikzonderfocus || [])].some((o) => o.includes(u[1]))), `uitzondering verouderd: ${u[0]} ${u[1]}`);
if (fout) { console.log(`controller_dom_test: ${fout} van ${n} mislukt`); process.exit(1); }
console.log(`controller_dom_test: ${n} ok (${uit.schermen.length} schermen)`);
