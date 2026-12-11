// Nieuws uit de HUD (besluit eigenaar 11-12, #995): Kiekdoar-koppen komen niet meer als kaart in beeld, tenzij de speler "Nieuws in beeld"
// aanzet; ze staan dan in Telefoon > Berichten (de geschiedenis) en de radio noemt je daden. Verhaal-, missie- en uitlegmeldingen blijven.
//   node scripts/nieuws_uit_hud_test.mjs
import { readFileSync } from 'node:fs';
import { newsHidden, appForNote } from '../game/js/phoneapp.js';

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok ' + m); };
const src = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

ok(newsHidden({ app: 'sikkom' }, {}, { nieuwsInBeeld: false }), 'een Kiekdoar-kop komt standaard niet als kaart');
ok(!newsHidden({ app: 'sikkom' }, {}, { nieuwsInBeeld: true }), 'met Nieuws in beeld wel');
ok(!newsHidden({ app: 'sikkom' }, { story: true }, { nieuwsInBeeld: false }), 'een verhaalbericht via Kiekdoar blijft een kaart');
ok(!newsHidden({ app: 'bericht' }, {}, { nieuwsInBeeld: false }) && !newsHidden({ app: 'geld' }, {}, {}), 'gewone berichten en geld blijven');
ok(newsHidden({ app: appForNote({ text: 'KIEKDOAR: duif op de Grote Markt' }) }, {}, {}), 'ook een kop met alleen het voorvoegsel');

const pf = src('phonefeed.js');
const i = pf.indexOf('function showNote(');
const body = pf.slice(i, pf.indexOf('\n}\n', i));
ok(body.indexOf('remember(w,') > -1 && body.indexOf('remember(w,') < body.indexOf('newsHidden(p, n, getSettings())'), 'de kop staat eerst in de geschiedenis (niets gaat verloren), daarna pas de keuze kaart of niet');
ok(body.indexOf('newsHidden(p, n, getSettings())') < body.indexOf("document.createElement('div')") && body.indexOf('newsHidden(p, n, getSettings())') < body.indexOf('playPhonePing()'), 'zonder kaart ook geen ping');

const rl = src('regiolevenrt.js');
ok(/if \(n && getSettings\(\)\.nieuwsInBeeld\) showCard\(/.test(rl) && /else if \(n\) notifyPhone\(w, \{ from: 'Kiekdoar', app: 'sikkom'/.test(rl), 'de nieuwsticker: kaart alleen met Nieuws in beeld, anders naar de telefoon');

const st = src('settings.js');
ok(/\n  nieuwsInBeeld: false,/.test(st), 'standaard uit');
ok(/toggle\('nieuwsInBeeld', 'Nieuws in beeld'/.test(src('pausemenu.js')), 'de schakelaar staat in Instellingen > Interface');
ok(/display: \['hudMode', 'nieuwsInBeeld'/.test(src('settingsrules.js')), 'en hoort bij dat tabblad');

console.log(`nieuws_uit_hud_test: ${n - fails}/${n}`);
if (fails) process.exit(1);
