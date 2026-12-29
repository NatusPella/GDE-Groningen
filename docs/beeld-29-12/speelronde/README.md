# Speelronde beeld en spel, 29-12

Stand: `godot/integratie-21` (3604a648b), branch `godot/speelronde-visueel`. Gebakken wereld alleen gelezen uit de
worktree `bouw-1226`. Beelden met de eigen schakelaars van het spel (`--shots`, `--open`, `--points`, `--press`),
1920x1080, wegwerp-APPDATA.

Bekeken: binnenstad, wijken, station, ringweg, dorpen, Delfzijl, Winschoten, Lauwersoog, weiland, water; te voet, in
de auto en (per ongeluk, door een sprong) in een kano; ochtend, middag, avond, nacht en regen; menu's, kaart,
winkels, dagboek, hulp, pauze, politie (3 sterren). De wereld is met sprongen bezocht: dat de speler daarbij in een
muur of op het water belandt, is niet als fout geteld.

Ook het titelscherm, de flat van boven en de meldingen (missie geslaagd, mijlpaal) zijn bekeken: geen fouten gezien.

Niet gezien: missies en films, binnenruimtes (van een andere agent), bijbanen uitspelen, winkelaankoop afronden,
auto stelen van een rijdende bestuurder, trein, bus en boot, controller, samen spelen.

## 1. Grootste fout: gevels aan Grote Markt en Vismarkt zijn kantoren

Van veel panden is de hele muur "glas met kantoorruimtes erachter": je kijkt in bureaus en schilderijtjes, met losse
raamkozijnen ervoor. Overdag en bij regen heel opvallend; 's nachts lijkt het een gewone muur.

![Vismarkt](01-vismarkt-gevels.jpg) ![Vismarkt van dichtbij](02-vismarkt-kantoren.jpg)
![Grote Markt noordwand](03-grote-markt-noordwand.jpg)

Plek: `--points` met `cam` `[60,285,6,-100,8]` en `[190,90,12,180,5]`.

**Oorzaak (vastgesteld).** De muren hebben vlakcode 15 (`GlassPlain`); in het beeld hieronder is code 15 tijdelijk
cyaan gekleurd.

![Vlakcode 15 in cyaan](04-debug-vlak15.jpg)

`godot/tools/Gde.Baker/Models/Markets/MarketModels.cs`: `Facade()` levert groepen in de volgorde van
`MarketFacades.cs` (`FPlain=0, FGlass=1, FBrick=2`), maar `Colour.Pack` leest de volgorde van de herkenningspunten
(vlak, baksteen, glas). Baksteen wordt zo glas (15) en glas wordt baksteen (12). De eigen panden (`GeoBuilder(6)`)
hebben de goede volgorde.

**Voorstel** (bestand van de wereldbouwer, daarom niet aangepast): in `Build` voor de gevels de groep omzetten,
bijvoorbeeld `Add(..., g => g switch { 1 => 2, 2 => 1, _ => g })` bij `Colour.Pack`, en opnieuw bakken. Dezelfde
verwisseling zit in `hero_export.mjs` (`SURFACE[group.materialIndex]` voor de familie `markt`).

## 2. Opgelost in deze branch

| Fout | Oplossing |
|---|---|
| Te koop toonde "Safehouse Centrum bij Centrum" | De plaats wordt niet herhaald als de naam erop eindigt (`Menu/SalePage.cs`, `Economy/ForSalePages.cs`); gebouwd (0 fouten), daarna niet opnieuw in beeld bekeken |

![Te koop, voor de oplossing](14-te-koop-centrum.jpg)

## 3. Open: wereldbouwer

| Ernst | Fout | Plek | Beeld |
|---|---|---|---|
| hoog | Schoorstenen zweven los boven de daken | rond `100,420` en `190,-150`; `Roofs.cs`, `ChimneyStack` en `PlanRoof` (oorzaak niet onderzocht) | ![](05-zwevende-schoorstenen.jpg) |
| hoog | Grasvlakken steken als punten de lucht in bij de ringweg | `1328,-2471` (Beijum, Beneluxweg) | ![](06-terreinpunten-ring.jpg) |
| hoog | Berm ligt hoger dan de grond waarop je staat: benen tot de knie weg, schoenen steken onder de rand uit | `-24400,-20500` (dijk bij Lauwersoog) | ![](07-benen-in-berm.jpg) |
| laag | Straatnaam groot op het wegdek, van de andere kant ondersteboven (bedoeld, `Paving.cs` `RoadNames`; op een vierbaansweg ongeloofwaardig) | Beneluxweg, Noorderhaven | ![](06-terreinpunten-ring.jpg) |

## 4. Open: HUD, camera en markeringen

| Ernst | Fout | Plek | Beeld |
|---|---|---|---|
| hoog | Bij het rijden staan melding, actierij, "uitstappen" en de rij-uitleg boven elkaar: de eigen auto is niet te zien | instappen op de Grote Markt | ![](08-hud-over-auto.jpg) |
| hoog | Camera eindigt in of vlak tegen een gebouw: het halve beeld is muur, en een keer stond hij binnen | bij de Martinikerk, auto tegen de gevel | ![](09-camera-in-gebouw.jpg) |
| middel | De carillonkaart blijft staan tijdens het rijden, bij gezocht en naast dagboek en hulp | rond de Martinitoren | ![](11-hud-door-dagboek.jpg) |
| middel | Spraakballonnen worden reusachtig als de spreker vlak bij de camera staat ("è?") | Grote Markt | ![](11-hud-door-dagboek.jpg) |
| laag | Paal en ring van een activiteit lopen dwars door de speler en de ondertitel | Vismarkt `17,256` | ![](13-markering-door-speler.jpg) |

## 5. Open: licht, water, weer en plekken

| Ernst | Fout | Plek | Beeld |
|---|---|---|---|
| middel | Regenplassen zijn grote vlekken met harde randen, als camouflage | Grote Markt, `--weather=regenbui --soak=1,1` | ![](10-regenplassen.jpg) |
| middel | Water 's nachts heeft felgele strepen zonder zichtbare lichtbron | `-17,2266` (Julianaplein) | ![](12-water-nacht.jpg) |
| middel | Museumbrug: groot egaal wit vlak vult het beeld (Forum- en museumagent) | `66,800` | ![](15-museumbrug-wit.jpg) |
| middel | Groot geel gebouw lijkt boven het gras te zweven; niet van opzij bekeken | `-661,1948` (MartiniPlaza) | ![](16-martiniplaza.jpg) |
| laag | Ochtendnevel is bij `-9652,-2189` zo sterk dat het beeld verbleekt | weiland, 9 uur | geen |
| laag | Weiland bij de dorpscoördinaat van Garnwerd is 's nachts leeg en zwartgroen; het dorp zelf niet gevonden | `-5140,-8131` | geen |

## Wat goed is

Menu's, kaart, wapenwinkel, kapper, kledingkast en garage zijn leesbaar en zonder overlap. Regen met druppels en
natte straten werkt in het spel (niet in de vaste camerapunten, daar draait de wereld niet). Station, woonwijken,
Winschoten en Delfzijl zien er samenhangend uit. Geen scriptfouten in de logs van de rondes.
