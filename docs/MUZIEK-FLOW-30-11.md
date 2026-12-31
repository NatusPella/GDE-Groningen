# Muziek uit Google Flow Music (30-11)

Bron van alle stukken hieronder: **Google Flow Music, door de eigenaar gemaakt en aangeleverd (30-11)**. Daarmee geldt het oudere besluit "geen AI-score" (18-10, #66) niet voor deze stukken: de eigenaar maakte ze zelf. Branch `muziek-flow-30-11`.

**Niets is beluisterd door de agent die dit koppelde.** Alleen gemeten (loudness, true peak, naad) en gelezen. De keuze van de eigenaar (welke take, welk nummer waar) komt uit zijn eigen chats. Wat nog te beluisteren staat: zie onderaan.

## Besluiten

- Eigenaar 30-11: de tekst van de Hete Eierbal Polka (aardgas, trillende grond) en Groninger Storm (breek het ijs) is goedgekeurd als satire voor de radio. (Eerst waren ze achtergehouden wegens constitutie 3 en 6; dat vervalt hiermee. De tekst bevat dus bewust gaswinning en natuurijs, alleen als satire op de radio en met de zorg die constitutie 6 vraagt.)
- Eigenaar 30-11: geen radiozenders met "Binnenkort". Een zender staat of in het spel of niet. Daarom geeft `listChannels` (radiochannels.js) alleen zenders terug die echt te kiezen zijn (genoeg nummers, en een geheime zender alleen als hij gevonden is); een te kleine pool is status `closed`. Zie ADR 0046 (aangepast) en RADIOZENDERS-21-11.md.
- Welk nummer bij welke zender hoort, volgt het voorstel van de eigenaar; de genres zijn afgeleid van titel en opdracht, niet van luisteren.
- Eigenaar 11-12: de Moi Grunn-nummers uit Flow Music waren bedoeld ter vervanging van de oude themesong, niet voor de radio. Take 4 (`theme/moi_grunn_thema.mp3`) blijft de themesong (titel en menu, trailer, openingsmontage, aftiteling); de vier andere takes (`Moi_Grunn_Stoere_Versie`, `Moi_Grunn_Zanghaak`, `Moi_Grunn_Motief`, `Moi_Grunn_Trailerversie`) zijn van de radio gehaald en uit de repo verwijderd (ca. 11 MB). G-Music houdt 56 nummers, Tokkie Beats 15; elke zender haalt nog `MIN_POOL` (6). Squad G35, #1460.

## Wat waar staat

| Stuk | Bestand in de repo | Gebruik |
|---|---|---|
| Moi Grunn (Instrumental Cool), take 4 | `game/audio/theme/moi_grunn_thema.mp3` (vervangt het oude titelthema) | themesong: `theme.js`, `trailer.js`, openingsmontage, credits (C40 in MUZIEKLIJST-21-11) |
| Moi Grunn Ambient Menu Loop | `game/audio/scenario/menu_loop.mp3` | sleutel `menu` in `scenario.js` |
| 90s Trailer Edit | `game/audio/trailer/trailer_gameplay.mp3` | klaar voor de nieuwe gameplaytrailer; nog nergens aan gekoppeld (die wordt apart gebouwd). Eigen map, zodat `muziek_telling_test` (één titelnummer in `theme/`) klopt |
| Hete Eierbal Polka (2 versies) | `game/audio/gmusic/Hete_Eierbal_Polka.mp3`, `..._Tweede_Versie.mp3` | Wierde Radio (stijl `volks`) en G-Music |
| Eierbal Express (happy hardcore) | `Eierbal_Express.mp3` | Tokkie Beats (stijl `dance`) en G-Music |
| Er gaat niks boven! (feestversie, happy hardcore) | `Er_Gaat_Niks_Boven_Feestversie.mp3` | Tokkie Beats (`dance`) en G-Music overdag (`time: day`) |
| Tegenwind (deep house; de tweede versie is op 31-12 weggehaald voor de audioruimte, #2015) | `Tegenwind.mp3` | Nachtjazz Radio (`rustig`), Nachtstreek (`ballad`), Radio Noordkust (`kust`, vanwege de wind) en G-Music met `time: night` |
| Groninger Storm (thrash, 2 versies) | `Groninger_Storm.mp3`, `Groninger_Storm_Tweede_Versie.mp3` | Veenvuur FM (`metal`), alleen daar (station `veenvuur`, zoals de andere metal) |

Tweede ronde (30-11, "alle muziek mag erin"): zie de sectie "Tweede ronde" hieronder. Alleen themetake 4 is de themesong; de andere takes stonden van 30-11 tot 11-12 als G-Music-nummers op de radio en zijn daarna verwijderd (zie Besluiten).

Artiesten (verzonnen, uit het manifest: veld `artist`; `radio.js` bleef onaangeroerd omdat een ander werkpakket de radio bouwt): Kapel De Hete Eierbal, Gabber Gerrit, Hakkie Hardcore, Fluweel Fiete, Stormvloed Sjoerd en de Dijkbrekers. De titel op de HUD komt uit de bestandsnaam (bijvoorbeeld "Hete Eierbal Polka Tweede Versie"); mooier met de Nederlandse hoofdletterregel kan later via `GMUSIC_TITLES` in `radio.js`.

Herkomst (sha256 van de aangeleverde m4a, eerste 16 tekens): 01 d8aa054a457ddb5d, 03 93b4e8c5d0672256, 04 ea563f7f7391a4f1, 08 ec2a729fd362eefc, 09 85d2e761aace517b, 10 4a3290346ba08d8e, 11 a3df1a8d7e268919, 12 54beebe9d49aad79, 13 c48d434185963f8a, 14 48d6c5bf8a5e97f3, 15 b4dc93043c23b00e.

## Zenders na het koppelen (poolgrootte, status)

| Zender | Nummers | Stand |
|---|---|---|
| G-Music | 52 (de hele dagpool) | open |
| Nachtstreek | 16 | open |
| Nachtjazz Radio | 8 | open |
| Wierde Radio | 15 | open |
| Tokkie Beats | 15 | open |
| Radio Noordkust | 7 (3 bestaande en 4 eigen) | open met echte kustnummers: de nep-toewijzing van Tegenwind (2), Brugwachter wacht niet en Zon op de gracht is weg (zie Tweede ronde) |
| Veenvuur FM | 8 | open |
| Ruisradio 108,7 | 6 | geheim, open na het geheimpje `ufo` (zit precies op `MIN_POOL`: één nummer minder en hij bestaat niet) |

Er valt dus geen zender weg en geen zender zit onder `MIN_POOL` (6). Het kwetsbaarst: Ruisradio (6) en Noordkust (7). Komt een zender onder 6, dan bestaat hij niet meer: niet in de lijst, niet te kiezen, niet in de rotatie.

Die stijl `kust` op Brugwachter, Zon op de gracht en Tegenwind was een noodgreep en is in de tweede ronde weggehaald.

## Verwerking

- Bron: de m4a's van de eigenaar (AAC). Naar mp3: `ffmpeg -i bron.m4a -vn -map_metadata -1 -c:a libmp3lame -b:a 128k -ar 44100 -ac 2`. **128 kbps**, zoals alle bestaande G-Music-, scenario- en themebestanden (128 kbps, 44,1 kHz stereo; #1070 vraagt hetzelfde). De mp3's van 192 kbps van de eigenaar zijn dus niet gebruikt.
- Niveau: de bestaande nummers liggen rond -12 LUFS. Alleen het thema week meer dan 3 LU af (-14,8 LUFS; het oude thema lag op -10,9) en is met `loudnorm` in twee passes naar -12 LUFS, true peak -1 dBTP gebracht (lineair). De rest week 3 LU of minder af en is ongemoeid gelaten.
- Menu-loop: het nummer is 2:53 (173,3 s) en geen echte lus. Gemaakt met ffmpeg (`atrim` en `acrossfade`): het bestand begint op 8 s van het origineel, loopt door tot 8 s voor het einde en eindigt met een gelijkvermogen-overvloeiing (`qsin`, 8 s) van het laatste stuk van het origineel naar het eerste. Als het bestand weer van voren af begint, sluit het aan op waar de overvloeiing eindigde. Lengte 165,27 s (was 125,7 s). Gemeten: RMS van de eerste 4 s -26,0 dB en van de laatste 4 s -27,6 dB (het stuk is rustig en wisselt), laatste samples 1444 en 2053 tegen eerste 702 en 1194: geen sprong. Het menu speelt volgens `scenario.js` op 0,7 gain; dat blijft zo.

## Meting (ebur128, na de omzetting naar mp3)

| Bestand | Duur | Geïntegreerd (LUFS) | True peak (dBTP) | Opmerking |
|---|---|---|---|---|
| `moi_grunn_thema.mp3` | 2:54 | -12,3 | -0,6 | genormaliseerd (was -14,8) |
| `menu_loop.mp3` | 2:45 | -16,0 | -0,7 | ambient, bewust zacht |
| `trailer_gameplay.mp3` | 2:54 | -15,2 | -0,5 | de trailer mixt zelf |
| Hete Eierbal Polka | 3:02 | -15,2 | -0,9 | 2,8 LU stiller dan de rest, binnen 3 |
| Hete Eierbal Polka (tweede) | 2:58 | -13,0 | 0,1 | |
| Eierbal Express | 3:02 | -12,7 | -0,3 | |
| Er gaat niks boven (feestversie) | 2:57 | -13,8 | 0,0 | |
| Tegenwind | 3:01 | -14,9 | -0,2 | 2,9 LU stiller |
| Tegenwind (tweede) | 3:01 | -14,7 | -0,5 | |
| Groninger Storm | 2:50 | -13,3 | -0,5 | |
| Groninger Storm (tweede) | 2:32 | -14,6 | -1,0 | |

Ter vergelijking, bestaand: Kroket in de zon -11,9, Hart van beton -12,2, Elfde Verdieping -11,8 (true peak tot +1,0), oude menu-loop -12,7. Een paar nummers zijn dus 1 tot 3 LU stiller dan de rest van de radio; wie dat hoort, kan ze met `loudnorm` opschroeven (de grens van deze ronde was meer dan 3 LU).

## Tweede ronde (30-11): kustnummers en Moi Grunn-takes

Bron ook hier: Google Flow Music, door de eigenaar gemaakt (30-11). Omzetting naar 128 kbps, 44,1 kHz stereo met `ffmpeg -c:a libmp3lame -b:a 128k -ar 44100 -ac 2`. Niets is beluisterd door de agent; alleen gemeten. Alleen Zomer op het wad is 1,5 dB zachter gezet (bron had een piek op +0,9 dBFS); de rest is ongemoeid.

| Nummer (bestand) | Zender | Artiest (verzonnen) | Genre | LUFS | True peak (dBFS, sample) |
|---|---|---|---|---|---|
| Moi op de dijk (`Moi_op_de_dijk`) | Radio Noordkust en G-Music | Wadwind Wouter | kustpop | -15,5 | -0,9 |
| Windkracht zeven (`Windkracht_zeven`) | Radio Noordkust en G-Music | Wadwind Wouter en de Slikkers | pop-rock | -13,8 | -0,9 |
| Slik en zonnebril (`Slik_en_zonnebril`) | Radio Noordkust en G-Music | Zoutkamp Zomer | tropical house | -15,8 | -0,5 |
| Zomer op het wad (`Zomer_op_het_wad`) | Radio Noordkust en G-Music | Zoutkamp Zomer | kustpop | -15,7 | -1,2 |

De vier Moi Grunn-takes uit deze ronde (themetakes 1 tot 3 en de eerste Trailer Version) stonden hier ook, als G-Music; sinds 11-12 staan ze niet meer op de radio en zijn de bestanden weg (zie Besluiten).

Radio Noordkust haalt `MIN_POOL` (6) nu met 7 eigen nummers: de drie bestaande kustnummers (Laagwater om middernacht, Zunneschien op 't wad, Hooge lucht) en de vier nieuwe. Hij leent niets meer van Tegenwind, Brugwachter wacht niet of Zon op de gracht. Het kwetsbaarst blijft Noordkust met 7 (een nummer minder en hij is 6; twee minder en hij bestaat niet). De nieuwe nummers zijn 1,5 tot 4,5 LU stiller dan de oudste G-Music (rond -12), vergelijkbaar met de eerste ronde (-13 tot -15); wie dat hoort, kan ze met `loudnorm` opschroeven. Titels voor de HUD en het radiowiel staan in `GMUSIC_TITLES` (radio.js). Repo-groei: ca. 22,7 MB, waarvan ca. 11 MB (de Moi Grunn-takes) op 11-12 weer verwijderd is.

## Repo-groei

Acht radionummers ca. 22,6 MB, thema +0,9 MB (nieuw 2,8 MB, oud 1,9 MB weg), menu-loop +0,6 MB, trailerbestand 2,8 MB: samen ca. 26,9 MB aan mp3's (128 kbps; op 192 kbps was het ca. 40 MB geweest). Mp3 comprimeert niet in git.

## Samen spelen

Muziek is lokaal per speler: elke speler hoort zijn eigen radio, themesong en menumuziek; er gaat niets over het netwerk en het is geen hostrecht. De zenderlijst en -keuze zitten in de eigen opslag van de speler; alleen de keuze in een gedeeld voertuig gaat door het bestaande zenderbericht.

## Nog niet bekeken of beluisterd

- Alle stukken: niet beluisterd, ook de naad van de menu-loop niet (alleen gemeten) en niet of de loop in het spel zelf klikt.
- Thema: niet nagekeken of de openingsmontage en de geluidskaart van de trailer (`soundSheet`, `themeAt`) nog op de maat vallen met het nieuwe nummer.
- Teksten van de polka en de storm: niet gehoord; of de zang de woorden zo zingt als bedoeld blijft aan de eigenaar.
- Radio-HUD en zenderlijst met de nieuwe titels en met Noordkust: niet in beeld gezien.
