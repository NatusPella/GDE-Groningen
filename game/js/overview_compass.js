// Overzicht: the compass for the hero card. No fake map: a bearing and a distance from the player to the real goal
// coordinate (world +y is north, +x is east; same as the minimap). Pure, no DOM (scripts/overview_compass_test.mjs).

const WINDSTREKEN = ['noord', 'noordoost', 'oost', 'zuidoost', 'zuid', 'zuidwest', 'west', 'noordwest'];

/** Bearing in degrees clockwise from north (0..359), distance in metres and the compass word, or null without a goal. */
export function richtingNaarDoel(van, doel) {
  if (!van || !doel || !Number.isFinite(van.x) || !Number.isFinite(van.y) || !Number.isFinite(doel.x) || !Number.isFinite(doel.y)) return null;
  const dx = doel.x - van.x, dy = doel.y - van.y;
  const meters = Math.hypot(dx, dy);
  const graden = meters < 0.5 ? 0 : (Math.round((Math.atan2(dx, dy) * 180) / Math.PI) + 360) % 360;
  return { graden, meters, windstreek: WINDSTREKEN[Math.round(graden / 45) % 8], dichtbij: meters < 15 };
}

/** The SVG compass: ring with N tick, an arrow rotated to the goal. `afstandTekst` is the already formatted distance. */
export function kompasSvg(r, afstandTekst, esc = (s) => s) {
  const a = r.dichtbij ? '' : `<g transform="rotate(${r.graden} 100 100)"><path d="M100 22 L120 100 L100 88 L80 100 Z" fill="var(--ds-c-ink-geel)" stroke="var(--ds-c-ink-inkt)" stroke-width="4" stroke-linejoin="round"/></g>`;
  const mid = r.dichtbij ? '<rect x="82" y="82" width="36" height="36" fill="var(--ds-c-ink-bord)" stroke="var(--ds-c-ink-inkt)" stroke-width="4"/>' : '<circle cx="100" cy="100" r="6" fill="var(--ds-c-ink-inkt)"/>';
  const label = r.dichtbij ? 'Je staat bij het doel' : `Het doel ligt ${afstandTekst} naar het ${r.windstreek}`;
  return `<svg viewBox="0 0 200 200" role="img" aria-label="${esc(label)}" data-graden="${r.graden}">` + // ds3-uitzondering: kompas, de hoek is data, geen icoon
    '<circle cx="100" cy="100" r="86" fill="var(--ds-c-ink-papier)" stroke="var(--ds-c-ink-inkt)" stroke-width="4"/>' +
    '<path d="M100 10V24M100 176V190M10 100H24M176 100H190" stroke="var(--ds-c-ink-inkt)" stroke-width="4"/>' +
    '<text x="100" y="46" text-anchor="middle" font-size="16" font-weight="800" fill="var(--ds-c-ink-inkt)" font-family="var(--ds-font-zeef-kop)">N</text>' +
    `${a}${mid}</svg>`;
}
