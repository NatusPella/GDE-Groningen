# Nieuwe gameplaytrailer voor YouTube (30-11-2026)

Opdracht van de eigenaar: een nieuwe gameplaytrailer die de hele game laat zien zoals hij nu is (release 0.67.0): het nieuwe verhaal, alle loopbanen, de voertuigen, de provincie, minigames, Samen spelen en de stad die leeft. Vooral echt spel in beeld, geen CG, met naamkaarten en korte Nederlandse bijschriften. Slogan "Ontdek jezelf in Grunn.", motto "Een zomer in Grunn. Kon minder." Er is niets geüpload of gepubliceerd; dat doet de eigenaar.

Oplevering staat buiten git in de map `gde-trailer-30-11` in de thuismap van de maker: `GDE-Groningen-gameplaytrailer-30-11.mp4`, het contactblad (`controle/`) en de YouTube-teksten (`youtube/`). Scripts en plannen staan in `scripts/trailer/` (branch `trailer-30-11`, niet gepusht).

## Hoe is het gemaakt

- **Opnemen:** `scripts/trailer/run.mjs --repl` (één Electron, het echte spel op 1920x1080 met preset Hoog, vaste tijdstap van 1/60 s, elk beeld pas als de wereld rond de camera geladen is). Clips: `shots/gameplay.page.js` (bestaand), `shots/trailer30.page.js` en `shots/verhaal30.page.js` (nieuw) en de verhaalclips uit `shots/verhaal.page.js`.
- **Montage:** `scripts/trailer/montage30.mjs` met het plan `plans/gameplay30.mjs`: knipt de clips op de maat, zet de bijschriften in het lettertype van het spel (Barlow Condensed) erover en mixt de muziek op -14 LUFS met een true peak onder -1,5 dBTP (ffmpeg loudnorm in twee rondes, daarna een begrenzer).
- **Controle:** `check_video.mjs`, `clipsheet.mjs` (een rij van 6 beelden per clip), `contact_video.mjs` (één beeld per seconde) en stills op volle grootte.
- **Spelbuild:** er stond geen build in `release-0.67\desktop\build\game`. De JS is daarom vers gestaged uit de worktree op 07976a0bf (versie 0.67.0) met de wereld van `doorspeel-28-11` (`GDE_PREBUILT_WORLD`, alleen gelezen); er is geen tweede wereld gebouwd. Electron 45.2.3 van de repo crasht op deze machine bij het opstarten (APPCRASH c0000005 in electron.exe, ook met een lege app); daarom is Electron 40.9.3 uit de lokale cache gebruikt (`gde-trailer-30-11\e40`). Het spel draait daar zonder aanpassing.
- **Profiel:** `GDE_TRAILER_PROFILE` (nieuw in `run.mjs`) zet een absoluut wegwerpprofiel in de worktree (`.scr\prof-trailer`); de oude vaste naam in `%TEMP%` is hier niet schrijfbaar.

## Muziekmeting

`01-trailer-edit-90s.mp3`: 173,74 s, integraal -15,0 LUFS, true peak -0,4 dBFS. Gemeten met ffmpeg (ebur128, energie per 0,25 s en onsets uit de logenergie, `scripts/trailer/..`-scripts in `.scr` van de worktree):

| Moment (s) | wat de meting laat zien |
|---|---|
| 0 tot 7 | zacht (-31 tot -34 dB), daarna dalend |
| 8,0 tot 8,7 | bijna stil (-53 tot -63 dB); **inzet op 8,85 s** (niet 10 s zoals in de opdracht) |
| 9,5 tot 79 | vol (-11 tot -17 dB), korte dalen rond 11 s en 16 s |
| 79,4 tot 81,3 | dal (-25 dB); terug vol op 81,4 s |
| 160 tot 161 | climax (-12 dB), 161,5 dip, 163,5 tot 164,8 bijna stil (-40 dB) |
| 164,9 | hit (-13 dB) |
| 167,6 tot 168,4 | bijna stilte (-63 dB), **hit op 168,5 s** |
| 171,5 tot 172 | laatste klap, daarna uitlopen tot 173,7 s |

Het tempo uit de onsets is ca. 97,8 bpm (een tel is ca. 0,613 s), niet precies 96 bpm; de muziek volgt geen strak raster. De montage rekent daarom in tellen van 0,6134 s en dwingt de harde inzetten (8,85 / 81,4 / 164,9 / 168,5 / 171,6 s) en de dalen (79,2 tot 81,4 en 167,6 tot 168,5 s) af met een vast `at` in het plan.

## Dekking

Bijna elke loopbaan, elk voertuigtype en de provincie-overzichten komen in beeld of in een bijschrift; wat ontbreekt staat onder "Wat ontbreekt en waarom":

| # | tijd | s | shot | plek | voertuig; loopbaan | bijschrift |
|---|---|---|---|---|---|---|
| 1 | 0:00.0 | 2.45 | `g00-hook` | Stad (Martinitoren, zonsopgang) |  | GRONINGEN, AUGUSTUS: Moi, Grunn. |
| 2 | 0:02.5 | 1.84 | `s11-leven` (vanaf 0.9 s) | Stad (Vismarkt, voetgangers) |  |  |
| 3 | 0:04.3 | 1.84 | `n-martinitoren-dag` |  |  |  |
| 4 | 0:06.1 | 2.72 | `w06-duo` (vanaf 0.3 s) |  |  | EEN ZOMER VOL MISDAAD: Tammo en Tessa |
| 5 | 0:08.8 | 2.45 | `n-titel` (vanaf 0.5 s) |  |  |  |
| 6 | 0:11.3 | 2.45 | `w00-keuken` (vanaf 3.6 s) |  |  | TAMMO, TESSA EN EEN FRIETWAGEN: EEN VERHAAL |
| 7 | 0:13.8 | 1.84 | `v00-straat` (vanaf 2.6 s) |  |  | NAAMKAART: Tessa |
| 8 | 0:15.6 | 1.84 | `v00-straat` (vanaf 10.9 s) |  |  | NAAMKAART: Tammo |
| 9 | 0:17.4 | 2.45 | `v03-berend` (vanaf 0.5 s) |  |  | EERSTE KLUS: Berend Bos |
| 10 | 0:19.9 | 1.84 | `v05a-automaat` (vanaf 2.0 s) |  |  |  |
| 11 | 0:21.7 | 1.84 | `s01-chase` (vanaf 0.2 s) | Stad | auto; Handhaving (achtervolging met politie) |  |
| 12 | 0:23.6 | 2.45 | `w01-jelle-loket` (vanaf 1.5 s) |  |  | DE RIVAAL: Jelle Terpstra |
| 13 | 0:26.0 | 1.84 | `v06a-duif` (vanaf 0.3 s) |  |  | EEN BIJBAAN: Duiven |
| 14 | 0:27.9 | 2.45 | `w03-oma` (vanaf 1.5 s) |  |  | HET RECEPT: Oma Trijntje |
| 15 | 0:30.3 | 1.84 | `s02-regen` (vanaf 0.4 s) | Stad (nacht, regen) | auto | DE RADIO: Rikus, Radio Nachtstreek |
| 16 | 0:32.2 | 2.45 | `n-snackwagen` (vanaf 0.2 s) |  |  | EEN EIGEN BEDRIJF: Snackwagen Tam & Tes |
| 17 | 0:34.6 | 1.84 | `w04-akte3` (vanaf 1.5 s) |  |  |  |
| 18 | 0:36.5 | 1.84 | `w05-akte4` (vanaf 1.5 s) |  |  |  |
| 19 | 0:38.3 | 1.84 | `v07-kiezel` (vanaf 2.0 s) |  |  |  |
| 20 | 0:40.1 | 3.07 | `u10-loopbaan` (vanaf 0.2 s) |  | alle 19 vakken (Loopbanen-scherm) | NEGENTIEN VAKKEN: KANTOOR, PODIUM, HORECA, KLUSSEN, PADEL, GOLF, VISSEN EN MEER: ELKE LOOPBAAN |
| 21 | 0:43.2 | 1.84 | `n-taxi` (vanaf 0.1 s) | Stad (avond) | taxi; Taxi | Taxi |
| 22 | 0:45.0 | 1.84 | `n-bezorgbus` (vanaf 1.2 s) | Stad | bestelbus; Bezorging | Bezorger |
| 23 | 0:46.9 | 1.84 | `s03-bus` (vanaf 0.2 s) | Stad | bus; Bus (lijnbus bij de halte) | INSTAPPENDE REIZIGERS: Bus |
| 24 | 0:48.7 | 2.45 | `n-perron-b` (vanaf 0.2 s) |  |  | DE TREIN STOPT BIJ HET PERRON: Spoor |
| 25 | 0:51.2 | 1.84 | `n-ambulance` (vanaf 0.1 s) | Stad | ambulance; Handhaving/zorg | Ambulance |
| 26 | 0:53.0 | 1.84 | `n-tankwagen` (vanaf 0.1 s) | Stad | tankwagen; Vrachtwagen | Vrachtwagen |
| 27 | 0:54.9 | 1.84 | `k-dijk` (vanaf 0.2 s) |  |  | BOER WORDEN EN LAND KOPEN: Landbouw |
| 28 | 0:56.7 | 1.84 | `s04-trekker` (vanaf 0.3 s) | Garnwerd (Reitdiep) | trekker; Landbouw (boer) |  |
| 29 | 0:58.5 | 2.45 | `n-euroborg` (vanaf 0.3 s) | Euroborg (stadion) | Voetbal | VAN DORPSCLUB TOT EREDIVISIE: Voetbal |
| 30 | 1:01.0 | 1.84 | `m-kermis` (vanaf 0.1 s) |  |  | Kermis |
| 31 | 1:02.8 | 2.45 | `s08-heli` (vanaf 0.2 s) | Stad (helikopterplatform) | helikopter; Lucht | PILOOT: Lucht |
| 32 | 1:05.3 | 2.45 | `n-speedboot` (vanaf 1.0 s) |  |  | SCHIPPER: Water |
| 33 | 1:07.7 | 1.84 | `n-fiets` (vanaf 0.3 s) | Stad | fiets | Fietsen |
| 34 | 1:09.6 | 1.84 | `n-scooter` (vanaf 0.3 s) | Stad | scooter | Scooter |
| 35 | 1:11.4 | 2.45 | `s09-collectie` (vanaf 0.2 s) | Grote Markt | vele (stadsfiets, mug, taxi, bus, tankwagen, ambulance, politie, trekker) | Voor elk pad een voertuig |
| 36 | 1:13.9 | 1.84 | `n-trekkerlimo` (vanaf 0.4 s) |  |  | Limousine met trekker |
| 37 | 1:15.7 | 1.84 | `u14-activiteiten` (vanaf 0.3 s) |  |  | Bijbanen en evenementen |
| 38 | 1:17.6 | 1.65 | `s06-nachtrit` (vanaf 0.2 s) | Stad (nacht, motregen) | auto |  |
| 39 | 1:19.2 | 2.20 | `n-plantsoen` (vanaf 0.4 s) | Noorderplantsoen |  | Rustig varen. |
| 40 | 1:21.4 | 3.68 | `u09-provincie` (vanaf 0.3 s) | kaart van de provincie |  | VAN STAD TOT DE WADDENZEE: DE HELE PROVINCIE |
| 41 | 1:25.1 | 1.84 | `k-bourtange` |  |  | Bourtange |
| 42 | 1:26.9 | 1.84 | `k-delfzijl` |  |  | Delfzijl |
| 43 | 1:28.8 | 1.84 | `k-winschoten` |  |  | Winschoten |
| 44 | 1:30.6 | 1.84 | `k-lauwersoog` |  |  | Lauwersoog en de Waddenzee |
| 45 | 1:32.4 | 1.84 | `k-appingedam` |  |  | Appingedam |
| 46 | 1:34.3 | 2.45 | `n-ballon` (vanaf 0.3 s) |  |  | Ballonvaren |
| 47 | 1:36.7 | 2.45 | `n-vliegtuig` (vanaf 0.3 s) |  |  | Vliegen |
| 48 | 1:39.2 | 1.84 | `x-trein` (vanaf 0.1 s) | dijk | trein; Spoor | Met de trein |
| 49 | 1:41.0 | 1.84 | `n-speedboot` |  |  |  |
| 50 | 1:42.9 | 1.84 | `k-uithuizen` |  |  |  |
| 51 | 1:44.7 | 1.84 | `s13-brug` (vanaf 0.4 s) | Stad (Maagdenbrug) |  | De Maagdenbrug gaat open |
| 52 | 1:46.5 | 1.84 | `k-zoutkamp` |  |  | Zoutkamp |
| 53 | 1:48.4 | 1.84 | `k-winsum` |  |  |  |
| 54 | 1:50.2 | 2.45 | `x-daguur` | Stad (dag en nacht) |  | Dag en nacht |
| 55 | 1:52.7 | 2.45 | `u14-activiteiten` |  |  | CARBIDSCHIETEN, PADEL, KARTEN, DISCGOLF EN MEER: MINIGAMES |
| 56 | 1:55.1 | 1.23 | `m-carbid` |  |  | Carbidschieten |
| 57 | 1:56.4 | 1.23 | `m-kermis` |  |  | Botsauto’s op de kermis |
| 58 | 1:57.6 | 1.23 | `m-discgolf` |  |  | Discgolf |
| 59 | 1:58.8 | 1.84 | `w02-jelle-durk` (vanaf 3.0 s) |  |  | BOTSAUTO’S: Durk en Douwe |
| 60 | 2:00.7 | 1.84 | `v06a-duif` (vanaf 4.0 s) |  |  | EEN BIJBAAN: Duiven |
| 61 | 2:02.5 | 1.84 | `n-euroborg` (vanaf 2.0 s) | Euroborg (stadion) | Voetbal | PENALTY’S EN VOETBAL: Het stadion |
| 62 | 2:04.3 | 3.07 | `c01-samen` |  |  | MET JE VRIENDEN: SAMEN SPELEN |
| 63 | 2:07.4 | 1.84 | `c01-samen` (vanaf 1.8 s) |  |  | Samen op pad |
| 64 | 2:09.2 | 1.84 | `u02-garage` (vanaf 0.4 s) |  |  | Jouw garage |
| 65 | 2:11.1 | 1.84 | `n-terras` (vanaf 0.2 s) |  |  | DAG EN NACHT: De stad leeft |
| 66 | 2:12.9 | 1.84 | `n-markt-avond` (vanaf 0.2 s) | Grote Markt (avond) |  |  |
| 67 | 2:14.8 | 2.45 | `n-museum` (vanaf 0.3 s) | Groninger Museum |  | Groninger Museum |
| 68 | 2:17.2 | 1.84 | `n-forum` (vanaf 0.2 s) | Forum |  | Forum |
| 69 | 2:19.1 | 1.23 | `n-trekkerlimo` (vanaf 1.5 s) |  |  |  |
| 70 | 2:20.3 | 1.23 | `n-taxi` (vanaf 0.4 s) | Stad (avond) | taxi; Taxi |  |
| 71 | 2:21.5 | 1.23 | `s02-regen` (vanaf 1.2 s) | Stad (nacht, regen) | auto |  |
| 72 | 2:22.7 | 1.23 | `n-ambulance` (vanaf 0.5 s) | Stad | ambulance; Handhaving/zorg |  |
| 73 | 2:24.0 | 1.23 | `n-euroborg` (vanaf 1.8 s) | Euroborg (stadion) | Voetbal |  |
| 74 | 2:25.2 | 1.23 | `s08-heli` (vanaf 1.2 s) | Stad (helikopterplatform) | helikopter; Lucht |  |
| 75 | 2:26.4 | 1.23 | `n-scooter` (vanaf 1.3 s) | Stad | scooter |  |
| 76 | 2:27.6 | 1.23 | `s09-collectie` (vanaf 2.2 s) | Grote Markt | vele (stadsfiets, mug, taxi, bus, tankwagen, ambulance, politie, trekker) |  |
| 77 | 2:28.9 | 1.23 | `n-speedboot` (vanaf 2.2 s) |  |  |  |
| 78 | 2:30.1 | 1.23 | `n-bezorgbus` (vanaf 1.5 s) | Stad | bestelbus; Bezorging |  |
| 79 | 2:31.3 | 1.23 | `n-tankwagen` (vanaf 1.5 s) | Stad | tankwagen; Vrachtwagen |  |
| 80 | 2:32.6 | 1.23 | `n-fiets` (vanaf 1.2 s) | Stad | fiets |  |
| 81 | 2:33.8 | 1.23 | `s06-nachtrit` (vanaf 1.4 s) | Stad (nacht, motregen) | auto |  |
| 82 | 2:35.0 | 1.23 | `n-vliegtuig` |  |  |  |
| 83 | 2:36.2 | 1.23 | `k-garnwerd` (vanaf 0.2 s) |  |  |  |
| 84 | 2:37.5 | 1.23 | `n-zeilboot` (vanaf 1.0 s) |  |  |  |
| 85 | 2:38.7 | 1.23 | `u01-kaart` (vanaf 2.0 s) | kaart |  |  |
| 86 | 2:39.9 | 1.49 | `x-trein` (vanaf 0.8 s) | dijk | trein; Spoor |  |
| 87 | 2:41.4 | 3.50 | `n-zonsondergang` (vanaf 0.2 s) | Stad (zonsondergang) |  | Ontdek jezelf in Grunn. |
| 88 | 2:44.9 | 1.23 | `s01-chase` (vanaf 4.2 s) | Stad | auto; Handhaving (achtervolging met politie) |  |
| 89 | 2:46.1 | 1.47 | `s02-regen` (vanaf 2.0 s) | Stad (nacht, regen) | auto |  |
| 90 | 2:47.6 | 0.90 | `n-zonsondergang` (vanaf 3.0 s) | Stad (zonsondergang) |  |  |
| 91 | 2:48.5 | 3.10 | `g00-hook` (vanaf 0.4 s) | Stad (Martinitoren, zonsopgang) |  | Een zomer in Grunn. Kon minder. |
| 92 | 2:51.6 | 2.15 | `n-eind` (vanaf 1.4 s) |  |  |  |

Dekking in woorden (bijschrift of beeld; ook in `plans/gameplay30.tags.json`):

| Onderdeel | Waar |
|---|---|
| Verhaal, akte 1 (Moi, Grunn) | hook, keuken, naamkaarten Tessa en Tammo, Berend en het bakkie, pinautomaat, Jelle, duiven |
| Verhaal, akten 2 tot 4 | Oma Trijntje, Rikus (radio), snackwagen Tam & Tes, scènes uit akte 3 en 4 (Wubbo, Sjoerd), Jelle bij het loket |
| Verhaal, akte 5 en nazomer | niet in beeld (spoilerregel docs/steam/trailer.md: geen kraak, geen Eierbal, geen slot) |
| Loopbanen | Loopbanen-scherm (negentien vakken), taxi, bezorging, bus, spoor, ambulance/zorg, vrachtwagen, landbouw (boer worden), voetbal (stadion), kermis, lucht, water, kantoor/podium/horeca/klussen/padel/golf/vissen alleen in het bijschrift van het Loopbanen-scherm; snackwagen |
| Voertuigen | auto, taxi, bestelbus, ambulance, tankwagen, trekker, trekkerlimo, bus, trein, fiets, scooter, boten (rondvaartboot, speedboot, zeilboot), helikopter, vliegtuig, ballon |
| Provincie | kaart van de hele provincie (uitzoomen en inzoomen), Bourtange, Delfzijl, Winschoten, Lauwersoog en de Waddenzee, Appingedam, Zoutkamp, Uithuizen, Winsum |
| Minigames | carbidschieten, botsauto's (kermis), discgolf, duiven, penalty's/stadion (alleen als bijschrift bij het stadion), Samen spelen (twee spelers op één scherm) |
| Stad | terras, marktavond, museum, Forum, Maagdenbrug, dag en nacht, regen en nacht |

## Wat ontbreekt en waarom

- **Padel, karten, skaten, hengelen, kartbaan en penalty's als eigen shot**: de opnames van minigames blijven na de opname in de REPL hangen (de opruimlus), meerdere keren gebeurd; per minigame is het spel herstart. Alleen carbidschieten, kermis en discgolf hebben het gehaald. De overige zijn alleen terug te vinden in het bijschrift of via de Loopbanen- en Activiteitenschermen.
- **Kollum, Waddenzee, Eemshaven als eigen vlucht**: de `k-*`-opnames zijn door een hangende REPL niet allemaal gelukt; de Lauwersoog-vlucht toont de Waddenzee.
- **Instappende reizigers**: de perronclip toont de trein bij het perron met de lijn die bij het Hoofdstation begint; er was maar één instapwissel tegelijk in beeld (`instapStats().wissels == 1`). De bus met instappende reizigers staat in `s03-bus`.
- **Het ballonvaren zelf**: `tryBalloonBoard` gaf `false` (instappen mislukte; de speler stond mogelijk niet dicht genoeg); de clip toont de ballon bij Eelde, niet een vlucht.
- **Stemmen van Rikus en Berend ("Kon minder")** zijn weggelaten: de muziek heeft geen stille stukken groot genoeg; de ondertitels uit de verhaalscènes staan wel in beeld.
- **Samen spelen**: twee lokale spelers op één scherm (c01-samen); geen echte online sessie en geen menu "Samen spelen" (de klik op Uitnodigen opent de toestemmingskaart en is bewust weggelaten).

## Wat niet gezien of gehoord is

- De muziek is niet beluisterd, alleen gemeten (ebur128, onsets). De montage volgt de gemeten inzetten, niet het gehoor.
- Van de trailer zelf zijn 174 beelden (één per seconde) op de contactbladen en 12 losse beelden op volle grootte bekeken. Beweging (haperingen, camerabeweging) is alleen via de automatische controle (`check_video.mjs`: 0 dubbele beelden) en de beeldreeksen beoordeeld, niet in een speler bekeken.
- Pop-in: `check_video.mjs` meldt 119 verdachte plekken (vooral `s09-collectie`, `s01-chase`, `s02-regen`: verkeer en voetgangers die verschijnen, niet de wereld zelf); één plek (s09 bij 72,3 s) is bekeken: een auto en bus die in beweging zijn, geen echte pop-in. De rest is niet allemaal bekeken.
- Eén zwart moment (69,12 tot 69,40 s) is bekeken: een fiets in de schaduw van een gebouw, geen echt zwart beeld.

## Gevonden spelfouten (met issue-voorstel)

1. **Electron 45.2.3 crasht bij het opstarten op deze machine** (Windows 11 build 10.0.26300, APPCRASH c0000005 in electron.exe, ook met een lege app). Electron 40.9.3 werkt. Issue-voorstel (`bug`, impact hoog voor ontwikkelaars): "Electron 45 start niet op Windows 11 26300; controleer de build en de crashdump".
2. **Een minigame afsluiten via Backspace (`a.quit`) laat de pagina in de opname-REPL hangen** (opruimlus na carbid, discgolf, kartbaan, skatepark, hengelen). Mogelijk een bug in de `quit`-keten of in `BUSY.quitRunningActivities` bij een vaste tijdstap. Issue-voorstel: "Minigame afsluiten hangt bij virtuele klok".
3. **Een trein overrijdt de speler die naast de sporen is neergezet** op minder dan 3 m (clip `x-trein`, eerste poging: de kaart "Buiten westen" bleef in beeld staan en lekte in de volgende clip). Het scherm hoort niet door te lekken naar de volgende opname; `resetUi` ruimt nu `.bm`-kaarten op (trailerpakket). Issue-voorstel: "Grote kaart Opgepakt blijft staan na een wegwerpopname".
4. **Vliegtuig van opzij**: de eerste beelden van `n-vliegtuig` tonen het toestel als een platte plank; van achter ziet het er goed uit. Issue-voorstel: "Vliegtuigmodel van opzij: plat vlak in plaats van romp en vleugel (clipbeeld n-vliegtuig, 1,0 s)".
5. **Doorgaan-knop op Loopbanen-scherm toont "ontwikkelbouw"** in de linkerkolom van het pauzemenu in een build met `--autoplay` (de opname draait zo); controleer dat de releasebouw dit label niet toont.
6. **Ballonvaren**: instappen via `tryBalloonBoard(world)` gaf `false` terwijl de speler 2,5 m naast de mand stond; mogelijk te strikte afstandsregel (`INSTAP_AFSTAND` 6 m, weer of "geenPiloot"). Niet onderzocht.

Alle bevindingen zijn bij het opnemen gedaan, niet apart nagetest; ze staan hier als voorstel en nog niet als issue op het bord.
