# Audioverlies Godot-port t.o.v. de JS-game (godot/main @ 6cf9fc6eb)

Methode: statisch (code, manifesten, bestandsnamen). Niet gebouwd, niet gestart, niet beluisterd. "Bereikbaar" = er is een codepad dat het bestand kan laden; of het in het spel ook echt klinkt is niet getest.

## Aantallen

### Stem (game/audio)
- voicelines: 15.143 bestanden (15.098 mp3 + 45 ogg), manifestsleutels 15.099. Godot laadt 6 banken (lines, radio, atc, jobs, sms, hints) = 14.446 sleutels "spreker|tekst".
- Bereikbaar in Godot: **4.116 (27%)**. Stil: **11.027**.

| bank | bestanden | bereikbaar | stil | route in Godot |
|---|---|---|---|---|
| lines | 13.373 | 3.733 | 9.640 | verhaal-clips (LineDef.Clip) + radio |
| radio | 360 | 347 | 13 | radio op tekstsleutel |
| banter | 421 | 25 | 396 | verhaal-clips |
| story | 104 | 11 | 93 | verhaal-clips |
| hints | 457 | 0 | 457 | geladen, niemand vraagt ze op |
| atc | 155 | 0 | 155 | geladen, geen ATC |
| dayroutine | 115 | 0 | 115 | niet geladen |
| jobs | 53 | 0 | 53 | geladen, geen aanroep; teksten staan niet in godot/text |
| tammo + anita | 45 | 0 | 45 | niet geladen (bestandsnaam-sleutel, geen manifest) |
| sms | 31 | 0 | 31 | alleen SpeakLine op StoryMessage: 0 van 60 berichten raakt (ook met alias) |
| loopbaan/trailer/test | 29 | 0 | 29 | niet geladen (trailer/test hoeft niet) |

- npc/: 102/102 bereikbaar. police/: 15/30 (zet_kant, verdachte_voertuig, handen_omhoog nooit). nieuws/: **0/20**.
- Verhaalregels: 3.863, waarvan 3.789 met clip; alle 3.789 paden bestaan. Van de 74 zonder clip hebben er 50 wel een opname (op spreker|tekst).
- Radio: 495 regels, 488 raak. Mis: 1 nieuwsregel (Nieuwslezeres Maaike, "Het is zo warm dat het asfalt...") en 6 krantenkoppen.
- Van de 9.640 stille `lines` staan er 250 met exact die tekst in godot/text (eco.career 95, story 58, voetgangers ca. 40, careers 24, taxiritten 22, zender-idents 9): dit is direct te herstellen. De overige ca. 9.390 (vooral Anita/Tammo-commentaar en activiteiten, plus ~m/~f-bubbels) horen bij teksten die de port niet heeft: **inhoudsverlies**, niet alleen audio.

Steekproef sleutelkoppeling (bestand bestaat, sleutel klopt):
- `Anita|Ik rij.` -> voicelines/story/m0/intro_2_anita.mp3 (bank story wordt niet geladen; alleen via clip-pad)
- `Reclamestem Zonnetje|Honger in Paddepoel?...` -> voicelines/radio/reclame/sp_001.mp3 (raak)
- `Verkeersleider Wessel|Groningen Toren, hallo Kist Kees...` -> voicelines/atc/atc_eelde_klaar_1.mp3 (geladen, nooit gevraagd)
- `Planner Hap & Rap|Moi! Welkom bij Hap & Rap...` -> voicelines/jobs/bezorger/intro_0.mp3 (nooit gevraagd)
- `Accountmanager|Bij Wiebelwerk is alles gratis...` -> voicelines/lines/accountmanager/bij_wiebelwerk_..._5832b5ff.mp3 (tekst niet in Godot)
- krantenkop clip `mission_up` -> Godot laadt `mission_up`; het bestand heet nieuws/mission_up_v0.ogg (**bug**)

### Muziek
- gmusic: 64/64 nummers in manifest, geen ontbrekend; zenderpools uit radio.json. Jingles 3/4 (hoge_wanted nooit).
- scenario: 24; 20 bereikbaar. Niet: thuis_loop, missie_spanning_loop (niet gekoppeld), Burnout_Threshold ("race") en pvp_arena_loop (sleutel staat in Score.cs, `Want` levert hem nooit).
- voetbal: 5/7 (alleen als zender Stadion FM); sting_doelpunt/sting_winst en wedstrijdmuziek bij de wedstrijd zelf ontbreken. Thema: ja. Trailer: niet nodig.

### Effecten
- sfx: 375 opnames = 375 regels in sfx.json. Godot verwijst naar 161; **214 nooit**, waarvan 199 in de JS-code voorkomen (tekstmatch, bovengrens).
- Gesynthetiseerd: 15 synth_-klanken in Godot (schoten, explosie, klap, bel, huil, beving, treingerommel) + sirene en toeter. JS heeft veel meer (stingen, missiebank, uibank, worldbank, arenabank, minigamefoley, fxbank).
- Filmeffecten: 10 soorten (bell, caw, door_open, horn, splash, fx, flap, splat, shout, bonk; 14 cues) staan niet in sfx.json: **alle stil**.
- Voetstappen: 60 opnames; alleen klinkers en ren klinken (12), omdat de ondergrond nooit wordt doorgegeven.

### Uitgavepakket
- package.sh kopieert heel game/audio naar gde/game/audio (ca. 570 MB). export_presets.cfg staat in godot/src/Gde.Game. GamePaths vindt gde/ naast het programma of in Resources. Audio komt er dus in.
- Zwak: de controle eist alleen `game/audio/sfx/manifest.json`; ontbrekende voicelines/gmusic vallen niet op.
- `game/data/geluid_lden.bin` (omgevingsgeluid uit geluidskaarten) gaat niet mee en wordt door Godot niet gebruikt.

## De 10 grootste verliezen, met fix

1. **9.640 lines-opnames stil.** 250 hebben de tekst al in Godot: bij CareerFilms, voetgangersballonnen (CityView), taxiritten en scènes zonder clip `SpeakLine` aanroepen (ruimtelijk voor ballonnen; bubbels op sleutel `~m|tekst`/`~f|tekst`). De rest: teksten/systemen porten uit de JS-modules die `lineVoiceFor`/`speakBubble` gebruiken; maak een dekkingstest (elke manifestsleutel moet een tekstsleutel + aanroeper hebben, met expliciete uitzonderingslijst).
2. **Banken zonder aanroeper: hints 457, atc 155, jobs 53, sms 31, dayroutine 115, loopbaan 24, banter 396, story 93.** ClipLibrary: ook story, banter, dayroutine, loopbaan laden; de aliassen Tessa->Anita, Berend->Berend Bos, Jelle->Jelle Terpstra en de "…"-alias uit voicebank.js overnemen. Daarna per systeem (hints, ATC, bijbanen, telefoon) de oorspronkelijke teksten exact porten en SpeakLine aanroepen.
3. **214 effecten ongebruikt** (deuren, winkel, dieren, NPC-lach/zucht, fiets/auto-details, voetbal, ui, tram, klussen). Toevoegen aan AudioCues/activiteiten; per JS-aanroep in sfxmap.js een cue of PlaySfx. Test: elke sfx-sleutel heeft een gebruiker.
4. **Voertuiggeluid uitgekleed** (Main.Hud.cs): geen Slip (dus nooit piep/drift), geen Surface (kasseien/gras), MaxSpeed vast 40, alle auto's Petrol (van de 13 EngineKinds worden Hero, V8, Van, EStep, NakedBike, Single, Electric, Tuned nooit gekozen), al het verkeer Petrol, maar 4 verkeersstemmen op één sample. Fix: EngineKind, topsnelheid, slip en ondergrond uit de voertuigspec/simulatie doorgeven; verkeer per VehicleKind. Ontbreekt ook: sputteren, remgeluid, motorpolitie.
5. **Omgeving plat.** SetEnvironment krijgt geen Density/Green/Rural/Open/WaterDistance: overal "stadsstraat", nooit golfjes of kikkers, geen platteland. Geen wijk-, streek-, kust-, binnen-/flatklank en geen Lden-lagen. Fix: waarden uit de wereld vullen; per pandsoort een roomtone; geluid_lden.bin meepakken en lezen.
6. **Cutscene-stem buiten de mixer** (CutsceneDirector.cs:20/223): AudioStreamPlayer zonder bus = "Master": negeert stemvolume, hoofdvolume en dempen, geen ducking, praat door andere spraak heen. Fix: `_audio.Speak(path, SpeechClass.Story)` met pauzeondersteuning, of minimaal `Bus = VoiceBus`. En de 14 filmeffect-cues mappen op bestaande sfx.
7. **Radiokeuze gaat verloren.** `RadioOn = _driving` elk frame overschrijft uit/aan; `AudioDirector.Save()/Load()` wordt nergens aangeroepen (zender, geheime zender ufo, historie weg). NowPlaying heeft geen abonnee (geen radiokaart), geen zenderwiel, geen automatische Stadion FM, niet lopend te horen. Fix: aparte spelersvoorkeur (`RadioOn = voorkeur && inVoertuig`), Save/Load in de savegame, NowPlaying in de HUD.
8. **Nieuws- en politieclips.** nieuws 0/20: in Radio.cs de kop-clip omzetten naar `nieuws/{clip}_v{0|1}.ogg` en de overige 4 sleutels (copkill_up e.a.) aan hun gebeurtenis koppelen. police 15/30: zet_kant, verdachte_voertuig, handen_omhoog toevoegen (bij achtervolging willekeurig kiezen zoals audio.js). Tammo/Tessa-uitroepen (45 ogg: wapen, geld, auto gejat, missie, opgepakt, water, kus) afspelen op de bijbehorende events. De ene ontbrekende Maaike-regel gelijktrekken met de tekst.
9. **Gast hoort veel minder.** Gasten krijgen alleen gerepliceerde events (16 typen); van de circa 56 eventtypen waar audio op reageert zijn er maar een handvol bij (o.a. VehicleImpact, MoneyChanged, StoryMessage, StepCompleted, VehicleRefused). Een gast hoort dus geen schoten, explosies, treinen, bruggen, deuren, winkel, prestaties, politiebarks of gezocht-muziek. Ook verkeer/treinen komen in Main.Hud uit `_session` (voor een gast vermoedelijk niet actueel: niet geverifieerd). Fix: wereld-events repliceren (of een compact AudioCue-bericht van de host) en verkeer/trein uit de gast-snapshot voeden.
10. **Mix en 3D.** JS: demping per categorie onder spraak (mixplan.js), aankomstvertraging en lucht-laagdoorlaat op afstand, stemlimiet per categorie, mono-optie, radio gedempt binnen. Godot: alleen omgeving/motor (-55%) en muziek duiken; wereld-SFX niet; geen vertraging/laagdoorlaat (AttenuationFilterDb = 0); 24 stemmen round-robin zonder prioriteit. Fix native: een bus per categorie met volume onder spraak (of AudioEffectCompressor met sidechain op de stembus), `AttenuationFilterCutoffHz` per AudioStreamPlayer3D, vertraging via `_delayed`, AudioStreamPolyphony of MaxPolyphony per categorie, mono via AudioEffectStereoEnhance (PanPullout 0) op de master.

Daarnaast: loops race/pvp/thuis/spanning koppelen, hoge_wanted-jingle, voetbalstings, missie-stings (stingen.js), `StopTheme()` en `PlayStep`/bukken worden nergens aangeroepen, en package.sh laten controleren op voicelines/lines/manifest.json, gmusic/manifest.json, police en npc.
