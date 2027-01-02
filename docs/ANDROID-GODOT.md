# Testversie van de Godot-port op telefoon en Quest 3

Een debug-APK om te proberen. De eigenaar speelt hem op de eigen smartphone (gemeld 02-01-2027); op een Quest 3 is hij nog niet gestart.
Bouwen: zie [godot/README.md](../godot/README.md), "Android". De APK van de JavaScript-app staat in [ANDROID.md](ANDROID.md).

## Wat je nodig hebt

Alleen `GDE-Groningen-<versie>-android-debug.apk` (het spel, ca. 75 MB). De wereld en het geluid (samen ruim 2 GB)
haalt het spel zelf op; houd ongeveer 6 GB vrij, liefst op wifi. Alleen voor 64-bits ARM (arm64).

**Let op bij een geïnstalleerde JavaScript-versie:** deze APK heeft dezelfde pakketnaam en een andere
(debug-)handtekening. Installeren lukt dan alleen na verwijderen, en dat **wist je saves**. Exporteer ze eerst in het oude
spel en lees het bestand daarna in bij Opgeslagen spellen.

## Telefoon

1. Zet de APK in de map Download en tik er in de app Bestanden op. Sta "onbekende apps installeren" toe voor die app
   en kies Installeren. Met `adb` kan het ook: `adb install GDE-Groningen-<versie>-android-debug.apk`.
2. Start GDE Groningen en kies **Alles downloaden en installeren** (ADR 0126). Het spel laat zien hoeveel dat is;
   bevestig. Een afgebroken download gaat later verder.

Lukt het ophalen niet, dan met de hand: download `GDE-Groningen-<versie>-android-audio.zip` en alle
`data`-zips van dezelfde release, en kies ze met **Zelf zips kiezen**.

## Quest 3

Het is geen VR-spel: het draait als plat venster in de Quest.

1. Zet ontwikkelaarsmodus aan (in de Meta Horizon-app op je telefoon, bij de instellingen van de headset).
2. Sluit de Quest met USB op de computer aan en sta in de headset USB-foutopsporing toe.
3. Installeer en kopieer met `adb` (of met SideQuest):
   `adb install GDE-Groningen-<versie>-android-debug.apk` en `adb push <zip> /sdcard/Download/` voor elke zip.
4. Open het spel in de appbibliotheek onder **Onbekende bronnen** en kies de zips zoals op de telefoon.

Besturing: een Bluetooth-gamepad is waarschijnlijk het prettigst; de controllers werken als aanwijzer (tikken).
Of de bestandskiezer, de besturing en de snelheid op de Quest goed werken, is nog niet bekeken.

## Verwijderen

Via de app-instellingen van het toestel. Dat wist ook de uitgepakte gegevens en de saves.
