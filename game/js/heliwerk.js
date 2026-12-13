// Werk in de lucht (golf 4, g4): de vijf opdrachten van de loopbaan Lucht (ambulancevlucht, rondvlucht, luchtfoto, spandoek, proefvlucht)
// telden alle zes dezelfde heliRuns: wie "sleep twee keer het spandoek" las, vloog twee keer de Ballonjacht. Elke stapsoort heeft nu een eigen
// variant op het plan-formaat van heliplan.js, met één eigen regel, en een eigen teller (heliRuns_<variant>). De stapvolgorde en de stap-ids van
// de loopbaan veranderen niet. Pure code zonder THREE of DOM; heliplan.js bouwt de legs, helirun.js vliegt ze. Tests: scripts/heliwerk_test.mjs.
// Samen spelen: een verhaalstap is per speler (#429): wie de opdracht heeft vliegt zijn eigen run in zijn eigen heli en krijgt loon en voortgang
// zelf; de teller staat in de eigen save. Een gast zonder die stap kan de run niet starten. Niets is een hostrecht; een rol voor een meevlieger
// (fotograaf, navigator) hangt aan de stoel en staat nog open.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const PHOTO_SCORE = 500;       // een foto of een hijsmoment
export const LAND_SCORE = 300;        // een landing op de H (de ambulancevlucht weegt hem dubbel)
export const COMFORT_MAX = 600;       // de comfortmeter van de rondvlucht

// Wat elke variant anders doet. `medals`: de scoredrempels voor zilver en goud (brons is een gehaalde run).
export const WERK = {
  ambulance: {
    stat: 'heliRuns_ambulance', title: 'Ambulancevlucht', sub: 'Spoed: naar de melding, hang stil voor de lier, en land netjes terug op het UMCG',
    timeLimit: 210, ringBonus: 4, landScore: LAND_SCORE * 2, medals: [1300, 1900],
    doneText: 'De patiënt is afgeleverd! Dijkstra knikt tevreden.', failText: 'Te laat: de ambulance was er eerder…', rule: 'De landing telt dubbel',
  },
  rondvlucht: {
    stat: 'heliRuns_rondvlucht', title: 'Rondvlucht', sub: 'Toeristen boven de stad: rustig vliegen, geen rukken en geen rare bochten', timeLimit: 0, ringBonus: 0,
    rustig: true, landScore: LAND_SCORE, medals: [1300, 1700],
    doneText: 'De toeristen klappen: wat een rustige vlucht!', failText: 'De toeristen willen terug naar de grond…', rule: 'De comfortmeter telt mee',
  },
  luchtfoto: {
    stat: 'heliRuns_luchtfoto', title: 'Luchtfoto\'s', sub: 'Hilbrand wil drie foto\'s: hang stil met de neus naar het doel', timeLimit: 0, ringBonus: 0,
    landScore: LAND_SCORE, medals: [1300, 1700],
    doneText: 'Drie scherpe foto\'s voor de krant!', failText: 'Geen foto\'s vandaag…', rule: 'Stilhangen met de neus naar het doel',
  },
  spandoek: {
    stat: 'heliRuns_spandoek', title: 'Spandoek', sub: 'Laag en traag door de strook: het spandoek moet leesbaar blijven', timeLimit: 240, ringBonus: 0,
    maxSpeed: 14, landScore: LAND_SCORE, medals: [900, 1300],
    doneText: 'Het spandoek hing er prachtig bij!', failText: 'Het spandoek is niet gelezen…', rule: 'Laag en langzamer dan 14 m/s',
  },
  proefvlucht: {
    stat: 'heliRuns_proefvlucht', title: 'Proefvlucht voor het brevet', sub: 'Gerlof kijkt mee: ringen, stilhangen en landen, zonder aanwijzingen', timeLimit: 260, ringBonus: 3,
    zonderHints: true, landScore: LAND_SCORE, medals: [1400, 1900],
    doneText: 'Geslaagd! Gerlof pakt het brevet al.', failText: 'Gerlof schudt zijn hoofd: nog eens oefenen.', rule: 'Zonder aanwijzingen, één cijfer',
  },
};
export const WERK_IDS = Object.keys(WERK);
export const isWerk = (v) => Object.prototype.hasOwnProperty.call(WERK, v);
// de eigen teller van een variant; de oude heliRuns blijft voor alles tellen (de prestatie Piloot van Grunn en het loon)
export const werkStat = (v) => (isWerk(v) ? WERK[v].stat : null);

// De variant van een verhaalstap (goal.variant van een dienst met telling 'vlucht'), of null voor de gewone Ballonjacht.
export const variantVanDoel = (goal) => (goal && goal.telling === 'vlucht' && isWerk(goal.variant) ? goal.variant : null);

// De opdracht van het moment, voor het helidek van het UMCG: story.js zet hier een leesfunctie neer die de variant geeft van de lopende
// dienst-stap (alleen als de speler aan het werk is), of null. Zo hoeft helirun.js het verhaal niet te kennen.
let variantHaak = null;
export const zetVariantHaak = (f) => { variantHaak = typeof f === 'function' ? f : null; };
export const huidigeVariant = () => { try { const v = variantHaak ? variantHaak() : null; return isWerk(v) ? v : null; } catch (e) { return null; } };

// De hoek van het plan: de foto's staan op herkenningspunten van de stad (WGS-coördinaten), met het punt waar de neus heen moet.
export const FOTO_PLEKKEN = {
  martinitoren: { naam: 'de Martinitoren', at: [53.21917, 6.56806] },
  grotemarkt: { naam: 'de Grote Markt', at: [53.21788, 6.56614] },
  euroborg: { naam: 'de Euroborg', at: [53.20526, 6.58856] },
};

// Stilhangen (leg 'hold'): binnen `r` meter van het punt, op `z` ± dz, bijna stil en met de neus binnen `hoek` radialen naar het doel.
export const HOLD = { r: 26, dz: 12, speed: 4.5, hoek: 0.75, need: 3, drain: 0.3 };
export function holdCheck(v, leg) {
  const d = Math.hypot(v.x - leg.x, v.y - leg.y);
  const dz = v.z - leg.z;
  const speed = Math.hypot(v.vx || 0, v.vy || 0);
  const focus = leg.focus || null;
  const err = focus ? Math.abs(wrap(Math.atan2(focus.y - v.y, focus.x - v.x) - v.angle)) : 0;
  const okPos = d <= HOLD.r, okZ = Math.abs(dz) <= HOLD.dz, okV = speed <= HOLD.speed, okFocus = err <= HOLD.hoek;
  return { ok: okPos && okZ && okV && okFocus, okPos, okZ, okV, okFocus, d, dz, speed, err };
}
// Eén stap: de balk loopt op zolang alles klopt en zakt traag als iets niet klopt. Geeft true als de foto genomen is.
export function holdStep(st, leg, v, dt) {
  const c = holdCheck(v, leg);
  st.check = c;
  st.catchP = clamp((st.catchP || 0) + (c.ok ? dt : -dt * HOLD.drain), 0, HOLD.need);
  return st.catchP >= HOLD.need;
}

// De comfortmeter van de rondvlucht: elke versnelling boven de drempel (rukken, plotseling remmen, steil stijgen of zakken) kost punten, een
// rustig stuk telt als comfort. Eén stap per frame met de snelheid van het toestel.
export const COMFORT = { acc: 7, vz: 5, per: 40 };
export const makeComfort = () => ({ prev: null, rukken: 0, t: 0 });
export function comfortStep(c, v, dt) {
  if (!(dt > 0)) return c;
  c.t += dt;
  const cur = { x: v.vx || 0, y: v.vy || 0, z: v.vz || 0 };
  if (c.prev) {
    const a = Math.hypot(cur.x - c.prev.x, cur.y - c.prev.y) / dt;
    if (a > COMFORT.acc || Math.abs(cur.z) > COMFORT.vz) c.rukken += dt; // seconden dat het onrustig was
  }
  c.prev = cur;
  return c;
}
export const comfortScore = (c) => Math.round(clamp(COMFORT_MAX - c.rukken * COMFORT.per, 0, COMFORT_MAX));

// Een ring telt in de spandoekvlucht alleen als je langzaam genoeg bent (de ring heeft dan maxSpeed): anders is het spandoek niet te lezen.
export const tePasSnel = (leg, v) => !!leg && leg.maxSpeed > 0 && Math.hypot(v.vx || 0, v.vy || 0) > leg.maxSpeed;
