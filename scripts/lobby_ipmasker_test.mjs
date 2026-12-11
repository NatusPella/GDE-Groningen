// Constitutie 10: een koppelcode of adres met een IP-adres komt nooit als tekst op het scherm (lobby.js codeOpScherm).
// Ook een kaal adres (192.168.1.20:4000) wordt afgeschermd; een kamercode zonder adres blijft zichtbaar. De regex
// verloor eerder zijn backslashes door een shell-heredoc (stuurteken U+0008), waardoor een kaal IP-adres zichtbaar bleef.
import assert from 'node:assert/strict';
const { codeOpScherm, IP_VERBORGEN } = await import(new URL('../game/js/lobby.js', import.meta.url).href);
let n = 0;
const t = (naam, f) => { f(); n++; };
t('een GDE2-koppelcode wordt afgeschermd', () => assert.equal(codeOpScherm('GDE2-10.0.0.5:4000-abc'), IP_VERBORGEN));
t('een kaal IPv4-adres wordt afgeschermd', () => assert.equal(codeOpScherm('192.168.1.20:4000'), IP_VERBORGEN));
t('een adres midden in tekst wordt afgeschermd', () => assert.equal(codeOpScherm('lan 172.16.0.9'), IP_VERBORGEN));
t('een kamercode zonder adres blijft staan', () => assert.equal(codeOpScherm('KAMER-ABCD'), 'KAMER-ABCD'));
t('leeg blijft leeg', () => assert.equal(codeOpScherm(''), ''));
console.log('lobby_ipmasker_test: ' + n + '/' + n + ' ok');
