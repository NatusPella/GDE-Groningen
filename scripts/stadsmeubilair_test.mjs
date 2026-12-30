// Test van de gemeentedata voor stadsmeubilair en bomen (scripts/world/gemeente_meubilair.mjs, godot/data-src/city/stadsmeubilair_groningen.json.gz):
// soortkeuze, hoogteklassen, de decodering (posities in de stad, aantallen tegen de bron) en de samenvoeging met dubbelen binnen 2 m.
import { soortVoor, hoogteDm, speelCode, decode, furnitureRows, mergeGemeente, loadData, DEDUP_M } from './world/gemeente_meubilair.mjs';
import { SPECIES_INDEX } from '../game/js/greenery.js';
let fails = 0;
const check = (n, ok, extra = '') => { if (!ok) { fails++; console.error('FOUT', n, extra); } };
// soorten
check('eik', soortVoor('Quercus robur', 'Zomereik') === 'eik');
check('linde', soortVoor('Tilia x europaea', 'Hollandse linde') === 'linde');
check('els', soortVoor('Alnus glutinosa', 'Zwarte els') === 'els');
check('knotwilg', soortVoor('Salix alba', 'Knotwilg') === 'knotwilg');
check('schietwilg', soortVoor('Salix fragilis', 'Schietwilg') === 'wilg');
check('appel', soortVoor('Malus domestica', 'Appel') === 'fruitboom');
check('den', soortVoor('Pinus sylvestris', 'Grove den') === 'den');
check('onbekend', soortVoor('', 'Onbekend') === 'linde');
check('naam zonder latijn', soortVoor('', 'Gewone es') === 'es');
// hoogtes
check('h1', hoogteDm('tot 6 m.') === 45);
check('h2', hoogteDm('6 tot 9 m.') === 75);
check('h3', hoogteDm('18 tot 24 m.') === 210);
check('h4', hoogteDm('24 m. en hoger') === 260);
check('h5', hoogteDm(null) === 0 && hoogteDm('null') === 0);
// speelplekken
check('bank', speelCode('6.3b - Bank') === 0);
check('toestel', speelCode('2.3 - Met glijbaan') === 1 && speelCode('1.2b - 1 as (type 1)') === 1);
check('fitness', speelCode('4.6b - Fitness') === 3);
check('tt', speelCode('6.2f - Tafeltennistafel') === 4);
check('overig', speelCode('6.5b - Hek') === null);
// de data
const data = loadData();
const idx = (id) => SPECIES_INDEX[id];
const d = decode(data, idx);
const A = data.aantallen;
check('aantal bomen', d.trees.length === A.bomen, d.trees.length + ' vs ' + A.bomen);
check('aantal masten', d.lamps.length === A.lichtmasten);
check('aantal abri', d.shelters.length === A.abri);
check('aantal containers', d.containers.length === A.containers);
check('banken', d.play.filter((p) => p[2] === 0).length === A['speel-0']);
check('bomen > 100k', d.trees.length > 100000);
// alles ligt in de stad en omgeving (spelkader: Grote Markt rond x 191, y 138)
const inBox = (r) => r[0] > -8000 && r[0] < 15000 && r[1] > -12000 && r[1] < 14000;
check('bomen in het kader', d.trees.every(inBox));
check('masten in het kader', d.lamps.every(inBox));
const dichtbij = (list, x, y, r) => list.filter((p) => Math.hypot(p[0] - x, p[1] - y) < r).length;
check('bomen en masten rond de Grote Markt', dichtbij(d.trees, 192, 138, 500) > 100 && dichtbij(d.lamps, 192, 138, 500) > 100, dichtbij(d.trees, 192, 138, 500) + '/' + dichtbij(d.lamps, 192, 138, 500));
// elke soort bestaat in het spel (of is een terugval)
check('soortindexen', d.trees.every((t) => Number.isInteger(t[2]) && t[2] >= 0));
// samenvoegen: OSM-boom binnen 2 m vervalt, een vulboom binnen 4 m ook, een verre boom blijft; meubilair dubbel binnen 2 m
const gem = { trees: [[100, 100, 0, 120, 0, 1990], [200, 200, 2, 80, 0, 0]], lamps: [[300, 300, 0]], shelters: [], containers: [], play: [[400, 400, 0]], charge: [], fountains: [], bridges: [], signals: [] };
const city = { trees: [[101, 100.5, 5, 100, 0], [200, 203, 1, 90, 1], [500, 500, 1, 0, 0]], furniture: [{ k: 'lamp', pts: [[300.5, 300]] }, { k: 'bench', pts: [[400, 450]] }] };
const st = mergeGemeente(city, gem, {});
check('dubbele boom', st.treesDupOsm === 1, JSON.stringify(st));
check('vulboom', st.fillDropped === 1, JSON.stringify(st));
check('verre boom blijft', city.trees.some((t) => t[0] === 500));
check('gemeenteboom erin', city.trees.some((t) => t[0] === 100 && t[3] === 120));
check('dubbele lamp', st.furnitureDup === 1, JSON.stringify(st));
check('bank erbij', city.furniture.some((m) => m.k === 'bench' && m.gem === 1), JSON.stringify(city.furniture));
check('dedup 2 m', DEDUP_M === 2);
// het filter
const city2 = { trees: [], furniture: [] };
const st2 = mergeGemeente(city2, gem, { ok: (x) => x > 150 });
check('filter bomen', st2.treesRejected === 1 && city2.trees.length === 1, JSON.stringify(st2));
check('rijen', furnitureRows(gem).length === 2);
// de echte bouw: de dekking komt als apart argument (readStad haalt cover uit de data) en houdt de stad klein
{
  const { gemeenteMeubilair } = await import('./world/stad_na.mjs');
  const { tileIndexOf, tileKey } = await import('../game/js/gdt.js');
  const stad = JSON.parse((await import('node:fs')).readFileSync(new URL('../game/stad.json', import.meta.url), 'utf8'));
  const c = { trees: [], furniture: [], roads: [], buildings: [], water: [] };
  await gemeenteMeubilair(c, {}, stad.cover);
  const tegels = new Set([...c.furniture.map((m) => m.pts[0]), ...c.trees].map(([x, y]) => tileKey(...tileIndexOf(x, y))));
  check('gemeentedata alleen binnen de stadskaart', c.furniture.length > 0 && tegels.size <= 70, tegels.size);
}
if (fails) { console.error(fails + ' fout(en)'); process.exit(1); }
console.log('stadsmeubilair_test: alles ok');
