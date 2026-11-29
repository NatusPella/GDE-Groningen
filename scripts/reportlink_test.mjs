// node scripts/reportlink_test.mjs: de meld-link (game/js/reportlink.js, ADR 0055): vaste URL zonder gegevens, geen opvraag, uitzondering in de netwerkregel, rij in het hoofdmenu.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { MELD_URL, MELD_TEKST, MELD_RIJ, meldMag, openMelding } from '../game/js/reportlink.js';
import { menuItems, menuToets } from '../game/js/hoofdmenu.js';
import { NETWERK_GOEDGEKEURD } from './release/rules_audit.mjs';
import { formatReport } from '../game/js/gpudiag.js';

let fail = 0;
const ok = (n, c, x = '') => { if (!c) fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : ' ' + x}`); };

ok('URL is exact de vaste GitHub-URL', MELD_URL === 'https://github.com/NatusPella/GDE-Groningen/issues/new/choose');
const u = new URL(MELD_URL);
ok('geen querystring, geen hash, geen login', !u.search && !u.hash && !u.username && !u.password);
const bron = fs.readFileSync(new URL('../game/js/reportlink.js', import.meta.url), 'utf8');
ok('reportlink.js bevat geen fetch en precies een adres', !/\bfetch\s*\(|XMLHttpRequest/.test(bron) && (bron.match(/https?:\/\//g) || []).length === 1);
const uitz = NETWERK_GOEDGEKEURD['game/js/reportlink.js'];
ok('uitzondering in de netwerkregel, alleen github.com, met reden', !!uitz && uitz.host === 'github.com' && !!uitz.reden);
const require = createRequire(import.meta.url);
const { safeExternalUrl } = require('../desktop/externurl.cjs');
ok('de app laat de URL door het veilige kanaal', safeExternalUrl(MELD_URL) === MELD_URL);

const calls = [];
const win = { open: (...a) => calls.push(a) };
ok('openMelding opent precies de vaste URL, noopener, nieuw tabblad',
  openMelding({ win }) && calls.length === 1 && calls[0][0] === MELD_URL && calls[0][1] === '_blank' && /noopener/.test(calls[0][2]) && calls[0].length === 3);
ok('niet tijdens een film of missie', !openMelding({ win, film: true }) && !openMelding({ win, missie: true }) && calls.length === 1 && meldMag());
ok('zonder venster of met een kapot venster geen fout', openMelding({ win: null }) === false && openMelding({ win: { open() { throw new Error('x'); } } }) === false);

const it = menuItems({ heeftSave: true, desktop: true, aantal: 2 });
ok('hoofdmenu: de meldrij is de laatste, klein, met tekst', it[it.length - 1].id === 'melden' && it[it.length - 1].klein && it[it.length - 1].label === MELD_TEKST.regel && MELD_RIJ.icoon === 'bericht');
ok('hoofdmenu: toetsenbord bereikt de rij (omhoog vanaf de held, Enter kiest)', menuToets('ArrowUp', 0, it).focus === it.length - 1 && menuToets('Enter', it.length - 1, it).kies === 'melden');
ok('hoofdmenu: zonder app en zonder save blijft de rij er ook', menuItems({}).some((x) => x.id === 'melden'));
const rapport = formatReport({ version: '0.99.1', gl: { renderer: 'x' } });
ok('technische info bevat de versie als eigen regel', /^Versie: 0\.99\.1$/m.test(rapport));
console.log(fail ? `${fail} FOUT(EN)` : 'reportlink_test: alles groen');
process.exit(fail ? 1 : 0);
