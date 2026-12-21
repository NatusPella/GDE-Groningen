// Het woord "bezig met" in de openbare lijst (#1565): standaard uit, alleen een woord uit de vaste lijst.   node scripts/lijstbezig_test.mjs
import assert from 'node:assert/strict';
import { zetLijstBezig, lijstBezigNu } from '../game/js/lijstbezig.js';
import { maakAankondiger, schoonBezig } from '../game/js/net/serverlijst.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 5).join(' | ')); process.exitCode = 1; } };
const rij = (slot, extra = {}) => ({ slot, naam: `Speler ${slot}`, kleur: '#fff', vorm: 'rond', jij: slot === 0, ...extra });
const wereld = { coopBezigVan: {}, coopGroepen: [] };

t('uit: geen woord, ook met spelers', () => {
  assert.equal(zetLijstBezig(wereld, [rij(0), rij(1)], false), null); assert.equal(lijstBezigNu(false), null);
});
t('aan: een woord uit de vaste lijst, nooit een naam', () => {
  const w = zetLijstBezig(wereld, [rij(0), rij(1)], true);
  assert.ok(w === null || schoonBezig(w) === w, 'alleen een woord uit BEZIG_PUBLIEK');
  assert.equal(lijstBezigNu(true), w);
  assert.ok(!/Speler/.test(String(w)));
});
t('zonder spelers geen woord', () => { assert.equal(zetLijstBezig(wereld, [], true), null); });
t('de aankondiging draagt het woord alleen als het gevraagd wordt', () => {
  const hub = () => ({ spelers: 2, max: 4, hostKey: 'A'.repeat(86) });
  const uit = maakAankondiger({ naam: 'Zomer', versie: '1', proto: 1, id: 'abcdefgh1', hub })();
  const aan = maakAankondiger({ naam: 'Zomer', versie: '1', proto: 1, id: 'abcdefgh1', hub, bezig: () => 'samen' })();
  assert.ok(typeof uit === 'string' && typeof aan === 'string' && aan !== uit, 'met woord is de tekst anders'); assert.ok(!uit.includes('"b"') && aan.includes('"b":"samen"'));
  assert.ok(!/Speler/.test(aan));
});
console.log(`lijstbezig_test: ${n} controles ok`);
