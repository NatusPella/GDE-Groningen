// De zeventien speelbare stappen van H5, H9 en H15 (u40, 29-11, game/js/storyarc_u40_h5h9h15.js). Een oude save kent ze niet: de
// migratietests lezen het verhaal "zoals het was voor deze stappen" (nextStoryStep met `skip`) en kijken in de volgordecontroles
// langs ze heen. De eigen controles staan in scripts/storymigratie_u40_test.mjs.
export const U40_NIEUW = [
  'h5y-wieden', 'h5y-hooi', 'h5y-bieten', 'h5y-kraam', 'h5y-erf',
  'h9y-veer', 'h9y-loods', 'h9y-strand', 'h9y-eems', 'h9y-binnen', 'h9y-rondvaart',
  'h15y-geld', 'h15y-stoelen', 'h15y-loket', 'h15y-zitting', 'h15y-uitnodigingen', 'h15y-nachttaxi',
];
export const SKIP_U40 = new Set(U40_NIEUW);
