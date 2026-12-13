// De klant van de taxi zit zichtbaar achterin en niet door de carrosserie (#1535).
//   node scripts/taxipassagier_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const { buildPersonMesh } = await import('../game/js/models3d_people.js');
const { vehicleSeatAt, placeSeatedLocal } = await import('../game/js/seating3d.js');
const { klantLook, klantId, klantLookVanId, klantRekwisiet, bouwKlantFiguur, taxiKlantRekwisieten, zetKlantAanBoord, ruimKlantOp, KLANT_STOEL } = await import('../game/js/taxipassagier3d.js');
const X = await import('../game/js/coopextra.js');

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

// 6) Samen spelen: een gast ziet de klant als rekwisiet 'taxiklant' op de stoel, met hetzelfde uiterlijk en binnen de carrosserie
{
  const w = { name: 'sedan', len: 4.3, wid: 1.8 };
  const auto = { id: 9, x: 100, y: 200, z: 0, angle: 0.7, model: w };
  const r = klantRekwisiet(auto, 'Oma Aaltje met rollator');
  check('rekwisiet voor de klant bestaat', r && r.soort === 'taxiklant' && X.REKW_SOORTEN.includes('taxiklant'));
  // de index gaat over de draad: taxibord blijft 16 en taxiklant 17, ook nu er soorten achter zijn bijgekomen (paaltje, #1316); nieuwe soorten komen achteraan
  check('taxibord en taxiklant houden hun nummer (16 en 17), wat erna komt staat achteraan', X.REKW_SOORTEN.indexOf('taxibord') === 16 && X.REKW_SOORTEN.indexOf('taxiklant') === 17 && X.REKW_SOORTEN[15] === 'soeppan' && new Set(X.REKW_SOORTEN).size === X.REKW_SOORTEN.length && X.REKW_SOORTEN.length <= 32, X.REKW_SOORTEN.join(','));
  const st = vehicleSeatAt(auto, KLANT_STOEL), c = Math.cos(0.7), sn = Math.sin(0.7);
  check('de plek in de wereld = stoel gedraaid met de auto', Math.abs(r.x - (100 + st.x * c - st.z * sn)) < 1e-6 && Math.abs(r.y - (200 + st.x * sn + st.z * c)) < 1e-6, JSON.stringify(r));
  check('plek binnen 1,2 m van het midden van de auto', Math.hypot(r.x - 100, r.y - 200) < 1.2);
  check('zelfde uiterlijk bij host en gast', JSON.stringify(klantLookVanId(r.id)) === JSON.stringify(klantLook('Oma Aaltje met rollator')) && klantId('a') === klantId('a') && klantId('a') !== klantId('b'));
  // over de draad: soort, id, plek en stoelhoogte komen aan
  const bij = [{ x: 100, y: 200 }];
  const lijst = X.verzamelRekwisieten(bij, () => [r]);
  check('de host stuurt de klant mee', lijst.length === 1 && lijst[0].soort === X.REKW_SOORTEN.indexOf('taxiklant'));
  const terug = X.leesRekwisieten(X.codeerRekwisieten(lijst)[0]);
  check('de klant komt over de draad aan: soort, id, stoelhoogte, plek', terug && terug.length === 1 && terug[0].soort === 'taxiklant' && terug[0].id === r.id && terug[0].staat === r.staat && Math.hypot(terug[0].x - r.x, terug[0].y - r.y) < 0.06, JSON.stringify(terug));
  // het figuur van de gast: zittend op de stoelhoogte, binnen de lengte en breedte van de auto
  const g = bouwKlantFiguur(r.id, r.staat / 100);
  g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g);
  check('figuur van de gast heeft een omvang en zit niet in de grond', b.max.y - b.min.y > 0.5 && b.min.y > 0.05, JSON.stringify(b));
  check('figuur van de gast binnen de breedte van de auto (los van de carrosserie)', b.max.z - b.min.z < 0.9 && b.max.x - b.min.x < 1.2, JSON.stringify(b));
  check('zonder klant aan boord geen rekwisiet', taxiKlantRekwisieten().length === 0);
  check('zonder voertuig geen rekwisiet', klantRekwisiet(null, 'x') === null);
}
console.log(bad ? `${bad} mislukt` : 'taxipassagier_test: alles goed');
process.exit(bad ? 1 : 0);
