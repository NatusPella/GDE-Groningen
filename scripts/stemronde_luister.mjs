// Luisterpagina en controlelijst van een stemronde (28-11). Leest de logs van de clips die op de gegeven
// datum zijn opgenomen (game/audio/voicelines/lines/tts.json) en zet ze per scène, in verhaalvolgorde,
// op een webpagina met een speler, en de regels met een Groningse spreektekst of een Fries accent in een
// controlelijst voor een mens. Er wordt niets beluisterd: de pagina is om op te luisteren.
//   node scripts/stemronde_luister.mjs [--datum=2026-11-28]
// Schrijft docs/verhaal/STEMRONDE-28-11-LUISTER.html (relatieve paden) en docs/verhaal/STEMRONDE-28-11-CONTROLE.md,
// en een --abs-variant (file://) in de tijdelijke map.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VL = path.join(ROOT, 'game', 'audio', 'voicelines');
const datum = (process.argv.find((a) => a.startsWith('--datum=')) || '--datum=2026-11-28').split('=')[1];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// sprekers met een Fries accent of Friese woorden: een mens moet het Fries nalopen
const FRIES = new Set(['Beppe', 'Mem Terpstra', 'Jelle Terpstra', 'Durk', 'Douwe', 'Tante Aaltje', 'Verdwaalde Fries']);

const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'game', 'storydata', 'script.json'), 'utf8'));
const sceneOf = new Map(); // "spreker|tekst" -> { id, title, act, nr }
script.scenes.forEach((sc, nr) => {
  for (const l of sc.lines) {
    const k = `${l.voice || l.speaker}|${l.text}`;
    if (!sceneOf.has(k)) sceneOf.set(k, { id: sc.id, title: sc.title, act: sc.act, nr });
  }
});
const man = JSON.parse(fs.readFileSync(path.join(VL, 'lines', 'manifest.json'), 'utf8'));
const log = JSON.parse(fs.readFileSync(path.join(VL, 'lines', 'tts.json'), 'utf8'));

const regels = [];
for (const [key, e] of Object.entries(log)) {
  if (e.date !== datum || !man[key]) continue;
  const sp = key.slice(0, key.indexOf('|')), tekst = key.slice(key.indexOf('|') + 1);
  const sc = sceneOf.get(key) || { id: '(buiten het script)', title: '', act: '', nr: 9999 };
  regels.push({ sp, tekst, gesproken: e.input || tekst, voice: e.voice, lang: e.lang, rel: `game/audio/voicelines/lines/${man[key].src}`, dur: man[key].dur, ...sc });
}
regels.sort((a, b) => a.nr - b.nr || a.sp.localeCompare(b.sp));

const perScene = new Map();
for (const r of regels) { if (!perScene.has(r.id)) perScene.set(r.id, []); perScene.get(r.id).push(r); }

function html(prefix) {
  const delen = [];
  for (const [id, rs] of perScene) {
    delen.push(`<h2>${esc(id)} <small>${esc(rs[0].title)}${rs[0].act ? ` (akte ${esc(rs[0].act)})` : ''}, ${rs.length} regels</small></h2>`);
    for (const r of rs) {
      const vlag = r.lang === 'gro' && r.gesproken !== r.tekst ? ' <b class="v">Gronings concept</b>' : FRIES.has(r.sp) ? ' <b class="v">Fries accent</b>' : '';
      const zegt = r.gesproken !== r.tekst ? `<div class="g">gesproken: ${esc(r.gesproken)}</div>` : '';
      delen.push(`<div class="r"><div class="t"><i>${esc(r.sp)}</i> (${esc(r.voice)})${vlag}<br>${esc(r.tekst)}${zegt}</div><audio controls preload="none" src="${esc(prefix + r.rel)}"></audio></div>`);
    }
  }
  return `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Stemronde 28-11: luisterlijst</title>
<style>body{font:15px system-ui;max-width:960px;margin:1rem auto;padding:0 1rem}h2{margin-top:2rem;border-bottom:1px solid #ccc}small{font-weight:normal;color:#666}
.r{display:flex;gap:1rem;align-items:center;padding:.3rem 0;border-bottom:1px solid #eee}.t{flex:1}.g{color:#555;font-size:13px}.v{color:#a40;font-size:12px}audio{height:32px;width:300px}</style>
<h1>Stemronde 28-11: luisterlijst (${regels.length} clips)</h1>
<p>Per scène, in verhaalvolgorde, de regel zoals de speler hem leest en de opgenomen clip. Niemand heeft deze clips beluisterd: alleen duur en volume zijn gemeten. "Gronings concept" is een spreektekst die een agent schreef en die een kenner nog moet keuren; "Fries accent" is een Friese stem die een kenner moet nalopen. Meld regels die fout klinken (ruis, pop, verkeerde uitspraak, afgekapt).</p>
${delen.join('\n')}</html>`;
}
fs.writeFileSync(path.join(ROOT, 'docs', 'verhaal', 'STEMRONDE-28-11-LUISTER.html'), html('../../'));
const abs = path.join(os.tmpdir(), 'STEMRONDE-28-11-LUISTER-abs.html');
fs.writeFileSync(abs, html(pathToFileURL(ROOT + path.sep).href));

// controlelijst: eerst Gronings (spreektekst door een agent geschreven), dan Fries
const gro = regels.filter((r) => r.lang === 'gro' && r.gesproken !== r.tekst);
const fries = regels.filter((r) => FRIES.has(r.sp));
const cel = (s) => String(s).replace(/\|/g, '/').replace(/\n/g, ' ');
const md = [
  '# Stemronde 28-11: controlelijst voor Gronings en Fries',
  '',
  `Gegenereerd door \`node scripts/stemronde_luister.mjs\` uit de logs van ${datum}. Niet met de hand aanpassen.`,
  '',
  `## Gronings: spreektekst door een agent geschreven (${gro.length} regels)`,
  '',
  'De spreektekst staat in `scripts/gronings_spoken.json` (concept in `scripts/gronings_spoken_draft.json`). Een kenner keurt per regel: goed, aanpassen (schrijf de juiste spreektekst; de clip wordt dan opnieuw opgenomen) of terug naar standaard Nederlands. De agent gebruikte alleen woorden die al in `scripts/dialect_woorden.json` staan (bij een onbekend dialectwoord koos hij het Nederlandse woord).',
  '',
  '| Scène | Spreker | Getoond (Nederlands) | Gesproken (Gronings) | Goed? |',
  '|---|---|---|---|---|',
  ...gro.map((r) => `| ${r.id} | ${cel(r.sp)} | ${cel(r.tekst)} | ${cel(r.gesproken)} | |`),
  '',
  `## Fries: stemmen met een Fries accent (${fries.length} regels)`,
  '',
  'Deze regels zijn opgenomen uit de geschreven (Nederlandse) tekst met de opdracht aan de stem om een Fries accent te gebruiken en de Friese woorden in het Fries te zeggen. Een kenner luistert of het Fries klopt.',
  '',
  '| Scène | Spreker | Tekst | Goed? |',
  '|---|---|---|---|',
  ...fries.map((r) => `| ${r.id} | ${cel(r.sp)} | ${cel(r.tekst)} | |`),
  '',
].join('\n');
fs.writeFileSync(path.join(ROOT, 'docs', 'verhaal', 'STEMRONDE-28-11-CONTROLE.md'), md);

const perSp = {};
for (const r of regels) { perSp[r.sp] ??= { n: 0, tekens: 0, voice: r.voice }; perSp[r.sp].n++; perSp[r.sp].tekens += r.tekst.length; }
console.log(`${regels.length} clips, ${perScene.size} scènes, Gronings concept ${gro.length}, Fries ${fries.length}; abs-variant: ${abs}`);
console.log(JSON.stringify(perSp));
