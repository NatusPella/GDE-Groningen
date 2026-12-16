# Prestatiedoel gemiddelde Steam-pc: rapport

- Machine: 11th Gen Intel(R) Core(TM) i7-11700KF @ 3.60GHz (16 threads, 17 GB), 1080p, dpr 1
- Commit: db8e09020; datum 2026-12-16T18:38:17.496Z
- Runs: Ultra x1 (andere Electron tijdens meting: nee); Ultra x1.5 (andere Electron tijdens meting: nee); High x1 (andere Electron tijdens meting: nee); High x1.5 (andere Electron tijdens meting: nee)
- Doel (ADR 0074): p50 <= 16.7 ms, p99 <= 20 ms, geen frame > 33.3 ms, 1080p, High en Ultra.
- Referentieprofiel: CPU-throttle 1.5x. Zonder throttle is de meting op de eigen machine zelf (extrapolatie nodig voor een zwakkere CPU).
- Uitslag: **doel NIET gehaald** (0 van 13 routes op het referentieprofiel; zonder throttle 0 van 13). Rapport, niet blokkerend.

## Doel gehaald per route

| route | referentieprofiel (High en Ultra) | zonder throttle | schendingen op het referentieprofiel |
|---|---|---|---|
| foot (informatief) | NEE | NEE | High: p50 66.7 ms > 16.7 ms; High: p99 116.7 ms > 20 ms; High: 296 frame(s) > 33.3 ms (max 250.1 ms); Ultra: p50 66.7 ms > 16.7 ms; Ultra: p99 133.3 ms > 20 ms; Ultra: 280 frame(s) > 33.3 ms (max 233.3 ms) |
| ring | NEE | NEE | High: p50 50 ms > 16.7 ms; High: p99 116.7 ms > 20 ms; High: 326 frame(s) > 33.3 ms (max 150 ms); Ultra: p50 66.6 ms > 16.7 ms; Ultra: p99 116.7 ms > 20 ms; Ultra: 308 frame(s) > 33.3 ms (max 166.7 ms) |
| heli | NEE | NEE | High: p50 50 ms > 16.7 ms; High: p99 116.6 ms > 20 ms; High: 281 frame(s) > 33.3 ms (max 433.4 ms); Ultra: p50 50 ms > 16.7 ms; Ultra: p99 133.3 ms > 20 ms; Ultra: 285 frame(s) > 33.3 ms (max 316.7 ms) |
| a7 | NEE | NEE | High: p50 50.1 ms > 16.7 ms; High: p99 350 ms > 20 ms; High: 744 frame(s) > 33.3 ms (max 550 ms); Ultra: p50 66.6 ms > 16.7 ms; Ultra: p99 316.6 ms > 20 ms; Ultra: 743 frame(s) > 33.3 ms (max 900 ms) |
| platteland | NEE | NEE | High: p50 50 ms > 16.7 ms; High: p99 333.3 ms > 20 ms; High: 563 frame(s) > 33.3 ms (max 483.4 ms); Ultra: p50 50 ms > 16.7 ms; Ultra: p99 250 ms > 20 ms; Ultra: 559 frame(s) > 33.3 ms (max 433.4 ms) |
| spoor | NEE | NEE | High: p50 66.6 ms > 16.7 ms; High: p99 183.3 ms > 20 ms; High: 619 frame(s) > 33.3 ms (max 450 ms); Ultra: p50 66.7 ms > 16.7 ms; Ultra: p99 416.6 ms > 20 ms; Ultra: 528 frame(s) > 33.3 ms (max 483.3 ms) |
| varen | NEE | NEE | High: p50 50 ms > 16.7 ms; High: p99 116.7 ms > 20 ms; High: 629 frame(s) > 33.3 ms (max 350.1 ms); Ultra: p50 50 ms > 16.7 ms; Ultra: p99 116.7 ms > 20 ms; Ultra: 626 frame(s) > 33.3 ms (max 416.7 ms) |
| wandel | NEE | NEE | High: p50 50 ms > 16.7 ms; High: p99 300 ms > 20 ms; High: 293 frame(s) > 33.3 ms (max 650.1 ms); Ultra: p50 83.3 ms > 16.7 ms; Ultra: p99 533.4 ms > 20 ms; Ultra: 141 frame(s) > 33.3 ms (max 550.1 ms) |
| staan | NEE | NEE | High: p50 50 ms > 16.7 ms; High: p99 100 ms > 20 ms; High: 420 frame(s) > 33.3 ms (max 283.3 ms); Ultra: p50 66.6 ms > 16.7 ms; Ultra: p99 100 ms > 20 ms; Ultra: 399 frame(s) > 33.3 ms (max 316.7 ms) |
| druk | NEE | NEE | High: p50 66.7 ms > 16.7 ms; High: p99 116.8 ms > 20 ms; High: 296 frame(s) > 33.3 ms (max 166.7 ms); Ultra: p50 66.7 ms > 16.7 ms; Ultra: p99 166.6 ms > 20 ms; Ultra: 282 frame(s) > 33.3 ms (max 350.1 ms) |
| nacht | NEE | NEE | High: p50 66.7 ms > 16.7 ms; High: p99 133.4 ms > 20 ms; High: 302 frame(s) > 33.3 ms (max 200 ms); Ultra: p50 66.7 ms > 16.7 ms; Ultra: p99 100 ms > 20 ms; Ultra: 286 frame(s) > 33.3 ms (max 183.4 ms) |
| regen | NEE | NEE | High: p50 66.6 ms > 16.7 ms; High: p99 133.3 ms > 20 ms; High: 306 frame(s) > 33.3 ms (max 150.1 ms); Ultra: p50 66.7 ms > 16.7 ms; Ultra: p99 116.7 ms > 20 ms; Ultra: 292 frame(s) > 33.3 ms (max 166.8 ms) |
| pause | NEE | NEE | High: p50 33.3 ms > 16.7 ms; High: p99 49.9 ms > 20 ms; High: 83 frame(s) > 33.3 ms (max 50 ms); Ultra: p50 33.3 ms > 16.7 ms; Ultra: p99 66.7 ms > 20 ms; Ultra: 179 frame(s) > 33.3 ms (max 116.7 ms) |
| sheet | NEE | NEE | High: p99 33.4 ms > 20 ms; High: 26 frame(s) > 33.3 ms (max 33.5 ms); Ultra: p99 50 ms > 20 ms; Ultra: 76 frame(s) > 33.3 ms (max 100 ms) |

## Frametijden per route, kwaliteit en throttle (ms)

| route | kwaliteit | throttle | frames | p50 | p95 | p99 | p99,9 | max | >33,3 ms | % >33,3 | >50 ms | werktijd p95 | GPU gem. | doel |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| a7 | Ultra | 1x | 1920 | 33.3 | 50.1 | 83.4 | 266.7 | 366.6 | 389 | 20.26 | 106 | 44.9 | 22.9 | NEE |
| a7 | Ultra | 1.5x | 858 | 66.6 | 133.3 | 316.6 | 900.0 | 900.0 | 743 | 86.60 | 557 | 112.7 | 36.9 | NEE |
| a7 | High | 1x | 1990 | 33.3 | 50.1 | 66.8 | 133.4 | 550.0 | 411 | 20.65 | 119 | 44.3 | 23.0 | NEE |
| a7 | High | 1.5x | 851 | 50.1 | 133.3 | 350.0 | 550.0 | 550.0 | 744 | 87.43 | 471 | 120.4 | 39.0 | NEE |
| druk | Ultra | 1x | 596 | 33.3 | 50.0 | 50.1 | 66.7 | 66.7 | 196 | 32.89 | 12 | 37.3 | 28.9 | NEE |
| druk | Ultra | 1.5x | 283 | 66.7 | 83.4 | 166.6 | 350.1 | 350.1 | 282 | 99.65 | 237 | 80.8 | 43.1 | NEE |
| druk | High | 1x | 628 | 33.3 | 49.9 | 50.0 | 66.7 | 66.7 | 179 | 28.50 | 5 | 34.1 | 26.8 | NEE |
| druk | High | 1.5x | 299 | 66.7 | 83.4 | 116.8 | 166.7 | 166.7 | 296 | 99.00 | 239 | 80.6 | 43.0 | NEE |
| foot | Ultra | 1x | 641 | 33.3 | 50.0 | 66.7 | 99.9 | 99.9 | 195 | 30.42 | 18 | 37.4 | 24.5 | NEE |
| foot | Ultra | 1.5x | 280 | 66.7 | 100.0 | 133.3 | 233.3 | 233.3 | 280 | 100.00 | 238 | 90.2 | 46.6 | NEE |
| foot | High | 1x | 628 | 33.3 | 50.0 | 66.7 | 83.3 | 83.3 | 184 | 29.30 | 28 | 40.0 | 24.5 | NEE |
| foot | High | 1.5x | 298 | 66.7 | 100.0 | 116.7 | 250.1 | 250.1 | 296 | 99.33 | 223 | 84.5 | 44.0 | NEE |
| heli | Ultra | 1x | 773 | 16.8 | 50.0 | 50.1 | 150.1 | 150.1 | 97 | 12.55 | 12 | 34.3 | 19.0 | NEE |
| heli | Ultra | 1.5x | 353 | 50.0 | 100.0 | 133.3 | 316.7 | 316.7 | 285 | 80.74 | 157 | 90.7 | 33.7 | NEE |
| heli | High | 1x | 767 | 16.7 | 50.0 | 66.7 | 233.4 | 233.4 | 117 | 15.25 | 29 | 40.7 | 18.9 | NEE |
| heli | High | 1.5x | 397 | 50.0 | 83.4 | 116.6 | 433.4 | 433.4 | 281 | 70.78 | 137 | 77.4 | 33.4 | NEE |
| nacht | Ultra | 1x | 591 | 33.3 | 33.4 | 50.0 | 66.6 | 66.6 | 145 | 24.53 | 3 | 34.6 | 29.8 | NEE |
| nacht | Ultra | 1.5x | 286 | 66.7 | 83.4 | 100.0 | 183.4 | 183.4 | 286 | 100.00 | 257 | 80.8 | 44.3 | NEE |
| nacht | High | 1x | 589 | 33.3 | 33.4 | 50.1 | 66.7 | 66.7 | 174 | 29.54 | 9 | 36.8 | 29.2 | NEE |
| nacht | High | 1.5x | 304 | 66.7 | 83.4 | 133.4 | 200.0 | 200.0 | 302 | 99.34 | 222 | 79.4 | 44.9 | NEE |
| pause | Ultra | 1x | 1177 | 16.7 | 16.8 | 33.4 | 33.4 | 33.4 | 9 | 0.76 | 0 | 19.5 | 7.9 | NEE |
| pause | Ultra | 1.5x | 616 | 33.3 | 50.0 | 66.7 | 116.7 | 116.7 | 179 | 29.06 | 22 | 50.4 | 18.1 | NEE |
| pause | High | 1x | 1193 | 16.7 | 16.8 | 16.8 | 33.4 | 33.4 | 2 | 0.17 | 0 | 16.4 | 7.9 | NEE |
| pause | High | 1.5x | 781 | 33.3 | 33.4 | 49.9 | 50.0 | 50.0 | 83 | 10.63 | 0 | 40.6 | 13.9 | NEE |
| platteland | Ultra | 1x | 1555 | 16.7 | 50.0 | 66.7 | 150.0 | 366.7 | 177 | 11.38 | 42 | 36.4 | 19.6 | NEE |
| platteland | Ultra | 1.5x | 704 | 50.0 | 83.4 | 250.0 | 433.4 | 433.4 | 559 | 79.40 | 267 | 79.3 | 34.0 | NEE |
| platteland | High | 1x | 1802 | 16.7 | 33.4 | 50.1 | 166.7 | 316.6 | 115 | 6.38 | 25 | 29.7 | 17.6 | NEE |
| platteland | High | 1.5x | 677 | 50.0 | 83.4 | 333.3 | 483.4 | 483.4 | 563 | 83.16 | 247 | 76.3 | 35.0 | NEE |
| regen | Ultra | 1x | 614 | 33.3 | 49.9 | 50.1 | 183.4 | 183.4 | 154 | 25.08 | 9 | 34.1 | 27.7 | NEE |
| regen | Ultra | 1.5x | 294 | 66.7 | 83.4 | 116.7 | 166.8 | 166.8 | 292 | 99.32 | 237 | 82.3 | 45.5 | NEE |
| regen | High | 1x | 600 | 33.3 | 33.4 | 50.1 | 83.4 | 83.4 | 139 | 23.17 | 9 | 33.5 | 28.8 | NEE |
| regen | High | 1.5x | 307 | 66.6 | 83.4 | 133.3 | 150.1 | 150.1 | 306 | 99.67 | 220 | 84.0 | 42.5 | NEE |
| ring | Ultra | 1x | 634 | 33.3 | 50.1 | 166.7 | 700.1 | 700.1 | 113 | 17.82 | 35 | 40.7 | 20.8 | NEE |
| ring | Ultra | 1.5x | 314 | 66.6 | 100.0 | 116.7 | 166.7 | 166.7 | 308 | 98.09 | 200 | 85.8 | 39.9 | NEE |
| ring | High | 1x | 812 | 16.7 | 49.9 | 66.6 | 66.7 | 66.7 | 84 | 10.34 | 15 | 32.7 | 19.5 | NEE |
| ring | High | 1.5x | 361 | 50.0 | 83.4 | 116.7 | 150.0 | 150.0 | 326 | 90.30 | 145 | 70.1 | 37.0 | NEE |
| sheet | Ultra | 1x | 1187 | 16.7 | 16.8 | 33.3 | 33.4 | 33.5 | 3 | 0.25 | 0 | 15.2 | 8.6 | NEE |
| sheet | Ultra | 1.5x | 818 | 16.7 | 33.4 | 50.0 | 100.0 | 100.0 | 76 | 9.29 | 1 | 39.5 | 12.7 | NEE |
| sheet | High | 1x | 1190 | 16.7 | 16.8 | 16.8 | 33.4 | 33.4 | 2 | 0.17 | 0 | 13.1 | 7.8 | NEE |
| sheet | High | 1.5x | 1091 | 16.7 | 33.3 | 33.4 | 33.4 | 33.5 | 26 | 2.38 | 0 | 29.4 | 9.3 | NEE |
| spoor | Ultra | 1x | 1275 | 33.3 | 66.7 | 100.0 | 300.1 | 400.0 | 349 | 27.37 | 146 | 47.5 | 27.2 | NEE |
| spoor | Ultra | 1.5x | 566 | 66.7 | 133.4 | 416.6 | 483.3 | 483.3 | 528 | 93.29 | 413 | 123.9 | 43.8 | NEE |
| spoor | High | 1x | 1340 | 33.3 | 66.6 | 83.4 | 133.4 | 183.4 | 373 | 27.84 | 122 | 45.3 | 26.5 | NEE |
| spoor | High | 1.5x | 659 | 66.6 | 116.7 | 183.3 | 450.0 | 450.0 | 619 | 93.93 | 410 | 109.7 | 42.3 | NEE |
| staan | Ultra | 1x | 791 | 33.3 | 33.4 | 49.9 | 83.3 | 83.3 | 184 | 23.26 | 3 | 30.8 | 27.7 | NEE |
| staan | Ultra | 1.5x | 406 | 66.6 | 83.4 | 100.0 | 316.7 | 316.7 | 399 | 98.28 | 251 | 73.3 | 36.3 | NEE |
| staan | High | 1x | 968 | 33.2 | 33.4 | 50.0 | 400.0 | 400.0 | 118 | 12.19 | 3 | 29.5 | 21.0 | NEE |
| staan | High | 1.5x | 437 | 50.0 | 83.3 | 100.0 | 283.3 | 283.3 | 420 | 96.11 | 210 | 71.4 | 34.7 | NEE |
| varen | Ultra | 1x | 2071 | 16.7 | 33.4 | 33.4 | 50.1 | 266.7 | 70 | 3.38 | 3 | 22.0 | 14.6 | NEE |
| varen | Ultra | 1.5x | 808 | 50.0 | 83.3 | 116.7 | 416.7 | 416.7 | 626 | 77.48 | 197 | 63.7 | 29.2 | NEE |
| varen | High | 1x | 2005 | 16.7 | 33.4 | 33.4 | 50.1 | 283.3 | 87 | 4.34 | 3 | 21.2 | 14.8 | NEE |
| varen | High | 1.5x | 800 | 50.0 | 83.3 | 116.7 | 350.1 | 350.1 | 629 | 78.63 | 214 | 61.3 | 29.4 | NEE |
| wandel | Ultra | 1x | 613 | 33.3 | 33.4 | 116.6 | 200.0 | 200.0 | 148 | 24.14 | 11 | 32.4 | 26.0 | NEE |
| wandel | Ultra | 1.5x | 145 | 83.3 | 483.4 | 533.4 | 550.1 | 550.1 | 141 | 97.24 | 127 | 488.3 | 52.7 | NEE |
| wandel | High | 1x | 665 | 33.3 | 33.4 | 66.6 | 150.0 | 150.0 | 125 | 18.80 | 7 | 31.6 | 24.2 | NEE |
| wandel | High | 1.5x | 363 | 50.0 | 83.3 | 300.0 | 650.1 | 650.1 | 293 | 80.72 | 131 | 69.1 | 30.2 | NEE |

## Waarschuwingen

- hoog x1: canvas 1904x993 is 91% van 1920x1080: GPU-last iets te optimistisch
- hoog x1.5: canvas 1904x993 is 91% van 1920x1080: GPU-last iets te optimistisch
- vlot x1: canvas 1904x993 is 91% van 1920x1080: GPU-last iets te optimistisch
- vlot x1.5: canvas 1904x993 is 91% van 1920x1080: GPU-last iets te optimistisch
