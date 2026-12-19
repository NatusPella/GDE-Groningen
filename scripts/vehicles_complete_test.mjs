// Volledigheidsaudit voertuigen (29-11, docs/VOERTUIGEN-AUDIT-29-11.md): een voertuig dat verdwijnt maakt deze test rood.
// Per voertuig uit de verwachte lijsten hieronder (alleen aanvullen, nooit schrappen: sleutels staan in saves):
//   1. het model staat in het voertuigregister en de mesh bouwt met eindige maten
//   2. het is te krijgen: een prijs bij een winkeltype dat bestaat, of een vrijspeelregel die naar iets leidt dat in het spel
//      te halen is (geen gepensioneerde missie), of een eigen beheerder in de code
//   3. het staat in het winkelmenu (vehicleSections) of in de garagecatalogus (getGarageCatalog)
//   4. het overleeft opslaan en laden (applyShopSave, getShopSave) en komt in de garagelijst
//   5. de gast ziet hetzelfde model (voertuigUiterlijk, uiterlijkSpec; Samen spelen)
// Verder: elke sleutel in de savefixtures bestaat nog, en alle sleutels uit de verwachte lijst staan er nog.
//   node scripts/vehicles_complete_test.mjs   (heeft de gevendorde three nodig: cd desktop && npm run stage)
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = path.join(ROOT, 'game', 'js');

const THREE = await import('three');
const { VOERTUIGEN, coopVoertuig } = await import('../game/js/vehicleregister.js');
const { VEHICLE_STOCK, SHOP_TYPES } = await import('../game/js/shopdata.js');
const { VEHICLE_UNLOCKS, applyShopSave, getShopSave, getOwnedEntries, vehicleSections } = await import('../game/js/shops.js');
const { getGarageList, getGarageCatalog } = await import('../game/js/ownedvehicles.js');
const { noteSeated } = await import('../game/js/garageknown.js');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
const { MISSION_IDS } = await import('../game/js/storyarc.js');
const { RETIRED_MISSIONS } = await import('../game/js/storyarc_basis.js');
const { ACHIEVEMENTS } = await import('../game/js/achievements.js');
const { voertuigUiterlijk, uiterlijkSpec, VOERTUIG_MODELLEN } = await import('../game/js/coopworld.js');

let n = 0, fails = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fails++; console.log('FAIL', name, extra); } };

// ---- de verwachte lijsten: alleen aanvullen ------------------------------------------------------------------------------------
const VERWACHT_STOCK = ['omafiets', 'stadsfiets', 'fatbike', 'brommer', 'quad', 'mug', 'koopman', 'klusbus', 'wervelwind', 'trekker', 'transportfiets', 'barrel', 'bakfiets', 'deelstep', 'snorscooter', 'stormvogel', 'knetter', 'klassieker', 'laadbak', 'akkerbaas', 'dwarsligger', 'landloper', 'pruttelaar', 'knakker', 'pienter', 'roestbak', 'statig', 'kanselier', 'regent', 'stationair', 'landjonker', 'borgheer', 'raket', 'taxi', 'nachtbraker', 'pakezel', 'bezorgbus', 'wendbus', 'bakwagen', 'sjouwer', 'midibus', 'stadsbus', 'poen', 'ambulance', 'politie', 'tankwagen', 'trekkerlimo', 'fjordfrituur', 'kano', 'kajak', 'waterfiets', 'bijboot', 'rubberboot', 'sloep', 'watertaxi', 'kajuitboot', 'speedboot', 'roeiboot', 'zeilboot', 'rondvaartboot', 'wiekenwubbo', 'politieboot'];
const VERWACHT_FAMILIES = ['hatch', 'sedan', 'wagon', 'suv', 'pickup', 'sport', 'van', 'truck', 'taxi', 'cashvan', 'ambulance', 'police', 'foodtruck', 'escort', 'bus', 'midibus', 'trekkerlimo', 'limo', 'tractor', 'quad', 'bike', 'scooter', 'motor', 'boat', 'heli', 'plane', 'glider', 'maaidorser', 'laadmachine', 'bietenrooier', 'horse', 'kart', 'train'];
// de Eemshaven Raket is de sportwagen die Maurits miste (melding 29-11): hij moet op de dealer, in de garagecatalogus en in de save kunnen
const RAKET = 'raket';

for (const k of VERWACHT_STOCK) ok(!!VEHICLE_STOCK[k], `winkelvoertuig ${k} is er nog (sleutel staat in saves)`);
for (const k of Object.keys(VEHICLE_STOCK)) ok(VERWACHT_STOCK.includes(k), `nieuw winkelvoertuig ${k}: zet hem in de verwachte lijst van deze test`);
for (const f of VERWACHT_FAMILIES) ok(!!VOERTUIGEN[f], `voertuigfamilie ${f} staat nog in het register`);
for (const f of Object.keys(VOERTUIGEN)) ok(VERWACHT_FAMILIES.includes(f), `nieuwe voertuigfamilie ${f}: zet hem in de verwachte lijst van deze test`);
ok(VEHICLE_STOCK[RAKET] && VEHICLE_STOCK[RAKET].model.name === 'sport' && VEHICLE_STOCK[RAKET].price > 0, 'de Raket is een koopbare sportwagen');

// ---- hulpmiddelen --------------------------------------------------------------------------------------------------------------
const wereld = () => ({
  map: { spawnZ: () => 0 }, vehicles: [], time: 0, money: 1e6, wanted: 0, msgs: [], addMessage(t) { this.msgs.push(t); },
  player: { x: 0, y: 0, angle: 0, inVehicle: null },
});
let teller = 5000;
const spelObject = (spec) => ({ id: teller++, health: 100, model: { ...spec.model, color: spec.color }, ...(spec.flags || {}), isBoat: spec.kind === 'boat', isHeli: spec.kind === 'heli', isBike: spec.model.name === 'bike', isScooter: spec.model.name === 'scooter' || spec.model.name === 'motor' });
const eindig = (g) => { const b = new THREE.Box3().setFromObject(g); return [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].every(Number.isFinite) && b.max.x - b.min.x > 0.2; };
const beheerderBestaat = (e) => e.spawn.some((s) => s.soort === 'wijk' || (fs.existsSync(path.join(JS, s.bestand)) && fs.readFileSync(path.join(JS, s.bestand), 'utf8').includes(s.zoek)));

// Een vrijspeelregel moet naar iets leiden wat in het spel te halen is: een missie die de verhaallijn speelt, een prestatie, een baan
function unlockTeHalen(id) {
  if (MISSION_IDS.includes(id)) return !RETIRED_MISSIONS.includes(id);
  if (ACHIEVEMENTS.some((a) => a.id === id)) return true;
  return false;
}
const UNLOCK_BRON = { buschauffeur: 'sidejobs', vijfsterren: 'ster_5', ontsnapt: 'ontsnapt_5', ringweg: 'colonne' }; // ringweg: de oude sleutel, de limo komt uit De colonne (M23)

// Eerst, vóór iets bezit wordt: een nieuwe speler heeft de Raket nog niet ontdekt, dus de garage toont hem nog niet (eigenaarsbesluit 22-11)
{
  const cat0 = getGarageCatalog(wereld()).find((e) => e.id === RAKET);
  ok(cat0 && cat0.discovered === false, 'raket: nog niet ontdekt voor wie hem nooit heeft gezien (de garage toont hem dan niet)');
  // wie een Eemshaven Raket uit het verkeer pakt (geen winkelsleutel, wel de naam van het model), ontdekt hem (29-11, melding van Maurits)
  const verkeer = { id: 1, health: 100, model: { name: 'sport', len: 4.1, wid: 1.85, color: '#8a1414' } };
  ok(noteSeated(verkeer, null, null) === RAKET, 'raket: instappen in een verkeersauto met zijn naam ontdekt hem');
  ok(getGarageCatalog(wereld()).find((e) => e.id === RAKET).discovered === true, 'raket: daarna zichtbaar in de garage');
  ok(noteSeated({ id: 3, health: 100, isPolice: true, model: { name: 'police', len: 4.3, wid: 1.8, color: '#1c1c1c' } }, null, null) === null, 'een politieauto uit het verkeer ontdekt niets (die verdien je)');
}

// ---- per winkelvoertuig --------------------------------------------------------------------------------------------------------
const w0 = wereld();
const alleSecties = new Map();
for (const type of ['fietsen', 'auto', 'heli']) {
  const lijst = [];
  for (const s of vehicleSections(w0, type, { x: 0, y: 0 })) for (const it of s.items) lijst.push(it.id);
  alleSecties.set(type, lijst);
}
// boten: het verhuurmenu bouwt zijn eigen secties rond vehicleSections; de voorraad van het type 'boot' gaat via dezelfde functie
{ const lijst = []; for (const s of vehicleSections(w0, 'boot', { x: 0, y: 0 })) for (const it of s.items) lijst.push(it.id); alleSecties.set('boot', lijst); }

for (const [key, spec] of Object.entries(VEHICLE_STOCK)) {
  const naam = spec.model.name;
  // 1. register en mesh
  ok(!!VOERTUIGEN[naam], `${key}: model ${naam} staat in het register`);
  let mesh = null;
  try { mesh = buildVehicleMesh(spelObject(spec)); } catch (e) { ok(false, `${key}: de mesh bouwt`, e.message); }
  ok(!!mesh && eindig(mesh), `${key}: de mesh heeft eindige maten`);
  // 2. te krijgen
  if (spec.unlock) {
    ok(!!VEHICLE_UNLOCKS[spec.unlock], `${key}: vrijspeelregel ${spec.unlock} bestaat`);
    const bron = UNLOCK_BRON[spec.unlock] || spec.unlock;
    ok(spec.unlock === 'buschauffeur' || unlockTeHalen(bron), `${key}: vrijspelen via ${spec.unlock} kan echt (geen gepensioneerde missie, geen onbekende prestatie)`);
  } else {
    ok(spec.price > 0, `${key}: heeft een prijs`);
  }
  ok(!!SHOP_TYPES[spec.shop], `${key}: winkeltype ${spec.shop} bestaat`);
  // 3. in het winkelmenu
  ok((alleSecties.get(spec.shop) || []).includes('v-' + key), `${key}: staat in het winkelmenu van ${spec.shop}`);
  // 4. bewaren en laden
  const w = wereld();
  applyShopSave(w, { vehicles: [{ key, garage: true }] });
  ok(getOwnedEntries().some((o) => o.key === key), `${key}: na laden in de collectie`);
  ok(getShopSave().vehicles.some((v) => v.key === key), `${key}: blijft in de save staan`);
  ok(getGarageList(w).some((e) => e.id === key), `${key}: staat in de garagelijst`);
  const cat = getGarageCatalog(w).find((e) => e.id === key);
  ok(!!cat, `${key}: staat in de garagecatalogus`);
  ok(!!cat && cat.discovered === true, `${key}: een bezeten voertuig is ontdekt (zichtbaar in de garage)`);
  // 5. de gast
  const look = voertuigUiterlijk(spelObject(spec), 7);
  const gast = uiterlijkSpec(look);
  ok(!!gast, `${key}: de gast krijgt een uiterlijk`);
  if (gast && spec.kind === 'car') {
    const verwacht = ['ambulance', 'police'].includes(naam) ? 'hatch' : naam; // ambulance en politie reizen als vlag, de mesh volgt de vlag
    const toegestaan = VOERTUIG_MODELLEN.includes(naam) || !!spec.flags;
    ok(toegestaan, `${key}: model ${naam} is voor de gast bekend (coopworld VOERTUIG_MODELLEN) of reist als vlag`);
    if (VOERTUIG_MODELLEN.includes(naam)) ok(gast.model.name === naam || verwacht === gast.model.name, `${key}: de gast ziet model ${gast.model.name}, niet ${naam}`);
  }
}

// ---- de Raket specifiek: de hele keten van winkel tot gast ----------------------------------------------------------------------
{
  const w = wereld();
  const cat = getGarageCatalog(w).find((e) => e.id === RAKET);
  ok(!!cat && cat.status === 'forsale' && !cat.locked, 'raket: in de catalogus als te koop, niet op slot');
  const dealer = alleSecties.get('auto');
  ok(dealer.includes('v-raket'), 'raket: bij de autodealer');
  // een nieuwe save zonder bezit: de Escapade is er, de Raket komt pas na kopen of instappen
  applyShopSave(w, { vehicles: [{ key: RAKET, garage: true, color: '#8a1414' }] });
  const na = getGarageCatalog(w).find((e) => e.id === RAKET);
  ok(na && na.discovered === true, 'raket: na kopen zichtbaar');
}

// ---- oude saves: elke voertuigsleutel uit de fixtures bestaat nog -------------------------------------------------------------
const FIXDIR = path.join(ROOT, 'scripts', 'fixtures', 'saves');
const sleutelsInFixtures = new Set();
for (const f of fs.readdirSync(FIXDIR).filter((x) => x.endsWith('.json'))) {
  const tekst = fs.readFileSync(path.join(FIXDIR, f), 'utf8');
  for (const m of tekst.matchAll(/"key"\s*:\s*"([a-z_]+)"/g)) sleutelsInFixtures.add(m[1]);
}
for (const k of sleutelsInFixtures) ok(!!VEHICLE_STOCK[k] || k === 'hero' || k === 'escapade', `oude save: voertuigsleutel ${k} bestaat nog`);
{ // een onbekende sleutel in een save wordt overgeslagen, de rest blijft
  const w = wereld();
  applyShopSave(w, { vehicles: [{ key: 'bestaat-niet', garage: true }, { key: 'mug', garage: true }] });
  ok(getOwnedEntries().length === 1 && getOwnedEntries()[0].key === 'mug', 'save met onbekende sleutel: de rest blijft');
}

// ---- de gast ziet elke familie die in het spel van de opener rijdt als zijn eigen model (Samen spelen) ----------------------------
// ambulance en politie reizen als vlag (de mesh volgt de vlag); kart, paard en trein tekent de gast uit zijn eigen spel; limo is een alias
const GAST_UIT = new Set(['kart', 'horse', 'train', 'limo', 'ambulance', 'police', 'plane', 'heli', 'boat', 'bike', 'scooter', 'motor']);
for (const naam of Object.keys(VOERTUIGEN)) {
  if (GAST_UIT.has(naam)) continue;
  const g = uiterlijkSpec(voertuigUiterlijk({ id: 1, model: { name: naam, len: 5, wid: 2, color: '#ff0000' } }, 1));
  ok(g && g.model.name === naam, `${naam}: de gast ziet het model ${g && g.model.name}, niet ${naam}`);
}

// ---- verkrijgbaarheid per familie zonder winkelsleutel -------------------------------------------------------------------------
for (const [naam, e] of Object.entries(VOERTUIGEN)) {
  const viaWinkel = e.winkel.length > 0 && e.winkel.every((k) => VEHICLE_STOCK[k]);
  const viaVondst = !!e.vondst;
  const viaUitzondering = !!e.uitzondering && beheerderBestaat(e);
  ok(viaWinkel || viaVondst || viaUitzondering, `${naam}: te krijgen via winkel, vondst of een eigen beheerder`);
  ok(!!coopVoertuig(naam), `${naam}: heeft een Samen-spelen-regel`);
}

console.log(fails ? `vehicles_complete_test: ${fails} van ${n} fout` : `vehicles_complete_test: ${n}/${n} ok (${Object.keys(VEHICLE_STOCK).length} winkelvoertuigen, ${Object.keys(VOERTUIGEN).length} families)`);
process.exit(fails ? 1 : 0);
