# 0082 - Eén reliëf: gemaskeerd AHN-reliëf met de vlakke hoogteprofielen, zonder schakelaar

- **Status:** voorgesteld
- **Datum:** 2026-12-19
- **Spec:** wereld.md (hoogte); naslag docs/TERREIN-STANDAARD.md, scripts/world/reliefmask.mjs

## Context

Het AHN-reliëf (`?terrain`, #269) zat sinds oktober achter een vlag. Met de terreinprofielen (`zt`: elk weg- en spoorprofiel opnieuw
opgelost over het terrein) bleven er harde fouten over op de kunstwerken: een brug die met één stuk in het kanaal begint (N355 bij
-5664,-2739, 7,4 m sprong), een onderdoorgang die met de vlag te laag wordt, voegen tussen stad- en provincieprofielen. Elke nieuwe
brug of oprit in de data kan zo'n fout opnieuw maken.

## Besluit

Er is één manier van terrein voor alle spelers (besluit eigenaar, 19-12: geen vlag, geen instelling, geen tweede modus). Het reliëf is het AHN-reliëf met een masker dat de wereldbouw in de tegels zet: vlak (0)
onder en tot 12 m naast elk kunstwerk en daarna met hooguit 5 % omhoog naar het volle reliëf (bruggen, viaducten, tunnels, opritten, spoorbruggen, alles met een
hoogteprofiel), in het water en tot 12 m langs de oever, rond perrons en overwegen, en zacht naar 0 naar een tegel zonder AHN-raster.
De naden tussen tegels worden gesloten (beide randcellen de hoogste). Daarover blijven de vlakke profielen (`z`) gelden: wat op de
vlakke wereld klopt (de onderdoorgangen, de brughoogtes, de vaarwegen), klopt ook op het standaardreliëf. Een wereld met dit masker
draagt `reliefMask: 1` in de globale META en het spel leest het altijd; een wereld zonder (oudere tegels, een bouw zonder AHN) is
vlak, als eigenschap van de data. De vlag `?terrain`, `?terrain=0`, `?perfoff=terrain`, de instelling Terreinreliëf en de
terreinprofielen `zt` (met hun oplosser) zijn verwijderd. Alleen de wereldbouw kent `GDE_RELIEF=0` (een vlakke testwereld voor perf A/B).
Bij Samen spelen vergelijkt de handshake de geladen wereld (een hash over de tegelhashes): een andere wereldbouw wordt geweigerd.

## Afgewezen

- **Een schakelaar per speler of per sessie (instelling, vlag, sessieregel bij Samen spelen).** Twee soorten land naast elkaar
  betekent twee paden om te testen, en spelers die samen een ander land zien; de eigenaar wil één terrein voor iedereen.

- **De terreinprofielen (`zt`) standaard aanzetten.** Elke brug, oprit en tunnel moet dan over het terrein opnieuw kloppen; de audit
  vond daar steeds nieuwe harde fouten (N355, de voegen op de stadsgrens) en de rijtest faalde vaker dan vlak.
- **Het reliëf alleen buiten de stad.** De terp van de binnenstad en de wierden in de dorpen zijn juist wat de eigenaar wil zien.
- **Het masker in het spel rekenen (per tegel bij het laden).** Kost per tegel ~11 ms in node (meer dan de 1 ms van het budget) en
  geeft een host en een gast met een andere versie een ander reliëf; in de tegel is het één keer gerekend en voor iedereen gelijk.

## Gevolgen

- Een dijk of wierde loopt vlak uit naar een kunstwerk of het water toe: een brug over een kanaal naast een dijk ligt op de vlakke
  hoogte en de dijk zakt er met hooguit 5 % naar af. Dat is minder echt dan `zt`, maar heeft geen sprong.
- De wereldbouw moet AHN hebben (`data/world/ahn`); zonder AHN (CI, web zonder data) is de wereld vlak, zonder fout.
- Wie het reliëf niet wil (perf, oudere hardware) heeft geen uitweg in het spel; het masker zelf kost in het spel niets (het zit al in de
  tegel), de kosten van het tekenen van het reliëf meet de perf-route met `GDE_RELIEF=0` als A/B.
- Een nieuwe soort kunstwerk zonder hoogteprofiel valt niet onder het masker: zet hem in `maskSegments`.
