// De sprong naar een verhaalstap (story.js devJumpTo, #249): wat er eerst moet stoppen en waar de speler komt te staan.
// Puur, zodat scripts/storyjump_test.mjs het zonder spel kan testen.
const fin = (v) => Number.isFinite(v);

// state: { missionActive, pigeon, heliRun, train, inVehicle }; train: de speler rijdt een trein (traindrive.js). Volgorde: eerst de missie weg (die geeft het voertuig vrij),
// dan duif en helikopterrun, en als laatste uit het voertuig (ook als dat vliegt of vaart).
export function jumpPrep(state = {}) {
  const todo = [];
  if (state.missionActive) todo.push('abortMission');
  if (state.pigeon) todo.push('stopPigeon');
  if (state.heliRun) todo.push('abortHeli');
  if (state.train) todo.push('quitTrain'); // kwaliteitsronde 0.70: anders blijft hij na de sprong in de cabine zitten
  if (state.inVehicle) todo.push('exitVehicle');
  return todo;
}

// Waar de speler komt: de startplek van de missie (def.start), anders de gids van de stap. dist: afstand tot die plek;
// 0 = erop (de missie start dan zelf), anders op een willekeurige hoek op dist meter. rand: () => 0..1.
// vrij(x, y): is de plek begaanbaar (niet in een gebouw of in het water, #261)? Zo niet, dan zoekt de sprong op andere
// hoeken en afstanden een vrije plek; is die er niet, dan blijft het de eerste.
export function jumpSpot(def, guide, { dist = 12, rand = Math.random, vrij = null } = {}) {
  const base = def && def.start && fin(def.start.x) && fin(def.start.y) ? def.start : guide && fin(guide.x) && fin(guide.y) ? guide : null;
  if (!base) return null;
  const a = rand() * Math.PI * 2;
  const source = def && base === def.start ? 'missie' : 'gids';
  const first = { x: base.x + Math.cos(a) * dist, y: base.y + Math.sin(a) * dist, source };
  if (!vrij || vrij(first.x, first.y)) return first;
  for (const d of [dist, dist * 1.7, dist * 2.6, dist * 0.5, dist * 4]) {
    for (let k = 1; k <= 12; k++) {
      const b = a + (k / 12) * Math.PI * 2;
      const x = base.x + Math.cos(b) * d, y = base.y + Math.sin(b) * d;
      if (vrij(x, y)) return { x, y, source };
    }
  }
  return first;
}

// Ruimte rond een landingsplek (#261): de plek zelf is vrij en ook een ring op 1,5 en 4 m, zodat de speler niet tegen een gevel
// staat en de camera erachter niet in de muur zit (een bakstenen muur vult dan het beeld en de speler is onzichtbaar).
// free(x, y): is een punt begaanbaar (niet in een gebouw of in water)?
export function openRond(free, x, y, radii = [1.5, 4], n = 8) {
  if (!free(x, y)) return false;
  for (const r of radii) for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    if (!free(x + Math.cos(a) * r, y + Math.sin(a) * r)) return false;
  }
  return true;
}
