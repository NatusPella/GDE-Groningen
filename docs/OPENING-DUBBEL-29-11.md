# Opening dubbel en afgekapte stem (29-11)

Feedback van de eigenaar op de testversie van main: "Ik zie nu twee openingsscènes bij een nieuwe game. De eerste mist nog veel TTS en wordt af en toe afgekapt. Het voelt dubbelop."
Meting: `node scripts/qa/opening_dubbel.mjs --label=<naam>` (Electron, een echt nieuw spel via het menu; wegwerpprofiel; `scripts/qa/tester_opening.page.js` logt elke cinematic, elk filmshot, elke ondertitel en elke stemopname met tijd). Beelden en ruwe tijdlijnen staan in `.scr/opening-dubbel/` (niet in git).

## Oorzaak 1: twee openingen achter elkaar

De standaardopening is de film (`openingfilm.js`, `intromontage.js` `playOpeningFilm`): C00.1 koude opening met titel, C00.2 keuken, C00.3 verhuisdag, en als laatste shot `c3-zweef`, de zweefvlucht naar het nieuwe thuis. Die laatste shot riep `r.flyShot()` aan. Geen enkele aanroeper gaf ooit een `flyShot` mee, dus elke film brak op zijn laatste shot (`TypeError: r.flyShot is not a function`). Het vangnet in `story.js` (film kapot, dan de oude opening) speelde daarna de hele OUDE opening: de trailermontage en de twee scènes uit `cutscenes.js` (keuken en verhuisdag), met dezelfde zinnen als de film.

### Tijdlijn VOOR (nieuw spel, gemeten, seconden na het kiezen van Nieuw spel)

| Wanneer | Duur | Wat | Code | Stem |
|---|---|---|---|---|
| 0 tot 29 | 29 | laden, M00 begint, HUD weg | story.js `opening` | nee |
| 29,7 tot 212 | 183 | film C00.1 (Rikus: Augustus, Martinitoren, weinig nieuws; titelkaart; Tammo met duiven), C00.2 (keuken, plan, huur, Rikus over de Fries, Kom. Werk.), C00.3 (verhuisdag, Snackprijs, bakkie) | `playOpeningFilm` | alle 30 regels hebben een opname |
| 212 | 0 | film breekt op `c3-zweef` (`r.flyShot is not a function`), `onDone(skipped, failed)` | intromontage.js | de laatste stem wordt afgekapt |
| 213 tot 240 | 27 | OUDE trailermontage (zon, fietsers, meeuw, werkboot, naamkaarten, titel, datumkaart), vooral onderschriften | `playTrailerMontage` (`playOld`) | nauwelijks stem: de eigenaar hoort "mist TTS" |
| 240 tot 254 | 14 | wachten/laden | story.js | nee |
| 254 tot 412 | 158 | OUDE akte keuken en verhuisdag: Rikus "Moi, Nachtstreek", "Het is vrijdag 14 augustus", alle keukenregels en verhuisregels nog een keer ("Honderdvijftig euro. Ik heb er acht.") | `playScript` `story-opening` | wel opnames |
| 412 | | stap h1-vismarkt | | |

Totaal ruim 6,4 minuten opening, waarvan de inhoud twee keer.

### Wat de elementen vertellen en waar ze overlappen

| Inhoud | Film | Oude opening | Overlap |
|---|---|---|---|
| Rikus' radio, de stad, titel | C00.1 | trailermontage, "Moi, Nachtstreek" | ja, tweemaal |
| Tammo en Tessa kennen, de bank zegt nee ("Uw plan is sympathiek") | C00.2 | keuken | woordelijk dezelfde regels |
| De wedstrijd, de standplaats, de snackwagen als tekening, Paddepoel, "Samen" | C00.2 | keuken | woordelijk |
| Rikus over de Fries in een blauw colbert (zaadje Jelle) | C00.2 | keuken | woordelijk |
| Verhuizing, Snackprijs, honderdvijftig euro, bakkie lenen | C00.3 | verhuisdag | bijna woordelijk |
| Zweefvlucht naar de speler | C00.3 | geen | alleen de film (brak) |

De Vismarkt-wandeling erna (`h1-vismarkt`: Us Mem Snacks-spot, bord Vrije standplaats) herhaalt niets uit de film en sluit aan op "Dus we lenen een bakkie".

## Oorzaak 2: afgekapte stem (en "mist TTS")

- Alle 30 gesproken regels van de film hebben een opname met exact dezelfde tekst (Rikus' eerste regel in `audio/voicelines/trailer`, de rest in de lijnenbank; Tessa staat in de bank als Anita). Er ontbreekt dus niets in de film zelf; wat de eigenaar als "veel TTS mist" hoorde, was de oude trailermontage (onderschriften zonder stem) die erachteraan speelde, en de onderbreking van de film op de laatste shot.
- De filmklok (`cinematics.js`, `realtime: true`) liep op `max(dt, wallDt)`: twee metingen van hetzelfde beeld die onafhankelijk jitteren, en steeds de grootste telt. Gemeten: de film liep 12% te snel (bij 30 tot 50 fps). Elke regel start op filmtijd; de volgende regel start dus 12% eerder dan de opname lang is en stopt de stem van de vorige (`stopStoryVoice`). De lange regel L42 (11,1 s opname, de Snackprijs en het werkbewijs) verloor ruim een seconde van zijn slot. Dit is het "af en toe afgekapt" (sterker bij een snelle machine).
- Een opname die te laat begint (eerste keer laden van de mp3, een haperend beeld) werd door de volgende regel afgebroken (gemeten: `AbortError` op L24 en L13 onder belasting).

## Oplossing: één samenhangende opening

Keuze: de film is DE opening (koude opening, titel, keuken, verhuisdag, zweefvlucht); de oude opening vervalt als hij niet nodig is. De film bevat alle inhoud van de oude scènes en behoudt alle opgenomen regels; geen regel is geschrapt of herschreven, dus geen nieuwe TTS-ronde. De oude opening blijft alleen als noodterugval als de film niet te bouwen is of breekt voor zijn laatste twee shots (`?oudeopening` blijft voor vergelijking).

1. `defaultFlyShot` in intromontage.js: de zweefvlucht heeft altijd een camerapad (van hoog boven de speler naar de volgcamera, kiest de eerste vrije kant zodat de camera niet in de toren staat).
2. Een film die in zijn laatste twee shots breekt, geeft `failed: false` door: geen oude opening bovenop een verteld verhaal.
3. De filmklok is de muurklok (`wallDt`), niet het maximum van twee metingen.
4. Elke opname krijgt 0,3 s lucht erna (`FILM_VOICE_PAD`, was 0,12 s) en de film wacht ten hoogste 1,5 s per regel op een stem die nog speelt na zijn slot (`holdForVoice`, `isStoryVoiceBusy` in audio.js).
5. Overslaan met spatie: een verse druk, pas na 0,5 s (was 0,25 s; #1341 blijft).
6. `cutscenes_voicedur_test.mjs` toetst de film: elke regel heeft een opname met exact zijn tekst, elke opname past in zijn venster met minstens 0,3 s lucht, de film duurt hoogstens 240 s. `openingfilm_test.mjs` houdt de vier koppelingen vast.

Saves: geen stapvolgorde of save-formaat gewijzigd (M00 en h1-vismarkt blijven). Samen spelen: de opening blijft lokaal en per speler (zie `openingfilm.js` MULTIPLAYER); de wijziging raakt alleen de lokale filmklok en het lokale terugvalpad.

### Tijdlijn NA (ontwerp en gemeten)

| Wanneer | Duur | Wat |
|---|---|---|
| 0 tot ca. 29 | | laden, HUD weg (zoals eerder) |
| ca. 29 tot ca. 220 | ca. 190 | film C00.1 tot en met de zweefvlucht, alle 30 regels met stem, geen oude trailer, geen tweede keuken |
| daarna | | direct de eerste wandeling (h1-vismarkt) |

Gemeten na de wijziging (`.scr/opening-dubbel/na2`): de film speelt tot en met `c3-zweef` en gaat direct naar h1-vismarkt; geen `story-opening` meer. Op deze zwaar belaste machine (andere Electron-runs tegelijk) liep de film trager dan de wandklok (haperende beelden; de klok springt nooit over 0,25 s per beeld), dus de totale duur daar zegt niets over een normale machine.

## Niet gezien of niet gemeten

- De stemmen zelf zijn niet beluisterd: de meetomgeving heeft geen echt audioapparaat, het `ended`-event van de opnames kwam niet binnen. Gemeten is dat elke regel start en welke start faalt.
- Beelden: `.scr/opening-dubbel/index.html` (21 shots, 1920x1080 begin/midden/einde; 1280x720 per shot in voor/ en na3/). Niet bij alle shots alle drie de beelden bekeken; c2-raam niet beoordeeld (het meetgereedschap toonde c2-kom).

## Beeldbevindingen (Haiku-scan $0,02 en eigen blik)

1. Naamkaart (TAMMO, TESSA) en onderschriften plakten tegen de linkerrand: `#intro-montage > div:not(.ds-sub)` (inset 0) won van `.im-lower`/`.im-cap` (left 6vw). Opgelost met `> div.im-lower`/`> div.im-cap`; bewezen in od-naam.
2. De zweefvlucht (`c3-zweef`, nooit eerder gezien) werkt nu; eerste versie had de camera in de toren, nu kiest hij de eerste vrije kant.
3. Een blauwe pigeon-spot-badge hing in de bomen van c1-fietsen en c1-meeuw; nu verborgen tijdens de film, bewezen in .scr/film/od-duif.
4. Open (niet opgelost): Tammo van achteren in de keuken (c2-plan, c2-thuis) toont haarlokken als spikes; de voordeur van de woontoren in c3-toren en c3-geld is een witte vlakke plaat zonder textuur en het bord Voordeur zit deels achter het afdak; c1-titel, c2-wagen, c2-huur, c1-daken, c1-deur alleen op beginbeeld gezien.
