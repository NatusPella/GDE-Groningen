// Doorloop: de analyse en het rapport van een run van de testbank-suite `doorloop` (host of dedicated server + 2 of meer gasten, elk met de spelbot of
// meelopend, elk met een eigen tijdlijn en eigen beelden op één gedeelde wandklok). Draaiboek: docs/ELECTRON-RONDE-19-12.md, onderdeel (g).
//   node scripts/qa/doorloop.mjs --run=<testbank-uitvoermap> [--uit=<map>] [--geen-video] [--comprimeer] [--interval=30] [--vast=120] [--beeld-stap=1]
//   node scripts/qa/doorloop.mjs --samenvatting=<map met runs> [--uit=<map>]      één index.html en één issues.json over meerdere runs
// Per run (in <uit>, standaard de runmap zelf): tijdlijn.jsonl (één regel per gebeurtenis, alle instanties, gedeelde klok), analyse.json, issues.json,
// rapport.html (zij-aan-zij-raster per tijdstip met schuifbalk, problemen met tijdstempel-links, per instantie beelden en video, wie-zag-wat-matrix)
// en video-<instantie>.mp4 (een tijdraffer van de periodieke beelden, met ffmpeg; zonder ffmpeg blijft de PNG-reeks en dient het raster als video).
// Exit 0 zonder problemen van ernst hoog, 1 met, 2 verkeerd gebruik. De analyse is data: leesOpties/analyseer staan in doorloop_lib.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bouwTijdlijn, analyseer, beeldProblemen, maakIssues, leesEvents, tijdTekst, STANDAARD } from './doorloop_lib.mjs';
import { decodePng, analyseImage, signature } from '../lib/pngcheck.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (a, k, d) => { const x = a.find((v) => v.startsWith(`--${k}=`)); return x ? x.slice(k.length + 3) : d; };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

// De instanties van een testbank-run: elke submap met een events.jsonl. instantie.json geeft de start op de gedeelde klok (epoch-ms).
export function leesRun(runDir) {
  const uit = [];
  for (const e of fs.readdirSync(runDir, { withFileTypes: true })) {
    if (!e.isDirectory() || !fs.existsSync(path.join(runDir, e.name, 'events.jsonl'))) continue;
    const dir = path.join(runDir, e.name);
    let inst = {}; try { inst = JSON.parse(fs.readFileSync(path.join(dir, 'instantie.json'), 'utf8')); } catch { /* geen instantie.json */ }
    const events = leesEvents(fs.readFileSync(path.join(dir, 'events.jsonl'), 'utf8'));
    const start = events.find((x) => x.type === 'dl-start');
    uit.push({ naam: e.name, dir, startEpochMs: Number.isFinite(inst.startEpochMs) ? inst.startEpochMs : (start && start.epoch) || (events.find((x) => Number.isFinite(x.wall)) || {}).wall,
      rol: (start && start.rol === 'bot' && e.name === 'host') ? 'host' : (e.name === 'host' ? 'host' : (inst.rol || (start && start.rol) || null)), spelrol: start && start.rol, groep: start ? start.groep : null, interval: start && start.interval || 30, venster: inst.venster || null, events });
  }
  return uit.sort((a, b) => (a.naam === 'host' ? -1 : b.naam === 'host' ? 1 : a.naam.localeCompare(b.naam)));
}

// beelden van een instantie: naam -> bestand (png of jpg) en de tijd uit de tijdlijn
export function beeldBestanden(inst, rijen) {
  const bestanden = fs.readdirSync(inst.dir).filter((f) => /^shots-dl-.*\.(png|jpe?g)$/i.test(f));
  const tijden = new Map();
  for (const r of rijen) if (r.instantie === inst.naam) { if (r.soort === 'beeld') tijden.set(r.naam, r); else if (r.soort === 'tik' && r.beeld) tijden.set(r.beeld, { ...r, kind: 'periodiek' }); }
  return bestanden.map((f) => { const naam = f.replace(/^shots-/, '').replace(/\.[a-z]+$/i, ''); const r = tijden.get(naam); return { naam, bestand: f, ms: r ? r.ms : null, tijd: r ? r.tijd : null, soort: naam.startsWith('dl-p') ? 'periodiek' : 'gebeurtenis', kind: r && r.kind }; })
    .filter((f) => f.ms != null).sort((a, b) => a.ms - b.ms);
}

function analyseBeelden(inst, frames, rijen, stap) {
  const tikken = rijen.filter((r) => r.instantie === inst.naam && r.soort === 'tik');
  const uit = [];
  const periodiek = frames.filter((f) => f.soort === 'periodiek' && /\.png$/i.test(f.bestand));
  const s = Math.max(stap, Math.ceil(periodiek.length / 1500)); // hooguit ~1500 beelden per instantie decoderen
  for (let i = 0; i < periodiek.length; i += s) {
    const f = periodiek[i];
    try { const img = decodePng(fs.readFileSync(path.join(inst.dir, f.bestand))); const an = analyseImage(img); const tik = tikken.find((t) => t.beeld === f.naam) || {}; uit.push({ naam: f.naam, tijd: f.tijd, verdict: an.verdict, sig: signature(img), positie: tik.positie, blok: tik.blok }); } catch { /* onleesbaar beeld */ }
  }
  return uit;
}

export function maakVideo(inst, fps = 2) {
  const reeks = fs.readdirSync(inst.dir).filter((f) => /^shots-dl-p\d{4}\.png$/.test(f)).length;
  if (reeks < 2) return { ok: false, reden: 'minder dan twee periodieke beelden' };
  const uit = path.join(inst.dir, 'video.mp4');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(inst.dir, 'shots-dl-p%04d.png'), '-vf', 'scale=-2:540', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'veryfast', uit], { encoding: 'utf8', timeout: 20 * 60e3 });
  if (r.error || r.status !== 0) return { ok: false, reden: r.error ? 'ffmpeg niet beschikbaar: ' + r.error.code : String(r.stderr || '').slice(0, 200) };
  return { ok: true, pad: uit };
}

// PNG -> JPEG (q 4, ca. een tiende van de grootte) en het origineel weg; alleen na de analyse en de video
export function comprimeer(inst) {
  let n = 0, voor = 0, na = 0;
  for (const f of fs.readdirSync(inst.dir).filter((x) => /^shots-dl-.*\.png$/i.test(x))) {
    const p = path.join(inst.dir, f), j = p.replace(/\.png$/i, '.jpg');
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', p, '-q:v', '4', j], { timeout: 60e3 });
    if (r.status !== 0 || !fs.existsSync(j)) continue;
    voor += fs.statSync(p).size; na += fs.statSync(j).size; fs.unlinkSync(p); n++;
  }
  return { n, voorMB: Math.round(voor / 1e5) / 10, naMB: Math.round(na / 1e5) / 10 };
}

export function rapportHtml({ run, instanties, tijdlijn, analyse, frames, videos, interval }) {
  const duur = Math.ceil(analyse.duurS || 0);
  const kolommen = instanties.filter((i) => frames[i.naam] && frames[i.naam].length);
  const data = {
    duur, interval, namen: kolommen.map((i) => i.naam),
    frames: Object.fromEntries(kolommen.map((i) => [i.naam, frames[i.naam].map((f) => [Math.round(f.ms / 1000), `${i.naam}/${f.bestand}`, f.soort === 'periodiek' ? 0 : 1])])),
    events: tijdlijn.rijen.filter((r) => r.soort === 'gebeurtenis' || (r.soort === 'console' && r.level === 'error') || r.soort === 'botvast' || r.soort === 'server').slice(0, 6000).map((r) => [Math.round(r.tijd), r.instantie, r.gebeurtenis || r.msg || r.kind, r.beeld || null]),
  };
  const beeldLink = (p) => { const f = p.beeld && (data.frames[p.instantie] || []).find((x) => x[1].includes('shots-' + p.beeld + '.')); return f ? `<a href="${esc(f[1])}">${esc(p.beeld)}</a>` : ''; };
  const link = (p) => `<a href="#t=${Math.round(p.tijd)}" onclick="gaNaar(${Math.round(p.tijd)})">${tijdTekst(p.tijd)}</a>`;
  const probRijen = analyse.problemen.map((p) => `<tr class="e-${p.ernst}"><td>${p.id}</td><td>${esc(p.ernst)}</td><td>${esc(p.soort)}</td><td>${esc(p.instantie)}</td><td>${link(p)}</td><td>${esc(p.titel)}<br><small>${esc(p.tekst)}</small></td><td>${beeldLink(p)}</td></tr>`).join('');
  const inst = analyse.perInstantie;
  const instRijen = Object.entries(inst).map(([n, v]) => `<tr><td>${esc(n)}</td><td>${esc(v.rol || '')}/${esc(v.groep || '')}</td><td>${v.tikken}</td><td>${v.gemFps ?? ''}</td><td>${v.minFps ?? ''}</td><td>${v.fouten}</td><td>${v.waarschuwingen}</td><td>${v.einde ? 'ja' : 'NEE'}</td><td>${videos[n] && videos[n].ok ? `<a href="${esc(n)}/video.mp4">video</a>` : esc((videos[n] && videos[n].reden) || 'geen video')}</td></tr>`).join('');
  const namenKop = ['', ...Object.keys(inst)];
  const matrixScenes = analyse.matrix.cutscenes.map((m) => `<tr><td>${esc(m.stap)}</td><td>${link(m)}</td>${Object.keys(inst).map((n) => `<td class="${m.per[n] ? 'ja' : 'nee'}">${m.per[n] ? tijdTekst(m.per[n]) : '-'}</td>`).join('')}</tr>`).join('');
  const matrixStap = Object.entries(analyse.matrix.stappen).map(([s, per]) => `<tr><td>${esc(s)}</td>${Object.keys(inst).map((n) => `<td class="${per[n] != null ? 'ja' : 'nee'}">${per[n] != null ? tijdTekst(per[n]) : '-'}</td>`).join('')}</tr>`).join('');
  const matrixMis = Object.entries(analyse.matrix.missies).map(([s, per]) => `<tr><td>${esc(s)}</td>${Object.keys(inst).map((n) => `<td class="${per[n] != null ? 'ja' : 'nee'}">${per[n] != null ? tijdTekst(per[n]) : '-'}</td>`).join('')}</tr>`).join('');
  const kop = (rijen) => `<tr><th>stap</th>${namenKop.slice(1).map((n) => `<th>${esc(n)}</th>`).join('')}</tr>${rijen}`;
  return `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Doorloop ${esc(run)}</title>
<style>body{font:14px system-ui;margin:12px;background:#14161a;color:#e8e8e8}a{color:#8cf}h1,h2{margin:.6em 0 .3em}table{border-collapse:collapse;margin:6px 0}td,th{border:1px solid #333;padding:3px 7px;vertical-align:top}small{color:#aaa}
.e-hoog td:nth-child(2){background:#7a1d1d}.e-midden td:nth-child(2){background:#7a5a1d}.e-laag td:nth-child(2){background:#3a3f4a}.ja{background:#1d4d2a}.nee{background:#4d1d1d}
#raster{display:grid;gap:6px}#raster figure{margin:0;background:#000}#raster img{width:100%;display:block}#raster figcaption{font-size:12px;padding:2px 4px}
#balk{position:sticky;top:0;background:#14161a;padding:6px 0;z-index:3}#balk input[type=range]{width:70%}#ev{max-height:160px;overflow:auto;font-size:12px;background:#0d0f12;padding:4px}</style>
<h1>Doorloop ${esc(run)}</h1>
<p>${analyse.problemen.length} problemen (${analyse.problemen.filter((p) => p.ernst === 'hoog').length} hoog), duur ${tijdTekst(analyse.duurS)}, ${kolommen.length} instanties met beelden. De tijd is voor alle instanties dezelfde klok (epoch-ms van de start per instantie in tijdlijn.jsonl).</p>
<div id="balk"><button onclick="speel()" id="knop">speel</button> <input id="schuif" type="range" min="0" max="${duur}" value="0" step="1" oninput="toon(+this.value)"> <b id="tijd">0:00</b>
 <label>stap <select id="stap"><option>${interval}</option><option>10</option><option>60</option><option>300</option></select> s</label></div>
<div id="raster" style="grid-template-columns:repeat(${Math.max(1, Math.min(4, kolommen.length))},1fr)"></div>
<div id="ev"></div>
<h2>Gevonden problemen</h2><table><tr><th>id</th><th>ernst</th><th>soort</th><th>instantie</th><th>tijd</th><th>wat</th><th>beeld</th></tr>${probRijen || '<tr><td colspan=7>geen</td></tr>'}</table>
<h2>Per instantie</h2><table><tr><th>instantie</th><th>rol/groep</th><th>tikken</th><th>gem. fps</th><th>min. fps</th><th>fouten</th><th>waarschuwingen</th><th>einde</th><th>video</th></tr>${instRijen}</table>
<h2>Wie zag welke cutscene</h2><table><tr><th>stap</th><th>tijd</th>${namenKop.slice(1).map((n) => `<th>${esc(n)}</th>`).join('')}</tr>${matrixScenes}</table>
<h2>Wie bereikte welke verhaalstap</h2><table>${kop(matrixStap)}</table>
<h2>Wie startte welke missie</h2><table>${kop(matrixMis)}</table>
<script>
const D=${json(data)};
const sel=(n,t)=>{const l=D.frames[n]||[];let b=null;for(const f of l){if(f[0]>t)break;b=f}return b};
const raster=document.getElementById('raster');
function toon(t){document.getElementById('tijd').textContent=Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');document.getElementById('schuif').value=t;
 raster.innerHTML=D.namen.map(n=>{const f=sel(n,t);return '<figure><figcaption>'+n+(f?' ('+(t-f[0])+' s oud'+(f[2]?', gebeurtenis':'')+')':' (nog geen beeld)')+'</figcaption>'+(f?'<img loading="lazy" src="'+f[1]+'">':'')+'</figure>'}).join('');
 document.getElementById('ev').innerHTML=D.events.filter(e=>e[0]>=t-D.interval&&e[0]<=t+D.interval).map(e=>'<div><a href="#t='+e[0]+'" onclick="gaNaar('+e[0]+')">'+Math.floor(e[0]/60)+':'+String(e[0]%60).padStart(2,'0')+'</a> <b>'+e[1]+'</b> '+String(e[2]).replace(/</g,'&lt;')+'</div>').join('')}
function gaNaar(t){toon(t);window.scrollTo(0,0)}
let spelen=null;function speel(){if(spelen){clearInterval(spelen);spelen=null;document.getElementById('knop').textContent='speel';return}document.getElementById('knop').textContent='stop';spelen=setInterval(()=>{const s=+document.getElementById('stap').value;const t=+document.getElementById('schuif').value+s;if(t>D.duur){speel();return}toon(t)},700)}
const m=/t=(\\d+)/.exec(location.hash);toon(m?+m[1]:0);
</script></html>`;
}

export function verwerkRun(runDir, o = {}) {
  const uit = path.resolve(o.uit || runDir);
  fs.mkdirSync(uit, { recursive: true });
  const instanties = leesRun(runDir);
  const run = path.basename(path.resolve(runDir));
  const tijdlijn = bouwTijdlijn(instanties);
  const analyse = analyseer(tijdlijn, instanties, { vastS: o.vastS, ...(o.opties || {}) });
  // beelden: tijden uit de tijdlijn, zwarte en bevroren beelden uit de pixels
  const frames = {}, beeldFrames = {};
  for (const i of instanties) { frames[i.naam] = beeldBestanden(i, tijdlijn.rijen); beeldFrames[i.naam] = analyseBeelden(i, frames[i.naam], tijdlijn.rijen, o.beeldStap || 1); }
  const bp = beeldProblemen(beeldFrames);
  analyse.problemen.push(...bp);
  analyse.problemen.sort((a, b) => ({ hoog: 0, midden: 1, laag: 2 }[a.ernst] - { hoog: 0, midden: 1, laag: 2 }[b.ernst]) || a.tijd - b.tijd);
  analyse.problemen.forEach((p, k) => { p.id = 'P' + String(k + 1).padStart(3, '0'); });
  const videos = {};
  if (!o.geenVideo) for (const i of instanties) if (frames[i.naam].some((f) => f.soort === 'periodiek')) videos[i.naam] = maakVideo(i);
  let compressie = null;
  if (o.comprimeer) { compressie = {}; for (const i of instanties) { compressie[i.naam] = comprimeer(i); frames[i.naam] = beeldBestanden(i, tijdlijn.rijen); } }
  fs.writeFileSync(path.join(uit, 'tijdlijn.jsonl'), tijdlijn.rijen.map((r) => JSON.stringify({ t0: tijdlijn.t0, ...r, blok: undefined, anderen: undefined, detail: undefined })).join('\n') + '\n');
  fs.writeFileSync(path.join(uit, 'analyse.json'), JSON.stringify({ run, duurS: analyse.duurS, perInstantie: analyse.perInstantie, matrix: analyse.matrix, problemen: analyse.problemen, compressie, videos }, null, 1));
  const issues = maakIssues(analyse.problemen, { run });
  fs.writeFileSync(path.join(uit, 'issues.json'), JSON.stringify(issues, null, 1));
  const interval = (instanties.find((i) => i.interval) || {}).interval || 30;
  fs.writeFileSync(path.join(uit, 'rapport.html'), rapportHtml({ run, instanties, tijdlijn, analyse, frames, videos, interval }));
  return { uit, run, instanties: instanties.map((i) => i.naam), problemen: analyse.problemen, hoog: analyse.problemen.filter((p) => p.ernst === 'hoog').length, issues: issues.length };
}

// Meerdere runs achter elkaar (andere zaden, andere groepsindeling): één index.html en één issues.json
export function samenvatting(mappen, uit) {
  fs.mkdirSync(uit, { recursive: true });
  const rijen = [], issues = [];
  for (const d of mappen) {
    const p = path.join(d, 'analyse.json'); if (!fs.existsSync(p)) continue;
    const a = JSON.parse(fs.readFileSync(p, 'utf8')); const naam = path.basename(d);
    const rel = path.relative(uit, d).split(path.sep).join('/');
    rijen.push(`<tr><td><a href="${esc(rel)}/rapport.html">${esc(naam)}</a></td><td>${tijdTekst(a.duurS)}</td><td>${a.problemen.filter((x) => x.ernst === 'hoog').length}</td><td>${a.problemen.length}</td><td>${Object.keys(a.perInstantie).join(', ')}</td></tr>`);
    const i = path.join(d, 'issues.json'); if (fs.existsSync(i)) for (const x of JSON.parse(fs.readFileSync(i, 'utf8'))) issues.push({ ...x, run: naam, rapport: `${rel}/rapport.html#t=${x.repro.seconden}` });
  }
  fs.writeFileSync(path.join(uit, 'issues.json'), JSON.stringify(issues, null, 1));
  fs.writeFileSync(path.join(uit, 'index.html'), `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Doorloop: alle runs</title><style>body{font:14px system-ui;margin:16px;background:#14161a;color:#e8e8e8}a{color:#8cf}td,th{border:1px solid #333;padding:4px 8px}table{border-collapse:collapse}</style><h1>Doorloop: alle runs</h1><table><tr><th>run</th><th>duur</th><th>hoog</th><th>problemen</th><th>instanties</th></tr>${rijen.join('')}</table><p>${issues.length} issues in issues.json.</p></html>`);
  return { runs: rijen.length, issues: issues.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  if (arg(a, 'samenvatting', '')) {
    const root = path.resolve(arg(a, 'samenvatting', ''));
    const mappen = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(root, e.name));
    console.log(JSON.stringify(samenvatting(mappen, path.resolve(arg(a, 'uit', root)))));
  } else if (arg(a, 'run', '')) {
    const r = verwerkRun(path.resolve(arg(a, 'run', '')), { uit: arg(a, 'uit', ''), geenVideo: a.includes('--geen-video'), comprimeer: a.includes('--comprimeer'), vastS: Number(arg(a, 'vast', STANDAARD.vastS)), opties: { voortgangPerSpeler: a.includes('--per-speler') || /(^|[\\/])run-samen-/.test(path.resolve(arg(a, 'run', ''))) }, beeldStap: Number(arg(a, 'beeld-stap', 1)) });
    console.log(`doorloop ${r.run}: ${r.instanties.join(', ')}; ${r.problemen.length} problemen (${r.hoog} hoog); ${r.issues} issues; ${path.join(r.uit, 'rapport.html')}`);
    process.exit(r.hoog ? 1 : 0);
  } else { console.error('gebruik: --run=<testbank-uitvoer> [--uit=<map>] of --samenvatting=<map met runs>'); process.exit(2); }
}
