# Geluid in de eerste uren: meting en fixes (UX-audit 01-12)

Branch `ux-d-01-12`. Niemand heeft dit **beluisterd**: alles is gemeten met ffmpeg (EBU R128, silencedetect) of met een echte Electron-run met de audiotap (`--audio-graph`, `scripts/qa/audio_eerste_uren.mjs`).

## Gemeten en gefixt

| Punt | Meting | Fix |
| --- | --- | --- |
| G-Music-nummers | -16,3 tot -11,3 LUFS (5 dB); de nieuwe Moi Grunn-takes lagen 4 dB onder de rest | trim per nummer naar -13 LUFS uit `lufs` en `peak` in het manifest (`radiolevel.js`, `scripts/audio_gmusic_loudness.mjs`); spreiding nu 2,8 dB |
| Zender-jingles | -18 LUFS, 6 dB onder de nummers | trim naar -15 LUFS |
| Gat tussen nummers | elk nummer eindigt met 2,3 s onder -45 dB; vier nummers beginnen met 1 tot 1,5 s stilte | `end` en `start` per nummer in het manifest; de radio gaat door als de muziek klaar is. Live gemeten: na het zetten van de positie 2 s voor `end` wisselt de radio na 2,05 s, één keer, het oude element staat stil |
| Menu-lus (pauzemenu) | -16 LUFS gemasterd en nog eens x0,7: 6,6 dB onder de missiemuziek | x1: 3,5 dB eronder |
| Alledaagse opnames | `scripts/sfx_samples_levels.mjs`: twee stappen op hetzelfde oppervlak tot 4,5 dB verschil, UI-tikjes en schuifregelaar 9 dB, lichtschakelaar, snackverpakking, koffiemachine 8 tot 10 dB onder de mediaan | `sfx/sampletrim.js` (gegenereerd door `scripts/sfx_samples_trim.mjs`): per familie op de mediaan, nooit meer dan 3 dB onder de categorie, piek blijft onder -1 dBFS |

## Live run (Electron, audiotap)

420 effecten en opnames in het echte spel via `world.audioEvents`, plus 24 spelgebeurtenissen: geen effect blijft in een rustige herhaling stil. Eerste lijst met 17 "stille" effecten was ruis van de meting (afkoeltijd, een stem die net sprak, synth zonder buffer); in een los herhaald (3 s rust) bleven alleen `stadion_slide` (piek 0,02 tot 0,05) en `shop_bell` (soms 0,02 tot 0,04, soms 0,4 tot 0,7) laag. De oorzaak van die spreiding is niet gevonden.

## Moet beluisterd worden

- `shop_bell` (winkel openen): klinkt hij elke keer even hard? Meting: 0,43, 0,03, 0,74, 0,04, 0,02 in vijf keer (`game/audio/sfx/winkelbel_deur.ogg`, `shop_door_chime_0..2.ogg`).
- `door_house_open` (huisdeur): 0,05 tot 0,5 in vijf keer; mogelijk te zacht in een gesprek.
- Radio: de eerste overgang tussen twee nummers (geen gat meer); de jingles op -15 LUFS; het nieuwe niveau van `Slik_en_zonnebril.mp3` (zachtste nummer; `Moi_Grunn_Motief` staat sinds 11-12 niet meer op de radio) tegenover `Hete_Eierbal_Polka_Tweede_Versie.mp3`.
- Het einde van elk nummer: wordt een uitloop of galm afgekapt (`end` is het begin van de stilte plus 0,3 s)?
- Menu-lus `scenario/menu_loop.mp3` in het pauzemenu: nu 3 dB luider.
- De getrimde UI-tikjes (`ui_button_hover_*`, `ui_slider_tick_*`, `ui_tick_soft_*`) en stappen op nat (`stap_wet_*`) en zand: te hard geworden?

## Niet gemeten

Klikken en naden bij muziekovergangen (menu, opening, spel, missie), de radio in een voertuig, de telefoon, tunnels, binnen en buiten. De audiotap logt alleen piek en RMS per blok van de hoofduitgang.
