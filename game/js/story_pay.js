// Betaling van verhaalactiviteiten (#1391, 40-uurbrief 29-11), verspreid over H3 tot en met H12: H6 (voetbal), H7 (vervoer), H8 (water) en H10 (de stad reageert) hadden geen missie en
// betaalden dus niets, terwijl H13 tot en met H16 59 procent van de 24.400 euro verhaalgeld betaalden. Een activiteit in deze lijst betaalt één keer bij het
// afronden (story.js markDone), zodat het geld over het hele verhaal loopt (docs/SPEELDUUR-29-11.md par. Geld). Pure data; de geldcurve
// (scripts/lib/playtime_money.mjs) en scripts/story_money_test.mjs lezen dezelfde lijst. Bedragen in euro, geen grind en geen drempel: de speler
// loopt de stappen toch al, het werkbewijs (M03, 150 euro) blijft het enige verplichte bedrag.
// Samen spelen: de betaling gaat per speler (eigen voortgang, #429) op zijn eigen portemonnee; wie een stap overslaat of niet meedoet krijgt niets, niemand betaalt voor een ander.
export const STEP_PAY = {
  // H3 en H4 (kennismaking): kleine bedragen voor de eerste reizen en de treinen
  N10: 50, N8: 100, T1: 100, T2: 100, N6: 100, N5: 100, 'h4-aaltje': 100,
  // H5 het erf
  'h5-mand': 100, J3: 100, 'h5-weer': 100, 'h5-loonwerker': 100,
  // H9 de lucht: de vluchten na de missies
  L1: 100, L2: 100,
  // H11 en H12: de aanloop naar het slot
  'h11-mem': 150, 'h11-inschrijving': 200, 'h12-hoving': 100, 'h12-henk': 150,
  // H6 het veld: de invalbeurt en wat erna komt
  V1: 100, 'h6-scheids': 100, V2: 150, V3: 150, 'h6-cafe': 100,
  // H7 de dienst
  N11: 100, N7: 100, D1: 150, D2: 150, 'h7-toren': 100, D3: 200,
  // H8 het water
  K2: 100, Z1: 150, Z2: 100, Z3: 200, 'h8-rubberboot': 150,
  // H10 de stad reageert
  J4: 100, N9: 100, 'h10-lamp': 150, J6: 100, 'h10-euroborg': 200, 'h10-bestelling': 250,
};
export const stepPay = (step) => (step && step.kind === 'activity' ? (STEP_PAY[step.id] ?? step.pay ?? 0) : 0);
