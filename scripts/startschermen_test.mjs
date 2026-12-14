// De keuzeschermen bij de start (#1595, #1615): hoogstens twee, elke vraag met een standaard, een testrun vraagt niets.
//   node scripts/startschermen_test.mjs
import { startPlan, SCHERMEN, VRAGEN, MAX_SCHERMEN, MAX_VRAGEN_PER_SCHERM, antwoordNaarInstelling } from '../game/js/startschermen.js';
import { getSettings } from '../game/js/settings.js';
let fails = 0, n = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };

ok(SCHERMEN.length <= MAX_SCHERMEN, 'er zijn hoogstens twee schermen');
for (const s of SCHERMEN) {
  ok(s.vragen.length <= MAX_VRAGEN_PER_SCHERM && s.vragen.length > 0, `scherm ${s.id}: een tot vier vragen`);
  ok(/^[A-Z]/.test(s.kop) && !/\b(the|and)\b/i.test(s.kop), `scherm ${s.id}: Nederlandse kop`);
  for (const v of s.vragen) ok(VRAGEN[v] && VRAGEN[v].standaard !== undefined && VRAGEN[v].waar, `vraag ${v}: standaard en een plek om later aan te passen`);
}
const alle = SCHERMEN.flatMap((s) => s.vragen);
ok(new Set(alle).size === alle.length && Object.keys(VRAGEN).every((k) => alle.includes(k)), 'elke vraag staat op precies een scherm');

const nieuw = startPlan({ nieuwSpel: true });
ok(nieuw.aantal === 2 && nieuw.schermen[0].id === 'spelen' && nieuw.schermen[1].id === 'instellen', 'een nieuw spel: spelen, dan instellen');
ok(nieuw.schermen[1].vragen.join() === 'moeilijkheid,toegankelijkheid', 'toetsenbord en muis zonder advies: alleen moeilijkheid en toegankelijkheid', nieuw.schermen[1].vragen.join());
ok(startPlan({ nieuwSpel: true, touch: true, beeldAdvies: true }).schermen[1].vragen.join() === 'moeilijkheid,toegankelijkheid,besturing,beeld', 'aanraken met advies: alle vier');
ok(startPlan({ nieuwSpel: true, controller: true }).schermen[1].vragen.includes('besturing'), 'een controller vraagt naar de besturing');
const verder = startPlan({ nieuwSpel: false });
ok(verder.aantal === 1 && verder.schermen[0].id === 'spelen', 'een bestaand spel: alleen Alleen of Samen');
ok(startPlan({ nieuwSpel: true, benchmark: true }).aantal === 0, 'een benchmark vraagt niets');
ok(startPlan({ nieuwSpel: true, testrun: true }).aantal === 0, 'een testrun vraagt niets');
for (const ctx of [{}, { nieuwSpel: true }, { nieuwSpel: true, touch: true, controller: true, beeldAdvies: true }]) ok(startPlan(ctx).aantal <= MAX_SCHERMEN, 'nooit meer dan twee: ' + JSON.stringify(ctx));
ok(startPlan({ nieuwSpel: true }).schermen[0].vragen !== SCHERMEN[0].vragen, 'het plan deelt zijn lijst niet met de constante');

// de standaarden zijn echte instellingen
const s = getSettings();
for (const [k, v] of Object.entries(VRAGEN)) { ok(Object.prototype.hasOwnProperty.call(s, v.instelling), `vraag ${k}: instelling ${v.instelling} bestaat`); if (v.instelling !== 'startKeuze') ok(s[v.instelling] === v.standaard, `vraag ${k}: de standaard is de echte standaard`, String(s[v.instelling])); }
ok(antwoordNaarInstelling('moeilijkheid').waarde === 'standaard', 'zonder antwoord de standaard');
ok(antwoordNaarInstelling('modus', 'samen').waarde === 'samen', 'een antwoord blijft staan');
ok(antwoordNaarInstelling('onbekend', 1) === null, 'onbekende vraag geeft null');

console.log(fails ? `startschermen_test: ${fails} fout(en) van ${n}` : `startschermen_test: ok (${n} controles)`);
process.exit(fails ? 1 : 0);
