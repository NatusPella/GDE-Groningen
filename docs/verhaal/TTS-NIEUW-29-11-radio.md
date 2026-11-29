# Nieuwe radioregels voor stem (29-11): nieuws per zender en reclamespots (#1411)

Door de bouw genoteerd, niet ingesproken: er is geen audio gegenereerd. De regels staan in `game/js/radionewsdata.js` (nieuws per zenderprofiel, plus het nieuws over wat de speler deed) en `game/js/radiospotsdata.js` (reclamespots voor bedrijven uit de wereld). De planner is `game/js/radioflow.js`; de test is `scripts/radioflow_test.mjs`. Zonder opname toont de radio de regel als ondertitel met een zacht gemurmel en, bij een spot, de openings- en slotjingle: nooit stilte of een fout.

**Invoer voor de coördinator:** `scripts/tts_radio_nieuw_29_11.json` (zelfde vorm als `scripts/tts_sidejobs.json`: file, speaker, cast, text, tag, voice, who, lang, style; plus `id` en `prio`). De bank zoekt een regel op `speaker|text`: neem de regel dus op onder precies de spreker en de tekst hieronder, dan klinkt hij vanzelf. Pas de tekst NIET aan na de opname (de opname hangt aan de tekst). Taal: standaard Nederlands (`lang: nl`); de enkele Gronings woorden (Grunn) zijn namen. Kies zelf of `scripts/gronings_spoken.json` een Gronings-variant krijgt.

## Stemmen (voorstel, nog geen opname)

| Spreker | Voorgestelde stem | Rol | Opmerking |
|---|---|---|---|
| Omroeper Hayo Prins | Algenib | nieuwslezer stad, land en zwaar | Stemkaart "hayo" (STEMKAARTEN-28-11), deelt Algenib met Douwe |
| Nieuwslezeres Maaike | Despina | nieuwslezeres nacht en jong | deelt Despina met Stadjer (vrouw); onderscheid door tempo: zacht en traag (nacht), snel (jong) |
| Reclamestem Zonnetje | Zephyr | reclame, vrouwelijk | deelt Zephyr met Planner Hap & Rap; een jinglestem, geen personage |
| Reclamestem Bas | Puck | reclame, mannelijk | deelt Puck met het voorstel Sander Poelman; een jinglestem, geen personage |

Totaal: 361 regels, geschat 53 minuten audio (8.8 s gemiddeld; schatting 2,4 woorden per seconde). Prioriteit 1 eerst: de spots (komen om de 3 tot 5 nummers) en het stadsnieuws; dan 2 (G-Music nieuws), 3 (Wierde en Noordkust, Tokkie Beats), 4 (Nachtstreek, Nachtjazz, Ruisradio, Veenvuur FM).

## Regels

| Id | Spreker | Tekst | Toon | Duur (s) | Prio |
|---|---|---|---|---|---|
| sp_001 | Reclamestem Zonnetje | Honger in Paddepoel? Hap & Rap brengt het warm aan de deur. Hap, rap, klaar. En de fatbike heeft zijn eigen deuntje. | snel en jolig | 9.7 | 1 |
| sp_002 | Reclamestem Bas | Hap en Rap! De snelste bezorgers van Stad. Uw eten komt warm, uw fooi komt vanzelf. Bel nu, de fatbike staat al te trappelen. | bombastisch, jingle-achtig, als een radioreclame | 10.5 | 1 |
| sp_003 | Reclamestem Zonnetje | Ook in Winsum bezorgt Hap & Rap. Warm eten, vriendelijk gezicht en een groet aan uw hond. Hap, rap, smakelijk. | warm en uitnodigend, met een glimlach | 8.8 | 1 |
| sp_004 | Reclamestem Bas | Poen Express vervoert uw geld veilig door Stad. Ook uw kleingeld, uw kluisje en uw oude spaarvarken. Wij rijden en wij zwijgen. | droog, met een knipoog | 9.7 | 1 |
| sp_005 | Reclamestem Zonnetje | Poen Express! Van de Grote Markt naar de bank, en terug. Uw poen in goede handen, in een grote, stevige wagen. | bombastisch, jingle-achtig, als een radioreclame | 9.3 | 1 |
| sp_006 | Reclamestem Bas | Pakkie Nou haalt uw pakje op in Helpman. En brengt het naar wie het wil, en soms ook naar wie het niet wil. Pakkie Nou: nu! | droog, met een knipoog | 11.3 | 1 |
| sp_007 | Reclamestem Zonnetje | Pakje onderweg? Pakkie Nou bezorgt het op de Zernike, voor de lunch. Zeg niet te laat, zeg Pakkie Nou. | snel en jolig | 8.4 | 1 |
| sp_008 | Reclamestem Bas | Pand & Poen aan de Vismarkt koopt alles wat u kwijt wilt. Uw fiets, uw horloge, uw oude tennisracket dat nooit gebruikt werd. Wij zeggen nooit nee, alleen: tot gauw. | droog, met een knipoog | 13 | 1 |
| sp_009 | Reclamestem Zonnetje | Pand & Poen in Oosterpark: een tweede leven voor wat u niet meer nodig heeft. Eerlijke prijzen, een kopje thee en een goed gesprek. | warm en uitnodigend, met een glimlach | 10.5 | 1 |
| sp_010 | Reclamestem Bas | Alles moet weg bij Pand & Poen! Ook de lamp die u vorige week hebt weggegeven. Stad weet de weg, Poen weet de prijs. | bombastisch, jingle-achtig, als een radioreclame | 10.5 | 1 |
| sp_011 | Reclamestem Zonnetje | Stoer & Stads aan de Diepenring: de nieuwste zomermode voor wie wil opvallen zonder te schreeuwen. Of juist schreeuwend. | snel en jolig | 8.4 | 1 |
| sp_012 | Reclamestem Bas | Stoer & Stads! Kleding voor de Stadjer met smaak. Kom naar de Grote Markt en loop eruit als een nieuw mens met een nieuwe broek. | bombastisch, jingle-achtig, als een radioreclame | 10.9 | 1 |
| sp_013 | Reclamestem Zonnetje | Bij Stoer & Stads in Helpman past alles, behalve de pasmuur. Die klopt nooit, dus kijk goed in de spiegel en vertrouw op uw eigen goede smaak. | droog, met een knipoog | 11.8 | 1 |
| sp_014 | Reclamestem Zonnetje | Knip & Kuif in Paddepoel: een kapsalon, ook zonder afspraak. Wij knippen kort en praten lang. Een koffie krijgt u erbij. | warm en uitnodigend, met een glimlach | 9.3 | 1 |
| sp_015 | Reclamestem Bas | Nieuwe look? Knip & Kuif in Stad regelt het. Een kuif die recht staat, ook als de wind niet meewerkt. | snel en jolig | 8.8 | 1 |
| sp_016 | Reclamestem Bas | Nait Duur aan de Korreweg: open tot laat, goedkoop tot op de cent. Als het niet in de schappen ligt, kijkt u niet goed. | droog, met een knipoog | 10.5 | 1 |
| sp_017 | Reclamestem Zonnetje | Late zin in chips? Nait Duur in Stad is open, ook als u dat niet had verwacht. Goedkoop, gezellig en nooit helemaal netjes. | snel en jolig | 10.1 | 1 |
| sp_018 | Reclamestem Bas | Frituur Vet & Lekker in Oosterpark! Vers uit het vet, met of zonder. Een kroket die gaat, een patatje dat blijft. | bombastisch, jingle-achtig, als een radioreclame | 9.3 | 1 |
| sp_019 | Reclamestem Zonnetje | Frituur Vet & Lekker op de Grote Markt: knapperig, warm en een tikje te veel. Net zoals een goed gesprek. | warm en uitnodigend, met een glimlach | 8.8 | 1 |
| sp_020 | Reclamestem Bas | Frituur Vet & Lekker. Voor als u honger heeft, en voor als u dat denkt. De grootste kroket van Stad, nu met extra saus. | stoer, met bas in de stem | 10.5 | 1 |
| sp_021 | Reclamestem Zonnetje | Trap & Toeter in Stad: fietsen, bakfietsen, e-steps en brommers. Het Noorderplantsoen wacht op je, en je bel ook. | snel en jolig | 8.4 | 1 |
| sp_022 | Reclamestem Bas | Trap & Toeter. Een snelle fatbike voor de Hereweg, een stevige bel voor onderweg. Trappen maar, en toeteren als het moet. | stoer, met bas in de stem | 9.3 | 1 |
| sp_023 | Reclamestem Zonnetje | Lekke band in Zuidhorn? Spaak & Band plakt hem terwijl u wacht. Koffie erbij, en een goed verhaal gratis. | warm en uitnodigend, met een glimlach | 8.4 | 1 |
| sp_024 | Reclamestem Bas | Spaak & Band aan de Diepenring. Uw band is leeg, uw humeur ook. Wij pompen er allebei weer vol. | droog, met een knipoog | 8.4 | 1 |
| sp_025 | Reclamestem Bas | Ome Harm Occasions in Leek: nait zeuren, gewoon rijden. Een auto met een verleden en een toekomst tot de volgende bocht. | droog, met een knipoog | 9.3 | 1 |
| sp_026 | Reclamestem Zonnetje | Ome Harm Occasions bij Winsum: u hoeft maar te komen, de koffie staat klaar. De auto ook, met de motorkap open. | warm en uitnodigend, met een glimlach | 9.3 | 1 |
| sp_027 | Reclamestem Bas | Knal & Kolder Tuning bij de Eemshaven. Meer vermogen, meer herrie, en nog meer glans. Uw wagen schreeuwt en wij schreeuwen mee. | stoer, met bas in de stem | 9.7 | 1 |
| sp_028 | Reclamestem Zonnetje | Knal & Kolder Tuning! Voor de Ringweg, op maat van uw buurt. Harder, mooier en iets minder legaal, maar altijd gezellig. | snel en jolig | 9.3 | 1 |
| sp_029 | Reclamestem Zonnetje | Bootje Huren aan het Reitdiep. Een uurtje varen, een eendje naast u en het water voor uzelf. Zomer op de golven. | warm en uitnodigend, met een glimlach | 9.3 | 1 |
| sp_030 | Reclamestem Bas | Stad vanaf het water! Bootje Huren verhuurt alles wat drijft en een paar dingen die dat nog moeten leren. Aan boord, matroos! | bombastisch, jingle-achtig, als een radioreclame | 9.7 | 1 |
| sp_031 | Reclamestem Bas | Spuit & Klaar in Paddepoel: nieuwe kleur, nieuwe kans. Wie vanochtend rood was, rijdt vanmiddag groen. Wij vragen niets. | droog, met een knipoog | 8.4 | 1 |
| sp_032 | Reclamestem Zonnetje | Spuit & Klaar langs de Ringweg: uw auto in een kleur die iedereen opmerkt. Zelfs de duiven nemen een kijkje. | snel en jolig | 8.8 | 1 |
| sp_033 | Reclamestem Bas | Rotor Roelf op Eelde! Helikopters met een goed gevoel. Vliegbrevet? Daar doen we hier niet moeilijk over. Instappen en wegwezen. | bombastisch, jingle-achtig, als een radioreclame | 8.8 | 1 |
| sp_034 | Reclamestem Zonnetje | Rotor Roelf vliegt naar Lauwersoog, over het water en onder de wolken. Wie boven wil, vraagt gewoon Roelf. | droog, met een knipoog | 8 | 1 |
| sp_035 | Reclamestem Zonnetje | Noorderspoor brengt u door het Noorden, zonder haast en zonder gedoe. Stad, Groningen, Winsum en terug. Neem uw boek mee. | zacht en rustig, bijna fluisterend | 8.8 | 1 |
| sp_036 | Reclamestem Bas | Noorderspoor vaart, rijdt en brengt u naar Lauwersoog. Met koffie aan boord en de zomer buiten het raam. | warm en uitnodigend, met een glimlach | 8 | 1 |
| sp_037 | Reclamestem Bas | Noord-Nieuws is erbij. Wij staan op de Grote Markt, bij een optocht en soms al een uur ervoor. Noord-Nieuws: eerst wij. | droog, met een knipoog | 9.3 | 1 |
| sp_038 | Reclamestem Zonnetje | Het Dorpshuis Noord in Zoutkamp staat open. Koffie, kaartspel en een stoel naast een buurman. Kom gerust, het kost niets. | zacht en rustig, bijna fluisterend | 8.8 | 1 |
| sp_039 | Reclamestem Zonnetje | Dorpshuis Noord in Winsum: de buurt komt samen, de koffie is warm en de stoelen zijn nooit helemaal vrij. Welkom. | warm en uitnodigend, met een glimlach | 8.8 | 1 |
| sp_040 | Reclamestem Bas | Kiekdoar! Het nieuws uit Stad, nog voor het gebeurd is. Lees Kiekdoar, dan weet u het eerder dan de buren. | bombastisch, jingle-achtig, als een radioreclame | 8.8 | 1 |
| sp_041 | Reclamestem Zonnetje | Tam en Tes regelen het, bij de Vismarkt. Klusjes, lenen en kleine ritten. Als het kan, kan het bij ons. | snel en jolig | 8.8 | 1 |
| sp_042 | Reclamestem Bas | Wiebelwerk op de Zernike. Wij begrijpen uw probleem en maken er een kansrijk traject van. Neem een stoel, een koffie en een offerte. | droog, met een knipoog | 10.1 | 1 |
| sp_043 | Reclamestem Zonnetje | Fietsen De Zachte Band in Paddepoel. Eerlijk over uw band, eerlijk over de prijs, en we plakken hem terwijl u wacht. | warm en uitnodigend, met een glimlach | 9.3 | 1 |
| sp_044 | Reclamestem Bas | De Zachte Band in Stad: een zachte band is geen schande. Kom langs, een pomp en een praatje, en u rijdt weer verder. | zacht en rustig, bijna fluisterend | 10.1 | 1 |
| sp_045 | Reclamestem Zonnetje | Frituur Vet & Lekker in Helpman: de beste patat van de wijk. Dat zeggen wij zelf, maar niemand spreekt ons tegen. | droog, met een knipoog | 9.3 | 1 |
| sp_046 | Reclamestem Zonnetje | Trap & Toeter bij Warffum: een stevige fiets voor het dijkpad. U trapt, de wind duwt, en de koeien kijken mee. | warm en uitnodigend, met een glimlach | 9.3 | 1 |
| sp_047 | Reclamestem Zonnetje | Knip & Kuif in Oosterpark: een zachte hand, een warme handdoek en een knipbeurt die u nog lang voelt. Zomaar, op een avond. | zacht en rustig, bijna fluisterend | 10.1 | 1 |
| sp_048 | Reclamestem Bas | Nait Duur in Stad. Voor wie laat thuis komt en iets te eten zoekt. Eén ding is zeker: het is open. | stoer, met bas in de stem | 9.3 | 1 |
| nw_verhaal_bankje_flatplein | Omroeper Hayo Prins | Bij de flat in Paddepoel staat sinds kort een bankje. De buurt noemt het het Veldkamp-bankje, al heeft hij zelf niets gezegd. | zakelijk en vlot, als stadsomroeper | 9.7 | 1 |
| nw_verhaal_poster_bakkiestunt | Omroeper Hayo Prins | Bij de kiosk in Paddepoel hangt een poster van de bakkiestunt. Niemand weet wie de bestuurder was, behalve iedereen. | zakelijk en vlot, als stadsomroeper | 8.4 | 1 |
| nw_verhaal_bordje_formulier_7b | Omroeper Hayo Prins | Bij de pinautomaat in Paddepoel hangt een mededeling over formulier 7B. De gemeente zegt dat het bordje een misverstand is, en laat het hangen. | zakelijk en vlot, als stadsomroeper | 10.5 | 1 |
| nw_verhaal_taxi_standplaats | Omroeper Hayo Prins | Er is een taxistandplaats met een eigen naam bijgekomen. De taxicentrale zegt dat het een erkenning is, de buren zeggen dat het een rondje is. | zakelijk en vlot, als stadsomroeper | 10.9 | 1 |
| nw_verhaal_winkelnaam_fietsen | Omroeper Hayo Prins | De fietsenwinkel heet voortaan Fietsen De Zachte Band. De eigenaar zegt dat hij er eindelijk eerlijk over is. | zakelijk en vlot, als stadsomroeper | 8 | 1 |
| nw_verhaal_poster_kiezelweek | Omroeper Hayo Prins | Op het Academiegebouw hangt een poster over de Kiezelweek. De vraag is wie de pen hield, het antwoord is nog onbekend. | zakelijk en vlot, als stadsomroeper | 9.3 | 1 |
| nw_verhaal_buurtfeest_paddepoel | Omroeper Hayo Prins | In Paddepoel is een buurtfeest op het plein bij de flat. Neem een stoel mee en een verhaal, vriendelijk verzocht. | zakelijk en vlot, als stadsomroeper | 8.8 | 1 |
| nw_verhaal_kraam_soep_vismarkt | Omroeper Hayo Prins | Op de Vismarkt staat een soepkraam, naar een oud recept. De soep is warm en de rij is lang, maar voorzichtig vriendelijk. | zakelijk en vlot, als stadsomroeper | 9.7 | 1 |
| nw_verhaal_kraam_eieren_warffum | Omroeper Hayo Prins | Op het kerkplein in Warffum staat een eierkraam. Heel aankomen is nu ook een bordje, zegt de verkoopster. | zakelijk en vlot, als stadsomroeper | 8 | 1 |
| nw_verhaal_extra_bus_winsum | Omroeper Hayo Prins | Op vrijdag rijdt er een extra bus naar Winsum. Hij is er op verzoek van een chauffeur en een mevrouw die niet te laat wil zijn. | zakelijk en vlot, als stadsomroeper | 11.3 | 1 |
| nw_verhaal_zin_veldkamp_duiven | Omroeper Hayo Prins | In Paddepoel gaat het gerucht dat iemand de duiven van Bert kent. De buurman zegt dat hij niets gezegd heeft. | zakelijk en vlot, als stadsomroeper | 8.8 | 1 |
| nw_verhaal_poster_bezorgd | Omroeper Hayo Prins | Bezorgd in Grunn: snel, vriendelijk en soms nat. Bij de kiosk hangt een poster over de mensen achter de bezorgtas. | zakelijk en vlot, als stadsomroeper | 8.8 | 1 |
| nw_verhaal_zin_buschauffeurs | Omroeper Hayo Prins | De buschauffeurs van Stad groeten tegenwoordig een bepaalde reiziger. Dat is geen regel, zeggen ze, dat is gewoonte. | zakelijk en vlot, als stadsomroeper | 8 | 1 |
| nw_stad_001 | Omroeper Hayo Prins | De Grote Markt krijgt volgende week een nieuw bankje. De gemeente zegt dat het er al stond, het bankje zegt dat het verplaatst is. | zakelijk en vlot, als stadsomroeper | 10.5 | 2 |
| nw_stad_002 | Omroeper Hayo Prins | Op de Vismarkt is de eerste kraam al om zes uur open. De vis was er nog eerder, maar die telt niet mee. | zakelijk en vlot, als stadsomroeper | 10.1 | 2 |
| nw_stad_003 | Omroeper Hayo Prins | In Paddepoel is de fietsenstalling vol. De gemeente bouwt een tweede stalling, nu nog de fietsen om erin te zetten. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_004 | Omroeper Hayo Prins | Een bewoner van Helpman vraagt of de Martinitoren iets kan inschikken. Het antwoord is nee: de toren was er het eerst. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_005 | Omroeper Hayo Prins | Het Noorderplantsoen telt vandaag vijfhonderd picknickkleden. De eendjes hebben het druk en de broodkruimels zijn op. | zakelijk en vlot, als stadsomroeper | 7.2 | 2 |
| nw_stad_006 | Omroeper Hayo Prins | Bij het Academiegebouw komt een bordje met het woord Stilte. Het is al het derde bordje dit jaar, en het eerste dat gelezen wordt. | zakelijk en vlot, als stadsomroeper | 10.5 | 2 |
| nw_stad_007 | Omroeper Hayo Prins | De Diepenring is deze zomer weer open voor de fiets. De fiets heeft daar niet om gevraagd, maar vindt het prima. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_008 | Omroeper Hayo Prins | Drie studenten deelden gisteren op de Grote Markt een kroket. De gemeente spreekt van een mijlpaal in de samenwerking. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_009 | Omroeper Hayo Prins | In de Oosterparkwijk viert de buurt dat het laatste bouwhek van de maand weg is. Volgende week komt er een nieuw. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_010 | Omroeper Hayo Prins | Aan de Korreweg heeft een fietsenmaker zijn bord vernieuwd. Er staat nu Open, ook als hij dicht is. Dat scheelt uitleg. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_011 | Omroeper Hayo Prins | Sport. VV Paddepoel won zondag met drie twee van de Helpman Boys. De scheidsrechter zegt dat de bal ook meedeed. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_012 | Omroeper Hayo Prins | De hardlooprit door het Noorderplantsoen trok tweehonderd lopers. De winnaar was er na twintig minuten, de laatste na het koffiedrinken. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_013 | Omroeper Hayo Prins | Bij de roeivereniging op het Reitdiep is een nieuwe boot gedoopt. Hij bleef drijven, wat de commissie een goed begin noemt. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_014 | Omroeper Hayo Prins | Padel is in Stad zo populair dat er een wachtlijst is voor de baan. Wie wacht, krijgt een balletje mee om mee te oefenen. | zakelijk en vlot, als stadsomroeper | 10.5 | 2 |
| nw_stad_015 | Omroeper Hayo Prins | De jeugd van Oosterpark speelde gisteren drie wedstrijden tegelijk. Niemand weet wie er won, iedereen kreeg limonade. | zakelijk en vlot, als stadsomroeper | 7.6 | 2 |
| nw_stad_016 | Omroeper Hayo Prins | Een wielrenner uit Helpman werd gisteren kampioen hardfietsen over de Hereweg. Zijn tijd was goed, zijn remmen minder. | zakelijk en vlot, als stadsomroeper | 8 | 2 |
| nw_stad_017 | Omroeper Hayo Prins | De zwemles in het Stadspark is vol. Wie nog niet kan zwemmen, mag aan de kant wachten tot er plek is. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_018 | Omroeper Hayo Prins | Op Kardinge werd een loopwedstrijd gehouden voor mensen met een pet. De pet won, de hoofden eronder werden tweede. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_019 | Omroeper Hayo Prins | De Stadse schaakclub houdt een buitentoernooi op de Grote Markt. De pionnen zijn van hout, de mensen van lage stoelen. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_020 | Omroeper Hayo Prins | Het stadion kondigt aan dat het veld deze zomer vaker gemaaid wordt. De scheidsrechters juichen, de koeien niet. | zakelijk en vlot, als stadsomroeper | 8 | 2 |
| nw_stad_021 | Omroeper Hayo Prins | Het weer. Zonnig in Stad, een lichte bries over het Reitdiep, en een vriendelijke wolk boven de Martinitoren. Verder niets te melden. | zakelijk en vlot, als stadsomroeper | 9.7 | 2 |
| nw_stad_022 | Omroeper Hayo Prins | Het wordt vandaag tweeëntwintig graden. Dat is warm genoeg voor een ijsje en koel genoeg om het niet meteen te laten smelten. | zakelijk en vlot, als stadsomroeper | 9.7 | 2 |
| nw_stad_023 | Omroeper Hayo Prins | Voor vanavond verwachten we een zonsondergang boven de Diepenring. Ze begint omstreeks negen uur en duurt tot de laatste fietser. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_024 | Omroeper Hayo Prins | Het blijft droog in het centrum, met kans op een enkele bui bij Eelde. Als u een paraplu heeft, laat hem gerust thuis. | zakelijk en vlot, als stadsomroeper | 10.1 | 2 |
| nw_stad_025 | Omroeper Hayo Prins | De wind trekt wat aan vanuit het noorden. Hij komt van de Waddenzee en neemt de geur van zout en zomer mee. | zakelijk en vlot, als stadsomroeper | 9.7 | 2 |
| nw_stad_026 | Omroeper Hayo Prins | Het weerstation op de Zernike meldt zes uur zon. De rest van de dag is de zon er ook, maar niet gemeten. | zakelijk en vlot, als stadsomroeper | 9.7 | 2 |
| nw_stad_027 | Omroeper Hayo Prins | Het is vandaag een goede dag voor de terrassen. De terrassen zijn het daarmee eens en staan al vol. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_028 | Omroeper Hayo Prins | Een zacht briesje uit het westen brengt later wat wolken. Ze zijn wit, ze zijn vriendelijk en ze regenen niet. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_029 | Omroeper Hayo Prins | Het kwik loopt deze middag op tot vijfentwintig graden. Zoek de schaduw van de Martinitoren, die is gratis en groot. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_030 | Omroeper Hayo Prins | De zonuren zijn dit jaar opnieuw bovengemiddeld. Het weer is de enige in Stad die nooit op vakantie gaat. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_031 | Omroeper Hayo Prins | Verkeer. De Krolbrug is open voor een zeilboot en dicht voor de rest. Het duurt ongeveer zo lang als een goed gesprek. | zakelijk en vlot, als stadsomroeper | 9.7 | 2 |
| nw_stad_032 | Omroeper Hayo Prins | Op de Ringweg staat een slakkengang bij de afrit Hereweg. De oorzaak is een tractor die graag mooi wil blijven rijden. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_033 | Omroeper Hayo Prins | De fietsroute langs het Reitdiep is druk. Houd uw rechterkant vast, en uw zadel ook, want de wind staat erop. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_034 | Omroeper Hayo Prins | In het centrum is de Oosterstraat afgesloten voor een markt. Fietsers lopen er langs, lopers fietsen er niet langs. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_035 | Omroeper Hayo Prins | Bij Paddepoel rijdt een bus een kwartier te laat. De chauffeur zegt dat de rest van de stad te vroeg is. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_036 | Omroeper Hayo Prins | De stoplichten bij het Hoendiep zijn gestoord. Ze staan alle drie op oranje, als een nuchtere vraag aan de weggebruiker. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_037 | Omroeper Hayo Prins | Op de Hereweg is werk aan de weg. De arbeiders staan er al, de weg komt later. | zakelijk en vlot, als stadsomroeper | 7.6 | 2 |
| nw_stad_038 | Omroeper Hayo Prins | Wie vandaag via de Korreweg rijdt, ziet een lange rij. Het is een optocht van bakfietsen, en ja, ze hebben voorrang. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_039 | Omroeper Hayo Prins | Op de snelweg richting Zuidhorn rijdt alles vlot. Een bijzonderheid die we graag even melden, want zo vaak komt het niet voor. | zakelijk en vlot, als stadsomroeper | 9.7 | 2 |
| nw_stad_040 | Omroeper Hayo Prins | De veerdienst in Lauwersoog vaart volgens dienstregeling. Mensen die er zijn, wachten niet langer dan de boot. | zakelijk en vlot, als stadsomroeper | 7.6 | 2 |
| nw_stad_041 | Omroeper Hayo Prins | In Winsum is het jaarlijkse dorpsfeest begonnen. Er staan drie draaimolens, een bakkertje en een man die de wind uitlegt. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_042 | Omroeper Hayo Prins | In Warffum is de eierkraam weer open. De eieren zijn vers, de kippen verwachten geen applaus. | zakelijk en vlot, als stadsomroeper | 7.2 | 2 |
| nw_stad_043 | Omroeper Hayo Prins | Bij Zoutkamp is een visser teruggekeerd met een grote vangst. Hij had er ook een verhaal bij, dat was nog groter. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_044 | Omroeper Hayo Prins | De dijk bij de Dollard wordt deze maand opgeknapt. De dijk blijft staan, de werklui gaan af en aan. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_045 | Omroeper Hayo Prins | In Leek heeft een tuinman een pompoen gekweekt die in geen enkele kruiwagen past. De gemeente zoekt een grotere kruiwagen. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_046 | Omroeper Hayo Prins | Lauwersoog meldt een bijzondere zeehond. Hij kijkt nieuwsgierig naar het publiek, het publiek kijkt nieuwsgierig terug. | zakelijk en vlot, als stadsomroeper | 7.2 | 2 |
| nw_stad_047 | Omroeper Hayo Prins | In Zuidhorn is de weekmarkt uitgebreid met een kraam voor winkelwagens. Wie er een koopt, krijgt twee munten terug. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_048 | Omroeper Hayo Prins | In Veendam wordt een jarig dorp gevierd. Het is zo oud dat niemand het nog kan nareken, en dus is iedereen uitgenodigd. | zakelijk en vlot, als stadsomroeper | 9.7 | 2 |
| nw_stad_049 | Omroeper Hayo Prins | Het Hogeland krijgt een nieuw fietspad. Het loopt van een boerderij naar een andere boerderij, en daar tussenin ligt veel lucht. | zakelijk en vlot, als stadsomroeper | 9.3 | 2 |
| nw_stad_050 | Omroeper Hayo Prins | De molen bij Noordhorn draait weer, voor het eerst sinds de zomer begon. De molenaar zegt dat hij alleen even heeft nagedacht. | zakelijk en vlot, als stadsomroeper | 9.7 | 2 |
| nw_stad_051 | Omroeper Hayo Prins | Wereldnieuws. In Italië is de pizza officieel rond verklaard. De vierkante pizza protesteert, rustig en met een nette rand. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_052 | Omroeper Hayo Prins | Een vulkaan op IJsland, zo heet het eiland, heeft laten weten dat hij gewoon even rookt. Er is geen reden voor bezorgdheid. | zakelijk en vlot, als stadsomroeper | 9.7 | 2 |
| nw_stad_053 | Omroeper Hayo Prins | In Parijs is een nieuwe brug geopend. Hij heeft twee kanten, en volgens de burgemeester beide even lang. | zakelijk en vlot, als stadsomroeper | 8 | 2 |
| nw_stad_054 | Omroeper Hayo Prins | In Spanje is de siësta met een uur verlengd. Wie nu wakker is, is te vroeg. | zakelijk en vlot, als stadsomroeper | 7.2 | 2 |
| nw_stad_055 | Omroeper Hayo Prins | Een circus in Duitsland heeft een olifant leren fietsen. Hij heeft zijn ketting nog niet gevonden, maar het gaat goed. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_056 | Omroeper Hayo Prins | In Brussel is een vergadering over een vergadering afgerond. De volgende vergadering is op een nader te bepalen tijdstip. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_057 | Omroeper Hayo Prins | Een expeditie naar de Noordpool meldt dat het daar deze zomer prima uit te houden is. Verder wil de expeditie liever niet gestoord worden. | zakelijk en vlot, als stadsomroeper | 10.5 | 2 |
| nw_stad_058 | Omroeper Hayo Prins | In Londen heeft een kat de oversteek bij de zebrapad voorrang gegeven. Het verkeer bedankte hem met een rondje toeteren. | zakelijk en vlot, als stadsomroeper | 8.8 | 2 |
| nw_stad_059 | Omroeper Hayo Prins | Een schip is in de haven van Rotterdam aangekomen met zeshonderd kisten sinaasappels. De sinaasappels hebben er zin in. | zakelijk en vlot, als stadsomroeper | 8.4 | 2 |
| nw_stad_060 | Omroeper Hayo Prins | Een mooi bericht uit Zweden: een meubelmaker heeft een kast gebouwd zonder schroefje over. Hij is voor de zekerheid nog even gaan zitten. | zakelijk en vlot, als stadsomroeper | 10.1 | 2 |
| nw_nacht_001 | Nieuwslezeres Maaike | Het nieuws, zacht gelezen. De Grote Markt is leeg, op een man die zijn fiets zoekt en een duif die helpt. | zacht en rustig, laat op de avond | 9.3 | 4 |
| nw_nacht_002 | Nieuwslezeres Maaike | In Stad brandt het licht nog in de bakkerij bij de Vismarkt. Het brood is bijna klaar, de stad nog lang niet. | zacht en rustig, laat op de avond | 9.7 | 4 |
| nw_nacht_003 | Nieuwslezeres Maaike | De Martinitoren slaat het uur, en iedereen die het hoort, denkt even aan wat hij vergeten is. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_004 | Nieuwslezeres Maaike | Een nachtbus rijdt door Paddepoel met zes mensen en een lied. Niemand weet wie het zingt, iedereen zingt mee. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_005 | Nieuwslezeres Maaike | Bij het Noorderplantsoen praat een oude man tegen een eend. De eend gaf, naar verluidt, een goed antwoord. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_006 | Nieuwslezeres Maaike | Op de Diepenring ligt het water stil. Een fietser belt even, niet uit nood, maar uit gewoonte. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_007 | Nieuwslezeres Maaike | De laatste kroket van de nacht is verkocht in de snackbar bij de Korreweg. Hij werd met respect overhandigd. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_008 | Nieuwslezeres Maaike | In Helpman gaat een lamp aan, en uit, en aan. Het is een wijk met een eigen mening over de nacht. | zacht en rustig, laat op de avond | 9.3 | 4 |
| nw_nacht_009 | Nieuwslezeres Maaike | De gemeente meldt dat de straatlantaarns vannacht extra zacht branden. Wie ze gezien heeft, wordt gevraagd er niet over te praten. | zacht en rustig, laat op de avond | 9.3 | 4 |
| nw_nacht_010 | Nieuwslezeres Maaike | In Oosterpark ruikt het naar jasmijn en frituurvet. Een bijzondere combinatie, die de buurt trots maakt. | zacht en rustig, laat op de avond | 7.2 | 4 |
| nw_nacht_011 | Nieuwslezeres Maaike | Sport, voor de nachtbrakers. VV Paddepoel traint nog in het donker. De bal is gevonden, de doelpalen werken mee. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_012 | Nieuwslezeres Maaike | Een nachtelijke hardlooprit door het Noorderplantsoen is zonder incidenten verlopen. De lopers droegen lampjes en zachte schoenen. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_013 | Nieuwslezeres Maaike | Een zwemmer trok om middernacht baantjes in het Hoendiep. Hij zwom niet snel, wel met een rustige, zomerse overtuiging. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_014 | Nieuwslezeres Maaike | Bij de roeiers op het Reitdiep was het stil. Alleen het water sprak, en dat zei weinig. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_015 | Nieuwslezeres Maaike | Een jeugdspeler uit Helpman maakte vannacht in zijn slaap drie doelpunten. Zijn moeder meldt dat hij een goede avond had. | zacht en rustig, laat op de avond | 8.8 | 4 |
| nw_nacht_016 | Nieuwslezeres Maaike | De wielerploeg van de Oosterparkwijk doet een rustige rit langs het kanaal. Niemand haast zich, iedereen komt toch aan. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_017 | Nieuwslezeres Maaike | Op Kardinge wordt vannacht niet gespeeld. Het veld rust, de grasmaaiers dromen van lange stroken. | zacht en rustig, laat op de avond | 6.8 | 4 |
| nw_nacht_018 | Nieuwslezeres Maaike | Een schaker uit Stad speelt een partij tegen zichzelf. Hij verloor, maar dat deed hem geen pijn: hij won ook. | zacht en rustig, laat op de avond | 8.8 | 4 |
| nw_nacht_019 | Nieuwslezeres Maaike | Een voetbalfan zong gisteravond het clublied door de Poelestraat. De straat zong zachtjes terug. | zacht en rustig, laat op de avond | 6.3 | 4 |
| nw_nacht_020 | Nieuwslezeres Maaike | Het overdekte zwembad is vannacht dicht, zoals elke nacht. De koffie staat klaar, het water wacht. | zacht en rustig, laat op de avond | 7.2 | 4 |
| nw_nacht_021 | Nieuwslezeres Maaike | Het weer vannacht. Helder, windstil en warm, een zomernacht zoals ze bedoeld is. Zet het raam op een kier. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_022 | Nieuwslezeres Maaike | De temperatuur zakt tot achttien graden. Dat is koel genoeg voor een deken en warm genoeg om hem eraf te trappen. | zacht en rustig, laat op de avond | 9.3 | 4 |
| nw_nacht_023 | Nieuwslezeres Maaike | Boven het Reitdiep hangt een zachte mist, die tegen de ochtend oplost. Het is bijna een gedicht, maar dan vochtig. | zacht en rustig, laat op de avond | 8.8 | 4 |
| nw_nacht_024 | Nieuwslezeres Maaike | De maan staat laag boven het Wad. Wie haar ziet, mag een wens doen, maar liever een kleine. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_025 | Nieuwslezeres Maaike | Er staan veel sterren boven Stad. De gemeente heeft nog niet kunnen tellen, maar het zijn er genoeg. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_026 | Nieuwslezeres Maaike | Er zweeft een warme bries door de stegen van het centrum. Hij ruikt naar gras en gebakken uien, een goede nachtlucht. | zacht en rustig, laat op de avond | 9.3 | 4 |
| nw_nacht_027 | Nieuwslezeres Maaike | Het blijft vannacht droog. De regen heeft een afspraak elders, we wensen hem een prettige avond. | zacht en rustig, laat op de avond | 7.2 | 4 |
| nw_nacht_028 | Nieuwslezeres Maaike | Morgenochtend begint de dag met een rode zon boven de Dollard. Daarna trekt hij rustig op, zonder haast. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_029 | Nieuwslezeres Maaike | Nachtweer voor de vissers: een lichte zuidwestenwind en een stille zee. Een uitgelezen avond voor een lang verhaal. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_030 | Nieuwslezeres Maaike | Het is zo warm dat de nacht even zijn jas uitdoet. Hij hangt hem over de Martinitoren, tot morgen. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_031 | Nieuwslezeres Maaike | Verkeer, voor de laatste weggebruikers. De Ringweg is vrijwel leeg. Een tractor rijdt er rustig, alsof de nacht van hem is. | zacht en rustig, laat op de avond | 9.3 | 4 |
| nw_nacht_032 | Nieuwslezeres Maaike | De Krolbrug opent vannacht niet meer. De zeilboten liggen te slapen, de brugwachter ook, op een stoel. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_033 | Nieuwslezeres Maaike | Er rijdt nog een nachtbus tussen Paddepoel en het station. Hij stopt als u zwaait en soms ook als u dat niet doet. | zacht en rustig, laat op de avond | 10.1 | 4 |
| nw_nacht_034 | Nieuwslezeres Maaike | Op de Hereweg staan twee fietsers naast elkaar te praten. Verkeer is er niet, daarom blijven ze staan. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_035 | Nieuwslezeres Maaike | De stoplichten bij het Hoendiep staan op groen, in alle richtingen. De nacht heeft dat zo beslist. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_036 | Nieuwslezeres Maaike | Op de snelweg bij Zuidhorn is het rustig. Een vrachtwagen met meloenen rijdt zachtjes, om niets te laten schrikken. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_037 | Nieuwslezeres Maaike | Wie vannacht terug moet naar Lauwersoog, rijdt door een donker, warm landschap. De koeien liggen, de sloten ook. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_038 | Nieuwslezeres Maaike | Bij de Eemshaven wordt een schip gelost. De kranen draaien rustig, zoals alles vannacht. | zacht en rustig, laat op de avond | 6.3 | 4 |
| nw_nacht_039 | Nieuwslezeres Maaike | Het station meldt dat er vannacht niets rijdt. Dat melden wij graag, want het is het enige betrouwbare bericht van de dag. | zacht en rustig, laat op de avond | 9.7 | 4 |
| nw_nacht_040 | Nieuwslezeres Maaike | De taxi bij het Hoofdstation staat te wachten op iemand die niet komt. Hij houdt het vol, tot de eerste koffie. | zacht en rustig, laat op de avond | 9.3 | 4 |
| nw_nacht_041 | Nieuwslezeres Maaike | In Winsum brandt nog licht in de bakkerij. Het brood wordt gebakken voor een ochtend die er zeker is. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_042 | Nieuwslezeres Maaike | In Warffum slapen de kippen. De haan staat op een paal en overweegt zijn volgende zet. | zacht en rustig, laat op de avond | 7.2 | 4 |
| nw_nacht_043 | Nieuwslezeres Maaike | Bij Zoutkamp hangt een lamp aan de kade. De vissersboten schommelen mee met een liedje dat niemand kent. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_044 | Nieuwslezeres Maaike | De dijk bij de Dollard ligt zwart en warm in de nacht. Een zeehond kijkt naar de sterren, de sterren niet terug. | zacht en rustig, laat op de avond | 9.7 | 4 |
| nw_nacht_045 | Nieuwslezeres Maaike | In Leek gaat een tractor naar huis. De bestuurder fluit een wijsje, de koeien luisteren met één oor. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_046 | Nieuwslezeres Maaike | Op het Wad is het laagwater. De wadlopers slapen, de wormen niet. | zacht en rustig, laat op de avond | 5.5 | 4 |
| nw_nacht_047 | Nieuwslezeres Maaike | In Zuidhorn zit een meneer op een bankje met een thermoskan. Hij zegt dat hij niet wacht, hij is er gewoon. | zacht en rustig, laat op de avond | 9.3 | 4 |
| nw_nacht_048 | Nieuwslezeres Maaike | De molen bij Noordhorn staat stil. Hij draait weer als de wind dat vraagt, en vannacht vraagt de wind niets. | zacht en rustig, laat op de avond | 8.8 | 4 |
| nw_nacht_049 | Nieuwslezeres Maaike | In Veendam schijnt het licht in een kerkraam. Binnen oefent iemand zachtjes op het orgel, zonder publiek. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_050 | Nieuwslezeres Maaike | Aan de kust bij Lauwersoog lopen twee wandelaars op blote voeten. Het water is warm genoeg om er zacht in te praten. | zacht en rustig, laat op de avond | 9.7 | 4 |
| nw_nacht_051 | Nieuwslezeres Maaike | Wereldnieuws, kort en zacht. In Japan is een lantaarnfestival aan de gang. Honderdduizend lampjes drijven stil op het water. | zacht en rustig, laat op de avond | 8.4 | 4 |
| nw_nacht_052 | Nieuwslezeres Maaike | In een dorp in Frankrijk werd de nachtwaker geëerd. Hij zei dat hij alleen maar wakker was gebleven, maar kreeg toch een taart. | zacht en rustig, laat op de avond | 10.1 | 4 |
| nw_nacht_053 | Nieuwslezeres Maaike | Op de Atlantische Oceaan vaart een zeiljacht rustig naar het westen. De bemanning vertelt verhalen aan de wind. | zacht en rustig, laat op de avond | 8 | 4 |
| nw_nacht_054 | Nieuwslezeres Maaike | In Griekenland lag een kat de hele nacht op een oude steen. Archeologen noemen het een vondst. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_055 | Nieuwslezeres Maaike | Een observatorium in Chili heeft een nieuwe ster ontdekt. Hij had zich goed verstopt, en is er blij mee dat hij nu een naam heeft. | zacht en rustig, laat op de avond | 10.9 | 4 |
| nw_nacht_056 | Nieuwslezeres Maaike | In Noorwegen is de zon vannacht niet ondergegaan. De inwoners zeggen dat dat bij de zomer hoort. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_057 | Nieuwslezeres Maaike | Een bakker in Wenen heeft een nachttaart gebakken van honderd lagen. De eerste laag was al op. | zacht en rustig, laat op de avond | 7.6 | 4 |
| nw_nacht_058 | Nieuwslezeres Maaike | Een slaperige koerier in Lissabon heeft een brief bezorgd die al dertig jaar onderweg was. De ontvanger zei dat hij laat kwam, maar niet te laat. | zacht en rustig, laat op de avond | 11.3 | 4 |
| nw_nacht_059 | Nieuwslezeres Maaike | In Marokko zit een verteller op een plein. Hij vertelt al drie nachten hetzelfde verhaal, en niemand wil dat het eindigt. | zacht en rustig, laat op de avond | 9.3 | 4 |
| nw_nacht_060 | Nieuwslezeres Maaike | En tot slot: ergens op de wereld is iemand net opgestaan voor zijn ontbijt. Wij wensen hem een goede dag. | zacht en rustig, laat op de avond | 8.8 | 4 |
| nw_land_001 | Omroeper Hayo Prins | De Grote Markt in Stad heeft een nieuw bankje. De boeren zijn blij, want daar kun je tenminste goed op wachten. | warm en nuchter, met een glimlach | 9.3 | 3 |
| nw_land_002 | Omroeper Hayo Prins | In Stad opent een bakker die brood bakt zoals vroeger. Eerst vragen ze de koe, dan de oven, pas daarna de klant. | warm en nuchter, met een glimlach | 9.7 | 3 |
| nw_land_003 | Omroeper Hayo Prins | De Vismarkt is druk, ook met mensen die vis niet lusten. Ze komen voor de praatjes, en die zijn gratis. | warm en nuchter, met een glimlach | 8.8 | 3 |
| nw_land_004 | Omroeper Hayo Prins | De Martinitoren krijgt een nieuwe vlag. Volgens de gemeente is hij net zo rood als de oude, alleen een tikje frisser. | warm en nuchter, met een glimlach | 9.3 | 3 |
| nw_land_005 | Omroeper Hayo Prins | In het Noorderplantsoen is een picknick gehouden voor mensen van het platteland. Ze namen eigen worstjes mee, en een klein beetje wind. | warm en nuchter, met een glimlach | 9.7 | 3 |
| nw_land_006 | Omroeper Hayo Prins | Een boer uit Winsum liep gisteren door het centrum van Stad. Hij vond het mooi, maar vooral veel te druk voor een dinsdag. | warm en nuchter, met een glimlach | 10.1 | 3 |
| nw_land_007 | Omroeper Hayo Prins | De fietsenstalling bij het station is uitgebreid. Er passen nu duizend fietsen, en voor het eerst staat er geen een scheef. | warm en nuchter, met een glimlach | 9.3 | 3 |
| nw_land_008 | Omroeper Hayo Prins | Op de Grote Markt wordt een kermis gebouwd. Er komt een draaimolen waar de koeien ook in mogen, zegt de gemeente, maar liever niet. | warm en nuchter, met een glimlach | 10.5 | 3 |
| nw_land_009 | Omroeper Hayo Prins | De studenten van Stad ruilen kamerplanten uit. De planten voelen zich geëerd, de studenten verhuisd. | warm en nuchter, met een glimlach | 6.8 | 3 |
| nw_land_010 | Omroeper Hayo Prins | Een oude tram is opgeknapt en staat als standbeeld op een plein. Hij rijdt nergens heen, en is daarmee betrouwbaarder dan de bus. | warm en nuchter, met een glimlach | 10.1 | 3 |
| nw_land_011 | Omroeper Hayo Prins | Sport. De voetbalclub uit Winsum wint met vier nul. De keeper zegt dat hij het gras voelde, maar de bal niet. | warm en nuchter, met een glimlach | 9.3 | 3 |
| nw_land_012 | Omroeper Hayo Prins | In Leek is een tractortrekwedstrijd gehouden. De winnaar trok een tractor, de verliezer trok een gezicht. | warm en nuchter, met een glimlach | 7.2 | 3 |
| nw_land_013 | Omroeper Hayo Prins | Het kaatsen in het noorden is begonnen. De bal gaat hard, de spelers gaan harder, het publiek houdt zijn koffie vast. | warm en nuchter, met een glimlach | 9.3 | 3 |
| nw_land_014 | Omroeper Hayo Prins | De dorpsloop van Warffum bracht honderd lopers naar de dijk. De laatste kwam vlak voor de pannenkoeken. | warm en nuchter, met een glimlach | 7.6 | 3 |
| nw_land_015 | Omroeper Hayo Prins | Fierljeppen op het Wad: een jongen sprong over een sloot en landde in een sloot. Hij werd derde. | warm en nuchter, met een glimlach | 8 | 3 |
| nw_land_016 | Omroeper Hayo Prins | In Zoutkamp is een visserswedstrijd gehouden. De winnaar ving een grote vis, de tweede een nog grotere, maar die ontsnapte. | warm en nuchter, met een glimlach | 8.8 | 3 |
| nw_land_017 | Omroeper Hayo Prins | De kolfbond meldt veel nieuwe leden. Het is een sport met een stok, een bal en een grote portie geduld. | warm en nuchter, met een glimlach | 8.8 | 3 |
| nw_land_018 | Omroeper Hayo Prins | Op de terp bij Ezinge werd gevoetbald door boeren en dochters. De dochters wonnen, de boeren hielden de koffie. | warm en nuchter, met een glimlach | 8.4 | 3 |
| nw_land_019 | Omroeper Hayo Prins | Een jonge ruiter uit Zuidhorn won een prijs met een paard dat wel wilde, maar niet altijd mocht. | warm en nuchter, met een glimlach | 8 | 3 |
| nw_land_020 | Omroeper Hayo Prins | De boerengolf in Doezum is weer geopend. De koeien spelen mee, de scores zijn dit jaar een beetje lager. | warm en nuchter, met een glimlach | 8.4 | 3 |
| nw_land_021 | Omroeper Hayo Prins | Het weer op het land. Zon, een zwoele bries uit het zuidwesten en geen wolk in zicht. Perfect hooiweer, dus ga uw gang. | warm en nuchter, met een glimlach | 10.1 | 3 |
| nw_land_022 | Omroeper Hayo Prins | Het wordt vandaag drieëntwintig graden. De koeien staan in de schaduw en de boeren onder de pet. | warm en nuchter, met een glimlach | 7.6 | 3 |
| nw_land_023 | Omroeper Hayo Prins | Voor de oogst is het uitstekend weer. De tarwe wordt goudbruin, de aardappelen groeien rustig onder de grond. | warm en nuchter, met een glimlach | 8 | 3 |
| nw_land_024 | Omroeper Hayo Prins | Aan de kust blijft het zonnig, met een lichte bries van zee. Wie met blote voeten het Wad op gaat, houdt zijn schoenen in de hand. | warm en nuchter, met een glimlach | 11.3 | 3 |
| nw_land_025 | Omroeper Hayo Prins | Er trekt een bui langs de Dollard, maar die blijft op een kilometer afstand. Zo beleefd is de regen hier. | warm en nuchter, met een glimlach | 8.8 | 3 |
| nw_land_026 | Omroeper Hayo Prins | De zon staat vandaag laat op en gaat laat onder. Een goede dag voor wie veel te doen heeft en weinig wil. | warm en nuchter, met een glimlach | 9.7 | 3 |
| nw_land_027 | Omroeper Hayo Prins | Een lichte nevel hangt boven de weilanden. Tegen de middag is hij weg, zoals alle goede dingen die niet blijven. | warm en nuchter, met een glimlach | 8.8 | 3 |
| nw_land_028 | Omroeper Hayo Prins | Het regent vanmiddag misschien een beetje, maar de wolken hebben nog niet besloten. Houd de was buiten, op eigen risico. | warm en nuchter, met een glimlach | 8.8 | 3 |
| nw_land_029 | Omroeper Hayo Prins | Het is een prima dag voor een bezoek aan het Wad. Het water is weg, de zon blijft. | warm en nuchter, met een glimlach | 8 | 3 |
| nw_land_030 | Omroeper Hayo Prins | De wind draait naar het noorden en voert de geur van zout mee. Wie dat ruikt, weet dat het zomer is. | warm en nuchter, met een glimlach | 9.3 | 3 |
| nw_land_031 | Omroeper Hayo Prins | Verkeer. Op de dijk bij Zoutkamp rijdt een tractor met hooi. Er is een rij van drie auto's en een schaap. | warm en nuchter, met een glimlach | 9.3 | 3 |
| nw_land_032 | Omroeper Hayo Prins | De brug bij Warffum staat open voor een zeilboot. De zeilboot weet het nog niet, de automobilist wel. | warm en nuchter, met een glimlach | 8 | 3 |
| nw_land_033 | Omroeper Hayo Prins | Op de weg naar Winsum is een koeienoversteek. De koeien steken over, de auto's geven een toet, en de koeien toeten terug. | warm en nuchter, met een glimlach | 9.7 | 3 |
| nw_land_034 | Omroeper Hayo Prins | Bij Leek is een rotonde in aanbouw. Wie er vanochtend rondreed, reed er een tweede keer omheen om het goed te zien. | warm en nuchter, met een glimlach | 9.7 | 3 |
| nw_land_035 | Omroeper Hayo Prins | De veerboot naar Schiermonnikoog vaart weer volgens schema. Wie ook een fiets mee wil, regelt dat bij de kassa. | warm en nuchter, met een glimlach | 8.4 | 3 |
| nw_land_036 | Omroeper Hayo Prins | Op de dorpsweg in Doezum is veel verkeer, bijna vier auto's. De gemeente overweegt een stoplicht, de dorpsbewoners een bankje. | warm en nuchter, met een glimlach | 8.8 | 3 |
| nw_land_037 | Omroeper Hayo Prins | In Zuidhorn staat een tractor te wachten bij een tractorstoplicht. Hij zegt dat hij het niet wist, maar het licht staat nu op groen. | warm en nuchter, met een glimlach | 10.5 | 3 |
| nw_land_038 | Omroeper Hayo Prins | Op het fietspad langs het Reitdiep rijden vandaag veel gezinnen. Een zwaaiende hand heeft altijd voorrang. | warm en nuchter, met een glimlach | 7.2 | 3 |
| nw_land_039 | Omroeper Hayo Prins | Het is druk in Lauwersoog, met veel auto's en een luide fanfare. De fanfare komt uit een kampeerbus. | warm en nuchter, met een glimlach | 8 | 3 |
| nw_land_040 | Omroeper Hayo Prins | Op de weg bij Ulrum ligt een paar hooibalen. Ze liggen er rustig en vragen niets, dus laat ze maar. | warm en nuchter, met een glimlach | 8.8 | 3 |
| nw_land_041 | Omroeper Hayo Prins | In Winsum is een dorpsfeest met een draaimolen en een oude zanger. Hij zingt al veertig jaar hetzelfde lied, en het wordt mooier. | warm en nuchter, met een glimlach | 10.1 | 3 |
| nw_land_042 | Omroeper Hayo Prins | De eierkraam in Warffum is open. Iedere dag verse eieren, en iedere dag een nieuw verhaal over de kip. | warm en nuchter, met een glimlach | 8.4 | 3 |
| nw_land_043 | Omroeper Hayo Prins | In Zoutkamp is de garnalenvloot teruggekeerd. De garnalen lijken tevreden, de vissers ook, het meeuwenkoor ook. | warm en nuchter, met een glimlach | 7.2 | 3 |
| nw_land_044 | Omroeper Hayo Prins | De dijk bij de Dollard wordt nagekeken. De dijk blijft, wat hij is: hoog, lang en weinig spraakzaam. | warm en nuchter, met een glimlach | 8 | 3 |
| nw_land_045 | Omroeper Hayo Prins | In Leek is de pompoenenwedstrijd gewonnen door een pompoen die in een kruiwagen paste. Dat was precies de bedoeling. | warm en nuchter, met een glimlach | 8.4 | 3 |
| nw_land_046 | Omroeper Hayo Prins | Boer Harm uit Doezum heeft zijn trekker versierd voor de dorpsoptocht. Er zit een koe op die dat niet had verwacht. | warm en nuchter, met een glimlach | 9.3 | 3 |
| nw_land_047 | Omroeper Hayo Prins | De molen bij Noordhorn draait. De molenaar zegt dat het een goed gevoel is als alles beweegt, behalve hij. | warm en nuchter, met een glimlach | 8.4 | 3 |
| nw_land_048 | Omroeper Hayo Prins | Op de wierde bij Ezinge is een oude pot gevonden. Hij was leeg, maar de archeoloog hoorde de geschiedenis nog zachtjes gonzen. | warm en nuchter, met een glimlach | 9.7 | 3 |
| nw_land_049 | Omroeper Hayo Prins | In Veendam wordt een paardenmarkt gehouden. Er is meer gepraat dan gekocht, en dat is precies zoals het hoort. | warm en nuchter, met een glimlach | 8.4 | 3 |
| nw_land_050 | Omroeper Hayo Prins | De zeehonden bij Lauwersoog liggen in de zon. Wie kijkt, houdt afstand, wie zwaait, krijgt soms een zwaai terug. | warm en nuchter, met een glimlach | 8.4 | 3 |
| nw_land_051 | Omroeper Hayo Prins | Wereldnieuws, in gewone woorden. In Italië is de tomaat dit jaar rijker dan ooit. De tomaten zeggen het zelf ook. | warm en nuchter, met een glimlach | 8.8 | 3 |
| nw_land_052 | Omroeper Hayo Prins | In Frankrijk is een kaas zo oud dat hij een pensioen krijgt. Hij gaat het niet opmaken, hij ruikt er al naar. | warm en nuchter, met een glimlach | 9.7 | 3 |
| nw_land_053 | Omroeper Hayo Prins | Een Zwitserse koe heeft een bel gekregen die klinkt als een orgel. Haar buurkoeien zijn jaloers, maar toch ook een beetje trots. | warm en nuchter, met een glimlach | 9.7 | 3 |
| nw_land_054 | Omroeper Hayo Prins | In Engeland is een weiland uitgeroepen tot nationaal monument. De koeien weten het nog niet, de schapen wel. | warm en nuchter, met een glimlach | 8 | 3 |
| nw_land_055 | Omroeper Hayo Prins | In Canada is een bever aan het werk gegaan aan een nieuwe dam. De bever noemt het huisvlijt, de buren noemen het lawaai. | warm en nuchter, met een glimlach | 10.1 | 3 |
| nw_land_056 | Omroeper Hayo Prins | In Argentinië is een boer begonnen met een eigen weerbericht. Hij heeft er twee woorden voor: kijk omhoog. | warm en nuchter, met een glimlach | 8 | 3 |
| nw_land_057 | Omroeper Hayo Prins | Op een eiland in de Stille Oceaan is een nieuwe koe geboren. De dorpelingen vieren het met een feest dat al drie dagen duurt. | warm en nuchter, met een glimlach | 10.5 | 3 |
| nw_land_058 | Omroeper Hayo Prins | In Denemarken heeft een boer een windmolen op zijn dak gezet. Hij weet nog niet of hij nu boer of stroombedrijf is. | warm en nuchter, met een glimlach | 9.7 | 3 |
| nw_land_059 | Omroeper Hayo Prins | Een zeilschip uit Portugal stak de oceaan over zonder GPS. De kapitein zei dat hij de sterren vertrouwde, en een beetje de wind. | warm en nuchter, met een glimlach | 10.1 | 3 |
| nw_land_060 | Omroeper Hayo Prins | En tot slot, van de andere kant van de wereld: ook daar groeit het gras, en ook daar vindt iemand het te lang. | warm en nuchter, met een glimlach | 10.1 | 3 |
| nw_jong_001 | Nieuwslezeres Maaike | Nieuws! In Stad is de dag begonnen. Er rijden fietsen, er rijden steps, en het is nu al een beetje te druk, maar leuk druk. | snel en energiek, jong | 10.9 | 3 |
| nw_jong_002 | Nieuwslezeres Maaike | Op de Grote Markt staat een nieuwe graffitimuur, volgens de gemeente een legale. Volgens de muur ook, maar die zegt niks. | snel en energiek, jong | 9.3 | 3 |
| nw_jong_003 | Nieuwslezeres Maaike | In Paddepoel is een skatepark gebouwd. De helling is hoog, de trucs zijn hoger en de pleisters staan klaar. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_004 | Nieuwslezeres Maaike | Bij het Noorderplantsoen is een stepwedstrijd gehouden. De winnaar had geen helm, maar wel een geweldig kapsel. | snel en energiek, jong | 7.6 | 3 |
| nw_jong_005 | Nieuwslezeres Maaike | De Vismarkt krijgt een streetfoodavond. Het wordt gezellig, vet en heel lekker, en de meeuwen hebben er geld voor over. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_006 | Nieuwslezeres Maaike | In Helpman wordt een nieuwe fatbike getest. De proefrijder zegt dat hij gaat als een raket, de lantaarnpaal heeft nog geen mening. | snel en energiek, jong | 9.7 | 3 |
| nw_jong_007 | Nieuwslezeres Maaike | De Martinitoren is vannacht voor het eerst met lichtjes versierd. De toren vond het prima, de duiven keken even op. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_008 | Nieuwslezeres Maaike | Op het Academiegebouw hangt een groot spandoek: Mag het ook zomer zijn? Het antwoord is: ja, altijd. | snel en energiek, jong | 7.6 | 3 |
| nw_jong_009 | Nieuwslezeres Maaike | De studenten van Stad hebben een eigen festival met drie podia en één echte kroket. Hij wordt verdeeld, maar eerlijk. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_010 | Nieuwslezeres Maaike | Aan de Diepenring is een nieuw koffiebarretje open. Het heeft zeven soorten koffie en één stoel, die je moet delen. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_011 | Nieuwslezeres Maaike | Sport! VV Paddepoel won met vier drie. De spits maakte twee goals en een grote, rare sprong die niet telde. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_012 | Nieuwslezeres Maaike | Op Kardinge was het gisteren feest. Honderd kinderen op het strand, vijftig schepjes, en één slimme meeuw met een ijsje. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_013 | Nieuwslezeres Maaike | De streetbasketbalcompetitie is begonnen. De ballen stuiteren, de schoenen piepen en de drankjes zijn koud. | snel en energiek, jong | 6.8 | 3 |
| nw_jong_014 | Nieuwslezeres Maaike | Een vlogger uit Stad probeert alle bruggen over de Diepenring te springen. Het lukt hem tot nu toe bij vier. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_015 | Nieuwslezeres Maaike | De nieuwe padelbaan bij de Zernike is vol. Wie nog wil spelen, moet eerst een leuke bijnaam bedenken. | snel en energiek, jong | 8 | 3 |
| nw_jong_016 | Nieuwslezeres Maaike | Bij de skatehal werd een trucje gedaan dat nog geen naam heeft. De jury vroeg om herhaling, de skater om een pleister. | snel en energiek, jong | 9.7 | 3 |
| nw_jong_017 | Nieuwslezeres Maaike | De hardloopclub trainde in het donker met lichtgevende veters. Iedereen kwam aan, de veters straalden nog even na. | snel en energiek, jong | 8 | 3 |
| nw_jong_018 | Nieuwslezeres Maaike | Een kitesurfer bij Lauwersoog vloog gisteren een meter of drie boven het water. Het publiek schreeuwde, de meeuwen niet. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_019 | Nieuwslezeres Maaike | De zaalvoetbalcompetitie heeft een nieuwe leider. Hij heet DJ Bonkie, maar zijn echte naam is nog onbekend. Het is toch zijn bijnaam die scoort. | snel en energiek, jong | 10.5 | 3 |
| nw_jong_020 | Nieuwslezeres Maaike | Op het Kardingerplas wordt gesuft. Wie omviel, kwam er schoon uit, het water was warm en vriendelijk. | snel en energiek, jong | 7.6 | 3 |
| nw_jong_021 | Nieuwslezeres Maaike | Het weer. Zon, zon en nog meer zon. Vijfentwintig graden, een lichte bries en een lucht zo blauw dat je er zelf van opknapt. | snel en energiek, jong | 10.5 | 3 |
| nw_jong_022 | Nieuwslezeres Maaike | Vanmiddag wordt het zomers warm. Doe je zonnebril op, smeer je neus in en zet de muziek zo hard als je durft. | snel en energiek, jong | 9.7 | 3 |
| nw_jong_023 | Nieuwslezeres Maaike | Het wordt vanavond een mooie zonsondergang boven de Diepenring. Neem een biertje, of een limonade, en zit een uur stil. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_024 | Nieuwslezeres Maaike | Er is een kans op een bui, maar de wolken zijn nog aan het uitzoeken of ze er zin in hebben. | snel en energiek, jong | 9.3 | 3 |
| nw_jong_025 | Nieuwslezeres Maaike | Het is zo warm dat het asfalt zachtjes meebeweegt. Geen paniek, het is gewoon zomer. | snel en energiek, jong | 6.8 | 3 |
| nw_jong_026 | Nieuwslezeres Maaike | Er staat een zacht briesje, precies genoeg om je haar goed te laten zitten en je ijsje niet te laten smelten. | snel en energiek, jong | 9.3 | 3 |
| nw_jong_027 | Nieuwslezeres Maaike | Alle terrassen in Stad staan vol, behalve de terrassen die nog dicht zijn. Die zijn dicht omdat de eigenaar op een terras zit. | snel en energiek, jong | 10.1 | 3 |
| nw_jong_028 | Nieuwslezeres Maaike | Vanavond is het droog en lekker. Een perfecte avond om buiten te zijn, en een nog betere om dat ook echt te doen. | snel en energiek, jong | 10.1 | 3 |
| nw_jong_029 | Nieuwslezeres Maaike | De zon gaat vandaag pas laat onder. Wie nog wil dansen, kan dus nog even doorgaan. | snel en energiek, jong | 7.2 | 3 |
| nw_jong_030 | Nieuwslezeres Maaike | Het is vandaag de heetste dag van de week. De koelkast heeft eindelijk zijn moment. | snel en energiek, jong | 6.8 | 3 |
| nw_jong_031 | Nieuwslezeres Maaike | Verkeer. Op de Ringweg staat een lange rij bij de afrit Hereweg. Zet de muziek harder, dan lijkt het korter. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_032 | Nieuwslezeres Maaike | De Krolbrug is open en iedereen kijkt. Er vaart een kano met zeven mensen, en ze zingen allemaal een andere kant op. | snel en energiek, jong | 9.7 | 3 |
| nw_jong_033 | Nieuwslezeres Maaike | Op de fietsroute naar Paddepoel is een ruzie over een fietsbel. De bel heeft gewonnen, de fietser is nog bezig. | snel en energiek, jong | 8.8 | 3 |
| nw_jong_034 | Nieuwslezeres Maaike | Op de Korreweg rijdt een bakfiets vol vrienden. De bakfiets heeft voorrang, want hij is groter en rijdt vrolijker. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_035 | Nieuwslezeres Maaike | Bij het Hoendiep staat een stoplicht op oranje. Hij weet niet of hij wil, en wij ook niet. | snel en energiek, jong | 8 | 3 |
| nw_jong_036 | Nieuwslezeres Maaike | De bus naar Zernike is propvol. Als u erin past, bent u een held, en anders bent u op tijd te voet. | snel en energiek, jong | 9.7 | 3 |
| nw_jong_037 | Nieuwslezeres Maaike | Op de Hereweg is een stepfile. Het zijn vijf steps en een grote stepper met een geweldige snor. | snel en energiek, jong | 8 | 3 |
| nw_jong_038 | Nieuwslezeres Maaike | De snelweg richting Zuidhorn is gelukkig rustig. Zet je auto op cruise control, en je playlist op afspelen. | snel en energiek, jong | 8 | 3 |
| nw_jong_039 | Nieuwslezeres Maaike | Vandaag is er een toeterrace op de Ringweg. De winnaar is het meest hardnekkig, niet het hardst. | snel en energiek, jong | 7.6 | 3 |
| nw_jong_040 | Nieuwslezeres Maaike | Er is weer iemand bij de afslag Lauwersoog vergeten af te slaan. Hij is inmiddels in Duitsland, maar het gaat goed met hem. | snel en energiek, jong | 10.1 | 3 |
| nw_jong_041 | Nieuwslezeres Maaike | In Winsum is een festival met een draaimolen en een hele grote speaker. Het lijkt alsof de dijk meetrilt. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_042 | Nieuwslezeres Maaike | De eierkraam in Warffum heeft nu ook een eigen playlist. De kippen vinden het mooi, de eieren zijn er niet beter van geworden. | snel en energiek, jong | 10.1 | 3 |
| nw_jong_043 | Nieuwslezeres Maaike | In Zoutkamp is een strandfeest. Er is een DJ, een kraam met garnalen en een bult zand die danst. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_044 | Nieuwslezeres Maaike | Bij de Dollard is een nieuwe fietsroute geopend. Je rijdt langs de dijk, en de dijk rijdt in je hoofd mee. | snel en energiek, jong | 9.3 | 3 |
| nw_jong_045 | Nieuwslezeres Maaike | In Leek heeft een jongen een traktor omgebouwd tot disco. De tractor draait mee op de beat, en de koeien verdelen het publiek. | snel en energiek, jong | 10.1 | 3 |
| nw_jong_046 | Nieuwslezeres Maaike | Op het Wad is een nieuwe wandelroute uitgezet. Je loopt over zand, schelpen en iets waar je liever niet op let. | snel en energiek, jong | 9.3 | 3 |
| nw_jong_047 | Nieuwslezeres Maaike | In Zuidhorn is een marktkraam geopend die alleen sokken verkoopt. Hij zegt dat hij het niet erg vindt, en de sokken ook niet. | snel en energiek, jong | 10.1 | 3 |
| nw_jong_048 | Nieuwslezeres Maaike | Het dorpsfeest in Doezum is een succes. Er is dansen, een kraam met pannenkoeken en één hele grote slinger. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_049 | Nieuwslezeres Maaike | In Veendam is een nieuwe skatebaan geopend. De opening duurde twee uur, de eerste val twee seconden. | snel en energiek, jong | 7.6 | 3 |
| nw_jong_050 | Nieuwslezeres Maaike | Aan de kust bij Lauwersoog ligt een zeehond die zich laat fotograferen. Hij heeft al drieduizend vrienden. | snel en energiek, jong | 7.6 | 3 |
| nw_jong_051 | Nieuwslezeres Maaike | Wereldnieuws! In Japan is een robot begonnen aan een danscursus. Hij heeft nog twee linkervoeten en een goede beat. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_052 | Nieuwslezeres Maaike | In Amerika is een foodtruck uitgeroepen tot de beste ter wereld. Hij heeft drie wielen en verkoopt alleen zomer. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_053 | Nieuwslezeres Maaike | In Brazilië is een carnavalsoptocht gehouden met tweeduizend trommelaars. Je hoort het tot in Stad, als je goed luistert. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_054 | Nieuwslezeres Maaike | In Australië is een kangoeroe de snelweg opgesprongen. Hij gaf voorrang, en reed met een glimlach door. | snel en energiek, jong | 7.6 | 3 |
| nw_jong_055 | Nieuwslezeres Maaike | Op een eiland in de Stille Oceaan is een nieuwe golf ontdekt. Hij is groot, hij is blauw en de surfers dromen er al van. | snel en energiek, jong | 10.9 | 3 |
| nw_jong_056 | Nieuwslezeres Maaike | Een band uit Zweden heeft een nummer opgenomen met enkel kookgerei. Het klinkt als een feestje in een keuken, en dat is het ook. | snel en energiek, jong | 10.5 | 3 |
| nw_jong_057 | Nieuwslezeres Maaike | In India is een dansfilm gedraaid van zes uur. Het publiek zat erbij en danste mee, de popcorn ook. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_058 | Nieuwslezeres Maaike | In Spanje is een gitaarwedstrijd gewonnen door een man die ook met zijn tenen speelt. Hij zegt dat zijn voeten hem dankbaar zijn. | snel en energiek, jong | 10.1 | 3 |
| nw_jong_059 | Nieuwslezeres Maaike | Een astronaut heeft vanuit de ruimte een foto gemaakt van Groningen. Hij zegt dat hij vooral de bietenvelden zag. | snel en energiek, jong | 8.4 | 3 |
| nw_jong_060 | Nieuwslezeres Maaike | En tot slot, van heel ver: iemand heeft een nieuw dansje bedacht. Het heet het zomerhoppertje, en het is al bijna wereldberoemd. | snel en energiek, jong | 9.7 | 3 |
| nw_zwaar_001 | Omroeper Hayo Prins | Nieuws, rauw en zonder omweg. De Martinitoren staat er nog. Hij zegt niets, maar hij kijkt streng. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_002 | Omroeper Hayo Prins | Op de Grote Markt wordt een podium gebouwd voor een concert van zware gitaren. De bomen trillen al, de duiven zijn weg. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_003 | Omroeper Hayo Prins | In Paddepoel is een garage geopend voor motoren met veel kabaal. De buren willen niet klagen, ze luisteren mee. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_004 | Omroeper Hayo Prins | De Vismarkt is vol. De vissen zijn weg, de mensen zijn gebleven, de meeuwen eisen een eerlijke verdeling. | rauw en droog, diepe stem | 8 | 4 |
| nw_zwaar_005 | Omroeper Hayo Prins | Bij het Noorderplantsoen heeft een band in de open lucht gespeeld. Het gras lag er nog, de bladeren lagen plat. | rauw en droog, diepe stem | 8.8 | 4 |
| nw_zwaar_006 | Omroeper Hayo Prins | Aan de Korreweg heeft een tatoeëerder zijn zaak geopend. Zijn eerste klant liet een tractor op de arm zetten. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_007 | Omroeper Hayo Prins | Op de Diepenring ligt een bootje met een grote speaker. Het schommelt, het dreunt, de bruggen houden zich vast. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_008 | Omroeper Hayo Prins | In Helpman is een winkel in leren jassen failliet gegaan, omdat het te warm was. Ze zijn er hartelijk om uitgelachen. | rauw en droog, diepe stem | 9.3 | 4 |
| nw_zwaar_009 | Omroeper Hayo Prins | Een groep fietsers in zwarte shirts reed vandaag door het centrum. Ze zeiden niets, ze keken alleen, en het was goed. | rauw en droog, diepe stem | 9.3 | 4 |
| nw_zwaar_010 | Omroeper Hayo Prins | Op de Grote Markt is een kroket zo groot gebakken dat hij een naam kreeg: de Zware. Hij was snel op. | rauw en droog, diepe stem | 9.3 | 4 |
| nw_zwaar_011 | Omroeper Hayo Prins | Sport. De voetbalclub uit Oosterpark won met een stevige tackle en een nog steviger doelpunt. De bal is nog niet teruggevonden. | rauw en droog, diepe stem | 9.3 | 4 |
| nw_zwaar_012 | Omroeper Hayo Prins | Een vrachtwagenrace is gehouden op het industrieterrein bij de Eemshaven. De winnaar reed rond zonder te remmen, de verliezer zonder te kijken. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_013 | Omroeper Hayo Prins | De sleepwedstrijd in Leek was een groot succes. Een zware tractor trok een nog zwaardere kar en kwam er mooi mee weg. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_014 | Omroeper Hayo Prins | Een worstelaar uit Stad nam het op tegen een stier. De stier won, maar de worstelaar bleef staan. | rauw en droog, diepe stem | 8 | 4 |
| nw_zwaar_015 | Omroeper Hayo Prins | De boksclub van Helpman zoekt nieuwe leden. Wie meedoet, krijgt handschoenen, een bidon en een nette uitleg over bukken. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_016 | Omroeper Hayo Prins | Bij Kardinge werd een rondje gerend met een zware rugzak. De rugzak won, de rest strompelde na. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_017 | Omroeper Hayo Prins | Een gewichtheffer in Zoutkamp tilde een anker. Het anker was blij dat het weer eens werd opgemerkt. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_018 | Omroeper Hayo Prins | De motorcrosswedstrijd bij Eelde is begonnen. De modder is er niet, het stof des te meer, en iedereen zit er goed in. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_019 | Omroeper Hayo Prins | Op de terp bij Ezinge is een touwtrekwedstrijd gehouden. De sloot won, want daar viel iedereen in. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_020 | Omroeper Hayo Prins | Een stuntman reed gisteren over de Krolbrug toen hij openging. De brugwachter zei dat hij gewoon even op de knop drukte. | rauw en droog, diepe stem | 9.3 | 4 |
| nw_zwaar_021 | Omroeper Hayo Prins | Het weer. Hete zon, een lichte wind en geen wolk. Een uitgelezen dag voor zware muziek en korte mouwen. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_022 | Omroeper Hayo Prins | Het wordt vandaag zesentwintig graden. Zet de ramen open en de versterker op elf. | rauw en droog, diepe stem | 6.3 | 4 |
| nw_zwaar_023 | Omroeper Hayo Prins | Vanavond komt er onweer, maar het onweer blijft weg. Het wil niet concurreren met onze muziek. | rauw en droog, diepe stem | 7.2 | 4 |
| nw_zwaar_024 | Omroeper Hayo Prins | Boven de Dollard hangt een zware, rode zon. Wie er naar kijkt, hoort vanzelf een gitaarsolo. | rauw en droog, diepe stem | 7.2 | 4 |
| nw_zwaar_025 | Omroeper Hayo Prins | Het is heet in Stad. De ijsjes smelten, de bassen niet. | rauw en droog, diepe stem | 5.1 | 4 |
| nw_zwaar_026 | Omroeper Hayo Prins | De wind komt uit het noordwesten, hard en zout. Hij past bij ons, en wij bij hem. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_027 | Omroeper Hayo Prins | Geen regen, geen wolken, alleen zomer. De zonnebrandolie is uitverkocht, de koude drankjes ook. | rauw en droog, diepe stem | 6.3 | 4 |
| nw_zwaar_028 | Omroeper Hayo Prins | Een warme avond met een zware lucht. Je voelt het in je borst, ook als je geen bas hoort. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_029 | Omroeper Hayo Prins | Vandaag wordt het zonnig en stoffig. De wegen zijn droog en de rijders zijn trots. | rauw en droog, diepe stem | 6.8 | 4 |
| nw_zwaar_030 | Omroeper Hayo Prins | De zon staat op haar hoogst. Wie haar aankijkt, krijgt een traantje, maar dat komt van de zon. | rauw en droog, diepe stem | 8 | 4 |
| nw_zwaar_031 | Omroeper Hayo Prins | Verkeer. Op de Ringweg rijdt een konvooi van motoren. Houd uw rechterkant, en uw hart tegen het geluid. | rauw en droog, diepe stem | 8 | 4 |
| nw_zwaar_032 | Omroeper Hayo Prins | Bij Zuidhorn staat een vrachtwagen met gitaren. Hij is vol, hij is zwaar en hij rijdt dus voorzichtig. | rauw en droog, diepe stem | 8 | 4 |
| nw_zwaar_033 | Omroeper Hayo Prins | De Krolbrug is open voor een zwaar schip. Het schip heet Veenbrand, en het ziet er zwart en trots uit. | rauw en droog, diepe stem | 8.8 | 4 |
| nw_zwaar_034 | Omroeper Hayo Prins | Op de Hereweg staat een tractor met extra uitlaat. Het is zijn beste dag tot nu toe. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_035 | Omroeper Hayo Prins | Bij de Eemshaven is het druk met containers. Ze staan er, ze stapelen op, ze zeggen niets. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_036 | Omroeper Hayo Prins | De snelweg richting Leek is vrij. Een goede dag voor een lange rit en een korte pauze. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_037 | Omroeper Hayo Prins | Het is druk op de dijk bij Zoutkamp. Er rijden vier motoren, een trekker en een eenzame fietser met een grote baard. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_038 | Omroeper Hayo Prins | Op de Korreweg staat een stoplicht stuk. De fietsers hebben het zelf opgelost met een hardnekkige blik. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_039 | Omroeper Hayo Prins | Bij Lauwersoog zijn de wegen leeg. De wind slaat zacht tegen de auto's, een gitaarstem in de verte. | rauw en droog, diepe stem | 8 | 4 |
| nw_zwaar_040 | Omroeper Hayo Prins | Er is een file bij de afslag Paddepoel. De muziek staat hard, dus de wachttijd lijkt korter, en veel hoger. | rauw en droog, diepe stem | 8.8 | 4 |
| nw_zwaar_041 | Omroeper Hayo Prins | In Winsum is een dorpsfeest met een hardrock-orkest. De molen draait mee, de koeien zijn naar de achterste weide verhuisd. | rauw en droog, diepe stem | 8.8 | 4 |
| nw_zwaar_042 | Omroeper Hayo Prins | De eierkraam in Warffum ligt op de route van een motorclub. De eieren zijn nog heel, de motoren ook, dus alles goed. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_043 | Omroeper Hayo Prins | In Zoutkamp is de garnalenvloot uitgevaren met een zware zang. Het water trilt, de garnalen zwemmen er hoog overheen. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_044 | Omroeper Hayo Prins | De dijk bij de Dollard wordt gekeurd door een man met een hamer. Hij tikt, luistert en zegt: goed gebouwd, goed gespeeld. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_045 | Omroeper Hayo Prins | In Leek is een smid begonnen met gitaren van ijzer. Ze zijn zwaar en klinken als een weiland dat nadenkt. | rauw en droog, diepe stem | 8.8 | 4 |
| nw_zwaar_046 | Omroeper Hayo Prins | Op het Wad worden zware lieren getest voor een nieuwe sleepboot. De zeehonden kijken toe, ze zijn onder de indruk. | rauw en droog, diepe stem | 8.8 | 4 |
| nw_zwaar_047 | Omroeper Hayo Prins | In Zuidhorn is de voorste rij van het concert al om negen uur bezet. De vorige rij is nog van gisteren. | rauw en droog, diepe stem | 9.3 | 4 |
| nw_zwaar_048 | Omroeper Hayo Prins | De molen bij Noordhorn draait traag en zwaar. De molenaar zegt dat het zijn favoriete ritme is. | rauw en droog, diepe stem | 7.6 | 4 |
| nw_zwaar_049 | Omroeper Hayo Prins | In Veendam is een bar geopend met ruim honderd bieren, allemaal zonder alcohol, omdat het zomer is en de weg nog lang. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_050 | Omroeper Hayo Prins | Bij Lauwersoog is een nachtelijk kampvuur toegestaan. Er wordt gespeeld op een gitaar met twee snaren, en dat blijkt genoeg. | rauw en droog, diepe stem | 8.8 | 4 |
| nw_zwaar_051 | Omroeper Hayo Prins | Wereldnieuws, rauw. In Finland is een orkest begonnen met een concert van drie dagen. Het publiek mag naar huis, de bassist niet. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_052 | Omroeper Hayo Prins | In IJsland is een gitaar in de vulkaan gevallen. Hij speelde nog een nootje na, en toen werd het stil. | rauw en droog, diepe stem | 8.8 | 4 |
| nw_zwaar_053 | Omroeper Hayo Prins | In Duitsland is een bierfeest gehouden met een zwaar orkest. De blazers hielden het langer vol dan het bier. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_054 | Omroeper Hayo Prins | In Mexico is een gitaar zo groot gebouwd dat er een fietstocht over past. De fietsers vinden het mooi, de snaren minder. | rauw en droog, diepe stem | 9.7 | 4 |
| nw_zwaar_055 | Omroeper Hayo Prins | Een band in Noorwegen heeft een album opgenomen in een grot. Het klinkt als de aarde die zijn keel schraapt. | rauw en droog, diepe stem | 8.8 | 4 |
| nw_zwaar_056 | Omroeper Hayo Prins | In Rusland is een oud schip omgebouwd tot concertzaal. De zaal is bijzonder koel, de muziek bijzonder warm. | rauw en droog, diepe stem | 8 | 4 |
| nw_zwaar_057 | Omroeper Hayo Prins | Op het strand van Hawaï is een gitaarwedstrijd gehouden. De golven hielden de maat, de zon gaf het licht. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_058 | Omroeper Hayo Prins | In China is een gong gemaakt die zo groot is als een huis. Hij is nog niet geslagen, iedereen houdt zijn adem in. | rauw en droog, diepe stem | 10.1 | 4 |
| nw_zwaar_059 | Omroeper Hayo Prins | In Wales is een zware koor gevormd van achthonderd schaapherders. Het klinkt als een heel weiland in de lucht. | rauw en droog, diepe stem | 8.4 | 4 |
| nw_zwaar_060 | Omroeper Hayo Prins | En tot slot, van de andere kant van de aarde: het wordt er ook zomer, en ook daar is het te hard gezet. | rauw en droog, diepe stem | 10.1 | 4 |
