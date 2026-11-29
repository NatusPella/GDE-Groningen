# Avondartefacten bij hoge snelheid (29-11)

Melding van de eigenaar: "Wat zijn dat voor rare dingen als je in de avond snel rijdt in beeld?" (niet nader omschreven).
Onderzoek op de code; er is **geen beeld** vastgelegd (zie "Niet gereproduceerd").

## Gevonden en gerepareerd (met test: `scripts/evening_artifacts_test.mjs`)

1. **Spoken van lampen aan de schermrand (waarschijnlijkste oorzaak).** De snelheidsstreepjes (`postfx3d.js`, `uStreak`, aan vanaf
   ~3 graden extra beeldhoek) smeren de rand van het beeld met drie losse taps. Het beeld is HDR (halffloat): een lantaarnkop heeft ~5x wit
   en een raam meer. Drie losse taps tekenden daardoor drie gelijk heldere kopieen van elke lamp, raam en koplamp langs de rand: bij dag
   nauwelijks zichtbaar, 's avonds duidelijk als rijen stippen. Nu zijn de taps begrensd op 1,5 (`STREAK_TAP_MAX`), zodat het een zachte
   veeg is; wat boven de grens uitkomt blijft in het middenpixel.
2. **Lichten van de nachtrig springen van lamp of auto.** `updateRealLampLights` (6/3 echte lichten) en de koplampspots kozen elk beeld
   opnieuw de dichtstbijzijnde, zonder geheugen: bij een rangwissel sprong de lichtpoel op een ander punt. Nu verdeelt
   `stepLightSlots` (nightrules.js) ze met hysterese (7 m voorsprong voor wie al een licht heeft) en een zachte wissel (0,16 s uit, dan
   de volgende lamp zacht aan). In de simulatie (raster van 21 m, 15 tot 45 m/s) gaf het oude gedrag 6 sprongen van 100% per rit en het
   nieuwe 0 (grootste stap per beeld 0,14). Op een gewone rechte straat met 6 lichten gebeurt het oude gedrag zelden; het speelt vooral in
   wijken met kruispunten, op Midden (3 lichten) en bij de tweede koplampspot (de dichtstbijzijnde auto wisselt voortdurend).
3. **Lampen die op 150 m als felle stip verschijnen.** De lampkoppen hebben negenvoudige gloed zonder mist (`fog: false`) en de lijst wordt
   om de 12 m herbouwd; een lamp kwam daardoor abrupt in beeld. Randlampen (`lampEdgeFade`) gaan nu zacht aan over de laatste ~48 m.

## Niet gereproduceerd, niet bevestigd

Ik heb geen headless-Chrome-filmstrip gemaakt (geen stage, wel prebuilt wereld; de run is niet gedaan). De drie oorzaken hierboven komen uit
de code en de simulatie. Nog open kandidaten, in volgorde van waarschijnlijkheid:

- Koplampkegels en achterlichtvlekken (`coneMesh`, `tailMesh`): een plat vlak 6 cm boven de weg op de hoek van de auto; op een helling,
  brug of bij een snelle hoogteverandering kan het door het wegdek steken of op afstand z-fighten. `polygonOffset` vangt de meeste.
- Bomen- en gebouw-pop-in in het donker (`lodpace.js`, `streambudget.js`): bij hoge snelheid bouwt het streamingwerk achter; in het donker
  vallen gevels met brandende ramen als vlakken in beeld. Hoort bij de LOD-agent.
- Randlampen: de palen zelf (donker) verschijnen nog abrupt op 150 m; alleen kop en poel zijn nu vloeiend.
- Schaduwen rond zonsondergang (lange schaduwen, `shadowSoftness`), sterren en kleurbanding in de lucht: niet onderzocht.
- Vliegtuig- en helilichten (`aircraftlights3d.js`) en de deurcuevlakken (`interior_door_cue3d.js`): in de code geen flikker gevonden;
  de deurcue pulseert bewust (sinus 2,4 rad/s) maar alleen binnen.

**Vraag aan de eigenaar:** een screenshot of een omschrijving (waar, op welke snelheid, welk uur, welke grafische stand; stippen aan de rand,
springende lichtvlekken op de weg, of verschijnende gebouwen?) zou direct tonen welke van deze het is.

## Raakvlakken

`game/js/nightlights3d.js`, `nightrules.js`, `setlights.js`, `postfx3d.js`. Geen bestanden van lopende agents (stadion-sfeer, voetbal,
garage, europaweg, water-waypoints, verhaal-gaten, speelduur, controller-menu) gewijzigd.
