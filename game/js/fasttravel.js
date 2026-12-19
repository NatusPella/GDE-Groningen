// Snelreizen in de wereld (G49, besluit eigenaar 11-12): je stapt in bij een bushalte, een station of een taxistandplaats, kiest
// een bestemming, ziet een korte rit en betaalt. De trein heeft dat al (de kaartautomaat, stationtravel.js, met de echte rit van
// #926); de bushalte (bushalte.js) en de taxistandplaats (taxirank.js) krijgen hier hun bestemmingen. De rit zelf is dezelfde als
// "Reis erheen" op de kaart (reiskaart.js reisOptieVoor, reisrit.js startMeerijden): dezelfde prijs, dezelfde scène, dezelfde aankomst.
// Niet tijdens een missie, een dienst of met sterren.
// Puur: geen wereld, geen DOM. Test: scripts/fasttravel_test.mjs.
//
// Samen spelen: alleen jij reist (zoals Reis erheen, G4): de anderen blijven waar ze zijn, er is geen stemming en met meer spelers
// springt de klok niet (reisrit.js). Bij een bushalte of standplaats drukt ook een gast E en kiest zelf een bestemming (#1563: gastHalteE,
// gastRankE in coopgastlokaal.js); de kaart, Reis erheen, geeft dezelfde rit. De kaartautomaat van de trein volgt nog.

// Een plek die je als bestemming kunt kiezen: { id, name, x, y, soort } (soort: doel, thuis, plek, plaats).
// landmarks: map.meta.landmarks, towns: worldplaces.js worldTownSigns() ({ n, x, y, kind }), home: { x, y } of null,
// waypoint: goal.js getUserWaypoint() of null.
export const CITY_R = 6000;       // herkenningspunten tot zo ver van het midden van de stad horen bij de stad
export const CITY_CENTRE = { x: 214, y: 10 };
export function fastTravelPlaces({ landmarks = [], towns = [], home = null, waypoint = null } = {}) {
  const out = [];
  const ok = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  if (ok(waypoint)) out.push({ id: 'doel', name: waypoint.name ? `Je doel: ${waypoint.name}` : 'Je doel op de kaart', x: waypoint.x, y: waypoint.y, soort: 'doel' });
  if (ok(home)) out.push({ id: 'thuis', name: 'Thuis', x: home.x, y: home.y, soort: 'thuis' });
  for (const l of landmarks || []) if (ok(l) && l.name) out.push({ id: 'l:' + l.name, name: l.name, x: l.x, y: l.y, soort: 'plek' });
  for (const t of towns || []) {
    if (!ok(t) || !t.n || (t.kind !== 'town' && t.kind !== 'city')) continue;
    if (Math.hypot(t.x - CITY_CENTRE.x, t.y - CITY_CENTRE.y) < CITY_R / 2) continue; // de stad zelf is geen bestemming
    if (out.some((p) => p.name === t.n)) continue;
    out.push({ id: 't:' + t.n, name: t.n, x: t.x, y: t.y, soort: 'plaats' });
  }
  return out;
}

// De bestemmingen voor een halte of standplaats: verder dan minM, het doel en thuis bovenaan, dan de plekken in de stad op
// afstand, dan de plaatsen in het Ommeland op afstand; hooguit max. route(place) geeft een rit of null (geen verbinding).
const RANG = { doel: 0, thuis: 1, plek: 2, plaats: 3 };
export function pickDestinations(places, from, { minM = 0, max = 10, route = () => true } = {}) {
  if (!from || !Array.isArray(places)) return [];
  const d = (p) => Math.hypot(p.x - from.x, p.y - from.y);
  const lijst = places.filter((p) => d(p) >= minM).sort((a, b) => (RANG[a.soort] ?? 9) - (RANG[b.soort] ?? 9) || d(a) - d(b));
  const out = [];
  for (const p of lijst) {
    if (out.length >= max) break;
    const r = route(p);
    if (r) out.push({ place: p, route: r === true ? null : r });
  }
  return out;
}

// Waarom snelreizen nu niet kan, of ''. wanted: sterren, gate: de reden van playergate.js (een missie, dienst of activiteit loopt),
// vehicle: de speler zit in een voertuig, swimming: in het water.
export const STERREN_TEKST = 'Niet met sterren: eerst de politie kwijt';
export function fastTravelBlock({ wanted = 0, gate = '', vehicle = false, swimming = false } = {}) {
  if (wanted > 0) return STERREN_TEKST;
  if (gate) return gate;
  if (vehicle) return 'Stap eerst uit';
  if (swimming) return 'Eerst even uit het water klimmen';
  return '';
}

// Eén rij in het menu van een halte of standplaats: wat het kost en hoe lang het duurt (een optie uit reiskaart.js reisOptieVoor).
export function destinationRow(place, optie, { gast = false } = {}) {
  const prijs = optie && optie.price > 0 ? optie.price : 0;
  const lijn = optie && optie.lines && optie.lines.length ? [...new Set(optie.lines.map((l) => l.name).filter(Boolean))].join(' + ') : '';
  const over = optie && optie.transfers ? (optie.transfers === 1 ? '1 overstap' : `${optie.transfers} overstappen`) : '';
  const delen = [lijn, over, optie && optie.eta ? optie.eta : '', optie && optie.volgende ? optie.volgende : ''].filter(Boolean);
  if (gast) delen.push('alleen jij');
  return { id: place.id, label: place.name, desc: delen.join(' · '), price: prijs, afford: !optie || optie.afford !== false, blokkade: (optie && optie.blokkade) || '' };
}

// --- de taxistandplaats (taxirank.js) ---------------------------------------------------------------------------------------
export const RANK_PROMPT_R = 3;   // m: zo dicht bij de paal staat de E-prompt
export const RANK_SEE_R = 220;    // m: palen binnen deze afstand staan in beeld
export const RANK_OPEN_M = 25;    // m: zo ver mag de paal van het punt uit de kaartdata naar open grond schuiven
// De plek van de paal: f is de standplaats uit facilities.js ({ x, y, name }), open een open plek in de buurt (findOpenSpawn) of null,
// road het dichtstbijzijnde wegpunt of null. De paal staat op open grond (anders het punt zelf) en het bord kijkt naar de weg.
export function rankSpot(f, open = null, road = null) {
  if (!f || !Number.isFinite(f.x) || !Number.isFinite(f.y)) return null;
  const o = open && Number.isFinite(open.x) && Number.isFinite(open.y) && Math.hypot(open.x - f.x, open.y - f.y) <= RANK_OPEN_M ? open : f;
  const ang = road && Number.isFinite(road.x) && Math.hypot(road.x - o.x, road.y - o.y) > 0.3 ? Math.atan2(road.y - o.y, road.x - o.x) : 0;
  return { x: o.x, y: o.y, ang, naam: String(f.name || 'Taxistandplaats').replace(/\s+\d+$/, '') }; // 'Taxistandplaats Stationsgebied 2': het volgnummer hoort niet op het bord
}
