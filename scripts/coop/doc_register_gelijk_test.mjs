// Het audit-document mag geen onderdeel "(nee)" noemen dat het register op werkt zet (#1643, B15).
//   node scripts/coop/doc_register_gelijk_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../node3d.mjs';
const { REGISTER, WERKT } = await import('../../game/js/coopstatus.js');
const doc = fs.readFileSync(new URL('../../docs/COOP-HOSTONLY-AUDIT.md', import.meta.url), 'utf8');
const tabel = doc.split('<!-- hostonly:begin')[0];
let n = 0;
for (const regel of tabel.split('\n').filter((r) => /^\|/.test(r))) {
  for (const m of regel.matchAll(/([^;|]+?)\s*\((nee)\)/g)) {
    for (const naam of m[1].split(/[,\s]+/).map((x) => x.replace(/[^a-zA-Z_]/g, '').toLowerCase()).filter(Boolean)) {
      for (const soort of ['activiteit', 'minigame']) {
        const st = REGISTER[soort] && (REGISTER[soort][naam] ?? REGISTER[soort]['pg_' + naam]);
        assert.notEqual(st, WERKT, `${naam} staat in het document op nee maar het register zegt werkt`);
        n++;
      }
    }
  }
}
console.log(`doc_register_gelijk_test: ${n} controles ok`);
