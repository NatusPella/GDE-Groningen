// Samen spelen (#1643, audit-samenspelen B12, K10): wat het spel een gast vertelt klopt met wat hij kan.
//   - ballon: de eerste in een lege mand is de piloot, ook een gast (ADR 0069): register werkt, tekst zegt dat
//   - bus en lijn 3: elke speler start de dienst zelf, geen tekst die het aan wie het spel opende toeschrijft
//   node scripts/coop/register_teksten_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const S = await import('../../game/js/coopstatus.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
ok(S.REGISTER.voertuig.ballon === S.WERKT, 'de ballon staat op werkt: een gast kan er zelf piloot van zijn');
ok(!/bedient wie het spel opende/.test(S.toelichtingVan('voertuig', 'ballon') || ''), 'de ballontekst zegt niet dat de brander van de opener is');
for (const id of ['bus', 'lijn']) {
  const t = S.toelichtingVan('bijbaan', id) || '';
  ok(t.length > 0, id + ': er is een toelichting');
  ok(!/^Wie het spel opende start de dienst/.test(t), id + ': de tekst maakt de start geen hostrecht');
}
const kop = readFileSync(new URL('../../game/js/multiplayerballon.js', import.meta.url), 'utf8').slice(0, 1400);
ok(!/een gast stapt in als PASSAGIER en alleen als er al een/.test(kop), 'de kop van multiplayerballon.js zegt niet meer dat een gast nooit piloot is');
console.log(`register_teksten_test: ${n} controles ok`);
