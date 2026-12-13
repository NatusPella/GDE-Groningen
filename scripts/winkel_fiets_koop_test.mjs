// Fietsenwinkel kopen op de echte wereld (#1525): in de fietsenwinkel van de stad rekent een fiets af, het geld daalt en de fiets staat
// in de wereld. Gebruikt de stadstegels van een gebouwde wereld (game/world of GAME_WORLD); zonder die: SKIP.
// Samen spelen: elke speler koopt met eigen geld (#429); hier loopt alleen de eigen speler.
//   node scripts/winkel_fiets_koop_test.mjs
import assert from 'node:assert/strict';
import { heeftWereld, laadStadTegels } from './lib/stadtegels.mjs';

if (!heeftWereld()) { console.log('SKIP winkel_fiets_koop_test.mjs: geen game/world (cd desktop && npm run stage)'); process.exit(0); }
const S = await import('../game/js/shops.js');
const map = (await laadStadTegels()).world;
const world = { map, money: 5000, time: 10, day: 3, player: { x: 0, y: 0 }, players: [], character: 'tammo', ammo: {}, vehicles: [], weapon: 'fists', wanted: 0, addMessage() {}, phoneNotifications: [], input: {}, onRespawn: [] };
// initShops tekent DOM; de winkel zelf is hier een punt aan de weg midden in de echte stad (het vaste uitwijkpunt van spawnOwnedRaw)
const winkel = { type: 'fietsen', name: 'Trap & Toeter', x: -0.84, y: 0.33, tagline: 't' };
assert.ok(map.nearestRoadPoint(winkel.x, winkel.y, 400, false), 'er ligt een weg bij de winkel');
const items = S.shopMenuFor(world, winkel).sections().flatMap((s) => s.items || []);
const fiets = items.find((i) => i.price > 0 && !i.disabled && typeof i.buy === 'function');
assert.ok(fiets, 'de fietsenwinkel heeft een koopbaar artikel');
const voor = world.money, vloot = world.vehicles.length;
const res = fiets.buy();
assert.ok(res !== undefined && world.money < voor, `kopen rekent af (${voor} -> ${world.money}, ${String(res).slice(0, 60)})`);
assert.ok(world.vehicles.length > vloot, 'de gekochte fiets staat in de wereld');
console.log('winkel_fiets_koop_test ok:', fiets.label || fiets.id, voor - world.money, 'euro');
