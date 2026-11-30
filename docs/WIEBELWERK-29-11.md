# Wiebelwerk: pand, vloer en brug (29-11)

Drie meldingen van de eigenaar over Wiebelwerk (het verzonnen webbureau; de eigenaar noemt het ook een parodie-naam, in speltekst en beeld staat alleen "Wiebelwerk").
Branch `wiebelwerk-29-11`, issue #950 (kantoorset) en #1022 (echte panden voor binnensets).

## 1. Wat er al was

Wiebelwerk had al een echt pand sinds r8 (22-11, [CUTSCENE-INTERIEURS-22-11.md](CUTSCENE-INTERIEURS-22-11.md)): OSM-gebouw 268636009 (gid 20095387) aan de
Laan Corpus den Hoorn 200, een kantoor binnen (`interiorkinds.js STORY_BUILDINGS`), met de intake, de serverkamer en de scènes van M18 erin. Wat ontbrak was het
uiterlijk: de kaartdata geeft het pand een slagerspui (`shopFront.type = slager`, zonder naam), dus buiten zag het eruit als een slagerij.

## 2. Gedaan

- **Eigen gevel** (`game/js/storyfacades.js`, aangeroepen uit `models3d_buildings.js`): het pand krijgt een glazen pui van het soort elektronica, een bordband in het
  huisgroen (0x1e9e56), de naam "Wiebelwerk" en een rond embleem met een kronkelige W op het bord (`shopsigncanvas.js`, nieuw: het canvas van een bord, zonder THREE,
  door `shopsigns3d.js` en de QA-pagina gebruikt). De ramen van de pui gloeien 's avonds zoals alle winkelpuien (`setGlassNight`). Geen nieuwe shaders of lampen.
- **Gras op de vloer.** Oorzaak (de kit): `office3d.js` tekende de vloer van het kantoor en de serverkamer felgroen (#0f5c30, met strepen) en zette hem op exact de
  grondhoogte van het anker: een vlak in hetzelfde vlak als de straat of het gras, dus het gras kwam erdoorheen (z-fighting) en het leek op een weiland. Nu: grijs
  tapijt met een dun groen streepje, grijze tegels in de serverkamer, en de kamer ligt `KIT_FLOOR_LIFT` (4 cm) boven de grond.
  Onder het echte pand ligt geen enkel groenvlak (gemeten op de tegels: 702 steekpunten, 0 in een groengebied), dus het gras onder de hal van het echte pand komt niet uit de data.
  De hal van het echte pand ligt op 2 cm boven de grond (`interiorbuild3d.js floorY`) en het gazon op 1,5 cm; ze raken elkaar niet (hier ligt geen gazon).
- **Audit en test**: `node scripts/wiebelwerk_audit.mjs` en `node scripts/wiebelwerk_test.mjs` (31 controles, synthetisch en op de echte tegels met `game/world`).
  Plek (pand bestaat, is het verhaalpand, heeft een gevel en een straat binnen 30 m, geen weg door het pand), vloer (geen groengebied onder het pand, kitvloer boven de grond en niet groen),
  brug (elke brug binnen 60 m van het pand).
- **Beeld**: `.scr/wiebelwerk/index.html` (staat niet in git; `?v=gevel` en `?v=kantoor`), headless gezien: de pui met groen bord, naam en embleem, en de kitvloer als tapijt.

## 3. De brug

De brug bij het pand is de beweegbare hefbrug van de Van Ketwich Verschuurlaan over de waterloop 55 m ten noorden van het pand (gid 20026437, 24 m, `movable: lift`), met
twee korte dekdelen van de Laan Corpus den Hoorn (20026692 en 20026693: een tweebaans splitsing op het water) en een fiets- (20026469, 20026694) en voetdek (20026843, 20026860) ernaast.
Gemeten op de echte tegels:

| Controle | Uitkomst |
|---|---|
| Overlap met het pand | geen (de nabijste brugpunten liggen ruim 50 m van de gevelrand) |
| Aansluiting van de autodekken aan beide kanten | goed: alle einden delen een knoop met de weg, en de dekhoogtes komen op elke knoop overeen (sprong < 0,15 m) |
| Het water onder het dek | het dek ligt boven het water; de "wetEnd" van de algemene brugaudit op de splitsing is een vals alarm (de splitsing ligt op het dek) |
| Helling | **open**: het dek van 20026437 daalt in de tweede helft van 2,32 naar 1,49 m over 8 m (10,5 %, de grens is 6,6 %); de splitsdelen zijn 16 % en 12 % over 4 tot 5 m |
| Fiets- en voetdekken | **open**: het stad-profielsysteem (`roadprofile.js`, alleen het autonet) geeft ze geen hoogteprofiel, dus ze liggen op straatniveau terwijl het autodek ernaast tot 2,37 m oploopt |

De oorzaak zit in de generator van de hoogteprofielen, niet in dit pand: een oplossing is een profiel voor fiets- en voetdekken dat het parallelle autodek volgt met eigen
opritten, en een vlak dek over de hele waterbreedte bij een hefbrug (nu volgt het dek een helling die in het water begint). Dat verandert de wereld (hoogteprofielen,
`extendElevation`, taluds) en is niet in dit uur gedaan; de audit meldt het en de test staat toe dat het alleen kleiner wordt (`known <= 6`). Zonder beeld van de brug zelf in het spel is het niet te zeggen hoe opvallend dit is; de eigenaar zag iets dat "niet klopt", en dit zijn de meetbare kandidaten.

**Opgelost (wiebelwerk-brug-29-11):** de hefbrug, de splitsing, de fiets-/voetdekken en de aanlopen liggen nu op straatniveau via `game/bridge_fixes.json`; zie [BRUG-HELLINGEN-29-11.md](BRUG-HELLINGEN-29-11.md). De audit van dit pand meldt de ruwe tegels en blijft dus dezelfde bevindingen tonen.

## 4. Samen spelen

Het pand, de gevel en het interieur zijn wereldstaat: een pure functie van het pand (gid), dus voor host en gast gelijk. De scène en de stap blijven lokaal bij elke speler; beloning
en voortgang per speler (#429); wie wegvalt of later aansluit verliest niets. Een gast ziet dezelfde binnenscène (hetzelfde pand via de gid, zie CUTSCENE-INTERIEURS-22-11.md sectie 4).

## 5. Niet gedaan of niet gezien

- Het interieur van het echte pand zelf (de hal van 26 m) is niet in beeld bekeken, alleen de kit en de gevel; het werd niet gewijzigd.
- De pui laat via de ruiten een winkelinterieur van het type elektronica zien (schermen, vitrines); een kantoorruit (`PANE_OFFICE`) zou beter passen en vraagt een koppeling in `interiorglass.js`.
- Het bord is klein ten opzichte van de gevel van 28 m (de maximale bordbreedte is 5,5 m, `shopsign.js`).
- Niets in het spel zelf (Electron) gestart; geen fps gemeten. Geen gesproken tekst gewijzigd, geen saves of stapvolgorde geraakt.
- Raakvlakken: `models3d_buildings.js` (alleen de verhaalgevel), `shopsigns3d.js` (canvas uitgesplitst), `office3d.js` (vloer). Niet aangeraakt: audio, gezichten, cutscene-regie, wegennet, loopbaan-agents, boom- en raam-LOD.
