// De wandelaar kiest de berm, niet de rijbaan (#502). In de polder ligt de
// sloot een meter van het asfalt, waardoor de oude terugval (naar de as toe)
// wandelaars midden in de rijstrook zette.
import assert from 'node:assert/strict';
import './node3d.mjs';
const { pickOffset } = await import('../game/js/pedroutes.js');

let n = 0;
const t = (name, f) => { f(); n++; console.log(`ok ${name}`); };

// profiel van een polderweg: asfalt tot 4 m, sloot van 4 tot 6 m, gras vanaf 6 m
const polder = (x, y) => (y < 4.4 ? 'road' : y < 6.2 ? null : 'walk');

t('de berm achter de sloot wint van de rijbaan', () => {
  const [, y] = pickOffset(0, 0, 0, 5.2, polder);
  assert.ok(y >= 6.2, `koos y=${y.toFixed(2)}`);
});

t('op een brug zonder berm loopt hij over het dek', () => {
  const [, y] = pickOffset(0, 0, 0, 5.2, () => 'road');
  assert.ok(Math.abs(y - 5.2) < 1e-9, `koos y=${y}`);
});

t('water en gebouwen worden overgeslagen', () => {
  const nat = (x, y) => (y < 5.9 ? null : 'walk');
  const [, y] = pickOffset(0, 0, 0, 5.2, nat);
  assert.ok(y >= 5.9, `koos y=${y.toFixed(2)}`);
});

t('de andere kant van de weg wordt geprobeerd', () => {
  const [, y] = pickOffset(0, 0, 0, 5.2, (x, yy) => (yy < -2 ? 'walk' : null));
  assert.ok(y < 0, `koos y=${y.toFixed(2)}`);
});

t('als niets begaanbaar is, valt hij terug op de as', () => {
  const [x, y] = pickOffset(0, 0, 0, 5.2, () => null);
  assert.deepEqual([x, y], [0, 0]);
});

t('hij klimt niet over een gebouw naar de tuin erachter', () => {
  // 1x-1.3x is water, 1.5x een gevel, 1.7x de tuin achter het huis
  const profiel = (x, y) => (y < 4.4 ? 'road' : y < 6.9 ? null : y < 8 ? 'building' : 'walk');
  const [, y] = pickOffset(0, 0, 0, 5.2, profiel);
  assert.ok(y < 6.9, `koos y=${y.toFixed(2)} (voorbij de gevel)`);
});

console.log(`pedroute_road_test: ${n}/${n} ok`);
