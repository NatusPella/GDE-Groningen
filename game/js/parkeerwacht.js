// De parkeerwacht (verzonnen: Handhaver Dijkstra van Parkeerdienst Noord; geen echte persoon of dienst). Een stilstaand eigen voertuig dat een bon van
// het parkeerbeleid verdient (parkeerbeleid.js beoordeel) krijgt die niet meer onzichtbaar: een wacht komt te voet aanlopen, schrijft de bon en loopt
// weer weg. Zonder geweld, zonder aanraking, met een rustig tempo. Puur: geen three.js, geen kaart; parkeerwacht3d.js tekent de figuur.
// Geld: alleen via de betaal-terugroep van offences.js (wallet.js, reden 'parking'); dit bestand rekent niets zelf af.
// Samen spelen: de bon is per speler (de eigenaar van het voertuig betaalt, #429); de wacht is een lokale figuur in de wereld van wie het spel
// opende (niet in het snapshot): een gast krijgt zijn bon wel, maar ziet de wacht niet lopen (open punt).
const WACHT_SNELHEID = 1.5;     // m/s, rustig wandelen
export const WACHT_START_M = 22;       // zoveel meter van het voertuig begint de wacht
export const WACHT_STOP_M = 1.6;       // zo dicht bij het voertuig blijft de wacht staan
export const WACHT_SCHRIJF_S = 3;      // seconden schrijven
export const WACHT_MAX = 2;            // zoveel wachten tegelijk (budget)
const WACHT_TEKST = {
  bon: () => 'De parkeerwacht heeft een bon onder je ruitenwisser gestoken.',
  terug: () => 'De parkeerwacht ziet je terugkomen en loopt door.',
};

// Een vaste richting per voertuig, zodat elke run dezelfde wacht ziet.
const hoekVan = (id) => { const h = Math.imul((Number(id) | 0) + 0x9e3779b9, 0x85ebca6b) >>> 0; return (h % 3600) / 3600 * Math.PI * 2; };
const hoekVerschil = (doel, nu) => Math.atan2(Math.sin(doel - nu), Math.cos(doel - nu));

// Loop naar (x, y); geeft de resterende afstand. Vloeiend: de wacht draait bij, trekt op en remt af (w.sp is zijn tempo in m/s).
function loopNaar(w, x, y, dt, stopM = 0) {
  const dx = x - w.x, dy = y - w.y, d = Math.hypot(dx, dy);
  if (d < 1e-6) { w.sp = 0; return 0; }
  const verschil = hoekVerschil(Math.atan2(dy, dx), w.angle);
  w.angle += Math.max(-4 * dt, Math.min(4 * dt, verschil));
  const bijdraaien = Math.max(0.15, 1 - Math.abs(verschil) / 1.2);
  const remmen = Math.max(0.35, Math.min(1, (d - stopM) / 3)); // de laatste drie meter rustig afremmen
  const doel = WACHT_SNELHEID * bijdraaien * remmen;
  w.sp += Math.max(-2 * dt, Math.min(2 * dt, doel - w.sp));
  const stap = Math.min(d, w.sp * dt);
  w.x += Math.cos(w.angle) * stap; w.y += Math.sin(w.angle) * stap;
  return d - stap;
}

export const nieuweWachten = () => [];

// Bestel een wacht bij een voertuig. false als het niet kan (al een wacht bij dit voertuig of het budget is op): de aanroeper probeert later opnieuw.
// vrij(ax, ay, bx, by) is het pad tussen twee punten vrij van gebouwen (pedgeom.lineOfSight; zonder kaart altijd waar). De wacht begint niet meer
// blind op een vaste richting: bij een gebouw of muur in de weg (bekeken in beeld, 21-12: hij begon in een pand en liep door de gevel) probeert hij
// andere richtingen en dichterbij, en komt hij pas als hij een vrij pad heeft.
const START_AFSTANDEN = [WACHT_START_M, 15, 9, 5];
const START_HOEKEN = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, Math.PI];
export function bestelWacht(lijst, auto, slot, soort, vrij = null) {
  if (!auto || lijst.length >= WACHT_MAX || lijst.some((w) => w.auto === auto)) return false;
  const a0 = hoekVan(auto.id);
  let a = a0, sx = auto.x + Math.cos(a0) * START_AFSTANDEN[START_AFSTANDEN.length - 1], sy = auto.y + Math.sin(a0) * START_AFSTANDEN[START_AFSTANDEN.length - 1];   // geen vrij pad te vinden: dichtbij beginnen (parkeerwacht3d houdt hem onzichtbaar tot hij buiten staat), de bon valt toch
  if (vrij) {
    zoek: for (const d of START_AFSTANDEN) for (const da of START_HOEKEN) {
      const h = a0 + da, x = auto.x + Math.cos(h) * d, y = auto.y + Math.sin(h) * d;
      if (vrij(x, y, auto.x, auto.y)) { a = h; sx = x; sy = y; break zoek; }
    }
  } else { sx = auto.x + Math.cos(a) * WACHT_START_M; sy = auto.y + Math.sin(a) * WACHT_START_M; }
  lijst.push({ auto, slot: slot | 0, soort, sx, sy, x: sx, y: sy, angle: a + Math.PI, sp: 0, fase: 'aan', t: 0 });
  return true;
}

// Een stap voor alle wachten. feit(w) geeft { weg (het voertuig rijdt of is weg), eigenaarNabij }. betaal(slot, auto, soort) rekent de bon af,
// melding(slot, tekst) zegt het de speler. Geeft de wachten die klaar zijn (voor het opruimen van de figuur); ze gaan zelf uit de lijst.
export function tikWachten(lijst, dt, feit, betaal, melding = () => {}) {
  const klaar = [];
  for (let i = lijst.length - 1; i >= 0; i--) {
    const w = lijst[i], f = feit(w) || {};
    if ((w.fase === 'aan' || w.fase === 'schrijf') && (f.weg || f.eigenaarNabij)) { // geen bon: de wacht loopt door
      w.fase = 'af';
      if (f.eigenaarNabij && !f.weg) melding(w.slot, WACHT_TEKST.terug());
      if (w.auto.bon) w.auto.bon.klaarP = false; // het voertuig mag later opnieuw beoordeeld worden
    }
    if (w.fase === 'aan') {
      if (loopNaar(w, w.auto.x, w.auto.y, dt, WACHT_STOP_M) <= WACHT_STOP_M + 0.05) { w.fase = 'schrijf'; w.t = 0; w.sp = 0; }
    } else if (w.fase === 'schrijf') {
      w.angle += Math.max(-3 * dt, Math.min(3 * dt, hoekVerschil(Math.atan2(w.auto.y - w.y, w.auto.x - w.x), w.angle)));
      w.t += dt;
      if (w.t >= WACHT_SCHRIJF_S) { betaal(w.slot, w.auto, w.soort); melding(w.slot, WACHT_TEKST.bon()); w.fase = 'af'; }
    }
    if (w.fase === 'af' && loopNaar(w, w.sx, w.sy, dt) < 0.5) { lijst.splice(i, 1); klaar.push(w); }
  }
  return klaar;
}

// Is dit een bon van het parkeerbeleid (en niet de gele bon van het fietspad)? Alleen die gaan via de wacht.
export const viaWacht = (world) => !!world && world.parkeerwachtFiguur === true;
