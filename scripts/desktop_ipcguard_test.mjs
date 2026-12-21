// #1602 (veiligheid 20): IPC alleen vanuit het hoofdframe van het spel.
// node scripts/desktop_ipcguard_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { guardIpc } = require('../desktop/ipcguard.cjs');
const { isGameSender } = require('../desktop/externurl.cjs');

const reg = { on: {}, handle: {} };
const ipc = guardIpc({ on: (k, f) => { reg.on[k] = f; }, handle: (k, f) => { reg.handle[k] = f; } }, (e) => isGameSender(e, 'app', 'game'));
let n = 0;
ipc.on('a', (e) => { n++; e.returnValue = 7; });
ipc.handle('b', (e, x) => x * 2);
const frame = { url: 'app://game/index.html' };
const goed = { senderFrame: frame, sender: { mainFrame: frame } };
const vreemd = { senderFrame: { url: 'https://example.invalid/' }, sender: {} };
const sub = { senderFrame: { url: 'app://game/x.html' }, sender: { mainFrame: frame } };
reg.on.a(goed); assert.equal(n, 1); assert.equal(goed.returnValue, 7);
for (const e of [vreemd, sub]) { reg.on.a(e); assert.equal(e.returnValue, null); assert.equal(reg.handle.b(e, 4), null); }
assert.equal(n, 1, 'een vreemd bericht doet niets');
assert.equal(reg.handle.b(goed, 4), 8);
const main = fs.readFileSync(new URL('../desktop/main.js', import.meta.url), 'utf8');
assert.ok(main.indexOf('guardIpc(ipcMain') > 0 && main.indexOf('guardIpc(ipcMain') < main.search(/ipcMain\.(on|handle)\(/), 'de poort staat vóór de eerste registratie');
assert.ok(JSON.parse(fs.readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8')).build.files.includes('ipcguard.cjs'), 'ipcguard.cjs zit in de verpakking');
console.log('desktop_ipcguard_test: ok');
