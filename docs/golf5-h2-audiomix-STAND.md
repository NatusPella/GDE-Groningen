# golf5-h2-audiomix: stand (13-12)

Bron: audit 13-12, pakket A "Mix en verstaanbaarheid" en de kleine reparaties. Niets beluisterd, geen Electron, geen meting: alles hieronder is "nog niet gehoord".

## GEDAAN (bestand, test, commit)

1. M18.8 en M18.9 krijgen een geluidsplan (kantoortoon, scannerpiep, serverdeur). `game/js/cutscenesfx.js`; `scripts/cutscene_sfx_test.mjs` weer groen (1599 controles). Commit "Cutscenegeluid: M18.8 en M18.9".
2. Gespreksduck 12 dB (audit nr. 1): `MUSIC_DUCK_KEEP` 0,25 in `game/js/sfx/mixplan.js`; de radio (`game/js/audio/radio.js`) gebruikt nu dezelfde `musicDuckGain` als de scenariomuziek, `GMUSIC_DUCK_VOLUME` is weg. Test: `scripts/audio_mix_test.mjs`.
3. Binnenfilter alleen op de radio (nr. 4): `musicLowpassFor` in `game/js/sfx/binnenklank.js`; scenario-, missie- en thuismuziek hebben een eigen uitgang (`scenarioOut`, `scenarioLp` in `game/js/audio.js`) zonder kamerfilter en zonder Nachtstreek-filter. Tests: `audio_mix_test`, `binnenklank_test`, `audio_ketenaudit_test` (kent `scenarioLp`).
4. Binnengalm en droge stemmen (nr. 9): `roomReverb` in `binnenklank.js`; twee gegenereerde responsen (kamer 0,45 s, hal/kerk 2,6 s) in `buildReverb`, straatgalm uit binnen; `voiceDry`-bus voor telefoon (`call`) en radiostem. Test: `audio_mix_test` (bronscan plus pure gewichten).
5. Achtervolging en race (nr. 7 en 11): `scenarioStartOffset`, `scenarioKeepsBytes` in `game/js/scenariomusic.js`; start op een willekeurige maat (raster 2 s, eerste 70 procent van de lus), bytes van race/chase/chase_vlucht blijven in het geheugen, de achtervolging wordt vooruit gedecodeerd zodra `world.wanted > 0`. Test: `scripts/scenariomusic_test.mjs`.
6. Stemmen vooraf laden (nr. 6): nieuw `game/js/voiceprewarm.js`, `preloadVoices` in `audio.js`, aangeroepen uit `cinematics.js` en `missionstory.js` (eerste twee opnames bij de start, volgende twee per regel). Test: `scripts/voiceprewarm_test.mjs`.

## BEZIG

Niets.

## VOLGENDE STAPPEN

1. Luistersessie (door de eigenaar of een luisteragent) op: gespreksduck in de auto (nr. 1), kerk en woning (nr. 4 en 9), telefoon in een kerk, begin van een achtervolging (willekeurige maat, `src.start` met offset op een lus).
2. Meten: tijd tot eerste klank van een stem in de webversie met en zonder `preloadVoices`; geheugen van de bytescache (3 stukken, ca. 8 MB).
3. Vervolg uit nr. 6 niet gedaan: de volgende regel laten wachten (maximaal 0,4 s) op `ended` van de lopende (`audio.js`, `playExclusive`); raakt de timing van speech.js, apart uitzoeken.
4. Verteller (`playStoryVoice` zonder `radio`) staat nog op de natte stembus; alleen telefoon en radiostem zijn droog gemaakt. Beslissen na het luisteren.
5. Pakket C (los van dit pakket): koppelen van 16 ongebruikte opnamegroepen, wegdek, sirene, parkeergarage.

## BESLUITEN EN VALKUILEN

- Nr. 13 (twee radionummers zonder eindpunt) klopt niet: `Letste_bus_noar_nargens.mp3` heeft geen enkel stuk stilte aan het eind en `Net_te_dichtbij.mp3` maar 0,46 s (onder de drempel van 1 s in `scripts/audio_gmusic_loudness.mjs`). Er is dus niets af te knippen; het `end`-veld ontbreekt terecht. Niets veranderd, geen test "elk nummer heeft end" toegevoegd (die zou onterecht falen).
- Nr. 12 (vier regels zonder stem): alle vier staan al in een bestaande opdrachtlijst (`scripts/tts_lines.json`, `scripts/tts_jobs_verhaal_p04.json`, `scripts/tts_radio_nieuw_29_11.json`) en wachten op de TTS-ronde; geen nieuwe tekst, dus geen `tts_jobs_golf5-h2-audiomix.json`.
- Nr. 2 (Tessa Gronings in 193 opnames): canonvraag, niets gedaan; issue #1650 (label eigenaar) dekt het al.
- Een kerk of woning met een `ctx` zonder limiter: `scenarioLp` hangt aan `limiter || output()`, zoals `musicLp`.
- De cutscenemuziek loopt via dezelfde bussen en volgt dus de nieuwe regels (radio gefilterd binnen, scenariomuziek helder).
- Niet gemeten: fps en audiodraad (twee extra convolvers staan altijd aan met gain 0 buiten; een gain van 0 laat de convolutie wel doorrekenen; als dat een kostenpost blijkt, de sends bij gain 0 loskoppelen).
- Niet in beeld of gehoord: alles. Geen Electron gedraaid.
- Samen spelen: alles is lokaal per speler (geen netwerkbericht, geen hostrecht); een gast hoort zijn eigen duik, filter, galm en startmaat.
