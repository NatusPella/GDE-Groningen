// Voertuigidentiteit (29-11): scène en wereld tonen hetzelfde verhaalvoertuig in model en kleur.
//   node scripts/vehicle_identity_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (f) => import(pathToFileURL(path.join(ROOT, 'game/js', f)).href);
const I = await imp('vehicle_identity.js');
const CM = await imp('cutscenemodels.js');
const V = await imp('vehicle.js');
const TF = await imp('trafficfleet.js');
const PR = await imp('propregister.js');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ` (${info})` : ''}`); } };
const same = (a, b) => a && b && a.name === b.name && a.len === b.len && a.wid === b.wid && I.colorNum(a.color) === I.colorNum(b.color) && !!a.tank === !!b.tank && a.livery === b.livery;

// 1. elke identiteit: de scène-prop is dezelfde soort, model en kleur als de wereld
for (const [id, e] of Object.entries(I.IDENTITIES)) {
  const src = CM.PROP_SOURCES[e.prop];
  ok(!!src, `${id}: prop ${e.prop} bestaat`);
  ok(src && src.identity === id, `${id}: de prop verwijst naar zijn identiteit`);
  if (src && src.model) ok(same(src.model, e.model), `${id}: scènemodel gelijk aan de identiteit`, JSON.stringify(src.model));
  ok(I.identityOfProp(e.prop) === id, `${id}: prop -> identiteit`);
}
// 2. de wereldconstanten komen uit het register
ok(same(V.HERO_CAR_MODEL, I.IDENTITIES.held_auto.model), 'HERO_CAR_MODEL = escapade');
ok(same(V.FOODTRUCK_MODEL, I.IDENTITIES.snackwagen.model), 'FOODTRUCK_MODEL = snackwagen');
ok(same(TF.MIDIBUS_MODEL, I.IDENTITIES.streekbus.model), 'MIDIBUS_MODEL = streekbus');
ok(same(PR.VOERTUIG_REGISTER.trekkerlimo.model, I.IDENTITIES.jelle_limo.model), 'propregister: de limo is Jelles limo');
ok(same(PR.VOERTUIG_REGISTER.tankwagen.model, I.IDENTITIES.vettruck.model), 'propregister: de tankwagen is de vettruck');
// 3. een scène-prop met een eigen model (een verhaalvoertuig) heeft altijd een identiteit
for (const [kind, src] of Object.entries(CM.PROP_SOURCES)) if (src.vehicle && src.model) ok(!!src.identity && !!I.IDENTITIES[src.identity], `scène-voertuig ${kind} heeft een identiteit`);
// 4. het speler-voertuig: de scène volgt de lak van de speler, een ongeldige kleur valt terug
ok(I.sceneModel('held_auto', { heroColor: '#2255aa' }).color === '#2255aa', 'held-auto in de scène heeft de gespoten kleur');
ok(I.sceneModel('held_auto', {}).color === '#a11f1f', 'held-auto zonder verf heeft de fabriekslak');
ok(I.sceneModel('held_auto', { heroColor: 'rood' }).color === '#a11f1f', 'ongeldige kleur valt terug');
ok(I.sceneModel('jelle_limo', { heroColor: '#2255aa' }).color === I.IDENTITIES.jelle_limo.model.color, 'alleen het speler-voertuig volgt de speler');
ok(I.sceneModel('bestaat_niet') === null, 'onbekende identiteit geeft null');
// 5. missies mogen alleen prestaties bijstellen
const m = I.identityModel('jelle_limo', { maxSpeed: 27, color: '#ff0000', name: 'x', len: 1 });
ok(m.maxSpeed === 27 && m.color === I.IDENTITIES.jelle_limo.model.color && m.name === 'trekkerlimo' && m.len === 5.6, 'identityModel: stats ja, kleur/naam/maat nee');
// 6. geen eigen letterlijke kleur voor een verhaalvoertuig buiten het register
const verboden = [
  [/name: 'trekkerlimo'[^}\n]*color: '#(?:141414|0d0d0f|1b1c1f)'/, 'limo met eigen kleur'],
  [/name: 'foodtruck'[^}\n]*color: '#2f6fb0'/, 'snackwagen met eigen kleur'],
  [/livery: 'usmemvet'[^}\n]*color: ['0#]/, 'vettruck met eigen kleur'],
  [/name: 'limo'/, "modelnaam 'limo' bestaat niet (werd een gewone hatch)"],
];
const skip = new Set(['vehicle_identity.js', 'chaserlook.js']);
for (const f of fs.readdirSync(path.join(ROOT, 'game/js')).filter((x) => x.endsWith('.js') && !skip.has(x))) {
  const t = fs.readFileSync(path.join(ROOT, 'game/js', f), 'utf8');
  for (const [re, w] of verboden) if (re.test(t)) ok(false, `${f}: ${w}`);
}
console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
