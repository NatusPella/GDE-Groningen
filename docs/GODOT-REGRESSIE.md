# Godot-port: regressiecontrole, ronde e

Stand van 28-12-2026, branch `godot/regressie-e`. Het gaat om de 49 gesloten bugs uit lijst C die in de vorige ronde niet waren bekeken (`godot/regressie/gesloten-c.tsv`) en de open risico's uit de speeltests (`godot/regressie/playtest.tsv`).

Uitslag: **ok** (nagekeken en niet teruggekomen), **hersteld** (kwam terug, nu opgelost), **niet te controleren** (hier niet vast te stellen, met de reden). "Beeld" betekent dat het spel is gedraaid en het beeld is bekeken; "meting" is een tijdelijke meting op de gebakken wereld; "code" alleen lezen. Voorbeelden van de beelden staan in `docs/beeld-godot-regressie/`.

## Gesloten bugs (lijst C)

| Issue | Onderwerp | Uitslag | Hoe vastgesteld |
|---|---|---|---|
| 1612 | Vangnet: hangend venster, volle schijf, instellingen, haperingen | hersteld | Instellingen die niet bewaard konden worden gaven geen melding; nu wel, met test. Volle schijf meldt het spel al. Vangnet bij vastzitten: code, niet bij een gast gecontroleerd. |
| 590 | Opslaan: zes punten | ok | Code: mislukt automatisch opslaan wordt opnieuw geprobeerd. |
| 317 | Gast weet niet wat bewaard wordt | hersteld | De wachtkamer zegt nu wat van een gast bewaard wordt. Niet met twee vensters bekeken. |
| 1557 | Markering buiten de zoekzone | ok | Code: er is geen ontsnapteken; de zoekcirkel staat op zijn plek. Beeld met twee sterren: cirkel op de minikaart. |
| 885 | Grenslijnen op de minikaart trillen | ok | Code: grenzen worden elk beeld uit wereldcoördinaten getekend. Trillen is op een stilstaand beeld niet te zien. |
| 1340 | Auto's zonder banden van dichtbij | ok | Beeld: banden op schaalplaat en in het spel. |
| 1337 | Fietsers: benen en banden | ok | Beeld: rijdersplaten tonen banden en benen op de trappers. Beweging niet als film bekeken. |
| 1336 | Fiets trapt achteruit | ok | Code: trappers en wielen volgen de rijrichting. Beweging niet bekeken. |
| 1047 | Auto's langs gevels en in de sloot | niet te controleren | Meting van 150 s per plek: geen auto in het water of langdurig stil; enkele auto's binnen een gebouwomtrek (mogelijk een doorgang). Een volledige verkeersaudit is er niet in de port. |
| 1201 | Film met zwarte auto en trekker | niet te controleren | De montage met die shot zit niet in de opening van de port; de films met limo en trekker in latere akten zijn niet bekeken. |
| 791 | Index bij vastzittend verkeer | ok (n.v.t.) | Code: het verkeer in de port werkt zonder die index. |
| 547 | Knakker zonder ruiten | niet te controleren | De Knakker kon niet in een testrit worden gezet; het model is niet in beeld bekeken. |
| 543 | Garage-draaischijf met rode blokken | ok | Code: het voorbeeld gebruikt hetzelfde model als de straat. Met een eigen voertuig niet bekeken. |
| 535 | Bussen hobbelen | niet te controleren | Code: één hoogtevraag per net. Een rit is niet gemeten of gefilmd. |
| 389 | Deuren en interieur | ok | Code en beeld: openslaand deurblad met opening, stoelen achter de ruit. Kermisauto's zijn eenvoudige modellen. |
| 244 | Minikaart Ommeland leeg | ok | Beeld: kaart met wegen, water en percelen ver buiten de stad. |
| 223 | Wegen niet in de routegraaf | niet te controleren | Rijstebrijgang is vrij (meting); de dekking van de routegraaf in het noordwesten is niet nagerekend. |
| 165 | Plotseling remmen in het Ommeland | niet te controleren | Op de meetplek in het Ommeland reed geen verkeer. |
| 98 | Voertuigen in de garage thuis | ok | Code: geparkeerde auto's worden binnen geweerd; er is geen weg door de garage. |
| 1514 | Openingsscènes: fietsers, verhuisauto, flat, bord | ok | Beeld: 18 shots van de opening, geen doorsnijdingen. |
| 1470 | Nieuw spel: half geladen eerste beeld | niet te controleren | Beelden op 3, 6 en 10 s gaven een geladen straat; het allereerste beeld is niet vastgelegd. |
| 1440 | Camera bij Tessa toont pilaar | ok | Beeld: verhuisdag toont Tammo, Tessa en de straat. |
| 1338 | Voertuigen en objecten in de intro | ok | Beeld: 18 shots van de opening. |
| 1046 | Stilstand bij het starten | niet te controleren | De pc was tijdens deze ronde vol (andere sessies); een meting zegt dan niets. |
| 1445 | Eindkaart M01: verkeerd doel | ok | Code: de tekst noemt het juiste nieuwe doel. |
| 1700 | Door een woonboot varen | niet te controleren | Vaarroute van stad naar zee is getest; woonboten op de kaart zijn niet afgevaren. |
| 1348 | Door het perron vallen, te snelle treinen | ok (n.v.t.) | Code: op een perron kun je in de port niet staan, instappen gaat vanaf de halte; de treinsnelheid heeft een vaste bovengrens. |
| 1346 | Drempel bij Station Noord | ok | Beeld: de weg onder het perron is vlak. |
| 1335 | Privégarage thuis niet in te gaan | niet te controleren | De port heeft geen garage om in te lopen: voertuigen haal je via het menu bij de voordeur. De plint is een dicht, zichtbaar gebouw. Dit is een verschil met de oude versie. |
| 1031 | Over sloten rijden | ok | Code: een sloot is water en een voertuig erin zinkt. Kartelranden niet bekeken. |
| 1020 | Taxi door een gebouw | niet te controleren | Meting op 56 ritten: 108 van 244.990 punten binnen een gebouwomtrek. Bij het station en in de binnenstad in beeld geen route dwars door een pand gezien; niet elk punt is bekeken. |
| 1018 | Omgeduwde fiets rijdt nog | ok | Code: een gevallen tweewieler rijdt pas na oprapen. |
| 934 | Auto's te snel kapot | ok | Code: schade pas boven dezelfde drempels. Niet uitgereden. |
| 823 | Van 100 naar 0 naast een trekker | niet te controleren | De rit is niet nagespeeld. |
| 765 | Gaten in gevels door doorgangen | ok | Meting: de wegen op de genoemde plekken lopen niet door gebouwen. |
| 747 | Doorgangen en ringwanden | ok | Meting op de gebakken wereld. |
| 533 | Onzichtbare muren en de sluis | niet te controleren | De genoemde plekken zijn niet alle te voet nagelopen. |
| 510 | Plataanlaan: laag dek | ok | Meting: minste doorrijhoogte 3,20 m (was 2,28 m). |
| 509 | Botsingen Kastanjelaan en Bekemaheerd | ok | Meting: beide wegen zijn vrij van obstakels. |
| 501 | Lage overspanningen | ok | Meting: 4,77 en 3,07 m (was 0,52 m). |
| 494 | Overspanning Emmaviaduct | niet te controleren | Laagste meting 2,99 m, mogelijk de voet van een oprit; in beeld geen laag dek gezien. |
| 332 | Garage Knalpot geblokkeerd | ok | Meting: elke garage in de stad heeft vrije plek binnen 20 m. |
| 325 | Slagboom en paal op de Pleiadenbrug | ok | Beeld: de rijbaan is vrij, bomen en palen staan aan de rand. |
| 303 | Bootstoplichten op de weg | ok (n.v.t.) | Code: de port heeft geen bootstoplichten. |
| 284 | Rijstebrijgang te breed | ok | Meting: 5,25 m vrij. |
| 211 | Bus wordt drie busjes | ok | Code: een botsing maakt geen voertuigen bij. |
| 139 | Duif raakt geparkeerde fietsen | ok (n.v.t.) | Code: de duif botst niet met fietsen. |
| 77 | Botsingen met gebouwen in straten | niet te controleren | Geen rij-audit in de port; steekproeven gaven geen obstakel. |
| 53 | Water onder gras | ok | Code en test: water wordt uit het gras gesneden. |

## Risico's uit de speeltests

| Punt | Uitslag | Toelichting |
|---|---|---|
| Rit overslaan met een enkele druk | hersteld | Vasthouden, net als bij een film, met balk; ook voor gasten. Test. |
| Doodgaan of bijna neer zonder beeld | hersteld | Rode rand onder 25 gezondheid. Test. Zwaar ademen of hartslag is er niet. |
| Film overslaan; wapen van medespeler | hersteld | In de vorige ronde; het wapen is nog niet met twee vensters bekeken. |
| Fixes gesloten zonder beeld | niet te controleren | Deze ronde bekeek een deel in beeld; een speelsessie door een mens vervangt het niet. |
| Verhaal volgen; doel als opdracht | niet te controleren | Beeld: het eerste doel is een opdracht met afstand en stippen. Of het verhaal te volgen is kan alleen een speler zeggen. |
| Doelbalk leesbaar | ok | Beeld op 1600x900. Tekstschaal 200% niet bekeken. |
| Pop-in en haperingen; hangs en geheugen | niet te controleren | Geen zinvolle meting op een volle pc. |
| Flikkerende gebouwen | niet te controleren | Stilstaande beelden tonen geen flikkeren. |
| Camera in films; film start te vroeg | niet te controleren | De opening is goed; de latere films en de startstralen zijn niet bekeken of gespeeld. |
| Gedempt zonder aanduiding | niet te controleren | Alleen de instellingenpagina meldt het; op de HUD staat niets. Open punt. |
| Toeter, remgeluid, stemmen, ruis | niet te controleren | Geluid is niet beluisterd. |
| Pop-ups op 720p | hersteld | Beeld: de berichtkaart liep onder de doelbalk; kaarten die niet passen staan nu onder de balk. Test. UI-schaal 1,5 niet voor alle pop-ups bekeken. |
| Kaart: activiteitstypes en lagen | ok | Beeld: de kaart heeft lagen (verhaal, doen, winkels, vervoer, hulp, gebieden, bezit, samen). |
| Soepbezorging zonder terugkoppeling | ok | Code: thermometer op de kaart en een melding bij morsen. |
| Politie: balans | niet te controleren | Alleen in een speelsessie te beoordelen. |
| Gast beweegt schokkerig | niet te controleren | Vraagt twee spelers en een meting over het netwerk. |
| Onzichtbare muren en perron | niet te controleren | Zie 533 en 1348. |
| Treinen | niet te controleren | Treinen staan goed bij Station Noord (beeld); rijden niet gefilmd. |
| Wielen en minikaart | ok | Zie 1336, 1340 en 885. |
| Animaties en gezichten | niet te controleren | Alleen in stilstaande beelden gezien. |
| Nieuw spel en opening samen | niet te controleren | Vraagt twee vensters; niet gedaan. |
| Voortgang en oude saves | niet te controleren | Geen nieuwe controle in deze ronde; de opslagtests dekken het deels. |
| Open buglabel (#1884, #1885, #1556, #1533) | niet te controleren | Open issues, geen regressie van een gesloten bug. |
