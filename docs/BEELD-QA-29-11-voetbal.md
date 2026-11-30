# Beeldcontrole voetbal, 29-11

Opdracht van de eigenaar: test en repareer alles wat via screenshots te zien is. Dit is de groep voetbal. Alles is in het echte spel bekeken (Electron met een wegwerpprofiel, de wereld van een eerdere build met de `game/`-map van deze branch erbovenop, 1920x1080, en 844x390, 667x375 en 390x844 met aanraakknoppen). De scènes staan in `scripts/ui/voetbal_qa_scenes.js` (draaien met `scripts/ui_shots.mjs --scenes=... --only=start,vrij,spelers,tenue,doelpunt,euroborg,cams,vuurwerk,nachtbinnen,train,penalty`). Twee kleine debughaken in `voetbal.js` (`window.__voetbal.sim()`, `.plek()` en `window.__vbQaCam`) laten een scène de bal of de camera zetten; ze doen niets zonder scène.

Bewijsbeelden: `docs/beeld-29-11/qa-voetbal/` (14 JPEG's, elk een blad van 2 of 4 beelden).

## Per onderdeel

| # | Onderdeel | Bekeken | Wat ik zag | Gerepareerd |
|---|-----------|---------|-----------|-------------|
| 1 | Startflow desktop | ja (01, 02) | Wedstrijdkaart, Aanpassen, een keuzescherm, uitleg, opstelling, 3, 2, 1 en Aftrap! zijn leesbaar, niets overlapt, niets loopt buiten het scherm. | niets nodig |
| 1 | Startflow telefoon staand (390x844) | ja (04) | Kaart, Aanpassen en uitleg passen; het aftellen en het bord zijn smal maar leesbaar. | niets nodig |
| 1 | Startflow telefoon liggend (844x390, 667x375) | ja (03) | Voor: de kaart was 484 px hoog op 390 px, Uitleg en Terug stonden onder het scherm en de rand lag onder de aanraakknoppen (Tackle, Wissel). | Ja: de kaart is smaller, de vier knoppen staan weer naast elkaar en passen; Aanpassen past op 391 van 390 px. |
| 2 | Stadion leeg, wedstrijddag, golf | ja (05) | Het stadion is van buiten een dak; van binnen vol op wedstrijddag met scorebord (De Noorderlichters, aftrap 18.00 uur), golf en rookbommen. Het publiek vult de onderste rijen eerst (het plafond van 5000 figuren, bedoeld). | niets nodig |
| 2 | Nacht en lichtmasten | ja (06) | Voor: bij een avondwedstrijd was het veld bijna zwart, spelers amper te zien. | Ja: een hemisfeerlicht per lichtmasten (`stadion-vloedlicht`, alleen aan bij een avondwedstrijd), veld en publiek zijn goed leesbaar, de masten en het scorebord (0-0) lichten op. |
| 2 | Vuurwerk bij doelpunt | gedeeltelijk (13) | De rookbommen (groen en wit) zijn te zien. De vonken zitten achter de noordtribune boven het dak en zijn vanuit het veld nauwelijks te zien. | niet aangepast: beoordeel buiten het stadion |
| 3 | Tammo en Tessa in tenue | ja (09) | Voor: in een vrij spel droeg Tammo een grijs shirt tussen de groene teamgenoten (de neutrale straatset). Rugnummers heeft alleen de carrière. | Ja: zonder carrière draagt hij de teamkleuren; groen shirt, witte broek. |
| 3 | Keeper, scheids, teams, bal, veld | ja (10) | Keeper (geel, zwarte broek) en scheidsrechter (zwart) zijn goed te onderscheiden; twee teams (groen tegen blauw of paars) ook. Net, vlaggen, banken, tafel en lijnen zijn in orde. | niets nodig |
| 4 | Animaties: sprint, schot, tackle, jubel | gedeeltelijk (11, 08) | Sprint, schot laden, schot en tackle zijn als houding herkenbaar. De jubel van de maker is op één stilstaand beeld niet te beoordelen. | niets nodig |
| 5 | Camera's tv, wijd, pro, hoog; doelpuntcamera, herhaling | ja (07, 08) | Alle vier de standen werken met toets 3, ook bij 11 tegen 11. De doelpuntcamera staat in het net met het label Doelpunt!. | niets nodig |
| 6 | Scoreoverlay en Doelpunt!-banner | ja (08) | Het bord toont "Doelpunt! Stadjers 1-0 (Grietje)", de stand loopt mee en het label hangt in het net. Voor: het label Herhaling lag over de klok rechtsboven. | Ja: het label staat onder de klok, het geld en het wapen (gemeten: geen overlap meer). |
| 7 | Trainingsmenu | ja (12) | Leesbaar, vijf focussen en de knop Train. | niets nodig |
| 7 | Trainingsoefening pass-parcours | ja (14) | Voor: alleen de drie verste hoepels waren te zien, de eerste drie waren in het gras gezakt. | Ja: de hoepels zijn 0,24 m hoog gezet en dikker: alle zes zichtbaar. |
| 7 | Penalty | ja (12) | Richten, schieten, uitslag en medaillekaart zijn leesbaar. | niets nodig |

## Is het visueel veel beter?

Ja, op de scherpe punten van een wedstrijd: de kaarten, het aftellen, de camera's, het net en het publiek in het stadion zien er goed uit en lezen vlot. De drie grootste fouten waren het donkere veld bij een avondwedstrijd, de grijze teamgenoot en de afgeknipte startkaart op een telefoon; die zijn gerepareerd.

## Nog niet goed of niet te testen

- Vuurwerk: de vonken zijn vanuit het veld bijna onzichtbaar (ze liggen boven het dak van de noordtribune). Niet aangepast; een speler ziet rookbommen en het publiek.
- Rugnummers: een vrij spel kent geen nummers (alleen de carrière heeft een clubtenue met nummer); de rugnummers in een carrièrewedstrijd zijn niet bekeken.
- Jubel: één stilstaand beeld is te weinig om de animatie te beoordelen; niet gezien als beweging.
- Geen geluid, geen fps en geen Samen-spelen-sessie getest; geen controller getest.
- De avondverlichting is op een vast niveau gezet (2,2); fijnere afstemming op het weer is niet bekeken.
- Raakvlakken met andere agents: `game/js/voetbal.js`, `arenacrowd3d.js`, `voetbaltv.css`, `footballkickoff.css`, `voetbaltraining3d.js`.
