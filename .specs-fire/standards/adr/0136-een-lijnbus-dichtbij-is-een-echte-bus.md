# 0136 - Een lijnbus dichtbij een speler is een echt voertuig

- **Status:** besloten (eigenaar, #2097: de live gegevens zijn de bron, maar dichtbij "moet het natuurlijk wel gewoon een bus in de game worden"; een live-teken zolang hij met de werkelijkheid overeenkomt).
- **Datum:** 2027-01-02
- **Spec:** `godot/src/Gde.Simulation/Transit/RealBusSystem.cs`, `godot/tests/Gde.Tests/RealBusTests.cs`

## Context

Lijnbussen waren alleen een plek op een lijn (klok of live gegevens): zonder botsing, niet te raken en niet te kapen.

## Besluit

- Ver weg blijft een bus gegevens. Binnen 150 m van een speler wordt hij een `Vehicle` (streekbus) die de route van zijn
  rit rijdt; pas buiten 220 m van iedereen, leeg, en als de gegevensbus daardoor niet vlak voor iemand opduikt, wordt hij
  weer gegevens.
- De gegevens zijn waar hij wil zijn. Achter: hij rijdt harder (tot 50 km/h of de live snelheid) en stopt korter; voor: hij
  wacht. Hij springt nooit. Een rit wisselt van nummer (live aan of uit): zelfde lijn, richting en plek (600 m) is dezelfde bus.
- Hij remt voor spelers, voetgangers, voertuigen, verkeer en gesloten slagbomen, stopt bij haltes met open deuren en is
  solide. Een botsing geeft hem even aan de voertuigfysica; daarna zoekt hij zijn rijstrook weer op.
- Achter het stuur stappen is diefstal zoals bij elke auto; de rest van de rit wordt dan je dienst (`LineShiftSystem`). "Neem
  de rit over" bij de voordeur gebruikt dezelfde bus. Een genomen of gewrakte rit komt niet terug.
- **Live** (wifi-teken boven de bus en op de kaart): uit de live bron, de melding niet ouder dan 135 s, en binnen 60 m langs
  de route van waar de bron hem heeft (weer weg boven 90 m), niet meer dan 5 m naast de rijstrook en niet langer dan 5 s
  opgehouden. Dienstregeling, live uit, gekaapt of overgenomen: nooit live.
- Samen spelen: de simulerende kant beslist, gasten spiegelen (`game.realbuses`); bij een hostwissel bouwt de nieuwe host
  dezelfde bussen op dezelfde plek. Geen hostrechten.

## Afgewezen

- **Alleen een botsdoos om de gegevensbus:** niet tegen te houden en niet te kapen.
- **Laten meerijden in `TrafficSystem`:** dat verkeer kiest willekeurig wegen in een eigen net; de busroute ligt daar niet
  op (busbanen ontbreken) en een verkeersauto is geen voertuig dat je kunt rammen of besturen.
- **Vrij rijden op voertuigfysica met een stuurcomputer:** blijft haken aan gevels en poortjes van de route.
- **Naar de gegevensplek springen als hij achterloopt:** een bus die in beeld verspringt.

## Gevolgen

- Een echte bus kijkt niet naar verkeerslichten en voorrang; verkeer wacht wel achter hem.
- Vaste gevels en geparkeerde auto's houden een rijdende echte bus niet tegen, alleen wat op zijn route beweegt of staat.
