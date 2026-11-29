// Meetkunde-audit van de binnenkant van de taxi (en van de andere gesloten voertuigen met een eigen interieur), 29-11.
// Wat de speler zag: het stuur zat half in het dashboard, het "vrij"-bord en de meters zweefden naast of boven de bak, de
// meter van de rit hing voor de rand van het dashboard in de lucht en de voeten van de chauffeur staken door de vloer. Hier
// bewijzen we het tegendeel op de maten zelf (puur, zonder beeld):
//  1. het stuur in eerste persoon (carinterior.js, wheelPoseFor) raakt het dashboard niet;
//  2. wat op het dashboard van de taxi staat, rust op de bak en binnen de bak; niets zweeft;
//  3. alles van de taxi-indeling ligt binnen de romp (breedte, vloer, dak) en het oog zit in geen enkel onderdeel;
//  4. de taxi van de rit (ritcabine.js): geen lichaamsdeel door de vloer, geen doordringing tussen chauffeur en dashboard of
//     stuur, de meter staat op het dashboard en het oog van de passagier zit in de cabine en in geen enkel onderdeel.
import assert from 'node:assert/strict';
import './node3d.mjs';

const { Vehicle } = await import('../game/js/vehicle.js');
const { VOERTUIG_REGISTER } = await import('../game/js/propregister.js');
const { carBodyFit } = await import('../game/js/models3d_vehicles.js');
const { interiorLayout, interiorKlasse, klasseStijl, innerShell } = await import('../game/js/carinteriorlayout.js');
const { vehicleSeat } = await import('../game/js/seating3d.js');
const { wheelPoseFor } = await import('../game/js/carinterior.js');
const R = await import('../game/js/ritcabine.js');

let n = 0;
const ok = (naam) => { n++; console.log('ok ' + naam); };
const mk = (model, flags = {}) => Object.assign(new Vehicle(0, 0, 0, model), flags);
const voertuigen = {
  'taxi (register)': mk({ ...VOERTUIG_REGISTER.hybrideTaxi.model }, { isTaxi: true }),
  'taxi (eigen)': mk({ name: 'taxi', len: 4.6, wid: 1.8, color: '#e8c93a', hybride: false }, { isTaxi: true }),
  sedan: mk({ name: 'sedan', len: 4.3, wid: 1.8, color: '#5a7392' }),
  hatch: mk({ name: 'hatch', len: 3.8, wid: 1.7, color: '#8a5a3a' }),
  politie: mk({ name: 'police', len: 4.3, wid: 1.8, color: '#1c1c1c' }, { isPolice: true }),
  bestel: mk({ name: 'van', len: 5.2, wid: 2.0, color: '#d9d9d9' }),
  bus: mk({ name: 'bus', len: 11.2, wid: 2.55, color: '#0f3a4a' }, { isBus: true }),
  vrachtwagen: mk({ name: 'truck', len: 7, wid: 2.4, color: '#d9d9d9' }),
};

const info = (v) => {
  const seat = vehicleSeat(v, true), romp = carBodyFit(v), klasse = interiorKlasse(v), naam = v.model.name;
  const L = interiorLayout(seat, v.model.len, v.model.wid, romp, klasse, naam);
  const K = klasseStijl(klasse, L, seat);
  const S = innerShell(seat, v.model.len, v.model.wid, L, romp);
  const wheel = wheelPoseFor(seat, v.model.len, v.model.wid, klasse, romp, naam, L, K);
  return { seat, romp, klasse, L, K, S, wheel };
};

const dashBox = (L) => ({ x0: L.dash.x - L.dash.d / 2, x1: L.dash.x + L.dash.d / 2, y0: L.dash.y, y1: L.dash.y + L.dash.h, z0: -L.dash.w / 2, z1: L.dash.w / 2 });
const binnenBox = (e) => ({ x0: e.at[0] - e.b[0] / 2, x1: e.at[0] + e.b[0] / 2, y0: e.at[1] - e.b[1] / 2, y1: e.at[1] + e.b[1] / 2, z0: e.at[2] - e.b[2] / 2, z1: e.at[2] + e.b[2] / 2 });
const diep = (a, b) => Math.min(a.x1 - b.x0, b.x1 - a.x0, a.y1 - b.y0, b.y1 - a.y0, a.z1 - b.z0, b.z1 - a.z0); // > 0: ze snijden, anders de afstand (negatief)
const binnen = (p, b, m = 0) => p[0] > b.x0 + m && p[0] < b.x1 - m && p[1] > b.y0 + m && p[1] < b.y1 - m && p[2] > b.z0 + m && p[2] < b.z1 - m;

// 1. het stuur raakt het dashboard niet (de ring als punten: mount.rotation.z = tilt, ring in het vlak met normaal x)
for (const [naam, v] of Object.entries(voertuigen)) {
  const { L, wheel } = info(v);
  const d = dashBox(L);
  const c = Math.cos(wheel.tilt), s = Math.sin(wheel.tilt);
  let binnenDash = 0;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, ly = wheel.r * Math.cos(a), lz = wheel.r * Math.sin(a);
    const p = [wheel.x - s * ly, wheel.y + c * ly, wheel.z + lz];
    if (binnen(p, d, 0.005)) binnenDash++;
  }
  assert.equal(binnenDash, 0, `${naam}: de stuurring zit niet in het dashboard (${binnenDash} van 24 punten)`);
  assert.ok(!binnen([wheel.x, wheel.y, wheel.z], d), `${naam}: het midden van het stuur ligt niet in het dashboard`);
  // de naaf ligt achter het dashboard en voor het oog, op de rijderskant
  assert.ok(wheel.x < d.x0 && wheel.x > L.eye.x, `${naam}: het stuur staat tussen het oog en het dashboard`);
  assert.ok(Math.abs(wheel.z - L.eye.z) < 0.05, `${naam}: het stuur staat voor de bestuurder`);
}
ok('het stuur in eerste persoon zit niet in het dashboard (taxi, sedan, hatch, politie, bestel, bus, vrachtwagen)');

// 2. de taxi: dingen op het dashboard rusten op de bak en binnen de bak
for (const naam of ['taxi (register)', 'taxi (eigen)']) {
  const { L, K } = info(voertuigen[naam]);
  const d = dashBox(L), dtop = d.y1;
  const opDash = K.extras.map(binnenBox).filter((b) => b.y0 > dtop - 0.02 && b.y0 < dtop + 0.2 && b.x0 > d.x0 - 0.3 && b.x1 < d.x1 + 0.3 && Math.abs((b.x0 + b.x1) / 2 - (d.x0 + d.x1) / 2) < 0.45);
  assert.ok(opDash.length >= 3, `${naam}: taxameter, display en vrij-bord staan op het dashboard (${opDash.length})`);
  for (const b of opDash) {
    assert.ok(b.y0 >= dtop - 0.005 && b.y0 <= dtop + 0.07, `${naam}: een onderdeel op het dashboard rust op de bak (onderkant ${(b.y0 - dtop).toFixed(3)} boven de bovenkant)`);
    assert.ok(b.x1 > d.x0 && b.x0 < d.x1 + 0.001 && b.z0 > d.z0 && b.z1 < d.z1, `${naam}: een onderdeel op het dashboard ligt binnen de bak`);
  }
  // het vrij-bord (groen) staat niet voor de bestuurder: het blokkeert het zicht op de weg niet
  const vrij = K.extras.filter((e) => e.color === 0x3f9a63).map(binnenBox);
  assert.equal(vrij.length, 1, `${naam}: één vrij-bord`);
  assert.ok(vrij[0].z0 > L.eye.z + 0.25 || vrij[0].z1 < L.eye.z - 0.25, `${naam}: het vrij-bord staat niet recht voor de bestuurder`);
}
ok('taxi: taxameter, display en vrij-bord rusten op het dashboard, binnen de bak en niet voor de bestuurder');

// 3. de taxi-indeling ligt binnen de romp; het oog zit in geen enkel onderdeel
for (const naam of ['taxi (register)', 'taxi (eigen)']) {
  const { L, K, S, seat } = info(voertuigen[naam]);
  const hw = voertuigen[naam].model.wid / 2;
  for (const e of K.extras) {
    const b = binnenBox(e);
    assert.ok(b.z0 >= -hw && b.z1 <= hw, `${naam}: onderdeel binnen de breedte van de romp`);
    assert.ok(b.y0 >= S.floorY - 0.001, `${naam}: onderdeel niet onder de vloer`);
    assert.ok(b.y1 <= L.roof.y + 0.02, `${naam}: onderdeel onder de dakhemel (${b.y1.toFixed(3)} > ${L.roof.y.toFixed(3)})`);
    assert.ok(b.x0 >= S.x0 && b.x1 <= S.x1 + 0.2, `${naam}: onderdeel tussen achterwand en voorkant`);
    assert.ok(!binnen([L.eye.x, L.eye.y, L.eye.z], b), `${naam}: het oog zit niet in een onderdeel`);
  }
  assert.ok(L.eye.x > S.x0 && L.eye.x < S.x1 && Math.abs(L.eye.z) < hw - 0.1, `${naam}: het oog binnen de binnenhuid`);
  assert.ok(L.eye.y > S.floorY + 0.5 && L.eye.y < L.roof.y - 0.1, `${naam}: het oog onder de hemel`);
  // de achterbank met rugleuning blijft voor het achterraam
  assert.ok(L.rear && L.rear.x - 0.27 - 0.05 >= S.x0, `${naam}: de achterbank binnen de achterwand`);
  void seat;
}
ok('taxi: onderdelen binnen de romp (breedte, vloer, dak), oog onder de hemel en in geen onderdeel');

// 4. de taxi van de rit
const cab = R.taxiCabine();
const KLEUR = { TRUI: 0x5c94d6, BROEK: 0x424856, HUID: 0xf0bf9a, DASH: 0x6a675f, DASH_TOP: 0x8a867b, FLOOR: 0x4a4d52, STIJL: 0x3e4148 };
const euler = (rx, ry, rz) => {
  const [cx, cy, cz] = [Math.cos(rx), Math.cos(ry), Math.cos(rz)], [sx, sy, sz] = [Math.sin(rx), Math.sin(ry), Math.sin(rz)];
  return [[cy * cz, -cy * sz, sy], [cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy], [sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy]];
};
const aabb = (d) => {
  const M = euler(...(d.rot || [0, 0, 0]));
  const h = d.b.map((q) => q / 2);
  const half = [0, 1, 2].map((i) => Math.abs(M[i][0]) * h[0] + Math.abs(M[i][1]) * h[1] + Math.abs(M[i][2]) * h[2]);
  return { x0: d.at[0] - half[0], x1: d.at[0] + half[0], y0: d.at[1] - half[1], y1: d.at[1] + half[1], z0: d.at[2] - half[2], z1: d.at[2] + half[2] };
};
const alle = [...cab.vast, ...cab.stuur];
const lichaam = alle.filter((d) => [KLEUR.TRUI, KLEUR.BROEK].includes(d.c));
const handen = alle.filter((d) => d.c === KLEUR.HUID && Math.abs(d.at[2] - R.STUUR.z) < 0.3 && d.b[0] <= 0.08);
const bak = alle.filter((d) => d.c === KLEUR.DASH);
const vloerTop = 0.3 + 0.02;
assert.ok(lichaam.length >= 8 && bak.length >= 2 && handen.length === 2 || handen.length >= 1, 'de onderdelen van de chauffeur en het dashboard zijn te vinden');
for (const d of lichaam) assert.ok(aabb(d).y0 >= vloerTop - 0.012, `de chauffeur staat op de vloer (laagste punt ${aabb(d).y0.toFixed(3)}, vloer ${vloerTop})`);
for (const d of lichaam) for (const b of bak.map(aabb)) assert.ok(diep(aabb(d), b) < 0.02, 'de chauffeur zit niet in het dashboard');
// de meter: het scherm van vier cijfers en de behuizing staan op de bovenkant van het dashboard (0,905)
const huis = alle.find((d) => d.c === KLEUR.STIJL && Math.abs(d.b[0] - 0.1) < 1e-9 && Math.abs(d.b[1] - 0.13) < 1e-9 && Math.abs(d.b[2] - 0.32) < 1e-9);
assert.ok(huis, 'de behuizing van de meter is te vinden');
const hb = aabb(huis);
const bakTop = Math.max(...bak.map((d) => aabb(d).y1));
assert.ok(Math.abs(hb.y0 - bakTop) < 0.03, `de meter staat op het dashboard (onderkant ${hb.y0.toFixed(3)}, bak ${bakTop.toFixed(3)})`);
const bakBox = bak.map(aabb).sort((a, b) => b.y1 - a.y1)[0];
assert.ok(huis.at[0] > bakBox.x0 && huis.at[0] < bakBox.x1, 'het middelpunt van de meter ligt boven de bak, niet ervoor in de lucht');
// het oog van de passagier: in de cabine en in geen enkel onderdeel
const o = R.TAXI_OOG;
for (const d of alle) assert.ok(!binnen([o.x, o.y, o.z], aabb(d)), 'het oog van de passagier zit in geen enkel onderdeel');
assert.ok(o.y > 0.9 && o.y < 1.7 && Math.abs(o.z) < 0.85, 'het oog van de passagier zit in de cabine');
ok('rit: chauffeur op de vloer en niet in het dashboard, meter op de bak, oog van de passagier vrij');

console.log(`taxi_interior_audit_test: ${n}/${n} ok`);
