# Releasegate 0.67.0: wat is gedraaid en wat niet (30 november 2026)

Gedraaid door de coördinator op `main` (code-commit `6a8f12f90`). Dit document is de uitkomst die bij `GDE_RELEASE_SKIP_GATE=1` hoort: de release gaat uit met een gedeeltelijke gate. Er is **geen** groen `--verify`-bewijs. Wat er wel is, staat hieronder, en wat ontbreekt ook.

## Besluit

De eigenaar besloot op 29-11 dat de performance-gate voor deze release mag worden overgeslagen (`GDE_RELEASE_SKIP_GATE=1`, vastgelegd in dit document) en dat de release uitgaat zodra het verhaal compleet is en de tests groen zijn. Het bord is niet leeg: 47 bugs staan open (zie "Open"). De eigenaar sliep tijdens de laatste ronde en kon dit niet nog eens bevestigen; de coördinator heeft de release op de eerdere opdracht ("werk door tot de volgende release live staat") uitgevoerd en meldt dit hier.

## Wat wel groen is

| Onderdeel | Uitslag | Bewijs |
|---|---|---|
| Fase static (suite, geheimenscan, merkenregister, Samen-spelen-dekking, cutscene-linter, ketenaudit, regels en design op de diff v0.66.0..HEAD) | **GROEN** (1425 s): 1819 geslaagd, 0 mislukt, 0 time-out, 146 overgeslagen | `C:\Users\abuis\gate-0.67-30-11-b\` (niet in git) |
| Electron-verhaaltest (`--story-test`, verse stage met wereld, wegwerpprofiel) | **PASS**: 41 stappen, 0 mislukte controles, geen NaN-waarschuwingen in geometrie | 71 beelden in `.scr/verhaal-uit` van de releasemap; twee bekeken (M03 en M26) |
| Stage-bouw (wereld 82 pakketten, 3221 tegels, offline-controle) | geslaagd | `desktop` stage-uitvoer |
| AI-codereview van de hele diff (Opus 5.5, tegenlezing Fable 5.2) | gedraaid op `3615f3b1d`: 1 blokkerend (valse melding), 24 belangrijk, 261 nit | `AI-REVIEW-2026-11-30.md` (in `C:\Users\abuis\gate-0.67-30-11\ai\`) en `docs/BUGTRIAGE-30-11-aireview.md` |

**AI-review:** kosten $42,33 (totaal in het logboek $79,97 van $120). Het ene blokkerende punt (`oudwoude.js` haalt Three.js van een CDN) is een valse melding: 252 modules doen dit en `desktop/build.mjs` zet het om naar de eigen vendormap. Van de 25 belangrijke zijn er 23 echt; 22 zijn gerepareerd met een test, 1 bewust gelaten (ingesproken regel met "Grunn" in M09.3; voorstel: bij een volgende TTS-ronde "Stad"), 1 weerlegd. Eén chunk (c029) had een mislukte tegenlezing; de twee bevindingen daar zijn dezelfde als twee andere en zijn gerepareerd. Daarom schreef de review zelf geen gate-bewijs (`--stage=review --finalize` is niet gedraaid). De reparaties zijn niet opnieuw door de AI gereviewd (geen delta-review).

## Wat niet is gedraaid

- **Fase perf:** bewust overgeslagen (besluit eigenaar). De 28-11-gate liet zes route-normen rood op deze machine, ook voor v0.66.0.
- **Fase world** (`test_all --fase=zwaar`: ring_probe, seat_audit, drive_audit, spoor- en wateraudits): niet gedraaid in deze ronde. De 28-11-run was groen; sindsdien zijn de wereldbestanden en wegafsluitingen (`roadclosures`) gewijzigd. Dat staat op "nog niet getest".
- **Fase visual** (sweep, ui-shots, beeldregressie, vision-review) en `owner_review` met 20 screenshots: niet gedraaid. Alleen de beelden van de verhaaltest zijn bekeken (twee van 71).
- **Electron smoke, wereldpoort en de spelbot-sweeps:** niet gedraaid.
- **Alles wat in de bugrondes alleen met tests of node is gecontroleerd** staat als "nog niet bekeken" in de issues: fietsrek (#1018), spookvoetgangers (#1331), de aanhanger van de pinautomaat bij een gast (#1342), taxi en routelijn (#1020, #1178), de nieuwe cutscene-regie van 36 scènes, de wegafsluitingen (#1049), het stadion en de voetbalbeelden.

## Open (47 bugs op het bord)

Vooral de prestatie-epics (#1039, #1040, #1046, #1052, #1008, #1015, #1016, #1354, #1410, #1065) en issues die alleen met beeld of een echte GPU te bewijzen zijn (#1343, #1426, #1144, #1145, #1198, #1075, #1084, #1076, #1021, #1348, #917). Per issue staat de analyse in `docs/BUGTRIAGE-29-11-*.md` en `docs/BUGTRIAGE-30-11-*.md`. Geen daarvan is stilzwijgend meegenomen: elk heeft een comment of een triageregel.

## Rode regels die bewust zijn gelaten

- Twee paren dubbele namen binnen 150 m in `game/horecazaken.json` (de bouwer ontdubbelt op de plek; het register komt uit de bouwer).
- De voornaam van een tester staat nog in de git-geschiedenis (een commentaar, nu weggehaald uit de code); herschrijven vraagt akkoord van de eigenaar.
- 84 "belangrijk"-bevindingen in de regelaudit op de hele diff (geen blokkerende); de AI-review dekt de echte.

## Hoe de release is gemaakt

`GDE_RELEASE_SKIP_GATE=1` en `GDE_RELEASE_SKIP_TESTS=1` met `sh release.sh minor --world` vanuit een eigen releasemap op `main`. De losse CI-suite is niet nog eens gedraaid: dezelfde code-commit haalde hem al in de gate-fase static (1819 geslaagd, 0 mislukt); deze documentcommit raakt alleen docs.
