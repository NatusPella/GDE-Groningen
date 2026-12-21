// Menigten kijken op (#1627 bevinding 8): het publiek van crowdplan.js reageerde alleen op wie er voorbij kwam (crowdReact), niet op een
// knal. Wie schoot tussen veertig mensen op het plein zag niemand opkijken. Nu draaien de figuren binnen bereik van een recente knal
// (world.knallen, knal.js: elk schot van elke speler) hun hoofd en schouders naar de plek, met een korte per-figuur vertraging, en kijken
// zo lang het duurt. Zonder getoond geweld: ze kijken, ze rennen niet en er is geen schade.
// Puur: platte velden, geen three.js, geen klok (now komt van de beller) en geen toeval (de vertraging is m.delay uit het plan).
// Samen spelen: elke speler tekent zijn eigen publiek uit spec en seed (crowd.js); de knal komt uit world.knallen van wie het spel opende,
// dus een gast die schiet laat het publiek van de host-wereld opkijken; een gast ziet zijn eigen publiek kijken zodra hij de knal krijgt
// De gastheer stuurt elke knal als gebeurtenis naar de gasten (knal.js, coopnet.js 'knal'), dus hun publiek kijkt ook naar schoten van anderen.
export const OPKIJKEN = Object.freeze({ reach: 70, ttl: 6, houd: 3.5, maxGaze: 1.1 });

const fin = Number.isFinite;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// De recentste knal binnen bereik van lid m, of null. knallen: [{ x, y, t }].
export function knalVoorLid(m, knallen, now) {
  if (!m || !Array.isArray(knallen)) return null;
  let best = null, bt = -Infinity;
  for (const k of knallen) {
    if (!k || !fin(k.x) || !fin(k.y) || !fin(k.t)) continue;
    const leeftijd = now - k.t;
    if (leeftijd < 0 || leeftijd > OPKIJKEN.ttl) continue;
    if (Math.hypot(k.x - m.x, k.y - m.y) > OPKIJKEN.reach) continue;
    if (k.t > bt) { bt = k.t; best = k; }
  }
  return best;
}

// Past de staat van één lid aan. state: de staat van crowdReact (anim, gaze, until, since). Geeft true als het lid nu opkijkt.
// Na afloop zet het lid niets terug: crowdReact neemt het volgende beeld weer over (zijn anim en gaze worden dan ververst).
export function crowdOpkijken(state, m, knallen, now) {
  if (!state || !m) return false;
  const k = knalVoorLid(m, knallen, now);
  if (!k) { state.opkijk = 0; return false; }
  const sinds = now - k.t;
  if (sinds < (m.delay || 0) * 0.5) return false;                // de een kijkt direct, de ander een ogenblik later
  state.draai = Math.atan2(k.y - m.y, k.x - m.x);                // waar de schouders heen mogen
  const rel = wrap(state.draai - (m.a || 0));
  state.gaze = Math.max(-OPKIJKEN.maxGaze, Math.min(OPKIJKEN.maxGaze, rel));
  state.anim = 'look';
  state.opkijk = 1;
  return true;
}

// Hoe ver het lichaam meedraait: het hoofd doet het eerste deel (gaze), het lichaam de rest, in stappen van dt (rad/s = 2,2).
// Geeft de nieuwe kijkrichting van het lichaam (a0 = huidige, doel = state.draai).
export function draaiNaar(a0, doel, dt) {
  if (!fin(a0) || !fin(doel)) return a0;
  const d = wrap(doel - a0), stap = 2.2 * Math.max(0, dt || 0);
  return Math.abs(d) <= stap ? doel : a0 + Math.sign(d) * stap;
}
