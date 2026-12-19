// Het soort en de stijl van een pand uit de BAG (#1504, ADR 0070). Puur: geen DOM, geen three.js.
// De wereldbouw (worldbuilder.js buildBuilding, scripts/world/build_province.mjs) leest hier het gebruiksdoel, het aantal
// verblijfsobjecten en het bouwjaar per pand; het spel zelf haalt niets op, het ziet alleen de rijvelden in de tegel:
//   type   het soort (de namen die models3d_buildings.js archetypeOf kent)
//   year   het bouwjaar (BAG)
//   bk     de bouwvorm van een flat: 'tower' (hoogbouw), 'gallery' (galerijflat), 'portico' (portiek, laagbouwflat)
//   ug, vo gebruiksdoelen (bitmasker USE) en aantal verblijfsobjecten, voor de audit en het interieur
//   mon    rijksmonumentnummer (RCE)
// Fps: alleen andere waarden in dezelfde generatoren; geen extra geometrie of materialen per pand.

// gebruiksdoel (BAG) -> bit; de volgorde is vast (scripts/world/fetch_bag_pand.mjs schrijft hetzelfde masker)
export const USE_BITS = ['woonfunctie', 'winkelfunctie', 'kantoorfunctie', 'industriefunctie', 'onderwijsfunctie', 'gezondheidszorgfunctie', 'bijeenkomstfunctie', 'logiesfunctie', 'sportfunctie', 'celfunctie', 'overige gebruiksfunctie'];
export const USE = { woon: 1, winkel: 2, kantoor: 4, industrie: 8, onderwijs: 16, zorg: 32, bijeenkomst: 64, logies: 128, sport: 256, cel: 512, overig: 1024 };
export const useMask = (s) => String(s || '').split(',').reduce((m, k) => { const i = USE_BITS.indexOf(k.trim()); return i < 0 ? m : m | (1 << i); }, 0);

const STOREY = 3.1;

// de bouwperiode: 1 voor 1900, 2 1900-1944, 3 1945-1969, 4 1970-1989, 5 vanaf 1990, 0 onbekend
export function eraOf(year) {
  const y = Number(year) || 0;
  if (y < 1000) return 0;
  if (y < 1900) return 1;
  if (y < 1945) return 2;
  if (y < 1970) return 3;
  if (y < 1990) return 4;
  return 5;
}

// OSM-labels die specifieker zijn dan BAG: die blijven staan (een kerk, school, schuur of woonboot is dat ook als BAG zwijgt)
const KEEP_OSM = new Set(['church', 'cathedral', 'chapel', 'school', 'hospital', 'houseboat', 'garage', 'garages', 'carport', 'shed', 'farm', 'farmhouse', 'barn', 'farm_auxiliary', 'cowshed', 'stable', 'greenhouse',
  'industrial', 'warehouse', 'retail', 'commercial', 'office', 'hotel', 'civic', 'public', 'sports_centre', 'dormitory', 'construction', 'service', 'roof', 'water_tower', 'guardhouse', 'static_caravan', 'kindergarten', 'university', 'train_station', 'supermarket']);
const WEAK_COMMERCIAL = new Set(['retail', 'commercial', 'office', 'supermarket']);
const SINGLE_OSM = new Set(['house', 'detached', 'terrace', 'semidetached_house', 'residential', 'bungalow']);

// de bouwlagen: BAG/3D BAG (lv) boven de wandhoogte
export const floorsOf = (rec, wall) => (rec && rec.lv > 0 ? rec.lv : Math.max(1, Math.round((wall || 0) / STOREY)));

// De bouwlagen uit BAG (b3_bouwlagen, #1504) voor het model: de typen waar de wand in verdiepingen wordt getekend. Een pand met
// een bekend aantal bouwlagen krijgt dat aantal (1 tot 14) in plaats van een gok uit de hoogte; schuren, kerken en industrie houden
// hun eigen maat. Geeft null als BAG hier niets zegt (de bestaande waarde blijft).
export const LV_TYPES = new Set(['house', 'detached', 'terrace', 'semidetached_house', 'residential', 'bungalow', 'yes', 'apartments', 'retail', 'office', 'dormitory', 'hotel']);
export function bagLevels(type, rec) {
  const lv = rec && Number(rec.lv);
  if (!lv || lv < 1 || !LV_TYPES.has(type)) return null;
  const max = type === 'apartments' || type === 'office' || type === 'retail' || type === 'hotel' || type === 'dormitory' ? 14 : type === 'yes' ? 6 : 4; // een huis heeft geen tien lagen
  return Math.min(max, Math.round(lv));
}

// Het soort van een pand. tag: de OSM-tag (of 'yes'); rec: { ug, vo, year? }; a: voetafdruk (m2); floors: bouwlagen;
// urban 0..1. -> { type, bk? } of null als BAG niets zegt (de oude regel blijft).
export function typeFromBag(tag, rec, { a = 0, floors = 1, urban = 1 } = {}) {
  if (!rec || (rec.ug === undefined && rec.vo === undefined)) return null;
  const ug = rec.ug || 0, vo = rec.vo || 0, t = tag || 'yes';
  const other = ug & ~USE.woon;
  const woon = !!(ug & USE.woon);
  const shopOnly = !!(ug & USE.winkel) && !(ug & ~(USE.winkel | USE.woon | USE.overig));
  // een specifiek OSM-label blijft, behalve een winkel of kantoor waar BAG alleen woningen ziet
  const homeOnly = woon && !(ug & ~(USE.woon | USE.overig));
  if (KEEP_OSM.has(t) && !(WEAK_COMMERCIAL.has(t) && homeOnly)) return { type: t };
  const flat = () => {
    const bk = floors >= 9 ? 'tower' : floors >= 5 ? 'gallery' : 'portico';
    return { type: 'apartments', bk };
  };
  // BAG telt de woningen: OSM's 'apartments' op een pand met een paar woningen onder een dak (boven- en benedenwoning) is een rij- of
  // eengezinshuis; een flat is een pand met zes of meer objecten, of drie of meer onder elkaar op drie verdiepingen
  const isFlat = woon && (vo >= 6 || (vo >= 3 && floors >= 3));
  if (t === 'apartments') return woon && !isFlat && vo > 0 ? { type: 'house', single: true } : flat();
  if (SINGLE_OSM.has(t) && !isFlat && woon && (ug & (USE.winkel | USE.kantoor)) && !(ug & ~(USE.woon | USE.winkel | USE.kantoor | USE.overig))) return { type: 'retail' };
  if (SINGLE_OSM.has(t) && !isFlat) return { type: t === 'residential' ? 'house' : t, single: t === 'house' || t === 'residential' };
  // zonder verblijfsobject: een bijgebouw (garage, schuur) of een bouwwerk dat BAG niet als object telt
  if (vo === 0 && !ug) return a < 150 ? { type: 'garage' } : urban < 0.5 ? { type: 'farm_auxiliary' } : null;
  if (ug === USE.overig) return a < 60 ? { type: 'garage' } : null;
  if (ug & USE.onderwijs) return { type: 'school' };
  if (ug & USE.zorg) return { type: 'hospital' };
  if (ug & USE.cel) return { type: 'public' };
  if (ug & USE.sport && !woon) return { type: 'sports_centre' };
  if (ug & USE.logies && !woon) return { type: 'hotel' };
  if (ug & USE.bijeenkomst && !woon) return { type: a > 250 ? 'civic' : 'public' };
  if (ug & USE.industrie && !woon && !(ug & USE.winkel)) return { type: a < 45 ? 'garage' : 'industrial' };
  if (ug & USE.kantoor && !woon && !(ug & USE.winkel)) return { type: 'office' };
  if (ug & USE.winkel && !woon) return { type: 'retail' };
  // winkel of kantoor met wonen erboven: een winkelpand; een groot blok met veel objecten is een flat met plint
  if (woon && (shopOnly || (ug & (USE.kantoor | USE.industrie | USE.bijeenkomst | USE.logies)))) return vo > 8 && floors >= 3 ? flat() : { type: 'retail' };
  if (woon) return isFlat ? flat() : { type: 'house', single: true };
  return null; // alleen 'overige gebruiksfunctie' (een kerk, een scoutinggebouw): de oude regel
}

// de grove klasse die de audit vergelijkt: BAG ziet er zo uit, het spel (type) zo
export function classFromBag(rec, { floors = 1, a = 0 } = {}) {
  if (!rec || (rec.ug === undefined && rec.vo === undefined)) return null;
  const ug = rec.ug || 0, vo = rec.vo || 0, woon = !!(ug & USE.woon);
  if (!ug) return vo === 0 ? 'bijgebouw' : 'overig';
  if (ug === USE.overig) return a < 60 ? 'bijgebouw' : 'overig';
  if (ug & USE.onderwijs) return 'onderwijs';
  if (ug & USE.zorg) return 'zorg';
  if (ug & USE.industrie && !woon) return 'industrie';
  if (ug & USE.kantoor && !woon) return 'kantoor';
  if (ug & USE.winkel && !woon) return 'winkel';
  if (ug & (USE.bijeenkomst | USE.logies | USE.sport | USE.cel) && !woon) return 'publiek';
  const flat = vo >= 6 || (vo >= 3 && floors >= 3);
  if (woon && (ug & (USE.winkel | USE.kantoor)) && !(vo > 8 && floors >= 3)) return 'winkelpand';
  if (woon) return flat ? 'flat' : 'woning';
  return 'overig';
}
export function classFromType(type, h = 2) {
  switch (type) {
    case 'house': case 'detached': case 'terrace': case 'semidetached_house': case 'bungalow': case 'residential': return 'woning';
    case 'apartments': case 'dormitory': return 'flat';
    case 'school': case 'kindergarten': case 'university': return 'onderwijs';
    case 'hospital': return 'zorg';
    case 'retail': case 'commercial': case 'supermarket': return 'winkel';
    case 'office': return 'kantoor';
    case 'industrial': case 'warehouse': return 'industrie';
    case 'hotel': case 'civic': case 'public': case 'sports_centre': case 'church': case 'cathedral': case 'chapel': return 'publiek';
    case 'garage': case 'garages': case 'carport': case 'shed': case 'farm_auxiliary': case 'barn': case 'cowshed': case 'stable': case 'greenhouse': case 'houseboat': return 'bijgebouw';
    default: return h >= 4 ? 'overig' : 'overig';
  }
}
// winkel, kantoor en winkelpand vallen in de audit samen: een winkelpand is een winkel met een flat of woning boven
const auditClass = (c) => (c === 'winkelpand' ? 'winkel' : c);

// --- buren: gedeelde muren geven rij-, hoek-, twee-onder-een-kap- of vrijstaand ---------------------------------

const SHARE_TOL = 0.45, SHARE_MIN = 1.8;
function edgesOf(P) { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.5) out.push([a, b, L]); } return out; }
// lengte van het stuk van muur A dat langs muur B loopt (evenwijdig, binnen SHARE_TOL)
function overlap(ea, eb) {
  const [a, b, L] = ea, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const d = (p) => Math.abs((p[0] - a[0]) * -uy + (p[1] - a[1]) * ux);
  if (d(eb[0]) > SHARE_TOL || d(eb[1]) > SHARE_TOL) return 0;
  const t0 = (eb[0][0] - a[0]) * ux + (eb[0][1] - a[1]) * uy, t1 = (eb[1][0] - a[0]) * ux + (eb[1][1] - a[1]) * uy;
  return Math.max(0, Math.min(L, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)));
}

// rows: de gebouwrijen van een pak ({ pts, type, single? }); een rij met `single` (BAG: een of twee woningen, de vorm nog onbekend)
// krijgt type terrace (rij of hoek), semidetached_house (twee-onder-een-kap) of detached (vrijstaand). -> aantal rijen veranderd
export function refineByNeighbours(rows) {
  const CELL = 40, grid = new Map();
  const info = rows.map((r) => {
    const xs = r.pts.map((p) => p[0]), ys = r.pts.map((p) => p[1]);
    return { r, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], e: edgesOf(r.pts), nb: new Set() };
  });
  info.forEach((o, i) => {
    for (let x = Math.floor((o.bb[0] - 1) / CELL); x <= Math.floor((o.bb[2] + 1) / CELL); x++) for (let y = Math.floor((o.bb[1] - 1) / CELL); y <= Math.floor((o.bb[3] + 1) / CELL); y++) {
      const k = x + ',' + y;
      (grid.get(k) || grid.set(k, []).get(k)).push(i);
    }
  });
  info.forEach((o, i) => {
    if (!o.r.single) return;
    const cand = new Set();
    for (let x = Math.floor((o.bb[0] - 1) / CELL); x <= Math.floor((o.bb[2] + 1) / CELL); x++) for (let y = Math.floor((o.bb[1] - 1) / CELL); y <= Math.floor((o.bb[3] + 1) / CELL); y++) for (const j of grid.get(x + ',' + y) || []) if (j !== i) cand.add(j);
    for (const j of cand) {
      const q = info[j];
      if (q.bb[0] > o.bb[2] + 1 || q.bb[2] < o.bb[0] - 1 || q.bb[1] > o.bb[3] + 1 || q.bb[3] < o.bb[1] - 1) continue;
      let L = 0;
      for (const ea of o.e) for (const eb of q.e) L += overlap(ea, eb);
      if (L >= SHARE_MIN) o.nb.add(j);
    }
  });
  let n = 0;
  for (const o of info) {
    if (!o.r.single) continue;
    // buren die zelf ook een woning zijn tellen; een flat of schuur ernaast maakt het geen rij
    const homes = [...o.nb].filter((j) => info[j].r.single || ['house', 'terrace', 'detached', 'semidetached_house'].includes(info[j].r.type));
    let type;
    if (!homes.length) type = 'detached';
    else if (homes.length === 1) {
      const q = info[homes[0]];
      const qHomes = [...q.nb].filter((j) => info[j].r.single || ['house', 'terrace', 'detached', 'semidetached_house'].includes(info[j].r.type));
      type = qHomes.length <= 1 ? 'semidetached_house' : 'terrace';
    } else type = 'terrace';
    o.r.type = type;
    n++;
  }
  for (const o of info) delete o.r.single;
  return n;
}
