# Stadionsfeer in de Euroborg (29-11)

Wens van de eigenaar: "Het stadion is nog heel leeg, ik mis publiek" en "ik mis de SFX in het stadion". Dit is het antwoord: een publiek op de tribunes, een scorebord, licht, vuurwerk, kraampjes en lopers buiten, en een complete geluidslaag voor voetbal.

## Modules

| Module | Taak |
|---|---|
| `game/js/arenacrowd.js` | Puur: zitplaatsen (raster over de vier tribunehellingen, 11.020 stoelen), de gelegenheid (wedstrijd, wedstrijddag, oefen, dag, nacht), aantallen per kwaliteit, reacties (doelpunt, baal, bijna, golf), scorebord, vuurwerk, lopers, kraampjes. |
| `game/js/arenacrowd3d.js` | Tekenen: vijf InstancedMeshes (romp, hoofd, benen, armen, sjaal) van samen 96 driehoeken per figuur, stewards, canvas-scorebord, lichtmasten (emissive, geen PointLights), twee Points voor rook en vuurwerk, lopers en kraampjes. |
| `game/js/arenalive.js` | Toestand zonder THREE: de gelegenheid van nu, de reactie op wedstrijdevents, uitgestelde klanken, voetstappen, het niveau van de lus. |
| `game/js/sfx/arenasound.js` | Puur: welk event welke klanken, stemlimiet, spanning, afstandsdemping. |
| `game/js/sfx/arenabank.js` | 31 procedurele klanken en de lus `bed_stadion` (geen opname, geen download). |

Raakvlakken: één regel in `voetbal.js` (`arenaEvent` in `handleEvents`), één in `main.js` (`frameGuard.run('arenacrowd', ...)`), de lus in `sfx/ambience.js` en de registratie in `sfx/fxbank.js`. De hints en controls van voetbal en de loopbaanketen zijn niet geraakt.

## Gelegenheid en dichtheid

Fractie van de 11.020 stoelen, daarna begrensd door het plafond van de kwaliteit:

| Gelegenheid | Vulling |
|---|---|
| Wedstrijd van de speler in de Euroborg (competitie, Waddenbeker) | 80 tot 95 procent, naar klasse, plek in de stand en vorm (`crowdFill`) |
| Thuiswedstrijddag van buiten gezien (zaterdag, aftrap 18.00 u) | loopt vol vanaf een uur of 15, 90 procent tijdens het spel, leeg rond 21.15 u |
| Vrij spel of coachwedstrijd | 10 procent |
| Gewone dag | 0,4 procent (hooguit 48 mensen, stewards) |
| Nacht (23 tot 5.30 u) zonder wedstrijd | niemand |

Plafonds per kwaliteit (figuren): Laag 450, Middel 2.200, Hoog 5.000, Ultra 9.000. Stewards 6, 14, 22, 30. Vuurwerkdeeltjes 24, 80, 160, 260. Lopers 0, 24, 60, 110. Kraampjes 0, 6, 10, 14. Een plafond maakt het stadion krapper in plaats van dun: de onderste rijen vullen eerst.

## Samen spelen

Publiek, scorebord en lopers volgen uit speldag, uur en een zaad (`seedForDay`): elke speler ziet hetzelfde publiek zonder netwerkbericht. De reactie op een doelpunt volgt het wedstrijdevent dat elke machine zelf ziet (de gast krijgt de events via `guestEvents`), dus een gast ziet de viering een paar tellen later dan de host. Geen beloning, geen voortgang, niets in saves. Wie later aansluit ziet direct het goede publiek.

## Wat het niet is

De tribunes zelf (`landmarks3d.js euroborgStand`) zijn niet aangepast. De plekken volgen de formule van die tribune (5 m van de lijn, 25 m diep, 1,2 tot 16,7 m hoog) op een veld van 105 bij 68 m rond het midden van het wedstrijdveld (`voetbal.js` CX, CY). Dat is niet vergeleken met de echte gebouwring uit de tegels.

## Tests en audits

`scripts/arena_crowd_test.mjs` (aantallen, determinisme, reacties, golf, caps), `scripts/arena_crowd3d_test.mjs` (de echte InstancedMeshes met de vendored three, LOD, rekentijd), `scripts/arena_sound_test.mjs` (elk event een geluid, stemlimiet, afstandsdemping, arenalive), `scripts/audio_arena_audit.mjs` (clipping, loudness, lus, stemmen), een rij in `scripts/audio_ketenaudit.mjs` en een probe `arenacrowd` in `scripts/perf/frame_budget.json` (0,6 ms gemiddeld).
