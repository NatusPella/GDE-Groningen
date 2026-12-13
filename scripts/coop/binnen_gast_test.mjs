// Samen spelen en gebouwen (pakket 10, besluit eigenaar 13-12: niets host-only): een GAST kan panden en appartementen betreden, kiest zijn eigen woning
// en ziet dezelfde deur op dezelfde plek als wie het spel opende. Puur, geen netwerk.
// Draai: node scripts/coop/binnen_gast_test.mjs
import fs from 'node:fs';
import { edgeNearSpot } from '../../game/js/facadefront.js';
import { setShopSpots, spotsFrom, placePointFor, clearShopSpots } from '../../game/js/shopspots.js';
import { guestRing, doorResponse, offerHomes, assignHome, loadHome, saveHome, HOME_KEY } from '../../game/js/flatnav.js';
import { chooseSpawn, playRule, interieurType } from '../../game/js/spawnbinnen.js';
import { makeTower } from '../../game/js/flatbuilding.js';

let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.error('FAIL', m); } };

// 1. de deurkeuze kent geen rol: dezelfde plekkenlijst en kaart geven voor host en gast dezelfde gevel en travee
const south = { ax: 0, ay: 0, tx: 1, ty: 0, nx: 0, ny: -1, len: 40 }, north = { ax: 40, ay: 12, tx: -1, ty: 0, nx: 0, ny: 1, len: 40 };
const map = { roadsNear: () => [{ cat: 'normal', type: 'residential', pts: [[-50, -10], [90, -10]] }, { cat: 'normal', type: 'residential', pts: [[-50, 22], [90, 22]] }], buildingsNear: () => [] };
const ring = [[0, 0], [40, 0], [40, 12], [0, 12]];
const keuze = () => {
  clearShopSpots();
  setShopSpots(spotsFrom([{ x: 20, y: 11, kind: 'bakery' }]));
  return edgeNearSpot(map, null, [south, north], south, placePointFor(ring));
};
const hostDeur = keuze();
for (let i = 0; i < 20; i++) Math.random();
const gastDeur = keuze();
ok(hostDeur === gastDeur && gastDeur === north, 'host en gast kiezen dezelfde gevel voor de deur van een winkel');
clearShopSpots();

// 2. een gast belt aan bij een medespeler en komt binnen als die thuis is en opendoet; de rol van de bewoner (host of gast) doet er niet toe
const tower = makeTower();
const flat = tower.flatMap((f) => f.apartments || []).find((a) => a && a.id) || null;
ok(!!flat, 'de toren heeft appartementen');
ok(guestRing(flat, true, true).open === true, 'een gast komt binnen als de bewoner opendoet');
ok(guestRing(flat, false, true).open === false, 'zonder bewoner thuis blijft de deur dicht (met een reden)');
ok(guestRing(flat, true, false).open === false, 'een weigering houdt de deur dicht');

// 3. elke speler heeft een eigen woning in de eigen opslag: de keuze van de gast staat los van die van de host
const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const hostOpslag = store(), gastOpslag = store();
const offers = offerHomes(tower, 1);
ok(offers.length >= 2, 'er is een keuze van appartementen');
const hostHome = assignHome(offers[0].id, offers), gastHome = assignHome(offers[1].id, offers);
saveHome(hostOpslag, hostHome); saveHome(gastOpslag, gastHome);
ok(loadHome(hostOpslag, tower).id === offers[0].id && loadHome(gastOpslag, tower).id === offers[1].id, 'host en gast bewaren elk hun eigen woning');
ok(HOME_KEY === 'gde-flat-v1' && hostOpslag.getItem(HOME_KEY) !== gastOpslag.getItem(HOME_KEY), 'de opslag is per speler (gde-flat-v1)');
const eigen = tower.flatMap((f) => f.apartments || []).find((a) => a.id === offers[1].id);
ok(eigen && doorResponse(eigen, { home: gastHome.id }).own === true, 'de eigen deur van de gast gaat voor hem open');

// 3b. een gast laadt in zijn eigen woning of op zijn laatste plek, en een thuis-cutscene brengt hem naar binnen (eigen opslag, #429)
const thuis = { interieur: 'flat', binnen: true };
const laad = (rol, extra = {}) => chooseSpawn({ situatie: 'laden', thuis: { ...thuis }, rol, saveCtx: 'home', ...extra }).plek;
ok(laad('gast') === laad('host') && laad('gast') === laad('solo'), 'laden: een gast krijgt dezelfde plek als host en solo');
ok(laad('gast', { saveCtx: 'busy' }) === 'houd', 'laden: een gast houdt zijn laatste plek midden in een missie');
ok(chooseSpawn({ situatie: 'gast-aansluit', thuis: { ...thuis } }).plek !== 'buiten' || interieurType(thuis) === 'geen', 'aansluiten: een gast wordt niet automatisch naast de host gezet');
ok(playRule({ speeltThuis: true, binnen: false, thuis: { ...thuis }, rol: 'gast' }).actie === playRule({ speeltThuis: true, binnen: false, thuis: { ...thuis }, rol: 'host' }).actie, 'thuis-cutscene: gast en host krijgen dezelfde regel');

// 4. geen hostcontrole in het betreden van panden of de eigen woning (alleen kicken is een hostrecht)
for (const f of ['interiors.js', 'home.js', 'flatnav.js', 'spawnbinnen.js', 'interiordoor.js']) {
  const src = fs.readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8');
  ok(!/isHost\b|isCoopHost|hostOnly|rol\s*===\s*'host'/.test(src), f + ' heeft geen hostcontrole');
}

console.log(bad ? `${bad} van ${n} controles faalden` : `OK: ${n} controles`);
process.exit(bad ? 1 : 0);
