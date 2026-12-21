// #1627: paniek-sim met echt AI-verkeer. Een schot op de stoep van een drukke straat: de voetgangers vluchten langs de stoep (vluchtroute.js),
// de bestuurders geven gas of duiken weg (shotreact.js), en er valt geen enkele voetganger onder een auto. Pure sim, zonder wereld.
//   node scripts/paniek_sim_test.mjs
import assert from 'node:assert/strict';
import { vluchtHoek, vluchtTempo } from '../game/js/vluchtroute.js';
import { shotAlarm, shotCruise } from '../game/js/vehicle/shotreact.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };

// Een straat langs de x-as: rijbaan |y| < 4, stoep 4 tot 8, daarbuiten gebouwen. Het gevaar staat op de noordstoep (y = -6).
const kaart = { geblokkeerd: (x, y) => Math.abs(y) > 8, opRijbaan: (x, y) => Math.abs(y) < 4 };
const GEVAAR = { x: 0, y: -6, r: 42 };

function maakVerkeer(aantal, seed) {
  const auto = [];
  for (let i = 0; i < aantal; i++) {
    const oost = i % 2 === 0;
    auto.push({ id: i + 1, x: -90 + ((i * 37 + seed) % 180), y: oost ? 1.8 : -1.8, vx: oost ? 1 : -1, cruise: 9 + (i % 4), road: true, halfLen: 2.1, halfWid: 0.9, x0: 0 });
  }
  return auto;
}
function maakVoetgangers(aantal) {
  const lijst = [];
  for (let i = 0; i < aantal; i++) {
    const noord = i % 3 !== 0; // twee derde op de stoep bij het gevaar, de rest aan de overkant
    lijst.push({ id: i, x: -12 + (i * 7) % 25, y: noord ? -5 - (i % 3) * 0.8 : 5 + (i % 3) * 0.8, tempo: vluchtTempo(0.85 + (i % 4) * 0.1) });
  }
  return lijst;
}
function draai(seed, duur = 12) {
  const verkeer = maakVerkeer(24, seed), mensen = maakVoetgangers(30);
  const reageerders = shotAlarm(verkeer, GEVAAR, 0);
  let aanrijdingen = 0, opWeg = 0, maxX = 0;
  for (let tijd = 0, dt = 0.1; tijd < duur; tijd += dt) {
    for (const v of verkeer) {
      v.x += v.vx * shotCruise(v, tijd, v.cruise) * dt;
      if (v.x > 120) v.x = -120; if (v.x < -120) v.x = 120;
    }
    for (const p of mensen) {
      const weg = Math.atan2(p.y - GEVAAR.y, p.x - GEVAAR.x);
      const a = vluchtHoek(p, weg, kaart);
      const nx = p.x + Math.cos(a) * p.tempo * dt, ny = p.y + Math.sin(a) * p.tempo * dt;
      if (!kaart.geblokkeerd(nx, ny)) { p.x = nx; p.y = ny; }
      if (kaart.opRijbaan(p.x, p.y)) opWeg++;
      maxX = Math.max(maxX, Math.abs(p.x));
      for (const v of verkeer) if (Math.abs(v.x - p.x) < v.halfLen + 0.3 && Math.abs(v.y - p.y) < v.halfWid + 0.3) aanrijdingen++;
    }
  }
  return { reageerders, aanrijdingen, opWeg, maxX };
}

t('het verkeer merkt het schot: een deel van de bestuurders reageert', () => {
  const r = draai(3);
  assert.ok(r.reageerders > 0, 'niemand reageerde');
});
t('nul aanrijdingen met voetgangers over tien zaden', () => {
  for (let s = 0; s < 10; s++) assert.equal(draai(s * 13).aanrijdingen, 0, 'zaad ' + s);
});
t('de vluchters blijven van het asfalt af (stoeptijd, geen stap op de rijbaan)', () => {
  for (let s = 0; s < 10; s++) assert.equal(draai(s * 17).opWeg, 0, 'zaad ' + s);
});
t('ze rennen echt weg: de vluchters komen ver van het gevaar', () => assert.ok(draai(5).maxX > 20));
t('een auto in gasmodus rijdt harder, in duikmodus staat hij stil', () => {
  const v = { _shotUntil: 10, _shotFrom: 0, _shotMode: 'gas' };
  assert.ok(shotCruise(v, 1, 10) > 10);
  v._shotMode = 'duck'; assert.equal(shotCruise(v, 1, 10), 0);
  assert.equal(shotCruise(v, 11, 10), 10);
});
console.log(`paniek_sim_test: ${n} ok`);
