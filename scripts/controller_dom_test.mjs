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
  ['pauze-map', 'button.ds-z-toptab', 'op de kaart pant het D-pad; de tabs zitten op LB en RB (kaartKnoppen hieronder bewijst het)'],
  ['pauze-map', 'button.m-bp.pm-go', 'op de kaart: Start sluit het menu (kaartKnoppen)'],
  ['pauze-map', 'button.m-bg.pm-findbtn', 'op de kaart: Y opent het zoeken (kaartKnoppen)'],
  ['pauze-loopbaan', 'button.m-bp.lb-hoofd', 'het detail hoort bij het gekozen vak en wisselt mee met de focus; met echte knopdrukken bereikbaar (scripts/ui/menu_v2_pad_scenes.js, 23-12)'],
  ['pauze-loopbaan', 'summary.ds-z-link "Eisen', 'zelfde reden: het detail wisselt mee met het gekozen vak'],
  ['pauze-spullen', 'button.m-bp "Naar ', 'A op de kaart gaat naar deze knop (pausemenu.js); de graaf volgt alleen de pijlen'],
  ['pauze-settings-online', 'button.osk-knop', 'dubbel: A op het naamveld ernaast opent hetzelfde schermtoetsenbord'],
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
// a card in front of the menu leaves 0 options to measure, and 0 unreachable says nothing then
const gemeten = uit.schermen.filter((s) => s.interactief > 0 && s.id.startsWith('pauze-'));
ok(gemeten.length >= 25, `minstens 25 pauzeschermen met knoppen gemeten (${gemeten.length})`);
for (const s of uit.schermen) {
  ok(!s.fout, `${s.id}: scherm gemeten (${s.fout || ''})`);
  for (const o of mist(s)) ok(!!uitzondering(s, o), `${s.id}: onbereikbaar met D-pad/stick: ${o}`);
  // een pijl op een tab bladert alleen: hij opent geen kaart (Spel > Samen spelen opende de naamkaart; S7, #1479)
  ok(!(s.kaartOpent || []).length, `${s.id}: een pijl opende een kaart: ${(s.kaartOpent || []).join(' | ')}`);
}
const kk = uit.kaartKnoppen || {};
ok(kk.van && kk.naar && kk.van !== kk.naar, `op de kaart wisselt RB van tab (${kk.van} -> ${kk.naar})`);
ok(kk.zoekt, 'op de kaart opent Y het zoeken');
ok(kk.dicht, 'op de kaart sluit Start het menu');
for (const u of UITZONDERINGEN) ok(uit.schermen.some((s) => s.id.includes(u[0]) && mist(s).some((o) => o.includes(u[1]))), `uitzondering verouderd: ${u[0]} ${u[1]}`);
if (tabel) {
  console.log('scherm | interactief | bereikbaar | onbereikbaar (na uitzonderingen)');
  for (const s of uit.schermen) { const echt = mist(s).filter((o) => !uitzondering(s, o)).length; console.log(`${s.id} | ${s.interactief ?? '-'} | ${s.bereikbaar ?? '-'} | ${s.fout ? 'FOUT' : echt}`); }
}
if (fout) { console.log(`controller_dom_test: ${fout} van ${n} mislukt`); process.exit(1); }
console.log(`controller_dom_test: ${n} ok (${uit.schermen.length} schermen)`);
