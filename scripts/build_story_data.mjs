#!/usr/bin/env node
// Parses the five machine-readable scripts of the new story
// (docs/verhaal/nieuw/09-script-akte1..5.md) into game/storydata/script.json,
// the data the story (storyarc_nieuw.js) plays from.
//   node scripts/build_story_data.mjs          writes game/storydata/script.json
//   node scripts/build_story_data.mjs          writes game/storydata/script.json
//   node scripts/build_story_data.mjs --check  fails when the committed file is stale
// A line is `textOnly` when no recording exists for the exact text (speaker
// name as the voice manifests key it, in the story, lines or banter manifest): it is
// shown as text only. A [BEHOUDEN] line without a recording is a promise broken (ADR 0011):
// it must be documented with a reason in scripts/story_behouden_allow.json, otherwise the
// build fails (#647). No network, no TTS. The scripts' format is described in the header of 09-script-akte1.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withEllipsisAliases } from '../game/js/voicebank.js';
import { parseForm } from '../game/js/dialogueform.js';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(REPO, 'docs', 'verhaal', 'nieuw');
const OUT = path.join(REPO, 'game', 'storydata', 'script.json');
const HUMOR_DIR = path.join(REPO, 'game', 'storydata');
const VL = path.join(REPO, 'game', 'audio', 'voicelines');

// script speaker -> { key: speaker key of the game (storyarc SPEAKERS / missionstory NPC), name: shown, voice: name in the voice manifests }
const sp = (key, name, voice = name) => ({ key, name, voice });
export const SPEAKER_TABLE = {
  TAMMO: sp('T', 'Tammo'),
  TESSA: sp('A', 'Tessa', 'Anita'),
  RIKUS: sp('rikus', 'Rikus'),
  JELLE: sp('jelle', 'Jelle Terpstra'),
  MEM: sp('mem', 'Mem Terpstra'),
  BEPPE: sp('beppe', 'Beppe'),
  'OMA TRIJNTJE': sp('trijntje', 'Oma Trijntje'),
  DURK: sp('durk', 'Durk'),
  DOUWE: sp('douwe', 'Douwe'),
  BEREND: sp('berend', 'Berend Bos'),
  BERT: sp('bert', 'Duivenmelker Bert'),
  SJABBE: sp('sjabbe', 'Sjabbe'),
  SJOERD: sp('sjoerd', 'Sjoerd'),
  HENK: sp('henk', 'Henk'),
  JELMER: sp('jelmer', 'Jelmer'),
  // the streamer of M01 has no name in the opening (#93, too close to Jelle); the recordings keep the voice name Jelmer
  STREAMER: sp('jelmer', 'Streamer', 'Jelmer'),
  GEERT: sp('geert', 'Geert'),
  'KAPITEIN KLAAS': sp('klaas', 'Kapitein Klaas'),
  'DOKTER DIJKSTRA': sp('dijkstra', 'Dokter Dijkstra'),
  'ROTOR ROELF': sp('rotor', 'Rotor Roelf'),
  TORENWACHTER: sp('torenwachter', 'Torenwachter'),
  TERRASGAST: sp('terras', 'Terrasgast'),
  SNACKBARHOUDER: sp('snackbar', 'Snackbarhouder'),
  // new cast: no recordings
  GEESJE: sp('geesje', 'Geesje'),
  LAMMERT: sp('lammert', 'Lammert'),
  ROELFIEN: sp('roelfien', 'Roelfien'),
  EDZO: sp('wubbo', 'Edzo', 'Wubbo'), // G29 (besluit eigenaar 11-12): de brugwachter heet Edzo (de heli blijft Wieken Wubbo); zijn clips staan nog onder Wubbo
  TINUS: sp('tinus', 'Tinus'),
  BEWAARDER: sp('bewaarder', 'Mevrouw Hoving'),
  LOKETBEDIENDE: sp('loketbediende', 'Loketbediende'),
  ACCOUNTMANAGER: sp('accountmanager', 'Accountmanager'),
  JURYLID: sp('jurylid', 'Jurylid'),
  BUSCHAUFFEUR: sp('buschauffeur', 'Buschauffeur'),
  // vervoer (28-11, #1375): geen opnames
  DRIES: sp('dries', 'Dries'),
  ANNEMARIE: sp('annemarie', 'Annemarie'),
  'MEVROUW WASSINK': sp('wassink', 'Mevrouw Wassink'),
  JOCHEM: sp('jochem', 'Jochem Luiken'),
  // lucht (28-11, #1377): de ballonvaarder, geen opname
  GERLOF: sp('gerlof', 'Gerlof Hamminga'),
  // water (28-11, #1376): geen opnames
  WIEBE: sp('wiebe', 'Wiebe Hazenberg'),
  NOOR: sp('noor', 'Noor'),
  'SCHIPPER LAMMERT': sp('schipperlammert', 'Schipper Lammert'),
  DINA: sp('dina', 'Dina'),
  LOODS: sp('loods', 'De loods'),
  // Waddenkust en Lauwersmeer (09-script-wadden.md, #1381): geen opnames
  HETTIE: sp('hettie', 'Hettie'),
  BRAM: sp('bram', 'Bram'),
  MENNO: sp('menno', 'Menno'),
  SIPKE: sp('sipke', 'Sipke'),
  EGBERT: sp('egbert', 'Egbert'),
  // Westerkwartier en Gorecht (09-script-westerkwartier.md, #1384): geen opnames
  JIKKE: sp('jikke', 'Jikke Mulderij', 'Jikke'),
  HIELKE: sp('hielke', 'Hielke Wijbenga', 'Hielke'),
  HENNIE: sp('hennie', 'Hennie Zwiers', 'Hennie'),
  // zijbogen per gebied (09-script-zijbogen.md, #1381 #1382): geen opnames
  AUKJE: sp('aukje', 'Aukje Dijkema', 'Aukje'),
  OKKE: sp('okke', 'Okke Bakker', 'Okke'),
  REINDER: sp('reinder', 'Reinder Smeenge', 'Reinder'),
  ANNECHIEN: sp('annechien', 'Annechien Lanting', 'Annechien'),
  // vervolg Westerkwartier en Gorecht (#1384, 19-12): de Voortuinencommissie van Haren en de Zomerprins van Grijpskerk; geen opnames (docs/verhaal/TTS-NIEUW-19-12-gebied2.md)
  WIETSKE: sp('wietske', 'Wietske Doornbos', 'Wietske'),
  GOSSE: sp('gosse', 'Gosse Hoiting', 'Gosse'),
  // stad Groningen, het grootste dorp (09-script-stad-gebied.md, #1383, 19-12): de Straatkrant en de beiaardier; geen opnames
  RIA: sp('ria', 'Ria Mollema', 'Ria'),
  SIEGER: sp('sieger', 'Sieger Huizinga', 'Sieger'),
  KUSTWACHTER: sp('kustwachter', 'Kustwachter'),
  KERMISEXPLOITANT: sp('kermisexploitant', 'Kermisexploitant'),
  DEURWAARDER: sp('deurwaarder', 'Deurwaarder'),
  STUDENT: sp('student', 'Student'),
  BOER: sp('boer', 'Boer'),
  // hoeve Zeldenrust (28-11, #1373): nieuwe stemmen, nog geen opnames (docs/verhaal/TTS-NIEUW-28-11.md)
  'OOM HINDRIK': sp('boer_hindrik', 'Oom Hindrik'),
  'TANTE AALTJE': sp('tante_aaltje', 'Tante Aaltje'),
  NOTARIS: sp('notaris', 'De notaris'),
  // inspiratiepakket (21-11, VERHAAL-INSPIRATIEPLAN-21-11.md): nieuwe stemmen, nog geen opnames
  VELDKAMP: sp('veldkamp', 'Meneer Veldkamp'),
  ANNEKE: sp('anneke', 'Anneke'),
  LIEKE: sp('lieke', 'Lieke'),
  DAAN: sp('daan', 'Daan'),
  STIEN: sp('stien', 'Stien'),
  FEMKE: sp('femke', 'Femke'),
  // chapter line 28-11 (H2 and H3): new voices, no recordings yet (docs/verhaal/TTS-NIEUW-28-11.md)
  SANDER: sp('sander', 'Sander Poelman'),
  'HOOFDAGENT WOLTHUIS': sp('hilda', 'Hoofdagent Wolthuis'),
  HAYO: sp('hayo', 'Hayo Prins'),
  // de stad als derde hoofdpersoon (gebied stad, #1383, 29-11): geen opnames (docs/verhaal/TTS-NIEUW-29-11-stad.md)
  KOOS: sp('koos', 'Koos Zijlema'),
  HIDDE: sp('hidde', 'Hidde Stelling'),
  FLORIS: sp('floris', 'Floris Veltman'),
  // audit 13-12 (dubbele achternamen): de conciërge heet Venema en de buurvrouw Sikkema; hun clips staan nog onder de oude naam
  BOELENS: sp('boelens', 'Mevrouw Venema', 'Mevrouw Boelens'),
  WIERSMA: sp('wiersma', 'Mevrouw Sikkema', 'Mevrouw Wiersma'),
  // de stad, vervolg (#1383, 16-12): de terreinknecht van de Euroborg en de schipper van de Oosterhaven; geen opnames (docs/verhaal/TTS-NIEUW-16-12-stad.md)
  SIEBE: sp('siebe', 'Siebe Lubbers'),
  WOBBE: sp('wobbe', 'Wobbe Reitsma'),
  // voetbal (09-script-voetbal.md, #1374): geen opnames
  ALBERT: sp('albert', 'Albert Teuben'),
  EPPO: sp('eppo', 'Eppo Rozema'),
  HILBRAND: sp('hilbrand', 'Hilbrand'),
  DEVRIES: sp('devries', 'Mevrouw De Vries-Jansen'),
  JAAP: sp('jaap', 'Jaap Roorda'),
  // Hogeland en Veenkoloniën (09-script-hogeland.md, #1382): negen nieuwe bijfiguren, geen opnames
  YPIE: sp('ypie', 'Ypie Boekema'),
  'BOER FOPPE': sp('foppe', 'Boer Foppe'),
  EELKO: sp('eelko', 'Eelko'),
  MINTJE: sp('mintje', 'Mintje'),
  MARTEN: sp('marten', 'Marten'),
  HARMKE: sp('harmke', 'Harmke'),
  JANTINA: sp('jantina', 'Jantina'),
  JURRIEN: sp('jurrien', 'Jurrien'),
  GEA: sp('gea', 'Gea'),
  // 40-uurbrief H4, H11, H12 (09-script-u40-h4h11h12.md): de bewaker van het museum, geen opname
  'DE BEWAKER': sp('bewaker', 'De bewaker'),
  // verhaaldiepte H5, H6, H12 (09-script-diepte-erf-veld.md): agent Joost Ensing, geen opname
  JOOST: sp('joost', 'Joost Ensing'),
  // verdieping stad en lucht (09-script-diepte-stad-lucht.md, 29-11): de wijkagent, geen opname
  TJEERD: sp('tjeerd', 'Wijkagent Bolhuis'),
  // hoofdstuk 11 tot en met 16 en het slot (09-script-h11h16.md): geen opnames; nieuwe sprekers komen hier
  // Deel 4 (09-script-akte6.md): no recordings
  WILLEMIEN: sp('willemien', 'Willemien'),
  BUURVROUW: sp('buurvrouw', 'Buurvrouw'),
  // de opname van "Nee!" staat in de lines-bank onder de stem "Kind" (#647)
  'KIND IN HET PUBLIEK': sp('kind', 'Kind in het publiek', 'Kind'),
};

const LINE = /^([A-ZÄËÏÖÜ][A-ZÄËÏÖÜ0-9 .'’\/&→-]*?(?: \([^)]*\))?): (.+?)(?: \[(BEHOUDEN|NIEUW)\])?\s*$/;
const CHANNEL = { radio: 'radio', telefoon: 'telefoon', stil: 'app-stil' };

const manifests = {};
function manifest(name) {
  if (!manifests[name]) {
    const p = path.join(VL, name, 'manifest.json');
    manifests[name] = fs.existsSync(p) ? withEllipsisAliases(JSON.parse(fs.readFileSync(p, 'utf8'))) : {};
  }
  return manifests[name];
}
// where the exact line is recorded: the story, lines or banter manifest (storytext.js plays from the same three)
const REC_MANIFESTS = ['story', 'lines', 'banter'];
const recordingOf = (voice, text) => REC_MANIFESTS.find((m) => manifest(m)[voice + '|' + text]) || null;

// the story step a scene belongs to: Mnn.k -> Mnn, Tn[.k] -> Tn, C00.k -> M00, E1/E2 -> E
function stepOf(id) {
  let m;
  if ((m = /^M(\d\d)\./.exec(id))) return 'M' + m[1];
  if ((m = /^T(\d)/.exec(id))) return 'T' + m[1];
  if ((m = /^([NJFKWDVLZ])(\d+)(?:\.|$)/.exec(id))) return m[1] + m[2];
  if (/^C00\./.test(id)) return 'M00';
  // new steps of the chapter line (28-11): h<chapter>-<name>[.k] -> h<chapter>-<name>
  if ((m = /^(h\d+[a-z]*-[a-z0-9]+)(?:\.|$)/.exec(id))) return m[1];
  // verdieping stad en lucht (29-11): d10x-, d11x-, d16x- en dlx-
  if ((m = /^((?:d\d+x|dlx)-[a-z0-9]+)(?:\.|$)/.exec(id))) return m[1];
  if (/^E\d$/.test(id)) return 'E';
  return null;
}

function kindOf(id, title) {
  if (/^C00\./.test(id)) return 'opening';
  if (/^R\d/.test(id)) return 'radio';
  if (/^A\d/.test(id)) return 'app';
  if (/^B\d/.test(id)) return 'banter';
  if (/^S\d/.test(id)) return 'side';
  if (/^O\d/.test(id)) return 'bridge';
  if (/^T\d/.test(id)) return /herhaling/.test(title) ? 'replay' : /instappen|intro/.test(title) ? 'intro' : /aankomst/.test(title) ? 'outro' : 'travel';
  if (/^E\d/.test(id)) return 'epilogue';
  if (/Autogesprek/.test(title)) return 'banter';
  if (/: intro\b/.test(title)) return 'intro';
  if (/: outro\b/.test(title)) return 'outro';
  if (/: herhaling\b/.test(title)) return 'replay';
  return 'key';
}

// De humorkeuze (#1134 en docs/verhaal/SCHRIJFREGELS-21-11.md): een nieuwe of herschreven komische beat heeft drie varianten en een
// veilige neutrale terugval in game/storydata/humor.json; `chosen` (0, 1, 2 of 'neutral') is de variant die het spel gebruikt.
// De bron (de 09-scripts) draagt een van de teksten; de build zet de gekozen tekst in de regel en geeft hem het label 'humor'.
export function readHumor(dir = HUMOR_DIR) {
  // humor.json en per akte een eigen bestand humor.<naam>.json (zodat parallel werk elkaar niet in de weg zit)
  const beats = [];
  if (!fs.existsSync(dir)) return { beats };
  for (const f of fs.readdirSync(dir).filter((x) => /^humor(\.[a-z0-9]+)?\.json$/.test(x)).sort()) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (!j || !Array.isArray(j.beats)) throw new Error(f + ': "beats" ontbreekt');
    for (const b of j.beats) beats.push({ ...b, file: f });
  }
  return { beats };
}
export const humorText = (b) => (b.chosen === 'neutral' ? b.neutral : b.variants[b.chosen]);
function applyHumor(scenes) {
  for (const b of readHumor().beats) {
    const sc = scenes.find((q) => q.id === b.scene);
    if (!sc) throw new Error('humor.json: scène ' + b.scene + ' bestaat niet (' + b.id + ')');
    const all = [...b.variants, b.neutral];
    const l = sc.lines.find((x) => all.includes(x.text) && (!b.speaker || x.who === b.speaker));
    if (!l) throw new Error('humor.json: ' + b.id + ' vindt geen regel in ' + b.scene + ' met een van de varianten');
    l.text = humorText(b);
    l.humor = b.id;
    l.tag = 'NIEUW';
  }
}

export function parseScripts() {
  const files = fs.readdirSync(SRC).filter((f) => /^09-script-(akte\d|voetbal|h4h6|h7h10|h11h16|hogeland|wadden|westerkwartier|zijbogen|stad-gebied|u40-loopbanen|u40-kennismaking|u40-h4h11h12|diepte-begin|diepte-erf-veld|diepte-dienst-water|diepte-stad-lucht)\.md$/.test(f)).sort();
  const scenes = [];
  for (const f of files) {
    const act = f === '09-script-voetbal.md' ? 6 : (f === '09-script-h4h6.md' || f === '09-script-h7h10.md') ? 2 : f === '09-script-h11h16.md' ? 5 : f === '09-script-hogeland.md' ? 2 : f === '09-script-wadden.md' ? 3 : f === '09-script-westerkwartier.md' ? 2 : f === '09-script-zijbogen.md' ? 2 : f === '09-script-stad-gebied.md' ? 2 : f === '09-script-u40-kennismaking.md' ? 1 : f === '09-script-u40-loopbanen.md' ? 2 : f === '09-script-u40-h4h11h12.md' ? 2 : f === '09-script-diepte-stad-lucht.md' ? 2 : f === '09-script-diepte-dienst-water.md' ? 2 : f === '09-script-diepte-erf-veld.md' ? 2 : f === '09-script-diepte-begin.md' ? 1 : Number(/akte(\d)/.exec(f)[1]);        // de voetbalscènes (#1374) horen bij Deel 4, na de verhaallijn
    let scene = null;
    for (const raw of fs.readFileSync(path.join(SRC, f), 'utf8').split(/\r?\n/)) {
      const h = raw.match(/^## \[([^\]]+)\] (.*)$/);
      if (h) {
        const parts = h[2].split(' – ');
        const vehicle = parts.length >= 3 ? parts.pop() : '';
        const region = parts.length >= 2 ? parts.pop() : '';
        const title = parts.join(' – ');
        // 09-script-h11h16.md: de akte van een scène is die van het oorspronkelijke verhaal waar zijn stap bij hoort (H11 akte 2, H12 akte 1, H13 akte 3, H14 akte 4, H15 en H16 akte 5)
        // 09-script-hogeland.md (29-11, #1382): H5 tot en met H7 horen bij akte 2, H14 bij akte 4
        const hm = f === '09-script-h11h16.md' || f === '09-script-hogeland.md' || f === '09-script-u40-h4h11h12.md' || f === '09-script-diepte-begin.md' || f === '09-script-diepte-erf-veld.md' ? /^h(\d+)[a-z]?-/.exec(h[1]) : f === '09-script-diepte-dienst-water.md' ? /^d(\d+)x-/.exec(h[1]) : null;
        const sceneAct = hm ? ({ 4: 2, 5: 2, 6: 2, 7: 2, 11: 2, 12: 1, 13: 3, 14: 4, 15: 5, 16: 5 }[Number(hm[1])] || act) : act;
        scene = { id: h[1], act: sceneAct, file: f, title, region, vehicle, step: stepOf(h[1]), kind: kindOf(h[1], title), regie: [], lines: [] };
        scenes.push(scene);
        continue;
      }
      if (!scene) continue;
      const r = raw.match(/^\(regie: (.*)\)\s*$/);
      if (r) { scene.regie.push(r[1]); if (/Gameplay:/.test(r[1])) scene.gameplay = r[1].replace(/^.*Gameplay:\s*/, ''); continue; }
      if (raw.startsWith('>') || raw.startsWith('#') || !raw.trim()) continue;
      const m = raw.match(LINE);
      if (!m) continue;
      const head = m[1].trim();
      const tag = m[3] || '';
      if (head.startsWith('APP ')) {
        const a = /^APP ([A-ZÄËÏÖÜ]+)→([A-ZÄËÏÖÜ]+) \(stil\)$/.exec(head);
        scene.lines.push({ speaker: a ? a[1].charAt(0) + a[1].slice(1).toLowerCase() : head, from: a ? a[1] : '', to: a ? a[2] : '', text: m[2], tag, channel: 'app-stil', textOnly: true, silent: true });
        continue;
      }
      const c = /^(.*?)(?: \(([^)]*)\))?$/.exec(head);
      // dialoogvorm (#1134): {ov=..}, {cut=..} of {pause=..} achter de tekst gaat naar `form`, niet in de tekst
      const pf = parseForm(m[2]);
      const line = { who: c[1], text: pf.text, tag, channel: CHANNEL[c[2]] && c[2] !== 'stil' ? CHANNEL[c[2]] : 'stem' };
      if (pf.form) line.form = pf.form;
      if (c[2] && !CHANNEL[c[2]]) line.manner = c[2];
      scene.lines.push(line);
    }
  }
  applyHumor(scenes);
  return scenes;
}

// radio and app scenes hang on a step: after the step before them in the file,
// or at the start of the step when they sit between two scenes of one step
function anchor(scenes) {
  scenes.forEach((s, i) => {
    if (s.step || (s.kind !== 'radio' && s.kind !== 'app' && s.kind !== 'banter' && s.kind !== 'side' && s.kind !== 'bridge')) return;
    let prev = null, next = null;
    for (let j = i - 1; j >= 0; j--) if (scenes[j].step) { prev = scenes[j].step; break; }
    // what comes after the scene: a banter or replay line of the step before it does not count
    for (let j = i + 1; j < scenes.length; j++) if (scenes[j].step && scenes[j].kind !== 'banter' && scenes[j].kind !== 'replay') { next = scenes[j].step; break; }
    if (s.kind === 'banter') { s.pool = s.id; s.step = prev || next; return; }
    if (s.kind === 'side') { s.step = prev || next; return; }
    if (prev && prev === next) s.anchor = { at: 'start', step: prev };
    else if (prev) s.anchor = { at: 'after', step: prev };
    else s.anchor = { at: 'start', step: next };
    s.step = s.anchor.step;
  });
}

// A mission's first scene is its intro and its last story scene its outro, also when the script
// does not say so in the title (the intro is where the mission starts, the outro plays at the end).
function roles(scenes) {
  for (const step of new Set(scenes.map((s) => s.step))) {
    const own = scenes.filter((s) => s.step === step && /^M\d\d\.\d$/.test(s.id) && !s.anchor && (s.kind === 'key' || s.kind === 'intro' || s.kind === 'outro'));
    if (!own.length) continue;
    if (!own.some((s) => s.kind === 'intro')) {
      const first = own.find((s) => /\.1$/.test(s.id)) || own[0];
      if (first.kind === 'key') first.kind = 'intro';
    }
    if (!own.some((s) => s.kind === 'outro')) {
      const last = [...own].reverse().find((s) => s.kind === 'key');
      if (last) last.kind = 'outro';
    }
  }
}

export function build() {
  const scenes = parseScripts();
  anchor(scenes);
  roles(scenes);
  const unknown = new Set();
  const behoudenMissing = [];
  for (const s of scenes) {
    s.lines = s.lines.map((l) => {
      if (l.channel === 'app-stil') return l;
      const spk = SPEAKER_TABLE[l.who];
      if (!spk) { unknown.add(l.who); return { speaker: l.who, text: l.text, tag: l.tag, channel: l.channel, textOnly: true }; }
      const rec = recordingOf(spk.voice, l.text);
      const recorded = !!rec;
      if (l.tag === 'BEHOUDEN' && !recorded) behoudenMissing.push({ scene: s.id, speaker: spk.name, voice: spk.voice, text: l.text });
      const out = { speaker: spk.name, key: spk.key, text: l.text, tag: l.tag, channel: l.channel, textOnly: !recorded };
      if (l.manner) out.manner = l.manner;
      if (l.humor) out.humor = l.humor;
      if (l.form) out.form = l.form;
      if (rec) out.rec = rec;
      if (spk.voice !== spk.name) out.voice = spk.voice;
      return out;
    });
  }
  if (unknown.size) throw new Error('unknown speakers in the scripts: ' + [...unknown].join(', '));
  const data = {
    note: 'Generated by scripts/build_story_data.mjs from docs/verhaal/nieuw/09-script-akte*.md. Do not edit by hand.',
    speakers: Object.fromEntries(Object.values(SPEAKER_TABLE).map((s) => [s.key, { name: s.name, voice: s.voice }])),
    scenes: scenes.map((s) => {
      const o = { id: s.id, title: s.title, act: s.act, region: s.region, vehicle: s.vehicle, step: s.step, kind: s.kind };
      if (s.anchor) o.anchor = s.anchor;
      if (s.pool) o.pool = s.pool;
      if (s.gameplay) o.gameplay = s.gameplay;
      o.regie = s.regie;
      o.lines = s.lines;
      return o;
    }),
  };
  return { data, behoudenMissing };
}

const NAMECARD = { 'duivenmelker bert': 'bert', 'durk & douwe': 'durk', 'jelle terpstra': 'jelle', 'mevrouw hoving': 'bewaarder', sjabbe: 'sjabbe', tessa: 'anita', tammo: 'tammo', berend: 'berend', rikus: 'rikus' };
const EMBEDDED_APP_AT = { 'M21.2': 'start' };
const APP_SCHEDULE = {
  'A1.1': [['M02', 'after'], ['M03', 'after'], ['M05', 'start'], ['M06', 'start'], ['M03', 'start']],
  'A2.1': [['M07', 'after'], ['M10', 'after'], ['M10', 'after'], ['M11', 'after'], ['M11', 'after'], ['M08', 'start']],
  'A3.1': [['M15', 'after'], ['M15', 'after'], ['M16', 'after'], ['M16', 'after'], ['M16', 'after']],
  'A4.1': [['M19', 'after'], ['M19', 'after'], ['M19', 'after'], ['M19', 'after']],
  'A2.2': [['M08', 'after'], ['M08', 'after'], ['M08', 'after'], ['M08', 'after'], ['M08', 'after'], ['M08', 'after'], ['M10', 'after'], ['M10', 'after'], ['M10', 'after']],
  'A3.4': [['M14', 'after'], ['M14', 'after'], ['M14', 'after'], ['M14', 'after'], ['M15', 'after'], ['M15', 'after'], ['M15', 'after']],
  'A4.2': [['M18', 'after'], ['M18', 'after'], ['M18', 'after']],
};
const APP_NAMES = { FEMKE: 'Femke', TESSA: 'Tessa', TAMMO: 'Tammo', MEM: 'Mem', RIKUS: 'Rikus', JELLE: 'Jelle', SJOERD: 'Sjoerd', SJABBE: 'Sjabbe', HENK: 'Henk', BEREND: 'Berend' };

// Pre-extract CHARACTERS name-card keys from scene regie annotations so runtime bundles can omit regie arrays.
function extractCardKeys(regie) {
  const out = {};
  for (const r of regie || []) {
    const m = /Naamkaart(?: voor)?:? ([A-ZÄËÏÖÜ&.,' ]+?)(?:\.|\)|,? in beeld|$)/.exec(r);
    if (!m) continue;
    const raw = m[1].trim().toLowerCase();
    const key = NAMECARD[raw];
    if (key) out[key === 'anita' ? 'A' : key === 'tammo' ? 'T' : key] = key;
    if (raw === 'durk & douwe') out.douwe = null;
  }
  return Object.keys(out).length ? out : null;
}

// Pre-compute the silent app schedule so runtime can query appsAt/appSchedule from index.json without loading all acts.
function buildAppSchedule(scenes) {
  const out = [];
  const embedded = new Set();
  for (const s of scenes) {
    if (s.kind === 'app') continue;
    for (const l of s.lines) {
      if (l.channel === 'app-stil' && s.step) {
        embedded.add(l.text);
        out.push({ step: s.step, at: EMBEDDED_APP_AT[s.id] || 'after', from: APP_NAMES[l.from] || l.from, text: l.text });
      }
    }
  }
  for (const s of scenes) {
    if (s.kind !== 'app') continue;
    s.lines.filter((l) => l.channel === 'app-stil').forEach((l, k) => {
      if (embedded.has(l.text)) return;
      const sched = APP_SCHEDULE[s.id];
      const [st, when] = sched ? sched[k] || [] : [s.anchor && s.anchor.step, s.anchor && s.anchor.at];
      if (st && when) out.push({ step: st, at: when, from: APP_NAMES[l.from] || l.from, text: l.text });
    });
  }
  return out;
}

// Partition full story data into a lightweight index.json and per-act bundles (act-1.json .. act-N.json) without regie arrays.
export function buildShards(data) {
  const byAct = new Map();
  const indexScenes = [];
  for (const s of data.scenes) {
    const cards = extractCardKeys(s.regie);
    const konMinder = s.lines.filter((l) => l.speaker === 'Tammo' && /\bkon minder\b/i.test(l.text || '')).length;
    const meta = { id: s.id, act: s.act, step: s.step, kind: s.kind, lines: s.lines.length };
    if (s.anchor) meta.anchor = s.anchor;
    if (s.pool) meta.pool = s.pool;
    if (cards) meta.cards = cards;
    if (konMinder > 0) meta.konMinder = konMinder;
    indexScenes.push(meta);

    const stripped = { id: s.id, title: s.title, act: s.act, region: s.region, vehicle: s.vehicle, step: s.step, kind: s.kind };
    if (s.anchor) stripped.anchor = s.anchor;
    if (s.pool) stripped.pool = s.pool;
    if (s.gameplay) stripped.gameplay = s.gameplay;
    if (cards) stripped.cards = cards;
    stripped.lines = s.lines;
    if (!byAct.has(s.act)) byAct.set(s.act, []);
    byAct.get(s.act).push(stripped);
  }
  const acts = [...byAct.keys()].sort((a, b) => a - b);
  const index = {
    acts,
    speakers: data.speakers,
    scenes: indexScenes,
    apps: buildAppSchedule(data.scenes),
  };
  const bundles = {};
  for (const act of acts) {
    bundles[`act-${act}.json`] = { act, scenes: byAct.get(act) };
  }
  return { index, bundles };
}

function summary(data) {
  const lines = data.scenes.flatMap((s) => s.lines);
  const textOnly = lines.filter((l) => l.textOnly).length;
  return { scenes: data.scenes.length, lines: lines.length, textOnly, recorded: lines.length - textOnly, silentApps: lines.filter((l) => l.channel === 'app-stil').length };
}

const BEHOUDEN_ALLOW = path.join(REPO, 'scripts', 'story_behouden_allow.json');

// [BEHOUDEN] belooft een opname: dezelfde tekst staat in de code, want anders is de opname stil
// verdwenen (ADR 0011). Een [BEHOUDEN]-regel zonder opname is dus een fout, tenzij hij met een
// reden in scripts/story_behouden_allow.json staat (#647). Een uitzondering die niet meer nodig
// is, is ook een fout: anders rot de lijst dicht en verbergt hij nieuwe gevallen.
export function behoudenProblems(missing, allow = []) {
  const sleutel = (m) => m.scene + '|' + m.text;
  const geoorloofd = new Set(allow.map(sleutel));
  const nogSteeds = new Set(missing.map(sleutel));
  const problemen = [];
  for (const m of missing) if (!geoorloofd.has(sleutel(m))) problemen.push({ soort: 'ontbreekt', ...m });
  for (const a of allow) if (!nogSteeds.has(sleutel(a))) problemen.push({ soort: 'overbodig', ...a });
  return problemen;
}

export function readBehoudenAllow(file = BEHOUDEN_ALLOW) {
  if (!fs.existsSync(file)) return { note: '', allow: [] };
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!json || !Array.isArray(json.allow)) throw new Error(`${file}: "allow" ontbreekt`);
  for (const a of json.allow) {
    if (!a || typeof a.scene !== 'string' || typeof a.text !== 'string' || typeof a.why !== 'string' || !a.why.trim()) {
      throw new Error(`${file}: elke uitzondering heeft scene, text en why`);
    }
  }
  return json;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { data, behoudenMissing } = build();
  // De poort vóór het schrijven: een rode keuring mag script.json niet stil bijwerken.
  let allow;
  try { allow = readBehoudenAllow(); } catch (e) { console.log('FAIL ' + e.message); process.exit(1); }
  const problemen = behoudenProblems(behoudenMissing, allow.allow);
  if (problemen.length) {
    console.log(`[BEHOUDEN] zonder opname buiten scripts/story_behouden_allow.json: ${problemen.length}`);
    for (const p of problemen) {
      console.log(`  ${p.soort === 'overbodig' ? 'overbodig (heeft nu wel een opname)' : 'geen opname'}: [${p.scene}] ${p.voice || ''}: ${p.text}${p.why ? ' - ' + p.why : ''}`);
    }
    console.log(`Neem de regel op (#735) of zet hem met een reden in scripts/story_behouden_allow.json.`);
    process.exit(1);
  }
  const json = JSON.stringify(data, null, 1) + '\n';
  const { index, bundles } = buildShards(data);
  const outDir = path.dirname(OUT);
  const shardOutputs = [
    [path.join(outDir, 'index.json'), JSON.stringify(index)],
    ...Object.entries(bundles).map(([name, obj]) => [path.join(outDir, name), JSON.stringify(obj)]),
  ];
  const zonderCrlf = (tekst) => tekst.replace(/\r\n/g, '\n'); // een Windows-checkout heeft CRLF; de inhoud telt (#647)
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(OUT) || zonderCrlf(fs.readFileSync(OUT, 'utf8')) !== json) { console.log('game/storydata/script.json is stale: run node scripts/build_story_data.mjs'); process.exit(1); }
    for (const [file, content] of shardOutputs) {
      if (!fs.existsSync(file) || zonderCrlf(fs.readFileSync(file, 'utf8')) !== content) {
        console.log(`${path.relative(REPO, file)} is stale: run node scripts/build_story_data.mjs`);
        process.exit(1);
      }
    }
  } else {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(OUT, json);
    for (const [file, content] of shardOutputs) fs.writeFileSync(file, content);
  }
  const s = summary(data);
  console.log(`script.json + ${Object.keys(bundles).length} act shards: ${s.scenes} scenes, ${s.lines} lines (${s.recorded} met opname, ${s.textOnly} alleen tekst, waarvan ${s.silentApps} stille appjes)`);
  if (behoudenMissing.length) {
    console.log(`[BEHOUDEN] zonder opname (nu alleen tekst): ${behoudenMissing.length}, vrijgesteld in scripts/story_behouden_allow.json`);
    for (const l of behoudenMissing) {
      const why = (allow.allow.find((a) => a.scene === l.scene && a.text === l.text) || {}).why || '';
      console.log(`  [${l.scene}] ${l.voice}: ${l.text}${why ? ' - ' + why : ''}`);
    }
  }
}
