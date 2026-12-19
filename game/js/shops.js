import { WOONWARENHUIS, isWoonwarenhuis } from './woonwarenhuis.js';
import { afleverPrijs } from './afleverprijs.js'; // golf4-g1 (B11)
import { gridItems } from './spatialgrid.js';
import { meldEersteKeer, eersteKeerVoorWinkel, apparaatOpslag } from './eerstekeer.js';
import { phosphorInBox, PH_SHOP } from './mapglyphs.js';
import { KEYS } from './storagekeys.js';
import { loadTuning, tuningEffects, sanitizeTuning, tuningKind } from './tuningplan.js';
import { attachStoredLook } from './vehiclelookstore.js';
import { lookKind, parseLook } from './vehiclelook.js';
import { dierenhoekSections } from './dierenhoek.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { plainBack } from './canvastex.js';
import { dist, closestPointOnSegment, isInWater, pointInPolygon, boatDryPoints } from './util.js';
import { waterPolyAt } from './waterlevels.js';
import { clearOfBuildings, withTiles, nearestOnRoads } from './tileplace.js';
import { countryFacilities, countryDoor, poiLayerPlaces } from './facilities.js';
import { edgeDistance } from './countryfield.js';
import { getScene, refreshCharacterMeshes, addNavBadgeHider } from './scene3d.js';
import { voegAnkersToe } from './vehicle/boatspots.js';
import { spawnVehicleOnRoad, spawnBoatOnWater, HERO_CAR_MODEL, playerTopSpeed, spawnHeroCarNear, Vehicle } from './vehicle.js';
import { SHOP_TYPES, VEHICLE_STOCK } from './shopdata.js';
import { assignShopIds } from './shopids.js'; // #1184: stabiele winkel-ids uit de plek
import * as TUIG from './hengeltuig.js';
import { getTuig, zetTuig } from './hengeltuiglive.js';
export { SHOP_TYPES, VEHICLE_STOCK };
import { BOAT_KINDS } from './boattypes.js';
import { TAMMO_APPEARANCE, ANITA_APPEARANCE } from './models3d_people.js';
import { getHorecaForRender } from './horeca.js';
import { initShopUi, openShopMenu, isShopOpen, closeShopMenu } from './shopui.js';
import { voegEtenToe, etenVol, ETEN_MAX } from './eten.js';
import { isCinematicActive } from './cinematics.js';
import { bakeBezig } from './bakeround.js';
import { recordStat, recordUnique, isUnlocked } from './achievements.js';
import { UNDO_MS_LANG, terugHouder, weaponUndo } from './purchaseundo.js';
import { brevetPrijs } from './vliegschoolrules.js'; // G16: het vliegbrevet geeft korting op een helikopter
import { cleanBase, baselineNow, earnedThisSave } from './unlockbase.js'; // prestatie-voertuigen tellen per save, niet per profiel
import { isMissionCompleted, missionIndexById } from './missionquery.js';
import { registerShopIcon } from './shopicon.js';
import { furnitureShopHook as furnitureShop, collectHook } from './latehooks.js';
import { prepareStoryShop, currentStep } from './storyquery.js';
import { markStoryItems, noteStoryPurchase } from './storyshop.js';
import { discountedNow, shopFactorNow, winkelierGroetNow } from './reputationlive.js'; // G38: korting voor een goede naam
import { REWARD_PAINTS } from './collectrewards.js'; // G38: lakken die je met verzamelen vindt
import { isPeckish, hungerAte } from './hungerlive.js'; // G38: licht honger: eten zet de maag op nul, met trek eet je meteen
import { jobLevel } from './sidejobs.js';
import { WEAPONS } from './combat.js';
import { weaponShop } from './weapons.js'; // G47: Pang & Zo, the jachtwinkel or the garagebox
import { productKey } from './shopmodels3d.js';
import { makeHeli, registerHelipad } from './heliflight.js';
import { buildHelipadMesh, buildHeliMesh } from './heli3d.js';
import { noteMoney, quotumNeem, quotumVandaag } from './finance.js';
import { PAWN_RESALE, PAWN_PER_DAY, paintCost } from './economy.js';
import { disguiseStars, pieceDisguises } from './disguise.js'; // golf4-g2: alleen een ander bovenstuk of een hele set haalt een ster weg
import { repairPriceOf } from './reparatieprijs.js';
import { euro } from './geldtekst.js';
import { winkelMagVoorGast, MELDING_WINKEL } from './coopgast.js';
import { shopReach, shopSpot, nearStoryShop, makeStoryShopWait, STORY_SHOP_RADIUS } from './shopentry.js'; // marker, deur en toonbank; de terugval van de verhaalwinkel
import { hoofdspeler } from './spelersregister.js';
import { revealMapPurchase } from './fogmasklive.js'; // playtest 19-12: een streekkaart zet de omgeving op je eigen kaart
import {
  effectiveWorn, outfitToLook, getClothingSave, applyClothingSave, forceStoryLook, storyLookKey, ownsAll, ownedPieces, givePiece, setBonus,
  completeSetIds, wornSet, cooldownBusy, wearPiece, wardrobeSnapshot, wardrobeRestore, takeOffSlot, setLocalCharProvider, emitLocalOutfitChange, cyclePreset, getHair, setHair, wornPieces, onKitChange, kitActive, kitExtrasOf,
} from './clothing.js';
import { HAIR_COLORS, HAIR_STYLES, hairPrice, parseHair, hairReaction } from './clothinghair.js';
import { heeftWachtend, pasWachtendToe, wistWachtend } from './karaktermaker.js';
import { getUiterlijkSave, applyUiterlijkSave, pasOverlayToe, setLokaalPersonage, ontgrendelHaar } from './uiterlijk.js'; // karaktermaker (19-12)
import { stukSpec, setSpec, haarSpec } from './spullen3d.js';
import { hairGroups, cutLine, colorBlock } from './kapperkeuze.js'; // de kapper aan de stoel: groepen en een regel bij het knippen (epic Autotuning ronde 4)
import { playHair } from './tuningsfx.js';
import { SETS, setKeyFor, parsePiece } from './clothingdata.js';
import { shopSections, wardrobeSections, fittingSections, outfitMessageFor } from './clothingpanel.js';
import { clothingSfx } from './clothingsfx.js';
import { sfxEvent } from './sfx/haken.js';
import { SCRATCH, LOTTERY, SCRATCH_SMALL } from './gokdata.js'; // #1648: de gokrijen als pure data met een normtest
import { tikEigenSlaap, vergeetSlaap, isEigenSlaap } from './eigenslaap.js'; // verre eigen voertuigen slapen in (#1043)
import { verkoperRegel, gerechtSmaak } from './gerechten.js'; // #1671: elk gerecht klinkt anders, de verkoper raadt iets aan
import { hourOfWorld } from './nightjobs.js';
import { districtAt } from './districtat.js'; // #1671: de wijk van een winkel (plekkleding.js)
import { wantedClearCooldownLeft, markWantedCleared } from './heatcooldown.js'; // #838: spuiterij-cooldown
import { munitieWinst, munitiePrijs, gunResale, vestResale } from './ammorules.js'; // een bijna vol magazijn kost evenredig

export { SHOP_USE_RADIUS } from './shopentry.js';
const OUTFIT_WANTED_COOLDOWN = 60;
export const REDELIVERY_FEE = 10;


// Rotor Roelf, the one helicopter dealer: on Groningen Airport Eelde, by the
// Machlaan (the kiosk faces the road, the platform with the H behind it).
const HELI_DEALER = { x: 1764.51, y: 9959.94, road: [1759.1, 9967.18], pad: { x: 1774.82, y: 9945.78, r: 6 }, street: 'Machlaan', wijk: 'Eelde' };
// G47 (owner's decision 11-12): the rare guns are sold in two places only, measured on the province tiles like the heli dealer
// (scripts/wapens_g47_test.mjs checks them against the built world). The jachtwinkel stands at a farmyard on the Eenrumerweg at
// the edge of Baflo, its sign on two posts toward the road and a hunting stand in the yard; the garagebox is one box in the
// garage court behind the Beukenlaan in Selwerd, its door rolled half up, the sign on the box's front.
export const RARE_GUN_SHOPS = [
  { type: 'jacht', x: -3976, y: -15988, road: [-3977.4, -15982.1], street: 'Eenrumerweg', wijk: 'Baflo', hoogzit: { x: -3970.7, y: -15988.8 } },
  { type: 'garagebox', x: -749.69, y: -1822.67, face: { x: -749.11, y: -1820.97, nx: -0.322, ny: -0.947, h: 2.48, w: 2.88 }, street: 'Beukenlaan', wijk: 'Selwerd' },
];

// Jetties for boat rental: a kade street next to open water.
const BOAT_JETTIES = ['Hoge der A', 'Oosterkade', 'Noorderhaven', 'Eendrachtskade', 'Winschoterkade'];

const PAD_DECK = 0.12;
const STREAM_IN = 170;
const STREAM_OUT = 220;
const BUILDS_PER_TICK = 2;
const WORKSHOP_RADIUS = 9;
const WERF_RADIUS = 30;
const SELL_RADIUS = 25;

// --- stock ------------------------------------------------------------------

// shop: where it is sold (weapons.js weaponShop; Pang & Zo unless the jachtwinkel or the garagebox). The rare guns cost what a car
// costs (G47): a find, not a start.
export const WEAPON_STOCK = [
  { key: 'pistol', label: 'Pistool "Klapperman"', desc: 'Betrouwbaar, handzaam, luid genoeg', gun: 120, ammoPrice: 25, ammo: 36, cap: 250 },
  { key: 'uzi', label: 'Machinepistool "Ratelaar"', desc: 'Veel lood, weinig precisie', gun: 300, ammoPrice: 40, ammo: 90, cap: 600 },
  { key: 'shotgun', label: 'Hagelgeweer "Boerenbuks"', desc: 'Van de boer uit Ten Boer. Dichtbij: weg is weg', gun: 400, ammoPrice: 35, ammo: 12, cap: 80 },
  { key: 'jachtgeweer', label: 'Jachtgeweer "Hogelandse Havik"', desc: 'Met kijker: houd {RMB} vast. Van ver, één keer raak', gun: 650, ammoPrice: 40, ammo: 10, cap: 60 },
  { key: 'waterpistool', label: 'Waterpistool "Spetter"', desc: 'Doet geen pijn en toch wil niemand nat worden. Blust ook een brandende bak', gun: 25, ammoPrice: 5, ammo: 150, cap: 600, unit: 'water' },
  { key: 'carbidbus', label: 'Carbidbus "Knalbus"', desc: 'Melkbus met carbid, zoals op het Hogeland met de carbidschietwedstrijd. Gooien, of bukken en neerzetten', gun: 90, ammoPrice: 30, ammo: 3, cap: 15, unit: 'bussen' },
  { key: 'vuurwerk', label: 'Vuurwerkpijlen "Sterrenregen"', desc: 'Het hele jaar feest. De buren zijn het er niet mee eens', gun: 60, ammoPrice: 25, ammo: 6, cap: 40, unit: 'pijlen' },
  { key: 'knuppel', label: 'Honkbalknuppel "Stadjer Slugger"', desc: 'Essenhout. Zwaai, tok, klaar', gun: 60, melee: true },
  { key: 'hockeystick', label: 'Hockeystick "Helpman"', desc: 'Veel zwaaien, weinig raak. Sportief bedoeld', gun: 45, melee: true },
  { key: 'bezem', label: 'Bezem "Zaterdagochtend"', desc: 'Stoep vegen en verveeld kijken. Doet weinig pijn, duwt lekker', gun: 15, melee: true },
  { key: 'fietspomp', label: 'Fietspomp "Tegenwind"', desc: 'Snel en venijnig. Elke Stadjer heeft er een', gun: 20, melee: true },
  { key: 'klomp', label: 'Klomp "Friese Wink"', desc: 'Meegenomen van over de grens. Hard hout, harde les', gun: 25, melee: true },
  { key: 'polsstok', label: 'Polsstok "Fierljepper"', desc: 'Lang en traag, maar je houdt ze op drie meter', gun: 90, melee: true },
  // G47 (besluiten eigenaar 11-12)
  { key: 'frituurschep', label: 'Frituurschep "Vette Klets"', desc: 'Van achter de toonbank meegenomen. Klinkt als een pan, ruikt naar friet', gun: 35, melee: true },
  { key: 'dubbelloops', label: 'Dubbelloops "Ganzenschrik"', desc: 'Twee lopen, twee schoten, dan even openbreken en herladen', gun: 900, ammoPrice: 40, ammo: 10, cap: 60 },
  { key: 'revolver', label: 'Revolver "Zesschot"', desc: 'Zes kamers, één mening. Traag, maar elke kogel telt', gun: 1100, ammoPrice: 45, ammo: 18, cap: 120 },
  { key: 'karabijn', label: 'Karabijn "Stormram"', desc: 'Automatisch geweer uit een kofferbak. Ver, snel en heel erg luid', gun: 2400, ammoPrice: 90, ammo: 60, cap: 360 },
  { key: 'mitrailleur', label: 'Mitrailleur "Stoomhamer"', desc: 'Honderd patronen per band. De hele buurt weet dat je er bent', gun: 4200, ammoPrice: 160, ammo: 150, cap: 600 },
];
// The chain that sells a weapon's rounds, for the hints (spullen.js, combat.js): "Munitie koop je bij Box 13".
export const weaponShopChain = (key) => (SHOP_TYPES[weaponShop(key)] || SHOP_TYPES.wapens).chain;

export const OUTFITS = {
  tammo: [
    { id: 'stadjer', label: 'Stadjer classic', desc: 'Het vertrouwde jack en de oranje pet', price: 40, shirt: 0x3f6ea8, pants: 0x2f3b52, cap: 0xc8621e, shoes: 0xd8d4cc },
    { id: 'groenwit', label: 'Groen-wit tot in de kist', desc: 'Voor op de tribune en daarbuiten', price: 120, shirt: 0x1e9e56, pants: 0xe8e6e0, cap: 0x1e9e56, shoes: 0xe8e6e0 },
    { id: 'boer', label: 'Boer op zundag', desc: 'Olijfgroen en bruin, klaar voor het Hogeland', price: 80, shirt: 0x5b6b3a, pants: 0x4a3a2a, cap: 0x2e4a34, shoes: 0x3b2a1e },
    { id: 'keuning', label: 'Keuningsdag', desc: 'Oranje boven, ook buiten april', price: 90, shirt: 0xe0701e, pants: 0x2f3b52, cap: 0xe0701e, shoes: 0xd8d4cc },
    { id: 'corps', label: 'Corpsbal', desc: 'Navy colbert, chino, pet van pappie', price: 160, shirt: 0x1f2a4a, pants: 0xb8a27a, cap: 0x7a1f1f, shoes: 0x3b2a1e },
    { id: 'incognito', label: 'Zwart incognito', desc: 'Onopvallend: de politie raakt je sneller kwijt', price: 150, shirt: 0x1c1c1e, pants: 0x19191b, cap: 0x232326, shoes: 0x1e1e1e, stealth: 2 },
  ],
  anita: [
    { id: 'classic', label: 'Rode jas classic', desc: 'Haar eigen, vertrouwde jas', price: 40, shirt: 0x9e3027, pants: 0x26262a, shoes: 0x2a1d14 },
    { id: 'groenwit', label: 'Groen-wit tot in de kist', desc: 'Voor op de tribune en daarbuiten', price: 120, shirt: 0x1e9e56, pants: 0xe8e6e0, shoes: 0xe8e6e0 },
    { id: 'noorderzon', label: 'Noorderzon', desc: 'Mosterdgele jas, festivalproof', price: 90, shirt: 0xc9a227, pants: 0x3a4d6e, shoes: 0x5a3d26 },
    { id: 'pastel', label: 'Lente op de Vismarkt', desc: 'Zacht roze met crème', price: 100, shirt: 0xc98fa8, pants: 0xe3ddd0, shoes: 0xd8d4cc },
    { id: 'wadloper', label: 'Wadloper', desc: 'Zeeblauw en laarzen, klaar voor Pieterburen', price: 80, shirt: 0x2f5c8a, pants: 0x3b4a3a, shoes: 0x2a1d14 },
    { id: 'incognito', label: 'Zwart incognito', desc: 'Onopvallend: de politie raakt je sneller kwijt', price: 150, shirt: 0x1c1c1e, pants: 0x19191b, shoes: 0x1e1e1e, stealth: 2 },
  ],
};
const DEFAULT_OUTFIT = { tammo: 'stadjer', anita: 'classic' };



const missionDone = (id) => isMissionCompleted(missionIndexById(id));

// text: the condition in the garage and the shop; ok(): met in this save.
export const VEHICLE_UNLOCKS = {
  pinautomaat: { text: 'Klaar missie "Even pinnen"', ok: () => missionDone('pinautomaat') },
  fatbike: { text: 'Klaar missie "Fatbike-terreur": de buurtzorg bedankt je', ok: () => missionDone('fatbike') },
  vetgekaapt: { text: 'Klaar missie "Al het vet van Grunn"', ok: () => missionDone('vetgekaapt') },
  // 29-11: de ringwegmissie is gepensioneerd en werd nooit meer gehaald; de limo komt nu uit De colonne (M23). Wie de oude missie al won, houdt hem.
  ringweg: { text: 'Klaar missie "De colonne": Jelles limo is van jou', ok: () => missionDone('colonne') || missionDone('ringweg') },
  // world.postgame (postgame.js): the story's ending was played, also after skipping the finale
  ontzet: { text: 'Speel het verhaal uit: Gronings Ontzet', ok: () => missionDone('ontzet') || !!(worldRef && worldRef.postgame) },
  buschauffeur: { text: 'Haal niveau 2 als buschauffeur (lijn 3)', ok: () => jobLevel('bus') >= 2 },
  ontsnapt: { text: 'Prestatie "Foetsie": raak de politie kwijt na vijf sterren', ok: () => achievedThisSave('ontsnapt_5') },
  vijfsterren: { text: 'Prestatie "Heel Grunn zoekt je": haal vijf sterren', ok: () => achievedThisSave('ster_5') },
};

// Prestaties zijn van het profiel, het vrijspelen van een voertuig is van deze save (unlockbase.js): bij een nieuw spel is de
// basislijn wat het profiel al had, een geladen save neemt zijn eigen lijst mee (een oude save zonder lijst houdt wat hij had).
const ACH_UNLOCK_IDS = ['ontsnapt_5', 'ster_5'];
function achievedThisSave(id) {
  if (!state.unlockBase) state.unlockBase = baselineNow(ACH_UNLOCK_IDS, isUnlocked);
  return earnedThisSave(id, isUnlocked, state.unlockBase);
}

export function unlockMet(spec) {
  const u = spec && spec.unlock && VEHICLE_UNLOCKS[spec.unlock];
  try { return !!(u && u.ok()); } catch (e) { return false; }
}

export const PAINTS = [
  { id: 'rood', label: 'Brandweerrood', color: '#a11f1f' },
  { id: 'groen', label: 'Stadjersgroen', color: '#1e9e56' },
  { id: 'zwart', label: 'Nachtzwart', color: '#1b1c1f' },
  { id: 'wit', label: 'Kwarkwit', color: '#e8e6e0' },
  { id: 'geel', label: 'Koolzaadgeel', color: '#d9b21b' },
  { id: 'oranje', label: 'Oranje', color: '#d8641c' },
  { id: 'blauw', label: 'Reitdiepblauw', color: '#2e5f9e' },
  { id: 'paars', label: 'Paars-pimp', color: '#6a2e8a' },
  // G38: drie lakken die je alleen met verzamelen krijgt (collectrewards.js REWARD_PAINTS); tot dan staan ze dicht met waar je ze vindt
  ...REWARD_PAINTS.map((p) => ({ ...p, reward: true })),
];
// S1 (#1475): de lak kost €60 plus €40 per ster (economy.js paintCost) en kan niet zolang de politie je ziet

// mult: factors on the vehicle model; once per vehicle
export const BIKE_UPGRADES = [
  { id: 'banden', label: 'Racebanden', desc: 'Dunner, harder, rapper: +15% topsnelheid', price: 40, mult: { maxSpeed: 1.15 } },
  { id: 'versnelling', label: 'Zeven versnellingen', desc: 'Sneller op gang bij het stoplicht', price: 30, mult: { accel: 1.3 } },
  { id: 'motor', label: 'Opgevoerde accu', desc: 'Stiekem e-motortje erin: hard en stil', price: 150, mult: { maxSpeed: 1.35, accel: 1.4 } },
];
// Boats at the Bootje Huren werf (stop beside the jetty and press R). Paddled
// boats get lighter paddles; a sailing boat has no motor to tune.
export const BOAT_UPGRADES = [
  { id: 'motor', label: 'Opgevoerde buitenboordmotor', desc: 'Meer pk achterop: +15% top, +20% trekkracht', price: 350, mult: { maxSpeed: 1.15, accel: 1.2 } },
  { id: 'schroef', label: 'Raceschroef "Kolkje"', desc: 'De kade trilt mee: +25% top, +30% trekkracht', price: 850, mult: { maxSpeed: 1.25, accel: 1.3 } },
  { id: 'roer', label: 'Groot roer', desc: 'Scherper om de bocht, ook in de smalle grachten', price: 180, mult: { turnRate: 1.2 } },
  { id: 'keerkoppeling', label: 'Snelle keerkoppeling', desc: 'Volle kracht achteruit: veel eerder stil', price: 140, mult: { brake: 1.4 } },
];
// Zeilboten hebben geen motor: de top komt uit de wind, maar sturen en optrekken zijn te verbeteren.
export const SAIL_UPGRADES = [
  { id: 'roer', label: 'Diep roer', desc: 'Scherper door de wind en de smalle grachten', price: 180, mult: { turnRate: 1.2 } },
  { id: 'lier', label: 'Zeillier "Snelle Jan"', desc: 'Zeil sneller aangehaald: eerder op snelheid', price: 240, mult: { accel: 1.3 } },
];
export const PADDLE_UPGRADES = [
  { id: 'peddels', label: 'Carbon peddels', desc: 'Licht als een veertje: +20% top, +25% trekkracht', price: 60, mult: { maxSpeed: 1.2, accel: 1.25 } },
];
const PADDLED = new Set(['kano', 'kajak', 'waterfiets', 'sup', 'skiff']);
const isSailBoat = (v) => !!(v && v.isBoat && v.model && (v.model.sail || v.model.zeil));
function upgradeListFor(v) {
  if (v && v.isBoat) return isSailBoat(v) ? SAIL_UPGRADES : PADDLED.has(v.model.kind) ? PADDLE_UPGRADES : BOAT_UPGRADES;
  return isTwoWheeler(v) ? (isMotorised(v.model) ? MOTO_UPGRADES : BIKE_UPGRADES) : CAR_UPGRADES;
}
export function upgradeListForStock(spec) {
  if (spec.kind === 'boat') return spec.model && (spec.model.sail || spec.model.zeil) ? SAIL_UPGRADES : PADDLED.has(spec.model && spec.model.kind) ? PADDLE_UPGRADES : BOAT_UPGRADES;
  return spec.kind === 'car' || spec.kind === 'heli' ? CAR_UPGRADES : isMotorised(spec.model) ? MOTO_UPGRADES : BIKE_UPGRADES;
}

// Motorbikes and the geared moped. On the moped the exhaust lifts it past the legal 45 km/h: the police notice.
export const MOTO_UPGRADES = [
  { id: 'uitlaat', label: 'Sportuitlaat', desc: 'Harder en rapper: +10% top, +15% trekkracht. Een brommer boven de 45 km/u is illegaal', price: 560, mult: { maxSpeed: 1.1, accel: 1.15 } },
  { id: 'schijven', label: 'Grote remschijven', desc: 'Stopt waar je wil: +30% remkracht', price: 280, mult: { brake: 1.3 } },
  { id: 'plakbanden', label: 'Plakkende banden', desc: 'Scherper door de bocht', price: 300, mult: { turnRate: 1.15 } },
];

// G38 (besluit eigenaar 11-12): opvoeren is iets om voor te sparen (eerst 1.585 euro voor alles, nu 4.755); motor en turbo zijn de motor van de tuning
export const CAR_UPGRADES = [
  { id: 'motor', label: 'Opgevoerde motor', desc: 'Chip erin, filter eruit: +12% top, +20% trekkracht', price: 900, mult: { maxSpeed: 1.12, accel: 1.2 } },
  { id: 'remmen', label: 'Sportremmen', desc: 'Staat stil voor je het weet', price: 450, mult: { brake: 1.35 } },
  { id: 'grip', label: 'Brede banden', desc: 'Scherper door de bocht', price: 525, mult: { turnRate: 1.15 } },
  { id: 'turbo', label: 'Turbo "Tinus"', desc: 'Pssssjoew! +22% top, +35% trekkracht', price: 2100, mult: { maxSpeed: 1.22, accel: 1.35 } },
  { id: 'sperdiff', label: 'Sperdifferentieel', desc: 'Houdt beide achterwielen bij de les: een slip blijft veel langer staan', price: 780, mult: {} },
];

const SUPER_ITEMS = [
  ['krentenbol', 'Krentenbol', 'Zak van zes, eentje meteen op', 1, 3],
  ['koffie', 'Koude bak koffie', 'Uit het koelvak, met een rietje', 2, 6],
  ['drop', 'Zak drop', 'Zoute, natuurlijk', 2, 5],
  ['energie', 'Energiedrankje "Grunn Bull"', 'Hart op hol, benen weer vol', 3, 12],
  ['ehbo', 'EHBO-doos', 'Pleisters, verband en paracetamol', 25, 45],
];
const SNACK_ITEMS = [
  ['kroket', 'Kroket', 'Uit de muur of vers', 3, 8],
  ['frikandel', 'Frikandel speciaal', 'Mayo, curry, uitjes', 3, 9],
  ['eierbal', 'Eierbal', 'De Grunneger specialiteit', 4, 12],
  ['oorlog', 'Patatje oorlog', 'Mayo, satésaus en uitjes', 4, 13],
  ['kapsalon', 'Kapsalon', 'Friet, shoarma, kaas, sla. Hou je vast', 8, 30],
];

// pawn shop prices for a vehicle the player drove there (economy.js; S1: at most PAWN_PER_DAY a speldag)
const RESALE = PAWN_RESALE;

// --- state --------------------------------------------------------------------

let shops = [];
const state = {
  // outfits and the wardrobe live in clothing.js (epic Kleding); the story's temporary outfit too (setStoryOutfit)
  vehicles: [], // one per stock key: { key, spec, color, upgrades, v, x, y, angle, lost }
  heroColor: null,
  heroUpgrades: [],
  rental: null,
  lastStealthAt: -Infinity,
  stamps: 0, // spaarkaart at Rook & Geluk
  unlockBase: null, // prestaties die het profiel al had bij het begin van deze save (unlockbase.js); null = nog niet bepaald
};
let baseLook = null;
let idSeq = 0;
let worldRef = null;

const snapshot = (a) => ({ shirt: a.shirt, pants: a.pants, shoes: a.shoes, hair: a.hair, hairStyle: a.hairStyle, cap: a.cap });

// --- placement ---------------------------------------------------------------

const WALK_ROAD = (r) => r.type !== 'footway' && r.type !== 'cycleway' && r.type !== 'path' && r.type !== 'steps' && r.type !== 'service' && r.type !== 'track';

function nearestStreetPoint(map, x, y, r = 60) {
  return nearestOnRoads(map, x, y, r, WALK_ROAD);
}

function containingBuilding(map, x, y) {
  return map.buildingsNear(x, y, 1).find((b) => {
    const [x0, y0, x1, y1] = b.bounds;
    return x >= x0 && x <= x1 && y >= y0 && y <= y1 && pointInPolygon(x, y, b.pts);
  }) || null;
}

// The wall of `b` (or of the nearest building) that faces street point (sx, sy).
function facadeToward(map, b, sx, sy) {
  let best = null;
  for (const bb of b ? [b] : map.buildingsNear(sx, sy, 25)) {
    const pts = bb.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const cp = closestPointOnSegment(sx, sy, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (!best || cp.dist2 < best.d2) best = { d2: cp.dist2, x: cp.x, y: cp.y, b: bb, ax: pts[i][0], ay: pts[i][1], bx: pts[i + 1][0], by: pts[i + 1][1] };
    }
  }
  if (!best || best.d2 < 0.01 || best.d2 > 40 * 40) return null;
  let nx = -(best.by - best.ay), ny = best.bx - best.ax;
  const l = Math.hypot(nx, ny) || 1;
  nx /= l; ny /= l;
  if (nx * (sx - best.x) + ny * (sy - best.y) < 0) { nx = -nx; ny = -ny; }
  const el = Math.hypot(best.bx - best.ax, best.by - best.ay) || 1;
  return { x: best.x, y: best.y, nx, ny, tx: (best.bx - best.ax) / el, ty: (best.by - best.ay) / el, h: Math.max(2.4, (best.b.h || 3) * 3.1) };
}

function doorClear(x, y, horeca, taken) {
  return !horeca.some((h) => dist(h.x, h.y, x, y) < 4.5) && !taken.some((t) => dist(t.x, t.y, x, y) < 5);
}

// A shop mapped inside its building gets the wall nearest the POI (its own
// frontage, also in malls where that is an inner passage); one mapped on the
// pavement gets the nearest wall facing it.
function facadeForPoi(map, poi) {
  const b = containingBuilding(map, poi.x, poi.y);
  if (!b) return facadeToward(map, null, poi.x, poi.y);
  const f = facadeToward(map, b, poi.x, poi.y);
  if (!f) return null;
  f.nx = -f.nx; f.ny = -f.ny;
  return f;
}

function placeAtPoi(map, poi, horeca, taken) {
  const st = nearestStreetPoint(map, poi.x, poi.y, 80);
  const f0 = facadeForPoi(map, poi);
  if (!f0) return kioskAt(map, poi, st, horeca, taken);
  for (const off of [0, 4, -4, 8, -8]) {
    const f = { ...f0, x: f0.x + f0.tx * off, y: f0.y + f0.ty * off };
    const [dx, dy] = map.escapeBuilding(f.x + f.nx * 1.3, f.y + f.ny * 1.3, 0.8);
    // a door onto a closed-off courtyard is no door
    if (isInWater(map, dx, dy) || !doorClear(dx, dy, horeca, taken) || !map.canWalkOut(dx, dy, 30)) continue;
    return { x: dx, y: dy, face: f, street: (st && st.road.name) || '' };
  }
  return null;
}

// No wall to hang the sign on: a free-standing sign on posts, facing the street.
function kioskAt(map, poi, st, horeca, taken) {
  if (!st) return null;
  const [x, y] = map.escapeBuilding(poi.x, poi.y, 0.8);
  if (isInWater(map, x, y) || !doorClear(x, y, horeca, taken)) return null;
  const d = Math.hypot(st.x - x, st.y - y) || 1;
  return { x, y, kiosk: { nx: (st.x - x) / d, ny: (st.y - y) / d }, street: st.road.name || '' };
}

function placeJetty(map, street, horeca, taken) {
  let best = null;
  for (const road of gridItems(map.roadGrid)) {
    if (road.name !== street) continue;
    for (const [px, py] of road.pts) {
      for (const w of map.waterNear(px, py, 30)) {
        const pts = w.pts;
        for (let i = 0; i < pts.length - 1; i++) {
          const cp = closestPointOnSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
          if (cp.dist2 < 4 || cp.dist2 > 26 * 26) continue;
          if (!best || cp.dist2 < best.d2) best = { d2: cp.dist2, px, py, wx: cp.x, wy: cp.y, w };
        }
      }
    }
  }
  if (!best) return null;
  const d = Math.sqrt(best.d2);
  const ux = (best.wx - best.px) / d, uy = (best.wy - best.py) / d;
  let wx = best.wx + ux * 3.5, wy = best.wy + uy * 3.5;
  if (!pointInPolygon(wx, wy, best.w.pts)) return null;
  const [x, y] = map.escapeBuilding(best.wx - ux * 1.6, best.wy - uy * 1.6, 0.8);
  if (isInWater(map, x, y) || !doorClear(x, y, horeca, taken)) return null;
  // kiosk sign faces the street, away from the water
  return { x, y, water: { x: wx, y: wy, angle: Math.atan2(-ux, uy) }, kiosk: { nx: -ux, ny: -uy }, street };
}

// Out in the Ommelanden: branches at the real shops of the matching kind
// (facilities.js), one per type per village, the sign on the real
// building's street side; named after the village like the city's after
// the wijk. The city keeps its own picks (meta.shops, add_shops.py).
const COUNTRY_SHOPS = {
  super: ['supermarket', 'convenience'], snack: ['snack'], kapper: ['hairdresser', 'beauty'], kleding: ['clothes', 'shoes'],
  fietsenmaker: ['craft_bicycle', 'bicycle'], fietsen: ['bicycle'], tabak: ['tobacco', 'newsagent', 'kiosk'],
  auto: ['car'], tuning: ['car_parts', 'tyres'], pand: ['pawnbroker', 'second_hand'], wapens: ['outdoor'],
};
const COUNTRY_SPACING = 900;
// the real places of shopplaces.json (#175): more of them per village, each with its invented name
const SP_SPACING = 160;
const SP_PER_PLACE = 3;
// every kind whose real facilities get a shop door (main.js loads their tiles first)
export const COUNTRY_SHOP_KINDS = [...new Set(Object.values(COUNTRY_SHOPS).flat())];

export function placeCountryShops(map, horeca = [], taken = []) {
  const out = [];
  const used = new Set();
  for (const [type, kinds] of Object.entries(COUNTRY_SHOPS)) {
    const mine = [];
    // (the facilities whose tiles are in while this runs: facilities.js DOOR_BOX)
    const cands = countryFacilities(kinds).filter((f) => !used.has(f))
      .sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || a.x - b.x || a.y - b.y);
    for (const f of cands) {
      if (f.sp ? mine.some((q) => dist(q.x, q.y, f.x, f.y) < SP_SPACING) || mine.filter((q) => q.wijk === f.place).length >= SP_PER_PLACE
        : mine.some((q) => dist(q.x, q.y, f.x, f.y) < COUNTRY_SPACING) || mine.some((q) => q.wijk === f.place)) continue;
      const p = countryDoor(map, f.x, f.y, (x, y) => doorClear(x, y, horeca, [...taken, ...out]));
      const wijk = f.place || (p && p.street);
      if (!p || !wijk) continue;
      used.add(f);
      const shop = { ...p, type, wijk, street: p.street || f.street, country: true };
      if (f.sp) { shop.fixedName = f.own; shop.building = f.bid; }
      mine.push(shop);
      out.push(shop);
    }
  }
  return out;
}

function nameBranches(list) {
  const byType = {};
  for (const s of list) (byType[s.type] = byType[s.type] || []).push(s);
  for (const [type, branches] of Object.entries(byType)) {
    const count = {};
    for (const b of branches) count[b.wijk] = (count[b.wijk] || 0) + 1;
    const used = new Set();
    branches.forEach((b, i) => {
      let suffix = b.wijk && count[b.wijk] === 1 ? b.wijk : b.street || b.wijk || String(i + 1);
      if (used.has(suffix)) suffix = `${suffix} ${i + 1}`;
      used.add(suffix);
      b.id = type + '-' + i;
      b.suffix = suffix;
      b.name = b.fixedName || `${SHOP_TYPES[type].chain} ${suffix}`;
      b.tagline = SHOP_TYPES[type].tagline;
    });
  }
  assignShopIds(list); // #1184: stabiel id uit de plek naast het oude type-index (b.id blijft ongewijzigd)
}

function wijkAt(map, x, y) {
  let best = '', bd = Infinity;
  for (const h of map.meta.neighbourhoodPoints || []) {
    const d = (h.x - x) ** 2 + (h.y - y) ** 2;
    if (d < bd) { bd = d; best = h.name; }
  }
  return best;
}

export function initShops(world) {
  worldRef = world;
  state.unlockBase = null; // een nieuw spel bepaalt zijn basislijn bij de eerste vraag; een save overschrijft hem in applyShopSave
  world.cycleOutfit = (dir) => cycleOutfit(world, dir); // the 6 key (player.js)
  setLokaalPersonage(() => currentChar(world)); // karaktermaker: de uiterlijk-code die coopnet.js meestuurt hoort bij dit personage
  setLocalCharProvider(() => currentChar(world)); // coopnet.js stuurt de kleding van dit personage mee bij het meedoen
  if (offKit) offKit();
  offKit = onKitChange(() => applyLooks()); // het clubtenue (footballkit.js) komt over je outfit en gaat net zo naar de figuren en naar de anderen
  initShopUi(world);
  baseLook = { tammo: snapshot(TAMMO_APPEARANCE), anita: snapshot(ANITA_APPEARANCE) };
  const map = world.map;
  const horeca = getHorecaForRender();
  const placed = [];
  for (const poi of poiLayerPlaces(map, 'shops')) {
    if (!SHOP_TYPES[poi.t]) continue;
    const p = placeAtPoi(map, poi, horeca, placed);
    if (p) placed.push({ ...p, type: poi.t, wijk: poi.wijk || wijkAt(map, p.x, p.y), street: p.street || poi.street });
  }
  for (const street of BOAT_JETTIES) {
    const p = placeJetty(map, street, horeca, placed);
    if (p && !placed.some((q) => q.type === 'boot' && dist(q.x, q.y, p.x, p.y) < 150)) placed.push({ ...p, type: 'boot', wijk: street });
  }
  // de verhuursteigers zijn kades voor boatspots.js (een boot hoort daar)
  voegAnkersToe(placed.filter((q) => q.type === 'boot' && q.water).map((q) => ({ x: q.water.x, y: q.water.y, soort: 'verhuursteiger' })));
  // #524: het pand van het woonwarenhuis (Bouwpakhuis) vraag je op rond het landmark uit de meta (de kaart
  // heeft dat punt en het gebouw bevat het), niet door de hele gebouwenlijst. Een wereld van voor de
  // hernoeming (#1483) heeft nog de oude sleutel op het gebouw: isWoonwarenhuis kent beide.
  const eikeaLm = ((map.meta && map.meta.landmarks) || []).find((l) => isWoonwarenhuis(l.name));
  const eikea = eikeaLm && typeof map.buildingsNear === 'function'
    ? (map.buildingsNear(eikeaLm.x, eikeaLm.y, 2).find((b) => isWoonwarenhuis(b.landmark)) || null)
    : null;
  if (eikea) {
    const cx = eikea.pts.reduce((a, q) => a + q[0], 0) / eikea.pts.length, cy = eikea.pts.reduce((a, q) => a + q[1], 0) / eikea.pts.length;
    const p = placeAtPoi(map, { x: cx, y: cy }, horeca, placed);
    if (p) placed.push({ ...p, type: 'eikea', wijk: 'Sontweg', street: p.street || 'Sontweg' });
  }
  for (const s of placed) {
    // a door can stand in a building of the tiles (past the city's data, or where an overlay tile fills its gaps): step out of it
    if (s.country) continue;
    const o = clearOfBuildings(map, s.x, s.y, (x, y) => !isInWater(map, x, y) && !map.buildingsNear(x, y, 1).some((b) => pointInPolygon(x, y, b.pts)));
    if (o) { s.x = o.x; s.y = o.y; }
  }
  // G47: the jachtwinkel and the garagebox, before the heli dealer (who stays last)
  for (const r of RARE_GUN_SHOPS) {
    const s = { x: r.x, y: r.y, type: r.type, wijk: r.wijk, street: r.street, rare: true };
    if (r.face) s.face = { ...r.face };
    else { const n = Math.hypot(r.road[0] - r.x, r.road[1] - r.y) || 1; s.kiosk = { nx: (r.road[0] - r.x) / n, ny: (r.road[1] - r.y) / n }; }
    if (r.hoogzit) s.hoogzit = { ...r.hoogzit };
    placed.push(s);
  }
  const hd = HELI_DEALER;
  const hn = Math.hypot(hd.road[0] - hd.x, hd.road[1] - hd.y) || 1;
  placed.push({ x: hd.x, y: hd.y, type: 'heli', wijk: hd.wijk, street: hd.street, kiosk: { nx: (hd.road[0] - hd.x) / hn, ny: (hd.road[1] - hd.y) / hn }, pad: { ...hd.pad, angle: Math.atan2(hd.road[1] - hd.y, hd.road[0] - hd.x) + Math.PI / 2 } });
  nameBranches(placed);
  for (const s of placed) if (s.type === 'eikea') s.name = WOONWARENHUIS;
  for (const s of placed) {
    if (s.type !== 'heli') continue;
    s.name = 'Rotor Roelf Eelde';
    registerHelipad({ id: 'eelde', x: s.pad.x, y: s.pad.y, r: s.pad.r, z: PAD_DECK, name: s.name, exit: true, label: 'Rotor Roelf · {E} uitstappen' });
  }
  shops = placed;
  declutterCache.clear();
}

// The real shops out in the Ommelanden, a door on open ground on the tiles
// round them (in while this runs; main.js): added after the city's, named like them.
export function initCountryShops(world) {
  const country = placeCountryShops(world.map, getHorecaForRender(), shops);
  if (!country.length) return;
  // the heli dealer stays last
  const i = shops.findIndex((s) => s.type === 'heli');
  const all = i < 0 ? shops.concat(country) : [...shops.slice(0, i), ...country, ...shops.slice(i)];
  nameBranches(all);
  for (const s of all) if (s.type === 'eikea') s.name = WOONWARENHUIS;
  for (const s of all) if (s.type === 'heli') s.name = 'Rotor Roelf Eelde';
  shops = all;
  declutterCache.clear();
}

export function getShopsForRender() {
  return shops;
}

// The city's shops near the edge of its data stand where the city's own map put
// them; a building of the tiles round that edge (an overlay tile) can stand there
// too. Once those tiles are in (ommelandfun.js prepareOmmeland) the door steps out of it.
export async function prepareShopDoors(map) {
  const near = shops.filter((s) => !s.country && s.type !== 'heli' && edgeDistance(s.x, s.y) > -500);
  if (!near.length) return;
  await withTiles(map, near.map((s) => [s.x, s.y]), () => {
    for (const s of near) {
      const o = clearOfBuildings(map, s.x, s.y, (x, y) => !isInWater(map, x, y) && !map.buildingsNear(x, y, 1).some((b) => pointInPolygon(x, y, b.pts)));
      if (o) { s.x = o.x; s.y = o.y; }
    }
  }, { radius: 60, token: 'shopdoors' });
  declutterCache.clear();
}

// One icon per type per grid cell, for the minimap and zoomed-out map.
const declutterCache = new Map();
export function getShopsDecluttered(cellM) {
  cellM = 2 ** Math.round(Math.log2(Math.max(0.5, cellM)));
  const key = cellM;
  let out = declutterCache.get(key);
  if (out) return out;
  const seen = new Set();
  out = [];
  for (const s of shops) {
    const k = s.type + ':' + Math.floor(s.x / cellM) + ',' + Math.floor(s.y / cellM);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  declutterCache.set(key, out);
  return out;
}

export function getOwnedVehiclesForRender() {
  return state.vehicles.filter((o) => o.v && !o.v.wrecked).map((o) => ({ v: o.v, label: o.spec.label }));
}

// The bought collection (ownedvehicles.js builds the garage/phone views on it).
// Samen spelen: een voertuig dat een gast verdient of bouwt gaat in zijn eigen collectie (bezorgen kan daarna zoals bij elk eigen voertuig)
export function addOwnedStock(key, color) {
  const spec = VEHICLE_STOCK[key];
  if (!spec || state.vehicles.some((o) => o.key === key)) return false;
  state.vehicles.push({ key, spec, color: color || spec.color, upgrades: [], v: null, lost: false });
  return true;
}

export function getOwnedEntries() {
  return state.vehicles;
}

// Every car you own, with its top speed (m/s) after upgrades: the Escapade first.
export function ownedCarTops() {
  const top = (m, ups) => (ups || []).reduce((t, id) => t * ((CAR_UPGRADES.find((u) => u.id === id) || { mult: {} }).mult.maxSpeed || 1), m.maxSpeed);
  const out = [{ hero: true, label: 'Escapade', name: HERO_CAR_MODEL.name, top: top(HERO_CAR_MODEL, state.heroUpgrades) }];
  for (const o of state.vehicles) if (o.spec.kind === 'car') out.push({ label: o.spec.label, name: o.spec.model.name, top: top(o.spec.model, o.upgrades) });
  return out;
}

export function getHeroLook() {
  return { color: state.heroColor, upgrades: [...state.heroUpgrades] };
}

// Puts owned entry o in the world at (x, y, angle): the old instance goes first,
// so there is never more than one of it.
export function spawnOwnedEntry(world, o, x, y, angle) {
  if (o.v && o.v.driver === 'player') return null;
  if (o.v) removeFromWorld(world, o.v);
  const v = spawnOwned(world, o, x, y, angle);
  if (!v) return null;
  if (!v.isHeli) v.z = world.map.spawnZ ? world.map.spawnZ(x, y) : 0;
  o.v = v;
  o.lost = false;
  return v;
}

// A vehicle from the stock that is not in the collection (cheats.js
// Showroom): not saved, never theft. Same placement rules as spawnOwnedEntry.
export function spawnStockVehicle(world, key, x, y, angle) {
  const spec = VEHICLE_STOCK[key];
  if (!spec) return null;
  const v = spawnOwned(world, { key, spec, color: spec.color, upgrades: [] }, x, y, angle);
  if (!v) return null;
  if (!v.isHeli) v.z = world.map.spawnZ ? world.map.spawnZ(x, y) : 0;
  return v;
}

// Samen spelen (#449): een eigen voertuig van een gast in de wereld van de host.
// Een kopie met dezelfde kleur, onderdelen en schade. Dat geldt ook voor zijn
// boot (die op het water van de host komt te liggen) en zijn heli. Hij staat niet
// in de collectie van de host en komt dus niet in zijn save; de host ruimt hem op
// als de gast weggaat (coopbezit.js).
export function spawnSharedVehicle(world, { spec, color, upgrades, health, dents, flat, tuning }, x, y, angle) {
  if (!spec) return null;
  const v = spawnOwned(world, { key: null, spec, color: color || spec.color, upgrades: upgrades || [], health, dents, flat }, x, y, angle ?? 0);
  // spawnOwnedBoat bouwt de boot kaal op: de onderdelen en schade van de gast
  // gaan mee, zodat de anderen hetzelfde varen als hij thuis heeft (#428)
  if (v && spec.kind === 'boat') {
    if (upgrades && upgrades.length) { v.upgrades = [...upgrades]; applyUpgrades(v); }
    if (Number.isFinite(health)) v.health = Math.max(5, Math.min(100, health));
    if (Array.isArray(dents) && dents.length) v.dentLog = dents.slice(0, 12);
    if (flat === true) v.flat = true;
  }
  // de onderdelen en het uiterlijk van de gast (epic Autotuning #1155): alleen op de kopie, niet in de opslag van de host
  if (v && tuning) {
    const kind = lookKind(v);
    if (tuning.parts) { const p = sanitizeTuning(tuning.parts, tuningKind(v)); if (Object.keys(p).length) v.tuning = tuningEffects(p); }
    const l = kind && tuning.look ? parseLook(tuning.look, kind) : null;
    if (l && Object.keys(l).length) v.look = l;
  }
  return v;
}

export function replacementFee(o) {
  return Math.max(40, Math.round(o.spec.price * 0.15 / 5) * 5);
}

// QoL (#985): een gekocht voertuig weer kwijt. Weg uit de collectie en uit de wereld; de aanroeper
// (ownedvehicles.js verkoopVoertuig) rekent af. Wie erin zit, blijft: dan geeft het niets terug.
export function removeOwnedEntry(world, key) {
  const i = state.vehicles.findIndex((o) => o.key === key);
  if (i < 0 || (state.vehicles[i].v && state.vehicles[i].v.driver === 'player')) return null;
  const [o] = state.vehicles.splice(i, 1);
  removeFromWorld(world, o.v);
  return o;
}

// --- interaction -------------------------------------------------------------

// Interiors (interiors.js, #1150): a shop whose building has an interior with a counter is bought at in there, not at the marker outside.
let interiorCheck = null;
export function setShopInteriorCheck(fn) { interiorCheck = typeof fn === 'function' ? fn : null; }
// the entry of a walk-in shop (interiors.js shopEntryAt): its door, its counter, whether the room lives and whether you are in it
let entrySource = null;
export function setShopEntrySource(fn) { entrySource = typeof fn === 'function' ? fn : null; }
export function shopEntryOf(s) { try { return entrySource && s ? entrySource(s) || null : null; } catch (e) { return null; } }
// the shop the story sends you to (a purchase it waits on): a wide trigger, at the marker and at the door (shopentry.js)
const isStoryShop = (world, s) => !!(world && world.storyGuide && world.storyGuide.buy && world.storyGuide.shopId === s.id);

// The shop whose prompt stands here, outside (shopentry.js shopReach): the marker, or the door of a walk-in shop; inside a walk-in shop
// the counter sells (interiors.js). Spelbot 23-11, M05: the walk-in Trap & Toeter had no prompt outside, and its door could stay shut.
export function nearestShop(world) {
  const h = hoofdspeler(world);
  if (!shops.length || h.inVehicle || h.swimming) return null;
  const { x, y } = h;
  const box = STORY_SHOP_RADIUS + 20;   // the door of a walk-in shop can stand a few metres from its marker
  let best = null, bestD = Infinity;
  for (const s of shops) {
    if (Math.abs(s.x - x) > box || Math.abs(s.y - y) > box) continue;
    const walkIn = !!(interiorCheck && interiorCheck(s));
    const d = shopReach(x, y, s, walkIn ? shopEntryOf(s) : null, { story: isStoryShop(world, s), walkIn });
    if (d !== null && d < bestD) { best = s; bestD = d; }
  }
  return best;
}

function paintableVehicle(v) {
  return v && !v.isBoat && !v.isHeli && !v.isBus && !v.isPolice && !v.wrecked;
}

function garageForPaint() {
  return null;
}

const isTwoWheeler = (v) => !!(v && (v.isBike || v.isScooter));
const isMotorised = (m) => !!(m && (m.motorbike || m.geared));
const isCar = (v) => paintableVehicle(v) && !v.isBike && !v.isScooter;

// Stopped in the right vehicle at a fietsenmaker / tuning shop.
function workshopFor(world) {
  // Samen spelen (besluit eigenaar 13-12): een gast heeft geen eigen voertuig in deze wereld; hij loopt de werkplaats in en tunet wat in zijn eigen collectie staat
  if (world.coopRole === 'client' && !hoofdspeler(world).inVehicle) {
    for (const s of shops) if ((s.type === 'tuning' || s.type === 'fietsenmaker') && dist(hoofdspeler(world).x, hoofdspeler(world).y, s.x, s.y) < WORKSHOP_RADIUS) return s;
    return null;
  }
  const v = hoofdspeler(world).inVehicle;
  if (!v || Math.abs(v.speed) > 2) return null;
  const type = isTwoWheeler(v) ? 'fietsenmaker' : isCar(v) ? 'tuning' : v.isBoat && !v.wrecked ? 'boot' : null;
  if (!type) return null;
  for (const s of shops) {
    if (s.type !== type) continue;
    // the werf works on boats at the rental jetty
    if (type === 'boot' ? s.water && dist(v.x, v.y, s.water.x, s.water.y) < WERF_RADIUS : dist(v.x, v.y, s.x, s.y) < WORKSHOP_RADIUS) return s;
  }
  return null;
}

function policeWatching(world) {
  return world.wanted > 0 && !!(world.police && world.police.seenRecently);
}
// G47: the garagebox does not open for anyone with stars, seen or not: the man inside wants no police at his door.
export const boxShut = (world, s) => !!s && s.type === 'garagebox' && (world.wanted || 0) > 0;
export const BOX_SHUT = (name) => `${name}: de deur blijft dicht zolang de politie je zoekt`;

// "Voor het verhaal: koop een wapen bij …" when the story route ends at shop s.
function storyHere(world, s) {
  const g = world.storyGuide;
  if (!g || !g.buy || g.shopId !== s.id) return '';
  const t = g.name.replace(/^Eerst: /, '');
  return `Voor het verhaal: ${t.charAt(0).toLowerCase() + t.slice(1)}`;
}

export function shopPrimaryPrompt(world) {
  const g = garageForPaint(world);
  if (g) return { id: 'paint-' + g.x, x: g.x, y: g.y, h: 2.6, key: 'R', label: 'Nieuwe lak', sub: policeWatching(world) ? 'Spuit & Klaar: niet met de politie erbij' : `Spuit & Klaar: kies een kleur, ${euro(paintCost(world.wanted))}`, ring: true };
  const ws = workshopFor(world);
  if (ws) return { id: 'ws-' + ws.id, x: ws.x, y: ws.y, h: 2.75, key: 'R', label: ws.type === 'tuning' ? 'Laten tunen' : ws.type === 'boot' ? 'Boot tunen' : 'Laten sleutelen', sub: storyHere(world, ws) || (ws.type === 'boot' ? `${ws.name}: de werf` : ws.name), ring: true };
  const s0 = nearestShop(world);
  if (!s0) return null;
  const at = shopSpot(s0, interiorCheck && interiorCheck(s0) ? shopEntryOf(s0) : null), s = { ...s0, x: at.x, y: at.y };   // the ring stands at the door of a walk-in shop
  if (world.coopRole === 'client' && !winkelMagVoorGast(s.type)) return { id: 'shop-' + s.id, x: s.x, y: s.y, h: 2.75, key: 'E', label: 'Alleen eigen spel', sub: s.name, ring: true, dim: true }; // samen spelen (#291)
  if (policeWatching(world)) return { id: 'shop-' + s.id, x: s.x, y: s.y, h: 2.75, key: 'E', label: 'Winkelen', sub: `${s.name}: deur op slot, politie op je hielen`, ring: true, dim: true };
  if (boxShut(world, s)) return { id: 'shop-' + s.id, x: s.x, y: s.y, h: 2.75, key: 'E', label: 'Winkelen', sub: BOX_SHUT(s.name), ring: true, dim: true };
  return { id: 'shop-' + s.id, x: s.x, y: s.y, h: 2.75, key: 'E', label: s.type === 'boot' ? 'Bootje huren' : s.type === 'heli' ? 'Helikopters bekijken' : 'Winkelen', sub: storyHere(world, s) || `${s.name}: ${SHOP_TYPES[s.type].label.toLowerCase()}`, ring: true };
}

export function shopSecondaryPrompts(world) {
  if (hoofdspeler(world).inVehicle) return [];
  const { x, y } = hoofdspeler(world);
  const out = [];
  for (const s of shops) {
    if (Math.abs(s.x - x) > 16 || Math.abs(s.y - y) > 16) continue;
    out.push({ id: 'shop2-' + s.id, x: s.x, y: s.y, h: 2.2, label: s.name, sub: SHOP_TYPES[s.type].label, kind: 'place' });
  }
  return out;
}

// Runs before the horeca/player E handlers so E at a shop door opens the
// menu; R in a vehicle at Spuit & Klaar / a workshop opens that menu (E
// there still exits the vehicle).
export function tryShopInteract(world) {
  const { input } = world;
  if (!input || isShopOpen() || isCinematicActive()) return false;
  if (input.wasPressed('r')) {
    const g = garageForPaint(world);
    const ws = g ? null : workshopFor(world);
    if (g || ws) {
      input.consume('r');
      if (ws) { noteerBezoek(world, ws.type); prepareStoryShop(); }
      openShopMenu(world, g ? paintShop(world) : shopMenu(world, ws, ws.type === 'boot'));
      return true;
    }
  }
  if (!(input.wasPressed('e') || input.wasPressed('f'))) return false;
  const s = nearestShop(world);
  if (!s) return false;
  input.consume('e');
  input.consume('f');
  if (world.coopRole === 'client' && !winkelMagVoorGast(s.type)) { world.addMessage(MELDING_WINKEL(s.name), 3.5); return true; } // samen spelen (#291): wapens en voertuigen alleen in je eigen spel
  if (policeWatching(world)) {
    world.addMessage(`${s.name} gooit de deur op slot. Eerst de politie kwijt!`, 3);
    return true;
  }
  if (boxShut(world, s)) { world.addMessage(BOX_SHUT(s.name), 3); return true; }
  noteerBezoek(world, s.type);
  const groet = winkelierGroetNow(shopVisits[s.type]); // #1642: de winkelier kent je (alleen tekst, per speler)
  if (groet) world.addMessage(`${s.name}: ${groet}`, 3.5);
  prepareStoryShop();
  if (world.audioEvents && world.audioEvents.length < 64) world.audioEvents.push({ kind: 'fx', name: 'shop_bell', x: s.x, y: s.y });
  openShopMenu(world, shopMenu(world, s));
  return true;
}

// The counter of a shop's interior (interiors.js, epic Interieurs #1150): the shop of the game that stands in this
// building (its marker lies inside the footprint) and the same menu as at the marker outside.
export function shopInBuilding(b) {
  if (!b || !b.pts || !b.bounds) return null;
  for (const s of shops) {
    if (s.country || s.x < b.bounds[0] || s.x > b.bounds[2] || s.y < b.bounds[1] || s.y > b.bounds[3]) continue;
    if (pointInPolygon(s.x, s.y, b.pts)) return s;
  }
  return null;
}
// UX 01-12: een bezoek telt en de allereerste keer per winkelsoort krijgt een kort grapje (eerstekeer.js)
function noteerBezoek(world, type) {
  shopVisits[type] = (shopVisits[type] || 0) + 1;
  meldEersteKeer(world, eersteKeerVoorWinkel(type), apparaatOpslag, true);
}
export function openShopFromInterior(world, s) {
  if (!world || !s || isShopOpen() || isCinematicActive()) return false;
  if (world.coopRole === 'client' && !winkelMagVoorGast(s.type)) { world.addMessage(MELDING_WINKEL(s.name), 3.5); return true; }
  if (policeWatching(world)) { world.addMessage(`${s.name} gooit de deur op slot. Eerst de politie kwijt!`, 3); return true; }
  if (boxShut(world, s)) { world.addMessage(BOX_SHUT(s.name), 3); return true; }
  noteerBezoek(world, s.type);
  prepareStoryShop();
  openShopMenu(world, shopMenu(world, s));
  return true;
}

// --- menus ---------------------------------------------------------------------

// G38: de winkelprijs met de korting van je reputatie (reputation.js: vanaf 60 tot 10%). Het menu toont dezelfde prijs (shopMenu view),
// dus wat er staat is wat je betaalt. Elke speler zijn eigen naam (#429): een gast betaalt in zijn eigen spel met zijn eigen korting.
const naamPrijs = (price) => { try { return discountedNow(price); } catch (e) { return price; } };
function pay(world, listPrice) {
  if (!Number.isFinite(listPrice) || listPrice < 0) { console.warn('prijs zonder waarde', listPrice); return false; }
  const price = naamPrijs(listPrice);
  if (world.money < price) return false;
  noteMoney('Winkels');
  world.money -= price;
  if (price > 0) meldEersteKeer(world, 'eerste-koop', apparaatOpslag, true);
  sfxEvent(world, 'shop_buy_coins');   // SFX ronde 5: munten op de toonbank, naast de kassa van de UI
  world.kassaKlik = true;   // sfx/ui.js: een aankoop klinkt als een kassa, geen muntjes (SFX-GAPS)
  recordStat(world, 'purchases');
  recordStat(world, 'spent', price);
  return true;
}

// golf 3: een teruggedraaide aankoop (purchaseundo.js) geeft terug wat er echt betaald is en haalt hem uit de tellers, zodat
// kopen en terugdraaien geen prestatie (aankopen, uitgegeven) volpompt. Per speler: het is je eigen geld in je eigen spel.
export function refundPurchase(world, paid) {
  if (!world || !Number.isFinite(paid) || paid <= 0) return;
  noteMoney('Winkels');
  world.money += paid;
  recordStat(world, 'purchases', -1);
  recordStat(world, 'spent', -paid);
  verkoopGeluid(world);
}

// Een verkoop klinkt als biljetten tellen (alleen bij jou); onder de 40 euro deed het geld-geluid van de UI niets, dus de kleine verkopen bleven stil.
function verkoopGeluid(world) { sfxEvent(world, 'shop_sell_bills'); }

const hexCss = (n) => '#' + n.toString(16).padStart(6, '0');
const broke = (world, price) => world.money < naamPrijs(price) ? 'Te weinig geld' : '';
// De prijzen in een menu zoals je ze betaalt (G38); een item zonder prijs of met prijs 0 blijft zoals het is.
function metNaamKorting(sections) {
  let f = 1;
  try { f = shopFactorNow(); } catch (e) { f = 1; }
  if (f >= 1 || !Array.isArray(sections)) return sections;
  return sections.map((s) => (s && Array.isArray(s.items) ? { ...s, items: s.items.map((it) => (it && Number.isFinite(it.price) && it.price > 0 ? ({ ...it, price: naamPrijs(it.price), listPrice: it.price }) : it)) } : s));
}
const naamKortingRegel = () => { let f = 1; try { f = shopFactorNow(); } catch (e) { f = 1; } return f < 1 ? ` · ${Math.round((1 - f) * 100)}% korting voor je goede naam` : ''; };

// --- preview + stats for the shop menu (shopui.js) -------------------------------
// preview: a vehiclepreview.js spec; stats: [{ label, v, to, text }] with v/to
// in 0..1 (to = after buying); effect: a short line on what it does.

const clamp01 = (x) => Math.max(0, Math.min(1, x || 0));
const productPreview = (id) => { const k = productKey(id); return k ? { kind: 'product', product: k } : null; };
const barStat = (label, now, after, max, unit = '') => ({ label, v: clamp01(now / max), to: after == null ? null : clamp01(after / max), text: after == null || Math.round(after) === Math.round(now) ? `${Math.round(now)}${unit}` : `${Math.round(now)} → ${Math.round(after)}${unit}` });
const healthStat = (world, hp) => barStat('Gezondheid', world.health, Math.min(100, world.health + hp), 100);
// The part of your armour that came from blue bags, never more than the armour left (damage eats it, #1296).
const bagArmor = (world) => (world.armorBag = Math.min(world.armorBag || 0, world.armor || 0));
const armorStat = (world, amount) => barStat('Pantser', world.armor, Math.min(100, world.armor + amount), 100);

function weaponStats(key, entry) {
  const w = WEAPONS[key] || {};
  const blast = w.kind === 'throw' || w.kind === 'rocket';
  const dmg = (w.damage || 0) * (w.pellets || 1);
  const rate = w.cooldown ? 1 / w.cooldown : 0;
  return [
    { label: 'Schade', v: blast ? (w.kind === 'throw' ? 0.95 : 0.8) : clamp01(dmg / 100), text: blast ? 'Knal' : w.kind === 'water' ? 'Nat' : String(dmg) },
    { label: 'Bereik', v: clamp01(Math.log(1 + (w.range || 0)) / Math.log(111)), text: `${w.range || 0} m` },
    { label: 'Snelheid', v: clamp01(Math.sqrt(rate / 12.5)), text: `${rate.toFixed(1)}/s` },
    entry.melee ? { label: 'Munitie', v: 1, text: 'Onbeperkt' } : { label: 'Munitie', v: clamp01(Math.sqrt(entry.cap / 600)), text: `${entry.ammo} per koop · max ${entry.cap}` },
  ];
}

const VSTAT = [['maxSpeed', 'Topsnelheid'], ['accel', 'Acceleratie'], ['brake', 'Remmen'], ['turnRate', 'Wendbaarheid']];
const vclass = (kind) => kind === 'car' ? 'car' : kind === 'boat' ? 'boat' : 'two';
let vmax = null;
function statMax(cls) {
  if (!vmax) {
    vmax = {};
    const models = [...Object.values(VEHICLE_STOCK).map((sp) => [vclass(sp.kind), sp.model]), ...RENTALS.map((r) => ['boat', r.model])];
    for (const [c, m] of models) {
      const o = vmax[c] || (vmax[c] = {});
      for (const [k] of VSTAT) o[k] = Math.max(o[k] || 0, (k === 'maxSpeed' ? playerTopSpeed(m) : m[k] || 0) * (k === 'maxSpeed' || k === 'accel' ? 1.45 : 1.3));
    }
  }
  return vmax[cls] || vmax.car;
}

// Driving stats of a model; `after` (another model) shows the change.
export function vehicleStats(model, kind, after = null) {
  const max = statMax(vclass(kind));
  return VSTAT.map(([k, label]) => {
    // the top speed as the player rides it (a fatbike's model is the AI's)
    const a = k === 'maxSpeed' ? playerTopSpeed(model) : model[k] || 0;
    const b = !after ? null : k === 'maxSpeed' ? playerTopSpeed(after, model) : after[k] || 0;
    const pct = b != null && a ? Math.round((b / a - 1) * 100) : 0;
    const base = k === 'maxSpeed' ? `${Math.round(a * 3.6)} km/u` : '';
    return { label, v: clamp01(a / max[k]), to: b == null ? null : clamp01(b / max[k]), text: pct ? `${base ? base + ' ' : ''}+${pct}%` : base };
  });
}

const vehicleKind = (v) => v.isBoat ? 'boat' : v.isBike ? 'bike' : v.isScooter ? 'scooter' : 'car';

// Your own vehicle as the preview shows it (optionally in another colour).
// De pimp-werkplaats (tuningworkshopui.js, epic Autotuning #1155) meldt hier zijn opener aan, zodat shops.js hem niet
// hoeft te importeren. pimpEntryItem is de regel die elke werkplaats (garage, werf, fietsenmaker, tuningwinkel) laat zien.
let tuningOpener = null;
export function setTuningOpener(fn) { tuningOpener = fn; }
export function pimpEntryItem(world, v, site) {
  if (!tuningOpener || !v || !(v.isHeroCar || v.playerOwned) || !lookKind(v)) return null;
  const spec = { ...vehiclePreviewOf(v), ...(v.look ? { tune: v.look } : {}) };
  return {
    id: 'u-pimp', label: 'Pimp-werkplaats', price: 0, plain: true, preview: spec,
    desc: 'Lak, strepen, velgen, spoiler, underglow en meer. Je ziet alles eerst op je voertuig; pas bij Installeren betaal je.',
    tag: v.look && Object.keys(v.look).length ? 'Gepimpt' : '',
    buy() { closeShopMenu({ save: false }); setTimeout(() => tuningOpener(world, v, site), 0); return ''; },
  };
}

export function vehiclePreviewOf(v, color) {
  const model = color && v.isPolice ? { ...v.model, resprayed: true } : v.model;
  return { kind: vehicleKind(v), model, color: color || (v.model && v.model.color), nameIdx: v.id % 6, flags: v.isHeroCar ? { isHeroCar: true } : v.isPolice ? { isPolice: true } : v.isTaxi ? { isTaxi: true } : null };
}

function shopMenu(world, s, werf = false) {
  const build = {
    wapens: weaponSections, kleding: (w) => clothingShopSections(w, s), kapper: hairSections, tabak: tabakSections,
    fietsen: (w) => vehicleSections(w, 'fietsen', s), auto: (w) => [...(w.coopRole === 'client' ? [] : hireSections(w, s)), ...vehicleSections(w, 'auto', s)],
    super: (w) => [...foodSections(w, 'Uit de schappen', SUPER_ITEMS), ...dierenSections(w), ...hengelSections(w)], snack: (w) => [...foodSections(w, 'Uit het vet', SNACK_ITEMS), ...snackScoopSections(w)],
    jacht: (w) => weaponSections(w, 'jacht'), garagebox: (w) => weaponSections(w, 'garagebox'),
    fietsenmaker: (w) => workshopSections(w, s, true), tuning: (w) => workshopSections(w, s, false),
    pand: (w) => pandSections(w, s), boot: (w) => (werf ? workshopSections(w, s, 'boat') : [...(w.coopRole === 'client' ? [...vehicleSections(w, 'boot', s), ...workshopSections(w, s, 'boat')] : bootSections(w, s)), ...hengelSections(w)]), eikea: eikeaSections,
    heli: (w) => vehicleSections(w, 'heli', s),
  }[s.type];
  const view = () => markStoryItems(world, s.type, metNaamKorting(build(world)));
  return { name: werf ? `${s.name} · werf` : s.name, type: s.type, tagline: (werf ? 'Sneller over het water' : s.tagline) + verkoperRegel(s.type, hourOfWorld(world)) + naamKortingRegel(), // #1671: de verkoper raadt iets aan
    color: SHOP_TYPES[s.type].color, view, sections: () => view().sections, onBought: (it) => noteStoryPurchase(it.id), refund: (paid) => refundPurchase(world, paid) };
}

// The menu of a shop of the game (or of a counter that stands for one, garages.js): tests and the garage dealer ask it here.
export function shopMenuFor(world, s, werf = false) { return shopMenu(world, s, werf); }

// De dierenhoek van de Avondwinkel (#193, besluit V10 #1463): alleen wat echt in de wereld bestaat (dierenhoek.js).
const dierenSections = (world) => dierenhoekSections(world, pay);

// De hengelhoek (#492): hengels, aas en een sterkere lijn, van je eigen geld. Je tuig staat in je eigen opslag
// (gde-hengeltuig-v1), buiten elke savegame: ook een gast koopt hier in zijn eigen spel met zijn eigen geld en
// hengelt daarna met zijn eigen hengel.
export function hengelSections(world) {
  const t = getTuig();
  const lijn = TUIG.lijnsterkte(t);
  const wachtTekst = (h) => (h.wacht < 1 ? `${Math.round((1 - h.wacht) * 100)}% korter wachten` : 'de hengel waar je mee begon');
  const hengels = TUIG.HENGELS.map((h) => {
    const fout = TUIG.hengelBlokkade(t, h.id, world.money);
    const heb = TUIG.heeftHengel(t, h.id);
    const naLijn = TUIG.lijnVoor(h.id, t.upgrades);
    return {
      id: 'hg-' + h.id, label: h.naam, desc: `${h.desc} · ${wachtTekst(h)}`, price: h.prijs,
      tag: t.hengel === h.id ? 'Nu' : heb ? 'Heb je al' : '',
      stats: [
        { label: 'Wachttijd', v: (1.2 - h.wacht) / 0.5, to: null, text: `×${h.wacht.toFixed(2)}` },
        { label: 'Lijnsterkte', v: lijn, to: heb ? null : naLijn, text: heb ? `${Math.round(lijn * 100)}%` : `${Math.round(lijn * 100)} → ${Math.round(naLijn * 100)}%` },
        { label: 'Beetvenster', v: TUIG.beetFactor(lijn) / 1.3, to: heb ? null : TUIG.beetFactor(naLijn) / 1.3, text: heb ? `${Math.round(TUIG.beetFactor(lijn) * 100)}%` : `${Math.round(TUIG.beetFactor(lijn) * 100)} → ${Math.round(TUIG.beetFactor(naLijn) * 100)}%` },
      ],
      disabled: fout || '',
      buy() {
        const r = TUIG.koopHengel(getTuig(), h.id, world.money);
        if (r.fout || !pay(world, r.prijs)) return null;
        zetTuig(r.tuig);
        return `${h.naam} gekocht. Hij ligt klaar aan de kant`;
      },
    };
  });
  const aas = TUIG.AAS.map((a) => ({
    id: 'as-' + a.id, label: a.naam,
    // een ander soort aas in je zak gaat bij de aankoop weg: zeg dat vóór de betaling, niet erna
    desc: `${a.desc} · een pak van ${TUIG.AAS_PER_PAK} beten${t.aas && t.aas.id !== a.id ? ` · je ${t.aas.n} beten ${TUIG.aasById(t.aas.id) ? TUIG.aasById(t.aas.id).naam.toLowerCase() : 'aas'} gaan weg` : ''}`,
    price: a.prijs,
    tag: t.aas && t.aas.id === a.id ? `In je zak: ${t.aas.n}` : '',
    effect: 'De vis van dit aas bijt vaker',
    disabled: TUIG.aasBlokkade(t, a.id, world.money) || '',
    buy() {
      const r = TUIG.koopAas(getTuig(), a.id, world.money);
      if (r.fout || !pay(world, r.prijs)) return null;
      zetTuig(r.tuig);
      return `${a.naam} in je zak: ${TUIG.AAS_PER_PAK} beten`;
    },
  }));
  const op = t.upgrades >= TUIG.UPGRADE_MAX;
  const volgende = op ? null : TUIG.VERBETERINGEN[t.upgrades];
  const naLijn = op ? lijn : TUIG.lijnVoor(t.hengel, t.upgrades + 1);
  const lijnItem = {
    id: 'lijn-up', label: volgende ? volgende.naam : 'Lijn op zijn sterkst', desc: volgende ? volgende.desc : `Je lijn is op ${TUIG.UPGRADE_MAX} van ${TUIG.UPGRADE_MAX} staan: sterker kan niet`,
    price: volgende ? volgende.prijs : 0, tag: `${t.upgrades}/${TUIG.UPGRADE_MAX}`,
    stats: [
      { label: 'Lijnsterkte', v: lijn, to: op ? null : naLijn, text: op ? `${Math.round(lijn * 100)}%` : `${Math.round(lijn * 100)} → ${Math.round(naLijn * 100)}%` },
      { label: 'Beetvenster', v: TUIG.beetFactor(lijn) / 1.3, to: op ? null : TUIG.beetFactor(naLijn) / 1.3, text: op ? `${Math.round(TUIG.beetFactor(lijn) * 100)}%` : `${Math.round(TUIG.beetFactor(lijn) * 100)} → ${Math.round(TUIG.beetFactor(naLijn) * 100)}%` },
    ],
    disabled: TUIG.upgradeBlokkade(t, world.money) || '',
    buy() {
      const r = TUIG.koopUpgrade(getTuig(), world.money);
      if (r.fout || !pay(world, r.prijs)) return null;
      zetTuig(r.tuig);
      return `${r.verbetering.naam} erop. Het dobbertje blijft langer onder`;
    },
  };
  return [
    { title: 'Hengels en lijn', note: `Nu: ${TUIG.hengelNaam(t)} · aas: ${TUIG.aasNaam(t)} · lijn ${Math.round(lijn * 100)}%`, items: [...hengels, lijnItem] },
    { title: 'Aas', note: `Een pak van ${TUIG.AAS_PER_PAK} beten; aas lokt de vis bij het vrije hengelen`, items: aas },
  ];
}

// Food heals; at full health it is still for sale, to take away.
function foodItem(world, id, label, desc, price, hp, product, eaten) {
  const full = world.health >= 100 && !isPeckish(world);   // G38: met trek eet je het op, ook met volle gezondheid
  return {
    id, label, desc, price, keepFocus: true,
    preview: productPreview(product), stats: [healthStat(world, hp)], effect: full ? 'Je zit vol: om mee te nemen' : '', // de gezondheidsbalk toont de winst; geen tweede keer in tekst (#1253)
    // S1 (#1475): vol en al ETEN_MAX van deze in je tas: dan verkoopt de toonbank er geen meer
    disabled: full && etenVol(world, String(id).replace(/^f-/, '')) ? `Je hebt er al ${ETEN_MAX} bij je` : broke(world, price),
    buy() {
      // G38: met trek (hungerlive.js) eet je het meteen op, ook met volle gezondheid
      const trek = isPeckish(world);
      if (world.health >= 100 && !trek && etenVol(world, String(id).replace(/^f-/, ''))) return null;
      if (!pay(world, price)) return null;
      // vol: het eten gaat mee in de voorraad (Spullen > Eten), anders was het geld weg zonder iets.
      // Het winkel-id draagt een 'f-' voor de preview; de voorraad kent alleen het echte id.
      if (world.health >= 100 && !trek) { voegEtenToe(world, String(id).replace(/^f-/, ''), 1); return `${label} ingepakt, voor straks`; }
      world.health = Math.min(100, world.health + hp);
      hungerAte(world, id);
      return eaten(label);
    },
  };
}

function foodSections(world, title, list) {
  const items = list.map(([id, label, desc, price, hp]) => foodItem(world, 'f-' + id, label, desc, price, hp, 'f_' + id, () => `${label}: ${gerechtSmaak(id)}! Gezondheid ${Math.round(world.health)}`));
  return [{ title, items }];
}

// --- upgrades --------------------------------------------------------------------

const PERF_KEYS = ['maxSpeed', 'accel', 'brake', 'turnRate'];

// golf 3: een upgrade er weer af (aankoop terugdraaien). Geeft false als het voertuig er niet meer is of de upgrade er niet op zit.
function removeUpgrade(v, id) {
  if (!v || v.wrecked || !(v.upgrades || []).includes(id)) return false;
  v.upgrades = v.upgrades.filter((x) => x !== id);
  // applyUpgrades slaat een lege lijst over: zet dan zelf de basiswaarden terug
  if (!v.upgrades.length && v._baseModel) { const m = { ...v.model }; for (const k of PERF_KEYS) m[k] = v._baseModel[k]; v.model = m; }
  applyUpgrades(v);
  rememberUpgrades(v);
  return true;
}

function applyUpgrades(v) {
  if (!v.upgrades || !v.upgrades.length) return;
  if (!v._baseModel) v._baseModel = { ...v.model };
  const list = upgradeListFor(v);
  const m = { ...v.model };
  for (const k of PERF_KEYS) m[k] = v._baseModel[k];
  for (const id of v.upgrades) {
    const u = list.find((x) => x.id === id);
    if (u) for (const [k, f] of Object.entries(u.mult)) m[k] = +(m[k] * f).toFixed(3);
  }
  v.model = m;
}

// The ride being worked on: the one you sit on, else your own parked by the door.
function upgradeTarget(world, shop, twoWheel) {
  const fits = (x) => x && !x.wrecked && (twoWheel === 'boat' ? x.isBoat && upgradeListFor(x).length > 0 : !x.isBoat && (twoWheel ? isTwoWheeler(x) : isCar(x)));
  if (twoWheel === 'boat') shop = shop.water || shop;
  const pv = hoofdspeler(world).inVehicle;
  if (fits(pv)) return pv;
  let best = null, bd = 15;
  for (const x of world.vehicles) {
    if (!fits(x) || x.driver || !(x.playerOwned || x.isHeroCar)) continue;
    const d = dist(x.x, x.y, shop.x, shop.y);
    if (d < bd) { bd = d; best = x; }
  }
  return best;
}

// het bezit bij een voertuig: het echte voertuig in de wereld of de showroom-tweeling van een gast (gastTweelingen)
export const ownedOf = (v) => state.vehicles.find((x) => x.v === v || x.twin === v);

function rememberUpgrades(v) {
  if (v.isHeroCar) state.heroUpgrades = [...v.upgrades];
  const o = ownedOf(v);
  if (o) o.upgrades = [...v.upgrades];
}

// Upgrade items for vehicle v (tuning shops, fietsenmakers and garages).
export function vehicleUpgradeItems(world, v) {
  if (!v || v.isHeli || v.isBus || v.isPolice || v.wrecked || (v.isBoat && !upgradeListFor(v).length)) return [];
  const list = upgradeListFor(v);
  const have = new Set(v.upgrades || []);
  const name = v.isHeroCar ? 'Escapade' : vehicleName(v);
  return list.map((u) => ({
    id: 'u-' + u.id, label: u.label, desc: u.desc, price: u.price,
    tag: have.has(u.id) ? 'Zit erop' : '', ...upgradeLook(v, u, have),
    disabled: have.has(u.id) ? 'Al gedaan' : broke(world, u.price),
    buy() {
      if (!pay(world, u.price)) return null;
      v.upgrades = [...have, u.id];
      applyUpgrades(v);
      rememberUpgrades(v);
      return `${u.label} erop. Je ${name} gaat als een speer!`;
    },
    undo: () => removeUpgrade(v, u.id), // golf 3: misklik? De monteur haalt hem er weer af
  }));
}

// Preview (your own ride) and before/after stats for upgrade u on v.
function upgradeLook(v, u, have) {
  const after = have.has(u.id) ? null : { ...v.model };
  if (after) for (const [k, f] of Object.entries(u.mult)) after[k] = (after[k] || 0) * f;
  return { preview: vehiclePreviewOf(v), stats: vehicleStats(v.model, vehicleKind(v), after) };
}

// Paint job items for vehicle v (Spuit & Klaar in every garage).
export function paintItems(world, v) {
  if (!paintableVehicle(v)) return [];
  return paintShop(world).sections()[0].items;
}

// Samen spelen: de werkplaats van een gast werkt op zijn eigen collectie. Elk voertuig dat hier past krijgt een tweeling (een voertuig dat
// niet in de wereld staat, alleen voor het voorbeeld en de opslag); tuning, lak en onderdelen komen in zijn eigen save en reizen bij
// de volgende bezorging mee naar de wereld van de host (coopbezit.js).
export function gastTweelingen(world, shop, twoWheel) {
  if (world.coopRole !== 'client') return [];
  const pv = hoofdspeler(world), out = [];
  if (twoWheel === 'boat') {
    // een boot staat niet in de wereld van een gast: de tweeling is alleen het voorbeeld en de opslag (geen water of steiger nodig)
    for (const o of state.vehicles) {
      if (o.lost || !o.spec || o.spec.kind !== 'boat') continue;
      if (!o.twin) {
        const v = new Vehicle(pv.x, pv.y, 0, { ...o.spec.model, color: o.color });
        v.isBoat = true; v.playerOwned = true; v.upgrades = [...(o.upgrades || [])]; v.stockKey = o.key;
        v.id = newVehicleId(o.spec.nameIdx);
        Object.assign(v, o.spec.flags || {});
        applyTuningTo(v, o.key);
        o.twin = v;
      }
      out.push(o.twin);
    }
    return out;
  }
  const fits = (sp) => sp && (twoWheel ? sp.kind === 'bike' || sp.kind === 'scooter' : sp.kind === 'car');
  const make = (o) => {
    if (o.twin) return o.twin;
    const v = spawnOwnedRaw(world, o, pv.x, pv.y);
    if (!v) return null;
    removeFromWorld(world, v);
    v.stockKey = o.key;
    o.twin = v;
    return v;
  };
  if (!twoWheel) {
    if (!state.heroTwin) {
      const h = spawnHeroCarNear(world.map, pv.x, pv.y);
      if (h) { h.upgrades = [...(state.heroUpgrades || [])]; state.heroTwin = h; }
    }
    if (state.heroTwin) out.push(state.heroTwin);
  }
  for (const o of state.vehicles) { if (!o.lost && fits(o.spec)) { const v = make(o); if (v) out.push(v); } }
  return out;
}

function workshopSections(world, shop, twoWheel) {
  if (world.coopRole === 'client') {
    const tw = gastTweelingen(world, shop, twoWheel);
    if (!tw.length && twoWheel === 'boat') return [];
    if (!tw.length) return [{ title: 'Werkplaats', note: 'Je hebt nog niets om te tunen. Koop een voertuig bij een dealer: het staat in je eigen garage', items: [] }];
    return tw.flatMap((x) => workshopSectionsFor(world, shop, twoWheel, x));
  }
  return workshopSectionsFor(world, shop, twoWheel, upgradeTarget(world, shop, twoWheel));
}

function workshopSectionsFor(world, shop, twoWheel, v) {
  const boat = twoWheel === 'boat';
  const what = boat ? 'boot' : twoWheel ? 'fiets of e-step' : 'auto';
  if (!v) return [{ title: boat ? 'Werf' : 'Werkplaats', note: boat ? 'Vaar je eigen boot naar de steiger en druk R' : `Kom erop of erin aanrijden en druk R, of zet je eigen ${what} voor de deur`, items: [] }];
  const list = upgradeListFor(v);
  const have = new Set(v.upgrades || []);
  const name = v.isHeroCar ? 'Escapade' : vehicleName(v);
  const notOwn = !v.playerOwned && !v.isHeroCar;
  const items = list.map((u) => ({
    id: 'u-' + u.id, label: u.label, desc: u.desc, price: u.price,
    // audit rijden 0.70: op een gejatte of geleende wagen ben je het geld kwijt zodra je uitstapt; eerst vragen
    ...(notOwn ? { confirmText: `${u.label} voor ${euro(u.price)} op een wagen die niet van jou is: weg zodra je hem kwijt bent. Druk nog een keer om te kopen` } : {}),
    tag: have.has(u.id) ? 'Zit erop' : '', ...upgradeLook(v, u, have),
    disabled: have.has(u.id) ? 'Al gedaan' : broke(world, u.price),
    buy() {
      if (!pay(world, u.price)) return null;
      v.upgrades = [...have, u.id];
      applyUpgrades(v);
      rememberUpgrades(v);
      return `${u.label} erop. Je ${name} gaat als een speer!`;
    },
    undo: () => removeUpgrade(v, u.id), // golf 3: misklik? De monteur haalt hem er weer af
  }));
  const pimp = pimpEntryItem(world, v, { id: shop.id ?? shop.name, name: shop.name, kind: boat ? 'werf' : twoWheel ? 'fietsenmaker' : 'tuning', region: shop.region });
  if (pimp) items.unshift(pimp);
  // S1 (#1475): dezelfde prijs als de garage (reparatieprijs.js), niet een vast bedrag van €35 voor elke klap; de werf houdt zijn vaste prijs
  const fixPrice = boat ? 25 : repairPriceOf(v, undefined, (hoofdspeler(world) || {}).character);
  items.push({
    id: 'u-fix', label: boat ? 'Romp plamuren & lakken' : twoWheel ? 'Band plakken & rechtzetten' : 'Deuken eruit', desc: 'Weer helemaal heel', price: fixPrice,
    preview: vehiclePreviewOf(v), stats: [barStat('Staat', v.health ?? 100, 100, 100, '%')],
    // een lekke band (spijkermat, scherven) laat de gezondheid op 100: die telt ook als kapot (#985)
    disabled: (v.health ?? 100) >= 100 && !v.riderOff && !v.flat ? 'Mankeert niks' : broke(world, fixPrice),
    buy() {
      if (!pay(world, fixPrice)) return null;
      v.health = 100;
      v.riderOff = false;
      v.flat = false;
      v.damage = null;
      v.dentLog = [];
      v.meshDirty = true;
      return 'Als nieuw';
    },
  });
  return [{ title: `Aan je ${name}`, note: v.playerOwned || v.isHeroCar ? '' : 'Let op: niet jouw voertuig. Upgrades blijven er niet aan hangen', items }];
}

function vehicleName(v) {
  const o = ownedOf(v);
  if (o) return o.spec.label;
  return v._mount === 'horse' ? 'paard' : v.isScooter ? 'e-step' : v.isBike ? (v.model.fat ? 'fatbike' : 'fiets') : 'bak';
}

// --- pawn shop ----------------------------------------------------------------------

function resaleValue(v) {
  const base = v.isPolice ? RESALE.police : v.isBike && v.model.fat ? 45 : RESALE[v.model.name] ?? 100;
  return Math.round(base * Math.max(0.3, Math.min(1, (v.health ?? 100) / 100)));
}

export function pandSections(world, shop) {
  const sell = [];
  for (const w of WEAPON_STOCK) {
    const n = world.ammo[w.key] || 0;
    if (!Number.isFinite(world.ammo[w.key]) || (w.melee && n <= 0)) continue;
    const income = gunResale(w, n); // ammorules.js: never more per round than a round costs
    sell.push({
      id: 's-' + w.key, preview: { kind: 'weapon', weapon: w.key }, label: `${w.label.split(' ')[0]} verkopen`, desc: (w.melee ? 'Nauwelijks gebruikt, zegt de verkoper' : `Met ${n} ${w.unit || 'patronen'}, geen vragen`) + (world.weapon === w.key ? ' · nu in je hand' : ''), price: 0, income,
      // verkopen kan niet terug (kopen kost meer): het wapen in je hand of een grote voorraad vraagt om een tweede druk
      confirmText: world.weapon === w.key || (!w.melee && n >= 100) ? `${w.label.split(' ')[0]}${w.melee ? '' : ` met ${n} ${w.unit || 'patronen'}`} verkopen? Druk nog een keer, dit krijg je niet terug` : undefined,
      buy() {
        delete world.ammo[w.key];
        if (world.weapon === w.key) world.weapon = 'fists';
        noteMoney('Verkoop');
        world.money += income;
        verkoopGeluid(world);
        return `+${euro(income)}. Nooit gezien, dat ding`;
      },
    });
  }
  const vestSale = vestResale(world.armor, bagArmor(world)); // blue-bag armour is not bought back (ammorules.js, #1296)
  if (vestSale.income > 0) {
    const income = vestSale.income, keep = vestSale.keep;
    sell.push({ id: 's-armor', preview: productPreview('vest'), stats: [barStat('Pantser', world.armor, keep, 100)], label: 'Vest verkopen', desc: `Pantser ${Math.round(vestSale.vest)}, bijna niet gebruikt`, price: 0, income,
      buy() { world.armor = keep; world.armorBag = keep; noteMoney('Verkoop'); world.money += income; verkoopGeluid(world); return `+${euro(income)} voor je vest`; } });
  }
  // S1 (#1475): de heler koopt hoogstens PAWN_PER_DAY gejatte voertuigen per speldag; zonder limiet was dit sneller dan elke baan
  const pandVol = quotumVandaag('pand') >= PAWN_PER_DAY;
  // #1560: een gast verkoopt wapens en vest uit zijn eigen zakken; de gejatte voertuigen in zijn beeld zijn die van de wereld van de host, niet van hem
  for (const v of world.coopRole === 'client' ? [] : world.vehicles) {
    if (!v.stolenByPlayer || v.playerOwned || v.isHeroCar || v.missionCar || v.wrecked || v.isBoat || v.driver) continue;
    if (dist(v.x, v.y, shop.x, shop.y) > SELL_RADIUS) continue;
    // een leenwagen van een bijbaan (sidejobkit.releaseVehicle) is van de baas: niet te verkopen, wel eerlijk zeggen waarom
    if (v.jobLoan) { sell.push({ id: 's-v' + v.id, preview: vehiclePreviewOf(v), label: `${vehicleName(v)} van je bijbaan`, desc: 'Die is van de baas, niet van jou', price: 0, disabled: 'Koopt Pand & Poen niet' }); continue; }
    const income = resaleValue(v);
    sell.push({
      id: 's-v' + v.id, preview: vehiclePreviewOf(v), label: `Gejatte ${vehicleName(v)} verkopen`, desc: v.isPolice ? 'Politiewagen! Heel link: de politie komt erachter' : `Staat voor de deur, wordt vannacht omgekat · nog ${Math.max(0, PAWN_PER_DAY - quotumVandaag('pand'))} van ${PAWN_PER_DAY} vandaag`, price: 0, income,
      disabled: pandVol ? `Vandaag al ${PAWN_PER_DAY} gekocht: kom morgen terug` : '',
      buy() {
        if (!quotumNeem('pand', PAWN_PER_DAY)) return null;
        removeFromWorld(world, v);
        noteMoney('Verkoop'); // audit werk-kader 09-12: de gejatte bak boekte als Overig inkomsten
        world.money += income;
        verkoopGeluid(world);
        if (v.isPolice) world.wanted = Math.max(world.wanted, 2);
        return `+${euro(income)}. Die zie je nooit meer terug`;
      },
    });
  }
  if (!sell.length) sell.push({ id: 's-none', label: 'Niks te verkopen', desc: 'Kom terug met wapens, een vest of een gejatte bak voor de deur', price: 0, disabled: 'Lege zakken' });
  const buy = [
    { id: 'b-vest', label: 'Gebruikt vestje', desc: '+30 pantser, klein gaatje', price: 20, preview: productPreview('vest'), stats: [armorStat(world, 30)], effect: '+30 pantser',
      disabled: world.armor >= 100 ? 'Pantser is al vol' : broke(world, 20),
      buy() { if (!pay(world, 20)) return null; bagArmor(world); world.armor = Math.min(100, world.armor + 30); return 'Vestje aan. Past bijna'; } },
    { id: 'b-pistol', label: 'Pistool uit de achterkamer', desc: 'Met 12 patronen, geen bonnetje', price: 80,
      preview: { kind: 'weapon', weapon: 'pistol' }, stats: weaponStats('pistol', { ammo: 12, cap: 250 }),
      disabled: (world.ammo.pistol || 0) >= 250 ? 'Zak zit vol' : broke(world, 80),
      buy() {
        if (!pay(world, 80)) return null;
        world.ammo.pistol = Math.min(250, (world.ammo.pistol || 0) + 12);
        if (world.weapon === 'fists') world.weapon = 'pistol';
        return 'Pistool gekocht. Wij hebben elkaar nooit gezien';
      } },
  ];
  return [{ title: 'Kopen: koopjes uit de achterkamer', items: buy }, { title: 'Verkopen', items: sell }];
}

// --- boat rental ---------------------------------------------------------------------

const RENTALS = [
  { id: 'sloep', label: 'Sloep "Nait Soezen"', desc: 'Rustig tuffen door de grachten', price: 40, nameIdx: 0, model: { ...BOAT_KINDS.sloep } },
  { id: 'speed', label: 'Speedbootje "Grachtengast"', desc: 'Harder dan mag. Niet tegen de wal!', price: 90, nameIdx: 1, model: { name: 'boat', kind: 'sloep', len: 5.2, wid: 1.9, playerTop: 25, playerAccel: 7, maxSpeed: 7.5, accel: 2.8, brake: 2.8, turnRate: 1.7, color: '#c9a227', cabin: '#1c1c1c' } },
  { id: 'kano', label: 'Kano', desc: 'Zelf peddelen, met z\'n tweeën in één kano', price: 15, nameIdx: 0, model: { ...BOAT_KINDS.kano } },
  { id: 'kajak', label: 'Kajak', desc: 'Voor één, laag bij het water', price: 12, nameIdx: 0, model: { ...BOAT_KINDS.kajak } },
  { id: 'waterfiets', label: 'Waterfiets', desc: 'Samen trappen, geen haast', price: 20, nameIdx: 1, model: { ...BOAT_KINDS.waterfiets } },
  { id: 'dinghy', label: 'Bijbootje met motortje', desc: 'Klein, wendbaar, beetje lek', price: 25, nameIdx: 0, model: { ...BOAT_KINDS.dinghy } },
  { id: 'rubber', label: 'Rubberboot', desc: 'Buitenboordmotor, stuitert over het water', price: 70, nameIdx: 0, model: { ...BOAT_KINDS.rubberboot } },
  { id: 'rondvaart', label: 'Rondvaartboot', desc: 'Lang, traag en met een glazen dak', price: 150, nameIdx: 1, model: { ...BOAT_KINDS.rondvaart } },
];

function bootSections(world, shop) {
  const items = RENTALS.map((r) => ({
    id: 'r-' + r.id, label: r.label, desc: `${r.desc} · ligt aan de steiger`, price: r.price, verb: 'Huren voor', disabled: broke(world, r.price),
    preview: { kind: 'boat', model: r.model, color: r.model.color, nameIdx: r.nameIdx }, stats: vehicleStats(r.model, 'boat'),
    buy() {
      if (!pay(world, r.price)) return null;
      const v = rentBoat(world, shop, r);
      if (!v) { world.money += r.price; return 'Geen plek aan de steiger, geld terug'; }
      return `${r.label} ligt klaar aan de steiger. Veel plezier!`;
    },
  }));
  return [{ title: 'Te huur', note: state.rental && !state.rental.wrecked ? 'Je vorige huurboot wordt teruggebracht' : '', items }, ...vehicleSections(world, 'boot', shop)];
}

// The jetty point suits a small boat; a long one slides along the quay (and a
// little further out) until its whole hull is clear of banks, other jetties
// and moored houseboats.
function fitBerth(map, v, shop) {
  const { x, y, angle } = shop.water;
  const ax = Math.cos(angle), ay = Math.sin(angle);
  const ox = -shop.kiosk.nx, oy = -shop.kiosk.ny;
  const hl = (v.model.len || 4) / 2;
  const clear = (px, py, a) => boatDryPoints(map, v, px, py, a) === 0
    && ![-hl, 0, hl].some((l) => map.isOnBridge(px + Math.cos(a) * l, py + Math.sin(a) * l));
  for (let d = 0; d <= 30; d += 1.5) {
    for (const s of d ? [1, -1] : [1]) {
      for (const o of [0, 0.75, 1.5, 2.5]) {
        const px = x + ax * d * s + ox * o, py = y + ay * d * s + oy * o;
        if (clear(px, py, angle)) return { x: px, y: py, angle };
      }
    }
  }
  return { x, y, angle };
}

function rentBoat(world, shop, r) {
  const map = world.map;
  const poly = waterPolyAt(map, shop.water.x, shop.water.y);
  if (!poly) return null;
  const v = spawnBoatOnWater(map, poly, Math.random, { plek: false });   // (de plek is de steiger zelf, hieronder)
  if (!v) return null;
  if (state.rental) removeFromWorld(world, state.rental);
  v.model = { ...r.model };
  const berth = fitBerth(map, v, shop);
  v.x = berth.x; v.y = berth.y; v.angle = berth.angle;
  v.waterPoly = null; // no AI wandering: it waits at the jetty
  v.id = newVehicleId(r.nameIdx);
  v.playerOwned = true;
  v.speed = 0;
  world.vehicles.push(v);
  state.rental = v;
  return v;
}

// --- tractor hire at the dealer (29-11, owner: "je kon geen trekker kopen of huren") -------------------------------------------------------
// A farming machine for one game day (24 minutes), paid in advance: it stands at the dealer's door, goes away when the day is over (or
// when you bring it back), is not in your collection (not saved, no insurance) but counts as discovered for the garage (stockKey).
// A wreck ends the hire and costs nothing more. Loading a saved game ends it too. The farm has its own hire (Pauzemenu > Boerderij) and
// the contractor: the dealer menu says so (hireInfoItem). Samen spelen: the dealer is local to whoever opened the game; guests see the
// machine as any vehicle of the world.
export const HIRE_DAY_PRICE = 25;
export const HIRE_DAY_S = 24 * 60;       // daynight.js DAY_LENGTH_S
export const HIRE_MAX_S = HIRE_DAY_S * 3; // never more than three days ahead
const HIRE_KEYS = ['trekker'];
const HIRE_RETURN_R = 60;
const hire = { key: null, v: null, until: 0, warned: false };

export const getHire = () => (hire.v ? { key: hire.key, until: hire.until, v: hire.v } : null);

function hireEnd(world, why) {
  const v = hire.v;
  if (v && v.driver !== 'player') removeFromWorld(world, v);
  if (v && v.driver === 'player') return false; // he sits in it: it goes when he gets out
  hire.key = null; hire.v = null; hire.until = 0; hire.warned = false;
  if (why && world && world.addMessage) world.addMessage(why, 5);
  return true;
}

export function updateHire(world) {
  const v = hire.v;
  if (!v) return;
  const t = world.time || 0;
  if (v.wrecked || (v.sinking && !world.vehicles.includes(v))) { hireEnd(world, 'Je gehuurde trekker is kapot. De huur is afgelopen, verder kost het niets.'); return; }
  if (!world.vehicles.includes(v) && v.driver !== 'player') world.vehicles.push(v); // the ambient population managers sweep far-away cars
  const left = hire.until - t;
  if (left <= 60 && !hire.warned) { hire.warned = true; world.addMessage('Nog een minuut huur. Breng de trekker terug of verleng de huur.', 5); }
  if (left <= 0) hireEnd(world, 'De huur is om: Ome Harm haalt de trekker op.');
}

function hireSections(world, shop) {
  const items = [];
  const active = hire.v ? hire : null;
  for (const key of HIRE_KEYS) {
    const sp = VEHICLE_STOCK[key];
    const left = active ? Math.max(0, hire.until - (world.time || 0)) : 0;
    const mins = Math.ceil(left / 60);
    const room = HIRE_MAX_S - left;
    items.push({
      id: 'h-' + key, label: active && hire.key === key ? `${sp.label}: huur verlengen` : `${sp.label}: één speldag huren`,
      desc: active && hire.key === key
        ? `Je huurt hem nog ${mins} min. Een dag erbij kost ${euro(HIRE_DAY_PRICE)}, vooruitbetaald.`
        : `Per speldag (24 minuten) ${euro(HIRE_DAY_PRICE)}, vooruitbetaald. Hij staat bij de deur, is niet van jou en gaat weg als de huur om is. Kapot? Dan stopt de huur en kost het niets meer.`,
      price: HIRE_DAY_PRICE, verb: 'Huren voor', swatch: [sp.color], tag: active && hire.key === key ? 'Gehuurd' : '',
      preview: { kind: sp.kind, model: sp.model, color: sp.color, nameIdx: sp.nameIdx, flags: sp.flags || null }, stats: vehicleStats(sp.model, sp.kind),
      disabled: room < HIRE_DAY_S ? 'Meer dan drie dagen vooruit kan niet' : broke(world, HIRE_DAY_PRICE),
      buy() {
        if (active && hire.key === key) {
          if (!pay(world, HIRE_DAY_PRICE)) return null;
          hire.until += HIRE_DAY_S; hire.warned = false;
          return `De huur van ${sp.label} is een dag verlengd`;
        }
        if (!pay(world, HIRE_DAY_PRICE)) return null;
        if (hire.v) hireEnd(world, '');
        const at = deliveryPoint(world.map, shop, true);
        const v = spawnStockVehicle(world, key, at.x, at.y);
        if (!v) { world.money += HIRE_DAY_PRICE; return 'Bezorging mislukt, geld terug'; }
        v.rented = true;
        hire.key = key; hire.v = v; hire.until = (world.time || 0) + HIRE_DAY_S; hire.warned = false;
        return `${sp.label} staat voor de deur, een speldag lang. Veel werkplezier!`;
      },
    });
  }
  if (active) {
    const near = dist(hire.v.x, hire.v.y, shop.x, shop.y) < HIRE_RETURN_R;
    items.push({
      id: 'h-terug', label: 'Gehuurde trekker terugbrengen', desc: 'Klaar met werken? Zet hem bij de deur: dan is de huur afgelopen (geen geld terug voor de rest van de dag).',
      price: 0, plain: true, tag: 'Gehuurd',
      disabled: hire.v.driver === 'player' ? 'Stap eerst uit' : near ? '' : 'Rij hem eerst naar het terrein van Ome Harm',
      buy() {
        if (!hire.v || hire.v.driver === 'player' || dist(hire.v.x, hire.v.y, shop.x, shop.y) >= HIRE_RETURN_R) return null;
        hireEnd(world, '');
        return 'Teruggebracht. Ome Harm bedankt: tot de volgende oogst';
      },
    });
  }
  items.push(hireInfoItem());
  return [{ title: 'Te huur: trekker voor het land', note: 'Boer worden zonder trekker te kopen? Huur er een.', items }];
}

// The routes to a tractor in one place (the farm itself: boerderijui.js, not touched here).
export function hireInfoItem() {
  return {
    id: 'h-uitleg', label: 'Boeren zonder eigen trekker', plain: true, price: 0,
    desc: 'Drie wegen naar het land: hier een trekker kopen (€1.500) of een dag huren (€25); in Pauzemenu > Boerderij machines per speldag huren (de Wierdetrekker vanaf €60) of de loonwerker een klus laten doen; of de bijbaan Eigen boerderij bij Hoogkerk starten, daar zit de machine bij.',
    buy() { return ''; },
  };
}

function weaponItem(world, w) {
  const h = terugHouder(); // besluit 13 (13-12): een wapen of munitie draait binnen 60 s terug en geeft je geld terug; de aankoop telt niet in de tellers
  const prev = world.ammo[w.key], prevWeapon = world.weapon;
  const terug = { undoMs: UNDO_MS_LANG, undo: () => h.undo(), settle: () => h.settle() };
  const have = world.ammo[w.key] || 0;
  const owned = Number.isFinite(world.ammo[w.key]) && (have > 0 || !w.melee); // een wapen met 0 patronen blijft van jou (#437)
  if (w.melee) {
    return {
      id: 'w-' + w.key, label: w.label, desc: w.desc, price: owned ? 0 : w.gun, tag: owned ? 'In bezit' : '',
      preview: { kind: 'weapon', weapon: w.key }, stats: weaponStats(w.key, w),
      disabled: owned ? 'Heb je al' : broke(world, w.gun), ...terug,
      buy() {
        if (!pay(world, w.gun)) return null;
        world.ammo[w.key] = 1;
        if (world.weapon === 'fists') world.weapon = w.key;
        h.zet(() => weaponUndo(world, w.key, prev, prevWeapon, 1));
        return `${w.label} gekocht. Toets 1 om te wisselen`;
      },
    };
  }
  const unit = w.unit || 'patronen';
  // een pak dat niet meer past kost een evenredig deel: je betaalt niet de volle prijs voor een paar patronen (ammorules.js)
  const winst = munitieWinst(have, w.ammo, w.cap);
  const price = owned ? munitiePrijs(w.ammoPrice, w.ammo, winst) : w.gun;
  return {
    id: 'w-' + w.key,
    label: owned ? `${w.label.split(' ')[0]}: ${unit} erbij` : w.label,
    desc: owned ? `+${winst} ${unit}${winst < w.ammo ? ' (past nog)' : ''} · nu ${have}` : `${w.desc} · met ${w.ammo} ${unit}`,
    price, preview: { kind: 'weapon', weapon: w.key }, stats: weaponStats(w.key, w),
    effect: owned ? `${have} → ${have + winst} ${unit}` : '',
    disabled: have >= w.cap ? 'Zak zit vol' : broke(world, price), ...terug,
    buy() {
      if (!pay(world, price)) return null;
      world.ammo[w.key] = Math.min(w.cap, have + w.ammo);
      h.zet(() => weaponUndo(world, w.key, prev, prevWeapon, world.ammo[w.key]));
      // een net gekocht wapen neem je meteen in de hand; patronen erbij laten je wapen zoals het was
      if (!owned || world.weapon === 'fists' || !(world.ammo[world.weapon] > 0)) world.weapon = w.key;
      return owned ? `${w.ammo} ${unit} erbij` : `${w.label} gekocht. Voorzichtig ermee, jong`;
    },
  };
}

const KNALLERS = new Set(['carbidbus', 'vuurwerk', 'waterpistool']);

// G47: the snack bar sells the frituurschep from behind its counter, to whoever plays in his own game (Samen spelen: a guest
// buys no weapons in someone else's world, coopgast.js).
export function snackScoopSections(world) {
  if (world.coopRole === 'client') return [];
  const w = WEAPON_STOCK.find((x) => x.key === 'frituurschep');
  return w ? [{ title: 'Van achter de toonbank', note: 'Toets 1 wisselt tussen vuisten en wat je hebt', items: [weaponItem(world, w)] }] : [];
}

// The weapon menu of a shop type (G47): Pang & Zo ('wapens'), the jachtwinkel ('jacht') or the garagebox.
export function weaponSections(world, type = 'wapens') {
  const mine = WEAPON_STOCK.filter((w) => weaponShop(w.key) === type);
  if (type === 'jacht') {
    return [{ title: 'Jachtgeweren & patronen', note: 'Legaal, met vergunning. Toets 3 wisselt je lange wapens', items: mine.map((w) => weaponItem(world, w)) }];
  }
  if (type === 'garagebox') {
    return [{ title: 'Uit de kisten', note: 'Contant, geen bonnetje. Ze vallen op: de politie komt sneller als je schiet', items: mine.map((w) => weaponItem(world, w)) }];
  }
  const guns = mine.filter((w) => !w.melee && !KNALLERS.has(w.key)).map((w) => weaponItem(world, w));
  const knallers = mine.filter((w) => KNALLERS.has(w.key)).map((w) => weaponItem(world, w));
  const melee = mine.filter((w) => w.melee).map((w) => weaponItem(world, w));
  const vest = (amount, price, label, desc) => ({
    id: 'armor-' + amount, label, desc: `${desc} · pantser nu ${Math.round(world.armor)}`, price,
    preview: productPreview(amount >= 100 ? 'vest' : 'bodywarmer'), stats: [armorStat(world, amount)], effect: `+${amount} pantser`,
    disabled: world.armor >= 100 ? 'Pantser is al vol' : broke(world, price),
    buy() {
      if (!pay(world, price)) return null;
      bagArmor(world);
      world.armor = Math.min(100, world.armor + amount);
      return `${label} aangetrokken`;
    },
  });
  return [
    { title: 'Wapens & munitie', items: guns },
    { title: 'Knallers & spetters', note: 'Toets 4 voor bus en pijlen, 2 voor het waterpistool', items: knallers },
    { title: 'Slag- en stootwerk', note: 'Toets 1 wisselt tussen vuisten en wat je hebt', items: melee },
    { title: 'Bescherming', items: [vest(50, 50, 'Bodywarmer met plaatjes', '+50 pantser'), vest(100, 90, 'Kogelwerend vest', 'Volle bescherming')] },
  ];
}

function currentChar(world) {
  return hoofdspeler(world).character === 'anita' ? 'anita' : 'tammo';
}

// #1671: de wijk van een winkel uit zijn sleutel (naam|x,y), of null (een winkel zonder plek of buiten elke wijk houdt zijn eigen aanbod)
function wijkVanWinkel(world, shopKey) {
  const m = typeof shopKey === 'string' ? /\|(-?\d+),(-?\d+)$/.exec(shopKey) : null;
  if (!m || !world || !world.map || !world.map.meta) return null;
  try { const wk = districtAt(world.map.meta.neighbourhoodPoints || [], +m[1], +m[2]); return wk ? wk.name : null; } catch (e) { return null; }
}
// The shared bits the clothing menus (clothingpanel.js) need from this file: money, the character, the preview, the look.
function clothingCtx(world, shopKey = null) {
  const ch = currentChar(world);
  const app = () => (ch === 'anita' ? ANITA_APPEARANCE : TAMMO_APPEARANCE);
  const jasDicht = (piece) => { const x = parsePiece(piece); if (x && x.item.slot === 'outer') sfxEvent(world, 'zipper_pull'); }; // SFX ronde 6: een jas gaat dicht
  return {
    ch, name: ch === 'anita' ? 'Tessa' : 'Tammo', shopKey, hexCss,
    wijk: wijkVanWinkel(world, shopKey), // #1671: de stijl van de wijk kleurt het aanbod (plekkleding.js)
    day: world && world.calendar && Number.isFinite(world.calendar.day) ? world.calendar.day : 1, // calendarday.js: world.calendar.day
    broke: (price) => broke(world, price),
    pay: (price) => pay(world, price),
    sound: (key) => clothingSfx(world, key), // clothingsfx.js: ritselen, rits, gordijn (lokaal)
    copy: (text) => { try { if (typeof navigator !== 'undefined' && navigator.clipboard) navigator.clipboard.writeText(text); } catch (e) { /* een kopie is een extraatje */ } },
    // a worn outfit on the player's own figure, for the shop preview and the fitting room (drag turns it)
    previewOf: (worn) => ({ kind: 'person', look: { ...app(), ...outfitToLook(worn, baseLook ? baseLook[ch] : app()) } }),
    // een los stuk of een set zonder personage (clothingpreview.js): wat een lijst toont is het stuk zelf, niet Tammo (eigenaar 22-11)
    pieceOf: (piece) => stukSpec(piece),
    setOf: (pieces) => setSpec(pieces),
    // de winkel: het stuk (of de set) links, het personage met het stuk aan rechts (clothingpreview.js, soort 'piecefig')
    duoOf: (what, worn) => ({ kind: 'piecefig', ...what, look: { ...app(), ...outfitToLook(worn, baseLook ? baseLook[ch] : app()) } }),
    apply: (stars) => {
      if (!syncHeistOutfit()) applyLooks();
      clothesRustle(world);
      return stars ? shakeWanted(world, stars) : false;
    },
    // the kraak's black is bought for both of them, and both wear it at once
    onSet: (set) => { if (set.key === 'incognito') for (const c of ['tammo', 'anita']) for (const q of setKeyFor(c, 'incognito').pieces) givePiece(c, q); },
    onWear: (piece) => { recordUnique(world, 'kledingStukken', piece); noteClothingAchievements(world); jasDicht(piece); },
    // besluit 12 (13-12): een kledingaankoop draait binnen 60 s terug (clothingpanel.js); de prestaties (wearRecord) tellen pas daarna
    undoMs: UNDO_MS_LANG, terug: terugHouder, snapshot: wardrobeSnapshot, restore: wardrobeRestore,
    wearSfx: jasDicht,
    wearRecord: (piece) => { recordUnique(world, 'kledingStukken', piece); noteClothingAchievements(world); },
  };
}

// SFX ronde 6: ritselen van stof bij aan- of uitdoen (alleen jij hoort het: sfxmap.js clothes_rustle is lokaal). Eén keer per handeling:
// de menu's, de lijst Spullen en de wisseltoets komen hier uit, de afkoeltijd van de tabel vangt een tweede aanroep op.
function clothesRustle(world) { sfxEvent(world || worldRef, 'clothes_rustle'); }

// Prestaties voor kleding (achievements.js): een nieuwe look (eerste stuk), een hele kast (elk soort stuk) en een complete set.
function noteClothingAchievements(world) {
  for (const ch of ['tammo', 'anita']) {
    for (const p of ownedPieces(ch)) { const x = parsePiece(p); if (x) recordUnique(world, 'kledingItems', x.item.id); }
    for (const id of completeSetIds(ch)) recordUnique(world, 'kledingSets', id);
  }
}

// For Spullen (spullen.js): the figure of one character in a worn map, and wearing or taking off straight from the list.
export function clothingLook(ch, worn) {
  const app = ch === 'anita' ? ANITA_APPEARANCE : TAMMO_APPEARANCE;
  return { ...app, ...outfitToLook(worn, baseLook ? baseLook[ch] : app) };
}
// The quick-change key (6, player.js): on to the next saved outfit, on foot, anywhere. The story's outfit wins while it lasts.
let lastCycleAt = -Infinity;
let offKit = null;
// Toets 6 is ook een cijfer in menu's en minigames (winkelmenu, bakronde): dan wisselt hij niets.
export function outfitKeyBusy(world) {
  try { if (isShopOpen() || bakeBezig() || isCinematicActive()) return true; } catch (e) { /* zonder DOM */ }
  return !!(world && (world.activityGame || world.paused || world.uiPaused || world.padelGame || world.pigeonMode));
}
function cycleOutfit(world, dir = 1) {
  if (outfitKeyBusy(world)) return false;
  const now = world.time || 0;
  if (cooldownBusy(now, lastCycleAt, 0.6)) return false;
  lastCycleAt = now;
  if (storyLookKey()) { world.addMessage('Het verhaal bepaalt nu wat je aanhebt', 3); return false; }
  if (kitActive(currentChar(world))) { const ex = kitExtrasOf(currentChar(world)); world.addMessage(ex && ex.werk ? 'Je draagt je werkkleding; na je dienst krijg je je eigen kleren terug' : 'Je draagt het clubtenue; na de wedstrijd krijg je je eigen kleren terug', 3); return false; }
  const ch = currentChar(world);
  const voor = wornPieces(ch);
  const r = cyclePreset(ch, dir);
  if (!r.ok) { world.addMessage(r.reason, 3.5); return false; }
  if (!syncHeistOutfit()) applyLooks();
  clothesRustle(world);
  shakeWanted(world, disguiseStars(voor, wornPieces(ch), { ch, stealth: setBonus(ch).stealth })); // golf4-g2: alleen een ander bovenstuk of een hele set telt
  clothingSfx(world, 'clothes_rustle');
  world.addMessage(outfitMessageFor(r.name, r.missing || []), 2.5);
  return true;
}

export function wearClothing(world, ch, piece, { heleSet = false } = {}) {
  const r = wearPiece(ch, piece);
  if (!r.ok) return r.reason;
  if (!syncHeistOutfit()) applyLooks();
  clothesRustle(world);
  const px = parsePiece(piece);
  shakeWanted(world, heleSet ? Math.max(1, setBonus(ch).stealth) : px && pieceDisguises(px.item.slot) ? 1 : 0); // golf4-g2: een bandje of bril is geen vermomming
  return `${(parsePiece(piece) || { item: { label: 'Kleding' } }).item.label} aan`;
}
export function takeOffClothing(ch, slot) {
  const r = takeOffSlot(ch, slot);
  if (!r.ok) return r.reason;
  if (!syncHeistOutfit()) applyLooks();
  clothesRustle(null);
  return 'Uitgedaan';
}

// A clothing shop: its own daily stock (clothing.js shopStock), sets, fitting in the preview.
function clothingShopSections(world, s) {
  const key = s ? `${s.name}|${Math.round(s.x)},${Math.round(s.y)}` : 'kleding';
  return shopSections(clothingCtx(world, key));
}

// The wardrobe at home (home.js, safehuizen.js): the pieces you own, per person, aan of uit. Not tied to one flat: the wardrobe goes
// with the person, so every home the story gives you opens the same one.
export function wardrobeMenu(world) {
  const ch = currentChar(world);
  const name = ch === 'anita' ? 'Tessa' : 'Tammo';
  return { name: 'Kledingkast', type: 'kleding', tagline: `Kast van ${name}: alles wat je ooit gekocht hebt, netjes op een hangertje`, color: '#2f6fb0', sections: () => wardrobeSections(clothingCtx(world)) };
}

// The fitting room of a clothing shop (interiors.js, case 'passen'): the stock of this shop and day to try on, your own wardrobe, the five
// outfits and their codes in one menu. `key` is the shop's own (name and place), so its stock is the same as at the counter.
// The key of a shop of the game (the stock is the same as at its counter) or the plain key of a generic building.
const shopKeyOf = (k) => (k && typeof k === 'object' ? `${k.name}|${Math.round(k.x)},${Math.round(k.y)}` : k);
export function fittingRoomMenu(world, key) {
  const ch = currentChar(world);
  const name = ch === 'anita' ? 'Tessa' : 'Tammo';
  return { name: 'Pashokje', type: 'kleding', tagline: `Gordijn dicht, spiegel aan: ${name} past en bewaart`, color: '#2f6fb0', sections: () => fittingSections(clothingCtx(world, key || 'kleding')), refund: (paid) => refundPurchase(world, paid) };
}
// Opens it from an interior: the curtain sounds, the menu comes up. The police at the door keep you out (like at the counter); a guest of a
// Samen spelen game has his own wardrobe, so the room is open to him too (nothing here is the host's).
export function openFittingRoom(world, key, x, y) {
  if (!world || isShopOpen() || isCinematicActive()) return false;
  if (policeWatching(world)) { world.addMessage('Het pashokje blijft dicht: de politie staat voor de deur', 3); return true; }
  prepareStoryShop();
  clothingSfx(world, 'curtain_pull', x, y);
  openShopMenu(world, fittingRoomMenu(world, shopKeyOf(key)));
  return true;
}
// The counter of a clothing interior that is no shop of the game (a generic shop in a building): the same stock and menu as a clothing
// shop, kept per building by `key`.
export function openClothingCounter(world, key, name = 'Kledingwinkel') {
  if (!world || isShopOpen() || isCinematicActive()) return false;
  if (policeWatching(world)) { world.addMessage(`${name} gooit de deur op slot. Eerst de politie kwijt!`, 3); return true; }
  prepareStoryShop();
  openShopMenu(world, { name, type: 'kleding', tagline: 'Losse stukken in elke kleur, passen kan in het pashokje', color: '#2f6fb0', sections: () => shopSections(clothingCtx(world, key)), refund: (paid) => refundPurchase(world, paid) });
  return true;
}

// The chair of a hairdresser interior that is no shop of the game (a generic salon in a building): the same menu as the barber of the game (#1525).
export function openHairCounter(world, name = 'Kapsalon') {
  if (!world || isShopOpen() || isCinematicActive()) return false;
  if (policeWatching(world)) { world.addMessage(`${name} gooit de deur op slot. Eerst de politie kwijt!`, 3); return true; }
  prepareStoryShop();
  openShopMenu(world, { name, type: 'kapper', tagline: SHOP_TYPES.kapper.tagline, color: SHOP_TYPES.kapper.color, sections: () => hairSections(world), refund: (paid) => refundPurchase(world, paid) });
  return true;
}

function shakeWanted(world, stars) {
  if (!(stars > 0)) return false;   // golf4-g2: geen ander bovenstuk, geen vermomming: ook geen afkoeltijd en geen vraag aan de host
  // Samen spelen (G45): de sterren van een gast staan bij de host (coopgezocht.js); hij vraagt het daar, de host beslist met dezelfde regels
  if (world.coopRole === 'client') return typeof world.coopVermom === 'function' ? !!world.coopVermom(stars) : false;
  if (world.wanted <= 0 || policeWatching(world) || cooldownBusy(world.time, state.lastStealthAt, OUTFIT_WANTED_COOLDOWN)) return false;
  state.lastStealthAt = world.time;
  world.wanted = Math.max(0, world.wanted - stars);
  world.wantedDecayTimer = 0;
  return true;
}

function hairSections(world) {
  const ch = currentChar(world);
  const cur = parseHair(getHair(ch));
  const naturel = baseLook[ch].hair;
  const reaction = (style, color) => hairReaction(ch, style, color);
  // besluit 12 (13-12): een kapsel draait binnen 60 s terug; het telt pas in de prestaties (kapsels) als dat niet meer kan
  const h = terugHouder();
  const terug = { undoMs: UNDO_MS_LANG, undo: () => h.undo(), settle: () => h.settle() };
  const change = (style, color, price, text) => {
    if (!pay(world, price)) return null;
    setHair(ch, style, color);
    applyLooks();
    h.zet(() => { setHair(ch, cur.style, cur.color); applyLooks(); return true; }, () => { recordUnique(world, 'kapsels', `${ch}:${style}.${color}`); ontgrendelHaar(ch, style, color); }); // karaktermaker: pas als het niet meer terug kan staat dit haar ook in de kast
    playHair(world, style, color !== cur.color); // schaar, tondeuse of föhn
    return `${cutLine(style, color !== cur.color, Math.floor(world.time || 0))} ${text} ${reaction(style, color)}`;
  };
  const colors = HAIR_COLORS.map((c) => ({
    id: 'h-' + c.id, label: c.label, desc: c.id === 'naturel' ? 'Terug naar je eigen kleur' : 'Verven, föhnen, klaar',
    price: c.price, tag: cur.color === c.id ? 'Nu' : '', swatch: [hexCss(c.hair ?? naturel)],
    preview: haarSpec(cur.style, ch, c.hair ?? naturel), // het kapsel op een neutrale kop: de kleur zie je, niet het gezicht van Tammo
    disabled: cur.color === c.id ? 'Heb je al' : colorBlock(cur.style) || broke(world, c.price), ...terug,
    buy: () => change(cur.style, c.id, c.price, `Haar ${c.label.toLowerCase()}.`),
  }));
  const styleItem = ([id, label]) => ({
    id: 'hs-' + id, label, desc: ch === 'tammo' ? 'Onder de pet, maar jij weet het' : 'Knippen en stylen',
    price: hairPrice(id), tag: cur.style === id ? 'Nu' : '',
    preview: haarSpec(id, ch, parseHair(`${id}.${cur.color}`).hex ?? naturel),
    disabled: cur.style === id ? 'Heb je al' : broke(world, hairPrice(id)), ...terug,
    buy: () => change(id, cur.color, hairPrice(id), `${label}: de kapper is tevreden.`),
  });
  // de kapsels in groepen (kort, lang, krullen, opgestoken), zodat 17 stijlen geen muur worden
  const groups = hairGroups(HAIR_STYLES[ch]).map((g) => ({ title: g.title, items: g.items.map(styleItem) }));
  return [{ title: 'Haarkleur', items: colors }, ...groups];
}

const STOCK_GROUPS = {
  auto: [['Occasions', ['Hatchback', 'Barrel', 'Sedan', 'Stationwagen', 'SUV', 'Sportwagen', 'Taxi', 'Pick-up']], ['Bedrijfswagens', ['Bestelbus', 'Bestelbusje', 'Vrachtwagen', 'Midibus', 'Stadsbus']], ['Bijzondere voertuigen', null]],
  fietsen: [['Tweewielers', null]],
  boot: [['Boten te koop', null]],
  heli: [['Helikopters', null]],
};

function stockItem(world, key, sp, shop) {
  const owned = state.vehicles.some((o) => o.key === key);
  const preview = { kind: sp.kind, model: sp.model, color: sp.color, nameIdx: sp.nameIdx, flags: sp.flags || null };
  const stats = vehicleStats(sp.model, sp.kind);
  if (sp.unlock) {
    const met = unlockMet(sp);
    return {
      id: 'v-' + key, label: sp.label, desc: owned ? `${sp.desc} · staat in je garage, bestel hem via je telefoon` : `${sp.desc} · ${VEHICLE_UNLOCKS[sp.unlock].text}`,
      price: 0, swatch: [sp.color], tag: owned ? 'Van jou' : met ? 'Vrijgespeeld' : 'Op slot', preview, stats,
      disabled: owned ? 'Heb je al' : met ? '' : 'Nog op slot',
      buy() {
        if (state.vehicles.some((o) => o.key === key) || !unlockMet(sp)) return null;
        const v = deliver(world, key, sp.color, shop);
        if (v && world.coopRole === 'client') return `${sp.label} staat in je garage. Laat hem bezorgen via je telefoon`;
        return v ? `${sp.label} staat voor de deur. Verdiend, niet gekocht` : 'Bezorging mislukt, probeer het straks nog eens';
      },
    };
  }
  // G16: met het vliegbrevet (alle lessen van De Windwijzer) is een helikopter goedkoper (vliegschoolrules.js brevetPrijs)
  const prijs = brevetPrijs(sp.price, sp.kind, isUnlocked('vlieg_brevet'));
  const korting = !owned && prijs < sp.price ? ' · met je brevet 25% korting' : '';
  return {
    id: 'v-' + key, label: sp.label, desc: owned ? `${sp.desc} · staat in je garage, bestel hem via je telefoon` : `${sp.desc} · ${sp.kind === 'boat' ? 'ligt klaar aan de steiger' : sp.kind === 'heli' ? 'staat klaar op het platform' : 'wordt voor de deur gezet'}${korting}`, price: prijs,
    swatch: [sp.color], tag: owned ? 'Van jou' : korting ? 'Brevetkorting' : '', disabled: owned ? 'Heb je al' : broke(world, prijs), preview, stats,
    buy() {
      if (state.vehicles.some((o) => o.key === key) || !pay(world, prijs)) return null;
      const v = deliver(world, key, sp.color, shop);
      if (!v) { world.money += prijs; return 'Bezorging mislukt, geld terug'; }
      if (v === GAST_KOOP) return `${sp.label} is van jou. ${GAST_KOOP.tekst}`;
      if (sp.kind === 'heli') return `${sp.label} staat op het platform achter de kiosk. Stap in en vlieg hem naar het helidek op jullie flat`;
      return `${sp.label} ${sp.kind === 'boat' ? 'ligt aan de steiger' : 'staat voor de deur'}. Van jou, voorgoed: via je telefoon laat je hem overal afleveren`;
    },
  };
}

export function vehicleSections(world, type, shop) {
  const stock = Object.entries(VEHICLE_STOCK).filter(([, sp]) => sp.shop === type);
  const sections = [];
  const used = new Set();
  for (const [title, types] of STOCK_GROUPS[type] || [['Te koop', null]]) {
    const pick = stock.filter(([key, sp]) => !used.has(key) && (!types || types.includes(sp.type)));
    for (const [key] of pick) used.add(key);
    if (pick.length) sections.push({ title, items: pick.map(([key, sp]) => stockItem(world, key, sp, shop)) });
  }
  const mine = state.vehicles.filter((o) => o.spec.shop === type);
  if (mine.length) {
    sections.push({
      title: 'Jouw voertuigen',
      items: mine.map((o, i) => {
        const boat = o.spec.kind === 'boat', heli = o.spec.kind === 'heli' && !!shop.pad;
        const spot = heli ? shop.pad : boat && shop.water ? shop.water : shop;
        const here = o.v && world.vehicles.includes(o.v) && dist(o.v.x, o.v.y, spot.x, spot.y) < 40;
        const fee = o.lost ? replacementFee(o) : afleverPrijs(o.v && world.vehicles.includes(o.v) ? dist(o.v.x, o.v.y, spot.x, spot.y) : 0); // golf4-g1 (B11): de prijs volgt de afstand
        return {
          id: 'mine-' + i, label: o.spec.label, desc: here ? 'Staat al voor de deur' : o.lost ? 'Afgeschreven: eigen risico, dan staat er een nieuwe voor de deur' : boat ? 'Laat hem naar deze steiger varen' : heli ? 'Laat hem hier op het platform zetten' : 'Laat hem hier voor de deur zetten',
          price: fee, tag: o.lost ? 'Afgeschreven' : 'Van jou', swatch: [o.color],
          preview: { kind: o.spec.kind, model: o.spec.model, color: o.color, nameIdx: o.spec.nameIdx, flags: o.spec.flags || null }, stats: vehicleStats(o.spec.model, o.spec.kind),
          disabled: here ? 'Staat al hier' : o.v && o.v.driver === 'player' ? 'Je zit erop' : broke(world, fee),
          buy() {
            if (!pay(world, fee)) return null;
            const at = heli ? { ...shop.pad, z: PAD_DECK } : boat && shop.water ? shop.water : deliveryPoint(world.map, shop, o.spec.kind === 'car');
            if (o.v) removeFromWorld(world, o.v);
            o.v = spawnOwned(world, o, at.x, at.y, boat || heli ? at.angle : null, at.z);
            if (!o.v) { world.money += fee; return 'Bezorging mislukt, geld terug'; }
            o.lost = false;
            return `${o.spec.label} ${boat ? 'ligt aan de steiger' : heli ? 'staat op het platform' : 'wordt voor de deur gezet'}`;
          },
        };
      }),
    });
  }
  return sections;
}

const HEADLINES = [
  'Martinitoren staat nog steeds scheef, zegt niemand',
  'Duif steelt eierbal op de Vismarkt, dader voortvoluchtig',
  'Student vindt fiets terug na drie jaar: "Hij stond gewoon waar ik hem liet"',
  'Grote Markt eindelijk af, bouwhekken voortaan kunstwerk',
  'Groninger zegt "moi" tegen toerist, toerist zegt "moi" terug: vriendschap voor het leven',
  'Wind in Grunn weer tegen, ook op de terugweg',
  'Gemeente onderzoekt waarom alle fietsen zwart zijn',
  'Eierbal uitgeroepen tot werelderfgoed, Drenthe protesteert',
];

function draw(table) {
  let r = Math.random();
  for (const [p, prize] of table) {
    if (r < p) return prize;
    r -= p;
  }
  return 0;
}

// Spaarkaart: every purchase at Rook & Geluk except the scratch cards and
// lottery tickets earns a stamp, a full card is traded in for a fixed prize.
const STAMP_CARD = 10;
const STAMP_PRIZE = 10;

function stamped(item) {
  const buy = item.buy;
  return {
    ...item,
    buy() {
      const res = buy.call(this);
      if (res == null) return res;
      state.stamps = Math.min(STAMP_CARD, state.stamps + 1);
      const note = state.stamps >= STAMP_CARD ? 'Spaarkaart vol!' : `Stempel ${state.stamps}/${STAMP_CARD}`;
      return typeof res === 'string' ? `${res} · ${note}` : { ...res, text: `${res.text} · ${note}` };
    },
  };
}

function stampCardItem(world) {
  const full = state.stamps >= STAMP_CARD;
  return {
    id: 'spaarkaart', preview: productPreview('spaarkaart'), label: 'Volle spaarkaart inleveren',
    desc: `Elke aankoop hier is een stempel. Bij ${STAMP_CARD} stempels krijg je ${euro(STAMP_PRIZE)}`, price: 0, plain: true, verb: `Inleveren voor ${euro(STAMP_PRIZE)}`, keepFocus: true,
    stats: [{ label: 'Stempels', v: state.stamps / STAMP_CARD, to: null, text: `${state.stamps}/${STAMP_CARD}` }],
    effect: `${euro(STAMP_PRIZE)} bij een volle kaart`,
    disabled: full ? '' : `Nog ${STAMP_CARD - state.stamps} stempels tot een volle kaart`,
    buy() {
      if (state.stamps < STAMP_CARD) return null;
      state.stamps = 0;
      noteMoney('Winkels'); // S1 (#1475): de spaarkaart verrekent met de winkeluitgaven, niet bij Overig
      world.money += STAMP_PRIZE;
      recordStat(world, 'stampCards');
      return { text: `Kaart vol, ${euro(STAMP_PRIZE)} voor jou. Hier is een nieuwe`, tone: 'win' };
    },
  };
}

function tabakSections(world) {
  const gamble = (id, label, desc, price, table, big, look) => ({
    id, label, desc, price, disabled: broke(world, price), keepFocus: true,
    preview: productPreview(id), effect: `Hoofdprijs ${euro(big)}`, reveal: look,
    buy() {
      if (!pay(world, price)) return null;
      const prize = draw(table);
      world.money += prize;
      if (!prize) return { text: 'Niks. Volgende keer beter, jong', tone: 'lose', prize };
      return { text: prize >= big ? `JACKPOT! ${euro(prize)} gewonnen!` : `Joa! ${euro(prize)} gewonnen`, tone: prize >= big ? 'jackpot' : 'win', prize };
    },
  });
  const snack = (id, label, desc, price, hp) => foodItem(world, id, label, desc, price, hp, id, () => `${label} naar binnen gewerkt`);
  const paper = {
    id: 'krant', preview: productPreview('krant'), label: 'Grunneger Kwebbelkrant', desc: 'De krant van vandaag, met de kop van de dag', price: 2, keepFocus: true,
    disabled: broke(world, 2),
    buy() {
      if (!pay(world, 2)) return null;
      return { text: 'Kop van de dag: ' + HEADLINES[Math.floor(Math.random() * HEADLINES.length)], tone: 'win' };
    },
  };
  const card = {
    id: 'kaart', preview: productPreview('kaart'), label: 'Ansichtkaart Martinitoren', desc: '"Groeten uit Grunn", met een duif die net iets laat vallen', price: 1, keepFocus: true,
    disabled: broke(world, 1),
    buy() {
      if (!pay(world, 1)) return null;
      return 'Kaartje gekocht. Oma is er blij mee';
    },
  };
  // playtest 19-12: een streekkaart onthult de wijde omgeving op je eigen kaart (fogmask.js MAP_BUY_R); per speler, ook als gast
  const streekkaart = {
    id: 'streekkaart', preview: productPreview('kaart'), label: 'Streekkaart van de omgeving', desc: 'Zet de wegen en plekken in de wijde omtrek op je kaart', price: 15, keepFocus: true,
    disabled: broke(world, 15),
    buy() {
      if (!pay(world, 15)) return null;
      const p = hoofdspeler(world);
      return p && revealMapPurchase(p.x, p.y) ? 'De omgeving staat nu op je kaart' : 'Deze omgeving stond al op je kaart';
    },
  };
  const strip = {
    id: 'strip', preview: productPreview('strip'), label: 'Stripboek "Tammo en de Eierbal"', desc: 'Deel 12: de Grote Markt-koers', price: 7, keepFocus: true,
    disabled: broke(world, 7),
    buy() {
      if (!pay(world, 7)) return null;
      return 'Uit in één zit. Spannend einde!';
    },
  };
  return [
    { title: 'Geluk', items: [
      gamble('scratch', 'Kraskaart "Grunneger Gokje"', 'Krassen maar! Hoofdprijs €500', 5, SCRATCH, 500, { title: 'GRUNNEGER GOKJE', bg: '#c23f78' }),
      gamble('lot', 'Stadsloterij-lot', 'Trekking meteen. Hoofdprijs €2.500', 25, LOTTERY, 2500, { title: 'STADSLOTERIJ', bg: '#b8902a' }),
      gamble('duif', 'Duivenkraslot', 'Kras de duif vrij. Hoofdprijs €150', 2, SCRATCH_SMALL, 150, { title: 'DUIVENKRASLOT', bg: '#4a6a8a' }),
    ] },
    { title: 'Lezen & sturen', items: [paper, streekkaart, strip, card].map(stamped) },
    { title: 'Snoep & snacks', items: [
      snack('eierbal', 'Eierbal', 'Warm uit de automaat naast de deur', 6, 10),
      snack('koek', 'Grunneger koek', 'Plak kruidkoek voor onderweg', 4, 6),
      snack('drop', 'Zak zoute drop', 'Dubbelzout, voor de echte Stadjer', 2, 4),
      snack('kauwgom', 'Kauwgom "Frisse Adem"', 'Voor na de eierbal', 1, 1),
    ].map(stamped) },
    { title: 'Spaarkaart', note: `${state.stamps}/${STAMP_CARD} stempels`, items: [stampCardItem(world)] },
  ];
}

// EIKEA: the blue box at the Sontweg, a parody with Gronings product names.
function eikeaSections(world) {
  const food = (id, label, desc, price, hp) => foodItem(world, id, label, desc, price, hp, id, () => `${label}: smakelijk!`);
  const joke = (id, label, desc, price, line) => ({
    id, label, desc, price, keepFocus: true, disabled: broke(world, price), preview: productPreview(id),
    buy() { return pay(world, price) ? line : null; },
  });
  return [
    { title: 'Restaurant', items: [
      food('ballen', 'Gehaktballetjes "Kötbullen"', 'Tien stuks met jam en jus', 6, 25),
      food('hotdog', 'Hotdog bij de kassa', 'Eentje voor onderweg, één euro', 1, 6),
      food('eierbal', 'Eierbal "Äggbål"', 'Zweeds? Nee hoor, gewoon Gronings', 4, 12),
    ] },
    { title: 'Woonafdeling', note: furnitureShop.note(), items: furnitureShop.items(world, { pay: (p) => pay(world, p), broke: (p) => broke(world, p), preview: productPreview }) },
    { title: 'Bij de uitgang', items: [
      {
        id: 'tas', label: 'Grote blauwe tas', desc: 'Onverwoestbaar. Werkt ook als pantser (+10)', price: 1, keepFocus: true,
        preview: productPreview('tas'), stats: [armorStat(world, 10)], effect: '+10 pantser',
        disabled: world.armor >= 100 ? 'Pantser is al vol' : broke(world, 1),
        buy() {
          if (!pay(world, 1)) return null;
          const before = world.armor, bag = bagArmor(world);
          world.armor = Math.min(100, world.armor + 10);
          world.armorBag = bag + (world.armor - before); // the pawn shop does not buy bags (vestResale, #1296)
          return 'Blauwe tas om je heen: je voelt je onoverwinnelijk';
        },
      },
      joke('potlood', 'Klein potloodje', 'Gratis mee, iedereen neemt er tien', 0, 'Tien potloodjes in je zak. Niemand zag het'),
    ] },
  ];
}

function paintShop(world) {
  return {
    name: 'Spuit & Klaar', type: 'spuit', tagline: 'Nieuwe kleur, nieuwe kans. Klaar terwijl je wacht', color: SHOP_TYPES.spuit.color,
    refund: (paid) => refundPurchase(world, paid),
    sections: () => {
      const v = hoofdspeler(world).inVehicle;
      if (!v) return [];
      const cur = (v.model && v.model.color || '').toLowerCase();
      const koel = wantedClearCooldownLeft(world);
      const PAINT_PRICE = paintCost(world.wanted);
      const kijkt = policeWatching(world);
      return [{
        title: 'Kies een kleur',
        note: kijkt ? 'De politie kijkt mee: eerst uit het zicht' : world.wanted > 0 ? (koel > 0 ? `De spuitcabine is nog ${Math.ceil(koel)} s afgekoeld` : `Een nieuwe kleur en de politie is je kwijt: €60 plus €40 per ster`) : '',
        items: PAINTS.map((p) => ({
          id: 'p-' + p.id, label: p.label, desc: 'Complete spuitbeurt, droog in een minuut', price: PAINT_PRICE,
          swatch: [p.color], tag: cur === p.color ? 'Nu' : '',
          // selecting a colour shows your own vehicle in it before you pay
          preview: vehiclePreviewOf(v, p.color),
          disabled: (p.reward && collectHook.paintLock(p.id)) || (cur === p.color ? 'Heeft deze kleur al' : kijkt ? 'Niet met de politie erbij' : koel > 0 ? `Even wachten: ${Math.ceil(koel)} s` : broke(world, PAINT_PRICE)),
          // golf 3: een verkeerde kleur gaat er weer af, behalve als de spuitbeurt de politie afschudde (dat is waar je voor betaalde)
          ...(world.wanted > 0 || !cur ? {} : { undo() { if (v.wrecked || (v.model.color || '').toLowerCase() !== p.color) return false; repaint(world, v, cur); return true; } }),
          buy() {
            if ((p.reward && collectHook.paintLock(p.id)) || policeWatching(world) || !pay(world, PAINT_PRICE)) return null;
            repaint(world, v, p.color);
            if (world.wanted > 0) { world.wanted = 0; world.wantedDecayTimer = 0; markWantedCleared(world); }
            return `${p.label}: als nieuw!`;
          },
        })),
      }];
    },
  };
}

// --- looks -------------------------------------------------------------------

function applyLooks() {
  if (!baseLook) return;
  for (const ch of ['tammo', 'anita']) {
    const app = ch === 'tammo' ? TAMMO_APPEARANCE : ANITA_APPEARANCE;
    // the worn pieces (or the story's outfit) over the character's own colours; look carries what the model needs (top, shoes, hat ...)
    // and the hair (a part of the outfit, clothinghair.js: style and colour, or the character's own colour)
    Object.assign(app, baseLook[ch], outfitToLook(effectiveWorn(ch), baseLook[ch], kitExtrasOf(ch)));
    pasOverlayToe(app, ch); // karaktermaker: huid, lengte en ogen van de keuze van de speler (zonder keuze verandert er niets)
  }
  refreshCharacterMeshes();
  for (const o of state.vehicles) if (o.v) setRider(o.v);
  emitLocalOutfitChange(); // Samen spelen: de anderen zien de nieuwe kleding (coopnet.js)
}

function riderShirt() {
  const anita = worldRef && worldRef.player.character === 'anita';
  return hexCss((anita ? ANITA_APPEARANCE : TAMMO_APPEARANCE).shirt);
}

function setRider(v) {
  if (v.isBike || v.isScooter) v.model = { ...v.model, rider: riderShirt() };
}

// --- vehicles -------------------------------------------------------------------

function newVehicleId(nameIdx) {
  idSeq++;
  return 720000 + idSeq * 6 + nameIdx;
}

// De verhuursteigers zoals initShops ze plaatst, voor de bootaudit en de ankers van boatspots.js: [{ street, water, kiosk }].
export function bootSteigers(map, horeca = []) {
  const out = [];
  for (const street of BOAT_JETTIES) {
    const p = placeJetty(map, street, horeca, out);
    if (p && !out.some((q) => dist(q.x, q.y, p.x, p.y) < 150)) out.push({ ...p, street });
  }
  return out;
}

function removeFromWorld(world, v) {
  if (!v || v.driver === 'player') return;
  vergeetSlaap(world, v);
  const i = world.vehicles.indexOf(v);
  if (i >= 0) world.vehicles.splice(i, 1);
}

function nearestJetty(x, y) {
  let best = null, bd = Infinity;
  for (const s of shops) {
    if (s.type !== 'boot' || !s.water) continue;
    const d = dist(s.water.x, s.water.y, x, y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// Owned boats wait at the nearest Bootje Huren jetty (or right at x, y when
// that is open water, e.g. a jetty spot picked by ownedvehicles.js).
function spawnOwnedBoat(world, o, x, y, angle) {
  const map = world.map;
  const jetty = nearestJetty(x, y);
  const at = isInWater(map, x, y) ? { x, y, angle: angle ?? 0 } : jetty ? jetty.water : null;
  if (!at) return null;
  const poly = waterPolyAt(map, at.x, at.y);
  if (!poly) return null;
  const v = spawnBoatOnWater(map, poly, Math.random, { plek: false });   // (de plek is de steiger zelf, hieronder)
  if (!v) return null;
  v.x = at.x; v.y = at.y; v.angle = at.angle ?? 0;
  v.model = { ...o.spec.model, color: o.color };
  v.waterPoly = null;
  v.id = newVehicleId(o.spec.nameIdx);
  v.playerOwned = true;
  v.upgrades = [];
  Object.assign(v, o.spec.flags || {});
  v.speed = 0;
  world.vehicles.push(v);
  return v;
}

// A helicopter stands where it is put: z is the surface under its skids.
function spawnOwnedHeli(world, o, x, y, angle, z) {
  const sp = o.spec;
  const g = Number.isFinite(z) ? z : world.map.groundHeightAt ? world.map.groundHeightAt(x, y, 0) : 0;
  const v = makeHeli(x, y, g, angle ?? 0, { ...sp.model, color: o.color });
  Object.assign(v, sp.flags || {});
  v.id = newVehicleId(sp.nameIdx);
  v.playerOwned = true;
  v.upgrades = [];
  if (Number.isFinite(o.health)) v.health = Math.max(5, Math.min(100, o.health));
  if (o.flat === true) v.flat = true;
  world.vehicles.push(v);
  return v;
}

// Onderdelen uit de garage (tuningplan.js) komen mee terug als het voertuig opnieuw verschijnt.
function applyTuningTo(v, key) {
  try {
    const all = loadTuning(typeof localStorage !== 'undefined' ? localStorage : null, KEYS.tuning);
    if (key && all[key]) v.tuning = tuningEffects(all[key]);
  } catch (e) { /* zonder opslag geen onderdelen */ }
  // en het uiterlijk uit de pimp-werkplaats (vehiclelook.js, epic Autotuning #1155)
  const kind = lookKind(v);
  if (kind && key) attachStoredLook(v, key, KEYS.tuningLook, undefined, kind);
}

// stockKey: de winkelsleutel van dit voertuig (garageontdekt.js telt instappen als ontdekt); een gedeeld voertuig kent hem aan zijn spec.
function spawnOwned(world, o, x, y, angle = null, z = null) {
  const v = spawnOwnedRaw(world, o, x, y, angle, z);
  if (v) v.stockKey = o.key || Object.keys(VEHICLE_STOCK).find((k) => VEHICLE_STOCK[k] === o.spec) || null;
  return v;
}

function spawnOwnedRaw(world, o, x, y, angle = null, z = null) {
  const sp = o.spec;
  if (sp.kind === 'boat') return spawnOwnedBoat(world, o, x, y, angle);
  if (sp.kind === 'heli') return spawnOwnedHeli(world, o, x, y, angle, z);
  const map = world.map;
  // out in the Ommeland (no city street near) a vehicle with a heading is still put right here
  const point = map.nearestRoadPoint(x, y, 150, sp.kind === 'car') || (angle != null ? map.nearestRoadPoint(-0.84, 0.33, 400, sp.kind === 'car') : null);
  if (!point) return null;
  const v = spawnVehicleOnRoad(map, point.road, false, Math.random, sp.kind === 'bike', false, angle == null ? point : { x, y }, sp.kind === 'scooter', { ...sp.model, color: o.color });
  v.model = { ...sp.model, color: o.color };
  Object.assign(v, sp.flags || {});
  v.id = newVehicleId(sp.nameIdx);
  v.playerOwned = true;
  v.upgrades = [...(o.upgrades || [])];
  applyUpgrades(v);
  applyTuningTo(v, o.key);
  setRider(v);
  if (Number.isFinite(o.health)) v.health = Math.max(5, Math.min(100, o.health));
  if (Array.isArray(o.dents)) v.dentLog = o.dents.slice(0, 12);
  if (o.flat === true) v.flat = true;
  if (angle == null) {
    const kerb = Math.max(0, (point.road.width || 6) / 2 - sp.model.wid / 2 - 0.3);
    v.x += -Math.sin(v.angle) * kerb;
    v.y += Math.cos(v.angle) * kerb;
    [v.x, v.y] = map.escapeBuilding(v.x, v.y, sp.model.wid);
  } else {
    v.x = x; v.y = y; v.angle = angle;
  }
  v.road = null;
  v.speed = 0;
  world.vehicles.push(v);
  return v;
}

// a few metres down the street from the door, so the E prompt for the new
// ride doesn't compete with the shop's own
function deliveryPoint(map, shop, car) {
  const rp = map.nearestRoadPoint(shop.x, shop.y, 150, car);
  if (!rp) return { x: shop.x, y: shop.y };
  const pts = rp.road.pts;
  let bi = 0, bd = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const cp = closestPointOnSegment(rp.x, rp.y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (cp.dist2 < bd) { bd = cp.dist2; bi = i; }
  }
  const dx = pts[bi + 1][0] - pts[bi][0], dy = pts[bi + 1][1] - pts[bi][1];
  const l = Math.hypot(dx, dy) || 1;
  const step = car ? 9 : 5;
  return { x: rp.x + dx / l * step, y: rp.y + dy / l * step };
}

// #1560: een gast koopt voor zijn eigen bezit; het voertuig komt niet in zijn eigen (dunne) wereld maar als kopie bij de host (coopbezit.js).
let koopBezorger = null;
export function setKoopBezorger(fn) { koopBezorger = typeof fn === 'function' ? fn : null; }
export const koopBezorg = (world, key) => (koopBezorger ? koopBezorger(world, key) : { ok: false, text: '' });
export const GAST_KOOP = { gast: true, tekst: '' };
function deliver(world, key, color, shop) {
  const o = { key, spec: VEHICLE_STOCK[key], color, upgrades: [], v: null, lost: false };
  if (world.coopRole === 'client') {
    state.vehicles.push(o);
    let res = null; try { res = koopBezorger ? koopBezorger(world, key) : null; } catch (e) { res = null; }
    GAST_KOOP.tekst = res && res.ok ? res.text : 'Hij staat in je garage: laat hem bezorgen via je telefoon of het pauzemenu als je op een open plek staat.';
    return GAST_KOOP;
  }
  const heli = o.spec.kind === 'heli' && shop.pad;
  const at = heli ? { ...shop.pad, z: PAD_DECK } : o.spec.kind === 'boat' && shop.water ? shop.water : deliveryPoint(world.map, shop, o.spec.kind === 'car');
  o.v = heli ? spawnOwned(world, o, at.x, at.y, at.angle, at.z) : spawnOwned(world, o, at.x, at.y);
  if (!o.v) return null;
  state.vehicles.push(o);
  return o.v;
}

function repaint(world, v, color) {
  v.model = { ...v.model, color, ...(v.isPolice ? { resprayed: true } : {}) };
  // scene3d keys vehicle meshes by id: a fresh id makes it rebuild the mesh
  // in the new colour; +600000 keeps id % 6 and with it the display name
  v.id += 600000;
  if (v.isHeroCar) state.heroColor = color;
  const o = ownedOf(v);
  if (o) o.color = color;
}

export { repaint as repaintVehicle };

// --- story hooks (story.js) ------------------------------------------------------
// How often each shop type was entered, and what the story's requirements
// ask about: a black outfit of your own, a rented boat still afloat.

const shopVisits = {};

// What the player has from the shops, for Spullen (spullen.js). Read only.
export function inventoryShopState() {
  return {
    outfit: wornSetKeys(), ownedOutfits: ownedSetIds(), storyOutfit: storyLookKey(),
    heroUpgrades: [...state.heroUpgrades], stamps: state.stamps, stampCard: STAMP_CARD,
    vehicles: state.vehicles.filter((o) => !o.lost).map((o) => ({ key: o.key, label: o.spec.label, kind: o.spec.kind, upgrades: [...(o.v ? o.v.upgrades || [] : o.upgrades || [])] })),
  };
}

export function getShopVisits(type) {
  return shopVisits[type] || 0;
}

export function storyShopState() {
  return {
    incognito: SETS.some((x) => x.key === 'incognito' && ownsAll(x.char, x.pieces)),
    rental: !!(state.rental && !state.rental.wrecked && !state.rental.sinking),
  };
}

// Both of them in one outfit for a stretch of the story (id), or back in
// their own (null). Not bought, not in the wardrobe; saved with the shops.
export function setStoryOutfit(id) {
  if (!forceStoryLook(id == null ? null : id)) return false;
  applyLooks();
  return true;
}

// From buying the black until the kraak starts (and on a load in between)
// both of them wear it, not just whoever was in the shop. True when it changed.
const HEIST_STEPS = new Set(['k-kraakspullen', 'k-nacht', 'H6', 'M06']);
export function syncHeistOutfit() {
  if (storyLookKey() || !storyShopState().incognito) return false;
  let step = null;
  try { step = currentStep(); } catch (e) { return false; }
  return !!step && HEIST_STEPS.has(step.id) && setStoryOutfit('incognito');
}

export function storyOutfit() {
  return storyLookKey();
}

// Derived for the old save fields and for Spullen: the key of the set a character wears (or the first set), and the sets that are complete.
function wornSetKeys() {
  const out = {};
  for (const ch of ['tammo', 'anita']) { const s = wornSet(ch); out[ch] = s ? s.key : DEFAULT_OUTFIT[ch]; }
  return out;
}
function ownedSetIds() {
  return SETS.filter((x) => ownsAll(x.char, x.pieces)).map((x) => x.id);
}

function nearestOfType(world, type) {
  const h = hoofdspeler(world);
  let best = null, bd = Infinity;
  for (const s of shops) {
    if (s.type !== type) continue;
    const d = dist(s.x, s.y, h.x, h.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// Hands out what a skipped story requirement (or the dev chapter select)
// would otherwise have cost. Returns true when the player now has it.
export function grantStoryItem(world, what) {
  if (what === 'weapon') {
    world.ammo.pistol = Math.max(world.ammo.pistol || 0, 36);
    if (world.weapon === 'fists' || !(world.ammo[world.weapon] > 0)) world.weapon = 'pistol';
    return true;
  }
  if (what === 'bike') {
    if (state.vehicles.some((o) => o.spec.kind === 'bike')) return true;
    const shop = nearestOfType(world, 'fietsen');
    return !!(shop && deliver(world, 'omafiets', VEHICLE_STOCK.omafiets.color, shop));
  }
  if (what === 'car') {
    if (state.vehicles.some((o) => o.spec.kind === 'car')) return true;
    const shop = nearestOfType(world, 'auto');
    return !!(shop && deliver(world, 'mug', VEHICLE_STOCK.mug.color, shop));
  }
  if (what === 'racecar') {
    // the Escapade gets the motor upgrade (r-tuning)
    if (!state.heroUpgrades.includes('motor')) state.heroUpgrades = [...state.heroUpgrades, 'motor'];
    return true;
  }
  if (what === 'incognito') {
    for (const c of ['tammo', 'anita']) for (const q of setKeyFor(c, 'incognito').pieces) givePiece(c, q);
    syncHeistOutfit();
    return true;
  }
  if (what === 'boat') {
    const shop = nearestOfType(world, 'boot');
    return !!(shop && rentBoat(world, shop, RENTALS.find((r) => r.id === 'sloep')));
  }
  return false;
}

let upkeepTimer = 0;
const riderMeshes = new Map();

// Parked owned bikes/scooters show no rider: the built-in rider figure is
// taken over from syncBikeRider (ragdoll.js) and only shown while ridden.
function syncOwnedRiders(world, lookup) {
  const scene = lookup ? getScene() : null;
  for (const o of state.vehicles) {
    const v = o.v;
    if (!v || !(v.isBike || v.isScooter)) continue;
    let rec = riderMeshes.get(v);
    if (rec && (!rec.mesh.parent || rec.mesh.userData.vehicleId !== v.id)) { riderMeshes.delete(v); rec = null; }
    if (!rec && scene) {
      const mesh = scene.children.find((c) => c.userData && c.userData.vehicleId === v.id);
      const rider = mesh && mesh.children.find((c) => c.userData && c.userData.legL);
      if (rider) {
        mesh.userData.riderFig = null;
        rec = { mesh, rider };
        riderMeshes.set(v, rec);
      }
    }
    if (rec) rec.rider.visible = v.driver === 'player' && !v.riderOff;
  }
  if (hoofdspeler(world).character !== lastRiderChar) {
    lastRiderChar = hoofdspeler(world).character;
    emitLocalOutfitChange(); // een andere hoofdpersoon heeft een andere outfit-code: de medespelers zien hem (coopnet.js, dubbele codes worden daar genegeerd)
    for (const o of state.vehicles) if (o.v) setRider(o.v);
  }
}
let lastRiderChar = null;

// Unlocked specials land in the garage by themselves (delivered via the phone).
let unlockTimer = 0;
function claimUnlocks(world) {
  for (const [key, spec] of Object.entries(VEHICLE_STOCK)) {
    if (!spec.unlock || state.vehicles.some((o) => o.key === key) || !unlockMet(spec)) continue;
    state.vehicles.push({ key, spec, color: spec.color, upgrades: [], v: null, lost: false });
    world.addMessage(`Vrijgespeeld: ${spec.label}! Staat in je garage.`, 6);
  }
}

// The fallback of the story's shop (shopentry.js): 10 s at its door or inside without buying, and the shop's card opens by itself, so a
// purchase the story waits on can never get stuck on a door that stays shut or a counter you cannot find (spelbot 23-11, M05).
const storyShopWait = makeStoryShopWait();
export function storyShopFallback(dt, world) {
  const s = storyTargetShop(world), h = hoofdspeler(world);
  const walkIn = !!(s && interiorCheck && interiorCheck(s));
  const near = !!(s && h && !h.swimming && nearStoryShop(h.x, h.y, s, walkIn ? shopEntryOf(s) : null));
  const blocked = !h || !!h.inVehicle || isShopOpen() || isCinematicActive() || !!world.paused || policeWatching(world) || (world.coopRole === 'client' && s && !winkelMagVoorGast(s.type));
  if (storyShopWait.tick(dt, { shopId: s ? s.id : null, near, blocked }) !== 'open') return false;
  noteerBezoek(world, s.type);
  prepareStoryShop();
  openShopMenu(world, shopMenu(world, s));
  return true;
}

export function updateShops(dt, world) {
  if (heeftWachtend() && pasWachtendToe()) applyLooks(); // karaktermaker: de keuze van het beginscherm komt in het nieuwe spel (een save die laadt wist hem: applyShopSave)
  storyShopFallback(dt, world);
  upkeepTimer -= dt;
  syncOwnedRiders(world, upkeepTimer <= 0);
  if ((unlockTimer -= dt) <= 0) { unlockTimer = 2; claimUnlocks(world); }
  if (upkeepTimer > 0) return;
  upkeepTimer = 0.25;
  for (let i = state.vehicles.length - 1; i >= 0; i--) {
    const o = state.vehicles[i];
    const v = o.v;
    if (!v) continue;
    // a bought vehicle stays in the collection: a wreck can be replaced via the phone
    if (v.wrecked || (v.sinking && !world.vehicles.includes(v))) {
      o.v = null;
      o.lost = true;
      o.upgrades = [...(v.upgrades || o.upgrades || [])];
      world.addMessage(`${o.spec.label} is afgeschreven. Nieuwe via je telefoon (eigen risico ${euro(replacementFee(o))})`, 5);
      continue;
    }
    // the ambient population managers sweep far-away bikes and cars; an
    // owned one is simply put back where it stood, unless it sleeps (eigenslaap.js: far from every player and left alone)
    if (!world.vehicles.includes(v) && !isEigenSlaap(world, v)) world.vehicles.push(v);
    o.x = v.x; o.y = v.y; o.angle = v.angle;
  }
  // #1043: een eigen voertuig ver van elke speler slaapt in (eigenslaap.js), en komt terug als iemand dichtbij komt; elke speler en het camerapunt tellen mee
  {
    const p = hoofdspeler(world);
    const foci = [p, world.streamFocus, ...(world.coopFoci || []).filter((f) => f && !f.host)].filter((f) => f && Number.isFinite(f.x) && Number.isFinite(f.y));
    tikEigenSlaap(world, state.vehicles, foci);
  }
  const hero = world.vehicles.find((v) => v.isHeroCar);
  if (hero && pendingHeroDamage) {
    if (Number.isFinite(pendingHeroDamage.health)) hero.health = Math.max(5, Math.min(100, pendingHeroDamage.health));
    if (pendingHeroDamage.flat === true) hero.flat = true;
    if (pendingHeroDamage.dents) { hero.dentLog = pendingHeroDamage.dents; hero.meshDirty = true; }
    pendingHeroDamage = null;
  }
  if (hero && state.heroColor && hero.model.color !== state.heroColor) repaint(world, hero, state.heroColor);
  if (hero && state.heroUpgrades.length && hero._upgKey !== state.heroUpgrades.join()) {
    hero.upgrades = [...state.heroUpgrades];
    hero._upgKey = state.heroUpgrades.join();
    applyUpgrades(hero);
  }
  const pv = hoofdspeler(world).inVehicle;
  if (pv && !pv.playerOwned && !pv.isHeroCar && !pv.missionCar && !pv.sideJob && !pv.jobLoan) pv.stolenByPlayer = true; // een baan- of missiewagen is niet gejat
  const r = state.rental;
  if (r && !r.wrecked && !r.sinking && !world.vehicles.includes(r)) world.vehicles.push(r);
  updateHire(world);
  streamShopFronts(world);
}

// Tijdens een cutscene geen deurbadge (pad en pictogram) in beeld; hij komt terug als de scène uit is.
addNavBadgeHider((hide) => {
  for (const s of shops) {
    const door = s.mesh && s.mesh.userData.door;
    if (door && door.visible === hide) door.visible = !hide;
  }
});

// Shopfronts exist only near the player: built a couple per tick on the way
// in, disposed again on the way out.
function streamShopFronts(world) {
  const scene = getScene();
  if (!scene) return;
  const { x, y } = hoofdspeler(world);
  let builds = 0;
  for (const s of shops) {
    const d = Math.max(Math.abs(s.x - x), Math.abs(s.y - y));
    if (!s.mesh && d < STREAM_IN && builds < BUILDS_PER_TICK) {
      s.mesh = buildShopFront3D(s);
      scene.add(s.mesh);
      builds++;
    } else if (s.mesh && d > STREAM_OUT) {
      scene.remove(s.mesh);
      disposeShopFront(s.mesh);
      s.mesh = null;
    }
    if (s.mesh && s.mesh.userData.demoHeli) s.mesh.userData.demoHeli.visible = !state.vehicles.some((o) => o.spec.kind === 'heli');
  }
}

// --- save ----------------------------------------------------------------------

// Health en deuken (opnieuw afgespeeld op de herbouwde mesh) van een eigen voertuig.
// Allebei altijd opschrijven, ook 100 en een lege lijst (#502): een weggelaten waarde laat
// de vorige stand in de save staan, en dan komt de schade van voor een betaalde reparatie
// terug zodra het voertuig weer wordt neergezet.
function damageSave(v) {
  const out = { health: Math.round(Number.isFinite(v.health) ? v.health : 100) };
  out.dents = Array.isArray(v.dentLog) ? v.dentLog.map((d) => d.map((n) => Math.round(n * 100) / 100)) : [];
  if (v.flat) out.flat = true;
  return out;
}

export function getShopSave() {
  const round = (n) => Math.round(n * 10) / 10;
  // Ook een wrak telt mee (#502): met alleen een hele auto hier stond er na een wrak
  // `hero: {}` in de save en kwam de volgende auto er met 100 health terug. Een hele auto
  // gaat voor; de health van een wrak (0) komt bij het laden niet onder de 5 (updateShops).
  const hero = worldRef && (worldRef.vehicles.find((x) => x.isHeroCar && !x.wrecked) || worldRef.vehicles.find((x) => x.isHeroCar));
  return {
    hero: hero ? damageSave(hero) : {},
    // the old fields stay (derived) so an older build still finds its outfit; clothing.js's block is the real one
    outfit: wornSetKeys(),
    ownedOutfits: ownedSetIds(),
    storyOutfit: storyLookKey(),
    kleding: getClothingSave(),
    uiterlijk: getUiterlijkSave(), // karaktermaker: een save zonder dit blok houdt het standaarduiterlijk
    // the old field stays (derived) for an older build; clothing.js's block holds the real hair
    hair: Object.fromEntries(['tammo', 'anita'].map((c) => { const h = parseHair(getHair(c)); return [c, { color: h.color, style: h.style }]; })),
    heroColor: state.heroColor,
    heroUpgrades: [...state.heroUpgrades],
    stamps: state.stamps,
    ...(state.unlockBase ? { unlockBase: [...state.unlockBase] } : {}),
    vehicles: state.vehicles.map((o) => {
      const v = o.v;
      const pos = o.lost ? null : v ? { x: round(v.x), y: round(v.y), angle: round(v.angle), ...(v.isHeli ? { z: round(v.onGround ? v.z : v.groundZ ?? 0) } : {}) } : o.x != null ? { x: round(o.x), y: round(o.y), angle: round(o.angle) } : null;
      // a stored one (home.js) keeps its damage on the entry
      const dmg = v && !o.lost ? damageSave(v) : !o.lost && (Number.isFinite(o.health) || o.flat || (o.dents && o.dents.length)) ? { ...(o.health < 100 ? { health: Math.round(o.health) } : {}), ...(o.dents && o.dents.length ? { dents: o.dents } : {}), ...(o.flat ? { flat: true } : {}) } : {};
      return { key: o.key, color: o.color, upgrades: [...(o.v ? o.v.upgrades || [] : o.upgrades || [])], ...(o.lost ? { lost: true } : {}), ...(!o.lost && !pos ? { garage: true } : {}), ...pos, ...dmg };
    }),
  };
}

const isColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

export function applyShopSave(world, d) {
  if (!d || typeof d !== 'object') { applyClothingSave(null); applyUiterlijkSave(null); return; }
  // the new block (clothing.js) or, in an older save, the old sets (outfit and ownedOutfits) turned into pieces
  applyClothingSave(d.kleding, d);
  applyUiterlijkSave(d.uiterlijk);
  wistWachtend(); // een geladen save gaat voor een keuze die nog wachtte
  if (typeof d.storyOutfit === 'string') forceStoryLook(d.storyOutfit);
  state.heroColor = isColor(d.heroColor) ? d.heroColor : null;
  state.heroUpgrades = Array.isArray(d.heroUpgrades) ? d.heroUpgrades.filter((id) => CAR_UPGRADES.some((u) => u.id === id)) : [];
  state.unlockBase = cleanBase(d.unlockBase, ACH_UNLOCK_IDS); // geen lijst (oude save): leeg, dus wat hij had blijft
  state.stamps = Number.isFinite(d.stamps) ? Math.max(0, Math.min(STAMP_CARD, Math.floor(d.stamps))) : 0;
  for (const o of state.vehicles) removeFromWorld(world, o.v);
  state.vehicles = [];
  hireEnd(world, ''); // a loaded game has no hire
  // older saves could hold the same model twice: the last one wins
  const byKey = new Map();
  for (const sv of Array.isArray(d.vehicles) ? d.vehicles : []) if (sv && VEHICLE_STOCK[sv.key]) byKey.set(sv.key, sv);
  for (const sv of byKey.values()) {
    const spec = VEHICLE_STOCK[sv.key];
    const valid = upgradeListForStock(spec);
    const upgrades = Array.isArray(sv.upgrades) ? sv.upgrades.filter((id) => valid.some((u) => u.id === id)) : [];
    const o = { key: sv.key, spec, color: isColor(sv.color) ? sv.color : spec.color, upgrades, v: null, lost: !!sv.lost, health: sv.health, dents: validDents(sv.dents), flat: sv.flat === true };
    const has = Number.isFinite(sv.x) && Number.isFinite(sv.y);
    // a helicopter without a spot goes back to its pad at home
    if (spec.kind === 'heli' && !has) sv.garage = true;
    if (!o.lost && !sv.garage) {
      const h = hoofdspeler(world); // zonder eigen plek komt de wagen bij de speler van dit apparaat terecht (#446)
      o.v = has ? spawnOwned(world, o, sv.x, sv.y, Number.isFinite(sv.angle) ? sv.angle : 0, Number.isFinite(sv.z) ? sv.z : null) : spawnOwned(world, o, h.x, h.y);
    }
    if (!o.v) o.lost = !!sv.lost;
    state.vehicles.push(o);
  }
  pendingHeroDamage = d.hero && typeof d.hero === 'object' ? { health: d.hero.health, dents: validDents(d.hero.dents), flat: d.hero.flat === true } : null;
  if (!syncHeistOutfit()) applyLooks();
  upkeepTimer = 0;
}

let pendingHeroDamage = null;

function validDents(a) {
  if (!Array.isArray(a)) return null;
  return a.filter((d) => Array.isArray(d) && d.length === 3 && d.every(Number.isFinite)).slice(0, 12);
}

// --- icons ---------------------------------------------------------------------

// Cream pictogram per shop type in a unit box (-1..1) centred on the origin;
// shared by the 3D badges, shopfront signs, map icons and the shop menu.
export function drawShopGlyph(g, type, r, bg) {
  g.save();
  g.scale(r, r);
  if (phosphorInBox(g, PH_SHOP[type], 1.9)) { g.restore(); return; } // Phosphor (mapglyphs.js); de eigen tekening hieronder is de terugval
  g.fillStyle = '#f2ede0';
  g.strokeStyle = '#f2ede0';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 0.16;
  g.beginPath();
  switch (type) {
    case 'wapens':
      g.rect(-0.78, -0.42, 1.36, 0.32);
      g.moveTo(0.08, -0.12); g.lineTo(0.56, -0.12); g.lineTo(0.42, 0.62); g.lineTo(0.02, 0.62); g.closePath();
      g.fill();
      g.beginPath(); g.moveTo(-0.14, -0.1); g.quadraticCurveTo(-0.16, 0.24, 0.06, 0.24); g.stroke();
      break;
    case 'kleding':
      g.moveTo(-0.34, -0.64); g.quadraticCurveTo(0, -0.36, 0.34, -0.64);
      g.lineTo(0.8, -0.3); g.lineTo(0.58, 0.02); g.lineTo(0.4, -0.08); g.lineTo(0.4, 0.66);
      g.lineTo(-0.4, 0.66); g.lineTo(-0.4, -0.08); g.lineTo(-0.58, 0.02); g.lineTo(-0.8, -0.3); g.closePath();
      g.fill();
      break;
    case 'kapper':
      g.lineWidth = 0.15;
      g.arc(-0.34, 0.42, 0.22, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0.34, 0.42, 0.22, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(-0.2, 0.25); g.lineTo(0.32, -0.72); g.moveTo(0.2, 0.25); g.lineTo(-0.32, -0.72); g.stroke();
      break;
    case 'fietsen':
      g.lineWidth = 0.13;
      g.arc(-0.48, 0.24, 0.32, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0.48, 0.24, 0.32, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(-0.48, 0.24); g.lineTo(-0.12, -0.3); g.lineTo(0.3, -0.3); g.lineTo(0.48, 0.24);
      g.moveTo(-0.48, 0.24); g.lineTo(0.02, 0.24); g.lineTo(0.3, -0.3);
      g.moveTo(-0.2, -0.46); g.lineTo(0.0, -0.46); g.moveTo(0.3, -0.3); g.lineTo(0.26, -0.52); g.lineTo(0.44, -0.54);
      g.stroke();
      break;
    case 'auto':
      g.moveTo(-0.84, 0.3); g.lineTo(-0.84, 0.0); g.lineTo(-0.5, -0.08); g.lineTo(-0.28, -0.44); g.lineTo(0.32, -0.44);
      g.lineTo(0.54, -0.08); g.lineTo(0.84, 0.0); g.lineTo(0.84, 0.3); g.closePath();
      g.fill();
      g.fillStyle = bg;
      g.beginPath(); g.moveTo(-0.18, -0.34); g.lineTo(0.0, -0.34); g.lineTo(0.0, -0.1); g.lineTo(-0.36, -0.1); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(0.1, -0.34); g.lineTo(0.28, -0.34); g.lineTo(0.42, -0.1); g.lineTo(0.1, -0.1); g.closePath(); g.fill();
      g.fillStyle = '#f2ede0'; g.strokeStyle = bg; g.lineWidth = 0.1;
      for (const wx of [-0.46, 0.46]) { g.beginPath(); g.arc(wx, 0.32, 0.2, 0, Math.PI * 2); g.fill(); g.stroke(); }
      break;
    case 'tabak':
      g.rotate(-0.22);
      g.rect(-0.72, -0.46, 1.44, 0.92);
      g.fill();
      g.fillStyle = bg;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.14 : 0.34;
        if (i) g.lineTo(Math.cos(a) * rr - 0.16, Math.sin(a) * rr); else g.moveTo(Math.cos(a) * rr - 0.16, Math.sin(a) * rr);
      }
      g.closePath(); g.fill();
      g.strokeStyle = bg; g.lineWidth = 0.09;
      g.beginPath(); g.moveTo(0.3, -0.2); g.lineTo(0.56, -0.2); g.moveTo(0.3, 0.02); g.lineTo(0.56, 0.02); g.moveTo(0.3, 0.24); g.lineTo(0.5, 0.24); g.stroke();
      break;
    case 'pand':
      g.lineWidth = 0.1;
      g.moveTo(-0.62, -0.72); g.lineTo(0.62, -0.72); g.stroke();
      g.beginPath(); g.moveTo(0, -0.72); g.lineTo(0, -0.42); g.moveTo(-0.42, -0.72); g.lineTo(-0.42, 0.06); g.moveTo(0.42, -0.72); g.lineTo(0.42, 0.06); g.stroke();
      g.beginPath(); g.arc(0, -0.2, 0.25, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(-0.42, 0.34, 0.27, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(0.42, 0.34, 0.27, 0, Math.PI * 2); g.fill();
      break;
    case 'super':
      g.moveTo(-0.78, -0.12); g.lineTo(0.78, -0.12); g.lineTo(0.56, 0.62); g.lineTo(-0.56, 0.62); g.closePath(); g.fill();
      g.beginPath(); g.lineWidth = 0.13; g.arc(0, -0.12, 0.46, Math.PI, 0); g.stroke();
      g.strokeStyle = bg; g.lineWidth = 0.08; g.beginPath();
      for (const bx of [-0.3, 0, 0.3]) { g.moveTo(bx, 0.04); g.lineTo(bx * 0.86, 0.48); }
      g.stroke();
      break;
    case 'snack':
      g.lineWidth = 0.12;
      for (const [fx, top] of [[-0.3, -0.62], [-0.1, -0.78], [0.1, -0.66], [0.3, -0.8]]) { g.moveTo(fx, 0); g.lineTo(fx + (fx > 0 ? 0.06 : -0.06), top); }
      g.stroke();
      g.beginPath(); g.moveTo(-0.56, -0.12); g.lineTo(0.56, -0.12); g.lineTo(0.3, 0.72); g.lineTo(-0.3, 0.72); g.closePath(); g.fill();
      break;
    case 'fietsenmaker':
      g.rotate(-0.78);
      g.rect(-0.12, -0.28, 0.24, 1.0); g.fill();
      g.beginPath(); g.arc(0, -0.48, 0.34, 0, Math.PI * 2); g.fill();
      g.fillStyle = bg; g.beginPath(); g.rect(-0.12, -0.9, 0.24, 0.42); g.fill();
      break;
    case 'tuning':
      g.moveTo(0.2, -0.86); g.lineTo(-0.5, 0.1); g.lineTo(-0.04, 0.1); g.lineTo(-0.24, 0.86); g.lineTo(0.52, -0.16); g.lineTo(0.06, -0.16); g.closePath(); g.fill();
      break;
    case 'boot':
      g.moveTo(-0.84, 0.24); g.lineTo(0.84, 0.24); g.lineTo(0.54, 0.62); g.lineTo(-0.56, 0.62); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-0.02, 0.12); g.lineTo(-0.02, -0.82); g.lineTo(0.62, 0.12); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-0.14, -0.6); g.lineTo(-0.6, 0.12); g.lineTo(-0.14, 0.12); g.closePath(); g.fill();
      break;
    case 'eikea':
      g.moveTo(-0.72, -0.2); g.lineTo(0.72, -0.2); g.lineTo(0.56, 0.62); g.lineTo(-0.56, 0.62); g.closePath(); g.fill();
      g.beginPath(); g.lineWidth = 0.12; g.moveTo(-0.34, -0.2); g.lineTo(-0.2, -0.66); g.lineTo(0.2, -0.66); g.lineTo(0.34, -0.2); g.stroke();
      break;
    case 'heli':
      g.beginPath(); g.ellipse(-0.1, 0.12, 0.42, 0.3, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(0.2, 0.02); g.lineTo(0.86, -0.06); g.lineTo(0.86, 0.1); g.lineTo(0.2, 0.2); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(0.74, -0.26); g.lineTo(0.9, -0.26); g.lineTo(0.84, 0.08); g.lineTo(0.72, 0.08); g.closePath(); g.fill();
      g.beginPath(); g.lineWidth = 0.1; g.moveTo(-0.86, -0.4); g.lineTo(0.66, -0.4); g.moveTo(-0.1, -0.4); g.lineTo(-0.1, -0.18);
      g.moveTo(-0.52, 0.56); g.lineTo(0.3, 0.56); g.moveTo(-0.34, 0.4); g.lineTo(-0.34, 0.56); g.moveTo(0.12, 0.4); g.lineTo(0.12, 0.56); g.stroke();
      break;
    case 'spuit':
      g.rect(-0.32, -0.3, 0.52, 0.96);
      g.rect(-0.2, -0.5, 0.28, 0.2);
      g.fill();
      g.beginPath(); g.arc(0.42, -0.62, 0.06, 0, Math.PI * 2); g.arc(0.62, -0.42, 0.06, 0, Math.PI * 2); g.arc(0.66, -0.72, 0.05, 0, Math.PI * 2); g.fill();
      break;
  }
  g.restore();
}

// Map marker: rounded square in the shop colour (horeca is a circle).
// The shop the story route ends at while the story wants something bought there.
export function storyTargetShop(world) {
  const g = world && world.storyGuide;
  return g && g.buy && g.shopId ? shops.find((s) => s.id === g.shopId) || null : null;
}

// A pulsing gold ring around that shop's icon (minimap and map).
export function drawStoryShopRing(ctx, sx, sy, r, t) {
  const k = 0.5 + 0.5 * Math.sin(t * 4);
  ctx.save();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = `rgba(232,201,58,${0.55 + 0.45 * k})`;
  ctx.beginPath();
  ctx.arc(sx, sy, r * (1 + 0.18 * k), 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(12,20,14,0.8)';
  ctx.beginPath();
  ctx.arc(sx, sy, r * (1 + 0.18 * k) + 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawShopMapIcon(ctx, type, s) {
  const t = SHOP_TYPES[type];
  if (!t) return;
  ctx.beginPath();
  ctx.roundRect(-4.6 * s, -4.6 * s, 9.2 * s, 9.2 * s, 2 * s);
  ctx.fillStyle = t.color;
  ctx.fill();
  ctx.lineWidth = 1.2 * s;
  ctx.strokeStyle = '#0c140e';
  ctx.stroke();
  drawShopGlyph(ctx, type, 3.4 * s, t.color);
}

const iconUrls = {};
export function shopIconUrl(type, px = 64) {
  const k = type + px;
  if (iconUrls[k]) return iconUrls[k];
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  const col = SHOP_TYPES[type] ? SHOP_TYPES[type].color : '#1e9e56';
  g.translate(px / 2, px / 2);
  g.beginPath(); g.arc(0, 0, px / 2 - 2, 0, Math.PI * 2); g.fillStyle = col; g.fill();
  g.lineWidth = px * 0.05; g.strokeStyle = '#f2ede0'; g.stroke();
  drawShopGlyph(g, type, px * 0.3, col);
  return (iconUrls[k] = c.toDataURL());
}
registerShopIcon(shopIconUrl);

// --- 3D shopfront ----------------------------------------------------------------

const padGeometry = new THREE.CylinderGeometry(0.55, 0.55, 0.04, 20);
const signGeometry = new THREE.PlaneGeometry(3.2, 0.8);
const awningGeometry = new THREE.BoxGeometry(3.4, 0.08, 1.0);
const postGeometry = new THREE.BoxGeometry(0.1, 2.7, 0.1);
const postMaterial = new THREE.MeshLambertMaterial({ color: 0x3a3228 });
const awningMaterials = {};

// signs own their texture/material; geometries and the per-type materials are shared
function disposeShopFront(root) {
  root.userData.disposed = true;
  if (root.userData.extra) root.userData.extra.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) if (!m.userData.shared) m.dispose();
  });
  root.traverse((o) => {
    if (o.userData.ownMaterial) {
      if (o.material.map) o.material.map.dispose();
      o.material.dispose();
    }
  });
}
const badgeMaterials = {};
const padMaterials = {};

function badgeTexture(type) {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const col = SHOP_TYPES[type].color;
  g.translate(S / 2, S / 2);
  g.beginPath(); g.arc(0, 0, S / 2 - 6, 0, Math.PI * 2);
  g.fillStyle = col; g.fill();
  g.lineWidth = 7; g.strokeStyle = '#f2ede0'; g.stroke();
  drawShopGlyph(g, type, 36, col);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function signTexture(shop) {
  const W = 512, H = 128;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const col = SHOP_TYPES[shop.type].color;
  g.fillStyle = '#10180f';
  g.fillRect(0, 0, W, H);
  g.fillStyle = col;
  g.fillRect(6, 6, W - 12, H - 12);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(6, H - 30, W - 12, 24);
  g.save(); g.translate(64, H / 2 - 6); drawShopGlyph(g, shop.type, 38, col); g.restore();
  g.fillStyle = '#f2ede0';
  g.textBaseline = 'middle';
  const chain = SHOP_TYPES[shop.type].chain.toUpperCase();
  let size = 64;
  g.font = `${size}px 'Bebas Neue', 'Arial Narrow', Arial, sans-serif`;
  while (g.measureText(chain).width > W - 150 && size > 28) { size -= 4; g.font = `${size}px 'Bebas Neue', 'Arial Narrow', Arial, sans-serif`; }
  g.fillText(chain, 124, H / 2 - 10);
  const sub = `${SHOP_TYPES[shop.type].label} · ${shop.suffix || ''}`.toUpperCase();
  let small = 17;
  g.font = `bold ${small}px 'Arial Narrow', Arial, sans-serif`;
  while (g.measureText(sub).width > W - 140 && small > 11) { small--; g.font = `bold ${small}px 'Arial Narrow', Arial, sans-serif`; }
  g.fillStyle = 'rgba(242,237,224,0.85)';
  g.fillText(sub, 126, H - 18);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildShopFront3D(shop) {
  const type = shop.type;
  const col = new THREE.Color(SHOP_TYPES[type].color);
  if (!badgeMaterials[type]) {
    badgeMaterials[type] = new THREE.SpriteMaterial({ map: badgeTexture(type), transparent: true, depthWrite: false, fog: true });
    padMaterials[type] = new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: 0.85 });
  }
  const root = new THREE.Group();
  root.name = 'shop-' + shop.id;

  const door = new THREE.Group();
  door.position.set(shop.x, 0, shop.y);
  const pad = new THREE.Mesh(padGeometry, padMaterials[type]);
  pad.position.y = 0.03;
  door.add(pad);
  const badge = new THREE.Sprite(badgeMaterials[type]);
  badge.scale.set(0.52, 0.52, 1);
  const phase = Math.random() * Math.PI * 2;
  badge.position.y = 2.3;
  badge.onBeforeRender = () => { badge.position.y = 2.3 + Math.sin(performance.now() / 650 + phase) * 0.06; };
  door.add(badge);
  root.add(door);
  root.userData.door = door; // addNavBadgeHider: de deurbadge blijft weg tijdens een cutscene

  // lit sign board flat on the facade (or on two posts at a jetty), facing the street
  const f = shop.face || { x: shop.x, y: shop.y, nx: shop.kiosk.nx, ny: shop.kiosk.ny, h: 3.2 };
  if (!shop.face) {
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeometry, postMaterial);
      post.position.set(f.x - f.ny * side * 1.4, 1.35, f.y + f.nx * side * 1.4);
      root.add(post);
    }
  }
  const draw = () => {
    if (root.userData.disposed) return;
    const signMat = new THREE.MeshBasicMaterial({ map: signTexture(shop), fog: true, side: THREE.FrontSide });
    if (!shop.face) plainBack(signMat); // hertest 24-11: de achterkant is een effen bordrug, geen spiegelschrift (canvastex.js plainBack)
    const sign = new THREE.Mesh(signGeometry, signMat);
    sign.userData.ownMaterial = true;
    const box = type === 'garagebox'; // G47: a small board just above the box's door, no awning
    const y = box ? Math.max(1.9, f.h - 0.35) : shop.face ? Math.max(2.7, Math.min(3.4, f.h - 0.7)) : 2.4;
    const out = box ? 0.08 : shop.face ? 0.34 : 0;
    sign.position.set(f.x + f.nx * out, y, f.y + f.ny * out);
    sign.rotation.y = Math.atan2(f.nx, f.ny);
    if (box) sign.scale.set(0.7, 0.7, 1);
    root.add(sign);
    if (!shop.face || box) return;
    if (!awningMaterials[type]) awningMaterials[type] = new THREE.MeshLambertMaterial({ color: col });
    const awning = new THREE.Mesh(awningGeometry, awningMaterials[type]);
    awning.position.set(f.x + f.nx * 0.8, y - 0.62, f.y + f.ny * 0.8);
    awning.rotation.y = Math.atan2(f.nx, f.ny);
    awning.rotation.x = 0.28;
    awning.rotation.order = 'YXZ';
    root.add(awning);
  };
  // wait for the web font so the sign doesn't bake in the fallback face
  if (document.fonts && document.fonts.load) document.fonts.load("64px 'Bebas Neue'").then(draw, draw);
  else draw();
  if (shop.pad) root.add(heliDealerExtras(shop, root));
  if (shop.type === 'garagebox' && shop.face) root.add(garageboxExtras(shop, root));
  if (shop.hoogzit) root.add(hoogzitExtras(shop, root));
  return root;
}

// G47: the garagebox's door rolled half up, the dark box behind it, two crates and a bare bulb. Own geometry and materials:
// disposeShopFront frees them when the front streams out.
function garageboxExtras(shop, root) {
  const f = shop.face;
  const g = new THREE.Group();
  g.position.set(f.x, 0, f.y);
  g.rotation.y = Math.atan2(f.nx, f.ny);
  const w = Math.min(2.6, (f.w || 2.8) - 0.3);
  const m = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const part = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  part(new THREE.BoxGeometry(w, 0.8, 0.04), m(0x8a8f94), 0, 1.4, 0.04); // the rolled-up half of the door
  for (let i = 0; i < 5; i++) part(new THREE.BoxGeometry(w, 0.02, 0.05), m(0x6e7378), 0, 1.05 + i * 0.17, 0.05); // its slats
  part(new THREE.BoxGeometry(w, 1.0, 0.03), m(0x141516), 0, 0.5, 0.03); // the dark inside under it
  part(new THREE.BoxGeometry(0.62, 0.42, 0.42), m(0x6b5434), -0.55, 0.21, 0.32); // crates in the doorway
  part(new THREE.BoxGeometry(0.5, 0.34, 0.36), m(0x5a4a2e), -0.5, 0.59, 0.3);
  part(new THREE.BoxGeometry(0.48, 0.3, 0.6), m(0x3f4a3a), 0.6, 0.15, 0.36); // a long green case
  part(new THREE.SphereGeometry(0.06, 8, 6), m(0xfff1c0, { emissive: 0xffd27a, emissiveIntensity: 0.9 }), 0, 0.92, 0.12); // bare bulb
  root.userData.extra = g;
  return g;
}

// G47: a hunting stand (hoogzit) in the jachtwinkel's yard: four legs, a floor, a ladder, a rail and a slanted roof.
function hoogzitExtras(shop, root) {
  const h = shop.hoogzit;
  const g = new THREE.Group();
  g.position.set(h.x, 0, h.y);
  if (shop.kiosk) g.rotation.y = Math.atan2(shop.kiosk.nx, shop.kiosk.ny);
  const wood = new THREE.MeshLambertMaterial({ color: 0x6b5236 }), dark = new THREE.MeshLambertMaterial({ color: 0x4a3a28 });
  const part = (geo, mat, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) part(new THREE.BoxGeometry(0.12, 3.0, 0.12), wood, x, 1.5, z);
  part(new THREE.BoxGeometry(1.5, 0.08, 1.5), dark, 0, 2.6, 0); // floor
  for (const s of [-1, 1]) part(new THREE.BoxGeometry(1.5, 0.06, 0.06), wood, 0, 3.15, s * 0.72); // rails
  part(new THREE.BoxGeometry(0.06, 0.06, 1.5), wood, -0.72, 3.15, 0);
  part(new THREE.BoxGeometry(1.7, 0.06, 1.7), dark, 0, 3.75, 0, 0.18); // roof
  for (const x of [-0.6, 0.6]) part(new THREE.BoxGeometry(0.08, 0.6, 0.08), wood, x, 3.45, 0.6);
  for (const x of [-0.25, 0.25]) part(new THREE.BoxGeometry(0.06, 3.0, 0.06), wood, x, 1.35, 1.35, -0.42); // ladder sides
  for (let i = 0; i < 6; i++) part(new THREE.BoxGeometry(0.5, 0.04, 0.05), wood, 0, 0.3 + i * 0.45, 1.55 - i * 0.19);
  root.userData.extra = g;
  return g;
}

// Rotor Roelf's platform with a demo heli on it (hidden once you own one).
function heliDealerExtras(shop, root) {
  const g = new THREE.Group();
  g.position.set(shop.pad.x, 0, shop.pad.y);
  g.rotation.y = -shop.pad.angle;
  g.add(buildHelipadMesh(shop.pad.r, PAD_DECK));
  const demo = buildHeliMesh({ model: { color: '#e8e6e0' }, id: 0 });
  demo.position.y = PAD_DECK;
  g.add(demo);
  root.userData.demoHeli = demo;
  root.userData.extra = g;
  return g;
}
