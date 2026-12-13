// Aanvalsbuffer (A023, golf5-h4): een tik tijdens de afkoeltijd gaat niet verloren. Pure kern plus een bronscan van combat.js.
//   node scripts/attackbuffer_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maakAanvalsbuffer, BUFFER_S } from '../game/js/attackbuffer.js';

let failed = 0;
const t = (naam, f) => { try { f(); console.log('ok  ' + naam); } catch (e) { failed++; console.log('FAIL ' + naam + '\n  ' + e.message); } };

// Een kleine nabootsing van combat.js: afkoeltijd cd, elke frame dt; geeft de tijdstippen van de schoten.
function speel(tikken, cd, dt = 1 / 60, einde = 2, metBuffer = true) {
  const b = maakAanvalsbuffer(); let nu = 0, timer = 0; const schoten = [];
  while (nu < einde) {
    timer = Math.max(0, timer - dt);
    const down = tikken.some(([van, tot]) => nu >= van && nu < tot);
    const wil = metBuffer ? b.wil(down, nu) : down;
    if (wil && timer <= 0) { schoten.push(+nu.toFixed(3)); if (metBuffer) b.verbruik(); timer = cd; }
    nu += dt;
  }
  return schoten;
}

t('een tik vlak voor het einde van de afkoeltijd wordt alsnog een slag', () => {
  // slag op 0; afkoeltijd 0,32; tik van 0,26 tot 0,30 (knop alweer los voor het wapen kan)
  const met = speel([[0, 0.02], [0.26, 0.30]], 0.32);
  const zonder = speel([[0, 0.02], [0.26, 0.30]], 0.32, 1 / 60, 2, false);
  assert.equal(zonder.length, 1, 'zonder buffer gaat de tik verloren');
  assert.equal(met.length, 2, 'met buffer volgt de tweede slag'); assert.ok(met[1] >= 0.32 && met[1] < 0.36, 'meteen zodra het kan: ' + met[1]);
});
t('een tik die langer dan de buffer geleden viel, telt niet meer', () => {
  const m = speel([[0, 0.02], [0.05, 0.08]], 0.6);
  assert.equal(m.length, 1, 'tik op 0,05 vervalt voor 0,6: ' + m.join(','));
});
t('vasthouden blijft werken en een tik schiet maar één keer', () => {
  assert.equal(speel([[0, 5]], 0.5).length, 4);
  assert.equal(speel([[0, 0.03]], 0.3, 1 / 60, 1).length, 1, 'één tik, één slag');
});
t('verbruik en wis halen de onthouden tik weg', () => {
  const b = maakAanvalsbuffer(); b.wil(true, 0); b.wil(false, 0.01); assert.equal(b.wil(false, 0.05), true);
  b.verbruik(); assert.equal(b.wil(false, 0.06), false);
  b.wil(true, 1); b.wis(); assert.equal(b.wil(false, 1.01), false);
  assert.ok(BUFFER_S > 0.1 && BUFFER_S <= 0.2);
});
t('bron: combat.js laat de buffer beslissen en verbruikt hem bij een aanval', () => {
  const s = readFileSync(new URL('../game/js/combat.js', import.meta.url), 'utf8');
  assert.match(s, /!aanvalsbuffer\.wil\(!!input\.mouse\.down, world\.time \|\| 0\) \|\| fireTimer > 0/);
  assert.match(s, /aanvalsbuffer\.verbruik\(\);/);
  assert.doesNotMatch(s, /if \(!input\.mouse\.down \|\| fireTimer > 0/, 'de kale controle is weg');
});
console.log(failed ? `attackbuffer_test: ${failed} mislukt` : 'attackbuffer_test: ok');
process.exit(failed ? 1 : 0);
