// De context voor de uitsluitlijst van Bezit (businessexclusion.excluded): voorzieningen, missiedoelen en je eigen huis uit de lopende wereld.
// bezitlive.setExclusionContext werd nergens aangeroepen, dus je kon het pand van een missiedoel of je eigen huis kopen (S12, #1482). Alleen
// bladmodules (missionquery, facilities): geen import van missions.js of main.js. De missiepunten worden één keer per stand van de keten
// verzameld (missionSpotsFrom loopt recursief door alle definities), niet bij elk pand.
import { getMissionDefs, getHomePlace, isMissionCompleted } from './missionquery.js';
import { missionSpotsFrom } from './businessexclusion.js';

// Een voltooide opdracht geeft zijn panden vrij: missionSpotsFrom geeft die akte 1, de context staat op akte 2 (excluded: act > s.act komt vrij).
// Een opdracht die nog komt of loopt, heeft akte 0: altijd uitgesloten.
const ACT_NOW = 2;
let cache = { key: '', spots: [] };

export function missionSpotsNow(defs = getMissionDefs(), done = isMissionCompleted) {
  const list = Array.isArray(defs) ? defs : [];
  const doneIdx = list.map((d, i) => (done(i) ? 1 : 0));
  const key = `${list.length}:${doneIdx.join('')}`;
  if (key !== cache.key) {
    const actOf = (d) => doneIdx[list.indexOf(d)] || 0;
    cache = { key, spots: missionSpotsFrom(list, actOf) };
  }
  return cache.spots;
}

// facilities.js trekt THREE mee (provinceworld): uitgesteld geladen, alleen in de browser, zodat de node-tests van bezitlive blijven draaien.
let facRef = null, facTried = false;
function facilitiesNow() {
  if (!facTried && typeof window !== 'undefined') {
    facTried = true;
    import('./facilities.js').then((m) => { facRef = m.FAC; }).catch(() => { /* geen voorzieningen: de typetabel van de uitsluitlijst blijft gelden */ });
  }
  return facRef && facRef.ready ? facRef.all : [];
}

// De soort voorziening binnen r meter van (x, y), of null (facilities.js FAC.all; leeg zolang de voorzieningen niet geladen zijn).
export function facilityAt(x, y, r, all = facilitiesNow()) {
  let best = null, bd = r;
  for (const f of all || []) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d <= bd) { bd = d; best = f.kind; }
  }
  return best;
}

export function exclusionContextNow() {
  const homeFn = getHomePlace();
  const home = typeof homeFn === 'function' ? homeFn() : null;
  return {
    facilityAt: (x, y, r) => facilityAt(x, y, r),
    missionSpots: missionSpotsNow(),
    act: ACT_NOW,
    home: home && Number.isFinite(home.x) && Number.isFinite(home.y) ? [{ x: home.x, y: home.y }] : [],
  };
}

export const __resetForTest = () => { cache = { key: '', spots: [] }; };
