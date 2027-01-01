# 0127 - Een Windows-installer: die van de launcher

- **Status:** besloten (eigenaar, 31-12: een installer voor de launcher, en Windows-gebruikers krijgen alleen die
  aangeboden). Vervangt van [0114](0114-releaselijn-is-godot.md) punt 3 de installer van het spel.
- **Datum:** 2026-12-31
- **Spec:** `godot/installer/launcher.iss`, `.github/workflows/godot-release.yml`, [publicatie](../publicatie.md)

## Context

Een release had voor Windows een installer van het spel, een zip van het spel en een zip van de launcher. De launcher
haalt elke versie al op en bewaart oudere ernaast.

## Besluit

`GDE-Groningen-Launcher-X.Y.Z-windows-setup.exe` (Inno Setup, per gebruiker) is de enige installer; die van het spel wordt
niet meer gebouwd. Downloadpagina en releasenotities bieden eerst de launcher aan (Android: de APK), de rest staat bij
losse bestanden. `update/latest.json` wijst voor Windows naar deze installer, ook voor spellen die al uit zijn.

Verwijderen haalt de launcher, de snelkoppelingen en `versions` en `downloads` in de map van de launcher weg. Savegames,
`old-profiles`, `old-backups` en `state.json` blijven. Het spel registreert `gde://` op Windows nu zelf (bij elke start,
alleen voor deze gebruiker); verwijderen haalt de sleutel weg als die naar een versie van de launcher wijst.

## Afgewezen

- **Beide installers aanbieden:** twee wegen die elk 2,5 GB neerzetten.
- **De installer van het spel uit de releases en de meldingen van oude versies laten verwijzen naar de releasepagina:**
  dan moet de speler zelf kiezen.
- **`gde://` door de installer van de launcher laten registreren:** de launcher start versies uit wisselende mappen en
  zou de link moeten doorgeven.
- **De map van de launcher in zijn geheel verwijderen:** daar staan back-ups van savegames.

## Gevolgen

- Wie het spel met de oude installer heeft, houdt het tot hij het zelf verwijdert; de launcher haalt het spel opnieuw op.
- Een zip of versie die verwijderd wordt kan een `gde://`-sleutel achterlaten die nergens heen wijst; de volgende start van
  het spel zet hem goed.
- Een nieuwere launcher is de nieuwere installer, die eroverheen gaat. Sinds
  [0130](0130-de-launcher-werkt-zichzelf-bij.md) kan de launcher dat na een klik zelf.
- De installer is alleen in CI te bouwen en te proberen.
