# Godot-port: een bron per model

Eigenaar: soms duikt er een dier of voorwerp op dat veel minder goed is dan wat er al is. Dit is de inventaris van alle plekken die zelf iets tekenen, met wat ervoor in de plaats kwam.

## Regel

Een dier, voertuig of ding dat op meer dan één plek voorkomt, komt uit `ModelRegister` (`godot/src/Gde.Game/Register/`). Meshes worden één keer gebouwd en gedeeld, alles kijkt langs +Z (dieren van het land via `Herd` langs +X). Bron, in volgorde: de voertuigenvloot (`models.bin.gz`), de diermodellen (`game/models/dieren`), de low-poly dieren van `FaunaMeshes`, en wat daar ontbrak in `LowPoly.cs`. Alles is vast (geen willekeur), dus elke multiplayer-client ziet hetzelfde.

## Vervangen

| Wat | Waar | Nu |
|---|---|---|
| Kat (blokken) | films M27.2, M28, M29 | `FaunaMeshes`-kat |
| Duif (blokken, bollen) | films, verhaaldecor, stadszwermen, duivenmelker | nieuwe duif, met vleugels in de vlucht |
| Schaap (blokken) | films, kuddes, weiland, ufo | nieuw schaap |
| Gans, haas, kat (blokken) | weiland en kuddes | nieuwe gans en haas, `FaunaMeshes`-kat |
| Kip (kleine gans) | kuddes | nieuwe kip |
| Weidevogels (blokken) | Ommeland | nieuwe steltlopers met vleugels |
| Zeehond (bollen) | wad bij eb | `FaunaMeshes`-zeehond |
| Weggelopen koe (drie blokken) | activiteit veedrijven | koemodel |
| Hond (blokken) | straattafereel | hondmodel |
| Ambulance, brandweer (blokken) | noodhulp | vlootvoertuigen |
| Trekker (blokken) | weiland, geparkeerd en aan het werk | vloottrekker |
| Stoptrein (blokken) | film h14-perron | GTW-kop uit de vloot |
| Luchtballon (blokken) | film L2 | vlootballon, verkleind |
| Botsauto (blokken) | film M16.outro en het botsautospel | nieuwe botsauto |
| Frituuraanhanger (blokken) | film F1 | nieuwe aanhanger |
| Kart en raceauto (blokken) | races | nieuwe kart met bestuurder, sportwagens uit de vloot |
| Vrachtwagens (twee blokken) | stad | trekker met oplegger uit de vloot |
| Zeeschepen, binnenvaart, coaster (blokken) | Wad, Eems, bijbanen | zeeschepen uit de vloot, op maat |
| Schepen en helikopter (blokken) | gebeurtenissen | vrachtschip en helikopter uit de vloot |
| Trailer (blok) | bijbaan | koeloplegger uit de vloot |
| Boom (blok) | plukbaan | fruitboom van de wereld, rijpe met appels |
| Boot (blokken) | uitje, rand van de wereld | sloep en rondvaartboot |
| Vis (bol) | duiken | voorn, baars, brasem, karper |
| Feestgroepen (capsules) | `IncidentsView` | personen uit de personenrenderer, de bruid in het wit |
| Publiek (capsules) | `FootballStage` | zittende personen; staan bij de wave en juichen bij een doelpunt (`CharacterRenderer.Extra`, een houding zonder toestandsmachine) |
| Ballonvaarder en passagier (blokken) | `CraftView` | personen |
| Duiker (bollen en blokken) | `DiveStage` | zwemmende persoon in duikpak met fles |
| Meeuwen (acht driehoeken) | `City/BirdView` | nieuwe zilvermeeuw |
| Lopende honden (losse klompen) | `City/WildlifeView` | het hondmodel, drie vachten, met bewegende poten |
| Lijnvliegtuig en cabine (cilinders en blokken) | opening | `Register/Airliner.cs`: eigen toestel van Tureluur Air (oorsprong op de grond, neus +Z, links +X, onderstel apart als `Onderstel`, deur `Airliner.Door`) en de cabine; nu 3 tot 5 draw calls buiten in plaats van ruim 50; vliegen is nog niet gebouwd |

## Nog niet gedaan

| Wat | Waar | Waarom |
|---|---|---|
| Zeilboot van de regatta | `RegattaStage` | eigen romp met zeil; beter dan de vlootboot zonder mast |
| Straatmeubels in films en diensten (bank, kraam, paaltje, baal) | `PropShapes`, `ServiceMeshes` | zelfde blokstijl als `Props`; geen kwaliteitsverschil |
| Kamers en kleine rekwisieten | `PropShapes`, `InteriorFurnishing` | geen beter model aanwezig |
| Fietsen | overal | apart werk op `godot/fietsen` |

## Plaatsing van scenes

`FilmPlacementTests` (met `GDE_WORLD`) zet elke film met een vaste plek op de gebouwde wereld: niemand en geen camera in een gebouw, voertuigen vrij van huizen, water en elkaar, bij een weg als die er ligt, treinen op de rails, en geen hoogteverschil onder de opstelling. Ook de voertuigen van de missies (`data-src/story/world.json`) worden zo gecontroleerd.

Oorzaak van de trein door een gebouw (h14-perron): de plek zelf klopt (Station Veendam, op het spoor). Stond de speler meer dan 700 m verder, dan werd de film op de plek van de speler gespeeld. Een film met een voertuig speelt nu altijd op zijn eigen plek (de wereld wordt daar geladen); een film zonder vaste plek houdt ook zijn voertuigen uit de huizen (`CutsceneFit`). `--film` op de opdrachtregel toont elke film op zijn eigen plek.

Verplaatst in `data-src/cutscenes`: M01.intro, h2-scooters, h2x-duif, M02.intro, h3-oosterhaven, N5, h14-terapel, M22.2, M15.outro; de bus van missie M02 in `world.json`. Bij een nieuwe export uit het JavaScript-spel meldt de test het als zo'n fout terugkomt.

## Open punten (28-12)

- h14-perron staat nu bij het station Veendam, maar voor de personen liggen nog platte grijze vlakken op heuphoogte en het eerste shot kijkt tegen een donker vlak. Oorzaak niet vastgesteld; er staat in de wereld ook een trein bij dit perron.
- Nog niet in beeld bekeken: voetbalpubliek, feestgroepen, ballonvaarder, duiker, meeuwen en uitgelaten honden in de wereld, de duif van dichtbij, treinramen 's avonds.
- Beelden van de herstelde plaatsing: `beeld-28-12/modellen/plaats-h14-perron-veendam.jpg` en `plaats-M01-M02.jpg` (met `--film`).

## In takken die nog niet gemerged zijn

- `godot/buitenleven`: handdoek, deken, mand, parasol, bal, hengel en ijskar in `Leisure/OutdoorView.cs` zijn eigen blokken; na het mergen via het register, als een tweede plek ze ook tekent. Dieren en mensen gebruiken daar al de modellen.
- `godot/forum`: meubels uit `ForumFurniture` nalopen.
- `godot/weer`: raakt `CutsceneView`, `CountrysideView`, `RemotePlayers` en `AviationView`; bij mergen de regels met `ModelRegister` houden.
- `godot/npc-kleding`: vervangt de blokboeren in `CountrysideView`; hier niet aangeraakt.

## Bekeken (28-12)

Beelden in `docs/beeld-28-12/modellen/`: links oud, rechts nieuw (`voor-na-*`), de latere beelden van frituuraanhanger, duif en ballon (`na-*`) en alle modellen naast elkaar (`lineup.png`).

- Goed: schaap, botsauto, stoptrein, frituuraanhanger (op 0,8 gezet), de modellen in de rij.
- Matig: de ballon hangt in sommige shots van L2 donker boven beeld; de ramen van de stoptrein zijn 's avonds zwart.
- Nog niet in het spel bekeken: kudden en weidevogels in het veld, stadsduiven, zeehonden, trekkers, noodhulp, schepen, races, botsautospel, duiken, bijbanen (trailer, boomgaard, binnenvaart), vrachtwagens, uitjes en de randen van de wereld.
