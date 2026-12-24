// Spraakdekking (29-11): lijst ALLE tekst die de speler als gesproken regel krijgt, met spreker, bron en
// context, en controleert per regel of er een opname bestaat onder EXACT de sleutel '<spreker>|<tekst>'
// (de sleutel van game/js/voicebank.js, met SPEAKER_ALIAS en de beletselteken-alias).
//
// Bronnen (in volgorde; een sleutel telt één keer):
//   script    game/storydata/script.json, elke regel per scène (soort + kanaal)
//   collect   scripts/voicelines_collect.mjs (alle geregistreerde tabellen: bubbels, bijbaantjes, radio, ...)
//   inline    elke inline [spreker, tekst]-paar in game/js/*.js dat niet in de twee bronnen hierboven zit
//             (missieregels, kaartregels, voetbalbeats): hier zitten de gaten die de verzamelaar niet kent
// Status per regel: gedekt | ontbreekt | stil (bewust, met reden) | sleutelverschil (opname bestaat onder een
// licht afwijkende sleutel: leestekens, spaties, apostrof, accent) | schaduw (oude terugvaltekst; script.json wint).
//   node scripts/audio/spraakdekking.mjs            samenvatting
//   node scripts/audio/spraakdekking.mjs --json     volledige registry als JSON op stdout
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect, isVoicedOrWaiting, WACHT, REPO } from '../voicelines_collect.mjs';
import { voiceSpeaker, withEllipsisAliases } from '../../game/js/voicebank.js';

const VL = path.join(REPO, 'game', 'audio', 'voicelines');
const JS = path.join(REPO, 'game', 'js');

// --- manifesten: alle banken, met de alias van de bank (leest shards.json als die er is)
export const BANKS = {};
for (const d of fs.readdirSync(VL)) {
  const dir = path.join(VL, d);
  const shardsFile = path.join(dir, 'shards.json');
  if (fs.existsSync(shardsFile)) {
    const idx = JSON.parse(fs.readFileSync(shardsFile, 'utf8'));
    const merged = {};
    for (const s of idx.shards || []) {
      const sp = path.join(dir, s);
      if (fs.existsSync(sp)) Object.assign(merged, JSON.parse(fs.readFileSync(sp, 'utf8')));
    }
    BANKS[d] = merged;
  } else {
    const p = path.join(dir, 'manifest.json');
    if (fs.existsSync(p)) BANKS[d] = withEllipsisAliases(JSON.parse(fs.readFileSync(p, 'utf8')));
  }
}
const ALL_KEYS = new Set(Object.values(BANKS).flatMap((m) => Object.keys(m)));

// Sleutelnormalisatie voor de diagnose 'bestaat onder een afwijkende sleutel' (de game zelf vergelijkt exact).
export const norm = (s) => String(s || '')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[‘’ʼ`´]/g, "'").replace(/[“”]/g, '"')
  .replace(/[–—]/g, '-').replace(/…/g, '...')
  .replace(/[\s ]+/g, ' ').replace(/[.,!?;:"'()\-]+/g, '').trim().toLowerCase();
const NORM_KEYS = new Map();
for (const k of ALL_KEYS) {
  const i = k.indexOf('|');
  NORM_KEYS.set(norm(voiceSpeaker(k.slice(0, i))) + '|' + norm(k.slice(i + 1)), k);
}

// is er een opname onder deze exacte sleutel (of onder de alias van de spreker), in een willekeurige bank?
export function hasRecording(speaker, text) {
  const cands = [speaker, voiceSpeaker(speaker), '~m', '~f'];
  if (cands.some((s) => ALL_KEYS.has(s + '|' + text))) return true;
  return WACHT.has(speaker + '|' + text);
}
export function nearKey(speaker, text) {
  return NORM_KEYS.get(norm(voiceSpeaker(speaker)) + '|' + norm(text)) || null;
}

// --- bewust stil
const STIL_FILE = path.join(REPO, 'scripts', 'voice_stil.json');
const STIL = new Map((fs.existsSync(STIL_FILE) ? JSON.parse(fs.readFileSync(STIL_FILE, 'utf8')).stil : []).map((x) => [x.text, x.why]));
// Een stap met `silent: true` in storyarc_nieuw.js: zijn telefoonteksten worden nooit voorgelezen (smsvoice, collect).
const SILENT_FILES = { 'storyarc_nieuw.js': 'stappen met silent: true; de appjes en berichten worden nooit voorgelezen (stille appjes, ontwerp #93)' };
// Oude terugvalteksten in missionstory*.js: de speler krijgt de tekst uit script.json (de nieuwe verhaalroute).
const SHADOW_FILES = /^missionstory(_akte\d)?\.js$/;

const NAMES = { T: 'Tammo', A: 'Anita', V: 'Rikus', rikus: 'Rikus', jelle: 'Jelle Terpstra', berend: 'Berend Bos', mem: 'Mem Terpstra', trijntje: 'Oma Trijntje', sjabbe: 'Sjabbe', beppe: 'Beppe', tammo: 'Tammo', tessa: 'Anita', anita: 'Anita', femke: 'Femke', henk: 'Henk', durk: 'Durk', douwe: 'Douwe', N: null };

const bronOfArea = (a) => {
  if (/Telefoon|Berichten/.test(a)) return 'telefoon';
  if (/[Rr]adio|Voetbalcommentaar|nieuws/.test(a)) return 'radio';
  if (/Hints|HUD|Keuze/.test(a)) return 'hint';
  if (/Voetganger|Straat|Wereld|Water|Politie|figurant|Duiven|bewakers|Kermis|Padel|Carbid/.test(a)) return 'bark';
  if (/Bijbaan|Rondvaart/.test(a)) return 'bijbaan';
  if (/Intro/.test(a)) return 'intro';
  if (/Missie|scène|Terugkeer|Carrière|Na het verhaal|Ommeland|verteller/.test(a)) return 'cutscene';
  return 'overig';
};
const bronOfScene = (sc, l) => (l.channel === 'radio' ? 'radio' : l.channel === 'telefoon' ? 'telefoon' : ({ intro: 'intro', outro: 'outro', replay: 'outro', opening: 'cutscene', key: 'cutscene', bridge: 'cutscene', side: 'bijbaan', radio: 'radio', banter: 'bark', app: 'telefoon', travel: 'cutscene', epilogue: 'cutscene' })[sc.kind] || 'cutscene');

export function buildRegistry() {
  const rows = [];
  const seen = new Set();
  const seenText = new Set();
  const push = (r) => {
    const k = r.speaker + '|' + r.text;
    if (seen.has(k)) return;
    seen.add(k); seenText.add(r.text);
    let status;
    if (r.covered === true) status = 'gedekt';
    else if (r.covered === false && !nearKey(r.speaker, r.text)) status = r.stil ? 'stil' : r.schaduw ? 'schaduw' : 'ontbreekt';
    else if (r.stil) status = 'stil';
    else if (r.schaduw) status = 'schaduw';
    else if (hasRecording(r.speaker, r.text)) status = 'gedekt';
    else if (nearKey(r.speaker, r.text)) status = 'sleutelverschil';
    else status = 'ontbreekt';
    rows.push({ ...r, status });
  };

  // 1. storydata shards (index.json + act-*.json), falling back to script.json
  const storyDir = path.join(REPO, 'game', 'storydata');
  const indexFile = path.join(storyDir, 'index.json');
  let storyScenes = [];
  if (fs.existsSync(indexFile)) {
    const idx = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
    for (const act of idx.acts || []) {
      const bundle = JSON.parse(fs.readFileSync(path.join(storyDir, `act-${act}.json`), 'utf8'));
      storyScenes.push(...(bundle.scenes || []));
    }
  } else {
    storyScenes = JSON.parse(fs.readFileSync(path.join(storyDir, 'script.json'), 'utf8')).scenes;
  }
  for (const sc of storyScenes) {
    for (const l of sc.lines) {
      const speaker = l.voice || l.speaker;
      const stilWhy = l.channel === 'app-stil' ? 'stil appje: wordt nooit voorgelezen (storytext.appsAt: "Never read aloud")' : l.textOnly ? 'textOnly in het script' : STIL.get(l.text);
      push({ bron: l.channel === 'app-stil' ? 'sms-stil' : bronOfScene(sc, l), speaker, text: l.text, file: 'game/storydata/script.json', context: `${sc.id} (${sc.kind}${l.channel ? ', ' + l.channel : ''})${sc.step ? ' stap ' + sc.step : ''}`, scene: sc.id, step: sc.step || null, tag: l.tag || null, stil: stilWhy });
    }
  }
  // 2. verzamelaar
  for (const e of collect()) {
    const speaker = e.speakers[0];
    push({ covered: isVoicedOrWaiting(e), bron: bronOfArea(e.area), speaker, text: e.text, file: 'scripts/voicelines_collect.mjs', context: e.area, tag: e.cast && e.cast.tag ? [].concat(e.cast.tag)[0] : null });
  }
  // 3. inline paren
  const KEYS = Object.keys(NAMES).join('|');
  const re = new RegExp(`\\[\\s*'(${KEYS})'\\s*,\\s*('(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*")`, 'g');
  for (const f of fs.readdirSync(JS).filter((x) => x.endsWith('.js')).sort()) {
    const s = fs.readFileSync(path.join(JS, f), 'utf8');
    for (const m of s.matchAll(re)) {
      let t; try { t = (0, eval)(m[2]); } catch { continue; }
      if (t.length < 12 || !/\s/.test(t)) continue;
      if (seenText.has(t)) continue; // al geregistreerd door script of verzamelaar (andere spreker-naam, bv. 'Tammo (gids)')
      const speaker = NAMES[m[1]];
      const line = s.slice(0, m.index).split('\n').length;
      if (speaker === null) {
        // 'N' = de NPC van de missie: spreker onbekend; een opname onder welke spreker ook telt
        const any = [...ALL_KEYS].some((k) => k.slice(k.indexOf('|') + 1) === t);
        push({ covered: any ? true : undefined, bron: 'briefing', speaker: '(NPC)', text: t, file: `game/js/${f}`, context: `regel ${line}`, stil: SILENT_FILES[f] || null, schaduw: SHADOW_FILES.test(f) });
        continue;
      }
      push({ bron: SILENT_FILES[f] ? 'sms-stil' : /missions?|story|career|banter/.test(f) ? (/career|banter/.test(f) ? 'bark' : 'briefing') : 'overig', speaker, text: t, file: `game/js/${f}`, context: `regel ${line}`, stil: SILENT_FILES[f] || null, schaduw: SHADOW_FILES.test(f) });
    }
  }
  return rows;
}

export function summarize(rows) {
  const by = (key) => {
    const o = {};
    for (const r of rows) { const k = r[key]; (o[k] ??= { totaal: 0, gedekt: 0, ontbreekt: 0, stil: 0, schaduw: 0, sleutelverschil: 0 }); o[k].totaal++; o[k][r.status]++; }
    return o;
  };
  return { totaal: rows.length, perSpreker: by('speaker'), perBron: by('bron') };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = buildRegistry();
  if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
  const s = summarize(rows);
  const table = (title, o, top = 0) => {
    console.log(`\n${title}`);
    const ents = Object.entries(o).sort((a, b) => b[1].ontbreekt - a[1].ontbreekt || b[1].totaal - a[1].totaal).slice(0, top || undefined);
    for (const [k, v] of ents) console.log(`  ${k.padEnd(28)} ${String(v.totaal).padStart(5)}  gedekt ${String(v.gedekt).padStart(5)}  ontbreekt ${String(v.ontbreekt).padStart(4)}  stil ${String(v.stil).padStart(4)}  schaduw ${String(v.schaduw).padStart(3)}  sleutelverschil ${v.sleutelverschil}`);
  };
  console.log(`Spraakdekking: ${s.totaal} regels`);
  table('Per bron', s.perBron);
  table('Per spreker (top 25 op ontbrekend)', s.perSpreker, 25);
}
