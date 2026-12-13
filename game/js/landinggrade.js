// De landing als moment (golf 4, g4): na elke landing op een baan een cijfer van 1 tot 10 uit de getallen die het vliegmodel al heeft
// (daalsnelheid, snelheid) en de plek op de baan (afstand tot het mikpunt, afwijking van de middenlijn), met een kaart en een eigen
// record per veld. Pure code zonder THREE of DOM; planeflight.js toont de kaart en de terugblik. Tests: scripts/landinggrade_test.mjs.
// Samen spelen: het cijfer en het record zijn van de speler die vloog. De host rekent de kist van een gast; de gast krijgt het cijfer als
// korte melding (world.coopMeld) en zijn record blijft op de host staan tot de gast zelf een kist neemt.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lin = (v, goed, slecht) => clamp(1 - (v - goed) / (slecht - goed), 0, 1); // 1 bij `goed` of beter, 0 bij `slecht` of erger

export const LAND = {
  sinkGoed: 1.0, sinkSlecht: 7,       // m/s daalsnelheid bij de grond
  afstandGoed: 25, afstandSlecht: 250, // m van het mikpunt
  lijnGoed: 2, lijnSlecht: 15,         // m naast de middenlijn
  vaartGoed: 1.25, vaartSlecht: 2.0,   // keer de overtreksnelheid
  mikpunt: 80,                         // m na het begin van de baan (korter bij een korte baan)
  harde: 5,                            // een harde landing kan niet hoger dan dit cijfer
  gewicht: { sink: 0.4, afstand: 0.25, lijn: 0.2, vaart: 0.15 },
};

// De plek van (x, y) op een baan: `along` is de afstand vanaf het begin, `across` de afstand naast de middenlijn (rechts positief).
export function stripPositie(strip, x, y) {
  if (!strip || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const c = Math.cos(strip.heading), s = Math.sin(strip.heading), dx = x - strip.x, dy = y - strip.y;
  return { along: dx * c + dy * s, across: -dx * s + dy * c };
}

export const mikpuntVan = (strip) => Math.min(LAND.mikpunt, (strip && strip.length ? strip.length : 520) * 0.2);

export const woordVoor = (cijfer) => (cijfer >= 9 ? 'boterzacht' : cijfer >= 8 ? 'mooi' : cijfer >= 6.5 ? 'netjes' : cijfer >= 4.5 ? 'kan beter' : 'ruw');
export const medailleVoor = (cijfer) => (cijfer >= 9 ? 3 : cijfer >= 7.5 ? 2 : cijfer >= 6 ? 1 : 0);

// d: { sink m/s (positief omlaag), speed m/s, stall m/s, strip, x, y, hard }. Geeft null zonder getallen.
export function gradeLanding(d) {
  if (!d || !Number.isFinite(d.sink) || !Number.isFinite(d.speed)) return null;
  const pos = stripPositie(d.strip, d.x, d.y) || { along: mikpuntVan(null), across: 0 };
  const mik = mikpuntVan(d.strip);
  const afstand = pos.along - mik;                 // negatief: te vroeg, positief: voorbij het mikpunt
  const lijn = pos.across;
  const stall = d.stall > 0 ? d.stall : 22;
  const delen = {
    sink: lin(Math.max(0, d.sink), LAND.sinkGoed, LAND.sinkSlecht),
    afstand: lin(Math.abs(afstand), LAND.afstandGoed, LAND.afstandSlecht),
    lijn: lin(Math.abs(lijn), LAND.lijnGoed, LAND.lijnSlecht),
    vaart: lin(d.speed / stall, LAND.vaartGoed, LAND.vaartSlecht),
  };
  const g = LAND.gewicht;
  let cijfer = 1 + 9 * (delen.sink * g.sink + delen.afstand * g.afstand + delen.lijn * g.lijn + delen.vaart * g.vaart);
  const hard = !!d.hard;
  if (hard) cijfer = Math.min(cijfer, LAND.harde);
  cijfer = Math.round(clamp(cijfer, 1, 10) * 10) / 10;
  return { cijfer, delen, hard, vaart: d.speed / stall, sink: Math.max(0, d.sink), afstand, lijn, kmh: Math.round(d.speed * 3.6), medaille: medailleVoor(cijfer), woord: woordVoor(cijfer) };
}

export const landingRecordId = (veldId) => 'landing-' + String(veldId || 'eelde');
const komma = (n, dec = 1) => n.toFixed(dec).replace('.', ',');

// De kaart: { kicker, title, body } voor hudcards.showCard. rec is wat recordChallengeResult teruggaf ({ newBest, prevBest }).
export function landingKaart(r, veldNaam = 'het veld', rec = null, extra = '') {
  if (!r) return null;
  const stukken = [`Daalsnelheid ${komma(r.sink)} m/s, ${r.kmh} km/u.`];
  const m = Math.round(Math.abs(r.afstand));
  stukken.push(m < 10 ? 'Precies op het mikpunt.' : r.afstand < 0 ? `${m} m voor het mikpunt.` : `${m} m voorbij het mikpunt.`);
  const l = Math.round(Math.abs(r.lijn));
  stukken.push(l < 2 ? 'Op de middenlijn.' : `${l} m naast de middenlijn.`);
  if (rec && rec.newBest) stukken.push(rec.prevBest == null ? 'Eerste record voor dit veld.' : `Nieuw record op ${veldNaam}, het oude was ${komma(rec.prevBest)}.`);
  if (extra) stukken.push(extra);
  return { kicker: `Landing op ${veldNaam}`, title: `${komma(r.cijfer)}: ${r.woord}`, body: stukken.join(' ') };
}

// Eén korte regel (maximaal 90 tekens) voor een gast die de kist van de host bestuurt.
export const landingRegel = (r) => (r ? `Landing ${komma(r.cijfer)}, ${r.woord}: ${komma(r.sink)} m/s, ${r.kmh} km/u.` : '');

// De terugblik van opzij: een vaste camera naast de plek van de landing die het toestel volgt. `touch` en `nu` zijn { x, y, z } in spelcoördinaten.
export const TERUGBLIK_DUUR = 2.4;
export function terugblikPose(touch, nu, heading, t = 0) {
  if (!touch || !nu) return null;
  const nx = -Math.sin(heading), ny = Math.cos(heading), k = clamp(t / TERUGBLIK_DUUR, 0, 1);
  const zij = 26 - 6 * k; // schuift een stukje naar het toestel toe
  return {
    position: { x: touch.x + nx * zij, y: touch.y + ny * zij, z: touch.z + 3.5 },
    lookAt: { x: nu.x, y: nu.y, z: nu.z + 1.2 },
    fov: 46, cut: true,
  };
}
