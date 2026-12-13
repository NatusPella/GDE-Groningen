// Rakelings and the jump bonus as one pure rule set per driver (Node-safe, no THREE, no world). achievementtracker.js runs it for
// the local player; multiplayerfeel.js runs the same rules on the host for every guest who drives (a guest's vehicle lives in the
// simulation of whoever opened the game), so every player earns the same driving juice. Thresholds moved here from
// achievementtracker.js; the bonus amounts, cooldowns and the streak stay in gamefeel.js.
import { makeNearMiss, countsForNearMiss, nearMissBonus, nearMissStreak, breakNearStreak, makeAirTrack, airStep, airBonus } from './gamefeel.js';

export const NEAR_MISS_SPEED = 12; // m/s: 50 km/u is 13,9 m/s, dus een gewone stadsweg valt binnen bereik
// Dit is de vrije ruimte tussen de carrosserieen (gap hieronder), niet die tussen rijstrookmiddens.
// Op een stadsweg liggen de hartlijnen 3,0-3,5 m uit elkaar en is een auto ~1,7-2,0 m breed: de
// echte ruimte is dus ~1,2-1,7 m. De oude 0,9 m kwam daar nooit bij in de buurt, waardoor er op
// zo'n weg nooit een kandidaat ontstond (en de prestatie bijna_10/bijna_50 onbereikbaar bleef).
export const NEAR_MISS_GAP = 1.9;
// Het paar telt zodra het verder uit elkaar staat dan op het moment van de kandidaat. De 25 cm
// speling vangt frame-ruis op: een auto die met dezelfde snelheid naast je blijft hangen haalt dat niet.
export const NEAR_MISS_PASS = 0.25;
// Buiten dit bereik (hart op hart) is het paar echt weg en mag dezelfde auto opnieuw beginnen.
export const NEAR_MISS_CLEAR = 11;

export function makeDriveFeel() {
  return { cand: new Map(), near: makeNearMiss(), air: makeAirTrack(), lastHit: new Map() };
}

// A collision of this driver's vehicle with another one: no rakelings with that vehicle right after, and the streak breaks.
export function driveFeelHit(st, otherId, now) {
  if (otherId != null) {
    st.lastHit.set(otherId, now);
    if (st.lastHit.size > 64) for (const [k, t] of st.lastHit) if (now - t > 30) st.lastHit.delete(k);
  }
  breakNearStreak(st.near);
}

// Every frame with the driver's vehicle (null when he does not drive). On a landing that earns a bonus: { bonus, dist, air }.
export function driveFeelJump(st, now, pv) {
  const land = airStep(st.air, now, pv && !pv.isBoat && !pv.isHeli && !pv.isPlane ? pv : null);
  const bonus = airBonus(st.air, now, land, { wrecked: !!(pv && pv.wrecked) });
  return bonus > 0 ? { bonus, dist: land.dist, air: land.air } : null;
}

// Every frame after driveFeelJump. on.near() for every counted pass (the statistic), on.bonus(amount, n) when it also pays
// (n: place in the streak). Returns the number of counted passes this frame.
export function driveFeelNear(st, now, pv, vehicles, on) {
  const nearCand = st.cand;
  if (!pv || pv.isBoat || pv.wrecked) { nearCand.clear(); return 0; }
  const small = pv.isBike || pv.isScooter;
  if (!small && Math.abs(pv.speed) > NEAR_MISS_SPEED) {
    const c = Math.cos(pv.angle), s = Math.sin(pv.angle);
    for (const o of vehicles) {
      if (o === pv || o.wrecked || o.isBoat || nearCand.has(o.id)) continue;
      if (!countsForNearMiss(o)) continue; // geparkeerd of stilstaand is geen verkeer (#1347)
      const dx = o.x - pv.x, dy = o.y - pv.y;
      if (dx * dx + dy * dy > 100) continue;
      const lx = dx * c + dy * s, ly = -dx * s + dy * c;
      // gap <= 0 is een botsing; die telt nooit als rakelings
      const gap = Math.abs(ly) - (pv.halfWid + o.halfWid);
      if (Math.abs(lx) < pv.halfLen + o.halfLen && gap > 0 && gap < NEAR_MISS_GAP) {
        nearCand.set(o.id, {
          o, t: now, gap,
          dist: Math.hypot(dx, dy), // onderlinge afstand op het moment van de kandidaat
          sameDir: Math.cos(pv.angle - o.angle) * (Math.sign(pv.speed) || 1) * (Math.sign(o.speed) || 1),
        });
      }
    }
  }
  let counted = 0;
  for (const [id, cand] of nearCand) {
    const o = cand.o;
    const dist = Math.hypot(o.x - pv.x, o.y - pv.y);
    // Opruimen: buiten 11 m kan dit paar niet opnieuw naast elkaar staan, dus dan mag dezelfde
    // auto later een nieuwe kandidaat worden. Een wrak telt sowieso niet.
    if (dist > NEAR_MISS_CLEAR || o.wrecked) { nearCand.delete(id); continue; }
    if (cand.done) continue;
    // Vroeger moest het paar binnen 3 s verder dan 12 m uit elkaar staan. Op een stadsweg haal je
    // dat met file, kruisend verkeer of een korte inhaalactie bijna nooit, dus er telde niets.
    // Nu telt elke echte toename van de afstand: je bent er langs en laat hem achter.
    // Stilstaand telt niet, ook niet als de ander wegrijdt.
    if (!(Math.abs(pv.speed) > 1)) continue;
    if (!(dist > cand.dist + NEAR_MISS_PASS)) continue;
    cand.done = true;
    if ((st.lastHit.get(id) ?? -99) < cand.t - 0.5) {
      counted++;
      if (on && on.near) on.near();
      // kleine bonus met een chip (#216); geen beloning tegen het verkeer in, afkoeling per paar
      const bonus = nearMissBonus(st.near, now, { pair: pv.id + '-' + id, speed: pv.speed, gap: cand.gap, sameDir: cand.sameDir });
      if (bonus > 0) {
        // reeks: elke volgende rakelings binnen 9 s telt zwaarder (x1,5, x2 ... tot x3)
        const r = nearMissStreak(st.near, now, bonus);
        if (on && on.bonus) on.bonus(r.bonus, r.n);
      }
    }
  }
  return counted;
}

// The chip texts, shared by the local player and a guest (coopnet.js 'rijbonus').
export const nearText = (bonus, n) => (n > 1 ? `+€${bonus} Rakelings x${n}` : `+€${bonus} Rakelings`);
export const jumpText = (bonus, dist) => `+€${bonus} Sprong van ${Math.round(dist)} m`;
