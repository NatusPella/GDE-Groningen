# 0063 - Live bussen: koppelen op lijnnummer, één speler per sessie vraagt op (nu de host), terugval meteen

- **Status:** voorgesteld
- **Datum:** 2026-12-11
- **Spec:** constitutie 4 (`AGENTS.md`, besluit eigenaar 24-10 en 11-12); uitvoering in `game/js/livebussen.js` (lezen, opvraag,
  koppelen), `game/js/buslive.js` (ritme, gladstrijken, terugval), `game/js/vehicle/buspop.js` (overnemen), `desktop/livebussen.cjs`
  (opvraag en knippen in het main-proces), `game/js/multiplayerbussen.js` en `coopextra.js` `MISC_BUSSEN` (Samen spelen); tests
  `scripts/livebussen_test.mjs` (met een opgenomen antwoord van de bron in `scripts/fixtures/livebussen/`), `scripts/multiplayerbussen_test.mjs`,
  `scripts/busspawn_test.mjs`; naslag docs/BUSSEN-LIVE-21-11.md (#922, #395)

## Context

Live bussen gaan mee in 0.70.0 en moeten "supergoed" werken: echte bussen op de echte lijnen, met het juiste nummer en de juiste
bestemming op het bord, vloeiend, met een terugval die niemand merkt, en bij Samen spelen voor iedereen dezelfde bussen. Het opgenomen
antwoord van de bron (11-12) liet zien dat de oude aanname niet klopte: de bron geeft per voertuig GEEN voertuig-id, GEEN richting en
GEEN snelheid, alleen een plek met een tijd en een rit-id ("datum:VERVOERDER:planlijn:rit"). De oude koppeling (op plek en richting,
met een id uit het voertuig) maakte daardoor vrijwel nooit een live bus, en een bus op een weg met vijf lijnen kreeg het nummer van de
dichtstbijzijnde lijn. De bron weigert ook snel (429): al bij één opvraag per 75 s vanaf hetzelfde adres.

## Besluit

- **Koppelen op lijnnummer.** Het nummer komt uit het planlijnnummer van het rit-id ("g510" is stadslijn 10: de planlijnen 501..599
  zijn stadslijnen; "g171" is lijn 171). Een voertuig telt alleen op een lijn van het spel (OSM-relatie) met hetzelfde nummer binnen
  35 m; anders niet. In het opgenomen antwoord: 121 van 121 voertuigen in de stad op de juiste lijn, geen enkele fout.
- **Richting en snelheid uit twee plekken** van dezelfde rit (het rit-id is vast); van de heen- en terugrelatie wint die waarop de bus
  vooruit rijdt, zodat ook de haltes kloppen. Een nieuwe rit leert de richting van een andere rit van dezelfde lijn met dezelfde
  `direction_id`, maar telt pas mee met een snelheid (nooit een bus die stil blijft staan).
- **Gladstrijken zonder sprong:** de bus rijdt zijn baan (laatste plek, gemiddelde snelheid, hooguit 150 s); een nieuwe plek wordt
  met begrensd inhalen gevolgd en nooit achteruit.
- **Terugval meteen:** fout, time-out (6 s), leeg of geblokkeerd (ook CORS in de webversie): alle live gegevens weg, elke bus rijdt
  zijn eigen dienst verder vanaf waar hij is. Een enkele 429 houdt de gegevens en wacht langer. Bij herstel neemt een live bus een
  dienstbus van dezelfde lijn en richting over (niets verdwijnt of verschijnt in beeld). Ritme 90 s +-15%.
- **Samen spelen: één speler per sessie vraagt op (nu de host), overdraagbaar.** Dat is een uitvoeringsdetail en geen hostrecht (ADR
  [0069](0069-geen-hostrechten.md)): bij een hostwissel neemt de nieuwe uitvoerder de opvraag over met de lopende toestand
  (de bussen springen niet), en elke speler ziet dezelfde bussen. De bussen in de wereld zijn al van de uitvoerder en gaan met de snapshot naar elke gast; de
  kaart van een gast krijgt per bus de lijn, richting en live of rooster via een eigen stukje in het EXTRA-bericht (`MISC_BUSSEN`).
- **Bij een hostwissel (#439, besluit eigenaar 13-12) gaat het opvragen vanzelf over:** per sessie vraagt precies één speler op, wie de wereld draait (de opvraag zit in updateGameplay, dat een gast niet draait). Wisselt de host, dan vraagt de oude niets meer en begint de nieuwe bij zijn eerste beeld; de bron krijgt niet vaker aan te kloppen dan eens per interval, en een enkele 429 bij de wissel wordt zacht opgevangen. Test: scripts/coop/livebussen_hostwissel_test.mjs.
- **Knippen in het main-proces:** het hele bestand (0,5 MB, 3500 voertuigen) gaat in Electron niet naar de renderer; het main-proces
  geeft alleen de voertuigen in het gebied door (25 kB). Koppelen kost daarna 1 tot 4 ms per opvraag, per beeld 0,03 tot 0,06 ms.

## Afgewezen

- **Elke speler vraagt zelf op (deterministisch gelijk):** twee spelers zien dan verschillende bussen zodra hun opvragen op een
  ander moment of met een ander resultaat komen (een 429 bij de een, niet bij de ander), en de wereldbussen zijn toch van de uitvoerder van de wereld.
  Het verdubbelt ook de opvragen bij een bron die snel weigert. Een gast zonder netwerk naar de bron zou een andere stad zien.
- **De statische dienstregeling (GTFS, 200 MB) meeleveren of ophalen** voor route_id naar lijnnummer: te groot, verandert wekelijks,
  en het planlijnnummer in het rit-id geeft hetzelfde nummer zonder extra opvraag.
- **Koppelen op de dichtstbijzijnde lijn (zoals eerst):** op een gedeelde busbaan geeft dat een verkeerd nummer op het bord.
- **Interpoleren met een vaste vertraging van een opvraag** (de oude aanpak): de bus loopt dan 90 tot 120 s achter de echte en
  springt terug als een opvraag later komt dan verwacht.
- **Na een fout de gegevens nog minuten laten gelden:** dan rijdt een bus door op een geschatte baan terwijl de bron al weg is, en
  staat hij stil als de baan op is.

## Gevolgen

- Een lijn die het spel niet heeft (geen OSM-relatie met dat nummer) toont geen live bus; dat is bedoeld.
- Verandert de vervoerder zijn planlijnnummers, dan valt de koppeling stil (geen verkeerde nummers): `livebussen_test` met een nieuw
  opgenomen antwoord laat dat zien.
- Een gast ziet geen bord op de bussen van de host (de busmeshes van een gast hebben geen bord); dat staat los van live bussen.
