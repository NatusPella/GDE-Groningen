// Regenerates wardrobe.json, golden.json (parity with the JavaScript game, used by the tests) and text/wardrobe.nl.json.
// Run from anywhere with node.
import { writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const js = (m) => import(new URL(`../../../game/js/${m}.js`, here));
const [data, clothing, hair, cat, uit, gen, work, jobs, plek, wijk, rewards, kapper] = await Promise.all(
  [
    'clothingdata',
    'clothing',
    'clothinghair',
    'kledingcatalogus',
    'uiterlijk',
    'outfitgenerator',
    'werkkleding',
    'loopbaan',
    'plekkleding',
    'wijkstem',
    'collectrewards',
    'kapperkeuze',
  ].map(js),
);
const economyJobs = (await import(new URL('../economy/jobs.json', here), { with: { type: 'json' } })).default;
const out = (file, value) => writeFileSync(new URL(file, here), JSON.stringify(value) + '\n');

const text = {};
const t = (key, value) => {
  if (value) text[`wardrobe.${key}`] = value;
};
const key = (id) => id.replaceAll(':', '.');

for (const s of data.SLOTS) {
  t(`slot.${s.id}.name`, s.label);
  t(`slot.${s.id}.empty`, s.empty);
}
for (const [id, [name]] of Object.entries(data.PALETTE)) t(`color.${id}`, name);
for (const [id, name] of Object.entries(data.PROFILES)) t(`profile.${id}`, name);
for (const r of Object.values(data.RARITY)) t(`rarity.${r.id}`, r.label);
for (const i of data.ITEMS) {
  t(`item.${i.id}.name`, i.label);
  t(`item.${i.id}.desc`, i.desc);
}
for (const s of data.SETS) {
  t(`set.${key(s.id)}.name`, s.label);
  t(`set.${key(s.id)}.desc`, s.desc);
}
for (const s of [...data.LOOKS, ...data.STORY_LOOKS]) {
  t(`set.${s.id}.name`, s.label);
  t(`set.${s.id}.desc`, s.desc);
}
for (const b of cat.merkparodieen) {
  t(`brand.${b.id}.name`, b.naam);
  t(`brand.${b.id}.slogan`, b.slogan);
}
cat.SLOGANS.forEach((s, i) => {
  t(`slogan.${i}`, s);
});
for (const [id, label] of Object.entries(hair.HAIR_LABELS)) t(`hair.style.${id}`, label);
for (const c of hair.HAIR_COLORS) t(`hair.color.${c.id}`, c.label);
for (const g of [...kapper.HAIR_GROUPS, { id: 'overig', title: 'Overig' }]) t(`hair.group.${g.id}`, g.title);
for (const [id, b] of Object.entries(hair.BODY_TYPES)) t(`body.${id}`, b.label);
const hero = (c) => (c === 'anita' ? 'tessa' : c);
for (const [c, lines] of Object.entries(hair.HAIR_REACTIONS))
  lines.forEach((l, i) => {
    t(`hair.reaction.${hero(c)}.${i}`, l);
  });
for (const [style, per] of Object.entries(hair.HAIR_STYLE_REACTIONS))
  for (const [c, l] of Object.entries(per)) t(`hair.reaction.${hero(c)}.${style}`, l);
for (const [c, l] of Object.entries(hair.HAIR_COLOR_REACTIONS)) t(`hair.reaction.${hero(c)}.playful`, l);
for (const [kind, lines] of Object.entries(kapper.CUT_LINES))
  lines.forEach((l, i) => {
    t(`hair.cut.${kind}.${i}`, l);
  });
t('character.tammo', 'Tammo');
t('character.anita', 'Tessa');
for (const [field, label] of Object.entries(uit.VELD_LABEL)) t(`appearance.field.${field}`, label);
const fields = {};
for (const field of uit.VELDEN) {
  fields[field] = uit.opties(field, { alles: true }).map((o) => {
    t(`appearance.${field}.${o.id}`, o.label);
    return {
      id: String(o.id),
      hex: o.hex ?? null,
      drawn: o.getekend !== false,
      piece: o.stuk ?? null,
      playful: !!o.speels,
    };
  });
}
for (const [id, label] of uit.KLEDING_TABS) t(`tab.${id}`, label);

// neighbourhood styles (#1671): which department a shop in a neighbourhood leads with, and the compliment of a passer-by
const neighbourhoods = {};
for (const name of wijk.wijkNamen()) {
  const p = plek.profielVoorWijk(name);
  if (p) neighbourhoods[name] = p;
}
for (const [name, profile] of Object.entries(neighbourhoods)) {
  const worn = Object.fromEntries(
    data.ITEMS.filter((i) => i.profiles.includes(profile)).map((i) => [i.slot, `${i.id}.${i.colors[0]}`]),
  );
  t(`compliment.${profile}`, plek.plekCompliment(worn, name, 0));
}

const professions = {};
for (const [trade, def] of Object.entries(work.WERKKLEDING)) {
  t(`workwear.${trade}`, def.label);
  professions[trade] = def.worn;
}
const jobWear = {};
for (const j of economyJobs) if (professions[jobs.vakVanBaan(j.id)]) jobWear[j.id] = jobs.vakVanBaan(j.id);

Object.assign(text, {
  'wardrobe.preset.default': 'Outfit {0}',
  'wardrobe.no.money': 'Daar heb je nu niet genoeg geld voor',
  'wardrobe.no.unknown': 'Onbekend kledingstuk',
  'wardrobe.no.notOwned': 'Dat heb je niet',
  'wardrobe.no.owned': 'Dat heb je al',
  'wardrobe.no.wearing': 'Heb je al aan',
  'wardrobe.no.notSold': 'Dat ligt hier vandaag niet',
  'wardrobe.no.empty': 'Daar draag je niets',
  'wardrobe.no.shoes': 'Op blote voeten door Grunn? Kies andere schoenen',
  'wardrobe.no.bottom': 'Een broek hoort erbij. Kies een andere',
  'wardrobe.no.torso': 'Zonder shirt of jas loop je niet de straat op',
  'wardrobe.no.missing': 'Niet alle stukken zijn in je kast',
  'wardrobe.no.preset': 'Die outfit is leeg',
  'wardrobe.no.presetCode': 'Die code kan ik niet lezen',
  'wardrobe.no.noPreset': 'Bewaar eerst een outfit in je kast',
  'wardrobe.no.onlyPreset': 'Je draagt de enige outfit die je hebt bewaard',
  'wardrobe.no.nothingToUndo': 'Er is niets om terug te zetten',
  'wardrobe.no.undo': 'Terugdraaien kan niet meer',
  'wardrobe.no.bald': 'Kaal: geen haar om te verven',
  'wardrobe.no.hair': 'Dat kapsel heb je nog niet. Nieuwe haren haal je bij de kapper',
  'wardrobe.no.created': 'Dit kan alleen aan het begin van het spel',
  'wardrobe.no.closed': 'De deur is op slot. Eerst de politie kwijt!',
  'wardrobe.reason.clothing': 'Kleding',
  'wardrobe.reason.barber': 'Kapper',
  'wardrobe.reason.undo': 'Teruggedraaid',
});

const meta = cat.CAT_META;
out('wardrobe.json', {
  slots: data.SLOT_IDS,
  requiredSlots: data.REQUIRED_SLOTS,
  palette: data.PALETTE_IDS.map((id) => ({ id, hex: data.PALETTE[id][1] })),
  profiles: Object.keys(data.PROFILES),
  items: data.ITEMS.map((i) => ({
    id: i.id,
    slot: i.slot,
    kind: i.kind,
    price: i.price,
    rarity: data.RARITY[i.rarity].id,
    profiles: i.profiles,
    colors: i.colors,
    npc: i.npc,
    brand: meta[i.id]?.logo ?? null,
  })),
  sets: [
    ...data.SETS.map((s) => ({
      id: s.id,
      key: s.key,
      character: s.char,
      price: s.price,
      pieces: s.pieces,
      stealth: s.bonus?.stealth ?? 0,
      story: false,
    })),
    ...data.LOOKS.map((s) => ({
      id: s.id,
      key: s.id,
      character: null,
      price: s.price ?? null,
      pieces: s.pieces,
      stealth: 0,
      story: false,
    })),
    ...data.STORY_LOOKS.map((s) => ({
      id: s.id,
      key: s.id,
      character: null,
      price: null,
      pieces: s.pieces,
      stealth: 0,
      story: true,
    })),
  ],
  disguises: [...data.DISGUISE_LOOK_KEYS],
  defaultWorn: data.DEFAULT_WORN,
  defaultHair: hair.DEFAULT_HAIR,
  rewards: [...rewards.REWARD_PIECES],
  brands: cat.merkparodieen.map((b) => ({ id: b.id, color: b.kleur })),
  slogans: cat.SLOGANS.length,
  workwear: professions,
  jobWear,
  neighbourhoods,
  rules: {
    shopStock: data.SHOP_STOCK,
    rareChance: data.SHOP_RARE_CHANCE,
    saleDiscount: data.SALE_DISCOUNT,
    presetCount: data.PRESET_COUNT,
    presetNameMax: data.PRESET_NAME_MAX,
    hairStylePrice: hair.HAIR_STYLE_PRICE,
    baldPrice: hair.HAIR_STYLE_PRICE_BALD,
    undoSeconds: 60,
    styleMatchPieces: plek.PAST_STUKKEN,
    complimentChance: plek.COMPLIMENT_KANS,
  },
});

// appearance: hair, body and the choices of the character creator
const appearanceDefaults = Object.fromEntries(uit.CHAR_IDS.map((c) => [c, strip(uit.defaultUiterlijk(c))]));
function strip(u) {
  const { v, startkleur, lengte, ...rest } = u;
  return { ...Object.fromEntries(Object.entries(rest).map(([k, x]) => [k, String(x)])), lengte: String(lengte) };
}
out('appearance.json', {
  hairStyles: hair.HAIR_STYLE_IDS,
  hairGroups: kapper.HAIR_GROUPS.map((g) => ({ id: g.id, styles: g.ids })),
  hairColors: hair.HAIR_COLORS.map((c) => ({ id: c.id, price: c.price, hex: c.hair ?? null })),
  playfulColors: hair.HAIR_PLAYFUL_COLORS,
  bodies: hair.BODY_IDS.map((id) => ({ id, ...hair.BODY_TYPES[id], label: undefined })),
  fields: uit.VELDEN.map((id) => ({ id, options: fields[id] })),
  defaults: appearanceDefaults,
  startColorSlots: uit.STARTKLEUR_SLOTS,
  startOutfits: Object.fromEntries(
    uit.CHAR_IDS.map((c) => [c, gen.startLooks(c).map((l) => ({ id: l.id, worn: l.worn }))]),
  ),
});

// golden values from the JavaScript rules
const shops = ['kleding', 'Zomerzolder|120,-44', 'Kledingwinkel|0,0'];
const golden = { shops: [], outfits: [], appearances: [] };
for (const shop of shops)
  for (const day of [1, 5, 12, 40])
    for (const area of [null, 'Professorenbuurt', 'Zuiderpark']) {
      const stock = clothing.shopStock(shop, day, data.SHOP_STOCK, area);
      golden.shops.push({
        shop,
        day,
        neighbourhood: area,
        stock: [...stock].sort(),
        prices: [...stock].sort().map((p) => clothing.shopPrice(p, shop, day, area)),
      });
    }
for (let seed = 1; seed <= 12; seed++) {
  const worn = {
    ...clothing.npcOutfit(seed, ['voetganger', 'student', 'toerist', 'boer'][seed % 4]),
    hair: `${hair.HAIR_STYLE_IDS[seed % 17]}.${hair.HAIR_COLORS[seed % 15].id}`,
    body: hair.BODY_IDS[seed % 5],
  };
  if (worn.body === 'gemiddeld') delete worn.body;
  golden.outfits.push({ worn, code: clothing.encodeOutfit(worn) });
}
for (const c of uit.CHAR_IDS)
  for (let seed = 1; seed <= 6; seed++) {
    const u = uit.randomUiterlijk(seed, c);
    golden.appearances.push({ character: c, seed, values: strip(u), code: uit.encodeUiterlijk(u, c) });
  }
out('golden.json', golden);

writeFileSync(
  new URL('../../text/wardrobe.nl.json', here),
  JSON.stringify(Object.fromEntries(Object.entries(text).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + '\n',
);
console.log(
  'items',
  data.ITEMS.length,
  'texts',
  Object.keys(text).length,
  'jobs with workwear',
  Object.keys(jobWear).length,
);
