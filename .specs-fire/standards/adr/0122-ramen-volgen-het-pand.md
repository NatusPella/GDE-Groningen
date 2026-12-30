# 0122 - Ramen tonen wat er echt achter zit (Godot)

- **Status:** voorgesteld (#1975)
- **Datum:** 2026-12-29
- **Spec:** `godot/src/Gde.Simulation/Interiors/WindowRooms.cs`, `WindowRoomGrid.cs`, `godot/tests/Gde.Tests/WindowRoomTests.cs`

## Context

De shader die kamers achter ramen tekent koos soort, inrichting en licht zelf (raamsoort en toeval), los van het echte
interieur. Een supermarkt kon er als woonkamer of café uitzien, en een verlicht raam zei niets over wie er thuis was.

## Besluit

De functie, kleuren en het licht achter een raam komen uit dezelfde bron als het echte interieur en de klok
(`WindowRooms`): soort en variant van het pand, het palet van de gebakken kamer, openingstijden en de bewoner van de
inbraakregels. Het spel zet dat voor de panden rond de speler in een raster-textuur (1 m per texel, per half uur en bij
verplaatsen opnieuw, op een werkthread); de shader leest het bij het raam uit. Alleen afgeleid van gebakken data en de
gedeelde klok, dus bij Samen spelen voor iedereen gelijk en zonder netwerkberichten.

## Afgewezen

- Soort en kleuren in de vertexdata van de tegels bakken: vraagt een nieuwe wereldbouw en kent geen openingstijden.
- Uniforms of een materiaal per pand: breekt het batchen van de tegels.
- Losse kamermodellen achter elk raam: veel te duur.

## Gevolgen

Panden buiten het raster (verder dan zo'n 250 m) houden de oude kamer; op die afstand is het verschil niet te zien.
Boven een winkel of café zit een woning.
