// Golf 4: de padelles bij Trainer Bouke (game/js/balles.js) is dezelfde slagregel als de wedstrijd.
//   node scripts/balles_test.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LES, lesSlag, ZONE, ballHoogte, lesGoed, lesRegel, LES_RAAK_NODIG } from '../game/js/balles.js';
import { slagSoort } from '../game/js/padelmatch.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0, n = 0;
const check = (naam, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', naam, info); } };
const K = (ZONE[0] + ZONE[1]) / 2 + 0.0;   // midden van het groene vak

check('de les heeft zes ballen met elk een eigen naam en tip', LES.length === 6 && new Set(LES.map((b) => b.id)).size === 6 && LES.every((b) => b.naam && b.tip));
check('de soort die de les vraagt is de soort die de wedstrijd uit de situatie afleidt', LES.every((b) => slagSoort({ z: b.z, vNet: b.vNet, lob: b.nodig === 'lob' }) === b.nodig));
check('de les leert smash, bandeja en lob', ['smash', 'bandeja', 'lob'].every((s) => LES.some((b) => b.nodig === s)));
for (const b of LES) {
  const r = lesSlag({ bal: b, k: 0.88, shift: b.nodig === 'lob' });
  check(`${b.id}: de juiste slag op het juiste moment is raak`, r.raak === true, JSON.stringify(r));
  check(`${b.id}: te vroeg is mis`, lesSlag({ bal: b, k: 0.5, shift: b.nodig === 'lob' }).raak === false);
  check(`${b.id}: te laat is mis`, lesSlag({ bal: b, k: 1.05, shift: b.nodig === 'lob' }).raak === false);
}
check('een lob zonder Shift is geen lob', lesSlag({ bal: LES[5], k: 0.88, shift: false }).raak === false && /lob/.test(lesSlag({ bal: LES[5], k: 0.88, shift: false }).tekst));
check('Shift bij een gewone bal is niet wat Bouke vroeg, met een uitleg', lesSlag({ bal: LES[0], k: 0.88, shift: true }).raak === false && /lob/.test(lesSlag({ bal: LES[0], k: 0.88, shift: true }).tekst));
check('een hoge bal blijft een smash, ook met Shift (net als in de wedstrijd)', lesSlag({ bal: LES[3], k: 0.88, shift: true }).raak === true);
check('de zone is het groene vak van de strook en k ver buiten de zone is nooit raak', ZONE[0] < ZONE[1] && LES.every((b) => !lesSlag({ bal: b, k: 0.2 }).raak && !lesSlag({ bal: b, k: NaN }).raak));
check('de hoogte van de bal loopt door het groene vak op de hoogte van de bal', LES.every((b) => Math.abs(ballHoogte(b, 0.88) - b.z) < 1e-9) && ballHoogte(LES[0], 0) >= 0.1);
check('vier van de zes is goed genoeg', lesGoed(LES_RAAK_NODIG) && !lesGoed(LES_RAAK_NODIG - 1));
check('de regel boven de strook noemt de bal en de stand', /Bal 1 van 6: Rechte bal · raak: 0/.test(lesRegel(0, 0)) && /Bal 6 van 6/.test(lesRegel(9, 3)));
{
  const bron = readFileSync(path.join(ROOT, 'game/js/dorpsuitjes.js'), 'utf8');
  check('dorpsuitjes.js speelt de tennisles met lesSlag en leest Shift voor de lob', /lesSlag\(\{ bal, k, shift: /.test(bron) && /isDown\('shift'\)/.test(bron));
  check('de ballenmachine heet nu de les van Trainer Bouke', /Les van Trainer Bouke|padelles/i.test(readFileSync(path.join(ROOT, 'game/js/ommelandlines.js'), 'utf8')));
  check('de opgenomen regels van Bouke zijn niet veranderd (er zijn geen nieuwe opnames nodig)', /Zes ballen\. Raak ze als ze in het groene vak zijn\./.test(readFileSync(path.join(ROOT, 'game/js/ommelandlines.js'), 'utf8')));
}
console.log(bad ? `balles: ${bad} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(bad ? 1 : 0);
