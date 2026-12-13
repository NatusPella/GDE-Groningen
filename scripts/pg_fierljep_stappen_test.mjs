// #989: de fierljepsprong toont zijn drie stappen als strook (gedaan, nu, straks).
import { stappenStrook } from '../game/js/pg_fierljep_stappen.js';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
const a = stappenStrook('aim1'), b = stappenStrook('aim2'), c = stappenStrook('climb');
ok(/class="nu"[^>]*>1 Aanloop/.test(a) && !/class="ok"/.test(a), 'aanloop: stap 1 is nu');
ok(/class="ok"[^>]*>1 Aanloop/.test(b) && /class="nu"[^>]*>2 Polsstok/.test(b), 'polsstok: stap 1 klaar, 2 nu');
ok((c.match(/class="ok"/g) || []).length === 2 && /class="nu"[^>]*>3 Klimmen/.test(c), 'klimmen: twee klaar');
ok(stappenStrook('jelle') === '' && /aria-current="step"/.test(a), 'buiten de sprong geen strook, de stap is voor schermlezers gemarkeerd');
console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
