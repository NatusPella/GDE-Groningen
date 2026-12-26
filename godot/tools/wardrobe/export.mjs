// Exports the clothing, wardrobe and hairdresser registry from the JavaScript game to godot/data-src/wardrobe,
// the Dutch text to godot/text/wardrobe.nl.json and parity fixtures (results of the JS rules) to godot/tests/Gde.Tests/wardrobe.parity.json.
// Numbers are never retyped: run `node godot/tools/wardrobe/export.mjs` from the repository root after a change in game/js.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as data from '../../../game/js/clothingdata.js';
import * as hair from '../../../game/js/clothinghair.js';
import * as kit from '../../../game/js/clothingkit.js';
import * as clothing from '../../../game/js/clothing.js';
import * as place from '../../../game/js/plekkleding.js';
import * as work from '../../../game/js/werkkleding.js';
import * as groups from '../../../game/js/kapperkeuze.js';
import * as react from '../../../game/js/outfitreact.js';
import * as rol from '../../../game/js/outfitrol.js';
import * as age from '../../../game/js/leeftijdkleding.js';
import * as disguise from '../../../game/js/disguise.js';
import { vakVanBaan, BAAN_IDS } from '../../../game/js/loopbaan.js';
import { REWARD_PIECES } from '../../../game/js/collectrewards.js';

const root = new URL('../../', import.meta.url);
const js = new URL('../game/js/', root);

// A module-private `const NAME = {...};` table: cut the literal out of the source and evaluate it.
function privateTable(file, name) {
  const src = readFileSync(new URL(file, js), 'utf8');
  const start = src.indexOf(`const ${name} = {`);
  if (start < 0) throw new Error(`${name} not found in ${file}`);
  const open = src.indexOf('{', start);
  const end = /\r?\n\s*\};|\};/.exec(src.slice(open));
  const body = src.slice(open, open + end.index + end[0].length - 1);
  return new Function(`return (${body});`)();
}

const texts = {};
const text = (key, value) => {
  if (typeof value !== 'string') throw new Error(`no text for ${key}`);
  texts[key] = value;
  return key;
};
const pairs = (o) => Object.entries(o);

// ---------------------------------------------------------------- catalogue
for (const s of data.SLOTS) { text(`wardrobe.slot.${s.id}.name`, s.label); text(`wardrobe.slot.${s.id}.empty`, s.empty); }
for (const [id, [name]] of pairs(data.PALETTE)) text(`wardrobe.color.${id}`, name);
for (const [id, name] of pairs(data.PROFILES)) text(`wardrobe.profile.${id}`, name);
for (const r of Object.values(data.RARITY)) text(`wardrobe.rarity.${r.id}`, r.label);

const items = data.ITEMS.map((it) => {
  text(`wardrobe.item.${it.id}.name`, it.label);
  text(`wardrobe.item.${it.id}.desc`, it.desc);
  return {
    id: it.id, slot: it.slot, kind: it.kind, base: it.base, rarity: data.RARITY[it.rarity].id, price: it.price,
    profiles: it.profiles, colors: it.colors, npc: it.npc, sport: data.SPORT_IDS.has(it.id),
    ...(it.advies ? { advice: it.advies } : {}),
    ...(it.prop ? { prop: it.prop } : {}), ...(it.stof ? { fabric: it.stof } : {}), ...(it.logo ? { logo: it.logo } : {}), ...(it.hak ? { heel: it.hak } : {}),
  };
});

const setKey = (id) => id.replace(':', '.');
const outfit = (prefix) => (s) => {
  text(`wardrobe.${prefix}.${setKey(s.id)}.name`, s.label);
  text(`wardrobe.${prefix}.${setKey(s.id)}.desc`, s.desc);
  return { id: s.id, pieces: s.pieces, ...(s.char ? { char: s.char, key: s.key } : {}), ...(s.price != null ? { price: s.price } : {}), ...(s.bonus ? { stealth: s.bonus.stealth } : {}) };
};

// every piece in the order the JS shop sorts them (localeCompare): C# sorts by this rank, not by its own collation
const pieceOrder = data.ITEMS.flatMap((it) => it.colors.map((c) => `${it.id}.${c}`)).sort((a, b) => a.localeCompare(b));

const catalog = {
  slots: data.SLOT_IDS, requiredSlots: data.REQUIRED_SLOTS,
  palette: pairs(data.PALETTE).map(([id, [, hex]]) => ({ id, hex })),
  profiles: Object.keys(data.PROFILES),
  items,
  pieceOrder,
  sets: data.SETS.map(outfit('set')),
  looks: data.LOOKS.map(outfit('look')),
  storyLooks: data.STORY_LOOKS.map(outfit('look')),
  disguiseKeys: [...data.DISGUISE_LOOK_KEYS],
  defaultWorn: data.DEFAULT_WORN,
  kindLook: data.KIND_LOOK,
  accessoryKinds: data.ACCESSORY_KINDS,
  rewardPieces: [...REWARD_PIECES],
  shopStock: data.SHOP_STOCK, shopRareChance: data.SHOP_RARE_CHANCE, saleDiscount: data.SALE_DISCOUNT,
  presetCount: data.PRESET_COUNT, presetNameMax: data.PRESET_NAME_MAX, codeVersion: clothing.CODE_VERSION,
};

// ---------------------------------------------------------------- hair
for (const c of hair.HAIR_COLORS) text(`wardrobe.hair.color.${c.id}`, c.label);
for (const [id, label] of pairs(hair.HAIR_LABELS)) text(`wardrobe.hair.style.${id}`, label);
for (const [id, b] of pairs(hair.BODY_TYPES)) text(`wardrobe.body.${id}`, b.label);
for (const [who, list] of pairs(hair.HAIR_REACTIONS)) list.forEach((l, i) => text(`wardrobe.hair.reaction.${who}.${i}`, l));
for (const [style, o] of pairs(hair.HAIR_STYLE_REACTIONS)) for (const [who, l] of pairs(o)) text(`wardrobe.hair.reaction.style.${style}.${who}`, l);
for (const [who, l] of pairs(hair.HAIR_COLOR_REACTIONS)) text(`wardrobe.hair.reaction.color.${who}`, l);
for (const g of [...groups.HAIR_GROUPS, { id: 'overig', title: 'Overig' }]) text(`wardrobe.hair.group.${g.id}`, g.title);
for (const [kind, list] of pairs(groups.CUT_LINES)) list.forEach((l, i) => text(`wardrobe.cut.${kind}.${i}`, l));

const hairData = {
  styles: hair.HAIR_STYLE_IDS,
  colors: hair.HAIR_COLORS.map((c) => ({ id: c.id, price: c.price, ...(c.hair != null ? { hex: c.hair } : {}) })),
  bodies: hair.BODY_IDS.map((id) => { const { build, bs, hs } = hair.BODY_TYPES[id]; return { id, build, bs, hs }; }),
  npcBody: hair.NPC_BODY, npcHair: hair.NPC_HAIR.all, npcHairColors: hair.NPC_HAIR_COLORS,
  defaultHair: hair.DEFAULT_HAIR,
  stylePrice: hair.HAIR_STYLE_PRICE, baldPrice: hair.HAIR_STYLE_PRICE_BALD,
  groups: groups.HAIR_GROUPS.map((g) => ({ id: g.id, styles: g.ids })),
  playfulColors: hair.HAIR_PLAYFUL_COLORS,
  styleReactions: Object.keys(hair.HAIR_STYLE_REACTIONS),
  reactionCount: hair.HAIR_REACTIONS.tammo.length,
  cutLineCount: Object.fromEntries(pairs(groups.CUT_LINES).map(([k, l]) => [k, l.length])),
};

// ---------------------------------------------------------------- npc roles
const poolSlot = (list) => list.map(([id, weight, colors]) => ({ id, weight, ...(colors && colors.length ? { colors } : {}) }));
const rolePools = Object.fromEntries(pairs(data.ROLE_POOLS).map(([role, pool]) => [role, pool.sets
  ? { sets: pool.sets.map(([weight, pieces]) => ({ pieces, weight })) }
  : { slots: Object.fromEntries(data.SLOT_IDS.filter((s) => pool[s]).map((s) => [s, poolSlot(pool[s])])) }]));
const weighted = (o) => Object.entries(o);
const npc = {
  rolePools,
  uniformRoles: [...data.UNIFORM_ROLES],
  moods: data.NPC_MOODS,
  roleMoods: Object.fromEntries(pairs(data.ROLE_MOODS).map(([r, m]) => [r, weighted(m)])),
  moodWeight: data.MOOD_WEIGHT, moodAccent: data.MOOD_ACCENT,
  areaRoles: Object.fromEntries(pairs(privateTable('clothing.js', 'AREA_ROLES')).map(([a, m]) => [a, weighted(m)])),
  roleBody: privateTable('clothing.js', 'ROLE_BODY'),
  roleAlias: rol.ROL_ALIAS,
};

// ---------------------------------------------------------------- football kit
for (const [id, l] of pairs(kit.KIT_LEVELS)) { text(`wardrobe.kit.level.${id}.name`, l.naam); text(`wardrobe.kit.level.${id}.fabric`, l.fabric); }
kit.LOCAL_SPONSORS.forEach((s, i) => text(`wardrobe.kit.sponsor.${i}`, s));
const kitData = {
  levels: kit.LEVEL_IDS.map((id) => { const l = kit.KIT_LEVELS[id]; return { id, shoe: l.shoe, patterns: l.patterns, number: l.number, name: l.name, sponsor: l.sponsor, sponsorShare: l.sponsorShare ?? 1, guards: l.guards, band: l.band, keeper: l.keeper, third: l.third }; }),
  divisions: kit.DIVISION_LEVEL,
  colors: data.KIT_COLORS, pair: data.KIT_PAIR, patterns: data.KIT_PATTERNS,
  keeperColors: data.ITEM_BY_ID.keepersshirt.colors,
  sponsors: kit.LOCAL_SPONSORS, sponsorColors: kit.SPONSOR_COLORS,
};

// ---------------------------------------------------------------- places, work clothes, reactions
const districts = [...Object.keys(privateTable('wijkstem.js', 'STEMMEN')), 'Westerhaven', 'Damsterdiep'];
for (const [vak, w] of pairs(work.WERKKLEDING)) text(`wardrobe.work.${vak}`, w.label);
const complimentTable = privateTable('plekkleding.js', 'COMPLIMENT');
for (const [p, l] of pairs(complimentTable)) text(`wardrobe.compliment.${p}`, l);
const lineCounts = {};
for (const [key, list] of pairs(react.OUTFIT_LINES)) {
  lineCounts[key] = list.length;
  list.forEach((l, i) => text(`wardrobe.line.${key.replace(':', '.')}.${i}`, l));
}
const places = {
  districtProfiles: Object.fromEntries([...new Set(districts)].map((d) => [d, place.profielVoorWijk(d)]).filter(([, p]) => p)),
  matchingPieces: place.PAST_STUKKEN, complimentChance: place.COMPLIMENT_KANS,
  workwear: Object.fromEntries(pairs(work.WERKKLEDING).map(([vak, w]) => [vak, w.worn])),
  jobTrade: Object.fromEntries(BAAN_IDS.map((id) => [id, vakVanBaan(id)])),
  outfitLineCounts: lineCounts,
};

// refusals and messages the JS builds inline
for (const [key, value] of pairs({
  'wardrobe.no.slot': 'Onbekend slot',
  'wardrobe.no.empty': 'Daar draag je niets',
  'wardrobe.no.barefoot': 'Op blote voeten door Grunn? Kies andere schoenen',
  'wardrobe.no.trousers': 'Een broek hoort erbij. Kies een andere',
  'wardrobe.no.torso': 'Zonder shirt of jas loop je niet de straat op',
  'wardrobe.no.piece': 'Onbekend kledingstuk',
  'wardrobe.no.notOwned': 'Dat heb je niet',
  'wardrobe.no.worn': 'Heb je al aan',
  'wardrobe.no.set': 'Onbekende set',
  'wardrobe.no.missing': 'Niet alle stukken zitten in je kast',
  'wardrobe.no.money': 'Niet genoeg geld',
  'wardrobe.no.stock': 'Dat ligt hier vandaag niet',
  'wardrobe.no.has': 'Heb je al',
  'wardrobe.no.hair': 'Dat kapsel kan niet',
  'wardrobe.no.bald': groups.colorBlock('bald'),
  'wardrobe.no.body': 'Onbekend postuur',
  'wardrobe.no.preset': 'Die outfit is leeg',
  'wardrobe.no.slotIndex': 'Die plek bestaat niet',
  'wardrobe.no.presetTorso': 'Er is geen shirt of jas van over',
  'wardrobe.no.noPresets': 'Bewaar eerst een outfit in je kast',
  'wardrobe.no.onlyPreset': 'Je draagt de enige outfit die je hebt bewaard',
  'wardrobe.no.code': 'Die code kan ik niet lezen',
  'wardrobe.no.undoPreset': 'Er is niets om terug te zetten',
  'wardrobe.no.undo': 'Terugdraaien kan niet meer',
  'wardrobe.no.police': 'Eerst de politie kwijt!',
  'wardrobe.no.story': 'Het verhaal bepaalt nu wat je aanhebt',
  'wardrobe.no.work': 'Je draagt je werkkleding; na je dienst krijg je je eigen kleren terug',
  'wardrobe.no.kit': 'Je draagt het clubtenue; na de wedstrijd krijg je je eigen kleren terug',
  'wardrobe.reason.clothes': 'Kleding',
  'wardrobe.reason.hairdresser': 'Kapper',
  'wardrobe.reason.refund': 'Teruggedraaid',
  'wardrobe.preset.default': 'Outfit',
  'wardrobe.preset.shared': 'Gedeelde look',
  'wardrobe.disguise': disguise.DISGUISE_TEXT,
  'wardrobe.disguise.one': 'Vermomming: de politie raakt een ster kwijt',
  'wardrobe.disguise.more': 'Vermomming: de politie raakt sterren kwijt',
})) text(key, value);

// ---------------------------------------------------------------- parity: what the JS rules answer, for the C# tests
const districtsSample = [null, 'Binnenstad', 'Helpman', 'Westerhaven'];
const shops = [];
for (const key of ['kleding', 'De Kledingkast@120,44', 'Modehuis Noord@-3012,881', 'x', 'Schoenen@5,5']) {
  for (const day of [1, 5, 12, 40]) {
    for (const wijk of districtsSample) {
      const stock = clothing.shopStock(key, day, undefined, wijk);
      shops.push({ key, day, district: wijk, profiles: clothing.shopProfiles(key, wijk), stock, prices: stock.map((p) => clothing.shopPrice(p, key, day, wijk)) });
    }
  }
}
const sales = Array.from({ length: 60 }, (_, d) => clothing.saleOn(d)?.profile ?? null);
const npcs = [];
const roles = [...Object.keys(data.ROLE_POOLS), 'voetbalnpc-onbekend'];
const ctxs = [{}, { hair: true, body: true }, { rain: true, area: 'centrum', hair: true, old: true }, { hot: true, body: true, level: 'top' }];
for (const role of roles) {
  for (const [i, ctx] of ctxs.entries()) {
    for (const seed of [1, 7 + i * 1000, 'ped-93']) npcs.push({ seed: String(seed), role, ctx, worn: clothing.npcOutfit(seed, role, ctx) });
  }
}
const advice = [];
for (const role of ['voetganger', 'student', 'toerist', 'bouwvakker', 'zakenman']) {
  for (const cat of ['student', 'volwassen', 'bejaard']) for (let seed = 1; seed <= 12; seed++) advice.push({ seed, role, cat, worn: age.adviesOutfit(seed, role, {}, cat) });
}
const pedRoles = [];
for (const area of ['standaard', 'student', 'chic', 'bakfiets', 'industrie', 'monument', 'centrum']) {
  for (const hour of [3, 7, 12, 21]) {
    for (let seed = 1; seed <= 8; seed++) pedRoles.push({ seed: String(seed), area, hour, rain: seed % 2 === 0, matchday: seed % 4 === 0 ? 0.6 : 0, role: clothing.pedRole(seed, { area, hour, rain: seed % 2 === 0, matchday: seed % 4 === 0 ? 0.6 : 0 }) });
  }
}
const kits = [];
for (const level of kit.LEVEL_IDS) {
  for (const role of ['veld', 'keeper']) {
    for (const mode of ['wedstrijd', 'training', 'intro']) {
      for (const variant of ['thuis', 'uit', 'derde']) {
        const spec = { color: 'blauw', color2: 'geel', pattern: 'kruis', level, role, variant, mode, long: variant === 'uit', captain: true, number: 9, name: 'x', clubId: 'club-' + level };
        const k = kit.kitWorn(spec);
        kits.push({ spec, worn: k.worn, number: k.extras.number, sponsor: k.extras.sponsor ? k.extras.sponsor.name : null, variant: k.variant });
      }
    }
  }
}
const codes = [];
for (const n of npcs.filter((_, i) => i % 7 === 0)) {
  const code = clothing.encodeOutfit(n.worn);
  codes.push({ worn: n.worn, code, start: clothing.isStartOutfitCode(code), decoded: clothing.decodeOutfit(code) });
}
for (const ch of ['tammo', 'anita']) {
  const worn = { ...data.DEFAULT_WORN[ch], hair: hair.DEFAULT_HAIR[ch] };
  const code = clothing.encodeOutfit(worn);
  codes.push({ worn, code, start: clothing.isStartOutfitCode(code), decoded: clothing.decodeOutfit(code) });
}
const reactions = npcs.filter((n) => n.role === 'supporter' || n.role === 'politie').map((n) => ({
  worn: n.worn, key: react.outfitKey(n.worn), stare: react.outfitStare(n.worn, 23), stars: disguise.disguiseStars(data.DEFAULT_WORN.tammo, n.worn),
}));
for (const s of [...data.SETS, ...data.LOOKS]) {
  const worn = Object.fromEntries(s.pieces.map((p) => [data.pieceSlot(p), p]));
  reactions.push({ worn, key: react.outfitKey(worn), stare: react.outfitStare(worn, 23), stars: disguise.disguiseStars(data.DEFAULT_WORN.tammo, worn) });
}

const write = (file, value, indent = 1) => {
  const url = new URL(file, root);
  mkdirSync(new URL('./', url), { recursive: true });
  writeFileSync(url, JSON.stringify(value, null, indent) + '\n');
};
write('data-src/wardrobe/catalog.json', catalog);
write('data-src/wardrobe/hair.json', hairData);
write('data-src/wardrobe/npc.json', npc);
write('data-src/wardrobe/kit.json', kitData);
write('data-src/wardrobe/places.json', places);
write('tests/Gde.Tests/wardrobe.parity.json', { shops, sales, npcs, advice, pedRoles, kits, codes, reactions }, 0);
write('text/wardrobe.nl.json', Object.fromEntries(Object.keys(texts).sort().map((k) => [k, texts[k]])));
console.log(`items ${items.length}, texts ${Object.keys(texts).length}, fixtures ${shops.length + npcs.length + advice.length + pedRoles.length + kits.length + codes.length + reactions.length}`);
