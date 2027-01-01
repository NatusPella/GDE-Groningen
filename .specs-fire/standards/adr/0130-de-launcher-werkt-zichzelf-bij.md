# 0130 - De launcher werkt zichzelf na een klik bij

- **Status:** besloten (eigenaar, 01-01-2027: "Ja, dat mag"). Draait in
  [0127](0127-een-windows-installer-die-van-de-launcher.md) "de launcher werkt zichzelf niet bij" terug en verruimt
  constitution 4e.
- **Datum:** 2027-01-01
- **Spec:** `godot/src/Gde.Launcher/SelfUpdate.cs`, `LauncherCore.UpdateLauncher`, `godot/installer/launcher.iss`

## Context

Een nieuwere launcher moest de speler zelf van GitHub halen. Sinds [0129](0129-de-launcher-heeft-een-eigen-versie.md)
heeft de launcher een eigen nummer, dus is te zien of er een nieuwere is.

## Besluit

- Aanbod alleen als de launcher in de nieuwste release een hoger eigen nummer heeft. Het komt uit de versielijst die al
  wordt opgehaald: geen extra verzoek en niets over de speler.
- Niets zonder klik op "Launcher bijwerken". Niet terwijl een spel loopt.
- Het bestand wordt eerst tegen `SHA256SUMS.txt` van die release gecontroleerd.
- **Windows:** de nieuwe installer draait stil over de geinstalleerde map en start de launcher daarna weer; ook als hij
  niet afmaakt, dan zegt de launcher dat het niet lukte.
- **macOS en Linux:** uitpakken naast het programma, dan wisselen: wat het archief bevat vervangt het oude, dat pas bij
  de volgende start weggaat. Mislukt een stap, dan wordt alles teruggezet.
- Lukt het niet, dan blijft de oude werken en staat er een knop naar de releasepagina.
- Alleen de knop naar de releasepagina bij: Windows zonder installer (de zip), een Linux-programma met een andere naam,
  macOS buiten een `.app`.

## Afgewezen

- **Vanzelf bijwerken bij de start:** de eigenaar koos voor een klik.
- **Op Windows de zip over de map uitpakken:** een draaiend programma en zijn bibliotheken zijn niet te overschrijven, en
  de installer doet dat al.
- **Een los hulpprogramma dat wisselt:** een tweede programma om te ondertekenen en te onderhouden.

## Gevolgen

- De controlesom komt uit dezelfde release als het bestand: zij vangt een beschadigde download, niet een overgenomen
  repo. De programma's zijn niet ondertekend.
- Draait de nieuwe launcher niet, dan merkt de oude dat niet: de speler haalt hem dan zelf.
- De installer is alleen in CI te bouwen; de rookproef in `godot-release.yml` draait hem zoals de launcher hem start.
- Launchers van voor dit besluit bieden niets aan; die haal je nog eenmaal zelf.
