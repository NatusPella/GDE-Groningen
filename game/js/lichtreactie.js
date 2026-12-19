// Richtingaanwijzers in de wereld (#1627, audit voertuigen B8; vervolg op signalcheck.js dat alleen de alarmlichten las).
// De knipperlichten tikten en gingen vanzelf uit, en niemand las ze. Nu twee kleine gevolgen, beide zonder boete en zonder ster:
//  - blinkerRoom: wie voor je knippert gaat afslaan en remt straks; het verkeer erachter houdt 20% meer ruimte (zoals bij alarmlichten);
//  - invoegGunst: knippert een mens (host of gast) naar de kant waar een AI-auto naast of schuin achter hem rijdt, dan laat die auto hem
//    erin: een tel lang 30% langzamer, geen toeter. Wie niet knippert krijgt die gunst niet (dat is snijden, trafficreact.js).
// Puur: platte velden, geen wereld, geen klok en geen toeval. v.indicator is 'left', 'right' of 'hazard' (indicators.js).
// Samen spelen: de gunst rekent wie het spel opende voor elk voertuig met een mens erachter, host en gast gelijk (hornreact.js drivenVehicles);
// de gast ziet de auto vertragen via de snapshot. Geen beloning en geen voortgang.
export const BLINKER_ROOM = 1.2;      // de volgafstand achter een knipperende auto is zoveel keer zo ruim
export const GUNST = { s: 2.2, mul: 0.7, minSpeed: 2.5, back: 26, ahead: 3, latMin: 1.2, latMax: 5.5, sameDir: 0.8 };

export function blinkerRoom(o) {
  return o && (o.indicator === 'left' || o.indicator === 'right') ? BLINKER_ROOM : 1;
}

// Is AI-auto v de auto die de knipperende mens h moet laten voorgaan? -> true | false.
// Rechts is de kant met een positieve zijafstand (het spel tekent y naar beneden: een positieve hoek draait naar rechts, indicators.js).
export function invoegGunst(v, h) {
  if (!v || !h || v === h) return false;
  const ind = h.indicator;
  if (ind !== 'left' && ind !== 'right') return false;
  if ((h.speed || 0) < GUNST.minSpeed || (v.speed || 0) < GUNST.minSpeed * 0.5) return false;
  if (Math.cos((v.angle || 0) - (h.angle || 0)) < GUNST.sameDir) return false;
  const fx = Math.cos(h.angle || 0), fy = Math.sin(h.angle || 0);
  const dx = v.x - h.x, dy = v.y - h.y;
  const fwd = dx * fx + dy * fy;
  const lat = dy * fx - dx * fy;
  if (fwd > GUNST.ahead || fwd < -GUNST.back) return false;      // naast hem of schuin achter hem
  const kant = ind === 'right' ? 1 : -1;
  const op = lat * kant;                                           // positief: v rijdt aan de kant waar h heen wil
  return op >= GUNST.latMin && op <= GUNST.latMax;
}

// Zet de gunst op v (een eigen veld, door de beller bewaard) en geeft true als dit de eerste keer is binnen de lopende gunst.
export function geefGunst(v, now) {
  const nieuw = !(now < (v._gunstUntil || 0));
  v._gunstUntil = now + GUNST.s;
  return nieuw;
}

// De kruissnelheid van v tijdens de gunst.
export function gunstCruise(v, now, cruise) {
  return v && now < (v._gunstUntil || 0) ? cruise * GUNST.mul : cruise;
}
