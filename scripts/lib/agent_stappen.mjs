// Stappen die een agent onder een eigen voorvoegsel toevoegt (h6x-, h13y-, ...; 40-uurbrief 29-11). De oudere migratietests lezen het verhaal "zoals het was voor de nieuwe stappen"
// en kijken in hun volgordecontroles langs deze stappen heen; de eigen controles van een agent staan in zijn eigen test (bijv. scripts/storymigratie_u40_slot_test.mjs).
export const isAgentStep = (id) => /^(h\d+[a-z]+|d\d+x|dlx)-/.test(id); // ook d10x-, d11x-, d16x- en dlx- (verdieping stad en lucht, 29-11)
