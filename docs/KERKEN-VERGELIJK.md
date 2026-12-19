# Kerken van het spel vergeleken met foto's en straatbeelden (19-12)

Aanleiding (eigenaar, 19-12): "De kerken lijken ook nog niet goed." Opdracht: een steekproef van minstens 25 echte kerken in de provincie, model tegen beeld, de typenregels afstellen en vastleggen. Hulpmiddelen: `scripts/hero/kerken_lijst.mjs` (de 395 kerken van `game/landmarkkits.json` met type en maten), `scripts/hero/kerken_steekproef.mjs` (gespreide keuze, Mapillary en Commons-foto's met geotag, render vanuit dezelfde camera, alles buiten git), `scripts/hero/kerk_kijk.mjs` (vier hoeken van een kerk), `game/js/churchplan.js` (plan uit de BAG-omtrek), `scripts/hero_vergelijk_test.mjs`. Beelden: Mapillary-bijdragers (CC BY-SA 4.0) en Wikimedia Commons (alleen CC0, CC BY, CC BY-SA; handle en licentie staan in het logboek buiten git). Geen beelden in git of docs.

## Correctie van de telling

De tabel in `docs/LANDMARKS-PROVINCIE.md` noemde romaans 238, gotisch 110, klokkenstoel 41 en zaalkerk 6. De code zegt (`node scripts/hero/kerken_lijst.mjs`): **zaalkerk 238, gotisch 110, romaans 41, klokkenstoel 6** (395 kerken en kapellen). De doc was de fout. Wat een zaalkerk is bepaalt `churchType`: bouwjaar 1800 of later, of smalle spleetvensters; dat zijn veruit de meeste kerken omdat de meeste in de data een bouwjaar na 1800 of geen medeeuwse kenmerken hebben.

## De steekproef (27 kerken, 4 typen, over de hele provincie)

Gekozen per type met een gespreide keuze (de meest westelijke, dan steeds de verste van de gekozen; liefst met een naam) onder de kerken waarvoor Mapillary of Commons een beeld had. Noord tot zuid ca. 40 km, west tot oost ca. 65 km.

| Type | Aantal in het spel | Steekproef | Kerken (kitnummer, naam) |
| --- | --- | --- | --- |
| zaalkerk | 238 | 8 | 295 Eben Haezer, 514 Hervormde kerk, 412 Irenekerk, 149 GKV Onnen, 515 Waterstaatskerk, 335 Eben Haezer, 439 Hervormde Gemeente Ommelanden, 132 Goede Herderkerk |
| gotisch | 110 | 8 | 300 Hervormde Kerk, 505 Lourdesgrot, 442 Sint-Jozefkerk, 418 Grote Kerk, 357 Sebastiaankerk, 516 Magnuskerk, 102 Dorpskerk, 157 Kloosterkerk |
| romaans | 41 | 7 | 296 Opende, 509 Vriescheloo, 378 Nicolaaskerk, 374 Bartholomeuskerk, 492 Ursuskerk, 336 Petruskerk, 129 middeleeuwse kerk |
| klokkenstoel | 6 | 4 | 52 Kerkje van Oostum, 517 Bourtange, 419 Solwerd, 518 (zonder naam) |

Hoeveel beelden bruikbaar waren: de 27 kerken gaven samen 36 Mapillary-beelden en 38 Commons-foto's; **ongeveer de helft daarvan toonde de kerk niet of nauwelijks** (een erf, grafzerken, een boerderij, een kruising door bomen en heggen; dorpskerken staan op een wierde met een rij bomen). Echt vergelijkbaar waren ca. 12 kerken; de rest staat als "niet te beoordelen". Dat betekent dat de typenregels hieronder op ca. 12 kerken steunen, en daarom zijn ze voorzichtig gekozen: waar de beelden geen uitsluitsel gaven, geeft het plan uit de BAG-omtrek het antwoord (dat is data, geen oordeel).

## Wat het beeld liet zien en wat de generator nu doet

| Aspect | Wat de steekproef laat zien | Oud (voor 19-12) | Nu |
| --- | --- | --- | --- |
| Plan | Kerken zijn een samenstel van delen: schip, een smallere toren aan een eind, koor of dwarsbeuk, aanbouwen. De BAG-omtrek laat dat zien; het oude kit was een doos van de minimale omhullende rechthoek (Jaccard met de omtrek gemiddeld 0,79; 91 van 339 kerken boven 0,9) | een doos, de toren op 62% van de breedte, een halve cilinder als koor | **plan uit de omtrek**: gulzige maximale rechthoeken op een raster van 0,5 m (`rectsFromOutline`), elke met een eigen zadeldak langs de lange zijde; Jaccard gemiddeld 0,926 over alle 340 kerken, 252 boven 0,9; steekproef 0,939 (oud 0,791), 16 van 20 boven 0,9 |
| Toren | Een vierkante toren (3 tot 10 m) aan een eind van het plan; daken: ongeveer de helft tentdak (vierkante piramide), de andere helft zadeldak; katholieke neogotische kerken een slanke steenspits | de torenvorm per kerk geloot (hash) en altijd aan de westkant van de doos, ook als de omtrek daar geen toren had; torens tot 84 m op een kerk van 35 m | de toren staat waar de omtrek hem heeft (squarish aanhangsel: verhouding hooguit 1,5, kleinste zijde minstens 3,2 m, oppervlak hooguit 40% van het schip, aan een uiteinde); zadeldak of tentdak 50/50 per kerk (deterministisch); katholiek naald; de schachthoogte is begrensd door de breedte (spits 4,2 x, naald 4,5 x, zadel en tent 5,5 x de breedte); zonder toren op de omtrek een dakruiter op de nok |
| Schip en koor | Het schip is een zaal onder een zadeldak, het koor een smaller kooraanbouw of een drie- of veelzijdige apsis | schipbreedte uit de omhullende (bij kruiskerken te breed), koor een halve cilinder op een vast deel | schip = de grootste rechthoek; een apsis (rond of driezijdig) waar de omtrek aan het uiteinde smaller wordt (kleiner dan 70% van de breedte; 5 of meer omtrekpunten: rond, anders driezijdig) |
| Dakvorm en nokrichting | Zadeldaken langs het schip; bij koren en aanbouwen een lager dak; vaak een geknikt of driezijdig geschuind koordak | nok altijd langs x | nok langs de lange zijde van elk deel; lagere nok voor aanbouwen (85% van de dakrand, nooit boven het schip) |
| Dakkleur | Roodbruine pannen (de meeste middeleeuwse en negentiende-eeuwse kerken) of middengrijze leien; nooit zwart | leien 0x3e4449 (leest als zwart), pannen 0x8f3f2c | leien 0x5a6068, pannen 0x9a4a30 |
| Wand | Rode baksteen is de regel; ongeveer een op de vijf kerken is wit of crème gepleisterd (300, 129, het Witte Kerkje); tufsteen kwam in de steekproef niet voor | 25% willekeurig tufsteen (grijsbruin) | 16% wit gepleisterd, geen willekeurig tufsteen (de genoemde tufsteenkerken in de tabel blijven) |
| Steunberen | Dorpskerken uit de middeleeuwen hebben er geen (300, 492, 129); de katholieke neogotische kerken wel | 30% van de middeleeuwse kerken | 12%; katholieke kerken altijd |
| Vensters | Ronde of spitse bogen in de zijgevel, bij pleisterkerken met rode omlijsting; per travee een venster | per bouwjaar | ongewijzigd (alleen waar de beelden het toelieten is niets gevonden dat afweek) |
| Zuidportaal, grafzerken, lamp | Een kleine ingang in de zijgevel; grafzerken en bomen op het erf | detail van `provincekits.js` aan de vaste doos | het detail hangt nu aan het schip van het plan (`churchFrame`), met de apsis uitgezonderd |
| Omgeving (wierde) | Kerken staan op een wierde of op een kerkhof met bomen en een muur; vaak aan een dorpsstraat | wierde met grafzerken en bomen | ongewijzigd |
| Kapel zonder omtrek | | doos 24 x 10 | ongewijzigd (geen BAG-omtrek in het kit) |

### Per type

- **zaalkerk (238)**: negentiende- en twintigste-eeuwse kerken, vaak gepleisterd of baksteen met een dakruiter, de modernere met een losse klokkentoren. Foto 132 (Goede Herderkerk, 1938): baksteen met een brede toren met een kort puntdak, geen 84 m naald: de torenhoogte is nu begrensd door de breedte. Het type heeft de grootste spreiding in vorm (L-vormen, kruiskerken, aanbouwen): het plan uit de omtrek is hier het meest waard (gemiddelde Jaccard van het plan met de omtrek: zaalkerk 0,78 met de oude doos tegen 0,94 nu, 214 kerken; gotisch 0,81 tegen 0,94, 77 kerken; romaans 0,86 tegen 0,94, 27 kerken; klokkenstoel 0,92 tegen 0,96, 3 kerken).
- **gotisch (110)**: foto 300 (Hervormde Kerk, 1650): wit gepleisterd, rood pannendak, geen steunberen, ronde vensters met rode omlijsting, een dakruiter; model had baksteen, zwart dak, een rij steunberen en spitse vensters. Foto 418 (neogotisch, katholiek): een slanke steenspits en leien daken; model had een korte kegel in baksteenkleur. Foto 492: baksteen en een tentdak op de toren. De regels zijn aangepast (kleur, steunberen, naald, tentdak). **De naam van het type is misleidend**: `churchType` noemt elke kerk gotisch met spitse vensters of een steunbeer, wat veel dorpskerken met ronde vensters raakt; de typenaam blijft staan (opslagsleutels, tests), de vormen volgen nu de data.
- **romaans (41)**: foto 405 en 492: baksteen met siermetselwerk, een grote veelzijdige apsis met rondboogvensters en een steil kegeldak, een toren met zadeldak of tentdak. De apsis volgt nu de omtrek (rond of driezijdig) en de toren de omtrek.
- **klokkenstoel (6)**: foto 52 (Oostum): een gewone zaal met rondboogvensters en een pannendak; de losstaande klokkenstoel staat buiten beeld. Niet te beoordelen of de stoel op de plek staat.

## De afgestelde parameters

| Parameter | Waarde | Waar |
| --- | --- | --- |
| rasterstap en minimale oppervlakte van een rechthoek | 0,5 m en 10 m2 (maximaal 7 delen) | `churchplan.js` `rectsFromOutline` |
| minimale kleinste zijde van een deel | 2,5 m (een wanddikte of een stapje is geen gebouwdeel) | idem |
| bruikbaar plan | dekking van de omtrek minstens 0,8 | `landmarkkit.js` `churchParams` |
| toren | verhouding hooguit 1,5; kleinste zijde minstens 3,2 m; oppervlak hooguit 40% van het schip; aan een uiteinde | `rectsFromOutline` |
| apsis | uiteinde smaller dan 70% van het deel; 5 of meer omtrekpunten: rond (8 zijden), anders driezijdig (4) | `endShape` |
| tentdak of zadeldak | 50/50 per kerk uit de plek van de kerk (`hash`) | `churchFromRects` |
| torenhoogte | begrensd op 4,2 (spits), 4,5 (naald), 5,5 (zadel, tent), 6 (overig) keer de torenbreedte | `churchFromRects` |
| dakkleur | leien 0x5a6068, pannen 0x9a4a30 | \`ROOF\` |
| wit gepleisterd | 16% van de middeleeuwse kerken | `churchParams` |
| steunberen | 12% (middeleeuws), altijd bij katholiek neogotisch | `churchParams` |

## Wat de test vastlegt (`node scripts/hero_vergelijk_test.mjs`)

Steekproef van minstens 25, alle vier de typen, gespreid (meer dan 30 km tussen west en oost, meer dan 20 km tussen noord en zuid); elk model heeft eindige geometrie en een topniveau tussen 5 en 70 m; per type ligt de lengte/breedte van het schip binnen de band (zaalkerk 0,5 tot 5,5; gotisch en romaans 1,0 tot 6,5; klokkenstoel 1,0 tot 4,5); de Jaccard van het plan tegen de BAG-omtrek is voor elke steekproefkerk met een plan minstens 0,8, gemiddeld minstens 0,9, en voor alle kerken gemiddeld minstens 0,9; het model is deterministisch. Kits zijn geen gesloten massieven (de modelgatentest `node scripts/modelgaten_test.mjs` blijft groen: geen open zijkanten, niets zwevend).

## Niet gedaan, niet te beoordelen

- **3D BAG ontbreekt lokaal** (alleen de tegelindex staat in `data/cache/3dbag-province`): de hoogtes van schip en toren komen uit de OSM-hoogte (alleen bij een deel van de kerken) of uit de regels hierboven, niet uit de 3D BAG-dakdelen. Zodra de tegels er zijn kan `towerH` en de nokhoogte daaruit komen.
- Torens die even breed zijn als het schip (geen aanhangsel in de omtrek) krijgen geen toren; een deel van de kerken met zo'n toren verliest de toren. Dat is bewust data-gedreven, maar het is niet in beeld gecontroleerd.
- De dakhelling, de vensterverdeling per travee, de kleur van de baksteen (rood, bruin, geel) en de tracering zijn niet vastgesteld.
- De hero-kerken (Martinikerk, Der Aa-kerk, Sint-Jozefkathedraal, Martinitoren): zie `docs/HERO-VERGELIJK-19-12.md`.
- Alles is bekeken met een software-renderer (vlakke belichting, geen textuur): kleuren en dakhoeken moeten in Electron beoordeeld worden.
