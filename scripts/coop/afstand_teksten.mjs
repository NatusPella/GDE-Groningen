// Samen spelen: iedereen mag overal op de kaart zijn (besluit eigenaar 19-12, speeltest 0.70.0). Deze teksten horen nergens meer
// in het spel: ze drukken een afstandsgrens of een terugzetting uit. "Je staat weer bij de groep" blijft toegestaan: dat is de uitkomst van B (vrijwillig) of van opstaan na neergaan. Gebruikt door scripts/coop/vrij_rondlopen_test.mjs en de testbank.
export const VERBODEN_AFSTAND = /Blijf bij de groep:|Te ver van de groep|te ver weg gaat|word je teruggezet|anders word je zo teruggezet|Je loopt los van de groep|Te veel groepen uit elkaar/i;
