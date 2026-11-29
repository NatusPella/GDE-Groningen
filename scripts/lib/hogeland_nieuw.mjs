// De negen stappen van Hogeland en Veenkoloniën (29-11, #1382). Een oude save kent ze niet: de migratietests lezen het verhaal "zoals het was voor deze stappen"
// (nextStoryStep met `skip`) en kijken in de volgordecontroles langs ze heen. De eigen controles staan in scripts/storymigratie_hogeland_test.mjs.
export const HOGELAND_NIEUW = ['h5-ypie', 'h5-weer', 'h5-loonwerker', 'h5-oogstfeest', 'h6-scheids', 'h6-cafe', 'h7-toren', 'h14-kanaal', 'h14-terapel'];
export const SKIP_HOGELAND = new Set(HOGELAND_NIEUW);
