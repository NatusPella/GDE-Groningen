# Referentiehardware: de mediane Steam-pc (19-12-2026)

> Bij ADR [0079](../.specs-fire/standards/adr/0079-dertig-fps-op-de-mediane-steam-pc.md): het spel dipt nooit onder 30 fps op deze pc (harde grens); sinds 21-12 is het doel stabiel 60 fps op dit profiel, zie ADR [0095](../.specs-fire/standards/adr/0095-stabiel-60-fps-doel.md). De getallen
> staan als data in `scripts/perf/referentie.json`; dit document is de onderbouwing. Alle bronnen zijn openbaar en zonder account gelezen op 19-12-2026.

## Bronnen

- **Steam Hardware & Software Survey, november 2026** (de laatste maand op 19-12): <https://store.steampowered.com/hwsurvey/Steam-Hardware-Software-Survey-Welcome-to-Steam>
- **PassMark CPU Single Thread Rating:** <https://www.cpubenchmark.net> (per CPU de pagina `cpu.php?cpu=<naam>`)
- **PassMark Average G3D Mark:** <https://www.videocardbenchmark.net/high_end_gpus.html>

De Steam-enquête is opt-in en meet respondenten, niet alle pc's; de verschuivingen van maand tot maand zijn soms groot. PassMark meet DirectX en
synthetische last, het spel draait WebGL via ANGLE: de verhoudingen zijn een benadering (zie "Onzekerheid").

## Wat Steam zegt (november 2026)

| onderdeel | verdeling (aandeel van de systemen) | mediaan |
|---|---|---|
| fysieke kernen | 2: 2,7% · 4: 12,1% · 6: 27,1% · 8: 29,0% · 10: 7,5% · 12 of meer: ca. 21% | 6 tot 8 kernen (cumulatief 42% t/m 6, 71% t/m 8) |
| werkgeheugen | 8 GB: 7,3% · 16 GB: 41,4% · 32 GB: 37,4% | 16 GB |
| videogeheugen | 4 GB: 5,6% · 6 GB: 7,1% · 8 GB: 35,0% · 12 GB: 20,8% · 16 GB: 17,1% | 8 GB (cumulatief ca. 22% onder 8 GB, 57% t/m 8 GB) |
| primaire resolutie | 1920x1080: 49,9% · 2560x1440: 22,3% · 2560x1600: 5,4% · 3840x2160: 5,1% | 1920x1080 |
| meest voorkomende GPU's | RTX 5070 3,7% · RTX 3060 3,6% · RTX 4060 Laptop 3,4% · RTX 4060 3,3% · RTX 3050 3,1% · RTX 5060 3,0% · RTX 5060 Ti 2,6% · RTX 5060 Laptop 2,5% · GTX 1650 2,3% · RTX 4060 Ti 2,1% | RTX 3060/4060-klasse |

Steam noemt geen CPU-modellen; de kloksnelheden (alleen Intel) liggen het vaakst tussen 2,3 en 2,7 GHz (19,4%, veel laptops) en 3,3 tot 3,7 GHz (11,4%).

## De profielen

| profiel | CPU (enkeldraads, PassMark) | GPU (G3D, PassMark) | RAM | resolutie | rol |
|---|---|---|---|---|---|
| **meetpc** (de bouwmachine) | Intel Core i7-11700KF, 8c/16t: **3357** | GeForce RTX 3060 12 GB: **16871** | 16 GB | 1920x1080, 60 Hz | waar gemeten wordt |
| **referentie** (mediane Steam-pc) | 6-core desktop, Ryzen 5 3600 (2557) / Core i5-10400F (2541): gemiddeld **2549** | RTX 3060-klasse: **16871** (RTX 4060: 19474, RTX 4060 Laptop: 17309) | 16 GB | 1920x1080 | **norm, blokkerend** |
| **zwak** (ca. 25e percentiel) | Ryzen 5 2600 (2233) / Core i5-8400 (2363); gerekend met **2233** en x 1,25 voor een laptop onder aanhoudende last | GeForce GTX 1650: **7860** (GTX 1050 Ti: 6369) | 16 GB | 1920x1080 | alleen rapport |

Waarom deze keuzes:

- **CPU-referentie:** de helft van de Steam-pc's heeft 6 of minder kernen, de mediaan ligt op de grens van 6 en 8. Een 6-core desktop uit 2019-2020
  (Ryzen 5 3600, i5-10400F) is de voorzichtige keuze: nieuwere 6-cores (Ryzen 5 5600: 3254) zijn sneller per kern, veel laptops met 8 kernen
  (4 snelle en 4 zuinige) lopen onder aanhoudende last trager. Wie de referentie sneller kiest, maakt de norm soepeler; dat vraagt een besluit.
- **GPU-referentie:** de meest voorkomende kaarten en de mediaan van het videogeheugen (8 GB) wijzen naar de RTX 3060/4060-klasse. De RTX 3060 is de
  zwakste van die twee desktopkaarten en is ook de kaart van de meetpc: de GPU-verhouding is 1,0.
- **Zwak profiel:** 4-cores (12%) en de GTX 1650 (2,3%, de enige GTX in de top 10) vormen de onderkant die nog speelbaar moet zijn. Het profiel staat
  in het rapport, niet in de poort.

## Van score naar meetinstelling

| profiel | CPU-verhouding | CPU-throttle (naar boven op 0,01) | GPU-verhouding (naar boven op 0,05, min. 1) | GPU-factor (x 1,2) |
|---|---|---|---|---|
| referentie | 3357 / 2549 = 1,32 | **1,32x** | 16871 / 16871 = **1,00** | **1,2** |
| zwak | 3357 / 2233 x 1,25 = 1,88 | **1,88x** | 16871 / 7860 = **2,15** | **2,58** |

- **CPU:** de renderer-hoofdthread wordt met CDP `Emulation.setCPUThrottlingRate` vertraagd (`--cpu-throttle=<factor>`, `desktop/devtools.js`).
- **GPU:** per frame meet `EXT_disjoint_timer_query_webgl2` de GPU-tijd (`scripts/perf/hook.js`); het geëxtrapoleerde frame is
  `max(interval, werk, GPU-ms x GPU-factor)`. Geen resolutie-opschaling: die verandert ook de CPU-last.
- **Veiligheid:** 1,2 op de GPU (de G3D-verhouding is voor WebGL onzeker), 1,0 op de CPU (de afronding naar boven en de overreactie van de throttle in
  het spel, 2,0 tot 2,4x werktijd bij 1,5x volgens ADR 0074, zijn al de marge).

## Onzekerheid

- CPU +-15%: PassMark-enkeldraads tegen de echte last (JavaScript, GL-aansturing); de throttle remt alleen de hoofdthread, niet de workers, het
  GPU-proces, het geheugen of het aantal kernen. Een 6-core met andere programma's open heeft minder vrije kernen dan de meetpc.
- GPU +-20%: G3D (DirectX) tegen WebGL via ANGLE; de GPU-tijd per frame is een bovengrens (inactieve gaten binnen een rAF-callback tellen mee).
- De meetpc rondt het venster af op hooguit 1904x993 binnenmaat (91% van 1080p, ADR 0074): de GPU-last is daardoor een paar procent te gunstig.
- Wie betere gegevens heeft (een meting op een echte referentie-pc), past `scripts/perf/referentie.json` en deze tabel aan in één commit, met bron.
  Een ruimere norm of een snellere referentie vraagt een besluit van de eigenaar.
