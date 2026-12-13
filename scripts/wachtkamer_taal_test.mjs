// P28: de eerste keuzeschermen van Samen spelen praten geen routertaal (UPnP, poort, IP-adres); die staat alleen in toestemming en diagnose.
//   node scripts/wachtkamer_taal_test.mjs
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const lobby = readFileSync(new URL('../game/js/lobby.js', import.meta.url), 'utf8');
const methode = lobby.slice(lobby.indexOf("case 'methode'"), lobby.indexOf("case 'toestemming'"));
const maakt = lobby.slice(lobby.indexOf("case 'host-maakt-code'"), lobby.indexOf("case 'host-wacht'"));
ok(methode.length > 100 && !/UPnP|router|IP-adres/i.test(methode), 'methodekeuze: geen UPnP, router of IP-adres', methode.match(/UPnP|router|IP-adres/i));
ok(!/router|poort/i.test(maakt), 'wachten op de code: geen routertaal', maakt.match(/router|poort/i));
ok(/Rechtstreeks verbinden/.test(methode) && /Kamercode/.test(methode), 'kamercode blijft de eerste route, rechtstreeks heeft een gewone naam');
const wz = readFileSync(new URL('../game/js/multiplayerwizardui.js', import.meta.url), 'utf8');
ok(!/IP-adres \(direct\)/.test(wz) && /Rechtstreeks verbinden/.test(wz), 'de wizard gebruikt dezelfde naam');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
