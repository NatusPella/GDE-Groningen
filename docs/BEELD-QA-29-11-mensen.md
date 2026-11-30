# Beeld-QA mensen (29-11)

Opdracht van de eigenaar: test en fix wat je zelf via screenshots kunt testen. Gedaan in het echte spel (headless Chrome, `game/` van deze branch over de prebuilt wereld van doorspeel-28-11, wegwerpprofiel, poort 9152, geen fps-meting). Hulpmiddel: `scripts/qa/people_qa_repl.mjs` (blijvende sessie, JS-opdrachten via een bestand, `__shot(naam)` voor JPEG's). Beelden: `docs/beeld-29-11/qa-mensen/`.

Let op de valkuil van het harnas: `GDE_STAGE_DIR` moet met backslashes (`C:\...`) worden gegeven, anders serveert `chrome_page_harness.mjs` de wereld niet (padvergelijking `startsWith`) en zie je een lege groene vlakte zonder gebouwen, mensen of water.

| # | Onderwerp | Bekeken | Uitkomst |
|---|-----------|---------|----------|
| 1 | Tammo en Tessa | ja | Gezicht, wit oogvlak met iris, lichte glimlach, oranje muts en blauwe hoodie (Tammo), rood jasje en zwart haar (Tessa): goed. Geen fout gevonden. |
| 2 | Koptelefoon van Rikus | ja | FOUT gevonden en gerepareerd: de set hing ondersteboven op zijn schouder (voor-beeld) of was onzichtbaar. Oorzaak: `tick()` in `radiostudio.js` draaide de aliashouder `userData.head` (begint op rotation.z = PI) en klapte daarmee de set om. Na de fix zit hij op de oren met de beugel over het hoofd (zij, voor en cameraschot). |
| 3 | Omgevallen of dode voetgangers | ja (vlak) | Op het Grote Markt-plein liggen aanrijding- en schotlichamen op de grond (kleinste afstand tot de grond 5 tot 7 cm bij ragdoll-deeltjes), niet erin. Helling en stoeprand NIET getest: de grond is in de standaardstand vlak (`?terrain` staat uit) en een nagebootste helling bleek geen geldige test. |
| 4 | T-pose in cutscenes | ja (9 scenes) | M01.intro, M06.intro, M11.3, M15.outro, M23.intro, M27.intro, h3-concierge, h6-cafe, h9-pont: eerste beeld en elk beeld na een snede bekeken of gemeten (armhoek van alle mensen per beeld). Geen T-pose; de hoge armhoek (80 tot 86 graden) in M15.outro en M23.intro is het zwaaiende publiek. Alleen scenes van de cutscript-host; de oudere cutscenes en de openingsfilm zijn niet apart gespeeld. |
| 5 | Zwemmen | ja | Kanaal (Turfsingel) en Lauwersmeer, derde en eerste persoon: hoofd boven water, camera boven water, Tessa zwemt mee. Geen fout. |
| 6 | Hardlopen (linkervoet) | ja (los model) | Tammo met `animateModular` op 6,5 m/s op een vloer: beide voeten wijzen vooruit, geen scheve linkervoet. Niet in het draaiende spel op straat (een loop tegen een muur gaf geen bruikbaar beeld). |
| 7 | Treinpassagiers en perrons | nee | Niet gedaan (tijd). |
| 8 | Weidedieren | deels | Koe en twee paarden (modellen uit `animalmodels.js`) staan op de grond, goede vorm. Schapen en de dieren op echte weilanden in de wereld niet bekeken (de weidedieren zitten in `countryside.js` rond de kaartrand). |
| 9 | Wiebelwerk-kantoor binnen | nee | Niet gedaan: de ingang (gebouw 20095387, Laan Corpus den Hoorn 200) is niet snel te bereiken zonder de verhaalstap. |
| 10 | NPC in de flat bij wachten tot middernacht | nee | Niet gedaan (tijd). |

## Wijziging

- `game/js/radiostudio.js`: `tick()` poseert alleen procedurele botten (`ud.qAlias` slaat over).
- `scripts/headphones_test.mjs`: nieuwe sectie 3, de radiostudio na `tick()` op drie tijden (kappen op oorhoogte). 351/351 ok.

## Raakvlakken

Geen bestanden van andere agents aangepast. Niet gedaan en dus open: items 7, 9 en 10, helling en stoeprand bij 3, schapen bij 8.
