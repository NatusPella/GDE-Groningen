# Godot: automatische beeldcontrole van een speelbeurt

Alleen voor ontwikkelaars. De controle neemt tijdens het spelen (speelbot of mens) beelden en gegevens op, dunt ze
uit, voert controles uit zonder AI en maakt een verslag en beeldbladen om te beoordelen. Alles blijft in de map die
je opgeeft: er wordt niets verstuurd en de gegevens bevatten geen namen of paden. Alleen debugbouwsels kennen de
schakelaar; in de uitgave voor spelers bestaat hij niet en hij staat in geen menu.

## Draaien

```bash
godot/scripts/audit.sh --minutes=20          # de speelbot speelt
godot/scripts/audit.sh --human               # zelf spelen; venster sluiten om te stoppen
```

Nodig: een gebouwd spel, geïmporteerde assets en de gebakken wereld (`GDE_WORLD` of `godot/data/wereld`). Zonder het
script: `-- --audit=<map>` (opties `--audit-every=<s>`, `--audit-keep-all`) en daarna `-- --audit-sheets=<map>`.

## Wat er in de map komt

| Bestand | Inhoud |
|---|---|
| `records.jsonl` | per meting (elke seconde): plek, camera, missie, getekende voertuigen en mensen, spelstand, uitslag van de controles |
| `frames/` | alleen de beelden die bleven: bevindingen, nieuwe plekken, filmpjes, schermen en activiteiten |
| `bevindingen.md` | een regel per soort en plek (10 m), met coördinaat (RD) en beeld |
| `blad-NNN.jpg` | vier beelden per blad, met plek en reden; bevindingen eerst, hooguit 60 bladen |
| `controlelijst.md` | de vaste vragen voor de beoordelaar en de inhoud van elk blad |

Uitdunnen gebeurt tijdens het opnemen, met een verschilhash: een beeld zonder bevinding blijft alleen als de plek,
het scherm, het filmpje of de activiteit nieuw is.

## Controles

Voertuigen in elkaar; zwevende of weggezakte voertuigen en mensen; iemand die scheef staat (meer dan 20 graden van
heup tot hoofd); verkeer of politie in het water of naast de weg; camera onder de grond of in een gebouw; zwart, wit
of roze beeld; flikkerende vlakken (drie beelden na elkaar bij een stilstaande camera); afgekapte of overlappende
tekst; portaal met matrixborden naast zijn rijstroken; iets dat net boven een asfaltrijstrook ligt; haperingen.

Een bevinding telt pas als hij twee metingen na elkaar te zien is, behalve bij wat stilstaat. De controles zitten
zonder engine in `godot/src/Gde.Game/Audit/` en zijn getest op bekende fouten (`AuditTests`).

## Grenzen

- Een mens merkt het opnemen: het beeld wordt elke seconde van de videokaart teruggelezen. De kosten staan bovenaan
  het verslag. Een opname van alleen invoer om later te renderen is er niet.
- Niet gecontroleerd: treinen, trams en losse dingen uit de gebakken wereld (lantaarns, bankjes, gebouwen onderling),
  en ontbrekende materialen die niet roze zijn. Daarvoor zijn de beeldbladen.
- Evenmin: panelen die elkaar bedekken zonder dat hun teksten over elkaar vallen, tekst die niet in een `Label` of
  knop staat, lege panelen, gespiegelde borden en placeholdermodellen. Die vond de beoordelaar alleen op de beelden.
- De provincierit is van elke etappe alleen de eerste zeventig seconden en de aankomst.
- De speelbot start missies en bijbanen en loopt een stuk mee, maar speelt ze niet uit. Hij neemt geen lift, trein,
  bus, boot of vliegtuig, speelt niet met twee spelers in dit script en kiest niets in gesprekken dan met toetsen.
