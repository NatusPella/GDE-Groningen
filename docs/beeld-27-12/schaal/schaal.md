# Schaalcontrole Godot-port (27-12)

Maten in meters. Meshes zijn gemeten in het draaiende spel met `-- --lineup=<map>` (`godot/src/Gde.Game/LineUp.cs`,
AABB van elk model); gebouwen uit de gebakken stadstegels; personen uit de opname (ca. 3%). L x B x H inclusief
spiegels en uitsteeksels. "Verwacht" is de werkelijkheid, of de JavaScript-game (JS) waar die het getal vastlegt.

![Opstelling](lineup.png)

## Gecorrigeerd

| Object | Gemeten (voor) | Verwacht | Afwijking | Plek | Nu |
| --- | --- | --- | --- | --- | --- |
| Volgcamera te voet, armlengte | 6,0 | 3,68 (JS `ORBIT_RADIUS`) | +63% | `Gde.Game/Main.Player.cs` `PlaceCamera` | 3,68 |
| Volgcamera achter een auto van 3,8 m | 14 | ca. 5,9 (JS `vehicleCamRig`) | +140% | idem, `Driving/FollowRig.cs` | naar lengte en dakhoogte |
| Draaipunt en kijkpunt camera te voet | 1,2 en 1,5 | 1,3 (JS) | 8 en 15% | idem | 1,3 |
| Lopen | 2,4 m/s | 3,0 (JS `WALK_SPEED`) | -20% | `Gde.Game/Main.Body.cs` | 3,0 |
| Rennen | 5,5 m/s | 6,8 (JS `RUN_SPEED`) | -19% | idem | 6,8 |
| Vluchtende zakkenroller | 4,8 m/s | 6,0 (JS), meegeschaald met rennen | -20% | `Gde.Simulation/Police/MuggingRules.cs` | 6,0 |

Camera te voet na de correctie:

![Camera te voet](camera-voet.png)

## Gecontroleerd en goed (binnen ca. 15%)

| Object | Gemeten (L x B x H) | Verwacht | Plek |
| --- | --- | --- | --- |
| Man, vrouw (hoogte) | 1,79 en 1,68 | 1,81 en 1,69 | `Characters/CharacterRig.cs` |
| Ooghoogte staan, hurken | 1,62 en 1,05 | 1,62 | `Gde.Simulation/Player/Stance.cs` |
| Personenauto (mussie, dagdromer) | 3,84 x 1,66 x 1,46; 4,50 x 1,80 x 1,41 | 3,7-4,6 x 1,8 x 1,45 | `data-src/vehicles/models.bin.gz` |
| Bestelbus (kruier) | 4,78 x 2,36 x 2,30 | 4,9 x 2,3 x 2,3 | idem |
| Bakwagen, trekker-oplegger | 7,45 x 3,14 x 3,63; 6,32 x 3,29 x 3,35 en 12,04 x 2,49 x 3,75 | 7,5 x 3,0 x 3,6; oplegger 13,6 x 2,55 x 4,0 | idem |
| Stadsbus | 12,49 x 3,52 x 3,38 | 12 x 3,0 x 3,2 | idem |
| Tractor | 4,85 x 2,86 x 3,19 | 4,5 x 2,5 x 3,0 | idem |
| Fiets, e-step | 1,86 x 0,60 x 1,14; 1,16 x 0,56 x 1,25 | 1,8 x 0,6 x 1,1; step 1,15 | idem |
| Boot (kajuit), vliegtuig | 7,76 x 2,66; 9,07 x spanwijdte 10,6 x 3,05 | 7-8 x 2,6; 8,3 x 11 x 2,7 | idem |
| Trein GTW, VIRM (bak) | 18,1 x 3,24 x 3,93; 27,5 x 2,96 x 4,88 | 2,95 breed, 4,0 en 4,66 hoog | idem |
| Oog bestuurder auto, vrachtwagen | 1,22; 2,35 boven de weg | 1,2; 2,4-2,6 | `Driving/CockpitView.cs` |
| Deur (gevel) | 2,05 | 2,0-2,3 | `tools/Gde.Baker/Facades.cs` |
| Verdieping | 3,1 gevel, 3,0 binnen | 2,8-3,2 | `Buildings.cs`, `Interiors/InteriorFloors.cs` |
| Martinitoren | 97,0 | 97 | gebakken tegels |
| Stoeprand | 0,135 | 0,10-0,15 | `tools/Gde.Baker/Markings.cs` |
| Lantaarn, sierlantaarn | 7,04; 4,80 | 6-8; 4-5 | `Props.cs` |
| Bank (rug, zitting) | 0,96; 0,48 | 0,85-0,95; 0,45 | `Props.cs` |
| Verkeerslicht, borden | 3,78; 2,4-2,8 | 3,5-4; 2,2-2,8 | `Props.cs`, `Props.Street.cs` |
| Hekken: sier, schutting, bouw | 0,90; 1,80; 1,96 | 0,9; 1,8; 2,0 | `Props.Street.cs` |
| Kliko, terrastafel, stoel, parasol | 1,03; 0,76; 0,95; 2,53 | 1,07; 0,75; 0,9; 2,5 | idem |
| Meubels (tafel, stoel, bed, kast) | 0,75; 0,9; 0,55; 2,1 | 0,75; 0,9; 0,55; 2,0 | `data-src/interiors/plans.json` |
| Bomen: linde, eik, populier, fruitboom | 16,5; 13,7; 25,9; 6,6 | 15-20; 14-20; 25-30; 3-7 | `Nature/TreeMeshes.cs` |
| Koe, paard (met hoofd), schaap | 2,46 x 1,40; 2,51 x 2,13; 1,14 x 0,91 | 2,4 x 1,45; 2,4 x 2,1; 1,2 x 0,9 | `Countryside/AnimalMeshes.cs` |
| Hond, kat, gans, ree, vos | 0,72; 0,55 lang; 0,75; 1,04; 0,45 hoog | ongeveer gelijk | idem |
| Gewassen rijp (met plantschaal): mais, graan, aardappel | ca. 2,2; 1,0; 0,46 | 2,5; 1,0; 0,5 | `Countryside/CropMeshes.cs` |
| Dingen in de hand: telefoon, beker, stok | 0,145; 0,12; 0,85 | gelijk | `Characters/HandItems.cs` |
| Afstanden en snelheid in de HUD | meters, km, m/s x 3,6 | - | `Main.Hud.cs`, `Map/Minimap.cs` |
| Getallen in `data-src` | geen eenheids- of schaalfouten gezien | - | steekproef op hoogte, breedte, straal, snelheid |

## Opmerkingen en nog niet bekeken

- Figuren (niet aangepast, melden): in `camera-voet.png` zweeft de pet van de man los boven zijn hoofd. Maten van figuren en UI wijken niet af.
- Camera in een voertuig, rennen en de achtervolging van een zakkenroller: met tests gedekt, niet in beeld bekeken.
- Een wit object van 7 x 7 m en 134 m hoog in tegel `237_579` is niet geïdentificeerd.
- Straat-, stoep- en fietspadbreedtes komen uit dezelfde wereldgegevens als in JS; niet los nagemeten.
- Bruggen, andere herkenningspunten dan de Martinitoren, interieurs in beeld en de minimapschaal in pixels: niet nagemeten.
- Zitten van bestuurders en passagiers in voertuigen: niet in beeld bekeken.
