// Lists audio nobody plays: manifest entries no line list or lookup reaches,
// and files under game/audio that no kept manifest entry or code path names.
//   node scripts/audio_unused.mjs           report
//   node scripts/audio_unused.mjs --delete  also delete them (files, manifest
//                                           and tts.json entries)
//   node scripts/audio_unused.mjs --delete --voicelines-only
//                                           only voicelines/ files (sfx is a
//                                           dynamic table the scan cannot see)
// An entry whose text still appears in the game code is kept and reported as
// "kept (text in code)": the collector may just not know that table yet.
import fs from 'fs';
import path from 'path';
import { collect, manifest, REPO } from './voicelines_collect.mjs';
import { BANTER, REACTIONS, SPEAKERS } from '../game/js/banterlines.js';
import { dropMembers } from './lib/jsonmembers.mjs';

const del = process.argv.includes('--delete');
const voicelinesOnly = process.argv.includes('--voicelines-only');
const GAME = path.join(REPO, 'game');
const AUDIO = path.join(GAME, 'audio');
const VL = path.join(AUDIO, 'voicelines');
const MANIFESTS = ['banter', 'lines', 'story', 'hints', 'sms', 'jobs', 'trailer'];

// recursief: de audio-, sfx- en scene3d-submappen noemen ook bestanden en regels
const jsFiles = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? jsFiles(path.join(d, e.name)) : [path.join(d, e.name)]));
const code = jsFiles(path.join(GAME, 'js')).filter((f) => /\.(js|mjs)$/.test(f) && path.basename(f) !== 'subtitles.js')
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n') + fs.readFileSync(path.join(GAME, 'index.html'), 'utf8')
  // the story data (script.json: recorded lines with rec/voice, humor.*.json) names its clips by spoken text
  + fs.readdirSync(path.join(GAME, 'storydata')).filter((f) => f.endsWith('.json')).map((f) => fs.readFileSync(path.join(GAME, 'storydata', f), 'utf8')).join('\n');
// Source text with JS string escapes undone, so a line can be found by its spoken text.
const codeText = code.replace(/\\(['"\\])/g, '$1');

// --- every key a lookup can ask for. Lookups fall back across manifests
// (story -> lines, sms -> lines/hints) so a key counts for every manifest.
const keys = new Set();
const bubbleTexts = new Set();
for (const e of collect()) {
  for (const s of e.speakers) {
    keys.add(e.manifest === 'npc' ? s : s + '|' + e.text);
    if (s === '~m' || s === '~f') bubbleTexts.add(e.text);
  }
}
// linevoice.bubbleVoice tries the other gender when one is missing
for (const t of bubbleTexts) { keys.add('~m|' + t); keys.add('~f|' + t); }
for (const ex of BANTER) for (const [s, t] of ex.lines) keys.add(SPEAKERS[s] + '|' + t);
for (const list of Object.values(REACTIONS)) for (const [s, t] of list) keys.add(SPEAKERS[s] + '|' + t);
// trailer.js plays its own two clips by path
for (const k of Object.keys(manifest('trailer'))) keys.add(k);

// subtitles.js is left out: it only holds translations, and old Frisian lines
// linger there after an edit.
const textInCode = (t) => codeText.includes(t);

const unusedEntries = [], keptByText = [];
const keptSrc = new Set();
for (const m of MANIFESTS) {
  for (const [k, v] of Object.entries(manifest(m))) {
    const src = path.posix.join(m, v.src);
    if (keys.has(k)) { keptSrc.add(src); continue; }
    const text = k.slice(k.indexOf('|') + 1);
    if (textInCode(text)) { keptByText.push({ m, k }); keptSrc.add(src); continue; }
    unusedEntries.push({ m, k, src });
  }
}

// --- fixed-path clips built in audio.js (wav barks, npc, police, nieuws, jingles)
const audioJs = fs.readFileSync(path.join(GAME, 'js', 'audio.js'), 'utf8');
const fixed = new Set();
for (const [, d, k] of audioJs.matchAll(/variants\('(\w+)', '(\w+)'\)/g)) for (const s of ['', '_v1', '_v2']) fixed.add(`voicelines/${d}/${k}${s}.ogg`);
const arr = (name) => [...audioJs.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'(\w+)'/g)].map((x) => x[1]);
for (const k of arr('POLICE_BARK_KEYS')) for (const v of [0, 1, 2, 3, 4]) fixed.add(`police/${k}_v${v}.ogg`);
for (const k of arr('SIKKOM_AUDIO_KEYS')) for (const v of [0, 1]) fixed.add(`nieuws/${k}_v${v}.ogg`);
const npcN = +audioJs.match(/NPC_PHRASE_AUDIO = Array\.from\(\{ length: (\d+) \}/)[1];
for (let i = 0; i < npcN; i++) for (const v of [0, 1, 2]) fixed.add(`npc/phrase_${i}_v${v}.ogg`);
for (const t of JSON.parse(fs.readFileSync(path.join(AUDIO, 'gmusic', 'manifest.json'), 'utf8')).tracks) fixed.add('gmusic/' + (typeof t === 'string' ? t : t.file));
// Banks this scan does not judge (#1071): atc and radio (lineVoiceFor reads them after 'lines'), and any map
// with its own manifest.json the collector does not know (dayroutine, loopbaan: recorded, shown as text for
// now). Their clips are never deleted here; a src may carry the bank name in front ("atc/x.mp3").
const FOREIGN_BANKS = fs.readdirSync(VL, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !MANIFESTS.includes(e.name) && fs.existsSync(path.join(VL, e.name, 'manifest.json')))
  .map((e) => e.name);
const foreignCount = {};
for (const d of FOREIGN_BANKS) {
  const m = JSON.parse(fs.readFileSync(path.join(VL, d, 'manifest.json'), 'utf8'));
  for (const v of Object.values(m)) {
    if (!v || typeof v.src !== 'string') continue;
    const s = v.src.startsWith(d + '/') ? v.src.slice(d.length + 1) : v.src;
    fixed.add(`voicelines/${d}/${s}`);
    foreignCount[d] = (foreignCount[d] || 0) + 1;
  }
}

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const unusedFiles = [];
for (const f of walk(AUDIO).filter((f) => /\.(mp3|wav|ogg)$/.test(f))) {
  const rel = path.relative(AUDIO, f).split(path.sep).join('/');
  if (fixed.has(rel)) continue;
  if (rel.startsWith('voicelines/') && keptSrc.has(path.relative(VL, f).split(path.sep).join('/'))) continue;
  // any literal path or bare file name in the code (trailer.js, theme.js, audio.js)
  if (code.includes(rel) || code.includes(path.basename(f))) continue;
  unusedFiles.push(f);
}

const size = unusedFiles.reduce((a, f) => a + fs.statSync(f).size, 0);
const byM = {};
for (const e of unusedEntries) byM[e.m] = (byM[e.m] || 0) + 1;
console.log('Unused manifest entries:', unusedEntries.length, JSON.stringify(byM));
console.log('Kept (text still in code, not in the collector):', keptByText.length);
for (const e of keptByText) console.log(`  [${e.m}] ${e.k}`);
console.log('Not judged (own bank, kept):', JSON.stringify(foreignCount));
console.log(`Unused files: ${unusedFiles.length} (${(size / 1048576).toFixed(1)} MB)`);
if (process.argv.includes('-v')) {
  for (const e of unusedEntries) console.log(`  entry [${e.m}] ${e.k}`);
  for (const f of unusedFiles) console.log(`  file ${path.relative(REPO, f)}`);
}

if (del) {
  // Every manifest is cut in memory first (scripts/lib/jsonmembers.mjs keeps the layout of the rest, #1071),
  // then written: one that does not come out exactly right stops the run before anything changes.
  const writes = [];
  for (const m of MANIFESTS) {
    const gone = unusedEntries.filter((e) => e.m === m).map((e) => e.k);
    if (!gone.length) continue;
    for (const name of ['manifest.json', 'tts.json']) {
      const p = path.join(VL, m, name);
      if (!fs.existsSync(p)) continue;
      // a CRLF working tree (autocrlf): cut on LF, write back in the file's own EOL
      const rawFile = fs.readFileSync(p, 'utf8');
      const crlf = rawFile.includes('\r\n');
      const out = dropMembers(rawFile.replace(/\r\n/g, '\n'), gone);
      if (out == null) throw new Error(`${p}: entries could not be cut cleanly, nothing written`);
      writes.push([p, crlf ? out.replace(/\n/g, '\r\n') : out]);
    }
  }
  for (const [p, out] of writes) fs.writeFileSync(p, out);
  for (const f of unusedFiles) {
    if (voicelinesOnly && !path.relative(AUDIO, f).split(path.sep).join('/').startsWith('voicelines/')) continue;
    fs.unlinkSync(f);
  }
  console.log('Deleted.');
}
