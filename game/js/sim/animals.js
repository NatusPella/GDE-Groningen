// Sim-kern (#1460, v077-b): dieren op typed arrays: schrikken (fleeFrom uit dierenplan.js), vluchten en dwalen rond een thuispunt.
// Eén stap voor alle dieren; de dwaaldoelen komen uit een eigen xorshift per dier (Uint32Array), dus dezelfde zaden geven dezelfde
// beweging en er is geen Math.random in de kern. Soorten en maten komen als tabel (speciesFlee, speciesSpeed) van de brug.
//
// Dier-invoer (SoA): x y angle speed homeX homeY homeR tx ty waypointT fleeT pace (Float64Array);
//   species Uint8Array (index in de soortentabel), rng Uint32Array (xorshift32-staat, nooit 0), state Uint8Array (0 dwalen, 1 vluchten, 255 overslaan)
// Bedreigingen (movers, SoA, m movers): mx my mspeed (Float64Array), mkind Uint8Array (0 speler, 1 voertuig)
// Soortentabel: flee Float64Array(ns) (schrikafstand m), fspeed Float64Array(ns) (vluchtsnelheid m/s), fleeDur Float64Array(ns) (s vluchten)
export function makeAnimalState(cap) {
  const f = () => new Float64Array(cap);
  const s = { x: f(), y: f(), angle: f(), speed: f(), homeX: f(), homeY: f(), homeR: f(), tx: f(), ty: f(), waypointT: f(), fleeT: f(), pace: f(),
    species: new Uint8Array(cap), rng: new Uint32Array(cap).fill(1), state: new Uint8Array(cap), startled: new Uint8Array(cap) };
  return s;
}

export function xorshift(S, i) { // 0..1, deterministisch per dier
  let x = S.rng[i];
  x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
  S.rng[i] = x || 1;
  return x / 4294967296;
}

/**
 * Schrikt een dier op? (dierenplan.js fleeFrom) Schrijft de vluchtrichting en -snelheid in `out` ({ ux, uy, speed }) en geeft true, of false als het dier blijft staan.
 * @param {number} reachBase schrikafstand van de soort (SPECIES.flee)  @param {number} speciesSpeed vluchtsnelheid van de soort (SPECIES.speed)
 * @param {boolean} vehicle de mover is een voertuig (anders de speler)  @param {number} mspeed snelheid van de mover (m/s)
 */
export function fleeCalc(out, reachBase, speciesSpeed, ax, ay, mx, my, mspeed, vehicle) {
  const dx = ax - mx, dy = ay - my;
  const d = Math.hypot(dx, dy);
  const moving = (mspeed || 0) > 0.5;
  let reach = reachBase;
  if (vehicle) reach *= moving ? 1.6 : 0.5;
  else if (!moving) reach *= 0.5;
  else if (mspeed > 5) reach *= 1.3;
  if (d >= reach) return false;
  out.ux = d > 1e-6 ? dx / d : 1; out.uy = d > 1e-6 ? dy / d : 0;
  out.speed = speciesSpeed * (0.6 + 0.4 * (1 - d / reach));
  return true;
}

const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function steer(A, i, tx, ty, turn, dt) {
  const want = Math.atan2(ty - A.y[i], tx - A.x[i]);
  let da = wrapPi(want - A.angle[i]);
  const m = turn * dt;
  da = da > m ? m : da < -m ? -m : da;
  A.angle[i] = wrapPi(A.angle[i] + da);
}

/**
 * @param {object} A dierstate  @param {number} n aantal  @param {number} dt s
 * @param {{n:number,mx:Float64Array,my:Float64Array,mspeed:Float64Array,mkind:Uint8Array}} M bedreigers
 * @param {{flee:Float64Array,fspeed:Float64Array,fleeDur:Float64Array}} T soortentabel
 * @param {(x:number,y:number)=>boolean|null} openGround mag het dier hier staan? (null = altijd); de enige callback, optioneel
 */
export function stepAnimals(A, n, dt, M, T, openGround = null) {
  for (let i = 0; i < n; i++) {
    A.startled[i] = 0;
    if (A.state[i] === 255) continue;
    const sp = A.species[i];
    if (A.state[i] === 1) {
      A.fleeT[i] -= dt;
      steer(A, i, A.tx[i], A.ty[i], 5, dt);
      if (A.fleeT[i] <= 0) { A.state[i] = 0; A.speed[i] = 0; A.homeX[i] = A.x[i]; A.homeY[i] = A.y[i]; A.tx[i] = A.x[i]; A.ty[i] = A.y[i]; }
    } else {
      // schrikken: de sterkste schrik (kleinste d/reach) wint; fleeFrom neemt de eerste mover, wij de dichtstbijzijnde
      let best = -1, bu = 0, bux = 1, buy = 0;
      for (let k = 0; k < M.n; k++) {
        const dx = A.x[i] - M.mx[k], dy = A.y[i] - M.my[k], d = Math.hypot(dx, dy);
        const moving = M.mspeed[k] > 0.5;
        let reach = T.flee[sp];
        if (M.mkind[k] === 1) reach *= moving ? 1.6 : 0.5; else if (!moving) reach *= 0.5; else if (M.mspeed[k] > 5) reach *= 1.3;
        if (d >= reach) continue;
        const urg = 1 - d / reach;
        if (urg > bu) { bu = urg; best = k; bux = d > 1e-6 ? dx / d : 1; buy = d > 1e-6 ? dy / d : 0; }
      }
      if (best >= 0) {
        A.state[i] = 1; A.startled[i] = 1; A.fleeT[i] = T.fleeDur[sp];
        A.speed[i] = T.fspeed[sp] * (0.6 + 0.4 * bu);
        A.tx[i] = A.x[i] + bux * 40; A.ty[i] = A.y[i] + buy * 40;
      } else {
        A.waypointT[i] -= dt;
        const d = Math.hypot(A.tx[i] - A.x[i], A.ty[i] - A.y[i]);
        if (d < 0.4) {
          A.speed[i] = 0;
          if (A.waypointT[i] <= 0) {
            const ang = xorshift(A, i) * Math.PI * 2, r = xorshift(A, i) * A.homeR[i];
            const tx = A.homeX[i] + Math.cos(ang) * r, ty = A.homeY[i] + Math.sin(ang) * r;
            if (!openGround || openGround(tx, ty)) { A.tx[i] = tx; A.ty[i] = ty; }
            A.waypointT[i] = 4 + xorshift(A, i) * 9;
          }
        } else {
          A.speed[i] = A.pace[i];
          if (A.speed[i]) steer(A, i, A.tx[i], A.ty[i], 2, dt); else { A.tx[i] = A.x[i]; A.ty[i] = A.y[i]; }
        }
      }
    }
    if (A.speed[i] > 0) {
      const nx = A.x[i] + Math.cos(A.angle[i]) * A.speed[i] * dt, ny = A.y[i] + Math.sin(A.angle[i]) * A.speed[i] * dt;
      if (!openGround || openGround(nx, ny)) { A.x[i] = nx; A.y[i] = ny; } else { A.speed[i] = 0; if (A.state[i] === 1) A.fleeT[i] = 0; }
    }
  }
}
