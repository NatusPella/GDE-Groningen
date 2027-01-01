# 0131 - Een eigen launcher-app voor Android

- **Status:** besloten (eigenaar, 01-01-2027: "Ik wil wel een losse app, en misschien kan die dan ook versies verwijderen
  als de speler dat wil"; staand en liggend op elk platform). De regel in constitution 4e die dit toestaat is voorgesteld
  en nog niet opgenomen.
- **Datum:** 2027-01-01
- **Spec:** `godot/src/Gde.Launcher/Phone.cs`, `godot/src/Gde.Launcher.App/Main.Phone.cs` en `AndroidDevice.cs`,
  `godot/scripts/package_launcher.sh --preset=Android`

## Context

De launcher ([0115](0115-launcher-en-bijwerken.md)) was er alleen voor Windows, macOS en Linux. Op een telefoon haalde de
speler de APK zelf van GitHub. Android houdt van een pakket een versie, zet er nooit een oudere overheen en geeft een
andere app geen toegang tot de gegevens van het spel.

## Besluit

- Dezelfde code als de launcher voor de computer, als APK met een eigen pakketnaam (`nl.natuspella.gde.groningen.launcher`),
  ondertekend met de sleutel van het spel, gebouwd in de Android-taak van de release. Eigen versienummer ([0129](0129-de-launcher-heeft-een-eigen-versie.md)).
- Lijst van versies uit de GitHub-releases die een APK hebben, met een controlesom (`SHA256SUMS.txt`, bij het oude spel
  anders die van GitHub). Vanaf 0.75.0 telt alleen de met de releasesleutel ondertekende APK. Het oude spel (debugbouwsels,
  terug tot 0.38.1) staat achter "Oude versies tonen".
- Downloaden, SHA-256 controleren, dan pas aan het installatiescherm van Android geven. Alleen HTTPS-GET's, niets over de
  speler.
- Bijwerken over de bestaande app gaat alleen omhoog en alleen tussen versies vanaf 0.75.0. Anders "Vervangen": een
  waarschuwing dat savegames, instellingen en de wereld verdwijnen, met bevestiging; eerst downloaden en controleren, dan
  pas verwijderen.
- Verwijderen op verzoek, na bevestiging; Android vraagt het zelf nog eens.
- Rechten: `INTERNET`, `ACCESS_NETWORK_STATE`, `REQUEST_INSTALL_PACKAGES`, `REQUEST_DELETE_PACKAGES` en
  `QUERY_ALL_PACKAGES`. Dat laatste is nodig om te zien welke versie van het spel er staat: een `<queries>`-regel voor
  alleen het spel kan niet zonder Gradle-build. De launcher vraagt uitsluitend naar het spelpakket.
  Alle installatierechten staan bij `permissions/custom_permissions`: Godot 4.8 kent geen optie
  `request_install_packages` en negeert zo'n regel stil. Daardoor kon ook het spel zelf ([0115](0115-launcher-en-bijwerken.md))
  het installatiescherm niet openen; dat is hier hersteld.
- De launcher werkt zichzelf bij zoals in [0130](0130-de-launcher-werkt-zichzelf-bij.md), via het installatiescherm.
- Het scherm schikt zich naar breedte en hoogte (telefoon staand en liggend, venster op de computer); venstergrootte en
  -plek worden op de computer onthouden en nooit buiten beeld teruggezet.

## Savegames

De launcher kan niet bij de gegevens van het spel. Het spel heeft zelf "Alles exporteren" (een bestand op een plek die de
speler kiest, dat het verwijderen overleeft) en importeren. De waarschuwing verwijst daarnaar; in het spel is niets
veranderd.

## Afgewezen

- **Een Java-app of -plugin:** een tweede codebase of een Gradle-build voor vier aanroepen; Godot kan die zelf
  (`JavaClassWrapper`).
- **`PackageInstaller` met een eigen sessie:** stil bijwerken is niet nodig; het gewone scherm van Android volstaat.
- **Per versie een eigen pakketnaam (versies naast elkaar):** dan moet elke release meer APK's bouwen en delen ze nog
  steeds geen savegames.
- **De savegames zelf kopieren:** dat mag een andere app niet.

## Gevolgen

- `QUERY_ALL_PACKAGES` wordt door een winkel niet zomaar toegelaten; de launcher staat niet in een winkel.
- Op Android staat er tijdens het downloaden niets op de achtergrond: sluit het systeem de app, dan gaat de download de
  volgende keer verder.
