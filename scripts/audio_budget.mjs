// Audio-opslag en laadbudget (#1390): meet game/audio, rekent door naar 40 en 80 uur spel en controleert de budgetten
// uit scripts/audio_budget.json. Raakt niets aan en gebruikt geen netwerk.
//   node scripts/audio_budget.mjs               meting, doorrekening en controle (exit 1 als de huidige stand over budget is)
//   node scripts/audio_budget.mjs --streng      ook exit 1 als de doorrekening naar 80 uur (hoog) over budget gaat
//   node scripts/audio_budget.mjs --dir=<map>   een andere audiomap (standaard game/audio)
// Uitleg en besluiten: docs/AUDIO-BUDGET-28-11.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MB, meetAudio, sceneLast, projecteer, maxUren, controleer, projectieProblemen, leesBudget } from './lib/audiobudget.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const dir = path.resolve(arg('dir', path.join(ROOT, 'game', 'audio')));
const streng = process.argv.includes('--streng');
const { budget, aannames } = leesBudget(path.join(ROOT, 'scripts', 'audio_budget.json'));

const meting = meetAudio(dir);
const scriptFile = path.join(ROOT, 'game', 'storydata', 'script.json');
const scene = fs.existsSync(scriptFile) ? sceneLast(JSON.parse(fs.readFileSync(scriptFile, 'utf8')), meting.voice.gemiddeld) : null;
// The spoken story lines that already exist are measured, not assumed (11-12: 3.591 against the 1.390 of 28-11): those
// clips sit in the measured size already, so the projection only adds what is still to come (#1390).
if (scene && scene.gesproken > aannames.bestaandeVerhaalregels) aannames.bestaandeVerhaalregels = scene.gesproken;
const mb = (b) => (b / MB).toFixed(1);

console.log(`Stand van ${path.relative(ROOT, dir) || dir}: ${mb(meting.totaal)} MB`);
for (const [k, v] of Object.entries(meting.per).sort((a, b) => b[1].bytes - a[1].bytes)) console.log(`  ${k.padEnd(12)} ${String(v.bestanden).padStart(5)} bestanden ${mb(v.bytes).padStart(7)} MB`);
const v = meting.voice;
console.log(`Stemclips: ${v.clips}, ${mb(v.bytes)} MB, gemiddeld ${(v.gemiddeld / 1024).toFixed(1)} kB, grootste ${(v.max.bytes / 1024).toFixed(0)} kB (${v.max.file}), dubbel ${v.dubbel.bestanden}`);
if (scene) console.log(`Scènes: ${scene.scenes}, ${scene.gesproken} gesproken regels, zwaarste scène ${scene.max.id} met ${scene.max.regels} regels (ca. ${(scene.max.bytes / MB).toFixed(2)} MB)`);

console.log('\nDoorrekening (aannames: docs/AUDIO-BUDGET-28-11.md)');
console.log('doel   scenario  nieuwe clips  extra mp3  web (beide)  web (Opus)  installatie  stem/uur');
let probleemProjectie = false;
for (const uren of [40, 80]) {
  for (const scenario of ['laag', 'hoog']) {
    const p = projecteer(meting, aannames, uren, scenario);
    const pr = projectieProblemen(p, budget);
    if (pr.length && uren === 80 && scenario === 'hoog') probleemProjectie = pr;
    console.log(`${String(uren).padStart(3)} u  ${scenario.padEnd(7)} ${String(p.extraClips).padStart(12)} ${(p.extraMp3 / MB).toFixed(0).padStart(7)} MB ${p.webBeideMB.toFixed(0).padStart(9)} MB ${p.webOpusMB.toFixed(0).padStart(8)} MB ${p.installatieMB.toFixed(0).padStart(9)} MB ${p.perUurMB.toFixed(2).padStart(7)} MB${pr.length ? `   OVER: ${pr.join('; ')}` : ''}`);
  }
}
const grens = (sleutel, b) => { const u = maxUren(meting, aannames, b, sleutel, 'hoog'); return Number.isFinite(u) ? `${u.toFixed(0)} uur` : 'altijd';
};
console.log(`\nBij het hoge scenario past: web met mp3-terugval tot ${grens('webBeideMB', budget.webPagesMB)}, web alleen Opus tot ${grens('webOpusMB', budget.webPagesMB)}, installatie tot ${grens('installatieMB', budget.installatiePortableMB)}, voicelines tot ${grens('voicelinesMB', budget.voicelinesMB)}.`);

const problemen = controleer(meting, budget, scene);
// --json=<bestand>: het meetpunt voor de releasegate (MB per map, stem, zwaarste scène, doorrekening, problemen)
const jsonUit = arg('json', '');
if (jsonUit) {
  const proj = (u, s) => { const p = projecteer(meting, aannames, u, s); return { webBeideMB: +p.webBeideMB.toFixed(1), webOpusMB: +p.webOpusMB.toFixed(1), installatieMB: +p.installatieMB.toFixed(1), audioMB: +p.audioMB.toFixed(1), voicelinesMB: +p.voicelinesMB.toFixed(1) }; };
  fs.mkdirSync(path.dirname(path.resolve(jsonUit)), { recursive: true });
  fs.writeFileSync(jsonUit, JSON.stringify({
    audioMB: +(meting.totaal / MB).toFixed(1),
    perMapMB: Object.fromEntries(Object.entries(meting.per).map(([k, x]) => [k, +(x.bytes / MB).toFixed(1)])),
    stem: { clips: v.clips, MB: +(v.bytes / MB).toFixed(1), gemiddeldKB: +(v.gemiddeld / 1024).toFixed(1), grootsteKB: Math.round(v.max.bytes / 1024), dubbel: v.dubbel.bestanden },
    zwaarsteScene: scene ? { id: scene.max.id, regels: scene.max.regels, MB: +(scene.max.bytes / MB).toFixed(2) } : null,
    bestaandeVerhaalregels: aannames.bestaandeVerhaalregels,
    doorrekening: { '40u': proj(40, 'hoog'), '80u': proj(80, 'hoog') },
    budget, problemen,
  }, null, 1) + '\n');
}
if (problemen.length) { console.log('\nOVER BUDGET'); for (const p of problemen) console.log(`  ${p}`); }
else console.log('\nHuidige stand: binnen alle budgetten.');
if (streng && probleemProjectie) { console.log('\nDoorrekening 80 uur (hoog) over budget; zie hierboven.'); process.exit(1); }
process.exit(problemen.length ? 1 : 0);
