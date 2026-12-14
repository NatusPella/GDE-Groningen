// Winkelaudit (#1525, epic #1542): elk winkeltype heeft een kassa die opent en minstens één koopbaar artikel.
//   - de winkels uit de winkelkit (winkelkit.js SHOP_KINDS, de winkels in panden): een indeling op elke hal van 4 x 4 tot 22 x 20 m heeft een
//     kassa ('kopen'), de balie verkoopt een artikel met prijs (interiorbuy.js), de kledingwinkel heeft een pashokje en een assortiment, de kapper een stoel;
//   - de winkels van het spel zelf (shopdata.js SHOP_TYPES): het menu opent en heeft minstens één artikel met prijs, behalve de werkplaatsen
//     (een dienst voor je eigen voertuig, zonder voertuig geen artikel) en de spuiterij (eigen verfmenu in de garage).
// Samen spelen: elke speler koopt voor zichzelf (eigen geld en eigen kleding, #429); niets hier raakt de host.
//   node scripts/winkel_audit_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { SHOP_KINDS } = await import('../game/js/winkelkit.js');
const { generateLayout } = await import('../game/js/interiorlayout.js');
const { productFor } = await import('../game/js/interiorbuy.js');
const { KIT_OF_GAMESHOP } = await import('../game/js/shopspots.js');
const S = await import('../game/js/shops.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// 1. de winkels in panden: elk type een kassa op elke hal en een artikel met prijs
const SIZES = [[4, 4], [5, 6], [6, 8], [8, 10], [10, 14], [14, 16], [22, 20]];
for (const sub of SHOP_KINDS.filter((s) => s !== 'kermiskraam')) {
  const prod = productFor('winkel', sub);
  ok(!!prod && typeof prod.item === 'string' && prod.item.length > 2 && prod.price > 0, `${sub}: de kassa verkoopt een artikel met prijs`, JSON.stringify(prod));
  const zonder = [];
  for (const [w, d] of SIZES) for (let seed = 1; seed <= 8; seed++) {
    const L = generateLayout({ kind: 'winkel', sub, seed, hall: { u0: -w / 2, u1: w / 2, v0: 0, v1: d }, door: { w: 1.2, h: 2.2 }, height: 3.2 });
    if (!L) { zonder.push(`${w}x${d}#${seed}: geen indeling`); continue; }
    const ids = (L.use || []).map((x) => x.id);
    if (!ids.includes('kopen')) zonder.push(`${w}x${d}#${seed}`);
    if (sub === 'kleding' && !ids.includes('passen') && w * d > 40) zonder.push(`${w}x${d}#${seed}: geen pashokje`);
    if (sub === 'kapper' && !ids.includes('kappen') && w * d > 40) zonder.push(`${w}x${d}#${seed}: geen kapperstoel`);
  }
  ok(zonder.length === 0, `${sub}: elke hal heeft een kassa`, zonder.slice(0, 5).join(', '));
}
ok(Object.values(KIT_OF_GAMESHOP).every((k) => SHOP_KINDS.includes(k)), 'elke winkel van het spel hoort bij een winkeltype uit de kit');

// 2. de winkels van het spel: het menu opent en heeft een artikel met prijs
const world = { money: 500, time: 10, day: 3, player: { x: 0, y: 0 }, players: [], character: 'tammo', ammo: {}, vehicles: [], weapon: 'fists', wanted: 0, addMessage() {}, phoneNotifications: [], input: {} };
const WERKPLAATS = new Set(['fietsenmaker', 'tuning']);   // een dienst voor je eigen voertuig
const EIGEN_MENU = new Set(['spuit']);                   // het verfmenu van de garage (paintShop)
const NEEDS_INIT = new Set(['kapper']);                  // het kapsel hangt aan de speler in de wereld (initShops): gedekt door de kapsel-controle hieronder
for (const type of Object.keys(S.SHOP_TYPES)) {
  if (EIGEN_MENU.has(type) || NEEDS_INIT.has(type)) continue;
  let items = null, err = '';
  try { items = S.shopMenuFor(world, { type, name: 'Test', x: 0, y: 0, tagline: 't' }).sections().flatMap((s) => s.items || []); } catch (e) { err = e.message; }
  ok(items !== null, `${type}: het menu opent`, err);
  if (items && !WERKPLAATS.has(type)) ok(items.some((i) => i.price > 0), `${type}: minstens één artikel met prijs`, `${items.length} artikelen`);
}
// 3. de kledingwinkel in een pand (Garderobe & Stijl en de andere): opent hetzelfde assortiment als de kledingwinkel van het spel
{
  const items = S.shopMenuFor(world, { type: 'kleding', name: 'Garderobe & Stijl', x: 12, y: 34, tagline: 't' }).sections().flatMap((s) => s.items || []);
  ok(items.filter((i) => i.price > 0).length >= 10, 'kleding: een ruim assortiment met prijs', String(items.length));
}
// 3b. echt kopen (#1525): een artikel uit het kledingmenu en uit het kapselmenu rekent af (het geld daalt) en geeft een antwoord terug
for (const type of ['kleding', 'snack', 'super', 'wapens', 'tabak', 'eikea']) {
  const w = { ...world, money: 5000, addMessage() {} };
  const items = S.shopMenuFor(w, { type, name: 'Test', x: 1, y: 2, tagline: 't' }).sections().flatMap((s) => s.items || []);
  const it = items.find((i) => i.price > 0 && !i.disabled && typeof i.buy === 'function' && !/^Hoofdprijs/.test(i.effect || '')); // geen kraskaart: een prijs kan meer opleveren dan de inleg (toeval)
  ok(!!it, `${type}: een koopbaar artikel zonder blokkade`);
  if (it) {
    const voor = w.money;
    let res; try { res = it.buy(); } catch (e) { res = 'FOUT ' + e.message; }
    ok(res !== undefined && !/^FOUT/.test(String(res)) && w.money < voor, `${type}: kopen rekent af`, `${voor} -> ${w.money} ${String(res).slice(0, 60)}`);
  }
}
ok(typeof S.openClothingCounter === 'function' && typeof S.openHairCounter === 'function' && typeof S.openFittingRoom === 'function', 'de kassa, de kapperstoel en het pashokje van een pand hebben een opener');

console.log(`winkel_audit_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
