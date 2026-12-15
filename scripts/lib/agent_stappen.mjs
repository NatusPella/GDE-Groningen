// Stappen die een agent onder een eigen voorvoegsel toevoegt (h6x-, h13y-, ...; 40-uurbrief 29-11). De oudere migratietests lezen het verhaal "zoals het was voor de nieuwe stappen"
// en kijken in hun volgordecontroles langs deze stappen heen; de eigen controles van een agent staan in zijn eigen test (bijv. scripts/storymigratie_u40_slot_test.mjs).
export const isAgentStep = (id) => /^([hd]\d+[a-z]+|dlx)-/.test(id) || /^h7-(rotonde|pannenkoekenschip|houtwal)$/.test(id); /* Westerkwartier, #1384 */ // d7x-, d8x-, d10x-, d11x-, d15x-, d16x-, dlx-: verhaaldiepte (29-11)
