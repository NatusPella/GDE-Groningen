// Nieuws en reclame op de radiozenders (29-11): wanneer komt er een nieuwsbulletin of een reclamespot, en welke. Puur en node-veilig
// (geen DOM, geen audio, geen opslag): radio.js (de glue) vraagt bij elke praatpauze wat er komt en speelt het; de data staat in
// radionewsdata.js (nieuws per zenderprofiel) en radiospotsdata.js (spots voor bedrijven uit de wereld). scripts/radioflow_test.mjs bewijst
// de regels: de frequentie, geen herhaling binnen een uur, nooit twee dezelfde spots achter elkaar, niet bij het opstarten, niet tijdens
// een missie of filmpje, en dat elke spot een bestaand bedrijf noemt.
//
// Samen spelen: de radio is lokaal per speler (elke speler kiest zijn zender). De stroom en de teller zijn dus van de eigen sessie, en het
// nieuws over de stad volgt de stadsreacties (citystate.js `doorgevoerd`) van de speler zelf: een gast hoort zijn eigen stad.
import { NEWS_LINES, NEWS_PROFILES, STORY_NEWS } from './radionewsdata.js';
import { SPOTS, FIRMS, TONE_BY_PROFILE } from './radiospotsdata.js';

// Nieuws: een bulletin van 2 tot 4 regels, per profiel elke zoveel seconden (spelseconden, de wereldklok staat stil in een menu).
export const NEWS_EVERY_S = { stad: [240, 420], nacht: [360, 480], land: [300, 480], jong: [240, 360], zwaar: [300, 480] };
export const NEWS_ITEMS = [2, 4];
export const NEWS_NO_REPEAT_S = 3600; // dezelfde nieuwsregel komt binnen een uur niet terug (zolang er andere zijn)
// Reclame: een spot elke 3 tot 5 nummers, nooit bij het opstarten, nooit dezelfde als de vorige of dezelfde firma twee keer achter elkaar.
export const SPOT_EVERY_RECORDS = [3, 5];
export const SPOT_MIN_RECORDS_FIRST = 4; // eerst zoveel nummers luisteren voor de eerste spot: niet bij het opstarten
export const SPOT_HISTORY = 14;          // zoveel spots voor een herhaling
export const SPOT_SECONDS = [8, 15];     // de duur van een spot; zonder opname schat de radio hem uit de tekst

const profileByChannel = {};
for (const [p, d] of Object.entries(NEWS_PROFILES)) for (const c of d.channels) profileByChannel[c] = p;
// een zender zonder eigen profiel (een nieuwe) valt terug op de stad
export const profileOf = (channelId) => profileByChannel[channelId] || 'stad';

const between = (rng, [lo, hi]) => lo + rng() * (hi - lo);
const pickInt = (rng, [lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1));

// De duur van een tekst die gesproken wordt, in seconden: zo'n 2,4 woorden per seconde (een reclamestem is rustig en zingt een beetje), met een halve seconde adem.
export const WORDS_PER_S = 2.4;
export const wordsOf = (text) => String(text).trim().split(/\s+/).filter(Boolean).length;
export const speakSeconds = (text) => Math.round((wordsOf(text) / WORDS_PER_S + 0.5) * 10) / 10;

export function createFlow() {
  return {
    newsDue: {},               // zender -> wanneer het volgende bulletin mag
    heard: new Map(),          // nieuws-id -> wanneer het klonk (spelseconden)
    records: 0,                // nummers gespeeld in deze sessie
    recordsSinceSpot: 0,
    spotEvery: 0,              // 0 = nog niet getrokken
    spotHistory: [],
    lastFirm: null,
    spots: 0, bulletins: 0,
    lastKind: null,            // wat de vorige praatpauze bracht
    dynamic: [],               // nieuws over wat de speler net deed (G44): { id, text, at, until }
    lastBulletinAt: -Infinity, // wanneer het vorige bulletin klonk (welke zender ook)
  };
}

// --- nieuws over wat de speler net deed (G44, #1499) -----------------------------------------------------------------------------------
// Een overval, een achtervolging, een brug die opengaat, een missie die af is: de glue (livingworld.js) meldt het hier, en het volgende
// bulletin van de zender noemt het als eerste. Zulke regels hebben geen opname (de tekst volgt de speler): de radio toont ze als ondertitel
// met een zacht gemurmel, zoals elke regel zonder stem. Een melding blijft DYNAMIC_KEEP_S spelseconden geldig; daarna is het oud nieuws.
export const DYNAMIC_KEEP_S = 900;
export const DYNAMIC_MAX = 6;
export const DYNAMIC_PER_BULLETIN = 2;
export const DYNAMIC_EARLY_S = 75; // zo snel na het vorige bulletin mag vers nieuws een extra bulletin vervroegen

// item: { id (stabiel per gebeurtenis), text }. Dezelfde id telt één keer; de oudste valt weg bij een volle lijst.
export function noteDynamicNews(flow, item, now) {
  if (!flow || !item || !item.id || !item.text) return false;
  if (!flow.dynamic) flow.dynamic = [];
  if (flow.dynamic.some((d) => d.id === item.id) || flow.heard.has(item.id)) return false;
  flow.dynamic.push({ id: String(item.id), text: String(item.text), at: now, until: now + DYNAMIC_KEEP_S });
  while (flow.dynamic.length > DYNAMIC_MAX) flow.dynamic.shift();
  return true;
}
const liveDynamic = (flow, now) => (flow.dynamic || []).filter((d) => now <= d.until && now >= d.at - 1);

// De radio meldt hoeveel nummers er sinds de vorige praatpauze zijn gedraaid (radio.js: de `every` van het programma).
export function noteRecords(flow, n) {
  const k = Math.max(0, Math.floor(Number(n) || 0));
  flow.records += k;
  flow.recordsSinceSpot += k;
}

// Mag er nu iets gesproken worden? Niet in een missie, een gesprek of een filmpje (het radiokanaal is alleen wereld, geen briefings:
// docs/verhaal/nieuw/00-OVERZICHT.md). radio.js geeft `blocked` mee (busy of ducked).
const open = (ctx) => !ctx.blocked;

// --- nieuws ----------------------------------------------------------------------------------------------------------------------------
// ctx: { now, channel, stad (Set met doorgevoerde stadsveranderingen), blocked }. Geeft null of
// { profile, reader, tone, items: [{ id, cat, text }] }. Het eerste bulletin van een zender komt na de helft van het gewone interval.
export function planNews(flow, ctx, rng = Math.random) {
  if (!open(ctx)) return null;
  const profile = profileOf(ctx.channel);
  const every = NEWS_EVERY_S[profile] || NEWS_EVERY_S.stad;
  if (flow.newsDue[ctx.channel] === undefined) flow.newsDue[ctx.channel] = ctx.now + between(rng, every) / 2;
  const dyn = liveDynamic(flow, ctx.now);
  const early = dyn.length > 0 && ctx.now - (flow.lastBulletinAt ?? -Infinity) >= DYNAMIC_EARLY_S;
  if (ctx.now < flow.newsDue[ctx.channel] && !early) return null;

  const fresh = (l) => !(flow.heard.has(l.id) && ctx.now - flow.heard.get(l.id) < NEWS_NO_REPEAT_S);
  const own = NEWS_LINES.filter((l) => l.profile === profile);
  const stad = ctx.stad || new Set();
  const story = STORY_NEWS.filter((l) => stad.has(l.change)).map((l) => ({ id: l.id, cat: 'verhaal', text: l.text }));
  const n = pickInt(rng, NEWS_ITEMS);
  const items = [];
  const cats = new Set();
  const take = (list) => {
    // een vers item van een categorie die dit bulletin nog niet had; anders een vers item; anders het langst geleden gehoorde
    let cands = list.filter((l) => fresh(l) && !items.includes(l) && !cats.has(l.cat));
    if (!cands.length) cands = list.filter((l) => fresh(l) && !items.includes(l));
    if (!cands.length) cands = list.filter((l) => !items.includes(l)).sort((a, b) => (flow.heard.get(a.id) || 0) - (flow.heard.get(b.id) || 0)).slice(0, 5);
    if (!cands.length) return;
    const l = cands[Math.floor(rng() * cands.length) % cands.length];
    items.push(l); cats.add(l.cat);
  };
  // een regel over wat de speler deed gaat voor (hij heeft hem nog niet gehoord), hooguit één per bulletin
  // vers nieuws over de speler zelf gaat voor alles (de oudste eerst), hooguit DYNAMIC_PER_BULLETIN per bulletin
  for (const d of dyn.slice(0, DYNAMIC_PER_BULLETIN)) {
    items.push({ id: d.id, cat: 'jij', text: d.text }); cats.add('jij');
    flow.dynamic = flow.dynamic.filter((x) => x.id !== d.id);
  }
  const storyFresh = story.filter(fresh);
  if (storyFresh.length && items.length < n && rng() < 0.6) take(storyFresh);
  while (items.length < n) take(own);
  if (!items.length) return null;
  for (const l of items) flow.heard.set(l.id, ctx.now);
  flow.newsDue[ctx.channel] = ctx.now + between(rng, every);
  flow.lastBulletinAt = ctx.now;
  flow.bulletins++;
  const p = NEWS_PROFILES[profile];
  return { profile, reader: p.reader, tone: p.tone, items: items.map((l) => ({ id: l.id, cat: l.cat, text: l.text })) };
}

// Is er nu een bulletin aan de beurt voor deze zender? (zonder iets te verbruiken; radio.js laat dan het nummer dat afloopt door een pauze volgen)
export function newsDueNow(flow, ctx) {
  const due = flow.newsDue[ctx.channel];
  if (due !== undefined && ctx.now >= due) return true;
  return liveDynamic(flow, ctx.now).length > 0 && ctx.now - (flow.lastBulletinAt ?? -Infinity) >= DYNAMIC_EARLY_S;
}

// --- reclame ---------------------------------------------------------------------------------------------------------------------------
// ctx: { channel, blocked }. Geeft null of de spot ({ id, firm, voice, tone, place, text, name }).
export function spotDue(flow) {
  if (flow.records < SPOT_MIN_RECORDS_FIRST) return false;
  return flow.recordsSinceSpot >= (flow.spotEvery || SPOT_EVERY_RECORDS[0]);
}

export function planSpot(flow, ctx, rng = Math.random) {
  if (!open(ctx) || (!ctx.force && !spotDue(flow))) return null;
  const tones = TONE_BY_PROFILE[profileOf(ctx.channel)] || TONE_BY_PROFILE.stad;
  const last = flow.spotHistory[flow.spotHistory.length - 1];
  const fits = SPOTS.filter((s) => tones.includes(s.tone) && s.id !== last);
  let cands = fits.filter((s) => !flow.spotHistory.includes(s.id) && s.firm !== flow.lastFirm);
  if (!cands.length) cands = fits.filter((s) => !flow.spotHistory.includes(s.id));
  if (!cands.length) cands = fits.filter((s) => s.firm !== flow.lastFirm);
  if (!cands.length) cands = fits;
  if (!cands.length) return null;
  const s = cands[Math.floor(rng() * cands.length) % cands.length];
  flow.spotHistory.push(s.id);
  while (flow.spotHistory.length > SPOT_HISTORY) flow.spotHistory.shift();
  flow.lastFirm = s.firm;
  flow.recordsSinceSpot = 0;
  flow.spotEvery = pickInt(rng, SPOT_EVERY_RECORDS);
  flow.spots++;
  return { ...s, name: FIRMS[s.firm].name };
}

// Wat komt er bij deze praatpauze? Een bulletin gaat voor een spot, maar een spot die aan de beurt is gaat voor als de vorige pauze al nieuws
// had (anders slokt het nieuws bij korte pauzes alle reclame op). Anders null en draait de gewone afwisseling van het programma.
// Geeft { kind: 'news', news } of { kind: 'spot', spot } of null.
export function planBreak(flow, ctx, rng = Math.random) {
  if (!open(ctx)) return null;
  if (flow.lastKind === 'news' && spotDue(flow)) {
    const spot = planSpot(flow, ctx, rng);
    if (spot) { flow.lastKind = 'spot'; return { kind: 'spot', spot }; }
  }
  const news = planNews(flow, ctx, rng);
  if (news) { flow.lastKind = 'news'; return { kind: 'news', news }; }
  const spot = planSpot(flow, ctx, rng);
  if (spot) { flow.lastKind = 'spot'; return { kind: 'spot', spot }; }
  flow.lastKind = null;
  return null;
}
