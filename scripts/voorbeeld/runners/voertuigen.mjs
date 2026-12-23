// Runner (cwd = uitgepakte v077-x-voertuigen): alle catalogusmodellen en de twee vrachtwagenvormen als geometrie voor de viewer.
import { bron, schrijf } from './lib.mjs';
import { serialiseer } from './geo.mjs';
await bron('scripts/node3d.mjs');
await bron('game/js/player.js');
const { buildVehicleMesh } = await bron('game/js/models3d_vehicles.js');
const C = await bron('game/js/vehicle_catalog.js');

const KLEUR = (i) => ['#4a6a9a', '#b8322a', '#c7c9cc', '#2e4a34', '#c9b896', '#e8e6e0'][i % 6];
const items = [];
let nr = 0;
for (const m of C.MODELLEN) {
  const gens = [];
  for (const oud of m.basis ? [false, true] : [false]) {
    const color = m.klasse === 'taxi' ? '#e8c93a' : m.klasse === 'politie' ? '#1c1c1c' : KLEUR(nr);
    const model = C.catalogusModel(m.id, { oud, color, bouwjaar: oud ? m.bouw[0] : 2024 });
    const mesh = buildVehicleMesh({ id: 500 + nr, model: { ...model }, health: 100, isTaxi: m.klasse === 'taxi', isPolice: m.klasse === 'politie' });
    const g = serialiseer(mesh);
    const s = oud ? C.oudSchaal(m) : m.schaal;
    if (g) gens.push({ naam: oud ? 'oudere generatie' : 'nieuwste generatie', maat: `${s.len.toFixed(2)} x ${s.wid.toFixed(2)} x ${s.hoog.toFixed(2)} m`, geo: g });
  }
  items.push({ naam: `${m.merk} ${m.naam}`, klasse: C.KLASSEN[m.klasse].nl, jaren: `${m.bouw[0]} tot ${m.bouw[1]}`, gens });
  nr++;
}
for (const [vorm, titel, kl] of [['vuilnis', 'Afvalhap Klikokramer (vuilniswagen)', '#3f8a5a'], ['brandweer', 'Brandweer Tankautospuit', '#b8201f'], ['container', 'Stapelkist Zeebonk (containerwagen)', '#a8432f']]) {
  const mesh = buildVehicleMesh({ id: 700 + nr, model: { name: 'truck', vorm, len: vorm === 'vuilnis' ? 8.6 : 8.8, wid: 2.5, color: kl }, health: 100 });
  items.push({ naam: titel, klasse: 'Vrachtwagen op het bakwagen-chassis', jaren: '', gens: [{ naam: 'enige generatie', maat: '8,6 tot 8,8 m', geo: serialiseer(mesh) }] });
  nr++;
}
schrijf({ items });
