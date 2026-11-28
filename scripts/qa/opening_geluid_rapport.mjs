// HTML met de grafiek voor en na van het openingsnummer en de muziekbus in de openingsfilm (28-11), uit twee runs van opening_geluid_live.mjs.
//   node scripts/qa/opening_geluid_rapport.mjs --voor=<map> --na=<map> --out=<map>   (uitvoer: <out>/opening_geluid.html, niet in git)
import fs from 'node:fs';
import path from 'node:path';
const arg = (k) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : ''; };
const load = (d) => JSON.parse(fs.readFileSync(path.join(d, 'opening_geluid.json'), 'utf8')).results;
const runs = { voor: load(arg('voor')), na: load(arg('na')) };
const W = 1000, H = 150, LEFT = 40;
const db = (v, mx) => (v <= 0 || !mx ? -60 : Math.max(-60, 20 * Math.log10(v / mx)));
function chart(r, titel) {
  const S = r.samples, T = Math.max(...S.map((s) => s[0]));
  const X = (t) => LEFT + (t / T) * (W - LEFT), Y = (d) => 10 + ((0 - d) / 60) * (H - 20);
  const path_ = (get) => S.map((s, i) => `${i ? 'L' : 'M'}${X(s[0]).toFixed(1)},${Y(get(s)).toFixed(1)}`).join('');
  // stem/ondertitel als grijze balken
  let bars = '', start = null;
  for (const s of S) { const on = s[5] || s[6]; if (on && start == null) start = s[0]; if (!on && start != null) { bars += `<rect x="${X(start).toFixed(1)}" y="0" width="${(X(s[0]) - X(start)).toFixed(1)}" height="${H}" fill="#999" opacity=".25"/>`; start = null; } }
  const busMx = 0.85;
  return `<h3>${titel}</h3><svg width="${W}" height="${H}" style="background:#fff;border:1px solid #ccc">${bars}
  <line x1="${LEFT}" x2="${W}" y1="${Y(-30)}" y2="${Y(-30)}" stroke="#c33" stroke-dasharray="4"/><text x="2" y="${Y(-30) + 4}" font-size="10" fill="#c33">-30</text>
  <text x="2" y="${Y(0) + 4}" font-size="10">0 dB</text>
  <path d="${path_((s) => db(s[1], r.themeMax))}" fill="none" stroke="#06c" stroke-width="1.5"/>
  <path d="${path_((s) => db(s[2], busMx))}" fill="none" stroke="#2a2" stroke-width="1.5"/></svg>`;
}
const html = `<!doctype html><meta charset="utf-8"><title>Openingsfilm: geluid voor en na</title><body style="font:13px sans-serif">
<h2>Openingsfilm: het openingsnummer en de muziekbus (gemeten, niet beluisterd)</h2>
<p>Blauw: niveau van het openingsnummer (dB t.o.v. zijn eigen maximum). Groen: gain van de muziekbus (radio en scenarioloop, dB t.o.v. 0,85). Grijs: er klinkt een stem of er staat een ondertitel. Rode lijn: -30 dB.</p>
${chart(runs.voor, 'Voor (origin/main)')}${chart(runs.na, 'Na (deze branch)')}</body>`;
fs.mkdirSync(arg('out'), { recursive: true });
fs.writeFileSync(path.join(arg('out'), 'opening_geluid.html'), html);
console.log('geschreven', path.join(arg('out'), 'opening_geluid.html'));
