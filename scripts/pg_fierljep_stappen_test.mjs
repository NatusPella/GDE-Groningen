// #989: de fierljepsprong toont zijn drie stappen als strook (gedaan, nu, straks).
import { brugStrook } from '../game/js/pg_skutsje_brug.js';
import { stappenStrook } from '../game/js/pg_fierljep_stappen.js';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
const a = stappenStrook('aim1'), b = stappenStrook('aim2'), c = stappenStrook('climb');
ok(/class="nu"[^>]*>1 Aanloop/.test(a) && !/class="ok"/.test(a), 'aanloop: stap 1 is nu');
ok(/class="ok"[^>]*>1 Aanloop/.test(b) && /class="nu"[^>]*>2 Polsstok/.test(b), 'polsstok: stap 1 klaar, 2 nu');
ok((c.match(/class="ok"/g) || []).length === 2 && /class="nu"[^>]*>3 Klimmen/.test(c), 'klimmen: twee klaar');
ok(stappenStrook('jelle') === '' && /aria-current="step"/.test(a), 'buiten de sprong geen strook, de stap is voor schermlezers gemarkeerd');
// #989: de brug van de skûtsje-sprint
ok(brugStrook(null) === '' && brugStrook({ w: 300, open: false, secs: 5 }) === '' && brugStrook({ w: 20, open: true, secs: 0 }) === '', 'ver weg of open: geen strook');
ok(/Brug dicht, opent over 6 s/.test(brugStrook({ w: 90, open: false, secs: 6 })), 'dichtbij: opent over N s');
ok(/class="nu"[^>]*>Wacht: brug opent over 3 s/.test(brugStrook({ w: 10, open: false, secs: 2.6 })), 'bij het hek: wacht');
ok(/nog 90 m/.test(brugStrook({ w: 90, open: false, secs: null })) && /gaat open/.test(brugStrook({ w: 5, open: false, secs: null })), 'zonder seconden: afstand of gaat open');
console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
