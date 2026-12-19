// Kleurplaat van het gebouwprofiel per tijdperk (#1504, docs/GEBOUWEN-REALISME.md): voor de beeldcontrole later, zonder spel en zonder
// Electron. Per stijl en streek de gevel-, dak-, kozijn- en deurkleuren zoals buildingprofile.js ze kiest (een steekproef van 3000
// rijtjeshuizen op vaste plekken), met hun aandeel; daaronder per wijk de dakkleur van de luchtfoto tegenover het spel uit het rapport
// van gebouwrealisme_audit.mjs (--rapport, optioneel).
//   node scripts/world/gebouwrealisme_kleurplaat.mjs [--uit=docs/gebouwen-realisme/kleurplaat.html] [--rapport=data/cache/gebouwrealisme.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildingProfile } from '../../game/js/buildingprofile.js';
import { USE } from '../../game/js/buildingtype.js';
import { dsWereld } from '../../game/js/worldpalette.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d = '') => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const hex = (h) => '#' + h.toString(16).padStart(6, '0');
// de kleur zoals de wereld hem toont (de DS3-menging van worldpalette.js die elk gebouwmateriaal krijgt), als die een getal teruggeeft
const shown = (h) => dsWereld(h);

const STYLES = [['historisch', 1885], ['vooroorlogs', 1932], ['wederopbouw', 1958], ['jaren70', 1978], ['nieuwbouw', 2006]];
const REGIONS = [['stad', 2500, 1500], ['noord', 6000, -20000], ['oost', 28000, 5000], ['west', -14000, 4000]];
const KINDS = [['rijtjeshuis', { type: 'terrace', ug: USE.woon, vo: 1 }], ['portiekflat', { type: 'apartments', bk: 'portico', h: 4, ug: USE.woon, vo: 16 }], ['loods', { type: 'industrial', ug: USE.industrie, vo: 1 }], ['schuur', { type: 'farm_auxiliary' }]];

function sample(base, year, rx, ry) {
  const c = { wall: new Map(), roof: new Map(), frame: new Map(), door: new Map() };
  const N = 3000;
  for (let i = 0; i < N; i++) {
    const p = buildingProfile({ ...base, year, h: base.h || 2 }, rx + (i % 60) * 41, ry + Math.floor(i / 60) * 41);
    const add = (m, k, h) => { if (h === null || h === undefined) return; const key = k + '|' + h; m.set(key, (m.get(key) || 0) + 1); };
    add(c.wall, p.wall, p.wallHex); add(c.roof, p.roofColour, p.roofHex); add(c.frame, 'kozijn', p.frame); add(c.door, 'deur', p.door);
  }
  const list = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [name, h] = k.split('|'); return { name, hex: Number(h), share: n / N }; });
  return { wall: list(c.wall), roof: list(c.roof), frame: list(c.frame), door: list(c.door) };
}
const swatches = (list) => list.filter((s) => s.share >= 0.01).map((s) => `<span class="sw" title="${s.name} ${hex(s.hex)} (in beeld ${hex(shown(s.hex))})"><i style="background:${hex(shown(s.hex))}"></i>${s.name} ${Math.round(s.share * 100)} %</span>`).join('');

export function render(report = null) {
  let body = '';
  for (const [kind, base] of KINDS) {
    body += `<h2>${kind}</h2><table><tr><th>stijl</th><th>streek</th><th>gevel</th><th>dak</th><th>kozijn</th><th>deur</th></tr>`;
    for (const [style, year] of STYLES) for (const [reg, rx, ry] of kind === 'rijtjeshuis' ? REGIONS : REGIONS.slice(0, 1)) {
      const s = sample(base, year, rx, ry);
      body += `<tr><td>${style} (${year})</td><td>${reg}</td><td>${swatches(s.wall)}</td><td>${swatches(s.roof)}</td><td>${swatches(s.frame)}</td><td>${swatches(s.door)}</td></tr>`;
    }
    body += '</table>';
  }
  if (report && report.places) {
    body += '<h2>Dakkleur per wijk: luchtfoto tegenover het spel</h2><p>rood-bruin / donker-grijs / plat, in procent van de gemeten daken (gebouwrealisme_audit.mjs).</p><table><tr><th>wijk</th><th>daken</th><th>luchtfoto</th><th>spel nu</th><th>na herbouw</th><th>dakvorm nu / na</th></tr>';
    const cg = (o) => ['rood-bruin', 'donker-grijs', 'plat'].map((k) => Math.round((o || {})[k] || 0)).join(' / ');
    for (const p of report.places) body += `<tr><td>${p.name}</td><td>${p.colour.n}</td><td>${cg(p.colour.photo)}</td><td>${cg(p.colour.game)}</td><td>${cg(p.colour.after)}</td><td>${p.roof.agree} / ${p.roof.agreeAfter} %</td></tr>`;
    body += '</table>';
  }
  return `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Kleurplaat gebouwprofiel</title>
<style>body{font:14px system-ui,sans-serif;margin:24px;background:#f4f1ea;color:#222}table{border-collapse:collapse;margin:8px 0 24px}td,th{border:1px solid #ccc;padding:4px 6px;vertical-align:top;text-align:left}
.sw{display:inline-flex;align-items:center;gap:4px;margin:2px 8px 2px 0;font-size:12px}.sw i{display:inline-block;width:18px;height:18px;border:1px solid #0003;border-radius:3px}</style>
<h1>Kleurplaat gebouwprofiel (#1504)</h1>
<p>Gemaakt door <code>scripts/world/gebouwrealisme_kleurplaat.mjs</code> uit <code>game/js/buildingprofile.js</code>. De tinten zijn de bestaande kleuren van de gevelgenerator, getoond na de DS3-menging van de wereld (worldpalette.js). Altijd zomerlicht. De aandelen zijn een steekproef van 3000 panden per regel.</p>
${body}</html>`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rap = path.resolve(ROOT, arg('rapport', 'data/cache/gebouwrealisme.json'));
  const report = fs.existsSync(rap) ? JSON.parse(fs.readFileSync(rap, 'utf8')) : null;
  const out = path.resolve(ROOT, arg('uit', 'docs/gebouwen-realisme/kleurplaat.html'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, render(report));
  console.log(`kleurplaat: ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1e3).toFixed(0)} kB)${report ? ', met het auditrapport' : ''}`);
}
