# 0134 - De downloadpagina ververst vanzelf; op de Mac een schijfkopie

- **Status:** besloten (eigenaar, 01-01-2027: de Pages-pagina is leidend, en op de Mac een nette DMG om naar Programma's
  te slepen).
- **Datum:** 2027-01-01
- **Spec:** `.github/workflows/pages-deploy.yml`, `godot/scripts/make_dmg.sh`, `scripts/update_manifest.mjs`

## Context

De downloadpagina wordt bij het deployen uit `update/latest.json` gemaakt en de deploy ging alleen met de hand: de pagina
bood dagen oude bestanden aan. Op de Mac was de download een `tar.gz`.

## Besluit

- `pages-deploy.yml` start ook bij een push naar `main` die `update/latest.json`, de downloadpagina of de workflow raakt.
  De bewaking blijft: alleen als de eigenaar de actor is, alleen `contents: read` bij het bouwen, environment
  `github-pages` (alleen `main`). De webversie onder `play/` wordt mee opnieuw samengesteld uit haar tag en de bewaarde
  wereld (een paar minuten, geen wereldbouw), want een Pages-deploy vervangt de hele site.
- Een release levert voor het spel en de launcher een `-mac.dmg`: de `.app`, een snelkoppeling `Programma's` en een
  achtergrond, gemaakt met `hdiutil`, `tiffutil` en Finder op de Mac-runner.
- De `tar.gz` blijft met dezelfde naam: geinstalleerde launchers werken zichzelf en het spel daarmee bij (ADR 0130).
- `downloads.mac` en `launcher.mac` in `latest.json` wijzen naar de DMG van de launcher, `dmg` naar die van het spel.
  De Android-app neemt `apk`; `downloads.android` blijft de releasepagina voor de app van 0.74 (andere sleutel).

## Afgewezen

- **De pagina leest `latest.json` bij het bekijken:** een verzoek van elke bezoeker, een pagina die zonder script niet
  klopt, en de koppen en teksten komen dan nog steeds uit de laatste deploy.
- **Starten na de releaserun (`workflow_run`):** het updatebestand staat dan nog niet op `main`.
- **`create-dmg` of een Python-pakket:** nog een bron van derden voor iets wat de gereedschappen van macOS kunnen.
- **Alleen een DMG, geen `tar.gz`:** bestaande launchers vinden dan niets meer.

## Gevolgen

- Merget iemand anders dan de eigenaar het updatebestand, of doet `GITHUB_TOKEN` het, dan start er niets: met de hand.
- De indeling van de DMG vraagt Finder op de runner. Antwoordt die niet, dan komt de DMG er zonder indeling en met een
  waarschuwing in de run; de release loopt door.
- Elke release is ongeveer 900 MB groter.
- De programma's blijven niet ondertekend: de eerste start vraagt "Open toch" in Systeeminstellingen.
