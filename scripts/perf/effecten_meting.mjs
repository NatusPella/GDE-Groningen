// De gepaarde meting van dampkring, wolkenschaduw en boomwind (budget 0,5 ms samen; docs/VISUEEL-AAA-13-12.md, bevinding van de gate van 19-12).
// De uitzetters bestaan al (?perfoff=atmo | wolkschaduw | boomwind) en de tellers staan in window.__gdeEffecten() (atmosphere3d.js effectStand):
// dit script plant de ab.mjs-runs (aan naast uit, tegelijk, sides wisselen per ronde) en zet de uitvoer om in tabelregels. Het draait zelf GEEN Electron.
//   node scripts/perf/effecten_meting.mjs --plan [--route=a7] [--rondes=5] [--niveau=hoog]   -> de drie commando's voor de coördinator
//   node scripts/perf/effecten_meting.mjs --tabel --atmo=<ab-uitvoer> --wolkschaduw=<ab-uitvoer> --boomwind=<ab-uitvoer>   -> tabelregels + budgetoordeel
// Meten: exclusief Electron (geen andere Electron of zware taak ernaast), route a7 en een drukke route, High (en Middel voor wolkenschaduw).
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const EFFECTEN = [
  { naam: 'atmo', label: 'Dampkring', uit: 'perfoff=atmo' },
  { naam: 'wolkschaduw', label: 'Wolkenschaduw', uit: 'perfoff=wolkschaduw' },
  { naam: 'boomwind', label: 'Boomwind', uit: 'perfoff=boomwind' },
];
export const BUDGET_MS = 0.5;

// De ab.mjs-aanroep per effect: variant 'aan' is de standaard, 'uit' zet alleen dit ene effect uit.
export function planCommando(effect, { route = 'a7', rondes = 5, niveau = 'hoog' } = {}) {
  const e = EFFECTEN.find((x) => x.naam === effect);
  if (!e) throw new Error('onbekend effect: ' + effect);
  return `PRESET=--preset=quality:${niveau},shadows:true,drawDistance:heelver,resolution:1,autoResolution:false node scripts/perf/ab.mjs ${e.naam}-${niveau} ${rondes} ${route} "aan=" "uit=--url-flags=${e.uit}"`;
}

// Leest de uitvoer van ab.mjs: de regel "uit min aan: per ronde ..., mediaan X ms (Y%)" en de mcpu-medianen per variant. -> { aan, uit, verschil, pct, rondes } of null
export function leesAbUitvoer(tekst) {
  const t = String(tekst || '');
  const kop = /^aan\s+(\S+)\s+(\S+)/m.exec(t.slice(t.indexOf('variant')));
  const uitR = /^uit\s+(\S+)\s+(\S+)/m.exec(t.slice(t.indexOf('variant')));
  const diff = /^uit min aan: per ronde ([^;]*); mediaan (\S+) ms \((\S+)%\)/m.exec(t);
  if (!kop || !uitR || !diff) return null;
  const num = (x) => (x === '-' || x === 'null' ? null : Number(x));
  const rondes = diff[1].split(',').map((x) => parseFloat(x)).filter(Number.isFinite);
  return { aan: num(kop[1]), uit: num(uitR[1]), verschil: Number(diff[2]), pct: Number(diff[3]), rondes: rondes.length };
}

// Eén tabelregel zoals in VISUEEL-AAA-13-12.md: effect, niveau, ms zonder (uit), ms met (aan), verschil (aan minus uit; = -mediaan van "uit min aan")
export function tabelRegel(label, niveau, m) {
  if (!m || m.aan == null || m.uit == null) return `| ${label} | ${niveau} | niet gemeten | niet gemeten | |`;
  return `| ${label} | ${niveau} | ${m.uit.toFixed(2)} | ${m.aan.toFixed(2)} | ${(-m.verschil).toFixed(2)} ms (${m.rondes} rondes) |`;
}

// Het oordeel: samen het budget gehaald? Een effect zonder meting maakt het oordeel 'onbekend', nooit 'goed'.
export function oordeel(metingen, budget = BUDGET_MS) {
  const lijst = Object.values(metingen);
  if (!lijst.length || lijst.some((m) => !m || m.verschil == null || Number.isNaN(m.verschil))) return { staat: 'onbekend', totaal: null, tekst: 'nog niet alles gemeten: geen oordeel over het budget' };
  const totaal = lijst.reduce((s, m) => s + (-m.verschil), 0);
  return { staat: totaal <= budget ? 'binnen budget' : 'boven budget', totaal: Math.round(totaal * 100) / 100, tekst: `samen ${totaal.toFixed(2)} ms tegen een budget van ${budget} ms` + (totaal > budget ? ': zet wolkenschaduw alleen op Hoog of gebruik de goedkopere noise (texture-lookup)' : '') };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const arg = (k, d = '') => { const a = args.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  if (args.includes('--plan')) {
    const o = { route: arg('route', 'a7'), rondes: Number(arg('rondes', 5)), niveau: arg('niveau', 'hoog') };
    console.log('# Exclusief Electron: niets anders draaien. De variant uit zet alleen dit ene effect uit. Daarna --tabel.');
    for (const e of EFFECTEN) console.log(planCommando(e.naam, o) + ` > ${e.naam}.txt`);
  } else if (args.includes('--tabel')) {
    const m = {};
    for (const e of EFFECTEN) { const f = arg(e.naam); m[e.naam] = f && fs.existsSync(f) ? leesAbUitvoer(fs.readFileSync(f, 'utf8')) : null; console.log(tabelRegel(e.label, arg('niveau', 'Hoog'), m[e.naam])); }
    const o = oordeel(m);
    console.log(`\nOordeel: ${o.staat}, ${o.tekst}`);
    process.exit(o.staat === 'onbekend' ? 3 : o.staat === 'binnen budget' ? 0 : 1);
  } else { console.error('gebruik: --plan | --tabel --atmo=<f> --wolkschaduw=<f> --boomwind=<f>'); process.exit(2); }
}
