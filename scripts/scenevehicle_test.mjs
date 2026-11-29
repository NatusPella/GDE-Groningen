// Het voertuig na een scène (29-11): na de intro zit de speler in het missievoertuig, het oude voertuig staat geparkeerd,
// een gast hangt niet in het oude voertuig, een stap zonder regel doet niets, een vervangende scène telt niet.
//   node scripts/scenevehicle_test.mjs
import './node3d.mjs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const V = await import(pathToFileURL(path.join(ROOT, 'game/js/scenevehicle.js')).href);
const S = await import(pathToFileURL(path.join(ROOT, 'game/js/storyarc_nieuw.js')).href);
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ` (${info})` : ''}`); } };

const auto = (naam) => ({ naam, x: 0, y: 0, speed: 8, parked: false, driver: null, passenger: null });
function wereld(huidig, missie) {
  const p = { inVehicle: huidig, enterVehicle(v) { this.inVehicle = v; v.driver = 'player'; }, exitVehicle() { const v = this.inVehicle; v.driver = null; this.inVehicle = null; v.speed = 0; } };
  if (huidig) huidig.driver = 'player';
  const metgezel = { inVehicle: huidig };
  if (huidig) huidig.passenger = 'companion';
  const w = { map: {}, companion: metgezel, coopRijders: {}, uit: [] };
  const haken = { speler: () => p, metgezel: () => metgezel, gasten: () => Object.entries(w.coopRijders).map(([slot, v]) => ({ slot: +slot, voertuig: v })), gastUit: (ww, slot) => { w.uit.push(slot); delete w.coopRijders[slot]; } };
  return { w, p, metgezel, haken, missie };
}

// elke stap met een regel: bestaat, en na afloop klopt het voertuig
for (const [stap, regels] of Object.entries(V.NA_SCENE)) {
  ok(!!(S.STEPS || []).find((s) => s.id === stap && s.kind === 'mission'), `${stap}: de regel hoort bij een bestaande missiestap`);
  const kind = regels.intro;
  const eigenAuto = auto('eigen'), bakkie = auto('bakkie');
  const { w, p, metgezel, haken } = wereld(eigenAuto, bakkie);
  w.coopRijders[2] = eigenAuto; // een gast zat in het oude voertuig
  V.armNaScene(kind, () => ({ huidig: p.inVehicle, missie: bakkie }));
  ok(V.naSceneEinde(w, { replaced: true }, haken) === null && p.inVehicle === eigenAuto, `${stap}: een vervangende scène laat alles staan`);
  const plan = V.naSceneEinde(w, { replaced: false }, haken);
  ok(!!plan, `${stap}: einde of overslaan voert de regel uit`);
  ok(p.inVehicle === bakkie && bakkie.driver === 'player', `${stap}: de speler zit in het missievoertuig`);
  ok(eigenAuto.parked && eigenAuto.speed === 0 && eigenAuto.driver === null && eigenAuto.passenger === null, `${stap}: het oude voertuig staat geparkeerd en leeg`);
  ok(metgezel.inVehicle === bakkie && bakkie.passenger === 'companion', `${stap}: de metgezel gaat mee naar het nieuwe voertuig`);
  ok(w.uit.includes(2) && !w.coopRijders[2], `${stap}: de gast hangt niet meer in het oude voertuig`);
  ok(V.naSceneEinde(w, {}, haken) === null, `${stap}: de regel werkt één keer`);
}
// te voet aangekomen: gewoon instappen, niets te parkeren
{ const bakkie = auto('b'); const { w, p, haken } = wereld(null, bakkie); V.armNaScene('missie', () => ({ huidig: null, missie: bakkie })); V.naSceneEinde(w, {}, haken); ok(p.inVehicle === bakkie, 'te voet: de speler zit in het missievoertuig'); }
// kapot of weg missievoertuig: alles blijft zoals het was
{ const o = auto('o'), b = auto('b'); b.wrecked = true; const { w, p, haken } = wereld(o, b); V.armNaScene('missie', () => ({ huidig: o, missie: b })); V.naSceneEinde(w, {}, haken); ok(p.inVehicle === o && !o.parked, 'een kapot missievoertuig: de speler blijft waar hij zat'); }
{ const o = auto('o'); const { w, p, haken } = wereld(o, null); V.armNaScene('missie', () => ({ huidig: o, missie: null })); V.naSceneEinde(w, {}, haken); ok(p.inVehicle === o, 'zonder missievoertuig: niets gewijzigd'); }
// al in het goede voertuig: niets parkeren
{ const b = auto('b'); const { w, p, haken } = wereld(b, b); V.armNaScene('missie', () => ({ huidig: b, missie: b })); V.naSceneEinde(w, {}, haken); ok(p.inVehicle === b && !b.parked, 'al in het missievoertuig: niets te doen'); }
// te voet na de scène
{ const o = auto('o'); const { w, p, haken } = wereld(o, null); V.armNaScene('voet', () => ({ huidig: o })); V.naSceneEinde(w, {}, haken); ok(p.inVehicle === null && o.parked, 'voet: de speler staat te voet en het voertuig geparkeerd'); }
// geen regel: oude stappen en saves doen niets
ok(V.regelVoor('M02') === null && V.regelVoor('onbekend') === null, 'een stap zonder regel doet niets');
V.armNaScene(null); ok(V.wachtOpScene() === false, 'zonder regel wacht er niets');
// #1437: Berends bakkie is in de scène en in de missie hetzelfde voertuig (berend_bakkie.js)
{
  const { PROP_SOURCES } = await import(pathToFileURL(path.join(ROOT, 'game/js/cutscenemodels.js')).href);
  const { BEREND_BAKKIE } = await import(pathToFileURL(path.join(ROOT, 'game/js/berend_bakkie.js')).href);
  const { buildNieuwDefs } = await import(pathToFileURL(path.join(ROOT, 'game/js/missions_nieuw.js')).href);
  const stubMap = { roadsNear: () => [], walkNear: () => [], groundHeightAt: () => 0, openSpotNear: (x, y) => ({ x, y }) };
  const spot = (x, y) => ({ x, y, road: null });
  const m01 = buildNieuwDefs({ map: stubMap, walk: spot, drive: spot, models: {} }).find((d) => d.label === 'Nul krassen, vijftienhonderd punten');
  ok(!!m01 && !!m01.vehicleModel, 'M01 heeft een vaste voertuigdefinitie');
  ok(JSON.stringify(PROP_SOURCES.bakkie.model) === JSON.stringify(BEREND_BAKKIE) && JSON.stringify(m01.vehicleModel) === JSON.stringify(BEREND_BAKKIE), 'scene-prop en missievoertuig gebruiken dezelfde definitie (model en kleur)');
}
console.log(fails ? `scenevehicle_test: ${fails} van ${n} mislukt` : `scenevehicle_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
