# Hertest-stand 21-12 (#1595, #1668)

Gegenereerd door `node scripts/hertest_stand.mjs` uit gh-uitvoer, `git log --all`, de tests in `scripts/` en de beeldscenes. Niets gesloten, heropend of gemeld; geen issue gemaakt; **niets in beeld bekeken**.
Dekking is een grove sorteerder: een test of commit die het nummer noemt bewijst niet dat het in het spel klopt. De eigenaar of een beeldrun heeft het laatste woord.

## Dekking per klasse

| Klasse | Betekenis | Gesloten bugs met hertest |
|---|---|---|
| test | een `scripts/**/*_test.mjs` noemt het nummer | 303 |
| beeld | een beeldscene of beelddoc noemt het nummer | 0 |
| fix | een commit met Closes/Fixes, geen test | 14 |
| genoemd | alleen een Refs-commit | 42 |
| niets | geen test, scene of commit | 16 |
| totaal | gesloten bugs met label hertest (nog 7 open hertest-issues) | 375 |

Beeldscenes noemen zelden een issuenummer: de klasse "beeld" onderschat wat het beeld dekt, en "test" gaat voor "beeld". Een test die een issue noemt dekt een checklistpunt daarin niet zeker; bij de punten betekent "gedekt" dus alleen dat het issue een test heeft.

Eerst nakijken: klasse "niets" en "genoemd" (hieronder volledig), dan "fix" met soort "beeld nodig". "test" en "beeld" zijn de laagste prioriteit.

## Niets en alleen genoemd

| # | Titel | Soort |
|---|---|---|
| #1186 | Verhaal > Personages: kopje ontbreekt, lege tabstrip, lap tekst (eigenaar-screenshot) | logica |
| #1177 | Kaart: te veel restaurants op zoom 6 in het centrum (declutter per zoom) | beeld nodig |
| #550 | Hoogkerk: te weinig bebouwing (OSM/3BAG-bron ontbreekt) | logica |
| #549 | Kaart: pins en labels overlappen in de binnenstad en "0 van 5" valt over de iconen | beeld nodig |
| #548 | Mobiel: plaatsnaamlabel en week-/berichtkaart over elkaar; 'Draai je toestel' dekt melding | beeld nodig |
| #546 | Cutscenes M02/M18: arm in de gevel, leeg raam en los blauw buisje | logica |
| #545 | Losse zwarte ring (fietswiel) zweeft op de klinkers op de Grote Markt | beeld nodig |
| #544 | Perron van station en Sauwerd 's nachts: egaal vlak zonder textuur | beeld nodig |
| #543 | Garage-draaischijf: wielen en schermen van Escapade en trekker als egale rode blokken | logica |
| #542 | Mobiel landschap: actieknoppen RENNEN/VUUR/HEF/REM over de minimap | logica |
| #541 | Mobiel landschap (800x360): camera onder maaiveld en in de bebouwing | beeld nodig |
| #538 | Waypoint bij het vliegveld staat op het veld in plaats van bij de ingang (uit playtest 27- | logica |
| #536 | "Knielen" komt als opdracht langs zonder uitleg (uit playtest 27-10) | logica |
| #535 | Bussen hobbelen over de weg in plaats van te rollen (uit playtest 27-10) | logica |
| #534 | Pop-in van de wereld in de verte (LOD/streaming, uit playtest 27-10) | logica |
| #472 | PERF-METING: de samenvatting spreekt de eigen vervolgen tegen | logica |
| #1235 | winkel-voertuigen: detailpaneel onderaan afgesneden (UI-kritiek) | logica |
| #1232 | winkel-voertuigen: namen en omschrijvingen afgekapt, op 720p niet te lezen (UI-kritiek) | logica |
| #1120 | Start en HUD: naam zonder akkoord, logo vrij, focus, geen 'Stap n van m', leesbare hints | beeld nodig |
| #1088 | Kaart: eerste-keer-uitleg een zootje, en Reis erheen hoort in een popup | beeld nodig |
| #1084 | Soms witte ruis in het spel (melding eigenaar 21-11) | logica |
| #1082 | Reviewfixes 0.65 | logica |
| #1029 | Derde persoon in de trekker: scherm vol cabine, geen zicht op bestuurder en weg | beeld nodig |
| #1027 | Fatbikes ontwijken: de voorgestelde route loopt langs de fatbike-baan | logica |
| #1025 | Duivenspotmissie: doelen in de wereld | logica |
| #1019 | Taxi als reisoptie verschijnt soms wel en soms niet (playtest 0.64.0) | logica |
| #892 | Garage: teksthiërarchie rechtsonder en voertuigen overlappen de besturinghints | beeld nodig |
| #828 | Mobiel landschap: voertuignaam onder Instappen en wapentekst 10 px | logica |
| #826 | Mobiel: aanraakknoppen <44 px, HUD-overlap en tekst onder 12 px (punten 38/48) | beeld nodig |
| #798 | Restgevallen bugronde #748-#796: #781 enum-waarde, #784 slotwissel, #779 kick-race en late | logica |
| #747 | Werelddata: vijf service-passages en vier ringwand-hits in de verse provinciebouw | logica |
| #740 | M20.5 en M21.3 missen de klomp met briefje en de Escapade | logica |
| #702 | Verhaal- en stemdocumentatie: midden-/laagpunten uit de documentatie-review | logica |
| #700 | Wereld- en systeemdocumentatie: midden-/laagpunten uit de documentatie-review | logica |
| #699 | Root- en procesdocumentatie: midden-/laagpunten uit de documentatie-review | logica |
| #695 | ONTWIKKELEN.md beschrijft een releaseproces dat niet meer bestaat | logica |
| #694 | Verhaalcanon loopt achter: KALENDER, 00-OVERZICHT en M06-samenvatting | beeld nodig |
| #693 | Samen spelen-docs: spelershandleiding, Meedoen-default en rollen lopen achter | logica |
| #691 | Juridische antwoorden (IARC, leeftijd, privacy) lopen achter op de altijd-online sessie | logica |
| #690 | README: 'de desktopapp gebruikt geen internet' klopt niet met Samen spelen en live bussen | logica |
| #580 | Alleen spelen: 'Meedoen' uitzetten meldt een besloten sessie met kamercode die niet bestaa | logica |
| #575 | Dependabot: drie open security-alerts en vier openstaande PR's afhandelen | logica |
| #574 | Electron 45 vraagt electron-builder >= 26.18.1 (Windows-WER-helper); de open PR gaat naar  | logica |
| #573 | linux-release.yml mist de arm64-input: --arm64 faalt en Linux-ARM64 is onbereikbaar | logica |
| #547 | HUD in de auto: cabine van de Knakker mist voor- en zijruiten | beeld nodig |
| #540 | Camera raakt los van grote voertuigen (trekker, bus) of zit erin | beeld nodig |
| #539 | Groene doorschijnende plaat bij garage Knalpot (marker/triggervolume als vlak getekend) | logica |
| #533 | Onzichtbare muren en de sluis waar je door de grond zakt (uit playtest 27-10) | beeld nodig |
| #517 | Garage: een wrakke auto komt gratis heel terug (en een betaalde reparatie kan terugspringe | logica |
| #507 | Werelddata: ontbrekende tegels tussen Peize/Altena en de provincie (3,1 km omweg) | logica |
| #506 | Landspoor wordt in de stad dubbel getekend: 150 van 1428 sporen liggen op de stadse track | logica |
| #504 | Kartstart: camera zit in het startbord en de prestatiekaart valt over de toetshulp | beeld nodig |
| #490 | Tessa's stemprofiel in tts_cast.mjs zegt 'Groningse vrouw' | logica |
| #489 | Kiezelweek heet op vier plekken nog KEI-week (een echt evenement) | logica |
| #480 | Menudocumentatie klopt niet meer na #430/#434 | logica |
| #475 | personages.md is vóór de verhaalherschrijving blijven staan | logica |
| #474 | Docs: loopbaan, boerderij en vliegschool lopen achter op de code | logica |
| #471 | Gast: de boerderij groeit wél mee, de docs zeggen van niet | logica |

## Fix zonder test

| # | Titel | Soort |
|---|---|---|
| #788 | Voetganger-template-LRU: refcount wordt alleen door voetgangers teruggegeven (lek bij ande | beeld nodig |
| #787 | Voertuig-geoCache (LRU): geëvicteerde bodygeometrie wordt nooit gedisposed (GPU-lek) | logica |
| #782 | Joingate/serverlijst: klokverschil > 2 min blokkeert aansluiten via lijst en join | logica |
| #775 | TTS-scripts: dode helpers en impliciete 24 kHz-sample-rate in kostenberekening | logica |
| #773 | CHANGELOG: TTS-regel staat onder [0.58.0] terwijl de commits na de tag zijn | logica |
| #767 | Verhaaltest-retry's maskeren einde-vanzelf: kartbaan/skatepark met dubbele finish, pitch&p | logica |
| #766 | Skûtsje-sprint: vaste startkade zonder runtime-guard; een verschoven wereldbouw laat je in | logica |
| #763 | TileStore: decoder-worker herstart eindeloos en een ontbrekend pack laat wachters voorgoed | logica |
| #753 | Weggeometrie-worker staat uit in de sparse wereld: alle 18.454 wegen worden op de hoofdthr | logica |
| #751 | Eerste-startvraag Samen spelen heeft geen time-out of escape: boot kan op 100% blijven sta | logica |
| #513 | road_route_test: één weg van de 2621 (12961 bij 3714,-1418) begint de route 133 m van de a | logica |
| #511 | build_province los gedraaid hangt zonder foutmelding in cityCoverOf (koude stadscache) | logica |
| #505 | Ondertitel herhaalt de naam die de naamkaart al noemt | beeld nodig |
| #483 | Release: Android-versienaam blijft 0.35.0-android-test en de SHA-256-belofte klopt niet | logica |

## Gedekt door een test

#1459, #1426, #1403, #1350, #1349, #1343, #1331, #1297, #1292, #1287, #1276, #1273, #1271, #1269, #1264, #1263, #1261, #1257, #1256, #1255, #1248, #1247, #1245, #1244, #1239, #1234, #1220, #1215, #1214, #1212, #1211, #1209, #1205, #1204, #1201, #1198, #1197, #1196, #1195, #1194, #1193, #1190, #1188, #1187, #1178, #1094, #1092, #1077, #1076, #1069, #1065, #1057, #1053, #1052, #1049, #1046, #1040, #1039, #1036, #1032, #1030, #1022, #1021, #1020, #1018, #1016, #1015, #1008, #1007, #986, #983, #977, #975, #971, #970, #969, #968, #967, #965, #964, #961, #960, #958, #954, #953, #951, #949, #948, #947, #945, #942, #941, #940, #939, #938, #937, #936, #935, #934, #933, #932, #930, #928, #927, #924, #923, #921, #920, #919, #918, #916, #914, #912, #894, #893, #891, #890, #889, #888, #887, #886, #885, #884, #883, #882, #881, #880, #878, #877, #876, #875, #874, #873, #872, #871, #870, #869, #868, #867, #866, #865, #864, #863, #862, #861, #860, #859, #858, #857, #856, #855, #854, #853, #852, #851, #850, #849, #847, #823, #822, #810, #808, #805, #801, #797, #796, #795, #794, #793, #792, #791, #790, #789, #786, #785, #784, #783, #781, #780, #779, #778, #777, #776, #774, #772, #771, #770, #769, #768, #765, #764, #762, #761, #760, #759, #758, #757, #756, #755, #754, #752, #750, #749, #748, #745, #743, #741, #739, #738, #737, #733, #732, #731, #730, #729, #726, #725, #719, #718, #715, #714, #713, #711, #710, #703, #701, #696, #682, #660, #658, #655, #652, #651, #650, #649, #647, #646, #644, #635, #629, #628, #627, #626, #625, #624, #606, #593, #592, #591, #590, #588, #587, #586, #585, #584, #583, #582, #579, #578, #576, #572, #571, #570, #569, #568, #567, #566, #565, #564, #563, #562, #561, #560, #559, #558, #557, #556, #555, #553, #520, #515, #512, #510, #509, #508, #503, #502, #501, #496, #495, #494, #491, #488, #484, #478, #477, #476, #473, #469, #465, #463, #461, #437

## Gedekt door een beeldscene

-

## Niet afgevinkte checklistpunten in gesloten issues (1960 punten in 307 issues)

Gedekt door test of beeld: 1753. Met een fix-commit: 34. Alleen genoemd: 148. Niets: 25.

De 30 issues met de meeste open punten zonder test of fix:

| # | Titel | Punten | Klasse |
|---|---|---|---|
| #83 | Publiceren: checklist afronden | 18 | genoemd |
| #1364 | Personagebijbel: alle personagebladen als enige bron | 13 | genoemd |
| #1358 | Verhaalbijbel 28-11 afronden en akkoord (deel 1 tot 3) | 13 | niets |
| #1489 | Kwaliteitsronde 0.70 – G24: bugs missies en plekken | 12 | niets |
| #270 | Beeldcontrole en restpunten van landmarks, steden, randen en treinen | 11 | genoemd |
| #271 | Beeldcontrole levenslaag: dieren, bijbanen, evenementen, politie, watersport, tu | 10 | genoemd |
| #1394 | WP-issues #1125 tot #1170 bijwerken: aktes vervangen door stappen | 9 | genoemd |
| #273 | Ingesproken speltekst: besluiten over laten staan of opnieuw inspreken (uit de t | 8 | genoemd |
| #1649 | Geluid: een gesprek is verstaanbaar boven de radio en binnen klinkt als binnen | 6 | genoemd |
| #702 | Verhaal- en stemdocumentatie: midden-/laagpunten uit de documentatie-review | 6 | genoemd |
| #1662 | Wereld: één palet, ook aan de randen (gazon, tint(), borden, opschriften, naviga | 5 | genoemd |
| #1501 | Kwaliteitsronde 0.70 – G49: verzamelen, fiets en snelreizen | 5 | genoemd |
| #1491 | Kwaliteitsronde 0.70 – G30: luisterpagina voor de eigenaar (al het nieuwe geluid | 5 | genoemd |
| #1488 | Kwaliteitsronde 0.70 – G20: straatsnede alleen in de verre grond als een kamer m | 5 | genoemd |
| #827 | Input-latentie: p50 35 ms / p95 85 ms gemeten; budget en verbetering (punt 34) | 5 | genoemd |
| #826 | Mobiel: aanraakknoppen <44 px, HUD-overlap en tekst onder 12 px (punten 38/48) | 5 | genoemd |
| #828 | Mobiel landschap: voertuignaam onder Instappen en wapentekst 10 px | 4 | genoemd |
| #700 | Wereld- en systeemdocumentatie: midden-/laagpunten uit de documentatie-review | 4 | genoemd |
| #695 | ONTWIKKELEN.md beschrijft een releaseproces dat niet meer bestaat | 4 | genoemd |
| #694 | Verhaalcanon loopt achter: KALENDER, 00-OVERZICHT en M06-samenvatting | 4 | genoemd |
| #693 | Samen spelen-docs: spelershandleiding, Meedoen-default en rollen lopen achter | 4 | genoemd |
| #691 | Juridische antwoorden (IARC, leeftijd, privacy) lopen achter op de altijd-online | 4 | genoemd |
| #618 | Ringrace-HUD: een rood bord zonder icoon | 4 | genoemd |
| #699 | Root- en procesdocumentatie: midden-/laagpunten uit de documentatie-review | 3 | genoemd |
| #698 | Besluit: UMCG en 'House of Groningen' in speltekst (constitutie 2) | 3 | genoemd |
| #690 | README: 'de desktopapp gebruikt geen internet' klopt niet met Samen spelen en li | 3 | genoemd |
