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
3. **Dev-overlay en run-samenvatting** (`game/js/invariantpanel.js`, `game/js/runsummary.js`): alleen met `?dev`; F7 toont de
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

## Stand (13-12, einde van de ronde)

Alle zeven punten staan; draaien en lezen: docs/TESTEN.md ("QA-infrastructuur") en docs/ACTIONS.md ("Kleine suite en nachtsuite").

Gemeten (lokaal, Windows, machine gedeeld met andere squads):

- Fuzz: solo 40 reeksen van 150 acties in ca. 10 s, samen 40 van 120 in ca. 31 s, 0 schendingen; alle zes ingebouwde fouten
  (mutanten) gevonden en verkleind tot 2 tot 4 acties. De Samen-kern stuurt 92 soorten berichten, van host en van gasten.
- Testdekking: 2080 modules, 1740 direct door een test geladen, 271 alleen indirect, 50 alleen als tekst gelezen, 19 zonder test;
  de basislijn van de ratel is 69.
- Flaky-scan: 15 verdachte tests (poorten, klok, timers) elk 5 keer: 15 stabiel, 0 flaky.
- Kleine suite op deze branch: 316 s met een budget van 300 s (terwijl er een Electron meedraaide); 73 tests stonden als
  NIET GEDRAAID omdat de wijziging `main.js` raakt en veel tests die tekst lezen.
- Regressieset: de route `bijbanen` in Electron: vier bijbaanrondes goed, de invariantenwacht keurde 125 en 1875 keer zonder
  schending. De run zelf was NEE door een tegel die op de belaste machine niet binnen 30 s gelezen werd (drie Electrons tegelijk).
- Het paneel is in beeld bekeken (scene `qa-invariantenpaneel`).

Gevonden en niet opgelost (buiten de opdracht):

- In de clipmodus (beeldservice) loopt `world.time` één keer terug (van 2,26 naar -33,62): de lus telt een negatieve dt op als de
  virtuele klok ingaat. Het paneel meldt dat terecht als `tijd-terug`. In een gewone botrun kwam het niet voor.
- `scripts/bezitinterior_test.mjs` faalt op deze basis ("een gast in andermans spel kan niets sturen"); niet door deze branch.

Nog niet bekeken: de routes `opening` en `halfuur` in Electron (`minStappen` van `halfuur` is daardoor nog leeg), `--run-summary`
in Electron, `klein.yml` en `nacht.yml` op Actions (niet gepusht), en het rooster van de nachtsuite (uit tot de eigenaar het aanzet).
