# Plan 13-12: QA-infrastructuur (squad golf3-f2-qa)

Branch `golf3-f2-qa`, vanaf `integratie-0.73`. Pure tooling (geen issue nodig volgens docs/SPECS-FIRE.md, regel 1); FIRE-mode `confirm`.
Doel: het vangnet dat de foutklassen uit de audits van 13-12 (bugs, robuustheid, veiligheid) vangt vóór een speler ze ziet.

## Wat er al staat (niet herbouwen)

- `scripts/kern_fuzz_test.mjs`: fuzz op codecs, saves en economie (lezers gooien nooit). Geen toestand, geen invoer.
- `scripts/flaky_herhaal.mjs`: één test N keer draaien.
- `scripts/bot/` (spelbot, `borging.mjs`), `scripts/speeltest/`, `--story-test`: Electron-runs.
- `scripts/run_tests.mjs` (volledige suite, 4 delen in `test.yml`), `scripts/test_all.mjs` (fasen), `zware-audits.yml`.

## Wat ontbreekt en wat ik bouw, op impact en kosten

1. **Invarianten als één pure module** (`game/js/invariants.js`): eindige posities, exclusieve toestanden, monotone tellers,
   hangende camera/invoer/pauze/respawn. Dezelfde regels voor de fuzz, de dev-overlay, de spelbot en de run-samenvatting.
2. **Toestands-fuzz** (`scripts/toestand_fuzz.mjs`, `scripts/qa/fuzz/`): willekeurige invoerreeksen tegen een headless kern met de
   echte `Player`, `Vehicle`, `Input`, `World`, `GameMap`, `safety.js`, `cinematics.js` en `savegame.js` op een kleine kunstkaart, en een
   Samen-spelen-kern (echte `coopnet.js` over het geheugentransport: berichten, wegvallen, hostwissel). Zaad per run, verkleining
   (ddmin) van een falende reeks tot een herhaalbaar JSON-bestand. De test bewijst zichzelf met ingeplante fouten (mutanten).
3. **Dev-overlay en run-samenvatting** (`game/js/invariantoverlay.js`, `game/js/runsummary.js`): alleen met `?dev`; F7 toont de
   geschonden invarianten; per run een samenvatting (fouten, invarianten, frameGuard) die Electron met `--run-summary=<bestand>` wegschrijft.
4. **Flakiness-detector** (`scripts/flaky_scan.mjs`): verdachte tests kiezen (bekende flakes, klok/toeval/timers in de bron, gewijzigd
   in de diff), elk 5 keer draaien, rapport. Bouwt op `flaky_herhaal.mjs`.
5. **Testdekking per systeem** (`scripts/testdekking.mjs`): importgraaf van tests naar `game/js`; per systeem welke modules geen
   gedragstest hebben (alleen als brontekst gelezen of helemaal niet). Met een ratel: een nieuwe module zonder test is rood.
6. **Kleine suite en nachtsuite** (`scripts/ci/kleine_suite.mjs`, `.github/workflows/klein.yml`, `nacht.yml`): onder 10 minuten per
   push (statisch, fuzz, de tests die de gewijzigde modules raken via dezelfde importgraaf); 's nachts de lange fuzz, de flaky-scan en het
   dekkingsrapport. Eén job per push, metingen nooit rood (docs/ACTIONS.md).
7. **Speelbot-regressieset** (`scripts/bot/regressieset.json`, `scripts/bot/regressie.mjs`): een vaste route (eerste 30 minuten en een paar
   bijbanen) bovenop `run.mjs`, met de invarianten en de run-samenvatting als keuring. Uitbreiding, geen nieuwe bot.

## Samen spelen (regel per nieuwe functie)

- De invarianten en de overlay zijn lokaal per speler (elk apparaat keurt zijn eigen wereld); een gast ziet zijn eigen overlay, niets
  gaat over het net, geen voortgang of beloning. Geen hostrecht.
- De run-samenvatting is per apparaat en blijft lokaal (constitutie 4: niets naar buiten).
- De Samen-spelen-kern van de fuzz toetst host én gasten: elk bericht van elke plek, wegvallen en de hostwissel.

## Bewijs

Elke claim krijgt een test of een gemeten getal in het eindrapport. Wat Electron of Actions nodig heeft en niet gedraaid is, staat
als "nog niet bekeken".
