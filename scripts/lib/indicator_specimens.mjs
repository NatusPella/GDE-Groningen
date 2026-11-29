// De voertuigen waarop knipperlichten getoetst en gefotografeerd worden (scripts/indicator_geometry_test.mjs en de
// beeldpagina .scr/knipperlichten): één voorbeeld per carrosserieklasse en uitvoering, met de vlaggen die het spel ook zet.
// Werkt in Node (na scripts/node3d.mjs) en in de browser (relatieve imports).
import { Vehicle, TRAFFIC_MODELS, TRACTOR_MODEL, QUAD_MODEL, FOODTRUCK_MODEL, MOPED_MODEL, HERO_CAR_MODEL, GEARED_MOPED_MODEL, BUS_TRAILER } from '../../game/js/vehicle.js';
import { VOERTUIG_REGISTER } from '../../game/js/propregister.js';
import { MOTORBIKE_MODELS } from '../../game/js/motomodels.js';

export function indicatorSpecimens() {
  const out = [];
  const add = (id, model, flags = {}) => {
    const v = new Vehicle(0, 0, 0, { ...model });
    Object.assign(v, flags);
    if (model.name === 'bike') v.isBike = true;
    if (model.name === 'scooter' || model.name === 'motor') v.isScooter = true;
    if (model.name === 'bus' || model.name === 'midibus') v.isBus = true;
    out.push({ id, v });
  };
  for (const [k, e] of Object.entries(VOERTUIG_REGISTER)) add(k, e.model, { isTaxi: !!e.isTaxi, isPolice: !!e.isPolice });
  const seen = new Set();
  for (const m of TRAFFIC_MODELS()) {
    const key = m.name + (m.fat ? '-fat' : '') + (m.moped ? '-moped' : '');
    if (seen.has(key)) continue;
    seen.add(key);
    add(key + '-eigen', { ...m, hybride: false }); // onze eigen bouwer (roest, tokkie, elektrisch, tuning)
  }
  add('suv-eigen', { name: 'suv', len: 4.7, wid: 1.95, color: '#23262a', hybride: false });
  add('hatch-roest', { name: 'hatch', len: 3.8, wid: 1.7, color: '#8a5a3a', rusty: true });
  add('sedan-elektrisch', { name: 'sedan', len: 4.3, wid: 1.8, color: '#5a7392', electric: true });
  add('cashvan', { name: 'cashvan', len: 5.0, wid: 2.0, color: '#d9d9d9' });
  add('bus-midi', { name: 'midibus', len: 8, wid: 2.4, color: '#0f3a4a', stripe: '#3fc6d4', accent: '#e8e6de' });
  add('ambulance', { name: 'van', len: 5.6, wid: 2.0, color: '#f1d21c' }, { isAmbulance: true });
  add('taxi-eigen', { name: 'taxi', len: 4.6, wid: 1.8, color: '#e8c93a', hybride: false }, { isTaxi: true });
  add('police-eigen', { name: 'police', len: 4.3, wid: 1.8, color: '#1c1c1c', hybride: false }, { isPolice: true });
  add('escort-eigen', { ...HERO_CAR_MODEL, hybride: false }, { isHeroCar: true });
  for (const [k, m] of Object.entries(MOTORBIKE_MODELS)) add('motor-' + k, m);
  add('tractor', TRACTOR_MODEL);
  add('quad', QUAD_MODEL);
  add('foodtruck', FOODTRUCK_MODEL);
  add('bromfiets', MOPED_MODEL);
  add('bromfiets-geschakeld', GEARED_MOPED_MODEL);
  return out;
}
export { BUS_TRAILER };
