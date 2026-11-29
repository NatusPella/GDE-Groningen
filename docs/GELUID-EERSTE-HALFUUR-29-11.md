# Geluid van het eerste halfuur (polish, 29-11)

Epic #1434. Bereik: nieuw spel tot en met het begin van H3: C00.1 t/m C00.3, h1-vismarkt, M01.1 t/m M01.7, O1, S01, M02.1 t/m M02.5, R1.0, N1, N2, h2-scooters, J1, h2-bon, N3, N4, M03.1 t/m M03.5, R1.1, h3-omroeper en h3-bert: 34 scènes, 319 gesproken regels.
Grafieken: `.scr/polish-geluid/index.html` (gegenereerd met `node scripts/audio_halfuur_rapport.mjs`, niet in git).

**Niets is beluisterd.** Dit is alles gemeten met ffmpeg en met de pure testen. Of een stem goed klinkt, een clip een verkeerd woord zegt of een mix prettig is, weet alleen een luisteraar: dat staat hieronder bij "Nog niet beluisterd".

## Hoe gemeten

- `scripts/audio_halfuur_meting.mjs`: per regel van script.json het manifest-item opzoeken (sleutel `<stem>|<tekst>`, exact zoals het spel), en de clip meten: duur, luidheid (EBU R128, LUFS), gemiddelde en piek, true peak, het hoorbare deel (drempel -50 dB), het niveau van de eerste en laatste milliseconden, stiltegaten midden in de clip, clipping.
- `scripts/audio_halfuur_cutmix.mjs`: de cutscenemix (`sfx/cutmix.js`) over alle 34 scènes met de echte opnameduren. `cutmix_test` dekt alleen de oude scènes (flat, M01 t/m M05).
- `scripts/stemduur_manifest_check.mjs`: klopt de duur in elk stemmanifest met het bestand? Alle 5412 clips in de 7 manifesten.
- Bestaande testen opnieuw gedraaid: cutscenes_voicedur, speech, cutmix, audio_ketenaudit, voice_coverage, cutscene_audio, cutscene_sfx, voice_lookup_audit, voicetiming, audio_mix, audio_peaks, audio_volume, radio_*, sfx, menugeluid, subtitleui en meer: allemaal groen.

## Uitkomsten

### Ondertitel en geluid zijn dezelfde tekst
Alle 319 regels hebben een opname (geen enkele `textOnly` in dit bereik). Het spel zoekt een opname op de exacte sleutel `<stem>|<tekst>` (`voicebank.js`; alleen de bekende alias Tessa naar Anita en een weggelaten beginletje "…"). Een bewerkte tekst blijft dus stil in plaats van de verkeerde opname te spelen, en de ondertitel komt uit dezelfde script.json-regel als de sleutel. Geen regel met een sjabloon of haakje. Dat de opname ook echt die woorden zegt, is niet te meten zonder spraakherkenning: staat onder "Nog niet beluisterd".

### Luidheid: nieuw (Gemini, 28-11) tegenover oud
| groep | clips | mediaan LUFS | gemiddeld niveau | piek |
| --- | --- | --- | --- | --- |
| nieuw (toegevoegd sinds 28-11) | 79 | -18,3 | -18,6 dB | -3,0 dB |
| oud | 240 | -18,3 | -18,7 dB | -3,0 dB |

Het verschil tussen nieuw en oud is 0,0 tot 0,1 dB: de stemronde is al op hetzelfde niveau gemaakt (de pijplijn normaliseert op -18,3 LUFS met piek -3 dB, 40 ms lucht voor en 120 ms na). Per stem ligt de mediaan tussen -17,8 en -18,4 LUFS. Er was dus **geen normalisatie nodig** op groepsniveau (grens: 3 dB).

Uitzonderingen op het niveau van de enkele clip (de luidheid van clips onder 0,7 s is onbetrouwbaar; daar telt het gemiddelde niveau):
- `Jelle Terpstra|Met papier.` (M03.2 regel 8): -23,4 LUFS, 4,7 dB onder de rest (piek -2,3 dB met een gemiddelde van -23: één scherpe uitschieter). **Gerepareerd**: +4 dB met een snelle limiter op -1 dB, opnieuw gecodeerd als mp3 (48 kbit/s, 24 kHz mono, zelfde duur 1,226 s). Nu -20,3 LUFS, piek -1,2 dB. Verder niet verder omhoog gezet, om niet te clippen.
- Binnen 3 dB maar de zachtste: `Tammo|Dat dacht ik al.` (-21,3), `Douwe|…los.` (-21,1), `Berend Bos|Niet erbij vertellen.` (-20,5). Niet aangeraakt.
- Hard tegen volle schaal: één clip `Anita|Dat is Fries. Ik vertaal het niet.` (M01.5 regel 3) heeft één sample op volle schaal (true peak 0 dBFS); de limiter van het spel vangt dat op, niet gerepareerd (één sample, niet hoorbaar te maken zonder opnieuw te coderen).

### Duur van de clip tegenover de duur in het manifest
Van 5412 clips in alle manifesten klopt de duur bij 5410. Twee wijken af (beide in het bereik, beide gerepareerd in `lines/manifest.json`):
- `Anita|Er komt een politieauto aan. Instappen.` (M02.1): manifest 3,93 s, de opname is 2,76 s (dezelfde schijfnaam als de variant met "…", die wel 2,76 had). De scène hield de regel 1,2 s te lang vast: dode lucht. Nu 2,76 s.
- `Berend Bos|Gips.` (M01.1): manifest 0,69 s, de opname is 0,34 s (hoorbaar deel 0,25 s: kort voor een woord met drie medeklinkers; mogelijk afgekapt, controleer op gehoor). Nu 0,34 s.

`cutscenes_voicedur_test`: 79 controles, 79 scènes met opnames, 0 mislukt: geen regel wordt door het scènevenster afgekapt (venster = max(leestijd, opname + 0,25 s)). In alle 34 scènes: geen overlap tussen twee regels (twee sprekers tegelijk komt niet voor in de planning; daarnaast laat `speech.js` maar één stem tegelijk toe en kapt een verhaalregel alles af), geen stiltegat boven 3 s (de grootste pauze tussen twee regels is 0,1 s), geen scène met een venster korter dan zijn opname.

### Begin en einde van de clips
Elke clip heeft 30 tot 40 ms stilte voor en rond 120 ms na (uniform, dus bewust). Geen clip met meer dan 0,25 s stilte voor of na, geen stiltegat van meer dan 0,6 s midden in een clip. Een hard einde (laatste milliseconde nog boven -28 dB, geen uitdoving) hebben mogelijk: M01.5#6 "Nee." (-29,8), M02.4#0 Sjabbe (-26,2), J1#1 Tammo "Wierenga, dat ben ik." (-23,3), O1#10 Beppe (-27,3), C00.2#8 Anita (-28,1). Dit zijn vermoedens: een woord dat op een stemhebbende klank eindigt ziet er hetzelfde uit. Luister deze vijf.

### Duur tegenover tekstlengte
Mediaan 15,1 tekens per seconde. 39 regels wijken meer dan 30 procent af. De snelle (bijv. M01.3#7 "Het is de Grote Markt.", 25 tekens/s, en R1.1#2 Rikus, 25) zijn kort en gejaagd, de trage (M03.3#4 Loketbediende 7,0; S01#2 Anita "Die past niet in de lift." 7,4) langzaam en droog, in de loketscènes passend bij het personage. Geen enkele clip is leeg of een duidelijke afkapping (geen onder 0,3 s zonder tekst, geen clip die meer dan 24 tekens/s haalt behalve de korte flapregels). Dit is dus geen bewijs, alleen een lijst om te luisteren.

### Muziek onder spraak en de radio
- Alle 34 scènes: stem klinkt 78 tot 92 procent van de scène, dus de standaardstand is **uit** (geen melodie onder een gesprek). In de simulatie met de echte duren zit de muziek nooit boven -12 dB in een regel, geen pompen, geen bevinding. De radio van de speler (G-Music) volgt dezelfde mix (`radio.js`, `cutMusicActive`), dus de radio is in elke cutscene uit.
- Nieuws, verkeer, DJ-ident en jingles spreken alleen als het spraakkanaal 2,5 s stil is en niemand een `hold` heeft (`speech.radioMayTalk`, `RADIO_QUIET`). Een verhaalscène, een gesprek of een missie houdt het kanaal vast, een verhaalregel kapt alles af. `speech_test` (56 regels) en `radiopraat_test` bewijzen dat in de code; of het onderweg in de eerste ritten ook zo klinkt, is niet in een draaiend spel gemeten.
- `cutmix_test` rekende alleen de 24 oude scènes door; `audio_halfuur_cutmix.mjs` dekt nu alle 34.

### Ambient en foley in de reisscènes (gerepareerd)
De 11 reisscènes van H1 tot en met H3 (cutscenes_h1h3.js, 28-11) stonden niet in `cutscenesfx.js`: geen regel voor stadsgeluid of voetstappen, en `cutscene_sfx_test` kende ze niet (de test zag ze niet als scène, nu wel via de import). Nu:
- Alle 11 hebben een regel (buiten: stad, de kade van N8: haven).
- h1-vismarkt (twee keer twee stappen op de klinkers als Tammo loopt) en h2-scooters (drie stappen als Sander naar de scooter loopt) hebben voetstappen.
- Gaten, bewust niet verzonnen (zoals bij de andere gaten): Sander die wegrijdt op een scooter (geen scooterpassage in de sfx), de handbel van de omroeper en de opvliegende duiven in h3-omroeper (geen handbel, geen vleugelgeluid).
- Let op: de stadsbedding in deze scènes komt nu uit de regie in plaats van "het eigen geluid van die plek". Dat is niet beluisterd; zet de regel weg uit `cutscenesfx.js` als het niet bevalt.

### Ketenaudit, voertuigen, UI
`audio_ketenaudit`: 83 bestanden, 14 lussen, 26 oscillatoren, 0 bevindingen (bypass, limiter, gainketen, lussen, stemmen). `audio_mix`, `audio_peaks`, `audio_volume`, `audio_ruis`, `sfx`, `sfx_audit`, `menugeluid`: groen. Voertuigmotoren en UI-klanken zijn alleen via deze testen en de bestaande `--audio-graph`-metingen gedekt; in dit werk is geen nieuwe Electron-run gedaan (geen slot, schijf bijna vol, en de GPU deelt de machine met de lokale testbouw van de eigenaar).

## Wat er veranderd is
- `game/audio/voicelines/lines/manifest.json`: twee duren.
- `game/audio/voicelines/lines/jelle_terpstra/met_papier_f2cf083a.mp3`: +4 dB met limiter.
- `game/js/cutscenesfx.js` en `scripts/cutscene_sfx_test.mjs`: regels voor de reisscènes, drie gaten, de test kent ze.
- Nieuwe scripts: `audio_halfuur_meting.mjs`, `audio_halfuur_cutmix.mjs`, `audio_halfuur_rapport.mjs`, `stemduur_manifest_check.mjs`.

## Nog niet beluisterd
Of de stemmen van Gemini in een scène naast de oude passen in timbre en tempo (het niveau is gelijk, de klank niet gemeten); of "Gips." en de vijf clips met een hard einde afgekapt klinken; of de regels precies de ondertitelwoorden zeggen (spraakherkenning ontbreekt); of de nieuwe stad- en stapregels goed klinken; of de trage regels in de loketscènes bedoeld traag zijn; alle ritten, radio-onderbrekingen en voertuiggeluiden in een draaiend spel. De openingsfilm (L-regels van openingfilm.js) is van een andere agent en is hier alleen via script.json (C00.1 tot en met C00.3) gemeten.
