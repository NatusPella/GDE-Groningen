// Nieuws en reclame op de radio (29-11): de regels van radioflow.js en de data van radionewsdata.js en radiospotsdata.js.
//   a. de data: minstens 60 nieuwsregels per zenderprofiel, 40 spots, uniek id, Nederlands, geen echt merk (merkenregister), geen winter,
//      elke spot noemt een bestaand fictief bedrijf (de naam staat in de broncode van het spel) en een plek uit de game;
//   b. de frequentie: een bulletin van 2 tot 4 regels per profiel elke 4 tot 8 minuten, een spot elke 3 tot 5 nummers, niet bij het opstarten;
//   c. geen herhaling: dezelfde nieuwsregel niet binnen een uur, nooit twee dezelfde spots (of firma's) achter elkaar;
//   d. niet tijdens een missie of filmpje (blocked), en een geblokkeerde pauze verbruikt niets;
//   e. het nieuws volgt de stadsreacties van de speler; elke zender heeft een profiel; de duur van een spot is 8 tot 15 s;
//   f. de glue in radio.js: een regel zonder opname valt terug op ondertitel en gemurmel, de aanrijroute blijft bij een missie dicht.
//   node scripts/radioflow_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NEWS_LINES, NEWS_PROFILES, STORY_NEWS, NEWS_SPEAKERS } from '../game/js/radionewsdata.js';
import { SPOTS, FIRMS, TONE_BY_PROFILE, AD_VOICES, SPOT_PLACES } from '../game/js/radiospotsdata.js';
import * as F from '../game/js/radioflow.js';
import { CHANNELS } from '../game/js/radiochannels.js';
import { VERANDERINGEN } from '../game/js/citystate.js';
import { parseRealBrands } from './release/rules_audit.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const fails = [];
const ok = (c, name, extra) => { n++; if (!c) fails.push(name + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); };

let seed = 20251129;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// --- a. de data ---------------------------------------------------------------------------------------------------------------------
const profiles = Object.keys(NEWS_PROFILES);
ok(profiles.length >= 5, 'vijf zenderprofielen');
for (const p of profiles) {
  const own = NEWS_LINES.filter((l) => l.profile === p);
  ok(own.length >= 60, p + ': minstens 60 nieuwsregels', own.length);
  const cats = new Set(own.map((l) => l.cat));
  for (const c of ['stad', 'sport', 'weer', 'verkeer', 'regio', 'wereld']) ok(cats.has(c), p + ': categorie ' + c);
}
const allIds = [...NEWS_LINES.map((l) => l.id), ...STORY_NEWS.map((l) => l.id), ...SPOTS.map((s) => s.id)];
ok(new Set(allIds).size === allIds.length, 'alle id\'s zijn uniek');
ok(SPOTS.length >= 40, 'minstens 40 spots', SPOTS.length);
// een scenariozender (Stadion FM, #1496) brengt geen nieuws (every: 99); profileOf valt voor hem veilig terug op 'stad'
for (const c of CHANNELS) ok(c.scenario || Object.values(NEWS_PROFILES).some((p) => p.channels.includes(c.id)), 'zender ' + c.id + ' heeft een nieuwsprofiel');
for (const c of CHANNELS) ok(profiles.includes(F.profileOf(c.id)), 'profileOf geeft een bestaand profiel voor ' + c.id);
ok(F.profileOf('onbekend') === 'stad', 'een onbekende zender valt terug op de stad');

// tekstcontrole: Nederlands, geen echte merken, altijd zomer, "Grunn" nooit "de Grunn"
const brandsMd = read('docs/MERKENREGISTER.md');
const realBrands = parseRealBrands(brandsMd);
ok(realBrands.length > 10, 'het merkenregister levert echte merken', realBrands.length);
const brandRe = realBrands.map((b) => new RegExp(`(?<![\\p{L}\\p{N}])${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu'));
const EN = /\b(the|and|with|you|your|this|that|for the|from|have|will|are)\b/i;
const WINTER = /\b(winter\w*|sneeuw\w*|vorst\w*|ijzel|natuurijs|schaatsbaan|schaats\w*|slee|kerst\w*|gladheid|rijp)\b/i;
const PERSON = /\b(president|minister|premier|koning|koningin)\s+[A-Z]/; // geen echte personen met een titel
const textRows = [
  ...NEWS_LINES.map((l) => ({ id: l.id, text: l.text })),
  ...STORY_NEWS.map((l) => ({ id: l.id, text: l.text })),
  ...SPOTS.map((s) => ({ id: s.id, text: s.text })),
];
for (const r of textRows) {
  ok(typeof r.text === 'string' && r.text.length > 20, r.id + ': een echte tekst');
  ok(!EN.test(r.text), r.id + ': Nederlands, geen Engels', r.text);
  ok(!WINTER.test(r.text), r.id + ': altijd zomer', r.text);
  ok(!/\bde Grunn\b/.test(r.text), r.id + ': Grunn, nooit de Grunn');
  ok(!PERSON.test(r.text), r.id + ': geen echte persoon met titel');
  for (const re of brandRe) ok(!re.test(r.text), r.id + ': geen echt merk (' + re.source + ')', r.text);
}
// nieuwsregels: een korte zin of twee
for (const l of [...NEWS_LINES, ...STORY_NEWS]) { const w = F.wordsOf(l.text); ok(w >= 10 && w <= 42, l.id + ': nieuwsregel van 10 tot 42 woorden', w); }
ok(new Set(NEWS_LINES.map((l) => l.text)).size === NEWS_LINES.length, 'geen twee nieuwsregels met dezelfde tekst');

// de spots: bestaand fictief bedrijf, een plek uit de game, 8 tot 15 s
const gameSrc = fs.readdirSync(path.join(ROOT, 'game', 'js')).filter((f) => f.endsWith('.js')).map((f) => read('game/js/' + f)).join('\n');
const norm = (s) => s.replace(/&/g, 'en').replace(/\s+/g, ' ');
for (const [id, f] of Object.entries(FIRMS)) {
  ok(fs.existsSync(path.join(ROOT, f.bron)), id + ': het bronbestand bestaat', f.bron);
  ok(read(f.bron).includes(f.name) || norm(read(f.bron)).includes(norm(f.name)), id + ': de naam ' + f.name + ' staat in ' + f.bron);
  ok(gameSrc.includes(f.name), id + ': de firma bestaat in de wereld van het spel');
  for (const re of brandRe) ok(!re.test(f.name), id + ': de firmanaam is geen echt merk');
}
const BANNED_FIRMS = /\b(delfstof|pang|rook|gas|wapen|tabak)\b/i; // geen reclame voor wapens, tabak of gaswinning (constitution 6)
for (const s of SPOTS) {
  ok(FIRMS[s.firm], s.id + ': verwijst naar een bestaande firma', s.firm);
  ok(!BANNED_FIRMS.test(FIRMS[s.firm].name), s.id + ': geen gevoelige branche');
  ok(!/\b(wapen|tabak|sigaret|gaswinning|aardgas)\b/i.test(s.text), s.id + ': geen gevoelig onderwerp');
  const name = FIRMS[s.firm].name;
  const t = norm(s.text).toLowerCase();
  ok(t.includes(norm(name).toLowerCase()) || t.includes(norm(name).toLowerCase().replace(/^fietsen /, '')), s.id + ': de tekst noemt het bedrijf', name);
  ok(SPOT_PLACES.includes(s.place) && s.text.includes(s.place), s.id + ': de tekst noemt een plek', s.place);
  const sec = F.speakSeconds(s.text);
  ok(sec >= F.SPOT_SECONDS[0] && sec <= F.SPOT_SECONDS[1], s.id + ': een spot van 8 tot 15 seconden', sec);
  ok(Object.values(AD_VOICES).includes(s.voice), s.id + ': een reclamestem');
  ok(Object.values(TONE_BY_PROFILE).some((t2) => t2.includes(s.tone)), s.id + ': de toon past bij minstens een zender', s.tone);
}
for (const p of SPOT_PLACES) ok(gameSrc.includes(p), 'de plek ' + p + ' bestaat in de game');
for (const p of profiles) {
  const k = SPOTS.filter((s) => (TONE_BY_PROFILE[p] || []).includes(s.tone)).length;
  ok(k >= 8, p + ': genoeg spots die bij de zendertoon passen', k);
}
ok(new Set(SPOTS.map((s) => s.firm)).size >= 15, 'spots voor minstens 15 verschillende bedrijven');
ok(new Set(SPOTS.map((s) => s.text)).size === SPOTS.length, 'geen twee spots met dezelfde tekst');
ok(NEWS_SPEAKERS.length >= 2 && Object.keys(AD_VOICES).length >= 2, 'minstens twee nieuwslezers en twee reclamestemmen');

// --- b. de frequentie ----------------------------------------------------------------------------------------------------------------
// een praatpauze om de `every` nummers van zo'n vier minuten; per pauze is er hooguit een bulletin of een spot
function simulate(channel, { every = 3, hours = 12, recordS = 230, stad = new Set(), blockedAt = () => false } = {}) {
  const flow = F.createFlow();
  const log = [];
  let now = 0;
  const end = hours * 3600;
  let since = 0;
  while (now < end) {
    now += recordS;
    since++;
    // zoals audio/radio.js: een pauze na `every` nummers, of eerder als er een bulletin aan de beurt is (newsDueNow)
    const wanted = !blockedAt(now) && F.newsDueNow(flow, { now, channel });
    if (since < every && !wanted) continue;
    F.noteRecords(flow, since);
    since = 0;
    const plan = F.planBreak(flow, { now, channel, stad, blocked: blockedAt(now) }, rng);
    log.push({ now, records: flow.records, plan });
  }
  return { flow, log };
}
for (const c of ['gmusic', 'nachtstreek', 'wierde', 'tokkie', 'veenvuur']) {
  const { log } = simulate(c, { every: 2, hours: 10 });
  const news = log.filter((e) => e.plan && e.plan.kind === 'news');
  const spots = log.filter((e) => e.plan && e.plan.kind === 'spot');
  ok(news.length > 20, c + ': er komt regelmatig nieuws', news.length);
  for (const e of news) ok(e.plan.news.items.length >= F.NEWS_ITEMS[0] && e.plan.news.items.length <= F.NEWS_ITEMS[1], c + ': een bulletin van 2 tot 4 regels', e.plan.news.items.length);
  for (let i = 1; i < news.length; i++) {
    const gap = news[i].now - news[i - 1].now;
    const [lo, hi] = F.NEWS_EVERY_S[F.profileOf(c)];
    ok(gap >= lo - 1, c + ': nooit sneller dan het vaste interval', gap);
    ok(gap >= 4 * 60 - 1 && gap <= 8 * 60 + 230, c + ': een bulletin elke 4 tot 8 minuten (het interval plus het eind van een nummer)', gap);
  }
  ok(spots.length > 10, c + ': er komen spots', spots.length);
  // niet bij het opstarten: de eerste spot pas na SPOT_MIN_RECORDS_FIRST nummers
  ok(spots[0].records >= F.SPOT_MIN_RECORDS_FIRST, c + ': geen spot bij het opstarten', spots[0].records);
  for (let i = 1; i < spots.length; i++) {
    const gap = spots[i].records - spots[i - 1].records;
    ok(gap >= F.SPOT_EVERY_RECORDS[0], c + ': een spot hoogstens elke 3 nummers', gap);
    ok(gap <= F.SPOT_EVERY_RECORDS[1] + 2, c + ': een spot minstens elke 5 nummers (een pauze om de 2)', gap);
  }
}
{ // elke 3 nummers een pauze: een spot elke 3 tot 5 nummers, afgerond op een pauze
  const { log } = simulate('gmusic', { every: 3, hours: 8 });
  const spots = log.filter((e) => e.plan && e.plan.kind === 'spot');
  for (let i = 1; i < spots.length; i++) { const gap = spots[i].records - spots[i - 1].records; ok(gap >= 3 && gap <= 6, 'every 3: gap ' + gap); }
  ok(log.every((e) => !(e.plan && e.plan.kind === 'spot') || e.records >= 4), 'every 3: geen spot voor het vierde nummer');
}

// --- c. geen herhaling ---------------------------------------------------------------------------------------------------------------
for (const c of ['gmusic', 'nachtstreek', 'wierde', 'tokkie', 'veenvuur']) {
  const { log } = simulate(c, { every: 2, hours: 20 });
  const lastHeard = new Map();
  for (const e of log) {
    if (!e.plan || e.plan.kind !== 'news') continue;
    for (const it of e.plan.news.items) {
      if (lastHeard.has(it.id)) ok(e.now - lastHeard.get(it.id) >= F.NEWS_NO_REPEAT_S, c + ': ' + it.id + ' komt niet binnen een uur terug', e.now - lastHeard.get(it.id));
      lastHeard.set(it.id, e.now);
    }
    const ids = e.plan.news.items.map((i) => i.id);
    ok(new Set(ids).size === ids.length, c + ': geen regel tweemaal in een bulletin');
    const cats = e.plan.news.items.map((i) => i.cat);
    ok(new Set(cats).size >= Math.min(2, cats.length), c + ': een bulletin heeft afwisseling', cats);
  }
  const spots = log.filter((e) => e.plan && e.plan.kind === 'spot').map((e) => e.plan.spot);
  for (let i = 1; i < spots.length; i++) {
    ok(spots[i].id !== spots[i - 1].id, c + ': nooit dezelfde spot twee keer achter elkaar');
    ok(spots[i].firm !== spots[i - 1].firm, c + ': nooit dezelfde firma twee keer achter elkaar', spots[i].firm);
  }
  for (let i = 0; i < spots.length; i++) {
    const recent = spots.slice(Math.max(0, i - 5), i).map((s) => s.id);
    ok(!recent.includes(spots[i].id), c + ': een spot komt niet binnen vijf spots terug', spots[i].id);
    ok((TONE_BY_PROFILE[F.profileOf(c)] || []).includes(spots[i].tone), c + ': de spot past bij de zendertoon', spots[i].tone);
  }
  ok(new Set(spots.map((s) => s.id)).size >= 8, c + ': de zender draait verschillende spots');
}

// --- d. niet tijdens een missie of filmpje ---------------------------------------------------------------------------------------------
{
  const flow = F.createFlow();
  F.noteRecords(flow, 10);
  for (let i = 0; i < 20; i++) ok(F.planBreak(flow, { now: 10000 + i * 100, channel: 'gmusic', blocked: true }, rng) === null, 'geblokkeerd: geen nieuws of reclame');
  ok(flow.bulletins === 0 && flow.spots === 0 && flow.heard.size === 0, 'een geblokkeerde pauze verbruikt niets');
  const after = [20000, 20300, 20600].map((now) => F.planBreak(flow, { now, channel: 'gmusic', blocked: false }, rng)).find((x) => x && x.kind === 'news');
  ok(!!after, 'na de missie komt het nieuws weer');
  // een tijdlijn met een missie van 20 minuten: daarin klinkt niets
  const { log } = simulate('gmusic', { every: 2, hours: 6, blockedAt: (t) => t > 7200 && t < 8400 });
  ok(log.filter((e) => e.now > 7200 && e.now < 8400).every((e) => !e.plan), 'tijdens de missie geen nieuws en geen reclame');
  ok(log.filter((e) => e.now >= 8400 && e.plan).length > 0, 'na de missie gaat het weer door');
}

// --- e. de stad van de speler --------------------------------------------------------------------------------------------------------
{
  const ids = new Set(VERANDERINGEN.map((v) => v.id));
  for (const l of STORY_NEWS) ok(ids.has(l.change), l.id + ': volgt een bestaande stadsverandering', l.change);
  const heard = new Set();
  const { log } = simulate('gmusic', { every: 2, hours: 12, stad: new Set() });
  for (const e of log) if (e.plan && e.plan.kind === 'news') for (const i of e.plan.news.items) ok(i.cat !== 'verhaal', 'zonder doorgevoerde verandering geen verhaalnieuws');
  const { log: log2 } = simulate('gmusic', { every: 2, hours: 12, stad: new Set(['kraam_soep_vismarkt', 'poster_bakkiestunt']) });
  for (const e of log2) if (e.plan && e.plan.kind === 'news') for (const i of e.plan.news.items) if (i.cat === 'verhaal') heard.add(i.id);
  ok(heard.size === 2 && heard.has('nw_verhaal_kraam_soep_vismarkt') && heard.has('nw_verhaal_poster_bakkiestunt'), 'het nieuws over de stad volgt wat de speler deed', [...heard]);
  // twee spelers, twee steden: de stroom van de een raakt die van de ander niet
  const a = simulate('gmusic', { every: 2, hours: 4, stad: new Set(['kraam_soep_vismarkt']) });
  const b = simulate('gmusic', { every: 2, hours: 4, stad: new Set() });
  ok(a.flow !== b.flow && a.flow.heard !== b.flow.heard, 'elke speler heeft zijn eigen radiostroom');
}

// --- f. de glue in radio.js ----------------------------------------------------------------------------------------------------------
{
  const src = read('game/js/radio.js');
  ok(/from '\.\/radioflow\.js'/.test(src) && /planBreak\(FLOW/.test(src), 'radio.js vraagt radioflow wat er komt');
  ok(/if \(!v && line\.fallbackText\) return talkText\(w, line\)/.test(src), 'een regel zonder opname valt terug op ondertitel en gemurmel');
  ok(/function startBreak[\s\S]{0,200}busy\(w\)\) \{ done\(\)/.test(src), 'een pauze tijdens een missie of filmpje slaat het praatblok over');
  ok(/stad: stadDone\(\)/.test(src) && /getStadSave/.test(src), 'het stadsnieuws volgt de stadsstand van de eigen speler');
  ok(/const ducked = /.test(src) && /w\.mission\.phase === 'active'/.test(src), 'een lopende missie dimt de radio');
}

if (fails.length) { console.log(fails.slice(0, 40).join(String.fromCharCode(10))); console.log(`radioflow_test: ${fails.length} van ${n} mislukt`); process.exit(1); }
console.log(`radioflow_test: ${n} controles ok`);
