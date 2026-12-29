# Godot-renderinstellingen, nagelopen 29-12

Meting: Grote Markt (190,60), 14:00, helder, kwaliteit Hoog, 1600x900, 28 s `--bench`, één run per variant op een
drukke pc. Verschillen van ongeveer 0,2 ms GPU zijn ruis; de p95-frametijd (15 tot 21 ms) schommelde te veel om
op te sturen. Basis: 7,57 ms GPU, 2120 draw calls.

| Instelling | Voor | Geprobeerd | GPU ms | Besluit |
| --- | --- | --- | --- | --- |
| multi_bounce_occlusion | uit | aan | 7,49 | aan (verschil in beeld klein) |
| SSAO-intensiteit | 2,6 | 1,8 | 7,57 | 1,8 |
| Omgevingslicht (factor) | 0,7 | 0,875 (met 1,8 SSAO en multi bounce) | 7,74 | 0,875 |
| Debanding | uit | aan | 7,62 | aan |
| SSAO-kwaliteit | standaard | hoog | 7,72 | niet |
| Glow-opschaling | standaard | bicubic | 7,70 | niet |
| Fog aerial perspective | 0 | 0,4 | 7,64 | niet |
| Mesh LOD threshold | 1 | 2 | 7,55 | niet, geen winst |
| Occlusion culling | aan | uit | 8,51 (2675 draw calls) | aan houden |
| Anisotropisch filteren | standaard | 16x | 7,59 | niet |
| Schaduwafstand | huidig | 160 m | 7,31 | niet, te weinig winst voor minder schaduw |
| Zachte zonneschaduw | 0 | 0,6 graden | 8,05 | niet |
| SDFGI | uit | aan | 8,41 | niet |

Niet gemeten: SSIL-kwaliteit, half size en fadeout, SSAO light_affect, auto exposure (bewust niet geprobeerd: het
spel stuurt de belichting zelf), schaduwsplits, mipmap bias. SSAO helemaal uit leverde geen rapport op.

Compatibility-terugval (`--rendering-method gl_compatibility`): **stuk**, zwarte lucht en uitgebrande boomkronen
(`compatibility-terugval-stuk.jpg`), met en zonder multi bounce. Niet vergeleken met de build van voor deze branch.
