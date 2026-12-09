// Controllertest in een echte DOM (29-11): draait scripts/qa/controller_dom_audit.mjs (headless Chrome, echte menucode, echte gamepad-laag met een
// nagebootste Gamepad-API) en faalt zodra een interactieve optie in het hoofdmenu, het pauzemenu of een kaart die vanzelf opent
// niet met D-pad of linkerstick te bereiken is. Nieuwe uitzonderingen alleen met reden hieronder. Zonder Chrome of stage: overgeslagen (exit 0, met melding).
//   node scripts/controller_dom_test.mjs [--rapport=<json van een eerdere run>] [--tabel]
// --tabel drukt per scherm het aantal bereikbare opties af (de tabel voor het rapport).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// scherm-id (deel) | naam-deel van het element | reden. Leeg houden waar het kan: een onbereikbare optie is een gebrek.
const UITZONDERINGEN = [
  ['pauze-', 'button.m-hint', 'voettekst van het menu: aanraakknoppen voor dezelfde acties die op de controller zelf op A, B, de bumpers en Start staan'],
  ['pauze-map', 'input "Zoek een plek', 'tekstveld: met het pad opent focus het schermtoetsenbord; de padroute naar het zoeken is de knop Toetsenbord voor de kaart (padmapnav.js)'],
  ['pauze-loopbaan', 'summary "Waarom Tammo?"', 'grenzen van de graafmeting: de uitklapper hangt aan een positie die van de schuifstand afhangt; met echte padtoetsen bereikbaar (Zet als doel omlaag, Eerste klus als doel omhoog; handmeting 29-11)'],
];

const rapportArg = process.argv.find((a) => a.startsWith('--rapport='));
const tabel = process.argv.includes('--tabel');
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
const mist = (s) => [...(s.onbereikbaar || []), ...(s.klikzonderfocus || [])];
const uitzondering = (s, o) => UITZONDERINGEN.find(([id, deel]) => s.id.includes(id) && o.includes(deel));
ok(uit.schermen.length >= 30, `de audit dekt minstens 30 schermen (${uit.schermen.length})`);
for (const s of uit.schermen) {
  ok(!s.fout, `${s.id}: scherm gemeten (${s.fout || ''})`);
  for (const o of mist(s)) ok(!!uitzondering(s, o), `${s.id}: onbereikbaar met D-pad/stick: ${o}`);
  // een pijl op een tab bladert alleen: hij opent geen kaart (Spel > Samen spelen opende de naamkaart; S7, #1479)
  ok(!(s.kaartOpent || []).length, `${s.id}: een pijl opende een kaart: ${(s.kaartOpent || []).join(' | ')}`);
}
for (const u of UITZONDERINGEN) ok(uit.schermen.some((s) => s.id.includes(u[0]) && mist(s).some((o) => o.includes(u[1]))), `uitzondering verouderd: ${u[0]} ${u[1]}`);
if (tabel) {
  console.log('scherm | interactief | bereikbaar | onbereikbaar (na uitzonderingen)');
  for (const s of uit.schermen) { const echt = mist(s).filter((o) => !uitzondering(s, o)).length; console.log(`${s.id} | ${s.interactief ?? '-'} | ${s.bereikbaar ?? '-'} | ${s.fout ? 'FOUT' : echt}`); }
}
if (fout) { console.log(`controller_dom_test: ${fout} van ${n} mislukt`); process.exit(1); }
console.log(`controller_dom_test: ${n} ok (${uit.schermen.length} schermen)`);
