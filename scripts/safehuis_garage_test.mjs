// S12 (#1482): de garage van het safehuis bracht elk eigen voertuig gratis voor de deur, ook een afgeschreven (kwijt of gesloopt) exemplaar,
// en ook boten en heli's. Zo omzeilde je het eigen risico van de telefoon en de winkel. Nu: een heel voertuig gratis, een afgeschreven voor
// shops.replacementFee, en geen boot of heli voor de voordeur. Draait de echte laatBrengen van safehuizen.js.
//   node scripts/safehuis_garage_test.mjs
import './node3d.mjs';
import { registerHooks } from 'node:module';

registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx);
    if (/\/game\/js\/safehuizen\.js$/.test(url)) return { ...r, source: String(r.source) + '\nexport const __laatBrengen = laatBrengen;\n', shortCircuit: true };
    if (/\/game\/js\/shops\.js$/.test(url)) return { ...r, source: String(r.source) + '\nexport const __state = state;\n', shortCircuit: true };
    return r;
  },
});

const S = await import('../game/js/safehuizen.js');
const SH = await import('../game/js/shops.js');

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL', m, info); } };

const spec = (kind, price, name) => ({ kind, price, name, model: { maxSpeed: 30 } });
const heel = { spec: spec('car', 4000, 'Hunze Mug'), lost: false };
const kwijt = { spec: spec('car', 12000, 'Dollard Duif'), lost: true };
const boot = { spec: spec('boat', 9000, 'Sloep'), lost: false };
const heli = { spec: spec('heli', 90000, 'Libel'), lost: true };

ok(S.brengPrijs(heel) === 0, 'een heel voertuig brengt de garage gratis');
ok(S.brengPrijs(kwijt) === SH.replacementFee(kwijt) && S.brengPrijs(kwijt) > 0, 'een afgeschreven voertuig kost het eigen risico', S.brengPrijs(kwijt));
ok(S.brengbaar(heel) && S.brengbaar(kwijt), 'auto\'s staan in de lijst');
ok(!S.brengbaar(boot) && !S.brengbaar(heli), 'boten en heli\'s niet voor de voordeur');
ok(!S.brengbaar({ spec: heel.spec, v: { driver: 'player' } }), 'waar je in zit, staat niet in de lijst');

// de echte lijst: prijs, uit en betalen
SH.__state.vehicles.length = 0;
SH.__state.vehicles.push(heel, kwijt, boot, heli);
const w = { money: 100, vehicles: [], map: {} };
const h = { ang: 0, deur: { x: 0, y: 0 }, x: 0, y: 0, adres: 'Teststraat 1' };
let lijst;
try { lijst = S.__laatBrengen(w, h); } catch (e) { lijst = null; ok(false, 'laatBrengen draait', e.message); }
if (lijst) {
  ok(lijst.length === 2, 'alleen de twee auto\'s', lijst.length);
  const [a, b] = lijst;
  ok(a.price === 0 && !a.disabled, 'de hele auto is gratis');
  ok(b.price === SH.replacementFee(kwijt) && b.disabled === 'Te weinig geld', 'de afgeschreven auto vraagt geld en is uit zonder geld', `${b.price} ${b.disabled}`);
  ok(b.buy() === null && w.money === 100, 'zonder geld wordt er niets gebracht en niets afgeschreven');
}

console.log(fails ? `safehuis_garage_test: ${fails} van ${n} mislukt` : `safehuis_garage_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
