# Godot-wereld naast de echte wereld

Naslag. Vergelijking van de Godot-versie met zomerse straatfoto's van Mapillary (juni tot en met augustus; een paar
plekken april, mei of september, dan alleen voor vorm en materiaal). De foto's zijn alleen bekeken en staan niet in
git. Coördinaten zijn wereldmeters (x naar het oosten, y naar het zuiden), zoals bij `--at=x,y`. Beelden uit het spel:
[beeld-28-12/werkelijkheid](beeld-28-12/werkelijkheid/).

## Wat de Godot-versie uit straatbeeld gebruikt

| Gegevens | Gebruikt in | Stand |
| --- | --- | --- |
| `mapillary_borden.json.gz` | `tools/Gde.Baker/scenery_export.mjs` | gebruikt |
| `gevelkleuren_straatbeeld.json.gz` | `tools/Gde.Baker/BuildingRules.cs` | gebruikt (124 panden met genoeg beelden) |
| `top5000_straatbeeld.json` | `tools/Gde.Baker/hero_export.mjs` | gebruikt |
| `mapillary_meubilair.json.gz` | `tools/Gde.Baker/street_export.mjs` | nieuw: banken, afvalbakken, brievenbussen, verdeelkasten, fietsenrekken, parkeerautomaten en zebrapaden |

Een stuk uit straatbeeld komt er alleen bij als er binnen 5 meter nog niets van dezelfde soort staat en de plek vrij is
(niet op de rijbaan, in water of in een huis). Een zebrapad komt er alleen als er binnen 8 meter nog geen ligt.

Nog niet gebruikt: lantaarnpalen (de spelregels zetten die al; de posities uit straatbeeld wijken een paar meter af en
zouden dubbel komen), verkeerslichten, nutspalen, brandkranen, pijlen, stoplijnen, haaientanden, fietssymbolen en tekst
op de weg (zonder betrouwbare richting), putdeksels, kolken, winkelbordjes en spandoeken.

## Aangepast

| Afwijking | Waar | Aanpassing |
| --- | --- | --- |
| Klinkers waren donker baksteenrood; in het echt gedempt bruinroze | overal, o.a. Helpman (1052, 2320), Uithuizen (7253, -21060), Winschoten (31660, 7830) | kleur in `Paving.cs` |
| Grote Markt half groen met een kaarsrechte rand: een voetgangersplein staat alleen in de tegel van zijn eerste punt en werd op de tegelgrens afgesneden | y 75, en elk plein op een tegelgrens | pleinen worden niet meer afgesneden (`Roads.cs`, `Ground.cs`) |
| Stegen, binnenplaatsen en terrassen in de binnenstad waren ruig gras (kale ondergrond) | x -420 tot 560, y -380 tot 520 | kale ondergrond is daar bestrating; parken en tuinen uit de kaart liggen erbovenop (`Ground.cs`) |
| Vismarkt en de straten ten zuiden van de Grote Markt waren rood; in het echt geelbruine klinkers | x -130 tot 360, y 200 tot 520 | gele klinkers op weg en stoep (`Paving.cs`, `Roads.cs`) |
| Marktplein Bourtange had grote roze en bruine platen; in het echt veldkeien | (42470, 22806) | grijsbruine vakken van 1 meter (`detail_export.mjs`) |
| Meubilair en zebrapaden ontbraken waar de kaart ze niet kent | stad en provincie | zie hierboven |

## Nog open

| Afwijking | Waar |
| --- | --- |
| Gras waar in het echt een geklinkerd plein met parkeervakken ligt | Winschoten (31660, 7830) |
| Weinig heggen en struiken in voortuinen en langs de weg | Zoutkamp (-17660, -12800), Garnwerd (-4751, -9436) |
| Fietspad door groen zonder hoge berm, riet en struiken; in het echt dicht begroeid | Paddepoel (-2119, -1162) |
| Dijk zonder hek van houten palen met draad; rietkragen ontbreken | Noordpolderzijl (743, -23726) |
| Marktplein Bourtange is nu grijsbruin, maar heeft nog vlakke vakken in plaats van keien met voegen | (42470, 22806) |
| Gevels aan de noordkant van de Grote Markt zijn grijs met puntdaken; in het echt glas en lichte en rode baksteen met platte daken | (170, 40) |
| Stationsgebied: brede rode fietspaden met witte streepjes en grijze tegelstroken langs het water nog niet per meter vergeleken | (30, 865) |
| Lucht vaak grijsbeige; een zomerdag mag blauwer (weersysteem, niet de wereld) | overal |

## Niet bekeken

Delfzijl (23718, -12932), Appingedam (19477, -11433), de ringweg (1439, 1337), het Van Starkenborghkanaal
(-4301, -2301), Oldambt (32439, 1921) en Westerwolde (36464, 20106) zijn wel als foto bekeken, maar niet naast een
spelbeeld gelegd. Camerastandpunten uit straatbeeld wijken enkele meters af, dus een paar spelbeelden staan naast de weg.

## Samen spelen

Alles hierboven gebeurt bij het bakken, uit vaste bestanden in de repo en in een vaste volgorde. Er gaat niets over
het net en er komt niets in een save. Spelers met dezelfde uitgave hebben dezelfde tegels, dus dezelfde bestrating,
zebrapaden en botsbare voorwerpen. Spelers met een verschillend gebakken wereld zien verschillen; na deze wijziging
moet de hele wereld opnieuw gebakken worden.
