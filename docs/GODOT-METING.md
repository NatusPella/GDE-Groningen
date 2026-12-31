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
