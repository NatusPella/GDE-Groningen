# Scorekaart audio (kwaliteitsronde 0.70, 09-12)

Systeem: geluidseffecten, voertuiggeluid, muziek, radio, stemmen en ondertitels, omgevingsgeluid, mix en luidheid, glitches.
Branch `kw-audio-09-12` (vanaf `origin/main` 5caaeda3f, v0.69.0). Issue: #1460 (overkoepelend), #1084 en #1021 (ruis).

**Niemand heeft iets gehoord.** Een agent kan niet luisteren: alles hieronder is gemeten (ffmpeg EBU R128 en astats op de bestanden, de audiotap `--audio-graph` in het echte spel, `audioDiag` uit de technische info, de bestaande Node-tests) of uit de code gelezen. Wat alleen een oor kan beslissen staat in de luisterlijst onderaan.

## Hoe gemeten

- **Build:** eigen JS van main gestaged met de wereld van 22-11 (`GDE_PREBUILT_WORLD` van `ux-d-01-12`); Electron in een wegwerpprofiel binnen de worktree, slot uit `gde-locks`, `--stil --audio-graph` (de hele graaf loopt naar een gedempte uitgang, de tap meet piek en RMS per blok van 2048 monsters).
- **Live-run "soak"** (3 min 10 s): 20 s te voet in de Concordiabuurt, instappen, radio aan, 100 s gas met stuurtikken, radiowiel, zenderwissel, technische info. Elke 30 s een momentopname van `audioDiag`.
- **Effectenrun** (`scripts/qa/audio_eerste_uren.mjs`): 115 effecten, 276 opnames, 29 UI-klanken en 24 spelgebeurtenissen één voor één; daarna de stil lijkende opnieuw, los, twee keer.
- **Radio-overgang** (`audio_eerste_uren.mjs --only=radio`): drie nummerwissels op de echte radio.
- **Bestanden:** ffmpeg `ebur128` (integrated LUFS, true peak) op alle muziek (gmusic 72, scenario 24, voetbal 7, thema, trailer), nieuws, NPC, politie en een steekproef van 313 van de 7.215 stemclips; `astats` (piekniveau, vlakke toppen) op alle 92 muziekbestanden.
- **Node-tests:** 43 audiotests plus `voice_coverage` (lijst in "Bewijs").

## Cijfers

| Punt | Cijfer | Waarom (kort) |
| --- | --- | --- |
| (a) Beeld (radiowiel, ondertitels, geluidsUI) | **3** | Het radiowiel is helder en af (beeld 4). Maar de radiohint "Houd N vast: radiowiel" ligt over de tweede regel van een ondertitel, en die ondertitel ligt weer over de plaatskaart (beeld 2). Cutscene-ondertitel te klein (#1446, open). |
| (b) Geluid (techniek en mix) | **3** | De keten is technisch schoon: in 3 min live 0 glitches, 0 uitvoer op 0 dBFS, limiter greep 0x in, 0 NaN, geen ruisbron die bleef hangen; radio-overgangen precies op het einde. Luidheid per groep strak (stemmen p10-p90 -18,9 tot -17,6 LUFS; radio na trim 2,8 dB spreiding). Maar: niets beluisterd, de twee ruismeldingen (#1084, #1021) blijven onbewezen, en het voertuiggeluid van het verkeer is synthese (oscillatoren en ruis), geen opname. |
| (c) Flow, softlock-vrij | **4** | Geluid blokkeert niets; `voice_coverage` 5557/5557 regels met stem (62 bewust alleen tekst). Wel kwam de testharnas `tester_bugs --check=audio` niet voorbij het hoofdmenu (zie probleem 9): de stemcontrole per regel van de opening en M01-M03 is in deze ronde niet gedraaid. |
| (d) Samen spelen | **3** | De regels zijn er en getest (`coopgeluid_test` 10/10, `radiochannels`, `radiogroup`): geluid is lokaal per speler, radio per bestuurder met stemmen van passagiers, scènegeluid per machine. Niets in deze ronde met een gast gespeeld of gehoord. |
| (e) Prestaties en laden | **3** | Audio kost de audiodraad niets zichtbaars (0 glitches, basislatentie 10 ms, uitvoer 52-61 ms), maar `renderCapacity` gaf in deze Electron geen meting (null). Het pakket is zwaar: stemmen 165 MB, G-Music 169 MB, scenario 59 MB (#1390, #1070, #1071 open). |
| (f) Diepte en plezier vs. de referentie | **2** | Te weinig variatie voor een spel van 40 tot 80 uur: 68 nummers (173 min) gedeeld over 7 zenders, de kleinere zenders hebben 6 tot 16 nummers (16 tot 42 min). Straatpraat is 10 zinnen in 3 stemmen, politie 6 zinnen in 2 stemmen. 32 van de 68 muziekcues uit de muzieklijst ontbreken, 8 liggen klaar maar zijn niet gekoppeld; 16 scènes missen een geluid. |

Gemiddeld 3,0. De laagste score (f) is inhoud, geen code.

## Top-10 problemen (op spelerimpact)

| # | Wat | Waar | Bewijs | Grootte | Issue |
| --- | --- | --- | --- | --- | --- |
| 1 | **Herhaling op de radio.** 68 unieke nummers (173 min) voor 7 zenders; Nachtjazz 8 nummers (17 min), Noordkust 7 (20 min), Veenvuur 8 (21 min), Wierde 15, Nachtstreek 16, Tokkie 16; G-Music 60 (152 min). Een speler die een avond rijdt, hoort een kleine zender binnen het half uur opnieuw. DJ-praat per zender 2 tot 8 zinnen. | `game/js/radiochannels.js`, `game/audio/gmusic/manifest.json` | `channelTracks` per zender (meting in dit document); `radiochannels_test` | L (inhoud) | nieuw (deels #1388, #1389) |
| 2 | **Straat- en politiestemmen herhalen.** Omgevingspraat van voetgangers is 10 zinnen in 3 stemmen (30 clips), politie 6 zinnen in 2 stemmen (12 clips), nieuwsflits Sikkom 10 sleutels in 2 versies. In een achtervolging hoor je binnen een minuut dezelfde zin. | `game/js/audio.js` (`NPC_PHRASE_AUDIO`, `POLICE_BARK_KEYS`), `game/audio/npc`, `game/audio/police` | bestandstelling | M (TTS-ronde) | #1389 (barks per rang), anders nieuw |
| 3 | **Ruismeldingen onbewezen.** #1084 en #1021: keten, limiter, NaN-wacht, DC-correctie en ruisregister staan er en zijn groen; in deze live-run 0 glitches, 0 clips, 0 correcties, alle zes ruisbedden netjes geteld. Een bron is niet gevonden. Alleen een speler met het probleem kan het bevestigen. | `audio.js`, `audiodiag.js`, `audio/ruisbronnen.js` | soak: `audioBlok` (0/0/0); `audio_ruis_test` 4342/4342, `audio_ruisbronnen_test` 32/32, `audio_ketenaudit_test` 0 fouten van 46 | M (luisteren) | #1084, #1021 |
| 4 | **Voertuiggeluid is synthese.** Motor van de speler is een AudioWorklet, het verkeer, de heli, de weerkaatsing en de slip zijn oscillatoren en gefilterde ruis. Technisch schoon (geen NaN, geen klikken in 239.000 blokken), maar het karakter van een echte auto (ingetogen stationair, schakelen, uitlaatknal) ligt ver van de referentie, en gefilterde ruis is een kandidaat voor "witte ruis". | `game/js/audio/vehiclevoices.js`, motorwerklet | code; `docs/AUDIO-GLITCHES-21-11.md` B2 | L | nieuw (luistervraag), raakt #1084 |
| 5 | **Radiohint over de ondertitel.** Bij instappen tijdens een gesprek ligt "Houd N vast: radiowiel" over de tweede regel van de ondertitel (Tessa); de ondertitelkaart ligt ook over de plaatskaart "Paddepoel". De speler mist een halve zin. | HUD: `radiowielhint.js` en de ondertitel | beeld 2 | S | nieuw |
| 6 | **Muziekcues ontbreken.** Van 68 cues in de muzieklijst: 28 bestaan, 8 te koppelen (o.a. C05 lege vitrine, C17 kus op de kermis, C24, C38 eindkaart, C40 credits, C53 vlucht), 32 ontbreken (o.a. C03 keuken, C04 verhuisdag, C34 voetbal, C35 Bezit, C54-C62 minigame-stings, C66 dagpool). De 8 te koppelen zijn bijna gratis. | `docs/verhaal/MUZIEKLIJST-21-11.md`, `game/js/missiesfeer.js` | `muziekdekking_test` | S (koppelen), L (maken) | nieuw voor de 8; #1166 e.a. |
| 7 | **Scènes zonder geluid op hun sleutelmoment.** 16 gaten, o.a. de koffer neerzetten (opening), kopjes op tafel, de pinautomaat (M02), het nummerscherm (M03), radio op de kade (M06), de lier (M30), een wekker. | `game/js/cutscenesfx.js` (`GATEN`) | `cutscene_sfx_test` (167 scènes, 75 cues, 16 gaten) | M | #1327 |
| 8 | **Muziekbestanden zonder kopruimte.** 64 van 92 muziekbestanden hebben een piek boven 0 dBFS na decoderen (tot +1,65 dB, `missie_flaneren`, `missie_spanning_loop`, `padel_loop`), 45 van 72 G-Music-bestanden een true peak boven 0 dBTP. Geen vlakke toppen (flat factor 0), dus niet hard geknipt; de radio-trim (-0,5 dB plafond) en de limiter vangen het. De zachtste nummers kunnen daardoor niet omhoog: na trim ligt de radio tussen -15,8 en -13 LUFS. Risico: intersample-overs op een DAC zonder headroom, en de limiter moet bij muziek plus effecten eerder werken. | `game/audio/gmusic`, `game/audio/scenario` | ffmpeg astats en ebur128 (dit document) | S (opnieuw masteren naar -1 dBTP) | nieuw |
| 9 | **Twee meetharnassen gaven geen of een vertekend resultaat.** (a) `audio_eerste_uren.mjs` zonder `--list` mat niets (lege lijst is truthy): **gefixt** in deze branch. (b) De meting begon voordat de tap liep: de basis was leeg en de eerste ~60 effecten leken stil; los herhaald klonken ze wel (zie "Effecten"). **Gefixt** (wacht tot de tap meet), niet opnieuw live gedraaid. (c) `tester_bugs --check=audio` kwam in 390 s niet voorbij het hoofdmenu ("Alleen spelen | Samen spelen"), dus de stem-per-regel-controle is niet gedraaid. | `scripts/qa/audio_eerste_uren.page.js`, `scripts/qa/tester_audio.page.js` | `.scr/aeu2`, `.scr/tb-audio/run.log` | S | (a)(b) gefixt, (c) nieuw |
| 10 | **Webversie zonder Opus: geen geluid, geen uitleg.** | web | #1427 | S | #1427 |

## Wat goed is (gemeten)

- **Live-keten:** 48 kHz, latencyHint balanced, basislatentie 10 ms, uitvoerlatentie 52-61 ms; 3 min 10 s zonder glitch, zonder uitvoer op 0 dBFS, limiter 0x boven 1 dB, NaN 0x, gevangen parameters 0x, ruis die bleef hangen 0x; laatste piek -15,3 dBFS. Uitgang: RMS-mediaan 0,049 te voet en 0,058 tijdens de rijfase, hoogste piek 0,72; geen blok boven 0,95, 0 gaten, 1 klikverdacht blok (te voet, 46 s) in 3.384 blokken.
- **Radio-overgang:** drie wissels, elk 2,08 tot 2,23 s nadat het nummer 2 s voor zijn `end` werd gezet: de radio geeft precies op het einde door, één keer, het oude element staat stil. Zenderwissel via het wiel werkt (G-Music naar Nachtjazz, DJ-ident als ondertitel, beeld 5).
- **Luidheid per groep (bestanden):** G-Music -18 tot -11,3 LUFS (mediaan -12,5), na trim -15,8 tot -13; scenario -16 tot -11,2 (menu-lus -16 bewust); stemmen (steekproef 313) mediaan -18,3, p10-p90 -18,9 tot -17,6, uitschieters -22,1 (een Anita-regel) en -15,6; nieuws en politie -17,9; geen stem boven -0,7 dBTP.
- **Dekking:** 5557/5557 regels met stem; `sfx_test` 2430, `sfxsamples_test` 4301, `sfx_linkups_test` 427, `cutscene_sfx_test` 1406 controles: allemaal groen.

## Effecten (live)

Van 444 gemeten geluiden kwam bij de 24 spelgebeurtenissen en de 29 UI-klanken alles door (piek 0,30 tot 0,44). Bij 107 effecten en opnames bleef de piek in de eerste ronde onder 0,03; de meting begon toen voordat de tap liep (basis leeg). De eerste 30 daarvan los herhaald (3 s rust, twee keer, venster 1,8 s): **alle 30 klinken** (piek 0,05 tot 0,74). Opvallend is de spreiding tussen twee keer hetzelfde effect: `carbid_boom_1` 0,74 en 0,02, `tyre_screech` 0,37 en 0,03, `crossing_bell` 0,38 en 0,10, `carbid_fuse` 0,06 en 0,01, en `car_pass` blijft zacht (0,05 en 0,09). Dat kan een variant, een afkoeltijd of afstand zijn; het hoort op de luisterlijst. De overige 77 zijn niet opnieuw gemeten.

## Luisterlijst voor de eigenaar

Met koptelefoon, volume op een vaste stand, Ctrl+Shift+G open voor het blok Geluid. Per punt: hoor je het, en klopt het?

1. **Witte ruis (#1084, #1021).** Rij 5 minuten door de stad en daarna over een dijk, met en zonder regen. Hoor je een ruis die blijft hangen als er niets gebeurt? Kijk dan meteen naar "Ruisbronnen (lussen)" en "Ruis die bleef hangen" in het blok Geluid en noteer welke bedden er staan.
2. **Motorgeluid.** Stationair, optrekken, schakelen, afremmen, achteruit in een gewone auto, een bus en een scooter. Klinkt het als een motor of als een zoemer? Is er een ruislaag die bij hoge snelheid te hard wordt?
3. **Verkeer om je heen.** Sta 30 s op een drukke kruising. Klinkt een passerende auto als een auto?
4. **Radio-overgang.** Laat G-Music twee nummers doorlopen: is er een gat, een klik of een afgekapte uitloop aan het einde van een nummer?
5. **Zachtste tegen luidste nummer.** `Slik_en_zonnebril` (zachtst, -15,8; `Moi_Grunn_Motief` staat sinds 11-12 niet meer op de radio) tegen `Bruggen_van_turf_en_wind` (-13): moet je aan de knop draaien?
6. **Radio tegen gesprek.** Rij met de radio aan en laat Tammo en Tessa praten: zakt de muziek genoeg (duck 0,5)? Komt hij daarna rustig terug?
7. **Kleine zenders.** Luister 20 minuten naar Nachtjazz of Noordkust: hoe snel hoor je een nummer terug, en de DJ-zinnen?
8. **Politie-achtervolging** (twee sterren, 2 minuten): hoe vaak hoor je dezelfde politiezin?
9. **Voorbijgangers** in de binnenstad: hoe vaak dezelfde "Hoi, alles goud?"?
10. **Missiemuziek** `missie_flaneren` en `missie_spanning_loop` (pieken +1,6 dB in het bestand): kraakt het bij een explosie of een botsing erbovenop?
11. **Wisselend hard bij herhaling:** `carbid_boom_1`, `tyre_screech`, `crossing_bell` en `car_pass` (zie Effecten).
12. **Uit 01-12 nog open:** `shop_bell` en `door_house_open` (wisselend hard), de getrimde UI-tikjes en stappen op nat en zand.

## Niet bekeken

- **Niets beluisterd.** Geen klankkleur, geen ruis, geen pompen van de limiter.
- **Rijden:** de rijfase van de live-run telde vooral te voet: na het instappen zette de lopende openingsscène de speler weer buiten de auto (beeld 3). De motor onder echte belasting is niet gemeten.
- **Stem per regel** in de opening en M01-M03 (`tester_bugs --check=audio` bleef in het menu).
- **Samen spelen:** geen sessie met een gast; radio van de bestuurder naar de passagier, stemmen, scènegeluid bij een gast: alleen de tests.
- **Cutscenes in echte tijd** (`cutaudio_live`), de achtervolging van M02 met de sirene, telefoon, tunnels, binnen en buiten, weer (regen, donder), het stadion, de webversie en Android.
- **Belasting van de audiodraad:** `renderCapacity` gaf geen waarde in deze Electron.
- De wereld was van 22-11 (prebuilt), de JS van main van 09-12.

## Voorgestelde polish-volgorde

1. **Luistersessie eigenaar** met de lijst hierboven (30 min): beslist over 3, 4 en 8 en sluit of houdt #1084/#1021.
2. **Radiohint niet over een ondertitel** (S, probleem 5).
3. **De 8 te koppelen muziekcues koppelen** (S, probleem 6), met de eindkaart en de credits eerst.
4. **Muziek opnieuw masteren naar -1 dBTP** voor de 64 bestanden met overs (S, script, probleem 8); daarna de radio-trim opnieuw.
5. **Meetharnas `tester_audio` repareren** (S, probleem 9c) en daarmee de stem-per-regel-controle draaien.
6. **TTS-ronde barks**: politie naar 6 x 5, straatpraat naar 30 tot 40 zinnen in 6 stemmen (M, probleem 2, binnen het TTS-budget).
7. **Scène-gaten** dichten met bestaande of nieuwe CC0-opnames (M, #1327).
8. **Radio verbreden**: meer nummers per kleine zender of zenders samenvoegen tot ze elk 45 min hebben (L, probleem 1; inhoud, past binnen de bestaande zenders).
9. **Voertuigklank**: alleen als de luistersessie het zegt; opnames als laag onder de synthese (L, probleem 4).

## Bewijs

- Beelden: `docs/kwaliteit-0.70/beeld/audio/` (1 te voet, 2 radiohint over ondertitel, 3 buiten de auto na de scène, 4 radiowiel, 5 DJ-ondertitel en technische info).
- Node-tests (alle groen, 09-12): audio_ketenaudit 46, audio_mix 513, audio_ruis 4342, audio_ruisbronnen 32, audio_peaks 66, audio_volume 44, audio_licenties 5027, audio_budget 35, audiomute 2, radiolevel 223, radiomanifest 13, radioflow 33528, radioswitch 6961, radiovehicle 423, radiowiel 92, radioads 536, radiopraat 5, radio_graph 10, scenariomusic, muziekdekking 598, musicwatch 26, sfx 2430, sfx_audit 219, sfx_haken 174, sfx_linkups 427, sfxsamples 4301, sfx_sampletrim 834, soundcaptions, cutscene_audio 49, cutscene_sfx 1406, cutscenes_voicedur 141, voicetiming 24, voice_lookup_audit, stemkaarten 1048, weapon_audio, weer_sfx 185, footballmusic, aircraft_sfx 156, audiosirene 4, audio_water 21, audio_paramwrite, coopgeluid 10; `voice_coverage` 5557/5557.
- Ruwe meetdata stond in `.scr/` van de worktree (niet in git): `lufs.json`, `astats.txt`, `soak/result.json`, `aeu2/`, `aeu-radio/`, `aeu-stil/`.
