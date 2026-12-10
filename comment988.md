Stand (agent, branch `radio-voertuig-22-11`, 1 commit, niet gepusht): radio in het voertuig.

**Gedaan**
- `game/js/radiovehicle.js` (puur): tabel voertuigsoort -> voorkeurszenders met terugval. Trekker/quad/maaidorser/laadmachine: Wierde Radio (dan Ruisradio alleen als gevonden); sportwagen/suv/taxi: Nachtjazz Radio (dan Nachtstreek); fatbike/step/brommer/motor/opgevoerde auto/go-kart: Tokkie Beats; bus/trein/heli/vliegtuig: G-Music; boot: Radio Noordkust, nu Nachtstreek (Noordkust is nog Binnenkort); gewone auto, fiets, politie, ambulance: wereldradio blijft.
- Twee nieuwe zenders in `radiochannels.js`: Nachtjazz Radio (Meneer Fluweel, 6 zachtste ballads via stijltag `rustig`; voorlopig, echte jazz/klassiek ontbreekt) en Tokkie Beats (DJ Bonkie, hiphop en dance, 11 nummers).
- Gedrag in `radio.js` (`updateRadioVehicle`, aangeroepen uit main.js): instappen schakelt, uitstappen herstelt de laatste wereldkeuze (apart van de voertuigzender, nooit als wereldkeuze bewaard); eigen keuze in een voertuig wordt per soort onthouden in `gde-settings` (`radioVehicle`, niet in de save; ontbrekend of kapot wordt leeg). Radio die uit stond blijft uit.
- UI: radiokaart (zone E) met 'zender · DJ' en daaronder titel en artiest, nu met het aflopende balkje (NOTICE_TYPES `radiokaart`); klein zender-icoon met naam bij de snelheidsmeter dat <= 250 ms oplicht bij een wissel.
- Samen: lokaal per speler; `channelForPlayer` kent nu `start` (voertuigstart); changelog, COOP-GAST.md, coop_coverage.json, MELDINGEN en RADIOZENDERS-21-11.md (voertuigtabel) bijgewerkt.
- Tests: nieuw `scripts/radiovehicle_test.mjs` (404 controles: catalogus, geen verborgen of Binnenkort-zender, minpool, instap/uitstap, onthouden, melding, bestuurder). Groen: radiochannels, radio_uit (stubs bijgewerkt), music_pick, ds3_dekking/ratel/schermen/balk, tekstdieet, meldingtijd, hud_*, settings_*, spec_check, docs_index, lineendings, text_audit, undef_check, import_cycles, naamtaal_check (0), coop_coverage_audit, voice_coverage. rules_audit op mijn diff: 0 bevindingen (over v0.64.0..HEAD: 0 blokkerend, 170 belangrijk, allemaal van eerder werk).

**Open / niet gebouwd**
- Bericht van bestuurder naar passagiers en stemknop (protocolkeuze), en instaplogica voor een bijrijdersstoel.
- Controller in het voertuig: geen vrije knop, dus zender kiezen blijft via het menu; geen korte-druk-oplossing gebouwd.
- Politie/ambulance: geen aparte stilte (er bleek geen bestaande regel); beslissing voor de eigenaar of ze stil moeten zijn.
- Een echte jazz-/klassieke pool voor Nachtjazz Radio; Radio Noordkust heeft nog te weinig kustnummers.

**Nog niet bekeken**: agent heeft niets in beeld of gehoor bekeken (geen Electron): radiokaart, balkje, HUD-chip, overgang bij instappen, klank van de twee nieuwe zenders.
