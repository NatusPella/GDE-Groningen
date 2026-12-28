# 0121 - Echte Groningse zon in de Godot-game

- **Status:** voorgesteld (de coördinator meldde op 28-12 het besluit van de eigenaar "Echte Groningse zon"; de wijziging
  van constitution 3 wacht op bevestiging door de eigenaar zelf)
- **Datum:** 2026-12-28
- **Spec:** `godot/src/Gde.Simulation/Environment/Sun.cs`, `godot/tests/Gde.Tests/EnvironmentTests.cs`

## Context

De klok was zonnetijd (hoogste stand om 12:00) en de zon werd naar de dag getrokken: op 14 augustus op om 03:10 en onder
om 20:50.

## Besluit

De klok van het spel is Nederlandse zomertijd. De zon volgt 53,22 N, 6,57 O en de declinatie van de speldatum: op
14 augustus op ca. 06:12, hoogste stand ca. 13:37 (51 graden), onder ca. 21:03. De verzonnen kalender en het vasthouden
van de zon vanaf 1 september blijven (nooit winterse zon). Alleen Godot; de JavaScript-game houdt zonnetijd.

Voorgestelde tekst voor constitution 3 (`AGENTS.md`): "**Altijd zomer.** Geen winter, sneeuw of natuurijs. De zon staat
zoals echt boven Groningen op de speldatum, in zomertijd (ADR 0121; de JavaScript-game houdt zonnetijd), en na
1 september zakt hij niet verder. De verzonnen kalenderdagen blijven zoals ze zijn."

## Afgewezen

- Zonnetijd houden: wijkt ruim 1,5 uur af van buiten.
- Zonsondergang laten doorschuiven na 1 september: maakt de zomer in de nazomer herfstig.

## Gevolgen

Lantaarns, raamlichten, koplampen, weer (mist, avondgloed) en "donker" voor politie en getuigen volgen de zonhoogte en
schuiven mee. Vaste uren (winkels, routines, drukte, missie-nachten 22:00-05:00, inbraak 22:30-07:00) zijn
klokuren en blijven; ze passen bij de nieuwe zon. Het klokritme (snellere nacht 22:30-04:00) blijft.
