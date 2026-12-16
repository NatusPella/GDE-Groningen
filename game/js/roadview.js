// Welke wegen tekenen: alleen die binnen de detailring (DRAW_DIST).
// Het wegenraster (spatialgrid.js) geeft een bovenset: elke weg in een cel die het vierkant raakt, tot een cel ver voorbij de ring.
// Die wegen werden gebouwd (goed: een buffer bij snelheid) en tekenden los (slecht: de wegbatch voegt alleen samen wat binnen de ring
// ligt, en de verre laag tekent daar al de platte wegen): op route a7 ca. 90 losse draws per beeld, 40 tot 170 wegen buiten de ring.
// De weg blijft in de scène (zodat hij er al staat als de ring hem bereikt) maar tekent niet zolang zijn omhullende ver genoeg ligt.
// ?perfoff=wegbereik zet het uit.

// Afstand van een punt tot het omhullende vierkant [minx, miny, maxx, maxy] van een weg; 0 erbinnen.
export function boundsDistance(b, px, py) {
  const dx = Math.max(b[0] - px, 0, px - b[2]), dy = Math.max(b[1] - py, 0, py - b[3]);
  return Math.sqrt(dx * dx + dy * dy);
}

// Zet de zichtbaarheid van de wegmeshes: zichtbaar als de weg binnen `reach` ligt en niet een open brugspan is (openSpans, scene3d.js).
// Een weg zonder omhullende blijft zichtbaar. Geeft het aantal verborgen wegen terug.
export function gateRoadReach(roadMeshes, openSpans, px, py, reach, off = false) {
  let hidden = 0;
  for (const [r, mesh] of roadMeshes) {
    if (openSpans && openSpans.has(r)) continue; // de brugregel hieronder in scene3d.js beslist
    const b = r.bounds;
    const want = off || !b || boundsDistance(b, px, py) <= reach;
    if (mesh.visible !== want) mesh.visible = want;
    if (!want) hidden++;
  }
  return hidden;
}
