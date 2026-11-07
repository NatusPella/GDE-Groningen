# Uploadpakket 3: twee bijgewerkte trailers van GDE Groningen – Zomer vol misdaad

Er is **niets geüpload, gepubliceerd of aangemaakt**. Alles hieronder is klaargezet; het uploaden doe jij (of geef akkoord).

Deze versie is opnieuw opgenomen op de nieuwste main (versie 0.57.4, 6/7 november 2026): nieuwe menu's, de boerderij,
de herziene Samen-spelen-hub, de fotomodus, golf met z'n tweeën en nieuwe verhaalclips. Omdat de Electron-binary op deze
pc niet meer start, zijn de opnames via de Chrome-route gemaakt (`scripts/trailer/chrome_run.mjs`); de clipscripts, de
vaste tijdstap en de montage zijn dezelfde. De oude pakketten (`GDE-uploadpakket`, `GDE-uploadpakket2`) zijn niet aangeraakt.

## Wat zit erin

| Map | Inhoud |
|---|---|
| `video/` | `GDE-Groningen-gameplaytrailer-1080p60.mp4` en `GDE-Groningen-verhaaltrailer-1080p60.mp4` (H.264 + AAC, 1920x1080, 60 fps, -14 LUFS) |
| `thumbnails/` | per video twee miniaturen van 1280x720 (JPEG, onder 2 MB), uit de game zelf met de titel |
| `teksten/` | per video titel, beschrijving (met 18+-regel en hoofdstukken), tags en de instellingen voor YouTube |
| `controle/` | luidheidsgrafieken, rapporten en de beeldbladen (één beeld per seconde) waarmee de trailers zijn nagekeken |

De controle in woorden staat in `docs/TRAILER-CONTROLE.md` in de repo (branch `trailers-2026-11-06`); de scripts om alles opnieuw te maken staan in `scripts/trailer/` (zie de README daar, met de Chrome-route).

## Uploadplan (alles eerst Privé)

1. Upload beide MP4's op YouTube met **Zichtbaarheid: Privé**.
2. Titel, beschrijving en tags uit `teksten/*.txt`. De hoofdstukken staan al onderaan de beschrijving (beginnen op 00:00, elk minstens 10 s).
3. Miniatuur: kies per video één van de twee (A of B); de andere is reserve.
4. Instellingen: niet voor kinderen, categorie Gaming, taal Nederlands. De leeftijdsbeperking en de melding voor veranderde content staan in `teksten/*.txt`; kies bij twijfel de strengste optie.
5. Kijk beide video's één keer helemaal door op YouTube (beeld en geluid, ondertitels leesbaar) voor je iets anders dan Privé kiest.
6. Pas daarna, met jouw akkoord: Niet vermeld of Openbaar. Plaats de downloadlink in de beschrijving (staat nu als "(link volgt)").

## Let op

- De stemmen en de muziek zijn bestaande opnames uit de game (Google Gemini, vooraf gemaakt); er is niets nieuws ingesproken. Dat staat ook in de beschrijving.
- In het beeld komt alleen "NatusPella" voor; geen andere namen.
- Wat niet is gecontroleerd staat in `docs/TRAILER-CONTROLE.md` onder "Niet gecontroleerd".
