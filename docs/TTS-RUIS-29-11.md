# Ruis aan het einde van spraakclips (29-11)

Melding van de eigenaar: "Tammo TTS eindigt met ruis." Dit document zegt wat er gemeten is, wat er is hersteld en wat niet.
**Niets is beluisterd.** Alles is gemeten met ffmpeg en een eigen analyse; of een einde hoorbaar hinderlijk is, weet alleen een luisteraar.

## Wat het is

Na het laatste woord staat in veel clips nog een stuk ruisvloer van ca. -40 tot -50 dBFS (20 tot 28 dB onder de spraak, 50 tot 800 ms) dat in één keer in digitale stilte valt ("ruisplateau"). De opnamepijplijn (`tts_lines.py`) snijdt de TTS-staart op -45 dB af: wat net boven die drempel blijft staan is de ruisvloer van de TTS, en daarna volgt de vaste stilte van 120 ms. Bij een deel van de clips is het einde van de opname zelf hard afgekapt (geen uitdoving).

- Het is **niet alleen Tammo**: 10 procent van de 1.353 Tammo-clips, tegenover 20 procent van de 1.545 Anita-clips en 9 tot 16 procent bij Jelle, Rikus, Roelie en Hilbrand. Tammo valt op omdat hij het meest spreekt, ook in de barks (`tammo/opgepakt_v1.ogg`: 330 ms ruisplateau).
- Hetzelfde patroon zit in de oude en de nieuwe stemronde.

## Meting

`scripts/tts_staart_meting.mjs` (met `tts_staart_lib.mjs`) leest alle 5.456 clips (7 stembanken en de ogg-barks in `tammo/` en `anita/`) en meet per clip: niveau per 10 ms, het spraakeinde (laatste frame boven -38 dBFS), de staart (ruisduur en hoogste niveau na het spraakeinde, sprong naar stilte), stoten na een lange stilte, DC-offset, de amplitude in de laatste 2 ms (hard einde) en de spectrale vlakheid. Een clip scoort als hij een ruisstaart van minstens 40 ms boven -60 dBFS heeft, een stoot na stilte, een hard einde (meer dan 1 procent van vol in de laatste 2 ms) of DC. Een "tik" (één los frame na een korte stilte, soms het loslaten van een k of t) wordt niet gemeld als fout, omdat het ook spraak kan zijn.
Luisterpagina met golfvormen (laatste 600 ms, voor en na): `node scripts/tts_staart_rapport.mjs`, uitvoer `.scr/tts-ruis/index.html` (niet in git).

## Herstel

`scripts/tts_staart_fix.mjs` (deterministisch en herhaalbaar): per verdachte clip de spraak tot het spraakeinde plus 20 ms houden, 30 ms uitdoving (cosinus), 120 ms stilte erachter (zoals de pijplijn), opnieuw coderen met dezelfde instellingen (mp3 mono 24 kHz 48 kbit/s; ogg libvorbis q4 zoals `audio_slank.mjs`), daarna de luidheid terugbrengen naar de oude waarde (opnieuw coderen kost ca. 0,5 dB). Het spraakdeel blijft bit voor bit gelijk (alleen de laatste 30 ms zijn uitgefade); de gesproken tekst, de sleutel (`Spreker|tekst`) en de bestandsnaam veranderen niet, dus `voice_coverage` blijft gelijk. De duur in `manifest.json` is bijgewerkt (korter); ogg-barks hebben geen manifest.

**Originelen terugkrijgen:** alles staat in git. Basis voor de reparatie is `d3c8d3923`: `git checkout d3c8d3923 -- game/audio/voicelines/<map>` (en de `manifest.json` ernaast) zet een bank terug; daarna kan het script opnieuw draaien (`--dry` toont wat het zou doen).

Formaten die het spel laadt: mp3 voor alle stembanken (via `manifest.json`, `voicebank.js`) en ogg voor de barks in `tammo/` en `anita/` (hard in `audio.js`); er is geen opus of wav. Beide zijn hersteld.

## Cijfers

Zie het eindrapport van de bouw (aantallen voor en na) en `node scripts/tts_staart_test.mjs [--alles]`.

## Opnieuw opnemen

Een ruis die midden in het spraakdeel zit (niet knipbaar) is niet gemeten als aparte klasse; er is niets opnieuw opgenomen (geen TTS-run, de sleutel is niet gebruikt). Clips waarvan de opname zelf hard is afgekapt zijn alleen uitgefade, het woord blijft zo kort als de opname was: luister `Berend Bos|Gips.` (0,34 s) en de vijf uit het halfuurrapport (M01.5#6, M02.4#0, J1#1, O1#10, C00.2#8).

## Nog niet beluisterd

Of de staarten nu goed klinken (geen te vroeg afgekapt zacht woordeinde bij de drempel van -38 dBFS), of de twee generaties mp3 (opnieuw gecodeerd, 48 kbit/s) hoorbaar slechter zijn, en of er nog ruis in het spraakdeel zelf zit.
