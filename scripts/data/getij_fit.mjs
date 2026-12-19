// Ontwikkelscript (niet door het spel gebruikt): fit harmonische getijconstanten aan de astronomische
// waterhoogte van Rijkswaterstaat (Waterwebservices, ProcesType 'astronomisch', cm t.o.v. NAP, 10 minuten).
// Gebruik: node scripts/data/getij_fit.mjs <invoermap met <stationcode>.json> <uitvoer.json>
// De ruwe bestanden staan buiten git; alleen het compacte resultaat (game/data/getij_constanten.json) wordt gecommit.
// Zie docs/ECHTE-DATA-OMGEVING.md.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONSTITUENTS } from '../../game/js/getij_harmonisch.js';

const [dir, out] = process.argv.slice(2);
if (!dir || !out) { console.error('gebruik: getij_fit.mjs <map> <uit.json>'); process.exit(1); }

// Epoch: de eerste meting (CET, vaste +01:00 zoals de bron levert). Uren sinds de epoch.
const EPOCH_ISO = '2025-06-01T00:00:00+01:00';
const epochMs = Date.parse(EPOCH_ISO);

function solve(A, b) { // Gauss met pivot
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = s / A[i][i];
  }
  return x;
}

const result = { epoch: EPOCH_ISO, eenheid: 'm t.o.v. NAP', bron: 'Rijkswaterstaat Waterwebservices, astronomische waterhoogte (WATHTE, ProcesType astronomisch), juni 2025', stations: {} };
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  const code = f.replace(/\.json$/, '');
  let j;
  try { j = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch { continue; }
  const serie = (j.WaarnemingenLijst || []).find((w) => w.AquoMetadata.ProcesType === 'astronomisch') || (j.WaarnemingenLijst || [])[0];
  if (!serie) continue;
  const pts = serie.MetingenLijst.map((m) => [(Date.parse(m.Tijdstip) - epochMs) / 3.6e6, m.Meetwaarde.Waarde_Numeriek / 100]).filter((p) => Math.abs(p[1]) < 20);
  const names = Object.keys(CONSTITUENTS);
  const n = 1 + 2 * names.length;
  const A = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0);
  for (const [t, y] of pts) {
    const row = [1];
    for (const k of names) { const w = CONSTITUENTS[k] * Math.PI / 180 * t; row.push(Math.cos(w), Math.sin(w)); }
    for (let i = 0; i < n; i++) { b[i] += row[i] * y; for (let c = 0; c < n; c++) A[i][c] += row[i] * row[c]; }
  }
  const x = solve(A, b);
  let se = 0;
  const consts = {};
  names.forEach((k, i) => {
    const a = x[1 + 2 * i], s = x[2 + 2 * i];
    const amp = Math.hypot(a, s);
    let ph = Math.atan2(s, a) * 180 / Math.PI; if (ph < 0) ph += 360; // y = amp*cos(w t - ph)
    consts[k] = [Math.round(amp * 1000) / 1000, Math.round(ph * 10) / 10];
  });
  for (const [t, y] of pts) {
    let v = x[0];
    names.forEach((k, i) => { const w = CONSTITUENTS[k] * Math.PI / 180 * t; v += x[1 + 2 * i] * Math.cos(w) + x[2 + 2 * i] * Math.sin(w); });
    se += (v - y) ** 2;
  }
  result.stations[code] = { z0: Math.round(x[0] * 1000) / 1000, rms: Math.round(Math.sqrt(se / pts.length) * 1000) / 1000, n: pts.length, c: consts };
  console.log(code, 'z0', x[0].toFixed(3), 'rms', Math.sqrt(se / pts.length).toFixed(3), 'M2', consts.M2.join('@'));
}
writeFileSync(out, '// Gegenereerd door scripts/data/getij_fit.mjs: harmonische getijconstanten (amplitude m, fase graden) per station.\n// Bron: Rijkswaterstaat Waterwebservices, astronomische waterhoogte juni 2025 (docs/ECHTE-DATA-OMGEVING.md).\nexport const GETIJ_DATA = ' + JSON.stringify(result) + ';\n');
