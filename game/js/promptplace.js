// Plaatsing van de wereldprompts (prompts.js), puur zodat een test hem zonder DOM kan narekenen.

// #1442 (S7): hoeveel een chip omlaag moet om onder de HUD-kaarten bovenin te staan (doel, routekaart, plaatsnaam): alleen kaarten in de
// bovenste helft tellen (de stapel rechtsonder en de minikaart wijken op een andere manier), en nooit verder dan de onderrand.
export function belowTopCards(chip, cards, vh, margin = 8) {
  let dy = 0;
  // een paar rondes: wie onder het doel schuift, kan op de routekaart eronder landen (in welke volgorde de kaarten ook komen)
  for (let ronde = 0, verschoven = true; verschoven && ronde < 4; ronde++) {
    verschoven = false;
    for (const c of cards || []) {
      if (c.bottom > vh / 2) continue;
      if (chip.right <= c.left || chip.left >= c.right || chip.bottom + dy <= c.top || chip.top + dy >= c.bottom + margin) continue;
      dy = c.bottom + margin - chip.top; verschoven = true;
    }
  }
  return Math.max(0, Math.min(dy, vh - 4 - chip.bottom));
}

// S13 (#1486): de zone van de ondertitel op een telefoon of tablet. In de live beelden van S7 lag de ondertitel liggend over de
// nieuwskaart en staand over de minikaart en de knoppen. Rects in schermpixels: left = de linkerkolom onderin (minikaart, straatnaam,
// de linkerknoppen), right = de rechterknoppen onderin. Liggend: de baan onderin tussen die twee, als hij breed genoeg is; anders
// (staand, of een te smalle baan) boven alles wat onderin staat, over de volle breedte. Geeft { left, right, bottom } in schermpixels.
export function touchSubtitleZone({ width, height, left = [], right = [], margin = 8, minLane = 260 }) {
  const ok = (r) => r && Number.isFinite(r.left) && Number.isFinite(r.right) && Number.isFinite(r.top) && r.right > r.left;
  const l = left.filter(ok), r = right.filter(ok);
  const lo = l.reduce((m, q) => Math.max(m, q.right), 0) + margin;
  const hi = r.reduce((m, q) => Math.min(m, q.left), width) - margin;
  if (width >= height && hi - lo >= minLane) return { left: Math.round(lo), right: Math.round(width - hi), bottom: margin, lane: true };
  const top = [...l, ...r].reduce((m, q) => Math.min(m, q.top), height);
  return { left: margin, right: margin, bottom: Math.round(Math.max(margin, height - top + margin)), lane: false };
}
