# G5 (wereld): de wereldpunten uit open-punten 10-12, sectie 3

Branch `fase4-wereld3`, vanaf origin/main 667147f8d. Hoort bij #1460. Alle metingen op de wereld van `fase4-gateproef`
(`GDE_PREBUILT_WORLD`, 10-12) met `GDE_PROVINCE_SRC=data/cache/province`. Geen fix raakt de tegels: pijlers, wandelposten en
kamers worden in het spel zelf gezet, dus een nieuwe `--world` is niet nodig; voor en na is gemeten op dezelfde tegels.

| punt | oorzaak | fix | audit of test | voor | na | commit |
|---|---|---|---|---|---|---|
| Viaductdek zonder pijlers bij (-444, -2062) | Het spoor kruist de Plataanlaan (twee rijbanen en een parallelweg, samen ~45 m schuin onder het dek). `railway3d.js deckPiers` zette alleen om de 15 m een pijler en sloeg elke plek op een weg over; de laatste pijler voor de weg kon tot 15 m eerder staan, dus 63 m dek zonder steun. | `railvalley.js pierSpots` (puur): om de 15 m, niet op een weg, en een landhoofdpijler op het laatste vrije punt voor en het eerste vrije punt na een weg. `railway3d` en `viaduct_doorloop_audit` gebruiken dezelfde regel. | `viaduct_doorloop_audit` (meet nu de pijlers zoals het spel ze zet), `viaduct_doorloop_test` (28, waarvan 6 nieuw: een synthetisch dek over een weg en "geen dek zonder pijlers" op de echte kaart) | 1 dek zonder pijlers (63 m) | 0 (grootste overspanning ~55 m: de weg zelf) | 5cb76df55 |
| Kruising Hoendiep/Kerkstraat/Zuiderweg in Hoogkerk deels in het water | Niet in de tegels: de rijbaan ligt overal minstens 3 m van het water van het Hoendiep, ook met de vaarnet-waterstukken. Wat F3r zag, was een fatbike van de colonne die 3 m naast de weg reed, in de binnenbocht van oost naar de brug: daar ligt het water 3 tot 5 m van de rijbaan. Alleen de stoep van de Hoendiep-weg oost raakt het water; `roadsurface.js` laat een stoep aan de kade voor het water stoppen. | geen wijziging aan de wereld nodig | nieuw `scripts/world/kruising_water_audit.mjs`: elke kruising op maaiveld in de hele provincie, met de vaarnet-waterstukken; `--at=x,y` voor één plek, `--max=N` als poort | Hoogkerk droog | Hoogkerk droog; provincie: 26 van 103.323 kruisingen met water in het kruisingsvlak (open, zie onder) | 195e7e26d |
| Weg door een pand (#1178) | Ronde 4 vond nog één route (46,7 m) waar de wegdata zelf door een pand liep. | al in main (clearLead, trimPathStart, passages) | `route_gebouw_audit --n=120` op de stad | 1 route, 46,7 m | 0 routes, 0 segmenten, 0 m (planner en strook) | geen nieuwe |
| Taxi door een gebouw (#1020, hertest) | | al in main (f09521540) | `taxirit_wereld_audit --paren=400` | 19 van 400 | 1 van 400: twee punten van de rechterbaan van de rit-spline in de hoek van een bouwmarkt bij (1624, 347); daar ligt geen weg in het pand (de rit snijdt de bocht), dus geen wereldfout | geen nieuwe |
| Grasnaad bij het Kerkplein in Uithuizen | Was de terp van de Jacobikerk over het plein (S9c, `settleWierdes`, gedekt door `laadtijd_test`). | al in main | | | | S9c |
| Wandelposten "approximate" | De vijf stempelposten van de wandeling Winsum waren gokken: het station lag 370 m van het spoor, de molen 800 m van een molen, het bankje 200 m van elke weg. | De posten staan op de tegels: Station Winsum, molen De Vriendschap, kade van het Winsumerdiep, De Ploeg aan het water, Jeneverbrug (2,1 km; minigames3_test eist 2 tot 8 km). | nieuw `scripts/wandelposten_test.mjs` (24): droog of op een brugdek, niet in een pand, op een pad of straat, elk bij wat hij heet | 3 van 5 posten ver van hun plek | 24/24 | 4e4b65881 |
| Auto van een opgepakte ruziemaker | `roadrage.js releaseCar(f, false)` zet de auto zonder weg: de verkeers-AI rijdt hem niet weg en er zit niemand in. | geen wijziging nodig | `roadrage_test` (28, 2 nieuw: 30 s verkeers-AI, geen bestuurder) | niet getoetst | getoetst | f45c3f664 |
| Kamers op het raster, effect op wereldschaal (F3t) | | | nieuw `scripts/world/kamer_raster_meting.mjs` | | 376 wegpunten in stad en Ommeland: 80,1% past met de oude toets, 78,7% met het raster; alle 80 die niet passen vinden een plek (mediaan 6 m, max 32 m). Inpakken (woonkamer) past. | a57dd1656 |
| Z-fighting (`zfight_audit`, #917) | | niet gefixt | `zfight_audit --r=450` gedraaid (2,5 min) | | flush 947 m2, vooral landmarks (kerkdaken waar de LOD-kap en de leien samen geteld worden, de Sint-Jozefkathedraal, de Stadsschouwburg); bleed 7,8 m2 (landmark tegen raam bij (-108, -46)) | |

## Niet gedaan

- **Kruisingen in het water elders** (26, o.a. Mentaweg/Meedenerweg (-6872, -9479), Rijksweg (2929, -1047), Jonkersvaart (-14879, 9745)). Een auto zinkt er niet (`vehicle.js overOpenWater`: water over een rijbaan is een talud), maar de rand ligt in beeld in het water. De fix hoort in de tegelbouw (het water bij een kruising op maaiveld terugknippen tot de rijbaan); daar is nog geen polygoonknip voor. De audit staat klaar als poort.
- **Heli op 60 m: kaal platteland en een rechte naad in het gras** (Essen, (2465, 4390)). Essen ligt buiten de stadstegels; de naad valt vermoedelijk samen met een perceelrand of de overgang van `countryfield` (stroken van 240 m met een eigen tint). Zonder beeld niet vast te stellen.
- **Verre gebouwen als grijze blokken in de mist.** De verre laag (`farlod.js`, `buildingLodStyle`) neemt de gevelkleur van het pand zelf; platte daken zijn grijs (0x68686a) en de mist maakt alles op afstand lichter. Een fix (kleur, dak of mist) vraagt een beeldvergelijking.
- **Hertests in Electron:** #917 en #1076 in beweging, vallen door de wereld (auto, fiets, heli), #1444 (kale vlakte na een arrestatie).
- **Woningen, hofwinkelkraam en de BOA-, zaal-, kermis-, brug- en strandmomenten** in de wereld: dat zijn nieuwe functies (M-L), geen fouten in de wereldbouw.

## In beeld (Electron, één slot, 11-12)

`na-spoordek-plataanlaan-pijlers.jpg`: het spoordek over de Plataanlaan van onderaf (`scripts/qa/brug_beeld.mjs` op de gestagede
wereld van gateproef met deze branch): de rijbanen vrij, pijlers direct naast de weg. Een voor-beeld is niet gemaakt (slotgebrek);
de voor-stand is de audit (63 m zonder pijlerplek).
