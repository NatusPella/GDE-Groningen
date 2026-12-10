# F4o: web, Android, controller en touch (kwaliteitsronde 0.70, #1460)

Gemeten op 11-12 met `scripts/web_rit.mjs` (headless Chrome via CDP, eigen wegwerpprofiel, geen echte opslag) tegen een
lokale Pages-bouw (`web/build.mjs`, `GDE_PLAY_PATH=play`, `GDE_WEB_OPUS_ONLY=1`, wereld van een recente stage) achter
`web/serve.mjs 8794 --prefix=/GDE-Groningen/ --gzip`. Headless rendert zonder GPU: de fps zegt niets over echte toestellen.

## Webversie (desktop 1280x720 en telefoon 412x915 met touch)

| | desktop | telefoon (na de fixes) |
|---|---|---|
| startmenu bereikt | 23,3 s | 28,6 s |
| Nieuw spel tot spel (incl. moeilijkheid) | 41,6 s | 37,1 s |
| opening: filmpje, zwarte beelden | ja, 0 | ja, 0 |
| consolefouten, mislukte verzoeken | 0, 0 | 0, 0 |
| opslagsleutels | alleen `gde-*` | alleen `gde-*` |
| radio | N toont zenderkaart, N vasthouden opent wiel | Meer › Radio en Meer › Zenders; tik op Uit zet uit |
| 120 s rijden over de weg | 1044 m, niet vastgelopen | 810 m, 1 keer klem |
| verzoeken totaal (wereld en code) | 667, 40,7 MB | 673, 40,9 MB |
| opslaan, herladen, Doorgaan | zelfde stap, geld en plek | zelfde stap, geld en plek |

Vóór de fixes (main-JS, telefoon): in een auto stond geen Radio of Zenders achter Meer, en de knop Hef deed niets.

## Gevonden en gerepareerd

- Touch: radio in voertuigen bereikbaar (Meer › Radio, Meer › Zenders), ook fiets en motor.
- Zenderwiel op touch: ging meteen dicht door de klik na de tik; een vervagend wiel at de volgende tik.
- Zenderkaart lag staand op Vuur en Achteruit; staat nu boven de linkerknoppen.
- Hef-knop in auto, fiets en motor deed niets (T is daar alleen het zinnenwiel van Samen spelen).
- Controller-indeling en hulp: radio-regels klopten niet met F3q (N kort, vasthouden, Shift+N).
- Telefoon-app: terug naar de app sloot een open pauzemenu (android-bridge.js).

## Niet gedaan

- Android-APK en emulator: geen Android-SDK, adb of emulator op deze machine. De bridge is getest in node
  (`android_bridge_test.mjs`), de touchpaden headless op 412x915 met touch-emulatie.
- Echte telefoon, echte GPU-fps: niet bekeken.

## Beelden

- `web-mobiel-412x915-zenderkaart.jpg`, `web-mobiel-412x915-zenderwiel-in-spel.jpg`: de echte webbouw.
- `android-staand-412x915-zenderwiel.jpg`, `klein-liggend-800x360-*.jpg`: `touch_browser_test.mjs`.
