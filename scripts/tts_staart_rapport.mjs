// Maakt de luisterpagina .scr/tts-ruis/index.html (niet in git) uit de metingen van voor en na de reparatie.
//   node scripts/tts_staart_rapport.mjs [--voor=.scr/tts-ruis/voor.json] [--na=.scr/tts-ruis/na.json] [--n=60]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const voor = JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('voor', '.scr/tts-ruis/voor.json')), 'utf8'));
const naPad = path.resolve(ROOT, arg('na', '.scr/tts-ruis/na.json'));
const na = fs.existsSync(naPad) ? JSON.parse(fs.readFileSync(naPad, 'utf8')) : [];
const naBy = new Map(na.map((c) => [c.bank + '/' + c.src, c]));
const N = +arg('n', 60);

const per = {};
for (const c of voor) { const p = (per[c.speaker] ??= { n: 0, slecht: 0, na: 0 }); p.n++; if (c.score > 0) p.slecht++; const m = naBy.get(c.bank + '/' + c.src); if (m && m.score > 0) p.na++; }
const rows = Object.entries(per).sort((a, b) => b[1].n - a[1].n).slice(0, 14);
const worst = voor.filter((c) => c.score > 0).slice(0, N).map((c) => ({ id: `${c.bank}/${c.src}`, speaker: c.speaker, score: c.score, redenen: c.redenen, dur: c.dur, voor: c.env, envStart: c.envStart, na: (naBy.get(c.bank + '/' + c.src) || {}).env || null, naDur: (naBy.get(c.bank + '/' + c.src) || {}).dur || null }));
const html = `<!doctype html><meta charset="utf-8"><title>TTS-ruis aan het einde (29-11)</title>
<style>body{font:14px system-ui;margin:20px;max-width:1100px;background:#fafafa}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:3px 8px;text-align:right}td:first-child,th:first-child{text-align:left}
.c{display:inline-block;margin:6px 10px 6px 0;padding:6px;background:#fff;border:1px solid #ddd;width:500px;vertical-align:top}.c small{display:block;color:#555}canvas{display:block;background:#fff}</style>
<h1>TTS-ruis aan het einde van clips</h1>
<p><b>Eerlijk gezegd: niets is beluisterd.</b> Dit is gemeten met ffmpeg en een eigen analyse (niveau per 10 ms, spectrum, klik). Een ruisplateau is een benadering: het is stilte-met-ruis na het laatste woord, op ca. -40 tot -50 dBFS (20 tot 28 dB onder de spraak), dat abrupt in digitale stilte valt. Of het hoorbaar hinderlijk is, weet alleen een luisteraar.</p>
<h2>Per spreker (top 14 naar aantal clips)</h2>
<table><tr><th>spreker</th><th>clips</th><th>verdacht voor</th><th>%</th><th>verdacht na</th></tr>
${rows.map(([s, p]) => `<tr><td>${s}</td><td>${p.n}</td><td>${p.slecht}</td><td>${(100 * p.slecht / p.n).toFixed(0)}</td><td>${na.length ? p.na : '-'}</td></tr>`).join('')}</table>
<h2>De ${worst.length} ergste clips: niveau (dBFS) van de laatste 600 ms, 10 ms per staaf</h2>
<p>Grijs = voor, groen = na de reparatie (rood = waar het ruisplateau begint voor de reparatie). Horizontale lijn = -38 dBFS (grens spraak / ruis).</p>
<div id="g"></div>
<script>
const D=${JSON.stringify(worst)};
const g=document.getElementById('g');
function teken(cv,env,kleur,eind){const x=cv.getContext('2d');const w=cv.width/60;env.forEach((v,i)=>{const h=Math.max(0,(v+90)/90*cv.height);x.fillStyle=(eind!=null&&i>=eind&&v>-70)?'#d33':kleur;x.fillRect(i*w,cv.height-h,w-1,h);});x.strokeStyle='#36c';x.beginPath();const y=cv.height-(-38+90)/90*cv.height;x.moveTo(0,y);x.lineTo(cv.width,y);x.stroke();}
for(const c of D){const d=document.createElement('div');d.className='c';d.innerHTML='<b>'+c.speaker+'</b> '+c.id+'<small>score '+c.score+', duur '+c.dur.toFixed(2)+' s'+(c.naDur?' na '+c.naDur.toFixed(2)+' s':'')+'</small><small>'+c.redenen.join('; ')+'</small>';
const a=document.createElement('canvas');a.width=480;a.height=70;d.appendChild(a);
// begin van het plateau: eerste frame na het laatste frame boven -38 dB
let l=-1;c.voor.forEach((v,i)=>{if(v>-38)l=i;});teken(a,c.voor,'#999',l+4);
if(c.na){const b=document.createElement('canvas');b.width=480;b.height=70;d.appendChild(b);teken(b,c.na,'#2a8');}
g.appendChild(d);}
</script>`;
fs.mkdirSync(path.resolve(ROOT, '.scr/tts-ruis'), { recursive: true });
fs.writeFileSync(path.resolve(ROOT, '.scr/tts-ruis/index.html'), html);
console.log(`.scr/tts-ruis/index.html (${worst.length} clips, ${na.length ? 'met' : 'zonder'} na-meting)`);
