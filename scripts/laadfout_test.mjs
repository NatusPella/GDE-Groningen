// P28: het opstartfoutscherm: oorzaak en vervolgstap in de regel, een echte knop onder de regel, geen witte knop.
//   node scripts/laadfout_test.mjs
import { readFileSync } from 'node:fs';
import { loadErrorLine, wereldOntbreekt, WERELD_ONTBREEKT_TEKST } from '../game/js/loaderror.js';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const r = (p) => readFileSync(new URL('../game/' + p, import.meta.url), 'utf8');

const l = loadErrorLine('Het laden duurt te lang');
ok(/mislukt/.test(l) && /Het laden duurt te lang\./.test(l) && /Opnieuw laden/.test(l) && /meld/i.test(l), 'foutregel: oorzaak, vervolgstap en melden', l);
ok(!/Fout bij laden/.test(l) && /\.\./.test(l) === false, 'geen technisch "Fout bij laden:" en geen dubbele punt');
ok(/mislukt: Iets\./.test(loadErrorLine('Iets.')) && loadErrorLine('').length > 40, 'punt wordt niet verdubbeld, lege oorzaak krijgt een tekst');

const main = r('js/main.js');
const fn = main.slice(main.indexOf('function showBootFailure'), main.indexOf('function armBootWatchdog'));
ok(/className = 'ds-z-knop'/.test(fn), 'de herlaadknop is een ds-z-knop');
ok(!/var\(--ds-c-wit\)/.test(fn) && !/style\.cssText/.test(fn), 'geen inline witte stijl meer');
ok(/#loading \.bt-load/.test(fn), 'de knop hangt in het laadblok (boven de schermvullende .bt-laag)');
const html = r('index.html');
ok(!/#loading\.ready \.ld-bar, #loading\.ready \.ld-status/.test(html), 'statusregel wordt niet meer op 55% gedimd');
ok(/\.ld-status\.error \{[^}]*line-clamp: unset/.test(html), 'een foutregel wordt niet op twee regels afgekapt');

// P28 (B11): een verpakte bouw zonder wereld is een bootfout; de dev-server houdt zijn terugval
ok(wereldOntbreekt({ tiles: null, version: '0.73.0' }) === true, 'release-bouw zonder tegels: bootfout');
ok(wereldOntbreekt({ tiles: null, version: 'dev' }) === false && wereldOntbreekt({ tiles: {}, version: '0.73.0' }) === false, 'dev-server of een geladen wereld: geen bootfout');
ok(/Installeer het spel opnieuw/.test(WERELD_ONTBREEKT_TEKST) && /wereldbestanden/.test(WERELD_ONTBREEKT_TEKST), 'Nederlandse tekst met vervolgstap');
ok(/wereldOntbreekt\(\{ tiles, version: SPEL_VERSIE \}\)\) throw new Error\(WERELD_ONTBREEKT_TEKST\)/.test(main), 'main.js gooit de bootfout direct na het laden van de tegels');
// P28 (B12): een kapot tegelpakket meldt zich één keer in beeld
{
  const ts = r('js/tilestore.js');
  ok(/missing && typeof this\.onBroken === 'function' && !this\._brokenGemeld/.test(ts), 'tilestore roept onBroken één keer bij het eerste kapotte pakket');
  ok(/tileWorldStats\.onBroken = /.test(main) && /WERELD_DEEL_ONTBREEKT_TEKST/.test(main), 'main.js zet de melding in beeld');
}
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
