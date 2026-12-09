// #1479 (S7, menu-meta-audit): in Samen spelen loopt de wereld door achter het pauzemenu. Dan heet het geen "Pauze", staat er
// "De wereld loopt door" bij de klok, en ververst de klok elke seconde. Haalt de pure regels uit de bron (zoals pauzemenu_slot_test).
//   node scripts/pauzemenu_samen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { genoegSpelers } from '../game/js/coopnet.js';

const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
const runsSrc = pm.match(/export const worldRunsBehindMenu = [^\n]+/)[0].replace('export ', '');
const titleSrc = pm.match(/export const menuTitle = [^\n]+/)[0].replace('export ', '');
// eslint-disable-next-line no-new-func
const { worldRunsBehindMenu, menuTitle } = new Function('genoegSpelers', `${runsSrc}\n${titleSrc}\nreturn { worldRunsBehindMenu, menuTitle };`)(genoegSpelers);

const host = (n) => ({ coopNet: { role: 'host', hub: { roster: { spelers: Array.from({ length: n }, (_, i) => ({ slot: i, verbinding: 'goed' })) } } } });
assert.equal(worldRunsBehindMenu({}), false, 'alleen: de wereld staat stil');
assert.equal(worldRunsBehindMenu(host(1)), false, 'sessie open zonder gast: stil');
assert.equal(worldRunsBehindMenu(host(2)), true, 'met een gast: de wereld loopt door');
assert.equal(worldRunsBehindMenu({ coopNet: { role: 'client' } }), true, 'een gast: de wereld van de ander loopt altijd door');
assert.equal(menuTitle(false, false), 'Pauze');
assert.equal(menuTitle(false, true), 'Menu', 'geen "Pauze" als de wereld doorloopt');
assert.equal(menuTitle(true, false), 'Menu', 'voor de start: Menu');

assert.ok(/De wereld loopt door/.test(pm), 'de regel staat bij de klok');
assert.ok(/setInterval\(\(\) => \{ if \(open\) refreshInfo\(\); \}, 1000\)/.test(pm) && /clearInterval\(infoTimer\)/.test(pm), 'de klok ververst elke seconde en de timer stopt bij sluiten');
assert.ok(!/#pm-title'\)\.textContent = prestart \? 'Menu' : 'Pauze'/.test(pm), 'geen vaste titel Pauze meer');
console.log('pauzemenu_samen_test ok');
