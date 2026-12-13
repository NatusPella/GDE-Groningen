// De rem bij een trage gast (#1669): node scripts/snaprem_test.mjs
import fs from 'node:fs';
import { snapHz, REM_FACTOR } from '../game/js/net/snaprem.js';
let fails = 0;
const ok = (c, n) => { if (!c) { fails++; console.log('FAIL ' + n); } };
ok(snapHz(20, { status: 'ok', kentSnaptijd: true }) === 20, 'een gewone gast krijgt de volle snelheid');
ok(snapHz(20, { status: 'lag', kentSnaptijd: true }) === 20 * REM_FACTOR, 'een gast in lag krijgt de helft');
ok(snapHz(20, { status: 'ok', vol: true, kentSnaptijd: true }) === 10, 'een volle wachtrij remt ook');
ok(snapHz(20, { status: 'lag', vol: true, kentSnaptijd: false }) === 20, 'een gast zonder snaptijd rekent met de vaste snelheid: geen rem');
ok(snapHz(20) === 20, 'zonder gegevens geen rem');
ok(snapHz(20, { kentSnaptijd: true, stap: 2 }) === 10 && snapHz(20, { kentSnaptijd: true, stap: 1 }) === 15, 'een trage lijn (omlooptijd) remt via de stappen');
ok(snapHz(20, { kentSnaptijd: true, stap: 1, status: 'lag' }) === 10, 'de strengste van de twee remmen telt');
const src = fs.readFileSync(new URL('../game/js/net/session.js', import.meta.url), 'utf8');
ok(/snapHz\(SNAP_HZ, \{ status: this\.status, vol, kentSnaptijd: this\.caps\.includes\('snaptijd'\), stap: this\._snapStap \}\)/.test(src), 'de host-sessie remt per gast');
ok(/snapshotStap\(this\.rtt \* 1000/.test(src), 'de omlooptijd stuurt de stap');
ok(!/this\.snapAcc >= 1 \/ SNAP_HZ/.test(src), 'de lus gebruikt de snelheid van nu');
console.log(fails ? `${fails} gefaald` : 'snaprem_test OK');
process.exit(fails ? 1 : 0);
