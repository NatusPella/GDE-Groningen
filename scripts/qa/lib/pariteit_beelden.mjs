// Beelden voor de Mapillary-pariteit: een Mapillary-miniatuur (JPEG) wordt met het Windows-onderdeel System.Drawing naar PNG
// omgezet (node heeft geen JPEG-decoder en we voegen geen pakket toe); en gegenereerde testbeelden voor --droog en de test.
// Alles blijft buiten git (data/cache/mapillary-qa/beelden, .scr).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { decodePng, encodePng } from '../../lib/pngdiff.mjs';

// JPEG-bestanden -> PNG (zelfde naam, .png); een lijst paden. Alleen Windows (System.Drawing); elders: foutmelding met de uitleg.
export function jpegNaarPng(paden) {
  if (!paden.length) return [];
  if (process.platform !== 'win32') throw new Error('JPEG naar PNG gaat via System.Drawing (Windows); zet de miniaturen op een andere manier om of draai dit op Windows');
  const lijst = path.join(os.tmpdir(), 'gde-mly-jpg-' + process.pid + '.txt');
  fs.writeFileSync(lijst, paden.join('\n'));
  const ps = `Add-Type -AssemblyName System.Drawing; foreach ($f in Get-Content -LiteralPath '${lijst.replace(/'/g, "''")}') { try { $i = [System.Drawing.Image]::FromFile($f); $i.Save([System.IO.Path]::ChangeExtension($f, 'png'), [System.Drawing.Imaging.ImageFormat]::Png); $i.Dispose() } catch { Write-Output ('FOUT ' + $f) } }`;
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8', timeout: 10 * 60 * 1000 });
  fs.rmSync(lijst, { force: true });
  if (r.error) throw r.error;
  return paden.map((p) => p.replace(/\.[a-z]+$/i, '.png')).filter((p) => fs.existsSync(p));
}

export const leesPng = (file) => decodePng(fs.readFileSync(file));
export const schrijfPng = (file, img) => fs.writeFileSync(file, encodePng(img));

// Een gegenereerd testbeeld (w x h RGBA): lucht (bovenrand op `horizon`, met een gebouwenrand), een grijze weg in het midden onderin en
// groen of baksteen aan de zijkanten. Deterministisch; `variant` verschuift de kleuren voor een tweede, afwijkend beeld.
export function maakTestbeeld({ w = 320, h = 180, horizon = 0.35, wegBreed = 0.4, groen = true, lucht = [120, 170, 235], bakstenen = false, helder = 1 } = {}) {
  const data = Buffer.alloc(w * h * 4);
  const kleur = (x, y) => {
    const fy = y / h, fx = x / w;
    const rand = horizon + 0.06 * Math.sin(fx * 18) * (bakstenen ? 1 : 0.3);
    if (fy < rand) return lucht;
    const wegL = 0.5 - wegBreed * (0.3 + 0.7 * ((fy - horizon) / (1 - horizon))) / 2, wegR = 1 - wegL;
    if (fy > horizon + 0.15 && fx > wegL && fx < wegR) return [105, 105, 108];
    if (bakstenen) return [150, 70, 55];
    return groen ? [60, 130, 55] : [135, 135, 135];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = kleur(x, y), o = (y * w + x) * 4; data[o] = Math.min(255, c[0] * helder); data[o + 1] = Math.min(255, c[1] * helder); data[o + 2] = Math.min(255, c[2] * helder); data[o + 3] = 255; }
  return { w, h, data };
}
