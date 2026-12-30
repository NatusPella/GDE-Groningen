// De winkels, garages en cafés van het echte spel in node (29-11): de gebouwde wereld (game/world), de faciliteiten en dezelfde
// plaatsing als main.js (stad: initShops, initGarages; platteland: initCountryGarages, initCountryHoreca, initCountryShops).
// Voor tests en audits van wat er buiten staat (loketten, gevelborden, de koopflow). Zonder wereld geeft het null (de aanroeper
// sluit af met SKIP). De winkelkaart (DOM) is vervangen door een stub (lib/domstub.mjs).
import './../node3d.mjs';
import fs from 'node:fs';
import { domStub } from './domstub.mjs';
import { gameUrl } from './gamedata.mjs';

export async function laadShopWereld() {
  domStub();
  const { loadGameWorld, loadArea } = await import('../worldload.mjs');
  const T = await loadGameWorld();
  if (!T) return null;
  const map = T.world;
  const F = await import('../../game/js/countryfield.js');
  const { ensureCountryEdge } = await import('../../game/js/countryplan.js');
  F.setCountryBounds(map.meta.bounds);
  const Fac = await import('../../game/js/facilities.js');
  await loadArea(T, Fac.DOOR_BOX);
  ensureCountryEdge(map);
  Fac.initFacilities(map, JSON.parse(fs.readFileSync(gameUrl('facilities.json'))));
  const S = await import('../../game/js/shops.js');
  const G = await import('../../game/js/garages.js');
  const H = await import('../../game/js/horeca.js');
  const world = { map, vehicles: [], time: 0, clock: 12, money: 0, wanted: 0, police: null, player: { x: 0, y: 0, inVehicle: null }, messages: [], addMessage(t) { this.messages.push(t); }, audioEvents: [] };
  S.initShops(world); G.initGarages(world); H.initHoreca(world);
  G.initCountryGarages(world); H.initCountryHoreca(world); S.initCountryShops(world);
  return { T, map, world, S, G, Fac };
}
