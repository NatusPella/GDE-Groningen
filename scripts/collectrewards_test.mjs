// Verzamelen geeft iets tastbaars (G38): elke beloning wijst naar iets dat al bestaat (een kledingstuk in een kleur, een sticker of afwerking
// uit vehiclelook.js, een productmodel voor de plank), elk geheimpje bestaat, een beloningsstuk ligt niet in de winkel, en een slotje
// zegt waar je het vindt. Zuiver; de live-kant geeft de kleding per speler en is stil na het laden.
// node scripts/collectrewards_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const {
  REWARDS, REWARD_PIECES, REWARD_PAINTS, SOUVENIRS, SOUVENIR_IDS, SOURCES, isEarned, earnedRewards, lookLock, paintLock, souvenirsOf,
  rewardText, newlyEarned, rewardSummary,
} = await import('../game/js/collectrewards.js');
const { ITEM_BY_ID, parsePiece } = await import('../game/js/clothingdata.js');
const { OPTIONS } = await import('../game/js/vehiclelook.js');
const { PAINTS } = await import('../game/js/shops.js');
const { buildProductMesh } = await import('../game/js/shopmodels3d.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// alles bestaat al
ok(new Set(REWARDS.map((r) => r.id)).size === REWARDS.length, 'unieke ids');
for (const r of REWARDS) {
  ok(SOURCES[r.source], 'een bekende verzameling', r.id);
  ok(!!r.key !== !!r.at, 'een sleutel of een aantal', r.id);
  ok(r.label && r.hint && !/de Grunn|sneeuw|winter|ijs\b/i.test(r.label + r.hint), 'tekst zonder winter en zonder "de Grunn"', r.id);
  if (r.kind === 'kleding') { const [id, col] = r.piece.split('.'); ok(ITEM_BY_ID[id] && ITEM_BY_ID[id].colors.includes(col), 'het kledingstuk bestaat in die kleur', r.piece); }
  else if (r.kind === 'sticker') ok(OPTIONS[r.field] && OPTIONS[r.field].some((o) => o.id === r.value), 'de sticker of afwerking bestaat', `${r.field}.${r.value}`);
  else if (r.kind === 'lak') ok(REWARD_PAINTS.some((p) => p.id === r.paint), 'de lak bestaat', r.paint);
  else if (r.kind === 'souvenir') ok(SOUVENIRS[r.souvenir], 'het souvenir bestaat', r.souvenir);
  else ok(false, 'onbekende soort', r.kind);
}
for (const id of SOUVENIR_IDS) ok(!!buildProductMesh(SOUVENIRS[id].mesh), 'het souvenir is een bestaand productmodel', SOUVENIRS[id].mesh);
ok(SOUVENIR_IDS.every((id) => REWARDS.some((r) => r.souvenir === id)), 'elk souvenir is te verdienen');
// de geheimpjes uit geheimen.js
const geheimSrc = fs.readFileSync(new URL('../game/js/geheimen.js', import.meta.url), 'utf8');
for (const r of REWARDS.filter((x) => x.source === 'geheimen')) ok(new RegExp(`'${r.key}'`).test(geheimSrc), 'het geheimpje bestaat in geheimen.js', r.key);
ok(REWARDS.filter((x) => x.source === 'geheimen').length === 8, 'alle acht geheimpjes geven iets');
// de lakken: in Spuit & Klaar, eigen kleur, gemarkeerd als beloning
for (const p of REWARD_PAINTS) {
  const inShop = PAINTS.find((x) => x.id === p.id);
  ok(inShop && inShop.reward === true, 'de lak staat in Spuit & Klaar als beloning', p.id);
  ok(PAINTS.filter((x) => x.color.toLowerCase() === p.color.toLowerCase()).length === 1, 'een eigen kleur', p.color);
}

// verdienen
const leeg = {};
ok(earnedRewards(leeg).length === 0 && earnedRewards(null).length === 0, 'niets gevonden: niets verdiend');
const have = { geheimen: new Set(['kamer', 'ufo']), eierballen: 10, streekverzamel: [1, 2, 3, 4, 5, 6, 7, 8], herkenningspunten: 49 };
const ids = earnedRewards(have).map((r) => r.id);
ok(JSON.stringify(ids) === JSON.stringify(['g-kamer', 'g-ufo', 'e-10', 's-8']), 'sleutels, aantallen, sets en lijsten tellen', ids.join());
ok(isEarned(REWARDS.find((r) => r.id === 'a-50'), { herkenningspunten: 50 }) && !isEarned(REWARDS.find((r) => r.id === 'a-50'), { herkenningspunten: 'veel' }), 'rommel telt niet');
ok(newlyEarned(have, ['g-kamer', 'g-ufo']).map((r) => r.id).join() === 'e-10,s-8' && newlyEarned(have, new Set(ids)).length === 0, 'nieuw sinds de vorige telling');

// slotjes
ok(lookLock('decal', 'ster', leeg) === 'Te vinden: een geheimpje boven Zernike' && lookLock('decal', 'ster', have) === '', 'een sticker staat dicht tot je hem vindt');
ok(lookLock('decal', 'kwark', leeg) === '' && lookLock('stripe', 'racing', leeg) === '', 'gewone stickers blijven te koop');
ok(paintLock('eierbalgoud', leeg) === 'Te vinden: 20 eierballen' && paintLock('eierbalgoud', { eierballen: 20 }) === '' && paintLock('rood', leeg) === '', 'een lak staat dicht tot 20 eierballen');
ok(JSON.stringify(souvenirsOf({ geheimen: ['peerd'], herkenningspunten: 160 })) === JSON.stringify(['peerdmok', 'ansichtkaart', 'stripboek']), 'souvenirs voor de plank');

// teksten
for (const r of REWARDS) { const t = rewardText(r); ok(t.length > 10 && t.endsWith('.') && !/undefined|NaN/.test(t), 'een kaartje', r.id); }
const sum = rewardSummary(have);
ok(sum.length === REWARDS.length && sum.filter((x) => x.got).length === 4, 'overzicht: alles, met wat je hebt');

// een beloningsstuk ligt niet in de winkel
const C = await import('../game/js/clothing.js');
let seenReward = false;
for (let day = 1; day < 40 && !seenReward; day++) for (const p of C.shopStock('Stoer & Stads|10,20', day)) if (REWARD_PIECES.has(p)) seenReward = true;
ok(!seenReward, 'de winkel verkoopt geen beloningsstuk (40 dagen)');
ok([...REWARD_PIECES].every((p) => parsePiece(p)), 'elk beloningsstuk is een geldig stuk');

// live: geeft de kleding, stil na het laden, daarna een kaartje per nieuwe beloning
{
  const L = await import('../game/js/collectrewardslive.js');
  const { collectHook } = await import('../game/js/latehooks.js');
  ok(typeof collectHook.lookLock === 'function' && collectHook.paintLock('eierbalgoud') === 'Te vinden: 20 eierballen', 'de haken staan klaar voor de winkels');
  const msgs = []; const w = { addMessage: (t, d, o) => msgs.push([t, o && o.kicker]) };
  L.resetCollectRewards();
  ok(L.syncCollectRewards(w).length === 0 && msgs.length === 0, 'de eerste telling is stil');
  ok(L.syncCollectRewards(w).length === 0, 'niets veranderd: niets nieuw');
  const src = fs.readFileSync(new URL('../game/js/collectrewardslive.js', import.meta.url), 'utf8');
  ok(/givePiece\('tammo'/.test(src) && /givePiece\('anita'/.test(src) && !/world\.player|coopNet|savegame/.test(src), 'kleding voor beide personages, per speler, niets over het net');
}
// de plank in de flat en de werkplaats vragen via de haak
const furn = fs.readFileSync(new URL('../game/js/furniture.js', import.meta.url), 'utf8');
ok(/souvenirShelf/.test(furn) && /collectHook\.souvenirs/.test(furn), 'de flat zet de souvenirs op een dressoir');
const offer = fs.readFileSync(new URL('../game/js/tuningoffer.js', import.meta.url), 'utf8');
ok(/collectHook\.lookLock/.test(offer), 'de werkplaats zegt waar je een sticker vindt');

console.log(`collectrewards_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
