// De klant van de taxi zit zichtbaar achterin en niet door de carrosserie (#1535).
//   node scripts/taxipassagier_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const { buildPersonMesh } = await import('../game/js/models3d_people.js');
const { vehicleSeatAt, placeSeatedLocal } = await import('../game/js/seating3d.js');
const { klantLook, zetKlantAanBoord, ruimKlantOp, KLANT_STOEL } = await import('../game/js/taxipassagier3d.js');

let bad = 0;
const check = (name, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', name, info); } };

// 1) de plek: op de achterbank, rechts, binnen de carrosserie van de taxi (sedan 4,3 x 1,8)
const model = { name: 'sedan', len: 4.3, wid: 1.8 };
const v = { id: 5, x: 0, y: 0, z: 0, angle: 0, model };
const seat = vehicleSeatAt(v, KLANT_STOEL);
const hl = model.len / 2, hw = model.wid / 2;
const voor = vehicleSeatAt(v, 0);
check('klant zit achter de bestuurder (verder naar achteren)', seat.x < voor.x - 0.4, `${seat.x} vs ${voor.x}`);
check('klant zit rechts (kant van het trottoir)', seat.z > 0.2 * hw, String(seat.z));
check('klant zit binnen de carrosserie', Math.abs(seat.z) < hw - 0.15 && seat.x > -hl + 0.3 && seat.x < hl - 1.0, JSON.stringify([seat.x, seat.z]));

// 2) het figuur op die plek: de hele bounding box binnen de cabine (niet door flank, dak of achterklep)
const look = klantLook('Drie studenten na het stappen');
const fig = buildPersonMesh(look.shirt, look.skin, look.opts);
const ouder = new THREE.Group();
ouder.add(fig);
placeSeatedLocal(fig, seat, 0);
ouder.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(fig);
check('figuur heeft een omvang', box.max.y - box.min.y > 0.5, JSON.stringify(box));
check('figuur binnen de breedte van de auto', box.min.z > -hw + 0.02 && box.max.z < hw - 0.02, `${box.min.z} .. ${box.max.z} (hw ${hw})`);
check('figuur binnen de lengte van de auto', box.min.x > -hl + 0.05 && box.max.x < hl - 0.7, `${box.min.x} .. ${box.max.x}`);
check('hoofd onder het dak (1,5 m) en voeten boven de bodem', box.max.y < 1.5 && box.min.y > 0.1, `${box.min.y} .. ${box.max.y}`);

// 3) dezelfde klant ziet er elke rit hetzelfde uit; verschillende klanten verschillen
check('klantlook is vast per klant', JSON.stringify(klantLook('a')) === JSON.stringify(klantLook('a')));
check('klantlook verschilt per klant', JSON.stringify(klantLook('Oma Aaltje met rollator')) !== JSON.stringify(klantLook('Twee toeristen met een papieren kaart')));

// 4) zonder voertuigmesh in de scène (gewone node) zit er geen figuur en gaat er niets stuk
const c = { data: { fare: { who: 'x' } }, vehicle: v };
check('zonder voertuigmesh geen figuur', zetKlantAanBoord(c, true) === false && !c.data.klantFig);
check('opruimen zonder figuur is veilig', (ruimKlantOp(c), true));

// 5) de baan roept het aan tijdens de rit en ruimt op bij het stoppen
const baan = fs.readFileSync(new URL('../game/js/sidejob_taxi.js', import.meta.url), 'utf8');
check('baan zet de klant aan boord tijdens de rit', /zetKlantAanBoord\(c, d\.phase === 'ride'/.test(baan));
check('baan ruimt de klant op bij stop', /ruimKlantOp\(c\)/.test(baan));

console.log(bad ? `${bad} mislukt` : 'taxipassagier_test: alles goed');
process.exit(bad ? 1 : 0);
