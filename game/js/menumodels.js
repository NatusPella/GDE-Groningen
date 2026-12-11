// Pure list models behind the garage and Prestaties sections of the pause menu (no DOM, no
// world): which category a vehicle falls in, how the list is grouped, filtered and sorted, which
// row stays selected after a filter change, and the orderings of the Prestaties tabs. garageui.js
// and achievementsui.js only draw what these return; scripts/menumodels_test.mjs covers them.

const GARAGE_CATS = [
  ['autos', "Auto's"], ['bussen', 'Bussen'], ['fietsen', 'Fietsen'],
  ['scooters', 'Scooters'], ['boten', 'Boten'], ['luchtvaart', 'Lucht'], ['speciaal', 'Speciaal'], ['all', 'Alles'], // Auto's eerst, Alles achteraan (#435)
];
export const GARAGE_FILTERS = [['all', 'alles'], ['owned', 'van jou'], ['sale', 'te koop'], ['locked', 'op slot']];
export const GARAGE_SORTS = [['naam', 'Op naam'], ['prijs', 'Op prijs'], ['snelheid', 'Op snelheid']];
const GARAGE_GROUPS = ['owned', 'sale', 'locked'];
const BIG_TYPES = new Set(['Bestelbus', 'Vrachtwagen', 'Midibus', 'Stadsbus', 'Tankwagen', 'Geldwagen']);

// Story/achievement unlocks are "Speciaal", whatever they drive like.
export function garageCategory(e) {
  const spec = e.spec || {};
  if (spec.kind === 'heli') return 'luchtvaart';
  if (spec.unlock) return 'speciaal';
  if (spec.kind === 'boat') return 'boten';
  if (spec.kind === 'bike') return 'fietsen';
  if (spec.kind === 'scooter') return 'scooters';
  if (e.kind === 'bus' || e.kind === 'truck' || BIG_TYPES.has(spec.type)) return 'bussen';
  return 'autos';
}
export const garageGroup = (e) => (e.owned ? 'owned' : e.locked ? 'locked' : 'sale');
export const garagePrice = (e) => e.price || (e.spec && e.spec.price) || 0;

const byName = (a, b) => String(a.model).localeCompare(String(b.model), 'nl');
const SORTERS = {
  naam: byName,
  prijs: (a, b) => garagePrice(a) - garagePrice(b) || byName(a, b),
  snelheid: (a, b) => b.topSpeed - a.topSpeed || byName(a, b),
};

// yours first, then for sale, then locked; within each group the chosen order
export function garageShown(list, view) {
  return list
    .filter((e) => (view.cat === 'all' || garageCategory(e) === view.cat) && (view.filter === 'all' || garageGroup(e) === view.filter))
    .sort((a, b) => GARAGE_GROUPS.indexOf(garageGroup(a)) - GARAGE_GROUPS.indexOf(garageGroup(b)) || (SORTERS[view.sort] || byName)(a, b));
}
// [{ group, items }] for the non-empty groups, in list order
export function garageSections(shown) {
  return GARAGE_GROUPS.map((group) => ({ group, items: shown.filter((e) => garageGroup(e) === group) })).filter((s) => s.items.length);
}
// per category tab: how many of them, how many are yours; empty categories get no tab, and "Alles" only
// when there is more than one category to add up (#1282: with one category it repeated that tab)
export function garageTabCounts(list) {
  const tabs = GARAGE_CATS.map(([id, label]) => {
    const all = list.filter((e) => id === 'all' || garageCategory(e) === id);
    return { id, label, total: all.length, owned: all.filter((e) => e.owned).length };
  }).filter((t) => t.total);
  return tabs.filter((t) => t.id !== 'all').length > 1 ? tabs : tabs.filter((t) => t.id !== 'all');
}
// the next entry of an [[id, label]] option list after `id`, wrapping round
export function cycleOption(options, id) {
  const i = options.findIndex(([o]) => o === id);
  return options[(i + 1) % options.length][0];
}
// after the list changes: keep the selected vehicle when it is still shown, else the first one
export function keepSelection(shown, selectedId) {
  if (!shown.length) return null;
  return shown.some((e) => e.id === selectedId) ? selectedId : shown[0].id;
}
// the id `step` rows further (wrapping), for a controller's up and down
export function stepSelection(shown, selectedId, step) {
  if (!shown.length) return null;
  const i = shown.findIndex((e) => e.id === selectedId);
  return shown[(((i < 0 ? 0 : i + step) % shown.length) + shown.length) % shown.length].id;
}

// --- Prestaties ---
export const achPct = (it) => (it.progress && it.progress.goal ? Math.max(0, Math.min(100, (it.progress.cur / it.progress.goal) * 100)) : 0);
// "Bijna binnen": started and not done, the furthest along first
// Gelijke stand: op titel, zodat de volgorde niet verspringt als je het scherm opnieuw opent (verfijnronde 22-11).
const opTitel = (a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'nl');
export const achNear = (all) => all.filter((a) => !a.unlocked && !a.hidden && a.progress && a.progress.cur > 0).sort((a, b) => achPct(b) - achPct(a) || opTitel(a, b));
// "Behaald": newest first
export const achDone = (all) => all.filter((a) => a.unlocked).sort((a, b) => (b.at || 0) - (a.at || 0) || opTitel(a, b));
// inside a category: done ones first, then by progress
export const achCategoryOrder = (items) => [...items].sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || achPct(b) - achPct(a));

// Zoeken in Prestaties (verfijnronde 22-11): alle woorden moeten in titel, omschrijving of categorie staan. Een nog geheime
// prestatie is nooit te vinden (zijn titel is voor de speler "???"), zodat zoeken niets verklapt.
export const ACH_ZOEK_MAX = 40;
export const achZoekTekst = (q) => String(q == null ? '' : q).replace(/[\u0000-\u001f]/g, ' ').slice(0, ACH_ZOEK_MAX);
export function achZoek(all, q) {
  const woorden = String(achZoekTekst(q)).toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!woorden.length) return all;
  return all.filter((a) => {
    if (a.hidden) return false;
    const t = `${a.title || ''} ${a.desc || ''} ${a.catLabel || ''}`.toLowerCase();
    return woorden.every((w) => t.includes(w));
  });
}
// De regel als er niets past: zegt het ook waarom een geheime er niet tussen staat.
export const achZoekLeeg = (q, nGeheim) => `Niets gevonden voor "${achZoekTekst(q).trim()}".${nGeheim > 0 ? ` Nog ${nGeheim} geheime prestaties zoek je niet op: die laten zich pas zien als je ze haalt.` : ''}`;

// Een hoeveelheid in gewone taal (meters, euro's, seconden, km/u). Alles wat geen getal is of onder nul valt wordt nul,
// zodat een kapotte stand nooit "NaN" of "-3" op het scherm zet. fmtTijd: de tijdopmaak van de aanroeper.
const nlGetal = (n, d = 0) => n.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });
export function achFmt(v, unit, fmtTijd = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`) {
  const x = Number.isFinite(v) && v > 0 ? v : 0;
  if (unit === 'm') return x >= 1000 ? `${nlGetal(x / 1000, x >= 100000 ? 0 : 1)} km` : `${nlGetal(Math.floor(x))} m`;
  if (unit === '€') return `€${nlGetal(Math.floor(x))}`;
  if (unit === 's') return fmtTijd(x);
  if (unit === 'km/u') return `${nlGetal(Math.floor(x))} km/u`;
  return nlGetal(Math.floor(x));
}
// Een percentage dat niet liegt: naar beneden afgerond, en pas 100 als alles echt klaar is (99,6% werd "100%" terwijl er nog
// één ontbrak; verfijnronde 22-11). Gebruikt door Prestaties, Loopbaan en Veroverd.
export function eerlijkPct(deel, klaar = deel >= 1) {
  if (!Number.isFinite(deel) || deel <= 0) return 0;
  if (klaar) return 100;
  return Math.min(99, Math.floor(deel * 100));
}
export const achCategoryPct = (c) => (c.items.length ? eerlijkPct(c.done / c.items.length, c.done >= c.items.length) : 0);
// #985: prestaties staan stil zolang een cheat aan staat die niet veilig is (cheats.js). Het paneel zei daar
// niets over, dus een speler zag zijn voortgang vastlopen zonder reden. Leeg als alles meetelt.
export const achStilNoot = (stil) => (stil
  ? 'Prestaties staan stil: er staat een cheat aan die het spel makkelijker maakt. Zet hem uit bij Streken en je telt weer mee.'
  : '');
// "vandaag", "gisteren", "3 dagen geleden"; `fmtDate(at)` gives the date from a week on
export function achWhen(at, now, tzOffsetMin, fmtDate) {
  const day = (t) => Math.floor((t - tzOffsetMin * 60000) / 86400000);
  const d = day(now) - day(at);
  if (d <= 0) return 'vandaag';
  if (d === 1) return 'gisteren';
  if (d < 7) return `${d} dagen geleden`;
  return fmtDate(at, d >= 300); // na bijna een jaar staat het jaartal erbij, anders is "12 nov." dubbelzinnig
}

// The version line of the menu: shown once, in the pause menu. A development build has no number.
// dev: a build from an untagged commit (BUILD_DEV in version.js) is shown as such, so v0.66.0 never claims to be the release when main is further.
export const versionLabel = (v, dev = false) => (v && v !== 'dev' ? 'GDE Groningen v' + String(v).replace(/^v/i, '') + (dev ? ' · ontwikkelbouw' : '') : 'GDE Groningen · ontwikkelversie');
// #1280: the same line in two deliberate parts for the narrow rail of the pause menu (the name, then the version), so it never breaks
// mid-line ("GDE Groningen ·" with "ontwikkelversie" dangling below it at 720p).
export const versionLines = (v, dev = false) => (v && v !== 'dev' ? ['GDE Groningen', 'v' + String(v).replace(/^v/i, '') + (dev ? ' · ontwikkelbouw' : '')] : ['GDE Groningen', 'ontwikkelversie']);

// #1279: "heli vooruit", "vliegtuig neus omhoog (ook het pijltje omhoog)" -> "heli, vliegtuig en trein": alleen de plekken, zonder dubbele
export function ookPlekken(varianten) {
  const plekken = [...new Set(varianten.map((v) => String(v).trim().split(/\s+/)[0]).filter(Boolean))];
  return plekken.length > 1 ? plekken.slice(0, -1).join(', ') + ' en ' + plekken[plekken.length - 1] : (plekken[0] || '');
}
