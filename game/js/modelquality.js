// Minimumnorm voor modellen dichtbij (29-11, eigenaarsmelding: "dieren veel te low poly", "props op de Grote Markt veel te
// low poly"). Puur: alleen de getallen, geen three.js. De audit (scripts/animal_quality_audit.mjs, scripts/propquality_test.mjs)
// telt driehoeken van het dichtste niveau en toetst ze hieraan; LOD's voor verder weg mogen lichter (hoog < 15 m, medium
// 15 tot 60 m, laag vanaf 60 m).
export const NEAR_M = 15, MID_M = 60;
// dieren: dichtbij minstens zoveel driehoeken, naar grootte (schofthoogte of lengte): groot vee en wild meer dan een duif
export const ANIMAL_NEAR_MIN = Object.freeze({ groot: 1500, middel: 700, klein: 400, vis: 300 });
const GROOT = new Set(['koe', 'paard', 'pony', 'ezel', 'alpaca', 'varken', 'ree', 'wolf', 'vos', 'hond', 'schaap']);
const MIDDEL = new Set(['gans', 'kip', 'eend', 'zwaan', 'reiger', 'meeuw', 'kat', 'haas', 'zeehond']);
export function animalNearMin(id) {
  if (GROOT.has(id)) return ANIMAL_NEAR_MIN.groot;
  if (MIDDEL.has(id)) return ANIMAL_NEAR_MIN.middel;
  if (/^vis/.test(id)) return ANIMAL_NEAR_MIN.vis;
  return ANIMAL_NEAR_MIN.klein;
}
// props: dichtbij minstens zoveel driehoeken per categorie (een bank is geen paaltje)
export const PROP_NEAR_MIN = Object.freeze({
  kraam: 500, tafel: 200, stoel: 250, parasol: 200, bank: 200, fietsrek: 200, prullenbak: 180,
});
// Bekende schuld (29-11): dieren onder de norm die nog een eigen bouw hebben. De lijst mag alleen korter worden.
export const ANIMAL_DEBT = Object.freeze(['schaap', 'hond', 'varken']);
