// Verzamelen geeft iets tastbaars (G38, besluit eigenaar 11-12): geheimpjes en verzamelplekken leveren naast geld ook een ding op.
// Kleding en hoeden (in de kast), een sticker of afwerking in de tuningwerkplaats, een lak bij Spuit & Klaar en souvenirs voor op de
// dressoir in de flat. Alles bestaat al (kledingstukken uit clothingdata.js, stickers uit vehiclelook.js, de lak is een kleur, de souvenirs
// zijn de bestaande productmodellen uit shopmodels3d.js): niets nieuws om te bouwen, alleen koppelen.
//
// Zuiver: geen DOM, geen wereld, geen opslag. Een beloning is verdiend zodra de verzameling ver genoeg is; er wordt niets apart bewaard.
// De verzamelingen zelf staan al in de save (geheimpjes, eierballen) of op het apparaat (streekvondsten, wereldeinden, het album), dus
// een nieuwe save krijgt wat het apparaat al vond meteen terug, net als de kleding van de prestaties (achievementsmilestones.js).
// Een beloningsstuk ligt niet meer in de winkel (REWARD_PIECES, clothing.js shopStock): wie het al kocht, houdt het.
// G49: eierbalwijken telt de wijken waarvan je alle eierballen vond (cityfinds.js), met een kaart en een gouden kroket.
// Samen spelen: per speler (#429): elke speler telt zijn eigen verzameling en krijgt zijn eigen beloning in zijn eigen kast en flat.
// Test: scripts/collectrewards_test.mjs.

// De verzamelingen die meetellen. `scope`: save (per opgeslagen spel) of apparaat (levenslang, achievements.js recordUnique).
export const SOURCES = {
  geheimen: { label: 'Geheimpjes', scope: 'save' },
  eierballen: { label: 'Eierballen', scope: 'save' },
  eierbalwijken: { label: 'Wijken met al hun eierballen', scope: 'save' }, // G49: cityfinds.js wijkenVol
  dorpseierballen: { label: 'Ommelander eierballen', scope: 'apparaat' },
  streekverzamel: { label: 'Streekvondsten', scope: 'apparaat' },
  streekgeheimen: { label: 'Streekgeheimen', scope: 'apparaat' },
  wereldeinden: { label: 'Wereldeinden', scope: 'apparaat' },
  herkenningspunten: { label: 'Herkenningspunten', scope: 'apparaat' },
  gebieden: { label: 'Veroverde gebieden', scope: 'apparaat' }, // #1482: gebiedenlive.js, de gebieden die helemaal gedaan zijn
};

// De souvenirs: een bestaand productmodel (shopmodels3d.js BUILD) met soms een eigen tint, op het dressoir achter de bank.
export const SOUVENIRS = {
  peerdmok: { label: 'Mok met het Peerd', mesh: 'mok', tint: null },
  stekje: { label: 'Fries stekje', mesh: 'plant', tint: null },
  goudeneierbal: { label: 'Gouden eierbal', mesh: 'eierbal', tint: 0xd4a017 },
  krantenknipsel: { label: 'Krantenknipsel van de badeendjesrace', mesh: 'krant', tint: null },
  ansichtkaart: { label: 'Ansichtkaart uit Grunn', mesh: 'kaart', tint: null },
  stripboek: { label: 'Stripboek van Tammo en de eierbal', mesh: 'strip', tint: null },
  eierbalkaart: { label: 'Stadskaart met eierballen', mesh: 'kaart', tint: 0xe9c98a },
  goudenkroket: { label: 'Gouden kroket', mesh: 'kroket', tint: 0xd4a017 },
};
export const SOUVENIR_IDS = Object.keys(SOUVENIRS);

// De lakken die alleen te vinden zijn (shops.js PAINTS, met reward: true), in kleuren uit de tokens (ds-tokens.css).
export const REWARD_PAINTS = [
  { id: 'eierbalgoud', label: 'Eierbalgoud', color: '#f2b134' },
  { id: 'wierdegroen', label: 'Wierdegroen', color: '#14582f' },
  { id: 'wadgrijs', label: 'Wadgrijs', color: '#a9a69b' },
];

// kind: kleding (piece), sticker (field + value uit vehiclelook.OPTIONS), lak (paint), souvenir (souvenir).
// Een beloning hoort bij één geheimpje (key) of bij een aantal (at). hint: waar je hem vindt, voor het slotje in de winkel.
const R = (id, source, cond, kind, what, label, hint) => ({ id, source, ...cond, kind, ...what, label, hint });
export const REWARDS = [
  R('g-kamer', 'geheimen', { key: 'kamer' }, 'kleding', { piece: 'lange_jas.bordeaux' }, 'Lange jas in bordeaux', 'een geheimpje onder de Martinitoren'),
  R('g-ufo', 'geheimen', { key: 'ufo' }, 'sticker', { field: 'decal', value: 'ster' }, 'Sticker Sterrenregen', 'een geheimpje boven Zernike'),
  R('g-peerd', 'geheimen', { key: 'peerd' }, 'souvenir', { souvenir: 'peerdmok' }, 'Mok met het Peerd', 'een geheimpje op de Martinitoren'),
  R('g-jelle', 'geheimen', { key: 'jelle' }, 'souvenir', { souvenir: 'stekje' }, 'Fries stekje', 'een geheimpje in een tuintje'),
  R('g-automaat', 'geheimen', { key: 'automaat' }, 'souvenir', { souvenir: 'goudeneierbal' }, 'Gouden eierbal', 'een geheime automaat'),
  R('g-bankje', 'geheimen', { key: 'bankje' }, 'kleding', { piece: 'platpet.marine' }, 'Platte pet in marine', 'een geheimpje op een bankje'),
  R('g-eendjes', 'geheimen', { key: 'eendjes' }, 'souvenir', { souvenir: 'krantenknipsel' }, 'Krantenknipsel van de badeendjesrace', 'een geheime race op het water'),
  R('g-fiets', 'geheimen', { key: 'fiets' }, 'sticker', { field: 'finish', value: 'pearl' }, 'Afwerking Parelmoer', 'een fiets op een vreemde plek'),
  R('e-10', 'eierballen', { at: 10 }, 'kleding', { piece: 'stadjerspet.wit' }, 'Stadjerspet in wit', '10 eierballen'),
  R('e-20', 'eierballen', { at: 20 }, 'lak', { paint: 'eierbalgoud' }, 'Lak Eierbalgoud', '20 eierballen'),
  R('ew-2', 'eierbalwijken', { at: 2 }, 'souvenir', { souvenir: 'eierbalkaart' }, 'Stadskaart met eierballen', 'alle eierballen van 2 wijken'),
  R('ew-5', 'eierbalwijken', { at: 5 }, 'kleding', { piece: 'stadssjaal.groenwit' }, 'Stadssjaal', 'alle eierballen van 5 wijken'),
  R('ew-8', 'eierbalwijken', { at: 8 }, 'souvenir', { souvenir: 'goudenkroket' }, 'Gouden kroket', 'alle eierballen van alle 8 wijken'),
  R('d-8', 'dorpseierballen', { at: 8 }, 'kleding', { piece: 'strandsjaal.mint' }, 'Strandsjaal in mint', '8 Ommelander eierballen'),
  R('s-8', 'streekverzamel', { at: 8 }, 'kleding', { piece: 'krans.oranje' }, 'Bloemenkrans in oranje', '8 streekvondsten'),
  R('s-16', 'streekverzamel', { at: 16 }, 'sticker', { field: 'decal', value: 'rally' }, 'Sticker Ommelanden Rally', '16 streekvondsten'),
  R('s-24', 'streekverzamel', { at: 24 }, 'lak', { paint: 'wierdegroen' }, 'Lak Wierdegroen', '24 streekvondsten'),
  R('sg-4', 'streekgeheimen', { at: 4 }, 'kleding', { piece: 'hanger.mosterd' }, 'Hanger in mosterd', '4 streekgeheimen'),
  R('sg-8', 'streekgeheimen', { at: 8 }, 'lak', { paint: 'wadgrijs' }, 'Lak Wadgrijs', '8 streekgeheimen'),
  R('w-6', 'wereldeinden', { at: 6 }, 'sticker', { field: 'decal', value: 'vlam' }, 'Sticker Zomervlammen', '6 wereldeinden'),
  R('w-12', 'wereldeinden', { at: 12 }, 'kleding', { piece: 'regenjas.bos' }, 'Regenjas in bosgroen', '12 wereldeinden'),
  R('a-50', 'herkenningspunten', { at: 50 }, 'souvenir', { souvenir: 'ansichtkaart' }, 'Ansichtkaart uit Grunn', '50 herkenningspunten in het album'),
  R('a-150', 'herkenningspunten', { at: 150 }, 'souvenir', { souvenir: 'stripboek' }, 'Stripboek van Tammo en de eierbal', '150 herkenningspunten in het album'),
  R('a-300', 'herkenningspunten', { at: 300 }, 'kleding', { piece: 'colbert.bordeaux' }, 'Colbert in bordeaux', '300 herkenningspunten in het album'),
  // #1482: kleding als beloning ook voor veroverde gebieden en de hele eierbalverzameling (zeldzame stukken die de winkel niet verkoopt)
  R('v-3', 'gebieden', { at: 3 }, 'kleding', { piece: 'parels.wit' }, 'Parelsnoer in wit', '3 veroverde gebieden'),
  R('v-10', 'gebieden', { at: 10 }, 'kleding', { piece: 'kroontje.mosterd' }, 'Gouden kroontje', '10 veroverde gebieden'),
  R('v-30', 'gebieden', { at: 30 }, 'kleding', { piece: 'ketting.mosterd' }, 'Gouden ketting', '30 veroverde gebieden'),
  R('e-30', 'eierballen', { at: 30 }, 'kleding', { piece: 'feestoren.roze' }, 'Feestoren in roze', 'alle 30 eierballen van de stad'),
];
export const REWARD_BY_ID = Object.fromEntries(REWARDS.map((r) => [r.id, r]));
// De kledingstukken die alleen te verdienen zijn: de winkel verkoopt ze niet (clothing.js shopStock).
export const REWARD_PIECES = new Set(REWARDS.filter((r) => r.kind === 'kleding').map((r) => r.piece));

// have: { <source>: aantal | Set | array } (een set telt zijn grootte en kent zijn ids).
const countOf = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : v instanceof Set ? v.size : Array.isArray(v) ? v.length : 0);
const hasKey = (v, key) => (v instanceof Set ? v.has(key) : Array.isArray(v) ? v.includes(key) : false);
export function isEarned(r, have) {
  if (!r || !have || typeof have !== 'object') return false;
  const v = have[r.source];
  return r.key ? hasKey(v, r.key) : countOf(v) >= r.at;
}
export const earnedRewards = (have) => REWARDS.filter((r) => isEarned(r, have));
export const earnedIds = (have) => earnedRewards(have).map((r) => r.id);

// Een beloning in de winkel of werkplaats die nog dicht is: de tekst voor het slotje, of '' als hij te koop is.
const lockText = (r) => `Te vinden: ${r.hint}`;
export function lookLock(field, value, have) {
  const r = REWARDS.find((x) => x.kind === 'sticker' && x.field === field && x.value === value);
  return r && !isEarned(r, have) ? lockText(r) : '';
}
export function paintLock(paintId, have) {
  const r = REWARDS.find((x) => x.kind === 'lak' && x.paint === paintId);
  return r && !isEarned(r, have) ? lockText(r) : '';
}
export const souvenirsOf = (have) => earnedRewards(have).filter((r) => r.kind === 'souvenir').map((r) => r.souvenir);

// Wat de speler leest als hij een beloning krijgt.
export function rewardText(r) {
  if (!r) return '';
  if (r.kind === 'kleding') return `In je kast ligt nu: ${r.label}.`;
  if (r.kind === 'sticker') return `Nieuw in de tuningwerkplaats: ${r.label}.`;
  if (r.kind === 'lak') return `Nieuw bij Spuit & Klaar: ${r.label}.`;
  return `Voor in de flat: ${r.label}. Hij staat op het dressoir achter de bank.`;
}
// De beloningen die er sinds `seen` bij kwamen (een lijst ids), in de volgorde van de tabel.
export const newlyEarned = (have, seen) => { const s = seen instanceof Set ? seen : new Set(Array.isArray(seen) ? seen : []); return earnedRewards(have).filter((r) => !s.has(r.id)); };

// Voor het overzicht (Spullen): per soort wat je hebt en wat er te vinden is.
export function rewardSummary(have) {
  const got = new Set(earnedIds(have));
  return REWARDS.map((r) => ({ id: r.id, kind: r.kind, label: r.label, got: got.has(r.id), hint: r.hint }));
}

// #1641 (G4): een verzameling die je bewegen beter maakt. Elke vier verdiende beloningen geven een trede (hoogstens 5):
// per trede houdt je adem in het water 5% langer (zwemmen en algen kosten minder) en loop je 1% sneller. Klein en rustig, geen
// voordeel dat een missie breekt. Puur; per speler uit de eigen verzamelingen (collectHave), niets in de snapshot.
export const BEWEGING_TREDEN_MAX = 5;
export const BEWEGING_PER_TREDE = 4;
export function bewegingsBonus(have) {
  const n = earnedRewards(have).length;
  const trede = Math.min(BEWEGING_TREDEN_MAX, Math.floor(n / BEWEGING_PER_TREDE));
  return { trede, adem: Math.round((1 - 0.05 * trede) * 100) / 100, loop: Math.round((1 + 0.01 * trede) * 100) / 100 };
}
export const bewegingsTekst = (b) => (b.trede > 0 ? `Door al je vondsten houd je langer adem en loop je een tikje sneller (trede ${b.trede} van ${BEWEGING_TREDEN_MAX}).` : '');
