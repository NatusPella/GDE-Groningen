// De negen stappen van Hogeland en Veenkoloniën (29-11, #1382). Een oude save kent ze niet: de migratietests lezen het verhaal "zoals het was voor deze stappen"
// (nextStoryStep met `skip`) en kijken in de volgordecontroles langs ze heen. De eigen controles staan in scripts/storymigratie_hogeland_test.mjs.
export const HOGELAND_NIEUW = ['h5-ypie', 'h5-weer', 'h5-loonwerker', 'h5-oogstfeest', 'h6-scheids', 'h6-cafe', 'h7-toren', 'h14-kanaal', 'h14-terapel'];

// De 21 extra stappen van H4, H11 en H12 (40-uurbrief, 29-11, game/js/storyarc_u40_h4h11h12.js): bijbaanblokken en acht reisscènes. Zelfde behandeling als de Hogeland-stappen:
// een oude save kent ze niet en de volgordecontroles kijken langs ze heen. De eigen controles staan in scripts/storymigratie_u40_h4h11h12_test.mjs.
export const U40_H4H11H12_NIEUW = [
  'h4y-markt', 'h4y-kraam', 'h4y-eieren', 'h4y-melk', 'h4y-soep',
  'h11y-plan', 'h11y-meel', 'h11y-zout', 'h11y-mosterd', 'h11y-proef', 'h11y-koken', 'h11y-serveren', 'h11y-jury', 'h11y-brief', 'h11y-vergunning',
  'h12y-bus', 'h12y-bewaking', 'h12y-omroep', 'h12y-wolkenhal', 'h12y-route', 'h12y-oogtv',
];
// alles wat de migratietests voor een oude save uit de volgorde halen
export const OVERGESLAGEN_NIEUW = [...HOGELAND_NIEUW, ...U40_H4H11H12_NIEUW];
export const SKIP_HOGELAND = new Set(OVERGESLAGEN_NIEUW);
