// Test voor het exporteren van een save buiten de desktop (#1610): Android deelt het bestand via het deelblad, de rest downloadt. Geen opslag.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { exportWeg, exporteerBestand } from '../game/js/saveexport.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
class Bestand { constructor(delen, naam, o) { this.delen = delen; this.name = naam; this.type = o.type; } }
const nep = (extra = {}, nav = {}) => {
  const log = { delen: [], klik: 0, links: [] };
  const a = { click() { log.klik++; }, remove() {} };
  const win = {
    File: Bestand, Blob: class {}, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14)', canShare: () => true, share: async (d) => { log.delen.push(d); }, ...nav },
    document: { createElement: () => a, body: { appendChild() {} } }, ...extra,
  };
  return { win, log, a };
};

ok(exportWeg(null) === 'link', 'geen window: gewone download');
ok(exportWeg(nep({ gdeDesktop: { saveTextFile() {} } }).win) === 'desktop', 'desktop schrijft via het hoofdproces');
ok(exportWeg(nep().win) === 'delen', 'Android met deelblad deelt het bestand');
ok(exportWeg(nep({}, { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome' }).win) === 'link', 'een gewone browser downloadt');
ok(exportWeg(nep({}, { share: undefined }).win) === 'link', 'Android zonder deelblad valt terug op download');

{ const { win, log } = nep(); const w = await exporteerBestand(win, 'spel.json', '{"a":1}');
  ok(w === 'delen' && log.delen.length === 1 && log.delen[0].files[0].name === 'spel.json' && log.klik === 0, 'Android: deelblad met bestand, geen download'); }
{ const { win, log } = nep({}, { share: async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; } });
  ok(await exporteerBestand(win, 's.json', '{}') === 'geannuleerd' && log.klik === 0, 'geannuleerd deelblad is geen fout en geen tweede download'); }
{ const { win, log } = nep({}, { share: async () => { throw new Error('kapot'); } });
  ok(await exporteerBestand(win, 's.json', '{}') === 'link' && log.klik === 1, 'een kapot deelblad valt terug op de download'); }
{ let kreeg = null; const { win } = nep({ gdeDesktop: { saveTextFile: (f, t) => { kreeg = [f, t]; } } });
  ok(await exporteerBestand(win, 's.json', 'T') === 'desktop' && kreeg[1] === 'T', 'desktop schrijft'); }
// de Android-app: de WebView heeft geen deelblad, dus de eigen plugin ("opslaan als")
const app = (exportText) => nep({ Capacitor: { Plugins: { SaveExport: { exportText } } } }, { share: undefined, canShare: undefined });
{ let kreeg = null; const { win, log } = app(async (d) => { kreeg = d; return { saved: true }; });
  ok(exportWeg(win) === 'app', 'de Android-app kiest opslaan als');
  ok(await exporteerBestand(win, 's.json', 'T') === 'app' && kreeg.filename === 's.json' && kreeg.text === 'T' && log.klik === 0, 'de plugin krijgt naam en tekst, geen download'); }
{ const { win, log } = app(async () => ({ saved: false }));
  ok(await exporteerBestand(win, 's.json', 'T') === 'geannuleerd' && log.klik === 0, 'gesloten venster meldt geen bestand'); }
{ const { win } = app(async () => { throw new Error('vol'); });
  await assert.rejects(exporteerBestand(win, 's.json', 'T')); n++; }
const lees = (p) => fs.readFileSync(new URL('../android/android/app/' + p, import.meta.url), 'utf8');
const java = 'src/main/java/nl/natuspella/gde/groningen/';
ok(lees(java + 'SaveExportPlugin.java').includes('@CapacitorPlugin(name = "SaveExport")') && /public void exportText\(/.test(lees(java + 'SaveExportPlugin.java')), 'de plugin heet zoals de spelcode hem aanroept');
const main = lees(java + 'MainActivity.java');
ok(main.indexOf('registerPlugin(SaveExportPlugin.class)') > 0 && main.indexOf('registerPlugin(SaveExportPlugin.class)') < main.indexOf('super.onCreate'), 'geregistreerd voor de brug start');
ok(lees('proguard-rules.pro').includes('SaveExportPlugin'), 'R8 laat de plugin staan');
const ui = fs.readFileSync(new URL('../game/js/saveslotsui.js', import.meta.url), 'utf8');
ok(ui.includes("from './saveexport.js'") && ui.includes('exporteerBestand(window, ex.filename'), 'het opslagmenu gebruikt de exportmodule');
console.log(`saveexport_test: ${n} controles in orde`);
