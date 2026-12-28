# VR-proef (Meta Quest 3, later Quest 2)

Een technische proef: rondlopen door de stad in VR. Geen VR-versie van het spel. **Nog niet in een headset getest.**

## Wat er wel en niet in zit

Aan met `--vr` (pc, samen met `--xr-mode on`) of de exportpreset "Quest". Zonder een van beide verandert er niets.

Wel: hoofd volgen, soepel lopen met comfortrand, teleporteren, draaien in stappen van 30 graden, controllers als blokjes
(blote handen als bolletjes, alleen kijken), een paneeltje op de linkerpols (tijd, afstand tot het doel, beeldsnelheid),
laagste grafische niveau, een logbestand met frametijden.

Niet: HUD, menu's, films, titelscherm, praten, kopen, missies starten, instappen, gebouwen in, gesproken tekst, opslaan.
Fysiek rondstappen in de kamer verplaatst alleen je kijkpunt: je lichaam (en de botsing met muren) blijft staan.

Samen spelen: VR is iets van het eigen scherm; de anderen zien je lopen, een teleport als een sprong. Niet getest.

## Besturing

| Knop | Actie |
| --- | --- |
| Linkerstick | lopen in de kijkrichting; indrukken: rennen |
| Rechterstick links/rechts | draaien |
| Rechterstick vooruit, dan loslaten | teleporteren naar de gele ring |
| A | zicht opnieuw uitrichten |

## Route 1: via de pc (eerst doen, geen Android nodig)

De pc (RTX 3060) rekent, de Quest toont. Zo test je besturing, schaal en misselijkheid meteen. De beeldsnelheid zegt
**niets** over hoe het op de Quest zelf draait.

1. Verbind de headset. SteamVR staat al op de pc en is de actieve OpenXR-runtime: installeer op de Quest de gratis app
   "Steam Link" uit de winkel van Meta, zet pc en Quest op hetzelfde netwerk (pc met kabel, Quest op 5 GHz) en start
   Steam Link op de Quest. Alternatief: de app "Meta Horizon Link" op de pc (Air Link of een USB 3-kabel); zet die dan
   in haar instellingen als OpenXR-runtime.
2. Dubbelklik `godot\scripts\vr_pc.cmd`, of in PowerShell, met de wereld van een andere map:
   `pwsh godot\scripts\vr_pc.ps1 -Wereld C:\Users\<jouw-naam>\GIT\Godot-spelen\godot\data\wereld`

Zonder headset kijken of de scene start: voeg `-Proef` toe (opent een gewoon venster).

## Route 2: op de Quest zelf (APK)

Er is **nog geen APK**: op de pc ontbreekt de Android SDK. De basis (preset "Android", speldata als zips, ADR 0112) komt
van de branch `godot/android`, die in deze branch is samengevoegd; ook die is nog nooit gebouwd of op een toestel gestart.

### Downloads die nodig zijn (groottes zijn schattingen, behalve de plugin)

| Wat | Grootte | Bron |
| --- | --- | --- |
| Android command-line tools | ca. 150 MB | developer.android.com/studio (onderaan de pagina) |
| `platform-tools` (adb), `build-tools;36.1.0`, `platforms;android-36` | samen ca. 150 MB | `sdkmanager` |
| `ndk;29.0.14206865`, `cmake;3.22.1` | ca. 700 MB (uitgepakt ca. 2,5 GB) | `sdkmanager` |
| Gradle 8.14.5 en de bibliotheken die hij haalt | ca. 0,5 GB | services.gradle.org, Google Maven, Maven Central |
| `microsoft.netcore.app.runtime.mono.android-arm64` (.NET 10) | enkele tientallen MB | nuget.org |
| Godot OpenXR Vendors 5.2.1 (aanbevolen, niet verplicht) | 27 MB | github.com/GodotVR/godot_openxr_vendors/releases |

Al aanwezig: Godot 4.8 .NET met exportsjablonen, JDK 21 (Godot raadt 17 aan, nieuwer werkt ook), SteamVR.
C# op Android noemt Godot zelf **experimenteel**.

### Bouwen (ontwikkelaar)

Na de downloads: SDK- en Java-pad in Godot (Editor Settings, Export > Android), Project > Install Android Build
Template, plugin in `src/Gde.Game/addons/` en in de preset "Quest" de Meta-plugin aanzetten, `nuget.org` tijdelijk als
pakketbron, dan `godot --headless --path godot/src/Gde.Game --export-debug Quest <map>/gde-vr.apk`. `scripts/package.sh` kent de preset
"Quest" nog niet: `apk/base.zip` en de data-zips komen nu uit `package.sh --preset=Android`; dat moet nog samenkomen.

### Installeren (eigenaar)

1. Maak op developers.meta.com een ontwikkelaarsaccount/organisatie (eenmalig) en zet in de Meta Horizon-app op je
   telefoon bij de headset "Ontwikkelaarsmodus" aan. Herstart de Quest.
2. Sluit de Quest met USB aan op de pc en kies in de headset "USB-foutopsporing toestaan".
3. Installeer: `adb install -r gde-vr.apk`, of sleep de APK in SideQuest (sidequestvr.com, ca. 100 MB).
4. Speldata: in de headset is het 2D-scherm om zips te kiezen niet te zien. Pak daarom de `data`-zips en
   `android-audio.zip` op de pc samen uit (er ontstaat een map `gde`) en zet die op de Quest met
   `adb push gde /sdcard/Android/data/nl.natuspella.gde.groningen.quest/files/` (enkele GB). **Niet getest**; start de
   app eerst een keer zodat die map bestaat. Ontbreekt er iets, dan staat er in VR "Speldata ontbreekt".
5. Starten: Bibliotheek > Onbekende bronnen > "GDE Groningen VR".

## Wat de eigenaar nakijkt

Stop bij misselijkheid. Speel 10 minuten: thuis starten, een straat uit lopen, teleporteren, draaien.

- **Beeldsnelheid:** hapert het beeld, of zwemt de wereld bij snel draaien? Kijk op het polspaneel (op de Quest is het
  doel 72 beelden/s).
- **Misselijkheid:** bij soepel lopen, bij draaien, bij teleporteren? Helpt de donkere rand of stoort hij?
- **Besturing:** lopen volgt de kijkrichting, rechts draait rechtsom, de ring landt waar je richt, A richt uit.
- **Schaal:** zijn deuren, mensen, fietsen en stoepranden levensgroot? Klopt je ooghoogte staand en zittend?
- **Beeld:** iets dat maar in een oog te zien is, flikkert, of aan de beeldrand verdwijnt? Gras, water, lucht, regen.

## Frametijden na de test

Elke VR-run schrijft `vr/frametijden-<datum-tijd>.csv`, een regel per seconde (beelden, gemiddelde, p95, maximum, te
late beelden, CPU- en GPU-tijd, draw calls, driehoeken, plek). Stuur het laatste bestand mee met je bevindingen.

- Via de pc: `%APPDATA%\Godot\app_userdata\GDE Groningen\vr\`
- Op de Quest (debug-APK): `adb exec-out run-as nl.natuspella.gde.groningen.quest ls files/vr`, dan
  `adb exec-out run-as nl.natuspella.gde.groningen.quest cat files/vr/<bestand> > test.csv`. Meekijken kan met
  `adb logcat -s godot` (om de 5 seconden een regel).

## Budget

Richtlijnen van Meta per beeld
([unity-perf](https://developers.meta.com/horizon/documentation/unity/unity-perf/)):

| | Draw calls (drukke simulatie) | Driehoeken |
| --- | --- | --- |
| Quest 3 (doel) | 200-300 | 1,3-1,8 miljoen |
| Quest 2 (ondergrens later) | 80-200 | 0,75-1 miljoen |

Meten op de pc: `vr_pc.ps1 -Proef -Extra '--vr-meet=30'` draait een rondje en drukt gemiddelde en hoogste waarde af.

Gemeten op 28-12 (`-Proef`, RTX 3060, Mobile-renderer, laag, rondje van 20 s; geen multiview, dus een benadering):

| Plek | Draw calls gemiddeld / hoogst | Driehoeken gemiddeld / hoogst |
| --- | --- | --- |
| Voor de flat | 656 / 737 | 1,5 / 1,7 miljoen |
| Grote Markt | 784 / 882 | 2,7 / 3,0 miljoen |

**Boven budget:** draw calls 2 tot 4 keer die van de Quest 3, driehoeken op de Grote Markt 1,5 tot 2 keer. Een kortere
zichtafstand (`--vr-ver=500` in plaats van 1500) gaf op de Grote Markt geen verschil, dus de winst moet uit lagere
detailniveaus, samenvoegen per tegel en minder verkeer en mensen komen. Via de pc speelt dit niet; op de Quest zelf is
72 beelden/s nu niet te verwachten.

