# Testversie van de Godot-port op telefoon en Quest 3

Een debug-APK om te proberen. Nog niet op een toestel gestart: niet op een telefoon en niet op een Quest 3.
Bouwen: zie [godot/README.md](../godot/README.md), "Android". De APK van de JavaScript-app staat in [ANDROID.md](ANDROID.md).

## Wat je nodig hebt

Vier bestanden met dezelfde versie:

- `GDE-Groningen-<versie>-android-debug.apk` (het spel, ca. 75 MB)
- `GDE-Groningen-<versie>-android-audio.zip` (geluid, ca. 550 MB)
- `GDE-Groningen-<versie>-data-1.zip` en `-data-2.zip` (wereld; neem alle `data`-zips; samen ca. 2,6 GB)

Houd ongeveer 8 GB vrij op het toestel. Na het uitpakken mag je de zips weggooien.
Alleen voor 64-bits ARM (arm64).

**Let op bij een geïnstalleerde JavaScript-versie:** deze APK heeft dezelfde pakketnaam en een andere
(debug-)handtekening. Installeren lukt dan alleen na verwijderen, en dat **wist je saves**. Exporteer ze eerst in het oude
spel en lees het bestand daarna in bij Opgeslagen spellen.

## Telefoon

1. Zet de vier bestanden in de map Download (USB-kabel, "Bestandsoverdracht").
2. Tik in de app Bestanden op de APK. Sta "onbekende apps installeren" toe voor die app en kies Installeren.
3. Start GDE Groningen. Kies **Zips kiezen** en selecteer de audio-zip en alle data-zips (tegelijk of een voor een).
4. Wacht tot het uitpakken klaar is; laat de app open staan. Daarna start het spel.

Met `adb` kan het ook: `adb install GDE-Groningen-<versie>-android-debug.apk` en `adb push <zip> /sdcard/Download/`.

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
