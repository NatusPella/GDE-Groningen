# 0082 - Standaardreliëf: gemaskeerd AHN-reliëf met de vlakke hoogteprofielen

- **Status:** voorgesteld
- **Datum:** 2026-12-19
- **Spec:** wereld.md (hoogte); naslag docs/TERREIN-STANDAARD.md, scripts/world/reliefmask.mjs

## Context

Het AHN-reliëf (`?terrain`, #269) zat sinds oktober achter een vlag. Met de terreinprofielen (`zt`: elk weg- en spoorprofiel opnieuw
opgelost over het terrein) bleven er harde fouten over op de kunstwerken: een brug die met één stuk in het kanaal begint (N355 bij
-5664,-2739, 7,4 m sprong), een onderdoorgang die met de vlag te laag wordt, voegen tussen stad- en provincieprofielen. Elke nieuwe
brug of oprit in de data kan zo'n fout opnieuw maken.

## Besluit

Het standaardreliëf (`terrain: 'auto'`, zonder vlag) is het AHN-reliëf met een masker dat de wereldbouw in de tegels zet: vlak (0)
onder en tot 12 m naast elk kunstwerk en daarna met hooguit 5 % omhoog naar het volle reliëf (bruggen, viaducten, tunnels, opritten, spoorbruggen, alles met een
hoogteprofiel), in het water en tot 12 m langs de oever, rond perrons en overwegen, en zacht naar 0 naar een tegel zonder AHN-raster.
De naden tussen tegels worden gesloten (beide randcellen de hoogste). Daarover blijven de vlakke profielen (`z`) gelden: wat op de
vlakke wereld klopt (de onderdoorgangen, de brughoogtes, de vaarwegen), klopt ook op het standaardreliëf. Een wereld met dit masker
draagt `reliefMask: 1` in de globale META; een oudere wereld blijft vlak. `?terrain` blijft de oude stand met `zt` (voor onderzoek),
`?terrain=0`, `?perfoff=terrain` en Instellingen > Beeld > Terreinreliëf zetten het uit.

## Afgewezen

- **De terreinprofielen (`zt`) standaard aanzetten.** Elke brug, oprit en tunnel moet dan over het terrein opnieuw kloppen; de audit
  vond daar steeds nieuwe harde fouten (N355, de voegen op de stadsgrens) en de rijtest faalde vaker dan vlak.
- **Het reliëf alleen buiten de stad.** De terp van de binnenstad en de wierden in de dorpen zijn juist wat de eigenaar wil zien.
- **Het masker in het spel rekenen (per tegel bij het laden).** Kost per tegel ~11 ms in node (meer dan de 1 ms van het budget) en
  geeft een host en een gast met een andere versie een ander reliëf; in de tegel is het één keer gerekend en voor iedereen gelijk.

## Gevolgen

- Een dijk of wierde loopt vlak uit naar een kunstwerk of het water toe: een brug over een kanaal naast een dijk ligt op de vlakke
  hoogte en de dijk zakt er met hooguit 5 % naar af. Dat is minder echt dan `zt`, maar heeft geen sprong.
- De wereldbouw moet AHN hebben (`data/world/ahn`); zonder AHN (CI, web zonder data) blijft de wereld vlak, zoals nu.
- Een nieuwe soort kunstwerk zonder hoogteprofiel valt niet onder het masker: zet hem in `maskSegments`.
