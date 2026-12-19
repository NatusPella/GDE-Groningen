# Voorbeeldpakket: het nieuwe werk om te bekijken (#1460)

Dit pakket is voor wie het nieuwe werk van de v077-branches wil zien en er feedback op wil geven, zonder de repo, een build of Electron.

**Hoe te openen:** dubbelklik `index.html` (of sleep het naar Chrome of Edge). Elke pagina werkt zelfstandig: de gegevens zitten erin.
Alleen de 3D-pagina's (voertuigen, hero-landmarks, provincielandmarks, kunstwerken) laden three.js van `cdn.jsdelivr.net`
en hebben dus internet nodig. Gebruik Chrome of Edge: daar delen de pagina's één opslag, zodat "Alle feedback" op de index alles ziet.

**Feedback geven:** bij elk onderdeel kies je Goed, Aanpassen of Weg en schrijf je desgewenst een opmerking. Bovenaan elke pagina staat
"Kopieer mijn feedback" (platte tekst: pagina, onderdeel, keuze, opmerking). Op de index staat "Alle feedback kopiëren" voor alle pagina's
samen. De feedback blijft alleen in je eigen browser, onder de sleutel `gde-voorbeeld-feedback`; spelsleutels worden niet gelezen.

**Dit is een voorbeeld, niet het echte spel:** licht, afstand en beweging beoordelen we in Electron.

| Pagina | Wat | Bron |
|---|---|---|
| kaart.html | de nieuwe kaart: vijf zoomniveaus, mist, veertien activiteitentypen op vijf plekken | v077-k-kaart |
| borden.html | verkeersborden, wegwijzers, portaalborden met flitsers, lettertype-controle | v077-g-borden |
| voertuigen.html | de catalogusmodellen, draaibaar, met driehoekenaantallen | v077-x-voertuigen |
| landmarks.html | de hero-landmarks op heroniveau en massaniveau | v077-x-landmarks1 |
| provincielandmarks.html | kerken, molens, borgen, boerderijen en meer, draaibaar | v077-x-landmarks2 |
| kleding.html | patroonkaarten van de outfits (de 3D-kleding staat op `../kleding-3d.html`) | v077-x-kleding3d |
| gebouwen.html | kleurplaat per tijdperk, dakkleur per wijk, gevelkleurkaart | v077-g-realisme, v077-x-gevelkleur |
| kunst.html | de top 100 kunstwerken, draaibaar | v077-x-kunst |
| interieur.html | plattegronden van de interieurs | v077-g-interieur |
| wereld.html | naslag en cijfers voor grond, bomen en wegen (nog geen beeld) | v077-g-grond, v077-g-bomen, v077-g-wegen |

## Opnieuw bouwen

```text
node scripts/voorbeeld/bouw_pakket.mjs [--alleen=kaart,borden] [--scratch=<map>] [--uit=<map>]
node scripts/voorbeeld_pakket_test.mjs [--diep]
```

De branches worden niet gemerged: elke branch wordt met `git archive` in een scratchmap uitgepakt (standaard de tijdelijke map van het
systeem) en draait daar zijn eigen generatoren. De branches moeten lokaal bestaan. De bouw is deterministisch voor dezelfde branchstanden.
Aan de pagina's is niets handmatig gedaan.
