// Screenshots van HTML-pagina's met headless Chrome (eigen wegwerpprofiel in .scr/startkaarten/prof).
//   node schiet.mjs <uitmap> <bestand.html>[,..] [1920x1080,1280x720,390x844]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const uit = path.resolve(process.argv[2] || path.join(ROOT, '.scr', 'startkaarten', 'shots'));
const files = (process.argv[3] || '').split(',').filter(Boolean).map((f) => path.resolve(f));
const maten = (process.argv[4] || '1920x1080,1280x720,390x844').split(',');
const prof = path.join(ROOT, '.scr', 'startkaarten', 'prof');
fs.mkdirSync(uit, { recursive: true });
for (const f of files) for (const m of maten) {
  const [w, h] = m.split('x');
  let doel = f;
  if (Number(w) < 520) { // Chrome kent een minimumbreedte van het venster: een smal scherm gaat in een iframe van de juiste maat
    doel = path.join(prof, '..', 'wrap-' + path.basename(f));
    fs.writeFileSync(doel, '<!doctype html><body style="margin:0;background:#2a2a24"><iframe src="' + pathToFileURL(f).href + '" style="border:0;width:' + w + 'px;height:' + h + 'px"></iframe>');
  }
  const png = path.join(uit, `${m}-${path.basename(f, '.html')}.png`);
  const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', `--user-data-dir=${prof}`, `--window-size=${w},${h}`, '--force-device-scale-factor=1', '--hide-scrollbars', '--virtual-time-budget=3000', `--screenshot=${png}`, pathToFileURL(doel).href], { encoding: 'utf8', timeout: 60000 });
  if (r.status !== 0) console.log('fout', f, m, (r.stderr || '').slice(-160));
}
console.log('klaar', files.length * maten.length);
