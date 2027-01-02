# Godot-versie: nulmeting en beeldregressie

## Nulmeting (issue #1613)

Stand 29-12-2026, branch `godot/issues-1301-1613`. Meten: `bash godot/scripts/measure.sh` (drie keer 90 s vaste route, `--quality=hoog`, 1920x1080, geluid uit).

**Dit is geen rustige meting.** Er draaiden andere agents op de pc: de processorbelasting vlak voor de runs was 57, 31 en 67 procent en het werkgeheugen zat bijna vol. Zie de cijfers als bovengrens en meet opnieuw op een stille pc voordat je er een besluit op baseert.

Machine: Intel i7-11700KF (16 threads), 16 GB, NVIDIA GeForce RTX 3060, Windows 11, Godot 4.8 (Debug-bouw van de oplossing, niet de export).

| | run 1 | run 2 | run 3 |
|---|---|---|---|
| Processorbelasting vooraf | 57 % | 31 % | 67 % |
| Laadtijd tot speelbaar (s) | 27,2 | 24,5 | 21,8 |
| Frames in 90 s | 8523 | 8888 | 9158 |
| Beeldtijd p50 / p95 / p99 (ms) | 9,9 / 15,5 / 19,1 | 9,6 / 14,7 / 17,5 | 9,2 / 14,5 / 17,3 |
| Beeldtijd p99,9 / max (ms) | 34,6 / 230,8 | 29,7 / 85,3 | 27,7 / 35,8 |
| Haperingen boven 50 / 100 ms | 3 / 1 | 2 / 0 | 0 / 0 |
| Tekenwerk CPU / GPU (ms) | 3,7 / 7,1 | 3,5 / 7,1 | 3,4 / 7,1 |
| Draw calls | 2137 | 2168 | 2244 |
| Procesgeheugen max (MB) | 2914 | 2847 | 2994 |
| Videogeheugen max (MB) | 1920 | 1919 | 1921 |
| Beheerde heap aan het eind (MB) | 584 | 1358 | 725 |

### Opruimer (GC)

| | run 1 | run 2 | run 3 |
|---|---|---|---|
| Verzamelingen gen0 / gen1 / gen2 | 92 / 44 / 5 | 94 / 48 / 4 | 95 / 48 / 5 |
| Totale pauze (ms) | 445 | 417 | 415 |
| GC per frame, p99 / max (ms) | 1,5 / 13,4 | 1,2 / 13,1 | 1,3 / 15,0 |

- Instellingen: werkstation-GC, gelijktijdig, `SustainedLowLatency`.
- Van de totale pauze is ongeveer 314 ms één compacterende volledige verzameling; die doet het spel bij het laden expres (`Main.Warm.cs`), niet tijdens het spelen.
- Geen van de haperingen boven 50 ms viel samen met een verzameling of met JIT: de tijd zat buiten de gemeten onderdelen van het spel ("Outside": tekenen, wachten op de kaart of op de pc). De uitschieter van 231 ms kwam één keer voor in drie runs.
- Onderdelen die vaak over hun budget gaan: `Views` (p50 3,8 ms bij een budget van 1,6) en `Fill`.

## Rustige basismeting, Release (issue #1613)

Stand 31-12-2026, main `9b1c2bcba`. Release-export (`audit.sh --release`), 1920x1080, `hoog`, geluid uit, RTX 3060,
i7-11700KF, 16 GB, verder stille pc: andere processen samen gemiddeld 0,05 processorkern (hoogste monster 0,18, elke
10 s tijdens de doorlichtingen), videokaart op ongeveer 1970 MHz. Wegwerpprofiel. Warme shadercache: eerst een
doorlichting van 10 minuten in hetzelfde profiel, daarna de gemeten runs. De gebakken wereld is van 31-12 02:06, van
vlak voor de laatste wijziging aan de onderduikplekken (`73d054c26`).

### Vaste route (`--bench=90`, drie runs, vsync uit)

| | run 1 | run 2 | run 3 |
|---|---|---|---|
| Laadtijd tot speelbaar (s) | 15,8 | 16,6 | 16,0 |
| Frames in 90 s | 9904 | 10021 | 9688 |
| Beeldtijd p50 / p95 / p99 (ms) | 8,7 / 12,1 / 16,3 | 8,6 / 11,3 / 15,8 | 8,9 / 11,9 / 15,9 |
| Beeldtijd p99,9 / max (ms) | 35,6 / 49,7 | 35,7 / 55,0 | 37,0 / 67,5 |
| Haperingen boven 50 / 100 ms | 0 / 0 | 1 / 0 | 2 / 0 |
| Tekenwerk CPU / GPU (ms) | 3,0 / 7,5 | 3,0 / 7,4 | 3,0 / 7,4 |
| Draw calls | 2416 | 2485 | 2401 |
| Procesgeheugen max (MB) | 3842 | 3903 | 3814 |
| Videogeheugen max (MB) | 1989 | 2087 | 2086 |
| Beheerde heap aan het eind (MB) | 1768 | 1808 | 1804 |
| Verzamelingen gen0 / gen1 / gen2 | 35 / 19 / 0 | 37 / 19 / 0 | 39 / 18 / 0 |
| Totale GC-pauze / langste in een beeld (ms) | 311 / 25 | 295 / 26 | 286 / 19 |

Op deze route is het doel (p50 16,8 ms, p99 20 ms, niets boven 100 ms) gehaald. De traagste beelden zitten in
`Actors` (tot 43 ms; budget 2,4 ms, in run 1 bij 6960 van de 9904 beelden overschreden).

### Speelbot, 20 minuten (`audit.sh --release --minutes=20`)

120.383 beelden tijdens het spelen en na sprongen gemeten.

| | tijdens het spelen | vlak na een sprong |
|---|---|---|
| boven 50 ms | 32 | 13 |
| boven 100 ms | 3 | 3 |
| boven 250 ms | 1 (271 ms) | 0 |

- **De eis "geen flinke hangs" is nog niet helemaal gehaald.** De ergste (271 ms) viel samen met het openen van het
  dagboek (1236 nieuwe objecten). De andere twee boven 100 ms tijdens het spelen: een GC bij twee bijbanen (111 en 105 ms,
  waarvan 38 en 40 ms pauze).
- GC over de hele run: 620x gen1 en 360x gen0 blokkerend, 89x gen2 naast het spel (aangevraagd), 66x tijdens een lopende
  gen2; totale pauze 11,6 s (ongeveer 1 procent), langste pauze naast een traag beeld 53 ms; 37 GB toegewezen, heap aan
  het eind 2,2 GB. Het meeluisteren van de doorlichting wijst zelf ook geheugen toe.
- Geheugen van het spel: piek 5,0 GB werkset, 8,0 GB privé.
- Laadtijd tot speelbaar: 19,9 s. De eerste start in het nieuwe profiel (de opwarmrun) deed er **69,8 s** over; waarom
  is niet uitgezocht.
- De opwarmrun (10 minuten): 17 boven 50 ms en 4 boven 250 ms tijdens het spelen (tot 621 ms).

Niet gemeten: de spawnlus, tijd per verhaalstap, Samen spelen (ook niet over internet), andere hardware en
beeldstanden, en het ingepakte programma met de datazips. De koude shadercache staat hieronder (#1993).

### Na de reparaties (issue #2007)

Stand 31-12-2026, zelfde pc, Release-export. De pc was niet stil (andere agents draaiden), dus alleen grote verschillen tellen.

| | voor | na |
|---|---|---|
| Dagboek, tab Gedaan met alle stappen klaar: traagste beeld (ms) | 212 en 199 | onder 50 |
| `Actors` op de vaste route: gemiddeld / p99 (ms) | 3,21 / 7,34 | 0,75 / 2,01 |
| `Actors` boven het budget van 2,4 ms | 7009 van 9991 beelden | 86 beelden |
| `Actors` traagste (ms) | 42 | 34 |

- Dagboek: een lange lijst komt nu over een paar beelden binnen (24 regels, daarna 8 per beeld). Nameten:
  `--open=story:all@5,sheet:journal/1@12 --audit-hitches`.
- `Actors`: het meeste zat in de seinpalen (2,5 ms per beeld, elke 10 m van een blok tegen elke trein). De pieken waren de
  geometrie van een automodel die opnieuw gebouwd werd bij de eerste kentekenplaat en bij elke opgevoerde auto.
- Het eerste dagboek van een spel gaf nog een beeld van 53 tot 78 ms (met een GC). De eerste keer dat een automodel in
  beeld komt kost het klaarzetten in de videokaart soms nog tot ongeveer 35 ms.
- Sinds 1-1-2027 wordt het dagboek achter het laadscherm al een keer opgebouwd. Debug-build, niet stil, een run voor
  en een run na met `--audit=<map> --audit-hitches`: het openen gaf eerst een beeld van 99 ms (+93 nodes), daarna geen
  beeld boven 50 ms. Niet opnieuw gemeten in een Release-export.
- **Niet opgelost:** de GC-pauzes van ongeveer 40 ms tijdens bijbanen; niet opnieuw gemeten.

## Haperingen tijdens het rijden (issues #1919, #1993, #2007)

Stand 02-01-2027, op `70e2936d7`. Release-export, `hoog`, 1920x1080, geluid uit, RTX 3060, i7-11700KF, 16 GB, voor en
na om en om in één speltijdslot (andere agents bouwden tussendoor, dus niet zo stil als de basismeting hierboven).
`--demo --bench=90`; "koud" is een leeg profiel (de cache van de videokaartdriver blijft). Per cel: langste beeld in
ms / beelden boven 50 ms / boven 100 ms.

| Run | voor | na |
|---|---|---|
| koud | 326 / 2 / 2, 337 / 2 / 2 | 46 / 0 / 0 |
| warm | 341 / 3 / 1, 129 / 3 / 2, 142 / 4 / 2, 390 / 5 / 4, 138 / 4 / 2, 126 / 3 / 2 | 372 / 3 / 1, 69 / 1 / 0 |
| Grote Markt (`--at=190,30 --bench=45`), twee keer | 30 / 0 / 0, 32 / 0 / 0 | 29 / 0 / 0, 32 / 0 / 0 |

Het dagboek openen (`--open=story:all@5,sheet:journal/1@12`): langste beeld 38 ms.

Drie oorzaken, elk achter het laadscherm of naast de beeldlus gezet:

- de shader van het vee in de verte (`herd_walk`) werd pas bij de eerste kudde geladen en gecompileerd: beelden van
  ongeveer 125 ms en 300 tot 650 ms;
- het eerste openspringende portier bouwde zijn model in het beeld (65 tot 85 ms, ruim 20 MB): dat gebeurt nu op een
  werkdraad, tot dan blijft het dichte model staan;
- rook en vonken worden vooraf een keer getekend.

Wat blijft:

- in een deel van de warme runs nog één beeld van ongeveer 370 ms met twee specialisatieshaders (ook voor de wijziging,
  384 ms). Vermoedelijk wacht het tekenen op de ene werkdraad (zie hieronder); niet bewezen.
- Procesgeheugen: de toenmalige norm van 2 GB is niet gehaald en deze wijziging verandert er niets aan. Die norm is op
  02-01-2027 door de eigenaar losgelaten: nu hooguit 6,5 GB, met behoud van de zichtafstand (ADR 0135). Piek 3,4 GB werkset, na het
  laden 5,6 GB privé, waarvan videogeheugen 2,1 GB en beheerde heap 1,2 GB (`spel.log` noemt die nu per laadstap). Het
  grootste deel zit in de tegels van de wereld en de gegevens voor verkeer en routes; onder 2 GB vraagt een andere opzet
  (korter zicht of andere dataopslag), geen instelling. `GCConserveMemory=7` scheelde ongeveer 50 MB heap.

## Beeldregressie (issue #1301)

`bash godot/scripts/image_regression.sh` speelt de gebouwde versie langs de dertien punten in `godot/regressie/camerapunten.json` (vaste dag, tijd en weer) en vergelijkt elk beeld (384x216) met de referentie in `godot/regressie/beelden/` (samen ongeveer 1,5 MB). Een afwijking is SSIM onder 0,90 of meer dan 2 procent slechte blokken; verschilbeelden komen in `diff/` in de uitvoermap.

- Bijwerken na een bedoelde verandering: eerst kijken, dan `--update` (eventueel met `--only=a,b`).
- Alle punten worden altijd gemaakt; `--only` beperkt alleen wat vergeleken of bijgewerkt wordt. Een los punt maken geeft een ander moment en dus andere beelden.
- Wat beweegt (voorbijgangers, winkelpersoneel, het reuzenrad) verschilt per run. Met het reuzenrad in beeld kwam de Grote Markt boven de grens (2,8 procent); daarom kijken die twee punten er nu langs. Daarna gaf een paar volledige runs geen slechte blokken. `binnen-winkel` haalde eerder 1,4 procent door het lopende personeel: bij een afwijking eerst naar het beeld kijken.
- De referenties horen bij deze pc, kwaliteit `hoog` en de gebakken wereld van ronde 14. Na een nieuwe wereld of op een andere videokaart moeten ze opnieuw.
- Draait niet in CI: er is een videokaart en de gebakken wereld voor nodig.

## Koude shadercache (issue #1993)

Stand 31-12-2026, Release-export (`audit.sh`-route province, rooms, story, menus; 10 minuten, 1920x1080, RTX 3060,
geluid uit, een run per rij). Koud: lege gebruikersmap en lege NVIDIA-cache (`__GL_SHADER_DISK_CACHE_PATH`).
Beelden tijdens het spelen, niet vlak na een sprong.

| Run | > 50 ms | > 150 ms | > 250 ms | Eerste eigen beeld |
|---|---|---|---|---|
| koud, 1 werkdraad (nu) | 24 | 8 | 5 (max 525 ms) | 12,9 s |
| warm, 1 werkdraad | 3 | 0 | 0 | 2,2 s |
| koud, alle werkdraden | 7 | 0 | 0 | 3,4 s |
| koud, 1 werkdraad, cullen en tekenlijsten niet op de pool | 25 | 7 | 5 | 9,5 s |

De haperingen komen dus van de koude cache in combinatie met de ene werkdraad. Meer draden kan niet: van 60 koude
starts met alle draden (`override.cfg` naast het programma) crashten er 20 (segfault bij het opstarten, voor de
C#-code draait); met 1 draad 0 van de 15. De renderdrempels (`threaded_cull_minimum_instances`,
`threaded_render_minimum_instances`) helpen niet. Een veilige oplossing vraagt dat de engine glslang niet tegelijk
draait (eigen Godot-build of een reparatie bij Godot); daarna kan `max_threads.windows` terug naar -1.
