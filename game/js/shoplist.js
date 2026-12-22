// Pure list model of the shop screen (issue #170), no DOM and no world: which icon an item gets,
// its status chip ("kan ik kopen" / "heb ik al" / "te duur" ...), the tabs made from a shop's
// sections, the "te weinig geld" feedback and when a purchase asks for a second press.
// shopui.js only draws what this returns; scripts/shoplist_test.mjs covers it.
// Items are the objects shops.js builds: { id, label, desc, price, income, disabled, tag, plain, ... }.

import { euro } from './geldtekst.js';

// First matching rule wins; the text is the item's id, label and section title, lower case.
const ICON_RULES = [
  ['kras', /kraskaart|krasloot|\bkras|loterij|lot\b|jackpot/],
  ['vest', /vest|pantser|bodywarmer|kogelwerend/],
  ['knaller', /carbid|vuurwerk|knal|spetter|waterpistool|oud en nieuw/],
  ['wapen', /pistool|uzi|geweer|hagel|buks|jachtgeweer|munitie|patronen|wapen/],
  ['wapen', /revolver|karabijn|mitrailleur|dubbelloops/], // G47: de zeldzame vuurwapens
  ['knuppel', /knuppel|hockey|bezem|fietspomp|klomp|polsstok|frituurschep|slag- en stoot/],
  ['kapsel', /kapsel|haar|knippen|kuif|baard|kleur van je haar/],
  ['schoen', /schoen|laars|sneaker/],
  ['kleding', /jas|jack|shirt|broek|pet\b|outfit|kleding|stadjer|corps|incognito|boer op|keuning|wadloper|noorderzon|groen-wit|lente op|rode jas/],
  ['band', /band\b|banden|velg|plakken/],
  ['bel', /\bbel\b|toeter|claxon|licht|lamp|verlichting/],
  ['fiets', /fiets|bakfiets|e-step|step\b|racefiets|trapper|spaak|ketting|versnelling|accu/],
  ['verf', /verf|spuit|lak|kleur|spuiterij|lakken|poets/],
  ['tuning', /motor\b|uitlaat|turbo|remmen|remschijf|differentieel|chip|opgevoerd|schroef|tuning|pk\b|keerkoppeling|roer|peddel/],
  ['reparatie', /repar|monteur|plak|ehbo|pleister|sleutel|gereedschap|mankeert|garage/],
  ['elektronica', /telefoon|tv\b|televisie|radio|speaker|laptop|camera|drone|koptelefoon|lader|elektron|gadget|console/],
  ['meubel', /bank\b|kast\b|bed\b|tafel|stoel|lamp|meubel|boekenkast|woonafdeling|keuken|prikbord|eikea/],
  ['bloem', /bloem|plant|boeket|roos|tulp|cactus/],
  ['cadeau', /cadeau|souvenir|kado|klomp|mok\b|sleutelhanger|ansichtkaart|ansicht|zakmes|beeldje/],
  ['drank', /koffie|thee|bier|wijn|fris|cola|sap|limonade|energie|drankje|melk|water\b|drank|bak koffie|shake|ijs\b/],
  ['eten', /brood|bol\b|krentenbol|taart|koek|gebak|snoep|drop|kroket|frikandel|eierbal|patat|friet|kapsalon|worst|kaas|burger|ballen|hotdog|vlees|gehakt|appel|eten|restaurant|maaltijd|ontbijt|lunch|snack/],
  ['auto', /auto\b|wagen|bus\b|taxi|sedan|hatchback|barrel|suv|sport|occasion|voertuig|brommer|scooter|vrachtwagen/],
  ['boot', /boot|kano|kajak|sup\b|zeil|waterfiets|steiger|huren/],
  ['heli', /heli|rotor/],
  ['geld', /pand|verkop|inkoop|inruil|poen|geld|\bpas\b/],
];
const SHOP_ICON = {
  wapens: 'wapen', jacht: 'wapen', garagebox: 'wapen', pand: 'geld', kleding: 'kleding', kapper: 'kapsel', tabak: 'kras', super: 'eten', snack: 'eten', fietsen: 'fiets',
  fietsenmaker: 'reparatie', auto: 'auto', tuning: 'tuning', boot: 'boot', spuit: 'verf', eikea: 'meubel', heli: 'heli',
  supermarkt: 'eten', bakker: 'eten', slager: 'eten', snackbar: 'eten', bloemist: 'bloem', elektronica: 'elektronica', tweedehands: 'geld',
  souvenir: 'cadeau', kiosk: 'drank', kermiskraam: 'kras',
};
// De kledingcategorieën (clothingpanel.js geeft ze mee als `icon` op een regel): een pictogram per slot, plus outfit en postuur.
const CLOTHING_ICONS = ['kl_hoed', 'kl_bril', 'kl_gezicht', 'kl_hals', 'kl_shirt', 'kl_jas', 'kl_broek', 'schoen', 'kl_tas', 'kl_sieraad', 'kl_horloge', 'kl_hand', 'kl_outfit', 'kl_postuur', 'kl_sok', 'kl_scheen'];
export const ICON_IDS = [...new Set([...ICON_RULES.map(([id]) => id), ...Object.values(SHOP_ICON), ...CLOTHING_ICONS, 'standaard'])];

// Icon id for an item: its own `icon` (a clothing category), a rule on its own text, then on its section, then the shop's own icon.
export function itemIcon(it, shopType = '', sectionTitle = '') {
  if (it.icon && ICON_IDS.includes(it.icon)) return it.icon;
  const own = `${it.id || ''} ${it.label || ''}`.toLowerCase();
  for (const [id, re] of ICON_RULES) if (re.test(own)) return id;
  const sec = String(sectionTitle).toLowerCase();
  for (const [id, re] of ICON_RULES) if (re.test(sec)) return id;
  return SHOP_ICON[shopType] || 'standaard';
}

const OWNED = /^(heb je al|heeft deze kleur al|al gedaan|staat al hier|je zit erop)/i;
const FULL = /vol$/i;

// Status of one item at the current amount of money.
// { id: koop | verkoop | gratis | kies | heb | duur | slot | nu, label, tone: ok | no | mut, buyable }
export function itemStatus(it, money = 0) {
  const d = it.disabled || '';
  if (it.plain) return { id: 'kies', label: 'Kiezen', tone: 'ok', buyable: !d };
  if (d) {
    if (OWNED.test(d) || it.tag === 'Van jou') return { id: 'heb', label: it.tag === 'Van jou' && !OWNED.test(d) ? 'Van jou' : 'Heb ik al', tone: 'mut', buyable: false };
    if (d === 'Te weinig geld') return { id: 'duur', label: 'Te duur', tone: 'no', buyable: false };
    if (/op slot/i.test(d)) return { id: 'slot', label: 'Op slot', tone: 'no', buyable: false };
    // wat je aan hebt en niet uit kunt doen: de chip zegt alleen "Aan", de reden staat in de kaart (een lange zin duwde de naam uit de rij)
    return { id: 'nu', label: it.tag === 'Aan' ? 'Aan' : d, tone: 'mut', buyable: false };
  }
  if (it.income > 0) return { id: 'verkoop', label: 'Verkopen', tone: 'ok', buyable: true };
  if (it.price > 0 && it.price > money) return { id: 'duur', label: 'Te duur', tone: 'no', buyable: false };
  if (it.price > 0) return { id: 'koop', label: 'Kan ik kopen', tone: 'ok', buyable: true };
  return { id: 'gratis', label: 'Gratis', tone: 'ok', buyable: true };
}

// Een statuschip hoort alleen bij een uitzondering (te duur, heb ik al, op slot); "Kan ik kopen" is de standaard (#1252).
export const toonStatus = (st) => !['koop', 'gratis', 'verkoop', 'kies'].includes(st.id);

// How much money is missing for an item (0 when nothing, or when it is no purchase).
export function shortfall(it, money = 0) {
  if (it.plain || it.income > 0 || !(it.price > 0)) return 0;
  return Math.max(0, Math.ceil(it.price - money));
}

export function brokeMessage(it, money = 0) {
  const k = shortfall(it, money);
  return k > 0 ? `Te weinig geld: je mist nog ${euro(k)}. Bijverdienen? Kijk in het menu onder Loopbanen of Activiteiten` : 'Te weinig geld. Bijverdienen? Kijk in het menu onder Loopbanen of Activiteiten';
}

// Message for a refused press on an item: why it can't be bought now.
export function refusalMessage(it, money = 0) {
  const st = itemStatus(it, money);
  if (st.id === 'duur') return brokeMessage(it, money);
  if (st.id === 'heb') return `${it.label}: dat heb je al`;
  return it.disabled || st.label;
}

// Expensive purchases ask once more, and so do expensive sales (#1 in de QoL-review):
// een verkoopregel heeft price 0 en income > 0, dus zonder deze regel ging een geweer of
// een vest van honderden euro's met één druk weg terwijl kopen wél vroeg.
const CONFIRM_FROM = 1000;
const CONFIRM_SELL_FROM = 300;
const CONFIRM_SHARE = 0.5;
export function needsConfirm(it, money = 0) {
  return !!it.confirmText || it.price >= CONFIRM_FROM || it.income >= CONFIRM_SELL_FROM
    || (it.price >= 300 && it.price > money * CONFIRM_SHARE);
}

// De regel die de eerste druk op een duur ding in de statusbalk zet. Een verkoop zegt verkopen en het bedrag dat je krijgt (stond:
// "€0. Druk nog een keer om te kopen"), een gratis keuze zegt kiezen. Een eigen confirmText van de winkel wint.
export function bevestigRegel(it) {
  if (it.confirmText) return it.confirmText;
  if (it.income > 0) return `${it.label}: +${euro(it.income)}. Druk nog een keer om te verkopen`;
  if (it.price > 0) return `${it.label}: ${euro(it.price)}. Druk nog een keer om te kopen`;
  return `${it.label}. Druk nog een keer om te kiezen`;
}

// Een tweede druk telt pas als bevestiging na een korte pauze: een dubbelklik of een dubbele Enter op een duur ding kocht het
// anders in één beweging, terwijl de bevestiging juist een tweede, bewuste druk vraagt. Geeft true als de druk de aankoop mag doen.
export const DUBBELKLIK_MS = 350;
export function bevestigGeldig(armed, id, nu = Date.now()) {
  return !!armed && armed.id === id && Number.isFinite(armed.until) && nu < armed.until && !(Number.isFinite(armed.at) && nu - armed.at < DUBBELKLIK_MS);
}

// Esc, Backspace en Q: staat er een bevestiging open (op een duur ding gedrukt), dan trekt de eerste druk die in en blijft de winkel
// open; anders gaat de winkel dicht. Zo sluit een slordige Esc niet het hele scherm halverwege een aankoop.
export function escActie(armed, nu = Date.now()) {
  return armed && Number.isFinite(armed.until) && nu < armed.until ? 'annuleer' : 'sluit';
}

// Label of the one buy button.
export function buyLabel(it, shopType, armed = false) {
  if (it.disabled) return it.disabled;
  const verb = it.verb || (shopType === 'tuning' ? 'Betalen' : 'Kopen voor');
  if (armed) return it.income > 0 ? `Zeker? Nog eens: +${euro(it.income)}` : `Zeker? Nog eens: ${euro(it.price)}`;
  if (it.income > 0) return `Verkopen voor ${euro(it.income)}`;
  if (it.price > 0) return `${verb} ${euro(it.price)}`;
  return it.verb || 'Kiezen';
}

// Tabs of a shop: one per section, plus "Alles" at the end when there are two or more.
// Sections without items have no tab. [{ id, label, count, owned }]
// De afdeling met de wapens staat vooraan (#437): de eigenaar zocht het tabblad Wapens achteraan de lijst. Een
// verhaalafdeling (storyshop.js) blijft eerste, want die zegt wat je voor je missie nodig hebt. Beide functies gebruiken
// dezelfde volgorde, zodat de tab-id's bij de juiste afdeling blijven horen.
const WAPENS = /^wapens\b/i;
function echteSecties(sections) {
  const real = sections.filter((s) => s.items && s.items.length);
  const i = real.findIndex((s) => !s.story && WAPENS.test(String(s.title || '').trim()));
  if (i < 1) return real;
  const uit = real.slice();
  const [wapens] = uit.splice(i, 1);
  const kop = uit.findIndex((s) => !s.story); // de eerste eigen afdeling, na een verhaalafdeling
  uit.splice(Math.max(0, kop), 0, wapens);
  return uit;
}
// Kledingmenu's geven elke sectie een korte `tab` (en het pashokje een `groep`: Winkel of Van jou): secties met dezelfde naam delen dan een tabblad.
function gebundeldeTabs(real) {
  const groepen = [...new Set(real.map((s) => s.groep || ''))].sort((a, b) => (b === 'Winkel') - (a === 'Winkel'));
  return groepen.flatMap((groep) => {
    const van = real.filter((s) => (s.groep || '') === groep);
    const tabs = [...new Set(van.map((s) => s.tab || s.title))].map((label) => {
      const items = van.filter((s) => (s.tab || s.title) === label).flatMap((s) => s.items);
      return { id: `g|${groep}|${label}`, label, groep, count: items.length, owned: items.filter((it) => itemStatus(it, 0).id === 'heb').length };
    });
    if (tabs.length < 2) return tabs;
    return [...tabs, { id: `g|${groep}|`, label: 'Alles', groep, count: tabs.reduce((n, t) => n + t.count, 0), owned: tabs.reduce((n, t) => n + t.owned, 0) }];
  });
}
export function shopTabs(sections) {
  const real = echteSecties(sections);
  if (real.length < 2) return [];
  if (real.some((s) => s.tab)) return gebundeldeTabs(real);
  const tabs = real.map((s, i) => ({ id: 's' + i, label: s.title, count: s.items.length, owned: s.items.filter((it) => itemStatus(it, 0).id === 'heb').length }));
  return [...tabs, { id: 'alles', label: 'Alles', count: tabs.reduce((n, t) => n + t.count, 0), owned: tabs.reduce((n, t) => n + t.owned, 0) }];
}

// The sections a tab shows (the tab id as shopTabs made it).
export function tabSections(sections, tab) {
  const real = echteSecties(sections);
  if (!tab || tab === 'alles') return real;
  if (String(tab).startsWith('g|')) {
    const [, groep, label] = tab.split('|');
    const uit = real.filter((s) => (s.groep || '') === groep && (!label || (s.tab || s.title) === label));
    return uit.length ? uit : real;
  }
  const i = Number(String(tab).slice(1));
  return real[i] ? [real[i]] : real;
}

// Next tab, wrapping around; a tab that vanished (stock changed) falls back to the first one.
export function stepTab(tabs, cur, dir) {
  if (!tabs.length) return 'alles';
  let i = tabs.findIndex((t) => t.id === cur);
  if (i < 0) i = 0;
  return tabs[(i + dir + tabs.length) % tabs.length].id;
}
export function keepTab(tabs, cur) {
  return tabs.some((t) => t.id === cur) ? cur : tabs.length ? tabs[0].id : 'alles';
}

// Items in the shown sections, flat, in screen order.
export function flatItems(sections) {
  return sections.flatMap((s) => s.items || []);
}

// The item that stays selected when the list is redrawn or the tab changes.
export function keepItem(items, id) {
  if (id != null && items.some((it) => it.id === id)) return id;
  const pick = items.find((it) => it.story === 'ok') || items.find((it) => !it.disabled) || items[0];
  return pick ? pick.id : null;
}

// Short property for a row: the first sentence of the description or the effect.
export function shortPerk(it, max = 54) {
  const t = String(it.effect || it.desc || '').split(/[.·]/)[0].trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

// The still picture in a list row (#1254, #1237): the item's own model from the same renderer as the big preview, so a pistol, a tractor
// or a kroket each get their own thumbnail instead of one category icon. The shop preview of clothing shows the piece AND the character
// wearing it (piecefig); a row only shows the piece (or the pieces of a set). null: no model, the row keeps its icon.
export function thumbSpec(spec) {
  if (!spec || !spec.kind || spec.kind === 'plain') return null;
  if (spec.kind === 'piecefig') {
    if (Array.isArray(spec.pieces) && spec.pieces.length) return { kind: 'pieceset', pieces: spec.pieces };
    if (spec.piece) return { kind: 'piece', piece: spec.piece };
    if (spec.hair) return { kind: 'piece', hair: spec.hair };
    return null;
  }
  return spec;
}
