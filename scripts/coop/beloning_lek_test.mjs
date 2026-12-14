// Samen spelen (#1608, audit-samenspelen B8): de prijs van een solo-activiteit van de host (drift, een Jelle-uitdaging uit postgame.js)
// gaat niet via coopDeel naar de gasten: elke gast speelt ze in zijn eigen spel en krijgt de prijs daar (deel: false).
//   node scripts/coop/beloning_lek_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
for (const [f, anker] of [['postgame.js', 'const prize = loopbaanVerdien('], ['driftzone.js', 'const prize = loopbaanVerdien(']]) {
  const bron = readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8');
  const i = bron.indexOf(anker);
  ok(i >= 0, f + ': de prijsregel staat er');
  const regel = bron.slice(i, bron.indexOf('\n', i));
  ok(regel.includes('deel: false'), f + ': de prijs wordt niet gedeeld met een missiegroep waar de host niet in zit');
}
console.log(`beloning_lek_test: ${n} controles ok`);
