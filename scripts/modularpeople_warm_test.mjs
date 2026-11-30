// Het warme gezicht van een lead (look.warm, modularpeople.js): de oogvlakken, irissen en glansjes krijgen precies hun eigen vertices, zodat de geometrie
// erna (pet, staart) niets overschrijft (AI-review 30-11: EYE_V telde per oog een vertex te weinig).   node scripts/modularpeople_warm_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const M = await import(pathToFileURL(new URL('../game/js/modularpeople.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).href);

let n = 0, fails = 0;
const ok = (c, msg, info = '') => { n++; if (!c) { fails++; console.log('FAIL', msg, info); } };
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

const vertices = (look) => M.buildModularPerson(1, { look }).userData.body.geometry.attributes.position.count;
for (const female of [false, true]) {
  const basis = M.modularLook(7, { female });
  const koud = { ...basis, mood: 'vrolijk', warm: false }, warm = { ...basis, mood: 'vrolijk', warm: true };
  const per = vertices(warm) - vertices(koud);
  // per oog: oogvlak 4 + iris (middelpunt + 9 randpunten) + glans 4
  ok(per === 2 * (4 + 10 + 4), `${female ? 'vrouw' : 'man'}: het warme gezicht heeft 36 vertices extra`, per);
  // de pet erachter houdt zijn eigen ruimte: het totaal groeit evenveel met pet
  const metPet = vertices({ ...warm, cap: 'pet' }) - vertices({ ...koud, cap: 'pet' });
  ok(metPet === per, `${female ? 'vrouw' : 'man'}: met pet hetzelfde verschil`, metPet);
}
if (fails) { console.log(`${fails} van ${n} fout`); process.exit(1); }
console.log(`modularpeople_warm_test: ${n} controles ok`);
