# 0061 - Windows: installer en zip naast de portable

- **Status:** besloten
- **Datum:** 2026-12-09
- **Spec:** `.specs-fire/standards/publicatie.md`; uitvoering in `desktop/package.json` (`build.win`, `build.nsis`), `desktop/release.sh`, `desktop/windistro.cjs`, `.github/workflows/windows-release.yml`, `scripts/release_builds.mjs`, `scripts/update_manifest.mjs` en `game/js/updatecheck.js`; besluit van de coördinator in de kwaliteitsronde 0.70 (#1460, docs/kwaliteit-0.70/OVERZICHT.md, sectie 3.0 en S9)

## Context

Tot en met 0.69 was er voor Windows alleen een portable-exe. Die pakt zich bij **elke** start opnieuw uit naar `%TEMP%` (575 MB in 0.69.0,
ook met een vaste `unpackDirName`), en omdat het bestand niet ondertekend is kijkt de virusscanner dat telkens helemaal na. Gemeten op 09-12
(#1459, docs/kwaliteit-0.70/wereld-prestaties.md): 356 s tot het spel draaide bij de eerste start, 187 s bij de tweede, tegen 19 s voor
dezelfde code uitgepakt. Spelers denken dat het spel hangt.

## Besluit

- Elke release krijgt voor Windows x64 drie bestanden, in één `electron-builder --win`-run:
  - `GDE-Groningen-X-windows-setup.exe`: een NSIS-installer, one-click, alleen voor de huidige gebruiker (geen beheerdersrechten), in het
    Nederlands, met snelkoppelingen op het bureaublad en in Start. Verwijderen laat de saves staan (`deleteAppDataOnUninstall: false`).
    Dit is de aanbevolen keuze.
  - `GDE-Groningen-X-windows.zip`: de uitgepakte app, voor wie niets wil installeren (uitpakken, `GDE Groningen.exe` starten).
  - `GDE-Groningen-X-windows-portable.exe`: blijft, voor wie één bestand wil; de releasenotities zeggen eerlijk dat die minuten over het starten doet.
- Saves en instellingen staan bij alle drie op dezelfde plek (Electron's userData, `%APPDATA%\GDE Groningen`); overstappen kost niets.
- De nieuwe-versie-melding (ADR 0058) wijst naar hetzelfde soort bestand dat de speler draait. Het main-proces bepaalt dat
  (`desktop/windistro.cjs`: `PORTABLE_EXECUTABLE_FILE` gezet = portable; de uninstaller naast de exe = installer; anders zip) en geeft het via de
  preload door. In `update/latest.json` (schema blijft 1) is `windows` de installer, met `windows-zip` en `windows-portable` erbij. Oude
  versies (tot en met 0.69, allemaal portable) kennen alleen `windows` en krijgen dus de installer: zo stappen ze vanzelf over. Staat er geen
  installer op een release, dan wijst `windows` naar de zip of de portable.
- De ARM64-build in Actions blijft alleen een portable (`--win portable --arm64`), zodat de namen van installer en zip niet botsen.

## Afgewezen

- **Alleen de portable houden, met een vaste uitpakmap:** electron-builder pakt toch elke start opnieuw uit (gemeten met `unpackDirName`).
- **Alleen een zip:** werkt, maar een speler moet zelf uitpakken, een plek kiezen en een snelkoppeling maken. De installer is voor de
  meeste spelers de kortste weg.
- **Alleen een installer en de portable laten vallen:** spelers die geen installatie willen of mogen (school-, werk-pc) verliezen dan een
  keuze; de zip dekt dat, de portable blijft voor wie hem al gebruikt.
- **Stil bijwerken (electron-updater, Squirrel):** niet ondertekend, en de eigenaar wil geen stille installatie (ADR 0058).
- **Ondertekenen:** kost een betaald certificaat; buiten dit besluit (kan later, verandert de bestandsnamen niet).
- **Een installer per machine (`perMachine`):** vraagt beheerdersrechten en een UAC-melding; voor een hobbyspel onnodig.

## Gevolgen

- Een release uploadt drie Windows-bestanden in plaats van één (ca. 3 x 575 MB op GitHub, de bouw duurt een paar minuten langer).
  `SHA256SUMS.txt` heeft voor alle drie een regel; de Windows-workflow vervangt ze bij een herbouw.
- `release_builds.mjs` telt Windows als "staat er al" zodra de installer op de release staat.
- Steam blijft de uitgepakte map (`win-unpacked`) gebruiken; daar verandert niets.
