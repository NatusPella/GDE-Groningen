// Luistertest 0.70 (besluit eigenaar 11-12, #1460): één lokale pagina waarop de eigenaar al het nieuwe geluid voor release 0.70.0
// beluistert en per clip of groep "goed" of "fout" zegt. Dit script verzamelt de clips uit git (sinds tag v0.69.0) en de manifesten,
// meet ze met ffmpeg (luidheid, true peak, ruis-einde, pop-begin), maakt de oud-en-nieuw-fragmenten van de muziekremaster, de
// motorrender en de ducking-demo, en schrijft docs/kwaliteit-0.70/luistertest.html (relatieve paden naar game/audio, zodat de pagina
// in elke worktree werkt). De oordelen bewaart de pagina in localStorage onder `gde-luistertest-070`.
//   node scripts/luistertest_070.mjs            alles opnieuw (fragmenten en renders alleen als ze ontbreken)
//   node scripts/luistertest_070.mjs --opnieuw  ook de fragmenten en renders opnieuw maken
// Vereist ffmpeg en ffprobe in het pad.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { eindBurst } from './audio/ruisachtig_scan.mjs';
import { popBegin } from './audio/pop_begin.mjs';
import { renderDrive, wav16, peakOf } from './audio/motor_render.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BASE_TAG = 'v0.69.0';
export const STORAGE_KEY = 'gde-luistertest-070';
export const OUT_HTML = path.join(ROOT, 'docs', 'kwaliteit-0.70', 'luistertest.html');
export const ASSETS = path.join(ROOT, 'docs', 'kwaliteit-0.70', 'luistertest');
const AUDIO = path.join(ROOT, 'game', 'audio');
const VL = path.join(AUDIO, 'voicelines');
const OPNIEUW = process.argv.includes('--opnieuw');

// ---- hulp ----------------------------------------------------------------------------------------------------------------
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
const gitBuf = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28 });
const relRepo = (p) => path.relative(ROOT, p).split(path.sep).join('/');
// pad zoals de pagina (docs/kwaliteit-0.70/) het ziet
export const pagePath = (repoRel) => (repoRel.startsWith('docs/kwaliteit-0.70/') ? repoRel.slice('docs/kwaliteit-0.70/'.length) : '../../' + repoRel);
const commitInfo = new Map();
function info(c) {
  if (!commitInfo.has(c)) {
    const [h, d, s] = git('log', '-1', '--date=short', '--format=%h|%ad|%s', c).trim().split('|');
    commitInfo.set(c, { hash: h, datum: d, titel: s.length > 140 ? s.slice(0, 137) + '...' : s });
  }
  return commitInfo.get(c);
}
const jsonAt = (rev, p) => { try { return JSON.parse(git('show', `${rev}:${p}`)); } catch { return {}; } };

// manifest-sleutels die een commit toevoegde of van bestand liet wisselen
function manifestDiff(commit, rel) {
  const voor = jsonAt(`${commit}^`, rel), na = jsonAt(commit, rel);
  return Object.entries(na).filter(([k, v]) => !voor[k] || voor[k].src !== v.src).map(([k, v]) => ({ key: k, ...v }));
}

// waar een regel in de code staat (eerste treffer) en bij welke missie-id
let jsCache = null;
function jsFiles() {
  if (jsCache) return jsCache;
  jsCache = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) jsCache.push({ rel: relRepo(p), src: fs.readFileSync(p, 'utf8') }); } };
  walk(path.join(ROOT, 'game', 'js'));
  return jsCache;
}
export function whereInCode(text) {
  const kern = text.replace(/^[^A-Za-zÀ-ÿ]+/, '').split(/[.!?…:;]/)[0].trim().slice(0, 40);
  if (kern.length < 6) return null;
  for (const f of jsFiles()) {
    const i = f.src.indexOf(kern);
    if (i < 0) continue;
    const voor = f.src.slice(0, i);
    const regel = voor.split('\n').length;
    const ids = [...voor.matchAll(/\bid:\s*'(M\d+[\w.-]*|[a-z]+-[\w.-]+)'/g)];
    return { bestand: f.rel, regel, missie: ids.length ? ids[ids.length - 1][1] : null };
  }
  return null;
}

function ffprobeDur(file) {
  try { return +(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim()).toFixed(2); } catch { return 0; }
}
const run = (cmd, args) => new Promise((res) => execFile(cmd, args, { encoding: 'buffer', maxBuffer: 1 << 28 }, (err, out, errOut) => res({ err, out, errOut: String(errOut || '') })));
async function loudness(file) {
  const r = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const sum = r.errOut.slice(r.errOut.lastIndexOf('Summary:'));
  const I = sum.match(/I:\s+(-?[\d.]+|-inf) LUFS/), P = sum.match(/Peak:\s+(-?[\d.]+|-inf) dBFS/);
  return { lufs: I ? +I[1] : null, tp: P ? +P[1] : null };
}
async function decode(file, sr = 22050) {
  const r = await run('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-']);
  if (r.err) return null;
  const b = r.out;
  return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4));
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (k < items.length) { const i = k++; out[i] = await fn(items[i], i); } }));
  return out;
}

// ---- groepen -------------------------------------------------------------------------------------------------------------
// item: { id, titel, tekst?, spreker?, clips: [{ src (repo-relatief), label, dur }], commit, waar?, notitie?, uitgelicht? }

function voiceItems(commit, bank, { filter = () => true, order = null } = {}) {
  const rel = `game/audio/voicelines/${bank}/manifest.json`;
  let rows = manifestDiff(commit, rel).filter(filter);
  if (order) rows.sort((a, b) => (order.get(a.key) ?? 1e9) - (order.get(b.key) ?? 1e9));
  return rows.map((r) => {
    const [spreker, ...rest] = r.key.split('|');
    return { key: r.key, spreker, tekst: rest.join('|'), src: `game/audio/voicelines/${bank}/${r.src}`, dur: r.dur || 0 };
  });
}
const sprekerNaam = (s) => ({ '~m': 'voorbijganger (man)', '~f': 'voorbijganger (vrouw)', Anita: 'Tessa (stem Anita)', geesje_radio_proat: 'Geesje (Radio Proat)' }[s] || s);

// regels met dezelfde tekst (twee stemmen) worden één item met meer clips
function perTekst(rows, commit, extra = () => ({})) {
  const m = new Map();
  for (const r of rows) {
    if (!m.has(r.tekst)) m.set(r.tekst, { tekst: r.tekst, clips: [], commit });
    m.get(r.tekst).clips.push({ src: r.src, label: sprekerNaam(r.spreker), dur: r.dur });
  }
  return [...m.values()].map((it) => ({ ...it, ...extra(it) }));
}

async function beppeGroep() {
  const c = 'b05946341';
  // dezelfde 62 regels en volgorde als voice_coverage (scripts/voicelines_collect.mjs): eerst bezoek, dan groet, afscheid, praatjes en tips
  const imp = (p) => import(pathToFileURL(path.join(ROOT, 'game', 'js', p)).href);
  const boog = await imp('beppe_boog_texts.js'), visit = await imp('beppe_visit_texts.js');
  const WHO = { beppe: 'Beppe', tammo: 'Tammo', tessa: 'Anita' };
  const keys = [];
  const beat = (b) => {
    if (b && b.choice) { for (const ch of b.choice) for (const r of ch.reply || []) beat(r); return; }
    if (b && WHO[b.who]) keys.push(`${WHO[b.who]}|${b.text}`);
  };
  for (const b of [...boog.FIRST_VISIT, ...boog.FAREWELL_SCENE]) beat(b);
  for (const t of [...Object.values(boog.GREETING).flat(), ...boog.GOODBYE, ...visit.BEATS.map((x) => x.text), ...visit.TIPS.map((x) => x.text)]) keys.push(`Beppe|${t}`);
  const man = JSON.parse(fs.readFileSync(path.join(VL, 'lines', 'manifest.json'), 'utf8'));
  const nieuwInC = new Set(manifestDiff(c, 'game/audio/voicelines/lines/manifest.json').map((r) => r.key));
  const items = [];
  for (const key of [...new Set(keys)]) {
    const m = man[key];
    const [spreker, ...rest] = key.split('|');
    const src = m ? `game/audio/voicelines/lines/${m.src}` : null;
    const ic = nieuwInC.has(key) || !src ? c : git('log', '-1', '--format=%h', '--', src).trim();
    items.push({ id: `beppe:${key}`, tekst: rest.join('|'), spreker: sprekerNaam(spreker), clips: src ? [{ src, label: sprekerNaam(spreker), dur: m.dur || 0 }] : [], commit: ic, notitie: nieuwInC.has(key) ? null : 'deze opname bestond al (hergebruikt)' });
  }
  return {
    id: 'beppe', titel: 'Beppe thuis: de gesprekken bij Beppe', commit: c, onderwerp: 'Stemmen',
    uitleg: 'Beppe praat met Tammo en Tessa bij haar thuis (beppe_gesprek.js), in de volgorde van het spel: eerste bezoek, afscheid, groeten, praatjes en tips. Stem Aoede. Let op: de opdracht aan de stemgenerator zegt "spoken in Frisian" terwijl de tekst Nederlands is: klinkt Beppe als een Friese oma die Nederlands praat, of glijdt het naar iets onverstaanbaars?',
    items,
  };
}

function m29Groep() {
  const c = '65036cbaf';
  const rows = voiceItems(c, 'lines');
  return {
    id: 'm29', titel: 'M29: Willemien en de lange tafel', commit: c, onderwerp: 'Stemmen',
    uitleg: 'De enige keuze in het verhaal (eigenaar 10-12): waar komt de lange tafel? Willemiens vraag en haar drie antwoorden. Ingesproken in het Nederlands met een Gronings accent (nog geen Groningse spreektekst, besluit 29-11).',
    items: rows.map((r) => ({ id: `m29:${r.key}`, tekst: r.tekst, spreker: r.spreker, clips: [{ src: r.src, label: r.spreker, dur: r.dur }], commit: c })),
  };
}

function hintGroepen() {
  const groepen = [];
  const def = [
    ['aeab429f4', 'hints-m21', 'Hints M21, M22 en M27 (met de M21-inhaalhint)', 'De doelregels die Tammo en Tessa zeggen als hint. De inhaalhint van M21 ("Hij trekt al op!") is uitgelicht.'],
    ['5766a4a9b', 'hints-m13', 'Hints M13, M20 en M30', 'Negen nieuwe hints, elk in de stem van Tammo en van Tessa (Anita).'],
  ];
  for (const [c, id, titel, uitleg] of def) {
    const rows = voiceItems(c, 'hints');
    groepen.push({
      id, titel, commit: c, onderwerp: 'Stemmen', uitleg,
      items: perTekst(rows, c, (it) => {
        const w = whereInCode(it.tekst);
        return { id: `${id}:${it.tekst}`, waar: w, uitgelicht: /^Hij trekt al op/.test(it.tekst) ? 'M21-inhaalhint' : null };
      }),
    });
  }
  return groepen;
}

function duivenGroep() {
  const c = '3477f63ac';
  const lines = voiceItems(c, 'lines'), hints = voiceItems(c, 'hints');
  const items = [
    ...perTekst(lines.filter((r) => r.spreker.startsWith('~')), c, (it) => ({ id: `duif:${it.tekst}`, waar: whereInCode(it.tekst) })),
    ...lines.filter((r) => !r.spreker.startsWith('~')).map((r) => ({ id: `duif:${r.key}`, tekst: r.tekst, spreker: sprekerNaam(r.spreker), clips: [{ src: r.src, label: sprekerNaam(r.spreker), dur: r.dur }], commit: c })),
    ...perTekst(hints, c, (it) => ({ id: `duif-hint:${it.tekst}`, waar: whereInCode(it.tekst) })),
  ];
  return {
    id: 'duif', titel: 'Duivenmodus, de Bouwpakhuis-reclame en twee hints', commit: c, onderwerp: 'Stemmen',
    uitleg: 'Wat voorbijgangers roepen als de duif ze raakt (man en vrouw), de reclame op Radio Proat en twee hints.', items,
  };
}

async function barksGroep() {
  const c = '665dad0e3';
  const sb = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'streetbarks.js')).href);
  const man = JSON.parse(fs.readFileSync(path.join(VL, 'lines', 'manifest.json'), 'utf8'));
  const bubbel = (tekst) => ['~m', '~f'].filter((g) => man[`${g}|${tekst}`]).map((g) => ({ src: `game/audio/voicelines/lines/${man[`${g}|${tekst}`].src}`, label: sprekerNaam(g), dur: man[`${g}|${tekst}`].dur || 0 }));
  const items = [];
  for (const l of sb.AMBIENT_BUBBLE_LINES) items.push({ id: `bark:straat:${l.text}`, tekst: l.text, spreker: 'voorbijganger', clips: bubbel(l.text), commit: c, notitie: l.when === 'dry' ? 'alleen als het droog is' : l.when === 'night' ? 'alleen laat op de avond' : null, sub: 'Straatpraat: nieuw in de rotatie (bestaande opnames)' });
  for (const t of sb.COP_LINES) items.push({ id: `bark:agent:${t}`, tekst: t, spreker: 'agent te voet', clips: bubbel(t), commit: c, notitie: 'afkoeling 25 s per zin', sub: 'Agent te voet: wat hij roept (nu met afkoeling)' });
  sb.GRONINGS_PHRASES.forEach((t, i) => items.push({ id: `bark:npc:${i}`, tekst: t, spreker: 'voorbijganger (3 stemmen)', clips: [0, 1, 2].map((v) => `game/audio/npc/phrase_${i}_v${v}.ogg`).filter((p) => fs.existsSync(path.join(ROOT, p))).map((src, v) => ({ src, label: `stem ${v + 1}`, dur: 0 })), commit: c, sub: 'Ter vergelijking: de tien vaste straatzinnen (al in 0.69, rouleren nu hun drie stemmen)' }));
  const pol = JSON.parse(fs.readFileSync(path.join(AUDIO, 'police', 'tts.json'), 'utf8'));
  for (const [k, v] of Object.entries(pol)) items.push({ id: `bark:politie:${v.src}`, tekst: k.split('|').slice(1).join('|'), spreker: k.split('|')[0], clips: [{ src: `game/audio/police/${v.src}`, label: k.split('|')[0], dur: 0 }], commit: c, sub: 'Ter vergelijking: de politieportofoon (al in 0.69, roteert nu over alle clips, 60 s afkoeling)' });
  return {
    id: 'barks', titel: 'Straatpraat en politie (G6, #1389)', commit: c, onderwerp: 'Stemmen',
    uitleg: 'Geen nieuwe opnames: voorbijgangers en agenten kregen meer zinnen uit bestaande opnames en rouleren zonder herhaling. Luister of de zinnen op straat passen en of man en vrouw goed klinken. In het spel: loop door de binnenstad, en haal twee sterren.', items,
  };
}

// scènegeluid: de cues die een commit aan cutscenesfx.js toevoegde, met de opnames erachter
async function sceneGroep() {
  const samples = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'sfx', 'samples.js')).href);
  const sfxmap = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'sfx', 'sfxmap.js')).href);
  const sfxDir = path.join(AUDIO, 'sfx');
  const fileOf = (key) => { for (const ext of ['ogg', 'mp3', 'wav']) if (fs.existsSync(path.join(sfxDir, `${key}.${ext}`))) return `game/audio/sfx/${key}.${ext}`; return null; };
  function resolve(id) {
    const [fam, name] = id.split(':');
    let keys = [];
    if (fam === 'fx') keys = samples.FX_VERVANG[name] || samples.FX_OPNAME_ALLEEN[name] || [];
    else if (fam === 'sfx') keys = sfxmap.sfxClips(name);
    else if (fam === 'stap') keys = Array.from({ length: 6 }, (_, i) => `stap_${name}_${i}`);
    const files = keys.map(fileOf).filter(Boolean);
    if (files.length) return { files, synth: false };
    // geen opname: het synthgeluid van de game zelf (sfx/dsp.js renderData, dezelfde code en hetzelfde zaad als in het spel)
    const buf = fam === 'fx' ? name : id === 'ev:coo' ? 'pigeon' : null;
    const mp3 = buf && path.join(ASSETS, 'synth', `${buf}.mp3`);
    if (mp3 && (fs.existsSync(mp3) || synthRender(buf, mp3))) return { files: [relRepo(mp3)], synth: true };
    return { files: [], synth: true };
  }
  const dsp = await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'sfx', 'dsp.js')).href);
  await import(pathToFileURL(path.join(ROOT, 'game', 'js', 'sfx', 'fxbank.js')).href);
  function synthRender(buf, mp3) {
    const r = dsp.renderData(buf, 48000);
    if (!r) return false;
    fs.mkdirSync(path.dirname(mp3), { recursive: true });
    const L = r.chs[0], R = r.chs[1] || r.chs[0], n = L.length, w = Buffer.alloc(44 + n * 4);
    w.write('RIFF', 0); w.writeUInt32LE(36 + n * 4, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(2, 22);
    w.writeUInt32LE(r.sr, 24); w.writeUInt32LE(r.sr * 4, 28); w.writeUInt16LE(4, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(n * 4, 40);
    const q = (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
    for (let i = 0; i < n; i++) { w.writeInt16LE(q(L[i]), 44 + i * 4); w.writeInt16LE(q(R[i]), 46 + i * 4); }
    const wav = path.join(os.tmpdir(), `lt070-${buf}.wav`);
    fs.writeFileSync(wav, w);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-q:a', '4', mp3]);
    fs.rmSync(wav, { force: true });
    return true;
  }
  // Nederlandse namen: het label uit sfxmap.js of fxbank.js, anders deze lijst
  const fxSrc = fs.readFileSync(path.join(ROOT, 'game', 'js', 'sfx', 'fxbank.js'), 'utf8');
  const fxLabel = {};
  for (const m of fxSrc.matchAll(/(?:FX_INFO\.|^\s*)(\w+)\s*[:=]\s*\{[^}]*?label:\s*'([^']+)'/gm)) fxLabel[m[1]] = m[2];
  const EIGEN = { regelkaart_papier: 'Papier van een kaartje', bel_uitslag: 'Handbel', stoomfluit: 'Stoomfluit', klok_tik: 'Klok tikt', wacht_klaar: 'Ding van het nummerscherm', horeca_hap: 'Kopjes tikken', hengel_vangst: 'Haspel draait (de lier)' };
  const naamVan = (id) => {
    const [fam, name] = id.split(':');
    if (fam === 'sfx') return (sfxmap.SFX_MAP[name] || {}).label || name;
    if (fam === 'fx') return EIGEN[name] || fxLabel[name] || name;
    if (fam === 'stap') return `Voetstappen (${name})`;
    if (id === 'ev:coo') return 'Duiven koeren';
    return id;
  };
  const SCENE = {
    'story-opening-verhuisdag': 'Opening, verhuisdag: Tammo zet de koffer neer', 'story-opening-keuken': 'Opening, keuken: twee kopjes op tafel',
    'story-M01.intro': 'M01 begin: het kladblok op de bakkie', 'story-M02.intro': 'M02 begin: de pinautomaat houdt de pas', 'story-M02.outro': 'M02 einde: Sjabbe wrikt het luik open',
    'story-M03.intro': 'M03 begin: het nummerscherm in het Loket', 'story-M03.2': 'M03: het nummerscherm springt', 'story-h3-omroeper': 'De omroeper op de markt',
    'story-M16.outro': "M16 einde: de botsauto's op de kermis", 'story-M19.intro': 'M19 begin: de museumtrein op het perron', 'story-M29.2': 'M29: het buurtfeest op het erf',
    'story-M30.3': 'M30: Wubbo draait de lier, de brug gaat open', 'terugkeer-f4-afwas': 'Terugkeer: de afwas', 'terugkeer-f1-wekker': 'Terugkeer: de wekker',
  };
  const items = [], perCue = new Map();
  for (const c of ['24ce31af3', 'f75ae642e']) {
    let scene = null;
    for (const line of git('show', '--format=', c, '--', 'game/js/cutscenesfx.js').split(String.fromCharCode(10))) {
      const sm = line.match(/S\['([^']+)'\]/);
      if (sm) scene = sm[1];
      if (!line.startsWith('+') || line.startsWith('+++') || line.slice(1).trim().startsWith('//')) continue;
      for (const m of line.matchAll(/\{([^{}]*\bid:\s*'([^']+)'[^{}]*)\}/g)) {
        const id = m[2], on = (m[1].match(/on:\s*'([^']+)'/) || [])[1];
        const k = `${scene}|${id}`;
        if (perCue.has(k)) { const it = perCue.get(k); it.keer++; if (on && !it.zinnen.includes(on)) it.zinnen.push(on); continue; }
        const r = resolve(id);
        const it = {
          id: `scene:${c}:${scene}:${id}`, commit: c, sub: SCENE[scene] || scene, tekst: naamVan(id), spreker: null,
          zinnen: on ? [on] : [], keer: 1, synth: r.synth,
          clips: r.files.slice(0, id.startsWith('stap:') ? 2 : 4).map((src, i) => ({ src, label: i ? `variant ${i + 1}` : path.basename(src), dur: 0 })),
        };
        perCue.set(k, it); items.push(it);
      }
    }
  }
  for (const it of items) {
    const n = [];
    if (it.zinnen.length) n.push(`bij de zin ${it.zinnen.map((z) => `"${z}..."`).join(' en ')}`);
    if (it.keer > 1) n.push(`${it.keer} keer in de scène`);
    if (it.synth) n.push(it.clips.length ? 'synthgeluid (geen opname): hier gerenderd uit de code van het spel (sfx/dsp.js)' : 'synthgeluid zonder bestand: alleen in de scène zelf te horen');
    it.notitie = n.join('; ') || null;
    delete it.zinnen; delete it.keer; delete it.synth;
  }
  return {
    id: 'scene', titel: 'Scènegeluid: gaten in de verhaalscènes gevuld (#1327)', commit: '24ce31af3', onderwerp: 'Scènegeluid',
    uitleg: 'Elf van de dertien stille momenten in verhaalscènes kregen een bestaand geluid (plus kopjes en het nummerscherm uit f75ae642e). Hier hoor je het losse geluid; of het op het goede moment en niet te hard klinkt, hoor je pas in de scène. Nog stil: de scooter van Sander (h2) en de radio op de kade (M06).',
    items,
  };
}

// ---- muziekremaster ------------------------------------------------------------------------------------------------------
async function muziekGroep() {
  const c = 'a90d28470';
  const voor = jsonAt(`${c}^`, 'game/audio/gmusic/manifest.json').tracks || [];
  const na = jsonAt(c, 'game/audio/gmusic/manifest.json').tracks || [];
  const changed = git('show', '--name-only', '--format=', c).split('\n').filter((f) => /^game\/audio\/gmusic\/.*\.mp3$/.test(f) && fs.existsSync(path.join(ROOT, f))); // alleen wat nog in het spel zit
  const peakVoor = new Map(voor.map((t) => [t.file, t.peak ?? -99]));
  const ab = changed.map((f) => path.basename(f)).sort((a, b) => peakVoor.get(b) - peakVoor.get(a)).slice(0, 10);
  const dir = path.join(ASSETS, 'muziek-oud');
  fs.mkdirSync(dir, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lt070-'));
  const items = [];
  const LEN = 15;
  try {
    for (const f of ab) {
      const naam = f.replace(/\.mp3$/, '');
      const uit = path.join(dir, `${naam}_oud.mp3`);
      const meta = path.join(dir, `${naam}_oud.json`);
      let m = fs.existsSync(meta) && !OPNIEUW ? JSON.parse(fs.readFileSync(meta, 'utf8')) : null;
      if (!m || !fs.existsSync(uit)) {
        const oud = path.join(tmp, f);
        fs.writeFileSync(oud, gitBuf('show', `${c}^:game/audio/gmusic/${f}`));
        // het luidste stuk van 15 s (short-term loudness) in het oude bestand: daar zit de oude piek
        const r = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', oud, '-af', 'ebur128=framelog=verbose', '-f', 'null', '-']);
        let best = { t: 30, s: -99 };
        for (const mm of r.errOut.matchAll(/t:\s*([\d.]+)\s+TARGET.*?S:\s*(-?[\d.]+)/g)) { const t = +mm[1], s = +mm[2]; if (t > LEN && s > best.s) best = { t, s }; }
        const start = Math.max(0, Math.round(best.t - LEN));
        await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(start), '-t', String(LEN), '-i', oud, '-c', 'copy', '-map_metadata', '-1', uit]);
        const lo = await loudness(oud), ln = await loudness(path.join(AUDIO, 'gmusic', f));
        m = { start, oud: lo, nieuw: ln };
        fs.writeFileSync(meta, JSON.stringify(m) + '\n');
      }
      items.push({
        id: `muziek-ab:${f}`, tekst: naam.replace(/_/g, ' '), spreker: 'G-Music', commit: c, sub: 'Oud en nieuw naast elkaar (de tien met de hoogste oude piek, het luidste stuk van 15 s)',
        notitie: `true peak oud ${m.oud.tp} dBTP, nieuw ${m.nieuw.tp} dBTP; luidheid oud ${m.oud.lufs}, nieuw ${m.nieuw.lufs} LUFS (de radio zet ze in het spel op hetzelfde niveau)`,
        clips: [
          { src: relRepo(uit), label: 'oud (v0.69)', dur: LEN },
          { src: `game/audio/gmusic/${f}`, label: 'nieuw', dur: LEN, van: m.start, tot: m.start + LEN },
        ],
      });
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const naMap = new Map(na.map((t) => [t.file, t]));
  for (const f of changed.map((x) => path.basename(x)).sort()) {
    const t = naMap.get(f) || {};
    items.push({ id: `muziek:${f}`, tekst: f.replace(/\.mp3$/, '').replace(/_/g, ' '), spreker: 'G-Music', commit: c, optioneel: true, sub: 'Alle 63 opnieuw gemasterde nummers (volledig, optioneel)', notitie: `${t.lufs} LUFS, piek ${t.peak} dBTP`, clips: [{ src: `game/audio/gmusic/${f}`, label: 'nieuw', dur: t.end || 0 }] });
  }
  return {
    id: 'muziek', titel: 'G-Music opnieuw gemasterd (kopruimte, -1 dBTP)', commit: c, onderwerp: 'Muziek',
    uitleg: '63 nummers waren te heet (true peak boven -1 dBTP) en zijn met een zuivere volumeverlaging opnieuw gemasterd, geen limiter. Het nieuwe bestand is iets zachter; de radio maakt dat in het spel weer gelijk. Hoor je verschil in klank (dof, minder slag, artefacten)? Zet het volume vast en vergelijk oud en nieuw op hetzelfde stuk.',
    items,
  };
}

// ---- witte ruis, motor en ducking (#1084, #1021) -----------------------------------------------------------------------
async function ruisGroep() {
  fs.mkdirSync(ASSETS, { recursive: true });
  const renders = [
    ['motor_auto_droog', { kind: 0, wet: 0 }, 'Gewone auto: starten, stationair, optrekken door vier versnellingen, 100 km/u, uitrollen (droog)'],
    ['motor_auto_regen', { kind: 0, wet: 1 }, 'Dezelfde rit op een natte weg: de wegsis bij regen erbij'],
    ['wegruis_alleen', { kind: 0, wet: 0, roadOnly: true }, 'Alleen de ruislaag (banden en wind), zonder motor: dit is de laag die het meest op witte ruis lijkt'],
    ['motor_bus_trekker', { kind: 2, wet: 0 }, 'Bus of trekker (trage diesel), zelfde rit'],
    ['motor_brommer', { kind: 3, wet: 0 }, 'Brommer of scooter, zelfde rit'],
  ];
  // één vaste versterking voor alle renders (die van de droge auto), zodat de onderlinge niveaus kloppen
  let gain = null;
  const items = [];
  for (const [naam, opts, tekst] of renders) {
    const mp3 = path.join(ASSETS, `${naam}.mp3`);
    if (!fs.existsSync(mp3) || OPNIEUW) {
      const r = renderDrive(opts);
      if (gain === null) gain = 0.5 / Math.max(1e-6, peakOf(r));
      const wav = path.join(os.tmpdir(), `lt070-${naam}.wav`);
      fs.writeFileSync(wav, wav16(r.L, r.R, gain));
      await run('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-q:a', '4', mp3]);
      fs.rmSync(wav, { force: true });
    }
    items.push({ id: `ruis:${naam}`, tekst, spreker: 'motorsynthese', commit: 'HEAD', sub: 'Motor en ruislaag (gerenderd uit game/js/sfx/engineworklet.js)', notitie: '0-4 s start en stationair, 4-14 s optrekken, 14-20 s 100 km/u, 20-28 s uitrollen. Gerenderd buiten het spel (scripts/audio/motor_render.mjs): de klank is echt, het niveau in de mix niet.', clips: [{ src: relRepo(mp3), label: naam.replace(/_/g, ' '), dur: 28 }] });
  }
  const opn = [
    ['motor_auto_stationair', 'Opname onder de motor van een auto bij stationair (de "motorlaag", zakt weg als de toeren stijgen)'],
    ['motor_diesel_stationair', 'Opname onder de motor van de bus en de trekker'],
    ['regen_motregen', 'Regenlus: motregen'], ['regen_bui', 'Regenlus: bui'], ['regen_plens', 'Regenlus: plensbui'], ['regen_auto', 'Regen op het dak van de auto'], ['regen_dak', 'Regen op een dak (binnen)'],
    ['wind_gras', 'Windlus over gras'], ['band_drift', 'Banden bij een drift (lus)'], ['band_piep_bocht', 'Banden piepen in de bocht (lus)'],
  ];
  for (const [k, tekst] of opn) {
    const src = `game/audio/sfx/${k}.ogg`;
    if (!fs.existsSync(path.join(ROOT, src))) continue;
    items.push({ id: `ruis:opname:${k}`, tekst, spreker: 'lus', commit: 'HEAD', sub: 'Ruisachtige lussen uit het spel (de bestanden zelf)', notitie: 'Een lus speelt in het spel eindeloos; let op een klik of sis op het naadpunt (aan het eind van de clip).', clips: [{ src, label: k, dur: 0 }] });
  }
  // ducking: muziek met een gesprek erover, volgens de regel van sfx/mixplan.js (de muziek zakt naar 0,5, in 0,25 s, terug in 1,2 s)
  const muziek = path.join(AUDIO, 'gmusic', 'Zon_op_de_gracht.mp3');
  const stem = [path.join(VL, 'lines', 'beppe', 'daar_is_hij_mijn_jongen_kom_hier_ace1b95d.mp3'), path.join(VL, 'lines', 'willemien', 'de_lange_tafel_nog_waar_moet_die_b5ed39bf.mp3')];
  const stemDur = stem.map(ffprobeDur);
  for (const [naam, keep, tekst] of [['ducking_huidig', 0.5, 'Radio met een gesprek erover: de muziek zakt naar 50 procent (zoals nu in het spel)'], ['ducking_sterker', 0.3, 'Ter vergelijking: de muziek zakt verder, naar 30 procent']]) {
    const mp3 = path.join(ASSETS, `${naam}.mp3`);
    const a = 4, b = a + stemDur[0] + 0.6 + stemDur[1];
    if (!fs.existsSync(mp3) || OPNIEUW) {
      const env = `if(lt(t,${a}),1,if(lt(t,${b}),${keep}+(1-${keep})*exp(-(t-${a})/0.25),1-(1-${keep})*exp(-(t-${b})/1.2)))`;
      const s2 = (a + stemDur[0] + 0.6) * 1000;
      await run('ffmpeg', ['-v', 'error', '-y', '-ss', '40', '-t', String(b + 6), '-i', muziek, '-i', stem[0], '-i', stem[1], '-filter_complex',
        `[0:a]volume=0.5,volume='${env}':eval=frame[m];[1:a]adelay=${a * 1000}|${a * 1000}[s1];[2:a]adelay=${s2}|${s2}[s2];[m][s1][s2]amix=inputs=3:normalize=0:duration=first[o]`,
        '-map', '[o]', '-c:a', 'libmp3lame', '-q:a', '4', mp3]);
    }
    items.push({ id: `ruis:${naam}`, tekst, spreker: 'ducking', commit: 'HEAD', sub: 'Ducking: zakt de radio genoeg als er gepraat wordt?', notitie: 'Nagebootst met ffmpeg volgens de regel in game/js/sfx/mixplan.js (MUSIC_DUCK_KEEP 0,5, zacht in 0,25 s, terug in 1,2 s); muziek op een vast radioniveau, geen opname uit het spel.', clips: [{ src: relRepo(mp3), label: naam.replace('_', ' '), dur: ffprobeDur(mp3) }] });
  }
  return {
    id: 'ruis', titel: 'Witte ruis, motor en ducking (#1084, #1021)', commit: null, onderwerp: 'Ruis en mix',
    uitleg: 'Geen nieuwe bestanden, wel de open luistervragen. Een agent kan het spel niet horen; de keten is gemeten en schoon (0 glitches, 0 NaN, geen ruis die bleef hangen), maar de melding "soms witte ruis" is nooit door een oor bevestigd. Hieronder: de motor- en ruissynthese gerenderd uit de echte code, de ruisachtige lussen, en twee versies van ducking. In het spel zelf (de beste toets): rij 5 minuten door de stad en over een dijk, met en zonder regen; hoor je ruis die blijft hangen, druk dan meteen Ctrl+Shift+G en kijk in het blok Geluid naar "Ruisbronnen (lussen)" en "Ruis die bleef hangen". Schrijf dat in het opmerkingveld.',
    items, bronnen: ['game/js/sfx/engineworklet.js', 'game/js/audio.js (updateEngineSynth, updateEngineLayer)', 'game/js/audio/ruisbronnen.js', 'game/js/sfx/mixplan.js (MUSIC_DUCK_KEEP)', 'docs/kwaliteit-0.70/audio.md (luisterlijst)', 'docs/WITTE-RUIS-21-11.md'],
  };
}

// overige stemclips sinds de vorige release die nergens anders staan
function overigGroep(gedekt) {
  const added = git('diff', '--name-only', '--diff-filter=AM', BASE_TAG, 'HEAD', '--', 'game/audio').split('\n').filter((f) => /\.(mp3|ogg|wav)$/.test(f));
  const rest = added.filter((f) => !gedekt.has(f));
  const banks = {};
  for (const b of ['lines', 'hints']) { const m = JSON.parse(fs.readFileSync(path.join(VL, b, 'manifest.json'), 'utf8')); for (const [k, v] of Object.entries(m)) banks[`game/audio/voicelines/${b}/${v.src}`] = { k, dur: v.dur }; }
  const items = rest.map((f) => {
    const c = git('log', '-1', '--format=%h', '--', f).trim();
    const b = banks[f];
    const [spreker, ...t] = b ? b.k.split('|') : ['?'];
    return { id: `overig:${f}`, tekst: b ? t.join('|') : path.basename(f), spreker: sprekerNaam(spreker), commit: c, waar: b ? whereInCode(t.join('|')) : null, clips: [{ src: f, label: sprekerNaam(spreker), dur: b ? b.dur : 0 }] };
  });
  return { id: 'overig', titel: 'Overige nieuwe stemclips sinds v0.69.0', commit: null, onderwerp: 'Stemmen', uitleg: 'Nieuwe of gewijzigde audiobestanden sinds de vorige release die in geen van de groepen hierboven staan.', items, nieuwSinds: added.length };
}

// ---- metingen en "let hier op" -------------------------------------------------------------------------------------------
async function meet(groepen) {
  const clips = [];
  for (const g of groepen) for (const it of g.items) for (const c of it.clips) clips.push({ g, it, c });
  const uniek = [...new Map(clips.map((x) => [x.c.src, x])).values()];
  const res = await pool(uniek, 6, async (x) => {
    const abs = path.join(ROOT, x.c.src);
    if (!fs.existsSync(abs)) return { src: x.c.src, ontbreekt: true };
    const dur = ffprobeDur(abs);
    const stem = x.c.src.includes('/voicelines/') || x.c.src.includes('/npc/') || x.c.src.includes('/police/');
    const out = { src: x.c.src, dur };
    if (stem) {
      Object.assign(out, await loudness(abs));
      const pcm = await decode(abs);
      if (pcm) { out.eind = eindBurst(pcm, 22050).burst; out.pop = popBegin(pcm, 22050).pop; }
    }
    return out;
  });
  const by = new Map(res.map((r) => [r.src, r]));
  for (const { c } of clips) { const r = by.get(c.src); if (r && !c.dur) c.dur = r.dur; }
  // afwijkingen per clip
  const let_ = [];
  for (const { g, it, c } of clips) {
    const r = by.get(c.src);
    if (!r) continue;
    const w = [];
    if (r.ontbreekt) w.push('bestand ontbreekt');
    if (r.eind) w.push('ruis-einde (korte ruisburst aan het eind)');
    if (r.pop) w.push('pop-begin (klik aan het begin)');
    if (r.tp != null && r.tp > -1) w.push(`true peak ${r.tp} dBTP (boven -1)`);
    if (r.lufs != null && (r.lufs < -21 || r.lufs > -15)) w.push(`luidheid ${r.lufs} LUFS (stemmen zitten op -18)`);
    if (r.lufs != null && r.lufs <= -60) w.push('vrijwel stil');
    if (w.length) { c.let = w; let_.push({ groep: g.titel, item: it.tekst, src: c.src, label: c.label, wat: w }); }
  }
  return { gemeten: res.length, stemmen: res.filter((r) => r.lufs != null).length, let: let_ };
}

function controles() {
  const lees = (args) => { try { return { ok: true, uit: execFileSync('node', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; } catch (e) { return { ok: false, uit: String(e.stdout || '') + String(e.stderr || '') }; } };
  const out = [];
  const k = lees(['scripts/audio_ketenaudit.mjs']);
  out.push({ naam: 'audio_ketenaudit (keten, limiter, lussen, kopruimte G-Music)', ok: k.ok, regel: k.uit.trim().split('\n').pop() });
  const l = lees(['scripts/audio_gmusic_loudness.mjs']);
  out.push({ naam: 'audio_gmusic_loudness (luidheid en true peak in het manifest gelijk aan de bestanden)', ok: l.ok, regel: l.uit.trim().split('\n').pop() });
  const v = lees(['scripts/voice_coverage.mjs', '--quiet']);
  const tot = (v.uit.match(/Totaal\s+(\d+)\/(\d+)/) || []);
  out.push({ naam: 'voice_coverage --quiet (elke regel heeft een opname)', ok: v.ok, regel: tot[0] ? `${tot[1]} van ${tot[2]} regels met stem` : v.uit.trim().split('\n').pop() });
  const p = lees(['scripts/audio_peaks_test.mjs']);
  out.push({ naam: 'audio_peaks_test (pieken van de geluidsbestanden)', ok: p.ok, regel: p.uit.trim().split('\n').pop() });
  return out;
}

// ---- HTML ----------------------------------------------------------------------------------------------------------------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildHtml({ groepen, meting, checks, gemaakt, head }) {
  const alle = groepen.flatMap((g) => g.items.flatMap((it) => it.clips.map((c) => ({ g, it, c }))));
  const telClips = (f) => new Set(alle.filter(f).map((x) => x.c.src + '#' + (x.c.van ?? ''))).size;
  const telMin = (f) => alle.filter(f).reduce((s, x) => s + (x.c.dur || 0), 0) / 60;
  const kern = (x) => !x.it.optioneel;
  const extraLet = [
    'Beppe (62 regels) is ingesproken met de opdracht "spoken in Frisian" bij een Nederlandse tekst: luister of de uitspraak verstaanbaar en warm is (constitutie 1: Fries alleen met zorg).',
    'M29 (Willemien) is Nederlands met een Gronings accent; de Groningse spreektekst volgt later (besluit 29-11).',
    'Scènegeluid: twee gaten zijn nog stil (scooter van Sander in h2, radio op de kade in M06); vier nieuwe cues zijn synthgeluid (geen opname); die zijn hier uit de code van het spel gerenderd.',
    'Stemclips met een true peak boven -1 dBTP: de TTS-keten normaliseert naar -1,5 dBTP vóór de mp3-codering, de codering duwt sommige toppen erboven (tot boven 0 dBTP). De limiter van het spel vangt het; luister of je bij die clips vervorming hoort.',
    'Motor en ruislaag zijn synthese (geen opnames); de renders hier zijn de echte code, maar zonder de mix van het spel.',
  ];
  const data = { key: STORAGE_KEY, groepen: groepen.map((g) => ({ id: g.id, titel: g.titel, items: g.items.map((it) => ({ id: it.id, tekst: it.tekst })) })) };
  let h = `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Luistertest 0.70: al het nieuwe geluid</title>
<style>
:root{--bg:#f6f4ef;--card:#fff;--ink:#1d2430;--mut:#667085;--line:#e4e0d8;--ok:#1f8a4c;--fout:#c2362f;--warn:#b26b00;--acc:#2a5db0}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,Segoe UI,sans-serif}
header{position:sticky;top:0;z-index:5;background:#1d2430;color:#fff;padding:.6rem 1rem;display:flex;gap:1rem;align-items:center;flex-wrap:wrap}
header h1{font-size:1.05rem;margin:0;flex:1}header .stand{font-size:.9rem;opacity:.9}
button{font:inherit;cursor:pointer;border:1px solid var(--line);background:#fff;border-radius:6px;padding:.25rem .6rem}
header button{background:#ffd54a;border:0;font-weight:600}
main{max-width:1000px;margin:0 auto;padding:1rem}
.kaart{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:1rem 1.2rem;margin:0 0 1rem}
.totaal{display:flex;gap:2rem;flex-wrap:wrap}.totaal b{font-size:1.6rem;display:block}
.let{border-left:5px solid var(--warn)}.let h2{color:var(--warn)}
h2{font-size:1.1rem;margin:.2rem 0 .5rem}h3{font-size:.95rem;margin:1rem 0 .3rem;color:var(--mut)}
details.groep>summary{cursor:pointer;list-style:none}details.groep>summary h2{display:inline}
.meta{color:var(--mut);font-size:.85rem}.meta code{font-size:.8rem}
.item{display:grid;grid-template-columns:1fr auto;gap:.3rem 1rem;padding:.6rem 0;border-top:1px solid var(--line)}
.item.goed{background:linear-gradient(90deg,#e8f6ee,transparent 60%)}.item.fout{background:linear-gradient(90deg,#fbe9e8,transparent 60%)}
.item.uit{outline:2px solid #ffd54a;outline-offset:2px;border-radius:4px}
.tekst{font-size:1rem}.spreker{font-weight:600;color:var(--acc)}
.clips{display:flex;flex-wrap:wrap;gap:.4rem 1rem;margin-top:.3rem}.clip{display:flex;flex-direction:column;font-size:.8rem;color:var(--mut)}
audio{height:32px;width:260px}.pad{font-family:ui-monospace,Consolas,monospace;font-size:.72rem;color:var(--mut);word-break:break-all}
.waarsch{color:var(--warn);font-size:.8rem;font-weight:600}
.oordeel{display:flex;flex-direction:column;gap:.3rem;min-width:220px}.knoppen{display:flex;gap:.3rem}
.knoppen button.on.g{background:var(--ok);color:#fff;border-color:var(--ok)}.knoppen button.on.f{background:var(--fout);color:#fff;border-color:var(--fout)}
.oordeel input{font:inherit;font-size:.85rem;padding:.2rem .35rem;border:1px solid var(--line);border-radius:5px;width:100%}
.groepknop{margin:.3rem 0}.ok{color:var(--ok)}.nok{color:var(--fout)}
textarea#uitvoer{width:100%;height:10rem;font:12px ui-monospace,Consolas,monospace;display:none}
#controle{font-size:.85rem}
</style></head><body>
<header><h1>Luistertest 0.70: al het nieuwe geluid</h1><span class="stand" id="stand"></span>
<button id="kopieer">Kopieer oordelen</button></header>
<main>
<div class="kaart"><div class="totaal">
<div><b>${telClips(kern)}</b>clips om te beluisteren</div>
<div><b>${telMin(kern).toFixed(0)} min</b>luistertijd (zonder herhalen)</div>
<div><b>${telClips(() => true)}</b>clips met de optionele volledige nummers (${telMin(() => true).toFixed(0)} min)</div>
<div><b>${groepen.length}</b>groepen</div></div>
<p>Zet een koptelefoon op en het volume op een vaste stand. Per regel: <b>Goed</b> of <b>Fout</b>, en bij fout een paar woorden in het vakje. Een groep in één keer goedkeuren kan met de knop bij de groep. Alles wordt in deze browser bewaard; klaar (of tussendoor)? Klik <b>Kopieer oordelen</b> en plak de tekst in de chat.</p>
<p class="meta">Gemaakt ${esc(gemaakt)} vanaf ${esc(head)} met <code>node scripts/luistertest_070.mjs</code>; nieuw sinds tag ${BASE_TAG}. Oordelen staan in localStorage onder <code>${STORAGE_KEY}</code>.</p>
<p><button id="check">Controleer of alle bestanden laden</button> <span id="controle"></span></p>
<textarea id="uitvoer" readonly></textarea>
<p><b>Inhoud</b> (nieuwste eerst): ${groepen.filter((g) => g.items.length).map((g) => `<a href="#${esc(g.id)}">${esc(g.titel)}</a>`).join(' · ')}</p>
</div>
<div class="kaart let"><h2>Let hier op</h2><ul>
`;
  for (const t of extraLet) h += `<li>${esc(t)}</li>\n`;
  for (const c of checks) h += `<li>${c.ok ? '<span class="ok">groen</span>' : '<span class="nok">FOUT</span>'}: ${esc(c.naam)}: ${esc(c.regel)}</li>\n`;
  h += `<li>Gemeten met ffmpeg: ${meting.gemeten} bestanden, waarvan ${meting.stemmen} stemclips op luidheid, true peak, ruis-einde en pop-begin. ${meting.let.length ? `<b>${meting.let.length} afwijkingen</b> (hieronder, en geel bij de clip):` : 'Geen afwijkingen.'}</li>\n`;
  h += '</ul>';
  if (meting.let.length) {
    // eerst wat op de gemelde witte ruis lijkt (ruis-einde, pop-begin), dan toppen boven 0 dBTP, dan de rest
    const ernst = (l) => (l.wat.some((w) => /ruis-einde|pop-begin|ontbreekt/.test(w)) ? 0 : l.wat.some((w) => /true peak (0|[1-9])/.test(w)) ? 1 : 2);
    const lijst = [...meting.let].sort((a, b) => ernst(a) - ernst(b));
    const soort = (re) => meting.let.filter((l) => l.wat.some((w) => re.test(w))).length;
    h += `<p><b>Samengevat:</b> ${soort(/ruis-einde/)} met een ruis-einde (het artefact van de gemelde witte ruis), ${soort(/pop-begin/)} met een pop-begin, ${soort(/true peak/)} met een true peak boven -1 dBTP (waarvan ${soort(/true peak (0|[1-9])/)} boven 0), ${soort(/luidheid/)} met een afwijkende luidheid.</p>`;
    const rij = (l) => `<li><span class="waarsch">${esc(l.wat.join('; '))}</span>: ${esc(l.groep)}: "${esc(l.item)}" <span class="pad">${esc(l.src)}</span></li>\n`;
    h += '<ul>' + lijst.filter((l) => ernst(l) < 2).map(rij).join('') + '</ul>';
    const rest = lijst.filter((l) => ernst(l) === 2);
    if (rest.length) h += `<details><summary>De andere ${rest.length} (true peak tussen -1 en 0 dBTP, luidheid)</summary><ul>${rest.map(rij).join('')}</ul></details>`;
  }
  h += '</div>\n';
  for (const g of groepen) {
    if (!g.items.length) continue;
    const ci = g.commit ? info(g.commit) : null;
    const n = new Set(g.items.flatMap((it) => it.clips.map((c) => c.src + '#' + (c.van ?? '')))).size;
    const min = g.items.filter((it) => !it.optioneel).reduce((s, it) => s + it.clips.reduce((a, c) => a + (c.dur || 0), 0), 0) / 60;
    h += `<details class="kaart groep" open id="${esc(g.id)}" data-groep="${esc(g.id)}"><summary><h2>${esc(g.titel)}</h2> <span class="meta">(${g.onderwerp}, ${n} clips, ${min.toFixed(1)} min${ci ? `, ${esc(ci.datum)}` : ''})</span></summary>\n`;
    h += `<p>${esc(g.uitleg)}</p>`;
    if (ci) h += `<p class="meta">Bron: commit <code>${esc(ci.hash)}</code> (${esc(ci.datum)}) ${esc(ci.titel)}</p>`;
    if (g.bronnen) h += `<p class="meta">Bronbestanden: ${g.bronnen.map((b) => `<code>${esc(b)}</code>`).join(', ')}</p>`;
    h += `<div class="groepknop"><button data-alles="${esc(g.id)}">Hele groep goed</button> <button data-wis="${esc(g.id)}">Oordelen van deze groep wissen</button></div>\n`;
    let sub = null;
    for (const it of g.items) {
      if (it.sub && it.sub !== sub) { sub = it.sub; h += `<h3>${esc(sub)}</h3>\n`; }
      const ic = it.commit && it.commit !== g.commit && it.commit !== 'HEAD' ? info(it.commit) : null;
      h += `<div class="item${it.uitgelicht ? ' uit' : ''}" data-id="${esc(it.id)}"><div>`;
      if (it.uitgelicht) h += `<div class="waarsch">${esc(it.uitgelicht)}</div>`;
      h += `<div class="tekst">${it.spreker ? `<span class="spreker">${esc(it.spreker)}:</span> ` : ''}${esc(it.tekst)}</div>`;
      const meta = [];
      if (it.waar) meta.push(`in de code: <code>${esc(it.waar.bestand)}:${it.waar.regel}</code>${it.waar.missie ? ` (${esc(it.waar.missie)})` : ''}`);
      if (it.notitie) meta.push(esc(it.notitie));
      if (ic) meta.push(`commit <code>${esc(ic.hash)}</code> (${esc(ic.datum)})`);
      if (meta.length) h += `<div class="meta">${meta.join(' · ')}</div>`;
      h += '<div class="clips">';
      if (!it.clips.length) h += '<span class="meta">geen bestand: alleen in het spel te horen</span>';
      for (const c of it.clips) {
        const src = pagePath(c.src) + (c.van != null ? `#t=${c.van},${c.tot}` : '');
        h += `<div class="clip"><span>${esc(c.label)}${c.dur ? ` · ${c.dur.toFixed(1)} s` : ''}</span><audio controls preload="none" src="${esc(src)}"></audio><span class="pad">${esc(c.src)}</span>${c.let ? `<span class="waarsch">${esc(c.let.join('; '))}</span>` : ''}</div>`;
      }
      h += '</div></div>';
      h += `<div class="oordeel"><div class="knoppen"><button class="g" data-o="goed">Goed</button><button class="f" data-o="fout">Fout</button></div><input placeholder="opmerking (wat klinkt er fout?)"></div></div>\n`;
    }
    h += '</details>\n';
  }
  h += `</main>
<script id="data" type="application/json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script>
(function () {
  var D = JSON.parse(document.getElementById('data').textContent);
  var KEY = D.key, st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { st = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} stand(); }
  var items = Array.prototype.slice.call(document.querySelectorAll('.item'));
  function paint(el) {
    var o = st[el.dataset.id] || {};
    el.classList.toggle('goed', o.o === 'goed'); el.classList.toggle('fout', o.o === 'fout');
    el.querySelector('button.g').classList.toggle('on', o.o === 'goed');
    el.querySelector('button.f').classList.toggle('on', o.o === 'fout');
    var inp = el.querySelector('input'); if (document.activeElement !== inp) inp.value = o.m || '';
  }
  function stand() {
    var g = 0, f = 0;
    items.forEach(function (el) { var o = st[el.dataset.id]; if (o && o.o === 'goed') g++; if (o && o.o === 'fout') f++; });
    document.getElementById('stand').textContent = (g + f) + ' van ' + items.length + ' beoordeeld (' + g + ' goed, ' + f + ' fout)';
  }
  items.forEach(function (el) {
    var id = el.dataset.id;
    el.querySelectorAll('button[data-o]').forEach(function (b) {
      b.addEventListener('click', function () { var o = st[id] || {}; o.o = o.o === b.dataset.o ? null : b.dataset.o; st[id] = o; save(); paint(el); });
    });
    el.querySelector('input').addEventListener('input', function (e) { var o = st[id] || {}; o.m = e.target.value; if (o.m && !o.o) o.o = 'fout'; st[id] = o; save(); paint(el); });
    paint(el);
  });
  document.querySelectorAll('[data-alles]').forEach(function (b) {
    b.addEventListener('click', function () {
      b.closest('.groep').querySelectorAll('.item').forEach(function (el) { var o = st[el.dataset.id] || {}; if (!o.o) o.o = 'goed'; st[el.dataset.id] = o; paint(el); });
      save();
    });
  });
  document.querySelectorAll('[data-wis]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!confirm('De oordelen van deze groep wissen?')) return;
      b.closest('.groep').querySelectorAll('.item').forEach(function (el) { delete st[el.dataset.id]; paint(el); });
      save();
    });
  });
  // één speler tegelijk
  document.addEventListener('play', function (e) { document.querySelectorAll('audio').forEach(function (a) { if (a !== e.target) a.pause(); }); }, true);
  function tekst() {
    var out = ['Luistertest 0.70: oordelen (' + new Date().toLocaleString('nl-NL') + ')'];
    var tg = 0, tf = 0, to = 0;
    document.querySelectorAll('.groep').forEach(function (gr) {
      var titel = gr.querySelector('summary h2').textContent, els = gr.querySelectorAll('.item'), g = 0, f = [], open = 0;
      els.forEach(function (el) {
        var o = st[el.dataset.id] || {};
        if (o.o === 'goed') { g++; if (o.m) f.push('  OPMERKING ' + el.querySelector('.tekst').textContent + (o.m ? ' :: ' + o.m : '')); }
        else if (o.o === 'fout') f.push('  FOUT ' + el.querySelector('.tekst').textContent + ' [' + Array.prototype.map.call(el.querySelectorAll('.pad'), function (p) { return p.textContent; }).join(', ') + ']' + (o.m ? ' :: ' + o.m : ''));
        else open++;
      });
      tg += g; tf += f.filter(function (x) { return x.indexOf('  FOUT') === 0; }).length; to += open;
      out.push('', '## ' + titel + ': ' + g + ' goed, ' + f.filter(function (x) { return x.indexOf('  FOUT') === 0; }).length + ' fout, ' + open + ' niet beoordeeld');
      out = out.concat(f);
    });
    out.splice(1, 0, 'Totaal: ' + tg + ' goed, ' + tf + ' fout, ' + to + ' niet beoordeeld (van ' + items.length + ')');
    return out.join('\\n');
  }
  document.getElementById('kopieer').addEventListener('click', function () {
    var t = tekst(), ta = document.getElementById('uitvoer');
    ta.value = t; ta.style.display = 'block';
    function viaSelectie() { ta.select(); try { document.execCommand('copy'); } catch (e) {} }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { alert('Gekopieerd. Plak het in de chat.'); }, function () { viaSelectie(); alert('Gekopieerd (of selecteer de tekst onder de knop en kopieer met Ctrl+C).'); });
    else { viaSelectie(); alert('Gekopieerd (of selecteer de tekst onder de knop en kopieer met Ctrl+C).'); }
  });
  window.luistertestTekst = tekst;
  // laadt elk bestand? (metadata per speler, vier tegelijk)
  window.luistertestControle = function () {
    return new Promise(function (klaar) {
      var srcs = Array.from(new Set(Array.prototype.map.call(document.querySelectorAll('audio'), function (a) { return a.getAttribute('src').split('#')[0]; })));
      var fout = [], i = 0, bezig = 0, el = document.getElementById('controle');
      function volgende() {
        if (i >= srcs.length && !bezig) { el.innerHTML = fout.length ? '<span class="nok">' + fout.length + ' van ' + srcs.length + ' laden niet: ' + fout.join(', ') + '</span>' : '<span class="ok">alle ' + srcs.length + ' bestanden laden</span>'; klaar({ totaal: srcs.length, fout: fout }); return; }
        while (bezig < 4 && i < srcs.length) {
          (function (s) {
            bezig++; var a = new Audio(); a.preload = 'metadata';
            var t = setTimeout(function () { klaar1(false); }, 15000);
            function klaar1(ok) { if (!a) return; clearTimeout(t); if (!ok) fout.push(s); a.removeAttribute('src'); a.load(); a = null; bezig--; el.textContent = (i - bezig) + ' van ' + srcs.length + ' gecontroleerd'; volgende(); }
            a.addEventListener('loadedmetadata', function () { klaar1(true); });
            a.addEventListener('error', function () { klaar1(false); });
            a.src = s;
          })(srcs[i++]);
        }
      }
      volgende();
    });
  };
  document.getElementById('check').addEventListener('click', function () { window.luistertestControle(); });
  stand();
})();
</script>
</body></html>
`;
  return h;
}

export async function main() {
  const groepen = [];
  const muziek = await muziekGroep();
  const scene = await sceneGroep();
  const barks = await barksGroep();
  // nieuwste eerst (allemaal 11-12 bovenaan), daarna 10-12 en 09-12; ruis en overige onderaan
  groepen.push(muziek, scene, m29Groep(), barks, await beppeGroep(), ...hintGroepen(), duivenGroep());
  // nieuwste eerst: op het tijdstip van de commit
  const tijd = (g) => +git('log', '-1', '--format=%ct', g.commit).trim();
  groepen.sort((a, b) => tijd(b) - tijd(a));
  const gedekt = new Set(groepen.flatMap((g) => g.items.flatMap((it) => it.clips.map((c) => c.src))));
  const overig = overigGroep(gedekt);
  groepen.push(await ruisGroep(), overig);
  const meting = await meet(groepen);
  const checks = controles();
  const head = git('log', '-1', '--format=%h', 'HEAD').trim();
  const html = buildHtml({ groepen, meting, checks, gemaakt: new Date().toISOString().slice(0, 10), head });
  fs.writeFileSync(OUT_HTML, html);
  const clips = groepen.reduce((s, g) => s + g.items.reduce((a, it) => a + it.clips.length, 0), 0);
  console.log(`${relRepo(OUT_HTML)}: ${groepen.length} groepen, ${clips} clips; ${overig.nieuwSinds} audiobestanden nieuw of gewijzigd sinds ${BASE_TAG}, ${overig.items.length} daarvan in "overige"; ${meting.let.length} afwijkingen`);
  for (const c of checks) console.log(`  ${c.ok ? 'groen' : 'FOUT '} ${c.naam}: ${c.regel}`);
  for (const l of meting.let) console.log(`  let op: ${l.src}: ${l.wat.join('; ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
