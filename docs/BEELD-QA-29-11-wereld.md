# Beeld-QA wereld en voertuigen (29-11)

Opdracht van de eigenaar: test en fix alles wat je zelf kunt testen via screenshots. Deze ronde draaide het echte spel
(game/ van deze branch, prebuilt wereld van de doorspeel-stage) in headless Chrome met een wegwerpprofiel
(localStorage-sleutels `gde-save-v1`, `gde-settings`, `gde-prestaties-v1` geblokkeerd), poort 9161, via
`scripts/qa/world_qa_repl.mjs`. Software-rendering (swiftshader): ca. 1 beeld per seconde, kwaliteit Laag, adaptieve
zichtafstand op het minimum. Geen fps-metingen. Elk bewijsbeeld hieronder is door de tester zelf bekeken.

Beelden staan in `docs/beeld-29-11/qa-wereld/`.

## Per punt

1. **Stuurwielen vrachtwagen, tankwagen, bus, tractor, motor.** Bekeken en gemeten in het draaiende spel: met de speler
   achter het stuur (toets D en A) draaien de voorwielen links en rechts de goede kant op bij sjouwer (vrachtwagen),
   tankwagen, stadsbus, trekker, brommer, stormvogel (motor) en bakfiets (`rotation.y` van de voorwielen: rechts
   negatief, links positief, kleinere uitslag bij hoge snelheid en bij tweewielers). Beeld: `tractor-steer.jpg`.
   Een voertuig dat niet bestuurd wordt krijgt elk beeld `steer = 0` van de AI-update; dat is geen fout.
2. **Verhaalvoertuigen, kleur.** Wereldkant bekeken: trekker-limo (groene trekker met zwarte limousine) en vettankwagen
   (blauw, "Us Mem Vet") zien er goed uit (`v-trekkerlimo.jpg`, `v-tankwagen.jpg`). De cutscene-kant is niet naast het
   wereldbeeld gelegd: `cutscenemodels.js` gebruikt voor limo en tankwagen dezelfde `identityModel` als de wereld, dus
   dezelfde lak by design. De Escapade (`hero`) is niet bekeken (de afleverrun gaf een fout in mijn testscript).
3. **Luchtverkeer.** Bekeken: een propkist op de startbaan van Eelde met gestel uit, rollend (`air-roll.jpg`), en een
   jet op hoogte met condensspoor (`air-jet4.jpg`; de spoorstrook is een vlak, doorschijnend lint, bruikbaar maar
   plat). Niet bekeken: regionaal toestel (het dagrooster van deze wereld bevat er geen), zweefvliegtuig, trauma-heli.
   **Bevinding, niet gerepareerd:** Kist Kees (`planeflight.js spawnPlane`, `playerOwned`) staat altijd op de baan van
   Eelde, 30 m na de drempel. `runwayBlocked` in `ambientaircraft.js` telt dat als bezet veld, dus alle taxi-, start- en
   landingsfases van het ambient verkeer (grond en lager dan 40 m boven de baan) verdwijnen zolang Kees er staat. Wie
   op Eelde staat ziet de sortie dan niet. Pas beeld te zien met `ambient = true` op Kees (testtruc). Een echte
   oplossing vraagt een ontwerpkeuze: Kees naast de baan parkeren of ambient laten wachten tot Kees weg is.
   In deze headless run is de far-plane 495 m; een jet op 1,3 km is daardoor onzichtbaar: een artefact van de
   adaptieve zichtafstand bij 1 fps, niet van het spel op een echte GPU (niet na te gaan hier).
4. **Bruggen.** H.N. Werkmanbrug (bij het museum) bekeken dicht en half/bijna open: de twee klapdelen met ladders
   staan netjes omhoog, de leuning en pijlers kloppen (`brug-open47b.jpg`). De brug opent niet zolang er een voetganger,
   voertuig of de speler op het dek staat (`spanBusy`), na 40 s zakt de sluitboom weer: bedoeld gedrag. Niet bekeken:
   binnenvaartschip onder een brug, Europaweg-viaduct, onderdoorgang Oosterhaven.
5. **Avond en schemering, snel rijden.** Eén beeld op avondlicht in een rijdende auto bij 12 m/s (`avond1.jpg`):
   warme lucht, verlichte ramen, geen lichtvlekken op de weg. Op de gevel linksboven staan op ingezoomd beeld rijtjes
   oranje stipjes langs ramen en randen; dat kan de bekende stippenrand zijn (zie de regel "Avondrit" in het
   changelog) of schaduwruis van software-rendering. Niet uit te maken zonder echte GPU; nog niet bekeken op een
   echte machine.
6. **Landschap (Stadskanaal, Dierenriemstraat, gebouwen op wegen).** Niet bekeken (geen tijd meer).
7. **Loketten en dealer.** Garage Knalpot Vogelbuurt: het Ome Harm-loket staat met zijn hele voet op de stoep, niet
   zwevend, tekst "OME HARM - OCCASIONS" leesbaar (`loket1.jpg`). De voertuigenlijst opent met vier afdelingen
   (trekker voor het land te huur voor 25 euro, occasions 15, bedrijfswagens 7, bijzondere voertuigen 8, waaronder de
   Wierde-trekker te koop) en een nette voorbeeldweergave (`shop3.jpg`). Tip voor testers: openen vlak voor de lijst is
   gerenderd laat een lege kaart zien; na een halve seconde staat alles er. Hoogkerk zelf niet bezocht.
8. **Deuren met cue en waypoint bij de balie.** Niet bekeken.
9. **Bushaltes niet op de weg.** Niet met beeld: wel met `scripts/audit_bus_stops.mjs --stad` over de echte wereld:
   van 1647 haltes staan nog 11 palen en 40 wachtplekken op een rijbaan (oud: 413 en 338), abri's op de rijbaan 0
   (oud 174). Dit is wat de eerdere reparatie al haalde; de rest zijn de noodgevallen (36).
10. **Treinen.** Niet bekeken.

## Gereedschap

`node scripts/qa/world_qa_repl.mjs --dir=<map>` met `GDE_STAGE_DIR` (backslashes!) naar een gebouwde stage. Schrijf in
`<map>/cmd.js` JS (async body) of `SHOT <naam>`; de uitkomst staat in `<map>/out.txt`. Poort en debugpoort met `--port` en
`--debug` (>= 9150, niet 9151 als die bezet is).

Samen spelen: geen spelwijziging in deze ronde (alleen een testscript en dit document).
