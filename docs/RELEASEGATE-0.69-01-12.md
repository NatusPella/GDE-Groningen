# Releasegate 0.69.0: wat is gedraaid en wat niet (1 december 2026)

Release van een dag speurwerk naar fouten in de eerste uren van het spel: onboarding, UI en taal, geluid, cutscenes, missies en softlocks, met zeven agents (A t/m G) en daarna drie reparatie-agents. De release gaat uit met `GDE_RELEASE_SKIP_GATE=1` en `GDE_RELEASE_SKIP_TESTS=1` (besluit eigenaar, 29-11: de perf-gate mag worden overgeslagen): er is geen groen `--verify`-bewijs. Dit document zegt wat er wel en niet is gedraaid.

## Wat er in zit

- **Eerste uren:** de platte scène komt vóór de Vismarkt, de eerste auto is pittiger, de route van M01 loopt door het gebouw, M05 is te winnen, uitleg bij de eerste keer (tips voor geld, kaart en telefoon), betere camera bij Tessa en een duidelijker slot van M01.
- **Softlock-vrij:** een vangnet (`softlock.js`) met een knop Vastgelopen in het menu, herstel van doelen in gebouwen en bewaking per risicoklasse. Live bewezen op 250 van de stappen in Electron (zie onder).
- **Geluid:** radionummers op hetzelfde niveau, stilte aan het eind weggeknipt, alledaagse effecten gelijkgetrokken (met een pieklimiet).
- **Cutscenes:** ondertitelgrootte, loketscènes, pinautomaat-prop, tweeschotsregie bij Anita (nog niet bekeken).
- **UI en taal:** "Druk op ..."-teksten, geldnotatie in Overzicht, miniaturen van spullen, geen ontwikkelbouwtekst in een release.
- **Missies:** M17-limieten, de rekfiets-ster (#1451), een raycaster-fout in M16, een melding bij de verkeerde auto (M22 en M23).
- **Nieuw:** de app meldt een nieuwere versie met een downloadknop onder Over (ADR 0058, `update/latest.json`).

## Wat wel is gedraaid

| Onderdeel | Uitslag |
|---|---|
| Fase licht (alle `scripts/*_test.mjs`, audits) op de integratietak | eerste run 19 mislukt (alle door het werk van deze dag), na reparatie **1840 geslaagd, 0 mislukt**, 147 niet gedraaid (zwaar, electron en tests die een wereld nodig hebben) |
| `akte3_test` op een wereld (`data/cache/province`) | 122/122 (stond sinds 0.67 rood door verdiepingsstappen en een te strakke afstand, nu aangepast) |
| `world_tiles_test` | 49/49 |
| Electron-verhaaltest op een verse stage met wereld (`--story-test`) | **PASS**: 41 stappen, 0 mislukte controles, geen NaN-waarschuwingen |
| Regelaudit (`rules_audit`, tegen origin/main) | 0 blokkerend; één bekende bevinding: "Escapade" in `stepdoel.js` is een verzonnen automerk |
| Softlock-vangnet live in Electron (agent G) | batches 1 t/m 5 (250 stappen) zonder softlock; batch 6 en de scenario's liepen bij het schrijven van dit document nog |

## Wat niet is gedraaid

- Fase zwaar (ring_probe, seat_audit, wereldaudits, geocheck), perf, visual en de AI-codereview van deze release; de eigenaarsreview met screenshots.
- `world_misplaced_test` en `world_versie_test`: in deze worktree geen `game/world`.
- Electron-smoke, wereldpoort, bot-missies en minigames. De testbank (`test_all --fase=electron`) startte niet: `%TEMP%` is hier niet schrijfbaar voor het testprofiel en achtergrond-shells kunnen Electron niet starten; de verhaaltest is daarom met de hand gestart.
- **Niet beluisterd:** alle geluidswijzigingen (alleen gemeten). De luisterlijst voor de eigenaar staat in `docs/GELUID-UX-01-12.md`.
- **Niet in beeld gezien:** de nieuwe framing van M03.intro (alleen geprojecteerd), de nieuwe versiemelding in het spel, een controller, het Samen-spelen-gastbeeld.
- Niet gespeeld: M25 t/m M30 door een mens; M17 alleen rekenkundig.

## Open

- #1441, #1442, #1444 (kale vlakte na arrestatie), #1449 (kerkinterieur, donkerrood scherm), #1450 (softlock-restpunten), #1008 (shader-hapering), #1395 (uiterlijk Oma Trijntje).
- De builds voor macOS, Linux en Android van 0.67.0, 0.68.0 en 0.69.0 wachten op goedkeuring van de eigenaar (#558).
