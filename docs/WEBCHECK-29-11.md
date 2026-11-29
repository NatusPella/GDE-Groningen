# Webcheck 29-11: de Pages-variant van main, lokaal getest

Doel: voordat een artikel nieuwe spelers naar de webversie stuurt, controleren of main als Pages-bouw werkt. Basis: origin/main `c799fe3dd`, versie 0.66.0 in de bouw. Bouw met `GDE_WEB_OPUS_ONLY=1 node web/build.mjs`, de wereld uit een eerdere gestagede kopie (`GDE_PREBUILT_WORLD`), geserveerd op `127.0.0.1:9120/GDE-Groningen/` met gzip (zoals Pages), headless Chrome met wegwerpprofiel, alleen localhost. Screenshots: `.scr/webcheck2/index.html` (niet in git). Scripts: `.scr/webcheck2/` (aangepaste kopie van de webcheck van 28-11).

## Uitslag

| Punt | Uitslag |
|---|---|
| 1 Laden 1280x720 en telefoon (390x844, 844x390) | Menu na ca. 9 tot 11 s (lokaal, 16,5 MB), geen mislukte verzoeken, niets extern. Eén consolewaarschuwing (zie bevinding A). |
| 2 Hoofdmenu en Instellingen | 3D-achtergrond (Martinitoren) werkt. Een nieuws-/feedbackregel staat er niet in het menu (niet aanwezig in deze main). Instellingen: alle 10 tabbladen openen, Escape en Terug brengen terug naar het menu (de fix van gisteren houdt). |
| 3 Nieuw spel, opening, M00, M01 | Moeilijkheidskeuze, opening (film met Rikus, Tessa en Tammo) speelt, een versgedrukte spatie slaat over, M00 (Tessa en Tammo bij de Privégarage, doel Loop naar de Vismarkt) en na de Vismarkt het doel Praat met Berend; de scène met Berend (nu mét hoofd) speelt met ondertitels. E-prompt "Loop naar een voertuig en druk E" zichtbaar. De hele film en de wandeling van 2,6 km zijn niet uitgespeeld: ik sloeg over en teleporteerde de speler (via `__debug.player`) naar de Vismarkt en naar Berend. |
| 4 Opslaan en laden | Autosave ("opgeslagen"), herladen, Doorgaan hervat in M01 (doel Stap in Berends bakkie). Save van 0.64.0 (`0.64-v0.64.0-echt.json`): geld 4.321 blijft, het verhaal begint bij het begin (opening, dan Loop naar de Vismarkt), geen fouten. |
| 5 Download, stemclips, budgetten | Zie hieronder. Geen fouten bij stemclips. |
| 6 `/play/` en toegangspagina | `/play/` (zoals de workflow het maakt) verwijst door naar de hoofdpagina; titel, lang=nl, beschrijving, noscript, manifest, icoon en favicon 200; service worker actief. |

## Cijfers

- Bouwtijd: 1 min 58 s met een warme Opus-cache (3.566 clips uit de hoofdmap gekopieerd; ca. 1.900 clips opnieuw ge-encodeerd). Een koude bouw kost op de runner ca. 8 minuten (zie de Pages-workflow).
- web-dist: 2.730 bestanden, 350,0 MB (audio 241 MB, wereld 70,5 MB); gzip-bouwtotaal ca. 316 MB. Binnen de 1 GB van Pages. (De itch.io-grens van 1000 bestanden geldt voor Pages niet.)
- Gedownload tot het menu: 16,5 MB (19,6 MB totaal bij 1280x720, 20,5 MB op telefoon). Tot het eerste doel M00 ca. 36 MB; na de Berend-scène 40,8 MB, waarvan 38 stemclips (534 kB). Een hele sessie haalt dus clips per stuk op; geen 404's.
- Opus: `audio/index.json` heeft `opusOnly: true` en 5.497 van 5.497 clips uit `game/audio` (waaronder de 563 nieuwe verhaalregels van de stemronde 28-11); elk heeft een `.webm`-tegenhanger (231 MB als Opus, 311,6 MB als mp3/wav).
- `scripts/audio_budget.mjs`: "Huidige stand: binnen alle budgetten" (5.458 stemclips, 99,2 MB). `scripts/pages_site_check.mjs web-dist --opus-only` en `scripts/web_shell_test.mjs`: groen.

## Bevindingen

**A. Simulatiewerker valt terug op de hoofdthread (waarschuwing, geen blokkade).** Reproductie: laad de webbouw; in de console en in `gde-foutlog` staat: `simulation worker unavailable, running on the main thread DataCloneError: ... (m) => buildPeutCanopy(canopy, m) could not be cloned` (simhost.js:63, simbridge.js:34). Oorzaak: `buildSimRoads` geeft het wegobject (met een luifel met functie `custom`, thuis3d.js:486) mee in `init`, en dat is niet te klonen. De fix van 28-11 (alleen `{ id, pts }` sturen, commit 8bf7fb2e9) is door een revert (6b04c59f4) weer teruggedraaid; ik heb hem niet opnieuw gezet. Gevolg: het spel werkt, alleen draait de voetgangerssimulatie op de hoofdthread (iets minder fps op trage pc's). Een foutlogregel komt in de speler-opslag. Advies: als de revert niet bewust om de werker zelf was, de fix opnieuw doen.

**B. Telefoon: menukaart valt rechts buiten beeld (staand) en in de liggende stand wordt de omschrijving onder Nieuw spel afgeknipt.** Bekend (issue #1425), nog niet gerepareerd; niet nieuw. Bezoekers op een telefoon zien een afgeknipte kaart, maar de knoppen werken.

**C. Klein: twee stapels sprekersballonnen over elkaar** ("Het begint te regenen..." en "Kiek, de eerste druppels...") bij het lopen naar de Vismarkt; leesbaar, geen fout.

Geen grote fouten. Geen code gewijzigd.

## Niet gedaan of niet gezien

Geluid zelf is niet beluisterd (headless; alleen gecontroleerd dat clips per stuk worden opgehaald zonder fouten). Safari voor 18.4 blijft zonder stem (Opus-only, ADR 0048). De volledige openingsfilm (ca. 3 min) is niet uitgekeken en de wandeling naar de Vismarkt is overgeslagen door een teleport. Wereldkopie komt van een eerdere gestagede build (doorspeel-28-11); de echte Pages-workflow haalt `gde-world.tgz` uit de release, dus controleer dat die dezelfde wereldversie bevat.

## Advies

GA voor het deployen van deze main naar Pages. A en B zijn geen blokkade.
