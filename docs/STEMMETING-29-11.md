# Stemmeting 29-11: kwaliteit van de ca. 1700 nieuwe TTS-clips (#1370)

Gemeten met `scripts/audio/voice_measure.mjs` (ffmpeg, alleen lezen) en beoordeeld met `scripts/audio/voice_measure_report.mjs`. "Nieuw" is een clip met datum 2026-11-29 in `tts.json` (alles via OpenRouter, behalve een deel van `lines` en `dayroutine` via LiteLLM). De basis zijn tot 30 oudere clips per figuur. Het meetinstrument kijkt naar duur versus tekst, stilte voor en na, pauzes, loudness (EBU R128), true peak, clipping, grondtoon en stem per figuur. Het **hoort niets**: wat hier staat is een signaal om te beluisteren, geen oordeel over de uitspraak.

## Statistieken

- Nieuwe clips gemeten: **1724** (basis 576 oudere clips); fouten bij meten: 0.
- Duur: mediaan 3.51 s (p5 0.99, p95 8.32).
- Stilte voor de spraak: mediaan 0.04 s (p95 0.12); na de spraak: mediaan 0.10 s (p95 0.18). De TTS-keten knipt dus schoon.
- Loudness (clips vanaf 1,5 s, n=1447) **vóór reparatie**: mediaan -18.0 LUFS, p5 -20.7, p95 -15.0. Basis oude clips: mediaan -18.3 (p5 -18.8, p95 -17.8). Doel -18 LUFS.
- True peak vóór reparatie: mediaan -2.1 dBFS, p95 -0.9.
- Geen enkele clip is leeg, geen clip clipt (>= 5 samples bij volle schaal), geen clip heeft een afgekapte staart (laatste 60 ms stil genoeg). Daarom was een staartreparatie (`scripts/audio/staart_trimmer.mjs`) niet nodig.
- Verdacht: **385 clips** met 454 meldingen (ernst middel 176, laag 278, hoog 0).

### Per bank

| bank (route, taal) | clips | duurmediaan s | loudnessmediaan LUFS | tekens/s | verdachte |
|---|---|---|---|---|---|
| dayroutine (openrouter, own) | 112 | 2.70 | -17.9 | 17.2 | 53 |
| banter (litellm, own) | 1 | 0.68 | - | - | 0 |
| dayroutine (litellm, own) | 3 | 3.12 | -19.8 | 18.0 | 3 |
| lines (openrouter, own) | 759 | 2.83 | -17.4 | 16.0 | 259 |
| lines (litellm, own) | 303 | 2.25 | -18.3 | 16.0 | 51 |
| lines (litellm, gro) | 2 | 1.52 | -18.3 | - | 1 |
| lines (openrouter, gro) | 2 | 1.02 | - | - | 1 |
| loopbaan (openrouter, own) | 23 | 2.40 | -17.6 | 14.4 | 1 |
| loopbaan (litellm, own) | 1 | 3.93 | -17.7 | 13.0 | 0 |
| test (openrouter, own) | 3 | 1.29 | -12.8 | - | 1 |
| atc (openrouter, nl) | 155 | 4.76 | -18.0 | 16.0 | 22 |
| radio (openrouter, nl) | 360 | 7.49 | -17.7 | 15.3 | 62 |

Tempo (tekens per seconde) ligt in alle banken tussen 14 en 18: er is geen bank waar de stem structureel te snel of te traag leest.

### Meldingen per soort

| soort | aantal | toelichting |
|---|---|---|
| loudness | 210 | meer dan 2,5 LU van -18 (middel boven 4 LU): **gerepareerd** met een vaste winst per clip |
| grondtoon | 135 | grondtoon wijkt meer dan 5 halve tonen af van de figuur; de meting is een autocorrelatie en geeft octaaffouten, dus beluisteren |
| true peak | 102 | true peak boven -1 dBTP: **gerepareerd** (winst omlaag tot -1,5 dBTP) |
| andere stem | 3 | andere stem dan eerdere clips van die figuur: heropname |
| te lang voor de tekst | 2 | stiltes of dubbele tekst: beluisteren |
| te kort voor de tekst | 2 | snel gelezen, mogelijk woorden overgeslagen: beluisteren |

## Reparaties zonder heropname

`scripts/audio/voice_normalize.mjs` zet clips van 1,5 s of langer die meer dan 2,5 LU van -18 LUFS liggen of boven -1 dBTP pieken op -18 LUFS, met een winstgrens van 8 dB en een plafond van -1,5 dBTP (limiter erachter). Dat zijn **270 clips** (84 omhoog, 186 omlaag). De mp3 is opnieuw gecodeerd met dezelfde instelling als de TTS-keten (mono, 24 kHz, 48 kbit/s); de duur verandert hooguit een mp3-frame (24 ms), ruim binnen de toleranties van `stemduur_manifest_check`. Het plan per clip (winst, oude LUFS en dBTP) staat in de commit van dit rapport als lijst hieronder in de kolom "stand". `tts.json` is niet aangepast (dat bestand heeft een vaste notatie; een nieuwe opname schrijft de clip toch opnieuw).

Staartreparatie: geen clip had een afgekapte staart, dus niets te doen. Een clip die door opnieuw coderen een gestuurde winst kreeg, kreeg geen extra fade.

## Lijst verdachte clips

Ernst middel eerst. "gerepareerd" = loudness of true peak is met `voice_normalize` aangepast; de rest is een signaal om te beluisteren of staat in [docs/verhaal/TTS-HEROPNAME-29-11.md](verhaal/TTS-HEROPNAME-29-11.md).

| ernst | id | figuur | regel | reden | stand |
|---|---|---|---|---|---|
| middel | `atc/atc/atc_eemshaven_vertrek_3.mp3` | Verkeersleidster Marit | Eemshaven vrij. Houd de zee rechts en vlieg rustig verder. | true peak 0.9 dBFS | gerepareerd (-2.4 dB) |
| middel | `atc/atc/atc_nood_storm_1.mp3` | Verkeersleidster Marit | Waarschuwing, onweer vlakbij. Vlieg weg van de wolken en land zo snel mogelijk. | true peak -0.4 dBFS | gerepareerd (-3.6 dB) |
| middel | `atc/atc/atc_nood_storm_2.mp3` | Verkeersleidster Marit | Onweer op je koers. Draai bij en zoek een veld, dit is geen goed idee. | true peak 0.2 dBFS | gerepareerd (-1.8 dB) |
| middel | `atc/atc/atc_nood_te_laag_3.mp3` | Verkeersleider Wessel | Kist Kees, je zit te laag. Neus omhoog, meer gas! | grondtoon 200 Hz tegen 123 Hz voor deze figuur (8.4 halve tonen) | luisteren |
| middel | `atc/atc/atc_tupi_nadert_1.mp3` | Verkeersleidster Marit | Tupi, grasstrip bij het weiland. Geen toren, meld je zelf. | true peak -0.9 dBFS | gerepareerd (-0.9 dB) |
| middel | `atc/atc/atc_tupi_nadert_2.mp3` | Verkeersleidster Marit | Strip bij Tupi voor je. Geen verkeersleiding, vlieg op zicht. | true peak 2.3 dBFS | gerepareerd (-3.8 dB) |
| middel | `dayroutine/Anita_00b6cec1.mp3` | Anita | Ook de postbode? | true peak -0.3 dBFS | gerepareerd (-1.3 dB) |
| middel | `dayroutine/Anita_35c98a2e.mp3` | Anita | Raam open. De stad klinkt als een grote kamer waar iedereen tegelijk zacht praat. | loudness -22.2 LUFS (doel -18) | gerepareerd (+2.6 dB) |
| middel | `dayroutine/Anita_5799aff9.mp3` | Anita | De stadsomroeper begint vroeg. Hij leest vandaag vast het weer voor. | loudness -22.1 LUFS (doel -18) | gerepareerd (+3.2 dB) |
| middel | `dayroutine/Anita_832edf6d.mp3` | Anita | Hoor je de laatste trein? Dat is half elf. | true peak 0.1 dBFS | gerepareerd (-2.7 dB) |
| middel | `dayroutine/Anita_99974a0e.mp3` | Anita | Jij. Gisteren. Zeven keer. | te lang voor de tekst: 7.6 tekens/s (0.44x de mediaan), stiltes of dubbele tekst | heropname/luisteren |
| middel | `dayroutine/Anita_afe54c2f.mp3` | Anita | Ik heb een pomp. Ik haal de pomp. Jij blijft hier staan en kijkt verdrietig. | true peak -0.9 dBFS | gerepareerd (-0.6 dB) |
| middel | `dayroutine/Anita_b585ff8a.mp3` | Anita | Eén keer als gasten en één keer als familie, zegt ze. Ze lacht erbij. | true peak -0.9 dBFS | gerepareerd (-0.6 dB) |
| middel | `dayroutine/Anita_bf109096.mp3` | Anita | Oma heeft ons op het prikbord gezet. Twee keer. | true peak -0.9 dBFS | gerepareerd (-2.5 dB) |
| middel | `dayroutine/Anita_f1616e0e.mp3` | Anita | Jij weet niet eens waar de la ligt. | true peak -0.3 dBFS | gerepareerd (-2.2 dB) |
| middel | `dayroutine/Duivenmelker_Bert_b67e4f85.mp3` | Duivenmelker Bert | Omdat ze daar zijn, jongen. | true peak 0.4 dBFS | gerepareerd (-1.9 dB) |
| middel | `dayroutine/Meneer_Veldkamp_261740cc.mp3` | Meneer Veldkamp | Wie? | grondtoon 286 Hz tegen 131 Hz voor deze figuur (13.5 halve tonen) | luisteren |
| middel | `dayroutine/Meneer_Veldkamp_744757ba.mp3` | Meneer Veldkamp | Dat zeggen ze allemaal. Ze kiezen zelf, jongen. | loudness -12.3 LUFS (doel -18) | gerepareerd (-5.7 dB) |
| middel | `dayroutine/Meneer_Veldkamp_744757ba.mp3` | Meneer Veldkamp | Dat zeggen ze allemaal. Ze kiezen zelf, jongen. | true peak 1.1 dBFS | gerepareerd (-5.7 dB) |
| middel | `dayroutine/Meneer_Veldkamp_e324ea4d.mp3` | Meneer Veldkamp | Moi. Mijn duiven vliegen weer naar jou toe. | loudness -13.4 LUFS (doel -18) | gerepareerd (-4.6 dB) |
| middel | `dayroutine/Meneer_Veldkamp_e324ea4d.mp3` | Meneer Veldkamp | Moi. Mijn duiven vliegen weer naar jou toe. | true peak -0.9 dBFS | gerepareerd (-4.6 dB) |
| middel | `dayroutine/Meneer_Veldkamp_e41ea188.mp3` | Meneer Veldkamp | Kun je een zakje graan van de kiosk naar mijn galerij brengen? Mijn knie zegt nee. | loudness -13.7 LUFS (doel -18) | gerepareerd (-4.3 dB) |
| middel | `dayroutine/Meneer_Veldkamp_e41ea188.mp3` | Meneer Veldkamp | Kun je een zakje graan van de kiosk naar mijn galerij brengen? Mijn knie zegt nee. | true peak -0.6 dBFS | gerepareerd (-4.3 dB) |
| middel | `dayroutine/Mevrouw_Wassink_51b67c9c.mp3` | Mevrouw Wassink | Niet de kan. De koffie. | andere stem (Despina) dan de eerdere clips van deze figuur (Erinome) | heropname/luisteren |
| middel | `dayroutine/Mevrouw_Wassink_e444069d.mp3` | Mevrouw Wassink | Rij maar rustig. Ik heb nog niets te doen. | andere stem (Despina) dan de eerdere clips van deze figuur (Erinome) | heropname/luisteren |
| middel | `dayroutine/Mevrouw_Wassink_f26151d8.mp3` | Mevrouw Wassink | Dat is dan de bedoeling. | grondtoon 127 Hz tegen 216 Hz voor deze figuur (-9.2 halve tonen) | luisteren |
| middel | `dayroutine/Mevrouw_Wassink_f26151d8.mp3` | Mevrouw Wassink | Dat is dan de bedoeling. | andere stem (Despina) dan de eerdere clips van deze figuur (Erinome) | heropname/luisteren |
| middel | `dayroutine/Oma_Trijntje_354f0f2f.mp3` | Oma Trijntje | Kind, je loopt te snel. De stad loopt weg als je rent. | true peak -0.2 dBFS | gerepareerd (-3 dB) |
| middel | `dayroutine/Tammo_76188bd5.mp3` | Tammo | Streng kijken helpt niet. | loudness -23.1 LUFS (doel -18) | gerepareerd (+4.3 dB) |
| middel | `dayroutine/Tammo_ac93d74e.mp3` | Tammo | Hij rijdt niet, hij heeft een bui. | loudness -26.0 LUFS (doel -18) | gerepareerd (+7.9 dB) |
| middel | `lines/albert_teuben/besteld_voor_jou_in_maat_tessa_2355b3b7.mp3` | Albert Teuben | Besteld. Voor jou in maat Tessa. | true peak 0.5 dBFS | gerepareerd (-2 dB) |
| middel | `lines/albert_teuben/de_hoekers_hebben_een_linksbuite_5b5a9ee9.mp3` | Albert Teuben | De Hoekers hebben een linksbuiten. Dat staat in het clubblad. | true peak -0.9 dBFS | gerepareerd (-0.6 dB) |
| middel | `lines/albert_teuben/warm_allemaal_zelfs_de_laatste_p_0cdf4588.mp3` | Albert Teuben | Warm. Allemaal. Zelfs de laatste pan. | loudness -13.4 LUFS (doel -18) | gerepareerd (-4.6 dB) |
| middel | `lines/albert_teuben/ze_betaalt_niets_ze_doet_het_gew_a9021992.mp3` | Albert Teuben | Ze betaalt niets. Ze doet het gewoon. | loudness -13.3 LUFS (doel -18) | gerepareerd (-4.7 dB) |
| middel | `lines/albert_teuben/ze_betaalt_niets_ze_doet_het_gew_a9021992.mp3` | Albert Teuben | Ze betaalt niets. Ze doet het gewoon. | true peak -0.7 dBFS | gerepareerd (-4.7 dB) |
| middel | `lines/Anita_20b9e4ba.mp3` | Anita | Kiezelweek. Ze zijn nieuw hier. | true peak 0.4 dBFS | gerepareerd (-3.7 dB) |
| middel | `lines/Anita_4d3ff702.mp3` | Anita | De bal ligt in het water. | loudness -13.9 LUFS (doel -18) | gerepareerd (-4.1 dB) |
| middel | `lines/Anita_9561374b.mp3` | Anita | Het was het water. | true peak -0.5 dBFS | gerepareerd (-3.5 dB) |
| middel | `lines/Anita_a0a30865.mp3` | Anita | Ze luisterden. | true peak -0.6 dBFS | te kort voor reparatie of binnen grens |
| middel | `lines/anita/dan_nemen_we_die_mee_naar_boven__7940acac.mp3` | Anita | Dan nemen we die mee naar boven en houden we hem voor haar vast. | true peak 1.9 dBFS | gerepareerd (-3.4 dB) |
| middel | `lines/anita/dan_was_het_heet_dad529aa.mp3` | Anita | Dan was het heet. | true peak -0.9 dBFS | gerepareerd (-3.4 dB) |
| middel | `lines/anita/drie_stempels_dat_is_opzet_41112d11.mp3` | Anita | Drie stempels. Dat is opzet. | te lang voor de tekst: 7.8 tekens/s (0.49x de mediaan), stiltes of dubbele tekst | heropname/luisteren |
| middel | `lines/anita/een_touwtje_bbdc2667.mp3` | Anita | Een touwtje? | true peak 0.3 dBFS | te kort voor reparatie of binnen grens |
| middel | `lines/anita/femke_van_het_dorpsteam_ce93c969.mp3` | Anita | Femke. Van het dorpsteam. | true peak -0.4 dBFS | gerepareerd (-1.1 dB) |
| middel | `lines/anita/hoe_gaat_het_met_je_heup_8e6ef909.mp3` | Anita | Hoe gaat het met je heup? | loudness -13.0 LUFS (doel -18) | gerepareerd (-5 dB) |
| middel | `lines/anita/ik_vroeg_iets_anders_4557216c.mp3` | Anita | Ik vroeg iets anders. | loudness -22.7 LUFS (doel -18) | gerepareerd (+1.3 dB) |
| middel | `lines/anita/ik_was_er_niet_bij_met_mijn_hoof_fd4161c9.mp3` | Anita | Ik was er niet bij met mijn hoofd. | true peak -0.4 dBFS | gerepareerd (-1.8 dB) |
| middel | `lines/anita/je_mag_meer_zeggen_c222b561.mp3` | Anita | Je mag meer zeggen. | true peak -0.6 dBFS | gerepareerd (-0.9 dB) |
| middel | `lines/anita/klaas_zei_dat_je_de_veerdienst_n_6d440c83.mp3` | Anita | Klaas zei dat je de veerdienst naar het eiland runt. | true peak -0.4 dBFS | gerepareerd (-1.1 dB) |
| middel | `lines/anita/staat_hij_er_morgen_nog_2dcb7f27.mp3` | Anita | Staat hij er morgen nog? | true peak -0.1 dBFS | gerepareerd (-1.4 dB) |
| middel | `lines/anita/wat_bedoel_je_daarmee_fecde3e8.mp3` | Anita | Wat bedoel je daarmee? | true peak -0.8 dBFS | gerepareerd (-2.8 dB) |
| middel | `lines/anita/we_doen_ons_best_9fa71316.mp3` | Anita | We doen ons best. | true peak -0.1 dBFS | gerepareerd (-1.4 dB) |
| middel | `lines/anita/wie_is_die_vrouw_met_dat_vergroo_ae359816.mp3` | Anita | Wie is die vrouw met dat vergrootglas? | true peak -0.7 dBFS | gerepareerd (-0.8 dB) |
| middel | `lines/anita/zeg_niets_tegen_geesje_eerst_moe_f0205f80.mp3` | Anita | Zeg niets tegen Geesje. Eerst moeten we weten waarom hij het nooit zei. | true peak -0.7 dBFS | gerepareerd (-0.8 dB) |
| middel | `lines/anita/zit_er_iemand_in_de_boot_505ad457.mp3` | Anita | Zit er iemand in de boot? | loudness -13.2 LUFS (doel -18) | gerepareerd (-4.8 dB) |
| middel | `lines/anita/zit_er_iemand_in_de_boot_505ad457.mp3` | Anita | Zit er iemand in de boot? | true peak 1.2 dBFS | gerepareerd (-4.8 dB) |
| middel | `lines/annemarie/dries_rijdt_de_vroege_dries_rijd_56887274.mp3` | Annemarie | Dries rijdt de vroege, Dries rijdt de late, en Dries is maar één man. | true peak -0.9 dBFS | gerepareerd (-2 dB) |
| middel | `lines/annemarie/het_rooster_hangt_klaar_wie_zet__14daec4e.mp3` | Annemarie | Het rooster hangt klaar. Wie zet ik als noodnummer? | true peak -0.6 dBFS | gerepareerd (-3.5 dB) |
| middel | `lines/boer_foppe/bui_om_vier_uur_hooi_moet_er_voo_d034f3ac.mp3` | Boer Foppe | Bui om vier uur. Hooi moet er voor drieën af. | loudness -13.5 LUFS (doel -18) | gerepareerd (-4.5 dB) |
| middel | `lines/boer_foppe/westenwind_vijf_een_beetje_druil_b3ffc1a1.mp3` | Boer Foppe | Westenwind. Vijf. Een beetje druilerig. | true peak -0.6 dBFS | gerepareerd (-0.9 dB) |
| middel | `lines/dina/niet_afdoen_tot_je_de_sluis_weer_771b8ba2.mp3` | Dina | Niet afdoen tot je de sluis weer ziet. | true peak -0.8 dBFS | gerepareerd (-1.5 dB) |
| middel | `lines/dries/de_bus_gaat_om_vijf_voor_zes_dat_24514caf.mp3` | Dries | De bus gaat om vijf voor zes. Dat is vijf minuten te laat voor jou. | true peak 0.2 dBFS | gerepareerd (-1.7 dB) |
| middel | `lines/egbert/truus_is_mijn_adviseur_ze_zegt_o_8c060258.mp3` | Egbert | Truus is mijn adviseur. Ze zegt of de dijk goed ligt. | loudness -22.5 LUFS (doel -18) | gerepareerd (+1.5 dB) |
| middel | `lines/eppo_rozema/dat_is_een_rol_daar_ben_ik_blij__095ee60c.mp3` | Eppo Rozema | Dat is een rol. Daar ben ik blij mee. | loudness -13.3 LUFS (doel -18) | gerepareerd (-4.7 dB) |
| middel | `lines/eppo_rozema/dat_is_een_rol_daar_ben_ik_blij__095ee60c.mp3` | Eppo Rozema | Dat is een rol. Daar ben ik blij mee. | true peak 1.0 dBFS | gerepareerd (-4.7 dB) |
| middel | `lines/eppo_rozema/drie_trainingen_eerst_de_basis_d_ac5878ea.mp3` | Eppo Rozema | Drie trainingen. Eerst de basis, dan het plezier. | true peak -0.9 dBFS | gerepareerd (-2.8 dB) |
| middel | `lines/eppo_rozema/ja_a869d647.mp3` | Eppo Rozema | Ja. | grondtoon 276 Hz tegen 121 Hz voor deze figuur (14.2 halve tonen) | luisteren |
| middel | `lines/eppo_rozema/twee_trainingen_en_je_liep_zonde_8c62c505.mp3` | Eppo Rozema | Twee trainingen, en je liep zonder bal. Dat zag ik pas bij de tweede. | true peak -0.9 dBFS | gerepareerd (-1.4 dB) |
| middel | `lines/eppo_rozema/twee_wedstrijden_je_bent_geen_in_ce83cb33.mp3` | Eppo Rozema | Twee wedstrijden. Je bent geen invaller meer. | true peak 2.6 dBFS | gerepareerd (-4.1 dB) |
| middel | `lines/femke/en_toen_75444bd3.mp3` | Femke | En toen? | true peak 2.1 dBFS | te kort voor reparatie of binnen grens |
| middel | `lines/femke/het_is_toch_een_dubbele_date_rik_90c7dc34.mp3` | Femke | Het is toch een dubbele date, Rikus? | true peak -0.1 dBFS | gerepareerd (-1.4 dB) |
| middel | `lines/femke/jawel_je_liep_zonder_bal_dat_dee_478e9a5e.mp3` | Femke | Jawel. Je liep zonder bal. Dat deed je vroeger al op het dorpsplein. | loudness -13.6 LUFS (doel -18) | gerepareerd (-4.4 dB) |
| middel | `lines/femke/tammo_je_mag_ook_roepen_7e36ed6e.mp3` | Femke | Tammo, je mag ook roepen. | loudness -13.0 LUFS (doel -18) | gerepareerd (-5 dB) |
| middel | `lines/gerlof_hamminga/ik_leer_ze_luisteren_het_vliegen_6e6fb43f.mp3` | Gerlof Hamminga | Ik leer ze luisteren. Het vliegen komt vanzelf. | loudness -22.7 LUFS (doel -18) | gerepareerd (+3.9 dB) |
| middel | `lines/harmke/wat_mag_het_zijn_hier_geldt_e_e__2cb863d3.mp3` | Harmke | Wat mag het zijn? Hier geldt één regel: wie wint, betaalt niet. | true peak -0.9 dBFS | gerepareerd (-1.3 dB) |
| middel | `lines/henk/dit_is_de_plattegrond_dit_is_de__563cf8d6.mp3` | Henk | Dit is de plattegrond. Dit is de gang. Dit is waar de camera niet kijkt. | loudness -22.3 LUFS (doel -18) | gerepareerd (+1.2 dB) |
| middel | `lines/henk/een_koekje_dat_is_voor_als_het_g_807d8383.mp3` | Henk | Een koekje. Dat is voor als het goed gaat. | grondtoon 235 Hz tegen 136 Hz voor deze figuur (9.5 halve tonen) | luisteren |
| middel | `lines/henk/tam_dat_is_tammo_het_blijft_een__f5b867f3.mp3` | Henk | Tam. Dat is Tammo. Het blijft een rommelig begin. | true peak -0.9 dBFS | gerepareerd (-0.8 dB) |
| middel | `lines/hilbrand/dat_de_hoekers_een_linksbuiten_h_c2b3998b.mp3` | Hilbrand | Dat De Hoekers een linksbuiten hebben die niet weet dat ze er een is. | true peak -0.3 dBFS | gerepareerd (-2.8 dB) |
| middel | `lines/hilbrand/dat_staat_er_ook_tussen_haakjes__1f1bd84b.mp3` | Hilbrand | Dat staat er ook. Tussen haakjes: de regelaar achter de spits, Tammo. | true peak 0.1 dBFS | gerepareerd (-2.1 dB) |
| middel | `lines/hilbrand/ik_schrijf_een_goede_avond_zonde_ebff69d5.mp3` | Hilbrand | Ik schrijf: een goede avond. Zonder drama. | grondtoon 105 Hz tegen 205 Hz voor deze figuur (-11.6 halve tonen) | luisteren |
| middel | `lines/hilbrand/je_staat_op_links_dat_zeg_ik_all_fe5a7cf8.mp3` | Hilbrand | Je staat op links. Dat zeg ik alleen, ik schrijf het pas na afloop. | true peak 0.2 dBFS | gerepareerd (-3.9 dB) |
| middel | `lines/hoofdagent_wolthuis/dat_is_geen_reden_om_het_op_te_s_b44983e7.mp3` | Hoofdagent Wolthuis | Dat is geen reden om het op te schrijven. | true peak -0.8 dBFS | gerepareerd (-0.9 dB) |
| middel | `lines/jelle_terpstra/volgende_formulier_veertien_b_431aa352.mp3` | Jelle Terpstra | Volgende. Formulier veertien-B? | grondtoon 267 Hz tegen 167 Hz voor deze figuur (8.1 halve tonen) | luisteren |
| middel | `lines/jelle_terpstra/zes_weken_dat_is_de_regel_ik_heb_e6b51385.mp3` | Jelle Terpstra | Zes weken. Dat is de regel. Ik heb hem niet bedacht. | true peak 0.9 dBFS | gerepareerd (-2.4 dB) |
| middel | `lines/joost_ensing/dan_sta_ik_er_straks_wil_iemand__04b9c72f.mp3` | Joost Ensing | Dan sta ik er straks. Wil iemand een koekje? | loudness -22.3 LUFS (doel -18) | gerepareerd (+1.4 dB) |
| middel | `lines/joost_ensing/hij_kiest_u_dat_wordt_een_aantek_5e17b65d.mp3` | Joost Ensing | Hij kiest u. Dat wordt een aantekening. Sorry, sorry. | loudness -22.2 LUFS (doel -18) | gerepareerd (+2.4 dB) |
| middel | `lines/joost_ensing/sorry_sorry_5440a3ad.mp3` | Joost Ensing | Sorry, sorry! | grondtoon 296 Hz tegen 167 Hz voor deze figuur (10.0 halve tonen) | luisteren |
| middel | `lines/jurylid/elk_onderdeel_krijgt_een_cijfer__37233819.mp3` | Jurylid | Elk onderdeel krijgt een cijfer van een tot tien. Het gemiddelde beslist. | true peak -0.9 dBFS | gerepareerd (-3.1 dB) |
| middel | `lines/jurylid/zeker_een_goede_eierbal_heeft_ee_8b098236.mp3` | Jurylid | Zeker. Een goede eierbal heeft een glimlach nodig. | true peak 0.1 dBFS | gerepareerd (-1.6 dB) |
| middel | `lines/kapitein_klaas/nee_die_is_voor_de_kapitein_f175480c.mp3` | Kapitein Klaas | Nee. Die is voor de kapitein. | loudness -22.9 LUFS (doel -18) | gerepareerd (+2.1 dB) |
| middel | `lines/kapitein_klaas/nee_die_is_voor_de_kapitein_f175480c.mp3` | Kapitein Klaas | Nee. Die is voor de kapitein. | grondtoon 242 Hz tegen 118 Hz voor deze figuur (12.5 halve tonen) | luisteren |
| middel | `lines/koos_zijlema/over_vis_zeg_ik_alles_over_de_re_52cf493d.mp3` | Koos Zijlema | Over vis zeg ik alles. Over de rest niks. | loudness -22.1 LUFS (doel -18) | gerepareerd (+1.2 dB) |
| middel | `lines/marten/ik_zag_het_niet_dus_het_is_een_g_38ffe192.mp3` | Marten | Ik zag het niet. Dus het is een goal. | grondtoon 86 Hz tegen 148 Hz voor deze figuur (-9.4 halve tonen) | luisteren |
| middel | `lines/meneer_veldkamp/mijn_duif_is_weer_te_laat_ze_maa_b3280e10.mp3` | Meneer Veldkamp | Mijn duif is weer te laat. Ze maakt een ronde door Paddepoel en komt altijd langs dezelfde | true peak -0.8 dBFS | gerepareerd (-2.1 dB) |
| middel | `lines/menno/dan_mis_ik_hem_een_jaar_lang_daa_e7f9f6f3.mp3` | Menno | Dan mis ik hem. Een jaar lang. Daarna komt er een nieuwe. | loudness -13.9 LUFS (doel -18) | gerepareerd (-4.1 dB) |
| middel | `lines/mevrouw_boelens/heeft_er_nu_ook_een_ik_ben_onpar_42f73dec.mp3` | Mevrouw Boelens | Heeft er nu ook een. Ik ben onpartijdig. Ik hang jullie links, want links wordt gelezen. | true peak -0.7 dBFS | gerepareerd (-1.7 dB) |
| middel | `lines/mevrouw_boelens/mijn_collega_is_ziek_er_staat_ee_848f3fa2.mp3` | Mevrouw Boelens | Mijn collega is ziek. Er staat een rij. Rekenen kunnen jullie toch? | true peak -0.3 dBFS | gerepareerd (-1.3 dB) |
| middel | `lines/mevrouw_boelens/sinds_vanochtend_met_stempel_ik__8ab814d6.mp3` | Mevrouw Boelens | Sinds vanochtend. Met stempel. Ik respecteer een stempel. | true peak 2.6 dBFS | gerepareerd (-4.1 dB) |
| middel | `lines/mevrouw_boelens/tammo_tessa_het_studieloket_heef_8851cff8.mp3` | Mevrouw Boelens | Tammo, Tessa. Het studieloket heeft een gat in de balie. | true peak -0.8 dBFS | gerepareerd (-2.7 dB) |
| middel | `lines/mevrouw_boelens/zonder_stempel_hangt_het_niet_da_c29e1618.mp3` | Mevrouw Boelens | Zonder stempel hangt het niet. Dat is geen regel. Dat is orde. | true peak -0.5 dBFS | gerepareerd (-1 dB) |
| middel | `lines/mintje/ik_ben_koningin_geweest_in_1962__1ccb90be.mp3` | Mintje | Ik ben koningin geweest in 1962. Dat blijft. Ik wil dat het feest bij jullie is. | true peak -0.6 dBFS | gerepareerd (-2.9 dB) |
| middel | `lines/oom_hindrik/het_is_een_bel_maar_hij_hoort_bi_454db679.mp3` | Oom Hindrik | Het is een bel. Maar hij hoort bij het erf. | loudness -25.7 LUFS (doel -18) | gerepareerd (+4.8 dB) |
| middel | `lines/oom_hindrik/hij_hing_aan_de_beste_koe_van_ze_107e7adf.mp3` | Oom Hindrik | Hij hing aan de beste koe van Zeldenrust. Vijftien jaar. Ze heette Greet. | loudness -22.2 LUFS (doel -18) | gerepareerd (+2.1 dB) |
| middel | `lines/rikus/het_water_komt_weer_het_komt_alt_abd44221.mp3` | Rikus | Het water komt weer. Het komt altijd weer. Slaap lekker, Grunn. | loudness -23.1 LUFS (doel -18) | gerepareerd (-4.1 dB) |
| middel | `lines/rikus/het_water_komt_weer_het_komt_alt_abd44221.mp3` | Rikus | Het water komt weer. Het komt altijd weer. Slaap lekker, Grunn. | true peak 2.6 dBFS | gerepareerd (-4.1 dB) |
| middel | `lines/sander_poelman/dat_noem_ik_klantvriendelijk_8b02cc53.mp3` | Sander Poelman | Dat noem ik klantvriendelijk. | te kort voor de tekst: 28.3 tekens/s (1.8x de mediaan), mogelijk afgekapt of woorden overgeslagen | heropname/luisteren |
| middel | `lines/sander_poelman/ik_had_verwacht_dat_het_erger_zo_23ed02a1.mp3` | Sander Poelman | Ik had verwacht dat het erger zou gaan. | te kort voor de tekst: 30.1 tekens/s (1.9x de mediaan), mogelijk afgekapt of woorden overgeslagen | heropname/luisteren |
| middel | `lines/schipper_lammert/dan_wachten_we_een_goede_schippe_1c66ef76.mp3` | Schipper Lammert | Dan wachten we. Een goede schipper kan wachten. | grondtoon 81 Hz tegen 133 Hz voor deze figuur (-8.7 halve tonen) | luisteren |
| middel | `lines/sjabbe/er_haalt_altijd_iemand_iets_dat__31a37572.mp3` | Sjabbe | Er haalt altijd iemand iets. Dat is mijn vak. | loudness -22.1 LUFS (doel -18) | gerepareerd (+2.1 dB) |
| middel | `lines/sjabbe/ik_kijk_naar_iedereen_jullie_sta_3889b740.mp3` | Sjabbe | Ik kijk naar iedereen. Jullie staan het dichtstbij. | loudness -23.3 LUFS (doel -18) | gerepareerd (+3.9 dB) |
| middel | `lines/sjabbe/wat_de_klant_geeft_rij_rustig_de_eb24ee56.mp3` | Sjabbe | Wat de klant geeft. Rij rustig, de bak staat niet vast. | loudness -22.9 LUFS (doel -18) | gerepareerd (+2.4 dB) |
| middel | `lines/Tammo_1fb66bf9.mp3` | Tammo | Boven de stad is het stil. | true peak 0.0 dBFS | gerepareerd (-2.7 dB) |
| middel | `lines/Tammo_242af304.mp3` | Tammo | Breder dan de weg. Dat is de bedoeling. | true peak -0.9 dBFS | gerepareerd (-0.6 dB) |
| middel | `lines/Tammo_41c374ce.mp3` | Tammo | Hij staat er altijd net niet. | loudness -24.7 LUFS (doel -18) | gerepareerd (+6.5 dB) |
| middel | `lines/tammo/dan_nemen_we_toch_op_5f7e8fd6.mp3` | Tammo | Dan nemen we toch op. | grondtoon 82 Hz tegen 138 Hz voor deze figuur (-8.9 halve tonen) | luisteren |
| middel | `lines/tammo/dat_is_een_wiskundig_probleem_9081b388.mp3` | Tammo | Dat is een wiskundig probleem. | grondtoon 86 Hz tegen 138 Hz voor deze figuur (-8.2 halve tonen) | luisteren |
| middel | `lines/tammo/de_vismarkt_is_achter_u_befb73c9.mp3` | Tammo | De Vismarkt is achter u. | loudness -24.2 LUFS (doel -18) | gerepareerd (+3.9 dB) |
| middel | `lines/tammo/ee_n_koekje_43345228.mp3` | Tammo | Eén koekje? | grondtoon 267 Hz tegen 138 Hz voor deze figuur (11.4 halve tonen) | luisteren |
| middel | `lines/tammo/een_maaier_met_een_naam_d2523b71.mp3` | Tammo | Een maaier met een naam. | true peak -0.9 dBFS | gerepareerd (-0.8 dB) |
| middel | `lines/tammo/en_samen_acb8d612.mp3` | Tammo | En samen? | grondtoon 320 Hz tegen 138 Hz voor deze figuur (14.6 halve tonen) | luisteren |
| middel | `lines/tammo/hij_rijdt_nauwelijks_en_hij_is_v_7dcef214.mp3` | Tammo | Hij rijdt nauwelijks. En hij is van mij. | loudness -22.1 LUFS (doel -18) | gerepareerd (+4.1 dB) |
| middel | `lines/tammo/ik_blijf_nog_even_2d24dd5b.mp3` | Tammo | Ik blijf nog even. | loudness -24.9 LUFS (doel -18) | gerepareerd (+6.1 dB) |
| middel | `lines/tammo/moet_dat_met_een_megafoon_0bc30ffc.mp3` | Tammo | Moet dat met een megafoon? | grondtoon 242 Hz tegen 138 Hz voor deze figuur (9.8 halve tonen) | luisteren |
| middel | `lines/tammo/veel_bieten_327a8db7.mp3` | Tammo | Veel bieten? | grondtoon 250 Hz tegen 138 Hz voor deze figuur (10.3 halve tonen) | luisteren |
| middel | `lines/tammo/vis_per_fiets_cf782300.mp3` | Tammo | Vis per fiets? | loudness -23.3 LUFS (doel -18) | gerepareerd (+5.3 dB) |
| middel | `lines/tammo/wanneer_vaart_de_boot_9d36c1bc.mp3` | Tammo | Wanneer vaart de boot? | grondtoon 235 Hz tegen 138 Hz voor deze figuur (9.2 halve tonen) | luisteren |
| middel | `lines/tammo/wat_is_mijn_werk_62527a8a.mp3` | Tammo | Wat is mijn werk? | true peak -0.7 dBFS | gerepareerd (-2.8 dB) |
| middel | `lines/tammo/water_jassen_een_plek_voor_u_a327ca5c.mp3` | Tammo | Water. Jassen. Een plek voor u. | loudness -22.8 LUFS (doel -18) | gerepareerd (+1.3 dB) |
| middel | `lines/tammo/wie_koopt_de_standplaatsen_214a15df.mp3` | Tammo | Wie koopt de standplaatsen? | grondtoon 258 Hz tegen 138 Hz voor deze figuur (10.8 halve tonen) | luisteren |
| middel | `lines/wiebe_hazenberg/dat_is_een_bewuste_keuze_mijn_he_d248d816.mp3` | Wiebe Hazenberg | Dat is een bewuste keuze. Mijn heup is het er niet mee eens. | loudness -13.8 LUFS (doel -18) | gerepareerd (-4.2 dB) |
| middel | `lines/wiebe_hazenberg/dat_is_een_bewuste_keuze_mijn_he_d248d816.mp3` | Wiebe Hazenberg | Dat is een bewuste keuze. Mijn heup is het er niet mee eens. | true peak 0.0 dBFS | gerepareerd (-4.2 dB) |
| middel | `lines/wiebe_hazenberg/dat_is_een_gewoonte_geen_schreeu_790b4a54.mp3` | Wiebe Hazenberg | Dat is een gewoonte, geen schreeuwen. Hier. Probeer jij hem eens. | true peak 0.1 dBFS | gerepareerd (-3.7 dB) |
| middel | `lines/wiebe_hazenberg/de_steiger_is_nat_niemand_loopt__ed02ea9a.mp3` | Wiebe Hazenberg | De steiger is nat. Niemand loopt hier met haast. Ik loop hier nooit met haast. | loudness -13.3 LUFS (doel -18) | gerepareerd (-4.7 dB) |
| middel | `lines/wiebe_hazenberg/de_steiger_is_nat_niemand_loopt__ed02ea9a.mp3` | Wiebe Hazenberg | De steiger is nat. Niemand loopt hier met haast. Ik loop hier nooit met haast. | true peak 1.7 dBFS | gerepareerd (-4.7 dB) |
| middel | `lines/wiebe_hazenberg/een_schipper_aan_de_wal_is_een_b_56d0fc9c.mp3` | Wiebe Hazenberg | Een schipper aan de wal is een boei die kan praten. | true peak -0.9 dBFS | gerepareerd (-3.7 dB) |
| middel | `lines/wiebe_hazenberg/een_stem_zonder_megafoon_is_een__187408e6.mp3` | Wiebe Hazenberg | Een stem zonder megafoon is een mening. Met megafoon is het dienstverlening. | true peak -0.7 dBFS | gerepareerd (-2.4 dB) |
| middel | `lines/wiebe_hazenberg/je_moet_de_brug_laag_nemen_en_la_4115a4b3.mp3` | Wiebe Hazenberg | Je moet de brug laag nemen. En lachen. | loudness -13.1 LUFS (doel -18) | gerepareerd (-4.9 dB) |
| middel | `lines/wiebe_hazenberg/je_moet_de_brug_laag_nemen_en_la_4115a4b3.mp3` | Wiebe Hazenberg | Je moet de brug laag nemen. En lachen. | true peak -0.2 dBFS | gerepareerd (-4.9 dB) |
| middel | `lines/wiebe_hazenberg/niks_aan_de_hand_niemand_kijkt_4f40e41f.mp3` | Wiebe Hazenberg | Niks aan de hand! Niemand kijkt! | loudness -11.0 LUFS (doel -18) | gerepareerd (-7 dB) |
| middel | `lines/wiebe_hazenberg/niks_aan_de_hand_niemand_kijkt_4f40e41f.mp3` | Wiebe Hazenberg | Niks aan de hand! Niemand kijkt! | true peak 2.3 dBFS | gerepareerd (-7 dB) |
| middel | `lines/wiebe_hazenberg/niks_aan_de_hand_niemand_kijkt_4f40e41f.mp3` | Wiebe Hazenberg | Niks aan de hand! Niemand kijkt! | grondtoon 250 Hz tegen 145 Hz voor deze figuur (9.4 halve tonen) | luisteren |
| middel | `lines/wiebe_hazenberg/toeristen_willen_een_schipper_di_cd5cc76e.mp3` | Wiebe Hazenberg | Toeristen willen een schipper die lacht. Ook bij een brug. | loudness -13.1 LUFS (doel -18) | gerepareerd (-4.9 dB) |
| middel | `lines/wiebe_hazenberg/toeristen_willen_een_schipper_di_cd5cc76e.mp3` | Wiebe Hazenberg | Toeristen willen een schipper die lacht. Ook bij een brug. | true peak 1.4 dBFS | gerepareerd (-4.9 dB) |
| middel | `lines/wiebe_hazenberg/van_mij_ik_had_hem_in_mijn_zak_eb1dd854.mp3` | Wiebe Hazenberg | Van mij. Ik had hem in mijn zak. | loudness -12.4 LUFS (doel -18) | gerepareerd (-5.6 dB) |
| middel | `lines/wiebe_hazenberg/van_mij_ik_had_hem_in_mijn_zak_eb1dd854.mp3` | Wiebe Hazenberg | Van mij. Ik had hem in mijn zak. | true peak -0.7 dBFS | gerepareerd (-5.6 dB) |
| middel | `lines/wiebe_hazenberg/van_mij_ik_had_hem_in_mijn_zak_eb1dd854.mp3` | Wiebe Hazenberg | Van mij. Ik had hem in mijn zak. | grondtoon 258 Hz tegen 145 Hz voor deze figuur (9.9 halve tonen) | luisteren |
| middel | `lines/wijkagent_bolhuis/dit_is_de_grote_markt_bc5167e9.mp3` | Wijkagent Bolhuis | Dit is de Grote Markt. | true peak -0.2 dBFS | gerepareerd (-1.3 dB) |
| middel | `lines/wijkagent_bolhuis/het_is_rustig_geweest_ik_heb_nik_61cf298f.mp3` | Wijkagent Bolhuis | Het is rustig geweest. Ik heb niks gezien. | loudness -13.5 LUFS (doel -18) | gerepareerd (-4.5 dB) |
| middel | `lines/wijkagent_bolhuis/het_is_rustig_geweest_ik_heb_nik_61cf298f.mp3` | Wijkagent Bolhuis | Het is rustig geweest. Ik heb niks gezien. | true peak -0.5 dBFS | gerepareerd (-4.5 dB) |
| middel | `lines/wijkagent_bolhuis/moi_bolhuis_wijkagent_van_paddep_531b12ac.mp3` | Wijkagent Bolhuis | Moi. Bolhuis, wijkagent van Paddepoel. Ik zoek twee Stadjers in het zwart. | true peak -0.9 dBFS | gerepareerd (-1.4 dB) |
| middel | `radio/radio/nieuws/nw_jong_011.mp3` | Nieuwslezeres Maaike | Sport! VV Paddepoel won met vier drie. De spits maakte twee goals en een grote, rare spron | true peak -0.6 dBFS | gerepareerd (-2.4 dB) |
| middel | `radio/radio/nieuws/nw_jong_021.mp3` | Nieuwslezeres Maaike | Het weer. Zon, zon en nog meer zon. Vijfentwintig graden, een lichte bries en een lucht zo | true peak 0.0 dBFS | gerepareerd (-2.3 dB) |
| middel | `radio/radio/nieuws/nw_jong_026.mp3` | Nieuwslezeres Maaike | Er staat een zacht briesje, precies genoeg om je haar goed te laten zitten en je ijsje nie | true peak -0.9 dBFS | gerepareerd (-3.2 dB) |
| middel | `radio/radio/nieuws/nw_jong_031.mp3` | Nieuwslezeres Maaike | Verkeer. Op de Ringweg staat een lange rij bij de afrit Hereweg. Zet de muziek harder, dan | true peak -0.9 dBFS | gerepareerd (-3.8 dB) |
| middel | `radio/radio/nieuws/nw_jong_038.mp3` | Nieuwslezeres Maaike | De snelweg richting Zuidhorn is gelukkig rustig. Zet je auto op cruise control, en je play | true peak 0.3 dBFS | gerepareerd (-2.5 dB) |
| middel | `radio/radio/nieuws/nw_jong_050.mp3` | Nieuwslezeres Maaike | Aan de kust bij Lauwersoog ligt een zeehond die zich laat fotograferen. Hij heeft al dried | true peak -0.9 dBFS | gerepareerd (-3.3 dB) |
| middel | `radio/radio/nieuws/nw_jong_053.mp3` | Nieuwslezeres Maaike | In Brazilië is een carnavalsoptocht gehouden met tweeduizend trommelaars. Je hoort het tot | true peak -0.4 dBFS | gerepareerd (-2 dB) |
| middel | `radio/radio/nieuws/nw_land_057.mp3` | Omroeper Hayo Prins | Op een eiland in de Stille Oceaan is een nieuwe koe geboren. De dorpelingen vieren het met | true peak -0.9 dBFS | gerepareerd (-0.6 dB) |
| middel | `radio/radio/nieuws/nw_land_059.mp3` | Omroeper Hayo Prins | Een zeilschip uit Portugal stak de oceaan over zonder GPS. De kapitein zei dat hij de ster | true peak -0.9 dBFS | gerepareerd (-0.8 dB) |
| middel | `radio/radio/nieuws/nw_nacht_027.mp3` | Nieuwslezeres Maaike | Het blijft vannacht droog. De regen heeft een afspraak elders, we wensen hem een prettige  | true peak 1.6 dBFS | gerepareerd (-3.1 dB) |
| middel | `radio/radio/nieuws/nw_nacht_030.mp3` | Nieuwslezeres Maaike | Het is zo warm dat de nacht even zijn jas uitdoet. Hij hangt hem over de Martinitoren, tot | true peak 1.0 dBFS | gerepareerd (-2.5 dB) |
| middel | `radio/radio/nieuws/nw_nacht_057.mp3` | Nieuwslezeres Maaike | Een bakker in Wenen heeft een nachttaart gebakken van honderd lagen. De eerste laag was al | true peak -0.6 dBFS | gerepareerd (-0.9 dB) |
| middel | `radio/radio/nieuws/nw_nacht_058.mp3` | Nieuwslezeres Maaike | Een slaperige koerier in Lissabon heeft een brief bezorgd die al dertig jaar onderweg was. | true peak 1.0 dBFS | gerepareerd (-2.5 dB) |
| middel | `radio/radio/nieuws/nw_stad_032.mp3` | Omroeper Hayo Prins | Op de Ringweg staat een slakkengang bij de afrit Hereweg. De oorzaak is een tractor die gr | true peak -0.8 dBFS | gerepareerd (-1.5 dB) |
| middel | `radio/radio/nieuws/nw_stad_054.mp3` | Omroeper Hayo Prins | In Spanje is de siësta met een uur verlengd. Wie nu wakker is, is te vroeg. | true peak -0.5 dBFS | gerepareerd (-1 dB) |
| middel | `radio/radio/nieuws/nw_zwaar_018.mp3` | Omroeper Hayo Prins | De motorcrosswedstrijd bij Eelde is begonnen. De modder is er niet, het stof des te meer,  | true peak 0.6 dBFS | gerepareerd (-2.1 dB) |
| middel | `radio/radio/nieuws/nw_zwaar_039.mp3` | Omroeper Hayo Prins | Bij Lauwersoog zijn de wegen leeg. De wind slaat zacht tegen de auto's, een gitaarstem in  | true peak -0.6 dBFS | gerepareerd (-1.3 dB) |
| middel | `radio/radio/nieuws/nw_zwaar_040.mp3` | Omroeper Hayo Prins | Er is een file bij de afslag Paddepoel. De muziek staat hard, dus de wachttijd lijkt korte | true peak -0.6 dBFS | gerepareerd (-0.9 dB) |
| middel | `radio/radio/reclame/sp_001.mp3` | Reclamestem Zonnetje | Honger in Paddepoel? Hap & Rap brengt het warm aan de deur. Hap, rap, klaar. En de fatbike | true peak -0.7 dBFS | gerepareerd (-0.8 dB) |
| middel | `radio/radio/reclame/sp_006.mp3` | Reclamestem Bas | Pakkie Nou haalt uw pakje op in Helpman. En brengt het naar wie het wil, en soms ook naar  | true peak -0.9 dBFS | gerepareerd (-0.6 dB) |
| middel | `radio/radio/reclame/sp_021.mp3` | Reclamestem Zonnetje | Trap & Toeter in Stad: fietsen, bakfietsen, e-steps en brommers. Het Noorderplantsoen wach | true peak -0.6 dBFS | gerepareerd (-2.2 dB) |
| middel | `radio/radio/reclame/sp_030.mp3` | Reclamestem Bas | Stad vanaf het water! Bootje Huren verhuurt alles wat drijft en een paar dingen die dat no | true peak 0.3 dBFS | gerepareerd (-2.2 dB) |
| middel | `radio/radio/reclame/sp_044.mp3` | Reclamestem Bas | De Zachte Band in Stad: een zachte band is geen schande. Kom langs, een pomp en een praatj | loudness -23.4 LUFS (doel -18) | gerepareerd (+2 dB) |
| middel | `radio/radio/reclame/sp_048.mp3` | Reclamestem Bas | Nait Duur in Stad. Voor wie laat thuis komt en iets te eten zoekt. Eén ding is zeker: het  | true peak -0.8 dBFS | gerepareerd (-0.7 dB) |
| middel | `test/test_tessa_1.mp3` | Tessa | OpenRouter werkt! | loudness -12.8 LUFS (doel -18) | te kort voor reparatie of binnen grens |
| laag | `atc/atc/atc_ballonjacht_start_4.mp3` | Verkeersleider Wessel | Groningen Toren aan de heli: ballon op lage hoogte voor je. Vlieg er voorzichtig naartoe. | loudness -20.8 LUFS (doel -18) | gerepareerd (+1.9 dB) |
| laag | `atc/atc/atc_eelde_afronden_1.mp3` | Verkeersleider Wessel | Gas terug, Kist Kees. Neus iets op. Rustig. Rustig. | loudness -22.0 LUFS (doel -18) | gerepareerd (+4 dB) |
| laag | `atc/atc/atc_eelde_afronden_3.mp3` | Verkeersleider Wessel | Kist Kees, bijna. Neus op, gas dicht, en laat de baan het werk doen. | loudness -21.6 LUFS (doel -18) | gerepareerd (+1.9 dB) |
| laag | `atc/atc/atc_eelde_geland_1.mp3` | Verkeersleider Wessel | Welkom terug, Kist Kees. Verlaat de baan links en rij naar het platform. | loudness -20.7 LUFS (doel -18) | gerepareerd (+1.9 dB) |
| laag | `atc/atc/atc_eelde_geland_2.mp3` | Verkeersleider Wessel | Mooie landing, Kist Kees. Verlaat de baan links, de koffie staat klaar. | loudness -21.1 LUFS (doel -18) | gerepareerd (+2.7 dB) |
| laag | `atc/atc/atc_eelde_geland_3.mp3` | Verkeersleider Wessel | Kist Kees, goed geland. Baan links verlaten, en nog een mooie dag in Groningen. | loudness -20.6 LUFS (doel -18) | gerepareerd (+2.6 dB) |
| laag | `atc/atc/atc_eelde_heli_geland_2.mp3` | Verkeersleider Wessel | Heli op het platform. Rotor uit wanneer je klaar bent, en bedankt voor het vliegen. | loudness -21.5 LUFS (doel -18) | gerepareerd (+2.2 dB) |
| laag | `atc/atc/atc_eelde_klaar_4.mp3` | Verkeersleider Wessel | Kist Kees, Groningen Toren. Rij rustig naar de baan en houd de neus recht. Koffie staat kl | loudness -20.6 LUFS (doel -18) | gerepareerd (+0.9 dB) |
| laag | `atc/atc/atc_eelde_landing_3.mp3` | Verkeersleider Wessel | Baan vrij, Kist Kees. Lijn uit, snelheid eraf, wielen naar de baan. | loudness -21.7 LUFS (doel -18) | gerepareerd (+3.2 dB) |
| laag | `atc/atc/atc_neerwold_geland_1.mp3` | Verkeersleidster Marit | Geland op Neerwold. Niemand om je uit te zwaaien, behalve een koe. | loudness -14.5 LUFS (doel -18) | gerepareerd (-3.5 dB) |
| laag | `atc/atc/atc_nood_stall_1.mp3` | Verkeersleider Wessel | Overtrek! Neus omlaag en geef gas! | grondtoon 178 Hz tegen 123 Hz voor deze figuur (6.4 halve tonen) | luisteren |
| laag | `atc/atc/atc_nood_stall_4.mp3` | Verkeersleider Wessel | Snelheid! Je stalt. Duw de neus naar beneden. | grondtoon 170 Hz tegen 123 Hz voor deze figuur (5.6 halve tonen) | luisteren |
| laag | `atc/atc/atc_nood_storm_1.mp3` | Verkeersleidster Marit | Waarschuwing, onweer vlakbij. Vlieg weg van de wolken en land zo snel mogelijk. | loudness -14.4 LUFS (doel -18) | gerepareerd (-3.6 dB) |
| laag | `atc/atc/atc_nood_te_laag_1.mp3` | Verkeersleider Wessel | Te laag! Trek op! | grondtoon 174 Hz tegen 123 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `atc/atc/atc_nood_te_laag_2.mp3` | Verkeersleider Wessel | Hoogte, hoogte! Trek omhoog, nu! | grondtoon 190 Hz tegen 123 Hz voor deze figuur (7.6 halve tonen) | luisteren |
| laag | `atc/atc/atc_nood_te_laag_4.mp3` | Verkeersleider Wessel | Waarschuwing grond: te laag. Klim direct. | grondtoon 167 Hz tegen 123 Hz voor deze figuur (5.2 halve tonen) | luisteren |
| laag | `dayroutine/Anita_0a75a68a.mp3` | Anita | Pas, sleutels, telefoon. Zeg ze hardop. | grondtoon 145 Hz tegen 195 Hz voor deze figuur (-5.1 halve tonen) | luisteren |
| laag | `dayroutine/Anita_5ab74149.mp3` | Anita | Koffie staat op het fornuis. Niet aanraken, ik ben nog niet wakker. | loudness -20.9 LUFS (doel -18) | gerepareerd (+0.8 dB) |
| laag | `dayroutine/Anita_832edf6d.mp3` | Anita | Hoor je de laatste trein? Dat is half elf. | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `dayroutine/Anita_8674fca6.mp3` | Anita | Waarom? | grondtoon 276 Hz tegen 195 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `dayroutine/Beppe_40abeb3c.mp3` | Beppe | Tijd. En een beetje selderij. | loudness -21.5 LUFS (doel -18) | gerepareerd (+2.6 dB) |
| laag | `dayroutine/Beppe_829e17ca.mp3` | Beppe | Dat is dat ik het nooit opschrijf. | loudness -21.5 LUFS (doel -18) | gerepareerd (+3.5 dB) |
| laag | `dayroutine/Beppe_b7a24a1a.mp3` | Beppe | Roeren, jong. Niet kijken, roeren. | loudness -21.7 LUFS (doel -18) | gerepareerd (+3.2 dB) |
| laag | `dayroutine/Chauffeur_Dries_Oltmans_be834494.mp3` | Chauffeur Dries Oltmans | Mijn koffiekan staat nog bij de halte. Brengen? Liefst vóór de laatste bus. | grondtoon 211 Hz tegen 148 Hz voor deze figuur (6.1 halve tonen) | luisteren |
| laag | `dayroutine/Duivenmelker_Bert_0c85e193.mp3` | Duivenmelker Bert | Niet bukken met je hoofd omhoog. Hij laat zich niet vangen door haast. | grondtoon 163 Hz tegen 118 Hz voor deze figuur (5.7 halve tonen) | luisteren |
| laag | `dayroutine/Duivenmelker_Bert_29aa38e8.mp3` | Duivenmelker Bert | Er is er één vandaag niet teruggekomen. Hij had een afspraak, zeg ik. | loudness -21.1 LUFS (doel -18) | gerepareerd (+1.8 dB) |
| laag | `dayroutine/Duivenmelker_Bert_b3ced759.mp3` | Duivenmelker Bert | Dat vertelt hij mij niet. Dat vertelt hij alleen de wind. | loudness -20.8 LUFS (doel -18) | gerepareerd (+2.8 dB) |
| laag | `dayroutine/Duivenmelker_Bert_b67e4f85.mp3` | Duivenmelker Bert | Omdat ze daar zijn, jongen. | grondtoon 160 Hz tegen 118 Hz voor deze figuur (5.3 halve tonen) | luisteren |
| laag | `dayroutine/Meneer_Veldkamp_e41ea188.mp3` | Meneer Veldkamp | Kun je een zakje graan van de kiosk naar mijn galerij brengen? Mijn knie zegt nee. | grondtoon 182 Hz tegen 131 Hz voor deze figuur (5.7 halve tonen) | luisteren |
| laag | `dayroutine/Meneer_Veldkamp_fe01cdba.mp3` | Meneer Veldkamp | Opa, waarom kijkt Bert altijd omhoog? | loudness -20.6 LUFS (doel -18) | gerepareerd (+2.3 dB) |
| laag | `dayroutine/Meneer_Veldkamp_fe01cdba.mp3` | Meneer Veldkamp | Opa, waarom kijkt Bert altijd omhoog? | grondtoon 178 Hz tegen 131 Hz voor deze figuur (5.3 halve tonen) | luisteren |
| laag | `dayroutine/Mevrouw_Wassink_51b67c9c.mp3` | Mevrouw Wassink | Niet de kan. De koffie. | loudness -15.4 LUFS (doel -18) | gerepareerd (-2.6 dB) |
| laag | `dayroutine/Oma_Trijntje_354f0f2f.mp3` | Oma Trijntje | Kind, je loopt te snel. De stad loopt weg als je rent. | loudness -15.0 LUFS (doel -18) | gerepareerd (-3 dB) |
| laag | `dayroutine/Rikus_1f85f3c0.mp3` | Rikus | Neem je fiets mee. Houd je frikandel vast. | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `dayroutine/Rikus_1f85f3c0.mp3` | Rikus | Neem je fiets mee. Houd je frikandel vast. | grondtoon 200 Hz tegen 131 Hz voor deze figuur (7.3 halve tonen) | luisteren |
| laag | `dayroutine/Rikus_60e8c578.mp3` | Rikus | Het weer in Grunn: zon, een beetje wind en een meeuw met plannen. | grondtoon 186 Hz tegen 131 Hz voor deze figuur (6.1 halve tonen) | luisteren |
| laag | `dayroutine/Sjoerd_c263e898.mp3` | Sjoerd | Je ziet me wel. Ik ben degene die wijst. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `dayroutine/Sjoerd_c263e898.mp3` | Sjoerd | Je ziet me wel. Ik ben degene die wijst. | grondtoon 174 Hz tegen 127 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `dayroutine/Tammo_240e038d.mp3` | Tammo | Dat is een slecht plan. | grondtoon 94 Hz tegen 138 Hz voor deze figuur (-6.6 halve tonen) | luisteren |
| laag | `dayroutine/Tammo_4f2e3dc9.mp3` | Tammo | Het is meer geworden. | grondtoon 186 Hz tegen 138 Hz voor deze figuur (5.2 halve tonen) | luisteren |
| laag | `dayroutine/Tammo_5c37eab9.mp3` | Tammo | Waar is die foto van de Kiezelweek? Met die pen. | loudness -21.0 LUFS (doel -18) | gerepareerd (+3 dB) |
| laag | `dayroutine/Tammo_66e07c8d.mp3` | Tammo | Dan is het een mooie herinnering. | grondtoon 96 Hz tegen 138 Hz voor deze figuur (-6.2 halve tonen) | luisteren |
| laag | `dayroutine/Tammo_832485da.mp3` | Tammo | Je weet altijd waar het ligt. | loudness -21.3 LUFS (doel -18) | gerepareerd (+3.3 dB) |
| laag | `dayroutine/Tammo_87c1631d.mp3` | Tammo | Het is altijd zomer. | loudness -21.8 LUFS (doel -18) | gerepareerd (+2.8 dB) |
| laag | `dayroutine/Tammo_a478f2c3.mp3` | Tammo | Er ligt nog een ei van Geesje op het aanrecht. Een heel ei, zonder barst. | loudness -21.7 LUFS (doel -18) | gerepareerd (+2.5 dB) |
| laag | `dayroutine/Tammo_a478f2c3.mp3` | Tammo | Er ligt nog een ei van Geesje op het aanrecht. Een heel ei, zonder barst. | grondtoon 103 Hz tegen 138 Hz voor deze figuur (-5.1 halve tonen) | luisteren |
| laag | `dayroutine/Tammo_ac03719c.mp3` | Tammo | Dan onthoud ik het. | grondtoon 87 Hz tegen 138 Hz voor deze figuur (-8.0 halve tonen) | luisteren |
| laag | `dayroutine/Tammo_da09afe8.mp3` | Tammo | Pas, sleutels, telefoon. | loudness -20.6 LUFS (doel -18) | gerepareerd (+0.5 dB) |
| laag | `lines/albert_teuben/de_kantine_heeft_geen_keuken_de__632a5063.mp3` | Albert Teuben | De kantine heeft geen keuken. De club heeft honger. | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `lines/albert_teuben/heel_warffum_is_er_ook_de_bakker_531f87fe.mp3` | Albert Teuben | Heel Warffum is er. Ook de bakker. | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `lines/albert_teuben/het_klopt_nooit_dat_is_een_beetj_9c174a0e.mp3` | Albert Teuben | Het klopt nooit. Dat is een beetje de lol. | loudness -14.0 LUFS (doel -18) | gerepareerd (-4 dB) |
| laag | `lines/albert_teuben/het_klopt_nooit_dat_is_een_beetj_9c174a0e.mp3` | Albert Teuben | Het klopt nooit. Dat is een beetje de lol. | grondtoon 200 Hz tegen 140 Hz voor deze figuur (6.1 halve tonen) | luisteren |
| laag | `lines/Anita_20b9e4ba.mp3` | Anita | Kiezelweek. Ze zijn nieuw hier. | loudness -14.3 LUFS (doel -18) | gerepareerd (-3.7 dB) |
| laag | `lines/Anita_2a8ea943.mp3` | Anita | Zonder die Eierbal geen snackwagen. | loudness -21.7 LUFS (doel -18) | gerepareerd (+2.6 dB) |
| laag | `lines/Anita_5b8e5ef9.mp3` | Anita | Heb je een pen? | grondtoon 286 Hz tegen 195 Hz voor deze figuur (6.6 halve tonen) | luisteren |
| laag | `lines/Anita_5f429a35.mp3` | Anita | Ik riep hem. | grondtoon 286 Hz tegen 195 Hz voor deze figuur (6.6 halve tonen) | luisteren |
| laag | `lines/Anita_694d6e0e.mp3` | Anita | De vorige. Ik zeg het toch? | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/Anita_801a0f56.mp3` | Anita | Hoe diep is het hier? | grondtoon 267 Hz tegen 195 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `lines/Anita_9561374b.mp3` | Anita | Het was het water. | loudness -14.5 LUFS (doel -18) | gerepareerd (-3.5 dB) |
| laag | `lines/Anita_a0a30865.mp3` | Anita | Ze luisterden. | grondtoon 267 Hz tegen 195 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `lines/Anita_f44359ce.mp3` | Anita | Drie uur, niks gezegd. | loudness -14.7 LUFS (doel -18) | gerepareerd (-3.3 dB) |
| laag | `lines/anita/altijd_bij_me_c28f55bb.mp3` | Anita | Altijd bij me. | grondtoon 145 Hz tegen 195 Hz voor deze figuur (-5.1 halve tonen) | luisteren |
| laag | `lines/anita/bedankt_ik_breng_hem_heel_terug_0532c305.mp3` | Anita | Bedankt. Ik breng hem heel terug. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/anita/dan_eten_we_morgen_buiten_tot_de_5c3e2a27.mp3` | Anita | Dan eten we morgen buiten. Tot de middag. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/anita/dan_oefenen_we_op_de_studenten_afd671d5.mp3` | Anita | Dan oefenen we op de studenten. | grondtoon 286 Hz tegen 195 Hz voor deze figuur (6.6 halve tonen) | luisteren |
| laag | `lines/anita/dan_was_het_heet_dad529aa.mp3` | Anita | Dan was het heet. | loudness -14.6 LUFS (doel -18) | gerepareerd (-3.4 dB) |
| laag | `lines/anita/dank_je_wel_dat_is_precies_wat_w_08bb1d43.mp3` | Anita | Dank je wel. Dat is precies wat we moesten weten. | grondtoon 145 Hz tegen 195 Hz voor deze figuur (-5.1 halve tonen) | luisteren |
| laag | `lines/anita/dank_u_wel_b3d83ad7.mp3` | Anita | Dank u wel. | grondtoon 296 Hz tegen 195 Hz voor deze figuur (7.2 halve tonen) | luisteren |
| laag | `lines/anita/dat_is_het_noodnummer_als_de_bus_dda6760d.mp3` | Anita | Dat is het noodnummer. Als de bus kapotgaat, bel je mij. | loudness -14.6 LUFS (doel -18) | gerepareerd (-3.4 dB) |
| laag | `lines/anita/dat_klinkt_vervelend_595cf8aa.mp3` | Anita | Dat klinkt vervelend. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/anita/dat_zeg_ik_tegen_mezelf_het_help_0255afa0.mp3` | Anita | Dat zeg ik tegen mezelf. Het helpt niet. | grondtoon 267 Hz tegen 195 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `lines/anita/de_camera_kijkt_toch_overal_05de7d32.mp3` | Anita | De camera kijkt toch overal? | loudness -14.7 LUFS (doel -18) | gerepareerd (-3.3 dB) |
| laag | `lines/anita/de_eieren_van_geesje_9e5f77bf.mp3` | Anita | De eieren van Geesje. | grondtoon 308 Hz tegen 195 Hz voor deze figuur (7.9 halve tonen) | luisteren |
| laag | `lines/anita/dijkstra_zei_dat_u_mensen_leert__475cfcfe.mp3` | Anita | Dijkstra zei dat u mensen leert vliegen. | loudness -20.7 LUFS (doel -18) | gerepareerd (+0.6 dB) |
| laag | `lines/anita/een_gat_d200d6c8.mp3` | Anita | Een gat? | grondtoon 267 Hz tegen 195 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `lines/anita/en_als_het_niet_goed_gaat_38c479c2.mp3` | Anita | En als het niet goed gaat? | grondtoon 276 Hz tegen 195 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `lines/anita/en_die_van_ons_49f2cf1b.mp3` | Anita | En die van ons? | grondtoon 286 Hz tegen 195 Hz voor deze figuur (6.6 halve tonen) | luisteren |
| laag | `lines/anita/en_wie_van_ons_gaat_dat_doen_4b0a1c19.mp3` | Anita | En wie van ons gaat dat doen? | loudness -15.0 LUFS (doel -18) | gerepareerd (-3 dB) |
| laag | `lines/anita/het_wad_toch_bc4d2852.mp3` | Anita | Het Wad toch? | loudness -21.9 LUFS (doel -18) | gerepareerd (+3.4 dB) |
| laag | `lines/anita/hoe_gaat_het_met_je_heup_8e6ef909.mp3` | Anita | Hoe gaat het met je heup? | grondtoon 267 Hz tegen 195 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `lines/anita/hoe_stuur_je_zoiets_d5bc0d77.mp3` | Anita | Hoe stuur je zoiets? | loudness -15.4 LUFS (doel -18) | gerepareerd (-2.6 dB) |
| laag | `lines/anita/hoeveel_adressen_zijn_het_e340769b.mp3` | Anita | Hoeveel adressen zijn het? | grondtoon 296 Hz tegen 195 Hz voor deze figuur (7.2 halve tonen) | luisteren |
| laag | `lines/anita/hoeveel_zijn_het_dc3c483b.mp3` | Anita | Hoeveel zijn het? | grondtoon 276 Hz tegen 195 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `lines/anita/ik_heb_het_met_de_ogen_dicht_ged_e8de5d27.mp3` | Anita | Ik heb het met de ogen dicht gedaan. Als kind. | loudness -21.2 LUFS (doel -18) | gerepareerd (+0.5 dB) |
| laag | `lines/anita/je_hoeft_niet_te_rennen_ik_speel_b707f4a8.mp3` | Anita | Je hoeft niet te rennen. Ik speel. | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `lines/anita/je_klinkt_blij_c4006436.mp3` | Anita | Je klinkt blij. | grondtoon 308 Hz tegen 195 Hz voor deze figuur (7.9 halve tonen) | luisteren |
| laag | `lines/anita/scheidsrechter_9d72fde3.mp3` | Anita | Scheidsrechter? | grondtoon 267 Hz tegen 195 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `lines/anita/staat_hij_er_morgen_nog_2dcb7f27.mp3` | Anita | Staat hij er morgen nog? | loudness -20.8 LUFS (doel -18) | gerepareerd (-1.4 dB) |
| laag | `lines/anita/veendam_3bfcf6ae.mp3` | Anita | Veendam. | grondtoon 267 Hz tegen 195 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `lines/anita/vijf_dingen_vijf_vrienden_15ec2b68.mp3` | Anita | Vijf dingen, vijf vrienden. | loudness -15.0 LUFS (doel -18) | gerepareerd (-3 dB) |
| laag | `lines/anita/waarom_doet_niemand_anders_dit_c4aa70a8.mp3` | Anita | Waarom doet niemand anders dit? | grondtoon 267 Hz tegen 195 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `lines/anita/wat_bedoel_je_daarmee_fecde3e8.mp3` | Anita | Wat bedoel je daarmee? | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `lines/anita/wat_staat_er_nu_ad7c9a45.mp3` | Anita | Wat staat er nu? | grondtoon 276 Hz tegen 195 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `lines/anita/we_doen_ons_best_9fa71316.mp3` | Anita | We doen ons best. | grondtoon 308 Hz tegen 195 Hz voor deze figuur (7.9 halve tonen) | luisteren |
| laag | `lines/anita/wie_is_die_vrouw_met_dat_vergroo_ae359816.mp3` | Anita | Wie is die vrouw met dat vergrootglas? | loudness -21.9 LUFS (doel -18) | gerepareerd (-0.8 dB) |
| laag | `lines/anita/wie_legt_dat_op_fbb3124b.mp3` | Anita | Wie legt dat op? | grondtoon 286 Hz tegen 195 Hz voor deze figuur (6.6 halve tonen) | luisteren |
| laag | `lines/anita/wij_komen_terug_elke_zomer_dat_b_c947fd17.mp3` | Anita | Wij komen terug. Elke zomer, dat beloof ik. | loudness -21.0 LUFS (doel -18) | gerepareerd (+3 dB) |
| laag | `lines/anita/wij_rijden_wat_moet_er_gebeuren_90fdb3c8.mp3` | Anita | Wij rijden. Wat moet er gebeuren? | loudness -14.6 LUFS (doel -18) | gerepareerd (-3.4 dB) |
| laag | `lines/annemarie/dat_is_nu_het_beste_rooster_dat__70bf5ff2.mp3` | Annemarie | Dat is nu het beste rooster dat ik ooit heb gehad. | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `lines/annemarie/doe_je_dat_voor_niets_034e5c0d.mp3` | Annemarie | Doe je dat voor niets? | grondtoon 276 Hz tegen 182 Hz voor deze figuur (7.2 halve tonen) | luisteren |
| laag | `lines/annemarie/en_als_jullie_niet_opnemen_7217ee80.mp3` | Annemarie | En als jullie niet opnemen? | loudness -14.3 LUFS (doel -18) | gerepareerd (-3.7 dB) |
| laag | `lines/annemarie/het_rooster_hangt_klaar_wie_zet__14daec4e.mp3` | Annemarie | Het rooster hangt klaar. Wie zet ik als noodnummer? | loudness -14.5 LUFS (doel -18) | gerepareerd (-3.5 dB) |
| laag | `lines/beppe/vandaag_niet_er_is_een_soepkeuke_462f58ab.mp3` | Beppe | Vandaag niet. Er is een soepkeuken met een fiets, Zoep heet die. Ze zoeken iemand. | loudness -21.6 LUFS (doel -18) | gerepareerd (+3.5 dB) |
| laag | `lines/berend_bos/omdat_je_pas_weet_hoe_een_bak_ri_f22843d3.mp3` | Berend Bos | Omdat je pas weet hoe een bak rijdt als je er iets in hebt dat kan breken. | grondtoon 87 Hz tegen 119 Hz voor deze figuur (-5.5 halve tonen) | luisteren |
| laag | `lines/boer_foppe/alles_heeft_hier_een_naam_behalv_d5d7515e.mp3` | Boer Foppe | Alles heeft hier een naam. Behalve het weer. Dat heet gewoon weer. | loudness -14.3 LUFS (doel -18) | gerepareerd (-3.7 dB) |
| laag | `lines/boer_foppe/niet_slecht_je_kunt_het_zo_weer_a1bbc8b2.mp3` | Boer Foppe | Niet slecht. Je kunt het zo weer. | loudness -14.9 LUFS (doel -18) | gerepareerd (-3.1 dB) |
| laag | `lines/de_bewaker/dat_is_een_hele_lange_tijd_ik_dr_6c1524a7.mp3` | De bewaker | Dat is een hele lange tijd. Ik drink dan koffie. | loudness -14.2 LUFS (doel -18) | gerepareerd (-3.8 dB) |
| laag | `lines/de_bewaker/die_klemt_dat_meld_ik_elke_week__49e4006e.mp3` | De bewaker | Die klemt. Dat meld ik elke week, en elke week is hij nog steeds kapot. | loudness -15.4 LUFS (doel -18) | gerepareerd (-2.6 dB) |
| laag | `lines/de_bewaker/het_alarm_gaat_altijd_drie_minut_8bb65fc2.mp3` | De bewaker | Het alarm gaat altijd drie minuten na mij af. Daar kan ik niets aan doen. | loudness -14.9 LUFS (doel -18) | gerepareerd (-3.1 dB) |
| laag | `lines/de_bewaker/moi_ik_ben_de_bewaker_ik_ben_er__9792a1e3.mp3` | De bewaker | Moi. Ik ben de bewaker. Ik ben er om acht uur, en om negen uur ben ik er nog steeds. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/de_loods/lauwersoog_aan_alle_schepen_de_z_e9865f09.mp3` | De loods | Lauwersoog aan alle schepen. De zandbank bij het Lauwersmeer is verhuisd. Het water is er  | grondtoon 118 Hz tegen 160 Hz voor deze figuur (-5.3 halve tonen) | luisteren |
| laag | `lines/de_loods/twee_tochten_geen_zandplaat_gera_8525553b.mp3` | De loods | Twee tochten. Geen zandplaat geraakt. | loudness -20.6 LUFS (doel -18) | gerepareerd (+0.3 dB) |
| laag | `lines/dina/je_moet_er_om_negen_uur_zijn_nie_6ceb5878.mp3` | Dina | Je moet er om negen uur zijn. Niet om tien over negen. | loudness -14.9 LUFS (doel -18) | gerepareerd (-3.1 dB) |
| laag | `lines/dries/eerst_de_gewone_lijn_daarna_de_o_2dcd3126.mp3` | Dries | Eerst de gewone lijn, daarna de omweg langs Baflo. Op tijd, zonder te schudden. | grondtoon 160 Hz tegen 114 Hz voor deze figuur (5.8 halve tonen) | luisteren |
| laag | `lines/dries/en_daarna_naar_de_klok_rijd_maar_497623ca.mp3` | Dries | En daarna naar de klok. Rijd maar. | loudness -15.4 LUFS (doel -18) | gerepareerd (-2.6 dB) |
| laag | `lines/dries/hij_is_wat_hij_is_zo_ben_ik_ook_bc998878.mp3` | Dries | Hij is wat hij is. Zo ben ik ook. | grondtoon 154 Hz tegen 114 Hz voor deze figuur (5.1 halve tonen) | luisteren |
| laag | `lines/eelko/de_rest_heeft_nog_geen_naam_die__fec4724c.mp3` | Eelko | De rest heeft nog geen naam. Die breekt. | loudness -20.7 LUFS (doel -18) | gerepareerd (+2.7 dB) |
| laag | `lines/eelko/een_machine_die_een_naam_heeft_b_2e0a4481.mp3` | Eelko | Een machine die een naam heeft, breekt minder vaak. Dat is mijn ervaring. | loudness -20.8 LUFS (doel -18) | gerepareerd (+1.3 dB) |
| laag | `lines/eelko/foppe_belde_er_ligt_gras_op_zeld_0a05c356.mp3` | Eelko | Foppe belde: er ligt gras op Zeldenrust dat eraf moet. Dat doe ik. Jullie geven een ochten | loudness -21.5 LUFS (doel -18) | gerepareerd (+1.4 dB) |
| laag | `lines/egbert/de_dijk_ligt_er_al_vijfhonderd_j_c989f89e.mp3` | Egbert | De dijk ligt er al vijfhonderd jaar. Truus pas twee. Maar ze leert snel. | loudness -22.0 LUFS (doel -18) | gerepareerd (+1.9 dB) |
| laag | `lines/egbert/truus_dat_zijn_de_nieuwe_jongelu_660e5a86.mp3` | Egbert | Truus, dat zijn de nieuwe jongelui. Zeg maar gedag. | grondtoon 182 Hz tegen 123 Hz voor deze figuur (6.8 halve tonen) | luisteren |
| laag | `lines/eppo_rozema/bij_het_hek_met_de_tas_2b3242b3.mp3` | Eppo Rozema | Bij het hek. Met de tas. | loudness -14.7 LUFS (doel -18) | gerepareerd (-3.3 dB) |
| laag | `lines/eppo_rozema/bij_het_hek_met_de_tas_2b3242b3.mp3` | Eppo Rozema | Bij het hek. Met de tas. | grondtoon 186 Hz tegen 121 Hz voor deze figuur (7.4 halve tonen) | luisteren |
| laag | `lines/eppo_rozema/dan_heb_ik_een_klontje_voor_je_d_709e97f4.mp3` | Eppo Rozema | Dan heb ik een klontje voor je. De laatste, de beste. Hij zit in de kast. | loudness -15.0 LUFS (doel -18) | gerepareerd (-3 dB) |
| laag | `lines/eppo_rozema/dan_heb_ik_een_klontje_voor_je_d_709e97f4.mp3` | Eppo Rozema | Dan heb ik een klontje voor je. De laatste, de beste. Hij zit in de kast. | grondtoon 163 Hz tegen 121 Hz voor deze figuur (5.2 halve tonen) | luisteren |
| laag | `lines/eppo_rozema/dan_kom_je_nog_veel_tegen_tot_vr_331f7b4a.mp3` | Eppo Rozema | Dan kom je nog veel tegen. Tot vrijdag. | loudness -14.8 LUFS (doel -18) | gerepareerd (-3.2 dB) |
| laag | `lines/eppo_rozema/de_beker_twee_wedstrijden_dan_we_078d2bff.mp3` | Eppo Rozema | De beker. Twee wedstrijden, dan weten we waar we staan. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/eppo_rozema/drie_trainingen_eerst_de_basis_d_ac5878ea.mp3` | Eppo Rozema | Drie trainingen. Eerst de basis, dan het plezier. | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `lines/eppo_rozema/twee_wedstrijden_je_bent_geen_in_ce83cb33.mp3` | Eppo Rozema | Twee wedstrijden. Je bent geen invaller meer. | loudness -14.3 LUFS (doel -18) | gerepareerd (-4.1 dB) |
| laag | `lines/femke/dat_klinkt_als_een_afspraak_ik_b_ad404373.mp3` | Femke | Dat klinkt als een afspraak. Ik ben er niet bij geweest. | loudness -14.2 LUFS (doel -18) | gerepareerd (-3.8 dB) |
| laag | `lines/femke/dit_paar_is_nieuw_dit_paar_is_va_121231d0.mp3` | Femke | Dit paar is nieuw. Dit paar is van vroeger. En dit hier is er één, zonder partner. | loudness -15.0 LUFS (doel -18) | gerepareerd (-3 dB) |
| laag | `lines/femke/hoi_sorry_sorry_ik_was_er_gister_c817c2a7.mp3` | Femke | Hoi. Sorry, sorry, ik was er gisteren al, maar dat telt niet. | loudness -14.7 LUFS (doel -18) | gerepareerd (-3.3 dB) |
| laag | `lines/femke/twee_wedstrijden_ee_n_keer_gewon_e59db22f.mp3` | Femke | Twee wedstrijden. Eén keer gewonnen en één keer niet verloren. Dat is een zondag. | loudness -14.5 LUFS (doel -18) | gerepareerd (-3.5 dB) |
| laag | `lines/floris_veltman/nee_maar_jullie_kunnen_de_bewone_651fc766.mp3` | Floris Veltman | Nee. Maar jullie kunnen de bewoners helpen kiezen wat ze eerst doen. | grondtoon 114 Hz tegen 157 Hz voor deze figuur (-5.5 halve tonen) | luisteren |
| laag | `lines/gea/net_als_berend_hij_wist_het_niet_858c8f33.mp3` | Gea | Net als Berend. Hij wist het niet. | grondtoon 242 Hz tegen 170 Hz voor deze figuur (6.1 halve tonen) | luisteren |
| laag | `lines/gerlof_hamminga/dijkstra_zegt_veel_dit_zegt_de_w_86aee5e3.mp3` | Gerlof Hamminga | Dijkstra zegt veel. Dit zegt de wind. | loudness -20.6 LUFS (doel -18) | gerepareerd (+1.9 dB) |
| laag | `lines/harmke/dat_bedoel_ik_en_in_bedum_heeft__159aa6f6.mp3` | Harmke | Dat bedoel ik. En in Bedum heeft de toren een boete gekregen. | grondtoon 216 Hz tegen 157 Hz voor deze figuur (5.6 halve tonen) | luisteren |
| laag | `lines/harmke/ik_dat_doe_ik_altijd_daar_betale_4bc4c7d1.mp3` | Harmke | Ik. Dat doe ik altijd. Daar betalen ze mij voor. | loudness -21.1 LUFS (doel -18) | gerepareerd (+3.1 dB) |
| laag | `lines/harmke/voor_scheef_staan_jantina_staat__9d964264.mp3` | Harmke | Voor scheef staan. Jantina staat de hele dag voor de deur. Zeg het maar niet tegen haar. | loudness -21.4 LUFS (doel -18) | gerepareerd (+3.4 dB) |
| laag | `lines/henk/dat_weet_ik_jij_houdt_de_ladder__175ccd76.mp3` | Henk | Dat weet ik. Jij houdt de ladder, zij leest de plattegrond. | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `lines/henk/tes_is_tessa_tam_en_tes_ik_zeg_n_7d1adf2d.mp3` | Henk | Tes is Tessa. Tam en Tes. Ik zeg niks. | grondtoon 182 Hz tegen 136 Hz voor deze figuur (5.1 halve tonen) | luisteren |
| laag | `lines/hettie/dat_zeggen_de_meeste_stamgasten__330bb27b.mp3` | Hettie | Dat zeggen de meeste stamgasten de eerste keer. | grondtoon 148 Hz tegen 205 Hz voor deze figuur (-5.6 halve tonen) | luisteren |
| laag | `lines/hettie/zie_je_dat_stuk_kade_iedereen_lo_13de41df.mp3` | Hettie | Zie je dat stuk kade? Iedereen loopt eromheen. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/hidde_stelling/dan_is_hij_niet_kapot_dan_is_hij_2959fe71.mp3` | Hidde Stelling | Dan is hij niet kapot. Dan is hij moe. | grondtoon 90 Hz tegen 131 Hz voor deze figuur (-6.5 halve tonen) | luisteren |
| laag | `lines/hilbrand/dat_de_hoekers_een_linksbuiten_h_c2b3998b.mp3` | Hilbrand | Dat De Hoekers een linksbuiten hebben die niet weet dat ze er een is. | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `lines/hilbrand/een_plek_voor_mij_dat_is_nieuw_7bfbfa0c.mp3` | Hilbrand | Een plek voor mij? Dat is nieuw. | grondtoon 140 Hz tegen 205 Hz voor deze figuur (-6.6 halve tonen) | luisteren |
| laag | `lines/hilbrand/het_is_tweee_ntwintig_graden_93d28d77.mp3` | Hilbrand | Het is tweeëntwintig graden. | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `lines/hilbrand/hilbrand_verslaggever_ik_schrijf_9b1e53ba.mp3` | Hilbrand | Hilbrand, verslaggever. Ik schrijf over wat er gebeurt en soms over wat er had kunnen gebe | grondtoon 148 Hz tegen 205 Hz voor deze figuur (-5.6 halve tonen) | luisteren |
| laag | `lines/hilbrand/ik_zit_achter_het_doel_als_je_me_0a9516e1.mp3` | Hilbrand | Ik zit achter het doel. Als je me ziet, kijk dan niet. | grondtoon 145 Hz tegen 205 Hz voor deze figuur (-6.0 halve tonen) | luisteren |
| laag | `lines/hilbrand/je_staat_op_links_dat_zeg_ik_all_fe5a7cf8.mp3` | Hilbrand | Je staat op links. Dat zeg ik alleen, ik schrijf het pas na afloop. | loudness -14.1 LUFS (doel -18) | gerepareerd (-3.9 dB) |
| laag | `lines/hilbrand/wat_ik_ervan_vind_pas_na_afloop_61366092.mp3` | Hilbrand | Wat ik ervan vind. Pas na afloop. | grondtoon 145 Hz tegen 205 Hz voor deze figuur (-6.0 halve tonen) | luisteren |
| laag | `lines/hoofdagent_wolthuis/dat_is_een_grapje_geloof_ik_d0df7f2d.mp3` | Hoofdagent Wolthuis | Dat is een grapje. Geloof ik. | loudness -21.0 LUFS (doel -18) | gerepareerd (+2.2 dB) |
| laag | `lines/jelle_terpstra/dan_hebben_jullie_drie_dingen_no_296e7dcc.mp3` | Jelle Terpstra | Dan hebben jullie drie dingen nodig. Een stempel, nog een stempel en geduld. | loudness -21.5 LUFS (doel -18) | gerepareerd (+0.7 dB) |
| laag | `lines/jochem_luiken/die_klopt_soms_779e382d.mp3` | Jochem Luiken | Die klopt. Soms. | grondtoon 211 Hz tegen 143 Hz voor deze figuur (6.7 halve tonen) | luisteren |
| laag | `lines/joost_ensing/dat_is_een_compliment_geloof_ik_820e9b25.mp3` | Joost Ensing | Dat is een compliment. Geloof ik. | grondtoon 123 Hz tegen 167 Hz voor deze figuur (-5.2 halve tonen) | luisteren |
| laag | `lines/jurrien/dat_is_toeval_zo_gaat_het_hier_m_7dca77c8.mp3` | Jurrien | Dat is toeval. Zo gaat het hier met veel dingen. | loudness -21.9 LUFS (doel -18) | gerepareerd (+1.6 dB) |
| laag | `lines/jurylid/elk_onderdeel_krijgt_een_cijfer__37233819.mp3` | Jurylid | Elk onderdeel krijgt een cijfer van een tot tien. Het gemiddelde beslist. | loudness -14.9 LUFS (doel -18) | gerepareerd (-3.1 dB) |
| laag | `lines/kapitein_klaas/bijna_is_niet_kwijt_bijna_is_erv_c2c53ada.mp3` | Kapitein Klaas | Bijna is niet kwijt. Bijna is ervaring. | loudness -20.6 LUFS (doel -18) | gerepareerd (+2.6 dB) |
| laag | `lines/koos_zijlema/ik_zeg_niks_dat_is_acht_euro_met_e9591d5d.mp3` | Koos Zijlema | Ik zeg niks. Dat is acht euro, met de haring. | loudness -21.1 LUFS (doel -18) | gerepareerd (+0.7 dB) |
| laag | `lines/koos_zijlema/koos_zijlema_vis_veertig_jaar_wa_249211c3.mp3` | Koos Zijlema | Koos Zijlema. Vis, veertig jaar. Wat mag het zijn? | grondtoon 170 Hz tegen 125 Hz voor deze figuur (5.3 halve tonen) | luisteren |
| laag | `lines/marten/dan_is_het_een_corner_of_een_doe_38383a7b.mp3` | Marten | Dan is het een corner. Of een doelpunt. Ik kijk even. | grondtoon 103 Hz tegen 148 Hz voor deze figuur (-6.4 halve tonen) | luisteren |
| laag | `lines/meneer_veldkamp/mijn_duiven_letten_ook_op_ze_zeg_b633568c.mp3` | Meneer Veldkamp | Mijn duiven letten ook op. Ze zeggen niks. | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `lines/menno/doe_maar_de_boei_wacht_74cb4169.mp3` | Menno | Doe maar. De boei wacht. | loudness -14.2 LUFS (doel -18) | gerepareerd (-3.8 dB) |
| laag | `lines/mevrouw_boelens/tammo_tessa_het_studieloket_heef_8851cff8.mp3` | Mevrouw Boelens | Tammo, Tessa. Het studieloket heeft een gat in de balie. | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `lines/mevrouw_wassink/de_jongen_blijft_een_goed_hart_h_b0386986.mp3` | Mevrouw Wassink | De jongen blijft een goed hart houden. | loudness -21.9 LUFS (doel -18) | gerepareerd (+2.4 dB) |
| laag | `lines/mevrouw_wassink/de_jongen_blijft_een_goed_hart_h_b0386986.mp3` | Mevrouw Wassink | De jongen blijft een goed hart houden. | grondtoon 148 Hz tegen 216 Hz voor deze figuur (-6.5 halve tonen) | luisteren |
| laag | `lines/mevrouw_wassink/ik_ga_naar_mijn_zus_ze_slaapt_no_e3b6b3a7.mp3` | Mevrouw Wassink | Ik ga naar mijn zus. Ze slaapt nooit voor twaalven. | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `lines/mevrouw_wiersma/dat_dacht_ik_al_zijn_stem_is_saa_cf8dfebb.mp3` | Mevrouw Wiersma | Dat dacht ik al. Zijn stem is saai genoeg. | loudness -22.0 LUFS (doel -18) | gerepareerd (+0.6 dB) |
| laag | `lines/mintje/dat_is_een_goede_bank_niet_slech_6374cf17.mp3` | Mintje | Dat is een goede bank. Niet slecht. | loudness -15.4 LUFS (doel -18) | gerepareerd (-2.6 dB) |
| laag | `lines/mintje/ik_ben_koningin_geweest_in_1962__1ccb90be.mp3` | Mintje | Ik ben koningin geweest in 1962. Dat blijft. Ik wil dat het feest bij jullie is. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/mintje/tweehonderd_is_te_weinig_maar_ze_8ad422ab.mp3` | Mintje | Tweehonderd is te weinig. Maar ze staan erbij. | loudness -14.5 LUFS (doel -18) | gerepareerd (-3.5 dB) |
| laag | `lines/oma_trijntje/en_e_e_n_lege_pan_weten_jullie_w_4264aa70.mp3` | Oma Trijntje | En één lege pan. Weten jullie waarom die erbij staat? | loudness -14.9 LUFS (doel -18) | gerepareerd (-3.1 dB) |
| laag | `lines/oma_trijntje/goed_proeven_doen_we_bij_beppe_e19c4377.mp3` | Oma Trijntje | Goed. Proeven doen we bij Beppe. | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `lines/oom_hindrik/het_is_een_bel_maar_hij_hoort_bi_454db679.mp3` | Oom Hindrik | Het is een bel. Maar hij hoort bij het erf. | grondtoon 92 Hz tegen 127 Hz voor deze figuur (-5.6 halve tonen) | luisteren |
| laag | `lines/oom_hindrik/hier_houdt_het_op_doar_achter_is_289ca69b.mp3` | Oom Hindrik | Hier houdt het op. Doar achter is niks meer. | loudness -20.7 LUFS (doel -18) | gerepareerd (+0.5 dB) |
| laag | `lines/sander_poelman/dan_moeten_we_dat_vaker_doen_f577c9a2.mp3` | Sander Poelman | Dan moeten we dat vaker doen. | grondtoon 111 Hz tegen 170 Hz voor deze figuur (-7.4 halve tonen) | luisteren |
| laag | `lines/sipke/het_is_eb_volgens_mij_is_dat_het_56dafe98.mp3` | Sipke | Het is eb. Volgens mij is dat het geluid. | grondtoon 105 Hz tegen 157 Hz voor deze figuur (-6.9 halve tonen) | luisteren |
| laag | `lines/sipke/volgens_mij_is_altijd_een_groot__10185e21.mp3` | Sipke | Volgens mij is "altijd" een groot woord. Maar ik heb het nog nooit fout gehad. | loudness -14.8 LUFS (doel -18) | gerepareerd (-3.2 dB) |
| laag | `lines/sipke/volgens_mij_is_dat_het_slimste_w_0766a9c9.mp3` | Sipke | Volgens mij is dat het slimste wat ik vandaag zag. | loudness -15.4 LUFS (doel -18) | gerepareerd (-2.6 dB) |
| laag | `lines/sipke/volgens_mij_wel_en_het_is_altijd_2d882352.mp3` | Sipke | Volgens mij wel. En het is altijd zo geweest. | loudness -14.2 LUFS (doel -18) | gerepareerd (-3.8 dB) |
| laag | `lines/sipke/volgens_mij_zijn_ze_dat_ook_niet_fb96fa2f.mp3` | Sipke | Volgens mij zijn ze dat ook. Niet aaien. Niet roepen. Niet dichterbij dan dit. | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `lines/sjabbe/er_haalt_altijd_iemand_iets_dat__31a37572.mp3` | Sjabbe | Er haalt altijd iemand iets. Dat is mijn vak. | grondtoon 170 Hz tegen 123 Hz voor deze figuur (5.6 halve tonen) | luisteren |
| laag | `lines/sjabbe/vandaag_wel_de_bezorgpost_heeft__270bb2e3.mp3` | Sjabbe | Vandaag wel. De bezorgpost heeft een fatbike. Eerst het warme, dan de rest. | loudness -21.1 LUFS (doel -18) | gerepareerd (+0.7 dB) |
| laag | `lines/Tammo_085ed306.mp3` | Tammo | Het geluid staat altijd. | loudness -21.9 LUFS (doel -18) | gerepareerd (+1.7 dB) |
| laag | `lines/Tammo_1fb66bf9.mp3` | Tammo | Boven de stad is het stil. | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `lines/Tammo_41ac70c9.mp3` | Tammo | Ik zie het. Hij ziet mij ook. | loudness -21.5 LUFS (doel -18) | gerepareerd (+2.2 dB) |
| laag | `lines/Tammo_7288f904.mp3` | Tammo | Je praat ze warm. | loudness -21.2 LUFS (doel -18) | gerepareerd (+2.6 dB) |
| laag | `lines/Tammo_fbcfa20d.mp3` | Tammo | Dat was een goede bocht. | loudness -20.6 LUFS (doel -18) | gerepareerd (+2.6 dB) |
| laag | `lines/tammo/dan_gaan_we_daarheen_39d575cd.mp3` | Tammo | Dan gaan we daarheen. | grondtoon 96 Hz tegen 138 Hz voor deze figuur (-6.2 halve tonen) | luisteren |
| laag | `lines/tammo/dat_klinkt_eerlijk_b3461e4f.mp3` | Tammo | Dat klinkt eerlijk. | grondtoon 186 Hz tegen 138 Hz voor deze figuur (5.2 halve tonen) | luisteren |
| laag | `lines/tammo/dat_weet_je_niet_efc2d3f0.mp3` | Tammo | Dat weet je niet. | grondtoon 101 Hz tegen 138 Hz voor deze figuur (-5.3 halve tonen) | luisteren |
| laag | `lines/tammo/dat_zei_je_ook_toen_ik_acht_was_5779cb7d.mp3` | Tammo | Dat zei je ook toen ik acht was. | loudness -20.7 LUFS (doel -18) | gerepareerd (+2.7 dB) |
| laag | `lines/tammo/de_mosterd_is_van_oma_a0bb8f9a.mp3` | Tammo | De mosterd is van Oma. | loudness -14.5 LUFS (doel -18) | gerepareerd (-3.5 dB) |
| laag | `lines/tammo/die_is_bijna_stuk_f0cbc3b3.mp3` | Tammo | Die is bijna stuk. | loudness -21.6 LUFS (doel -18) | gerepareerd (+1.8 dB) |
| laag | `lines/tammo/drie_rondes_hoeveel_brievenbusse_7eed5ef9.mp3` | Tammo | Drie rondes. Hoeveel brievenbussen is dat? | grondtoon 190 Hz tegen 138 Hz voor deze figuur (5.6 halve tonen) | luisteren |
| laag | `lines/tammo/dus_dat_is_0caefc3d.mp3` | Tammo | Dus dat is... | grondtoon 186 Hz tegen 138 Hz voor deze figuur (5.2 halve tonen) | luisteren |
| laag | `lines/tammo/ee_n_stempel_e_e_n_man_82a94bf0.mp3` | Tammo | Eén stempel, één man. | grondtoon 216 Hz tegen 138 Hz voor deze figuur (7.8 halve tonen) | luisteren |
| laag | `lines/tammo/een_minuut_geleden_aa55b375.mp3` | Tammo | Een minuut geleden? | grondtoon 190 Hz tegen 138 Hz voor deze figuur (5.6 halve tonen) | luisteren |
| laag | `lines/tammo/hij_is_blij_zie_je_het_6e0795c9.mp3` | Tammo | Hij is blij. Zie je het? | grondtoon 195 Hz tegen 138 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `lines/tammo/hij_nam_er_een_voor_de_oven_f7807924.mp3` | Tammo | Hij nam er een. Voor de oven. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/tammo/hoeveel_geduld_3e6ee3c1.mp3` | Tammo | Hoeveel geduld? | grondtoon 200 Hz tegen 138 Hz voor deze figuur (6.4 halve tonen) | luisteren |
| laag | `lines/tammo/ik_draag_de_reddingsvesten_3a7bb55e.mp3` | Tammo | Ik draag de reddingsvesten. | loudness -15.4 LUFS (doel -18) | gerepareerd (-2.6 dB) |
| laag | `lines/tammo/ik_tel_mee_dd94400a.mp3` | Tammo | Ik tel mee. | grondtoon 100 Hz tegen 138 Hz voor deze figuur (-5.6 halve tonen) | luisteren |
| laag | `lines/tammo/ik_weet_het_anders_loop_ik_achte_fad6ada1.mp3` | Tammo | Ik weet het. Anders loop ik achter je aan. | loudness -21.7 LUFS (doel -18) | gerepareerd (+2.6 dB) |
| laag | `lines/tammo/is_dat_een_rang_6e2d8591.mp3` | Tammo | Is dat een rang? | grondtoon 200 Hz tegen 138 Hz voor deze figuur (6.4 halve tonen) | luisteren |
| laag | `lines/tammo/karton_wordt_nat_df3eabf8.mp3` | Tammo | Karton wordt nat. | grondtoon 186 Hz tegen 138 Hz voor deze figuur (5.2 halve tonen) | luisteren |
| laag | `lines/tammo/kunnen_wij_dat_oplossen_e31fb10c.mp3` | Tammo | Kunnen wij dat oplossen? | grondtoon 200 Hz tegen 138 Hz voor deze figuur (6.4 halve tonen) | luisteren |
| laag | `lines/tammo/luisteren_naar_wat_13c1469c.mp3` | Tammo | Luisteren naar wat? | grondtoon 216 Hz tegen 138 Hz voor deze figuur (7.8 halve tonen) | luisteren |
| laag | `lines/tammo/mag_ik_nu_de_koffie_6a09f5f1.mp3` | Tammo | Mag ik nu de koffie? | grondtoon 200 Hz tegen 138 Hz voor deze figuur (6.4 halve tonen) | luisteren |
| laag | `lines/tammo/moi_72f38cea.mp3` | Tammo | Moi. | grondtoon 93 Hz tegen 138 Hz voor deze figuur (-6.8 halve tonen) | luisteren |
| laag | `lines/tammo/mooi_park_dc7b4366.mp3` | Tammo | Mooi park. | grondtoon 100 Hz tegen 138 Hz voor deze figuur (-5.6 halve tonen) | luisteren |
| laag | `lines/tammo/op_de_eerste_rij_naast_de_coach_2e149a52.mp3` | Tammo | Op de eerste rij, naast de coach. | grondtoon 190 Hz tegen 138 Hz voor deze figuur (5.6 halve tonen) | luisteren |
| laag | `lines/tammo/pardon_318ea091.mp3` | Tammo | Pardon? | grondtoon 200 Hz tegen 138 Hz voor deze figuur (6.4 halve tonen) | luisteren |
| laag | `lines/tammo/vis_per_fiets_cf782300.mp3` | Tammo | Vis per fiets? | grondtoon 211 Hz tegen 138 Hz voor deze figuur (7.3 halve tonen) | luisteren |
| laag | `lines/tammo/waarom_per_schip_ddea1d18.mp3` | Tammo | Waarom per schip? | grondtoon 190 Hz tegen 138 Hz voor deze figuur (5.6 halve tonen) | luisteren |
| laag | `lines/tammo/wat_is_mijn_werk_62527a8a.mp3` | Tammo | Wat is mijn werk? | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `lines/tammo/wat_liet_u_achter_a04fc179.mp3` | Tammo | Wat liet u achter? | grondtoon 190 Hz tegen 138 Hz voor deze figuur (5.6 halve tonen) | luisteren |
| laag | `lines/tammo/we_blijven_d0b418e4.mp3` | Tammo | We blijven. | grondtoon 87 Hz tegen 138 Hz voor deze figuur (-8.0 halve tonen) | luisteren |
| laag | `lines/tammo/ze_was_goed_zeg_dat_0824bda4.mp3` | Tammo | Ze was goed. Zeg dat. | grondtoon 195 Hz tegen 138 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `lines/tammo/zes_minuten_779ad003.mp3` | Tammo | Zes minuten? | grondtoon 216 Hz tegen 138 Hz voor deze figuur (7.8 halve tonen) | luisteren |
| laag | `lines/wiebe_hazenberg/dat_is_een_gewoonte_geen_schreeu_790b4a54.mp3` | Wiebe Hazenberg | Dat is een gewoonte, geen schreeuwen. Hier. Probeer jij hem eens. | loudness -14.3 LUFS (doel -18) | gerepareerd (-3.7 dB) |
| laag | `lines/wiebe_hazenberg/dat_is_genoeg_om_te_zeggen_dat_j_919e9757.mp3` | Wiebe Hazenberg | Dat is genoeg om te zeggen dat je het hebt gedaan. | loudness -14.3 LUFS (doel -18) | gerepareerd (-3.7 dB) |
| laag | `lines/wiebe_hazenberg/de_steiger_is_nat_niemand_loopt__ed02ea9a.mp3` | Wiebe Hazenberg | De steiger is nat. Niemand loopt hier met haast. Ik loop hier nooit met haast. | grondtoon 205 Hz tegen 145 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `lines/wiebe_hazenberg/een_schipper_aan_de_wal_is_een_b_56d0fc9c.mp3` | Wiebe Hazenberg | Een schipper aan de wal is een boei die kan praten. | loudness -14.3 LUFS (doel -18) | gerepareerd (-3.7 dB) |
| laag | `lines/wiebe_hazenberg/hard_genoeg_met_je_buik_niet_met_7864d7d7.mp3` | Wiebe Hazenberg | Hard genoeg. Met je buik, niet met je keel. | loudness -15.0 LUFS (doel -18) | gerepareerd (-3 dB) |
| laag | `lines/wiebe_hazenberg/hard_genoeg_met_je_buik_niet_met_7864d7d7.mp3` | Wiebe Hazenberg | Hard genoeg. Met je buik, niet met je keel. | grondtoon 195 Hz tegen 145 Hz voor deze figuur (5.1 halve tonen) | luisteren |
| laag | `lines/wiebe_hazenberg/hij_blijft_van_mij_maar_je_mag_h_ccbfcf5b.mp3` | Wiebe Hazenberg | Hij blijft van mij. Maar je mag hem lenen. Twee op één dek is een bemanning. | loudness -15.4 LUFS (doel -18) | gerepareerd (-2.6 dB) |
| laag | `lines/wiebe_hazenberg/hoort_u_mij_ja_u_hoort_mij_dat_i_b171ebf6.mp3` | Wiebe Hazenberg | Hoort u mij? Ja? U hoort mij. Dat is Wiebe Hazenberg, schipper, veertig jaar. | loudness -14.1 LUFS (doel -18) | gerepareerd (-3.9 dB) |
| laag | `lines/wiebe_hazenberg/hoort_u_mij_ja_u_hoort_mij_dat_i_b171ebf6.mp3` | Wiebe Hazenberg | Hoort u mij? Ja? U hoort mij. Dat is Wiebe Hazenberg, schipper, veertig jaar. | grondtoon 222 Hz tegen 145 Hz voor deze figuur (7.3 halve tonen) | luisteren |
| laag | `lines/wiebe_hazenberg/ik_praat_tegen_de_brug_die_luist_6804c320.mp3` | Wiebe Hazenberg | Ik praat tegen de brug. Die luistert beter dan mijn gasten. | loudness -14.8 LUFS (doel -18) | gerepareerd (-3.2 dB) |
| laag | `lines/wiebe_hazenberg/ik_praat_tegen_de_brug_die_luist_6804c320.mp3` | Wiebe Hazenberg | Ik praat tegen de brug. Die luistert beter dan mijn gasten. | grondtoon 216 Hz tegen 145 Hz voor deze figuur (6.9 halve tonen) | luisteren |
| laag | `lines/wiebe_hazenberg/ik_zag_het_vanaf_de_kant_je_bent_b5223e16.mp3` | Wiebe Hazenberg | Ik zag het vanaf de kant. Je bent roeier, bijna schipper. | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `lines/wiebe_hazenberg/ik_zag_het_vanaf_de_kant_je_bent_b5223e16.mp3` | Wiebe Hazenberg | Ik zag het vanaf de kant. Je bent roeier, bijna schipper. | grondtoon 205 Hz tegen 145 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `lines/wijkagent_bolhuis/dit_is_een_hesje_daarmee_schrijf_ac344736.mp3` | Wijkagent Bolhuis | Dit is een hesje. Daarmee schrijf je wat ik niet wil schrijven. | loudness -15.0 LUFS (doel -18) | gerepareerd (-3 dB) |
| laag | `lines/wijkagent_bolhuis/lopen_kijken_schrijven_alleen_al_bc5a0f94.mp3` | Wijkagent Bolhuis | Lopen. Kijken. Schrijven alleen als het moet. De rest is een praatje. | loudness -14.8 LUFS (doel -18) | gerepareerd (-3.2 dB) |
| laag | `lines/wijkagent_bolhuis/lopen_kijken_schrijven_alleen_al_bc5a0f94.mp3` | Wijkagent Bolhuis | Lopen. Kijken. Schrijven alleen als het moet. De rest is een praatje. | grondtoon 178 Hz tegen 131 Hz voor deze figuur (5.3 halve tonen) | luisteren |
| laag | `lines/wijkagent_bolhuis/moi_ik_houd_de_route_vrij_van_ti_9aab0828.mp3` | Wijkagent Bolhuis | Moi. Ik houd de route vrij, van Tinus' schuur tot hier. Dat is mijn werk. | grondtoon 182 Hz tegen 131 Hz voor deze figuur (5.7 halve tonen) | luisteren |
| laag | `lines/wijkagent_bolhuis/waarvoor_ik_heb_niks_gezien_cd51b431.mp3` | Wijkagent Bolhuis | Waarvoor? Ik heb niks gezien. | loudness -14.9 LUFS (doel -18) | gerepareerd (-3.1 dB) |
| laag | `lines/ypie_boekema/dan_weten_jullie_meer_dan_ik_ik__0f989243.mp3` | Ypie Boekema | Dan weten jullie meer dan ik. Ik melk alleen. | grondtoon 88 Hz tegen 121 Hz voor deze figuur (-5.6 halve tonen) | luisteren |
| laag | `loopbaan/Systeem_a28c39f3.mp3` | Systeem | Je hebt Nachtrijder gehaald. | loudness -14.9 LUFS (doel -18) | gerepareerd (-3.1 dB) |
| laag | `radio/radio/nieuws/nw_jong_002.mp3` | Nieuwslezeres Maaike | Op de Grote Markt staat een nieuwe graffitimuur, volgens de gemeente een legale. Volgens d | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `radio/radio/nieuws/nw_jong_004.mp3` | Nieuwslezeres Maaike | Bij het Noorderplantsoen is een stepwedstrijd gehouden. De winnaar had geen helm, maar wel | loudness -14.5 LUFS (doel -18) | gerepareerd (-3.5 dB) |
| laag | `radio/radio/nieuws/nw_jong_016.mp3` | Nieuwslezeres Maaike | Bij de skatehal werd een trucje gedaan dat nog geen naam heeft. De jury vroeg om herhaling | loudness -15.1 LUFS (doel -18) | gerepareerd (-2.9 dB) |
| laag | `radio/radio/nieuws/nw_jong_018.mp3` | Nieuwslezeres Maaike | Een kitesurfer bij Lauwersoog vloog gisteren een meter of drie boven het water. Het publie | loudness -14.0 LUFS (doel -18) | gerepareerd (-4 dB) |
| laag | `radio/radio/nieuws/nw_jong_019.mp3` | Nieuwslezeres Maaike | De zaalvoetbalcompetitie heeft een nieuwe leider. Hij heet DJ Bonkie, maar zijn echte naam | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `radio/radio/nieuws/nw_jong_024.mp3` | Nieuwslezeres Maaike | Er is een kans op een bui, maar de wolken zijn nog aan het uitzoeken of ze er zin in hebbe | loudness -14.6 LUFS (doel -18) | gerepareerd (-3.4 dB) |
| laag | `radio/radio/nieuws/nw_jong_026.mp3` | Nieuwslezeres Maaike | Er staat een zacht briesje, precies genoeg om je haar goed te laten zitten en je ijsje nie | loudness -14.8 LUFS (doel -18) | gerepareerd (-3.2 dB) |
| laag | `radio/radio/nieuws/nw_jong_030.mp3` | Nieuwslezeres Maaike | Het is vandaag de heetste dag van de week. De koelkast heeft eindelijk zijn moment. | loudness -14.5 LUFS (doel -18) | gerepareerd (-3.5 dB) |
| laag | `radio/radio/nieuws/nw_jong_031.mp3` | Nieuwslezeres Maaike | Verkeer. Op de Ringweg staat een lange rij bij de afrit Hereweg. Zet de muziek harder, dan | loudness -14.2 LUFS (doel -18) | gerepareerd (-3.8 dB) |
| laag | `radio/radio/nieuws/nw_jong_032.mp3` | Nieuwslezeres Maaike | De Krolbrug is open en iedereen kijkt. Er vaart een kano met zeven mensen, en ze zingen al | grondtoon 242 Hz tegen 178 Hz voor deze figuur (5.4 halve tonen) | luisteren |
| laag | `radio/radio/nieuws/nw_jong_041.mp3` | Nieuwslezeres Maaike | In Winsum is een festival met een draaimolen en een hele grote speaker. Het lijkt alsof de | loudness -14.9 LUFS (doel -18) | gerepareerd (-3.1 dB) |
| laag | `radio/radio/nieuws/nw_jong_049.mp3` | Nieuwslezeres Maaike | In Veendam is een nieuwe skatebaan geopend. De opening duurde twee uur, de eerste val twee | loudness -15.2 LUFS (doel -18) | gerepareerd (-2.8 dB) |
| laag | `radio/radio/nieuws/nw_jong_050.mp3` | Nieuwslezeres Maaike | Aan de kust bij Lauwersoog ligt een zeehond die zich laat fotograferen. Hij heeft al dried | loudness -14.7 LUFS (doel -18) | gerepareerd (-3.3 dB) |
| laag | `radio/radio/nieuws/nw_jong_054.mp3` | Nieuwslezeres Maaike | In Australië is een kangoeroe de snelweg opgesprongen. Hij gaf voorrang, en reed met een g | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `radio/radio/nieuws/nw_jong_055.mp3` | Nieuwslezeres Maaike | Op een eiland in de Stille Oceaan is een nieuwe golf ontdekt. Hij is groot, hij is blauw e | loudness -15.0 LUFS (doel -18) | gerepareerd (-3 dB) |
| laag | `radio/radio/nieuws/nw_jong_056.mp3` | Nieuwslezeres Maaike | Een band uit Zweden heeft een nummer opgenomen met enkel kookgerei. Het klinkt als een fee | loudness -14.9 LUFS (doel -18) | gerepareerd (-3.1 dB) |
| laag | `radio/radio/nieuws/nw_jong_060.mp3` | Nieuwslezeres Maaike | En tot slot, van heel ver: iemand heeft een nieuw dansje bedacht. Het heet het zomerhopper | loudness -15.0 LUFS (doel -18) | gerepareerd (-3 dB) |
| laag | `radio/radio/nieuws/nw_land_026.mp3` | Omroeper Hayo Prins | De zon staat vandaag laat op en gaat laat onder. Een goede dag voor wie veel te doen heeft | loudness -20.6 LUFS (doel -18) | gerepareerd (+1 dB) |
| laag | `radio/radio/nieuws/nw_land_043.mp3` | Omroeper Hayo Prins | In Zoutkamp is de garnalenvloot teruggekeerd. De garnalen lijken tevreden, de vissers ook, | loudness -21.4 LUFS (doel -18) | gerepareerd (+3 dB) |
| laag | `radio/radio/nieuws/nw_land_043.mp3` | Omroeper Hayo Prins | In Zoutkamp is de garnalenvloot teruggekeerd. De garnalen lijken tevreden, de vissers ook, | grondtoon 110 Hz tegen 148 Hz voor deze figuur (-5.2 halve tonen) | luisteren |
| laag | `radio/radio/nieuws/nw_nacht_004.mp3` | Nieuwslezeres Maaike | Een nachtbus rijdt door Paddepoel met zes mensen en een lied. Niemand weet wie het zingt,  | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `radio/radio/nieuws/nw_stad_012.mp3` | Omroeper Hayo Prins | De hardlooprit door het Noorderplantsoen trok tweehonderd lopers. De winnaar was er na twi | grondtoon 200 Hz tegen 148 Hz voor deze figuur (5.2 halve tonen) | luisteren |
| laag | `radio/radio/nieuws/nw_stad_015.mp3` | Omroeper Hayo Prins | De jeugd van Oosterpark speelde gisteren drie wedstrijden tegelijk. Niemand weet wie er wo | grondtoon 211 Hz tegen 148 Hz voor deze figuur (6.1 halve tonen) | luisteren |
| laag | `radio/radio/nieuws/nw_stad_031.mp3` | Omroeper Hayo Prins | Verkeer. De Krolbrug is open voor een zeilboot en dicht voor de rest. Het duurt ongeveer z | grondtoon 211 Hz tegen 148 Hz voor deze figuur (6.1 halve tonen) | luisteren |
| laag | `radio/radio/nieuws/nw_stad_046.mp3` | Omroeper Hayo Prins | Lauwersoog meldt een bijzondere zeehond. Hij kijkt nieuwsgierig naar het publiek, het publ | loudness -20.7 LUFS (doel -18) | gerepareerd (+0.5 dB) |
| laag | `radio/radio/nieuws/nw_zwaar_008.mp3` | Omroeper Hayo Prins | In Helpman is een winkel in leren jassen failliet gegaan, omdat het te warm was. Ze zijn e | loudness -20.6 LUFS (doel -18) | gerepareerd (+1.3 dB) |
| laag | `radio/radio/nieuws/nw_zwaar_008.mp3` | Omroeper Hayo Prins | In Helpman is een winkel in leren jassen failliet gegaan, omdat het te warm was. Ze zijn e | grondtoon 103 Hz tegen 148 Hz voor deze figuur (-6.4 halve tonen) | luisteren |
| laag | `radio/radio/nieuws/nw_zwaar_014.mp3` | Omroeper Hayo Prins | Een worstelaar uit Stad nam het op tegen een stier. De stier won, maar de worstelaar bleef | loudness -21.1 LUFS (doel -18) | gerepareerd (+2 dB) |
| laag | `radio/radio/nieuws/nw_zwaar_024.mp3` | Omroeper Hayo Prins | Boven de Dollard hangt een zware, rode zon. Wie er naar kijkt, hoort vanzelf een gitaarsol | loudness -20.8 LUFS (doel -18) | gerepareerd (+2.8 dB) |
| laag | `radio/radio/nieuws/nw_zwaar_046.mp3` | Omroeper Hayo Prins | Op het Wad worden zware lieren getest voor een nieuwe sleepboot. De zeehonden kijken toe,  | loudness -20.6 LUFS (doel -18) | gerepareerd (+2.5 dB) |
| laag | `radio/radio/nieuws/nw_zwaar_047.mp3` | Omroeper Hayo Prins | In Zuidhorn is de voorste rij van het concert al om negen uur bezet. De vorige rij is nog  | loudness -15.4 LUFS (doel -18) | gerepareerd (-2.6 dB) |
| laag | `radio/radio/nieuws/nw_zwaar_051.mp3` | Omroeper Hayo Prins | Wereldnieuws, rauw. In Finland is een orkest begonnen met een concert van drie dagen. Het  | loudness -20.6 LUFS (doel -18) | gerepareerd (+0.6 dB) |
| laag | `radio/radio/nieuws/nw_zwaar_051.mp3` | Omroeper Hayo Prins | Wereldnieuws, rauw. In Finland is een orkest begonnen met een concert van drie dagen. Het  | grondtoon 107 Hz tegen 148 Hz voor deze figuur (-5.7 halve tonen) | luisteren |
| laag | `radio/radio/nieuws/nw_zwaar_056.mp3` | Omroeper Hayo Prins | In Rusland is een oud schip omgebouwd tot concertzaal. De zaal is bijzonder koel, de muzie | grondtoon 110 Hz tegen 148 Hz voor deze figuur (-5.2 halve tonen) | luisteren |
| laag | `radio/radio/reclame/sp_018.mp3` | Reclamestem Bas | Frituur Vet & Lekker in Oosterpark! Vers uit het vet, met of zonder. Een kroket die gaat,  | grondtoon 235 Hz tegen 167 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `radio/radio/reclame/sp_030.mp3` | Reclamestem Bas | Stad vanaf het water! Bootje Huren verhuurt alles wat drijft en een paar dingen die dat no | grondtoon 235 Hz tegen 167 Hz voor deze figuur (6.0 halve tonen) | luisteren |
| laag | `radio/radio/reclame/sp_039.mp3` | Reclamestem Zonnetje | Dorpshuis Noord in Winsum: de buurt komt samen, de koffie is warm en de stoelen zijn nooit | loudness -15.3 LUFS (doel -18) | gerepareerd (-2.7 dB) |
| laag | `radio/radio/reclame/sp_047.mp3` | Reclamestem Zonnetje | Knip & Kuif in Oosterpark: een zachte hand, een warme handdoek en een knipbeurt die u nog  | loudness -20.6 LUFS (doel -18) | gerepareerd (+2 dB) |

## Wat niet gemeten of gehoord is

- Er is geen clip beluisterd; dit is een instrumentmeting. Uitspraakfouten, verkeerde toon en verkeerde woorden blijven onzichtbaar. Voor spraakfouten is er `scripts/audio/spraak_fouten_scan.mjs`.
- De grondtoonmeting geeft bij hoge of schorre stemmen octaaffouten; de lijst met grondtoonmeldingen is een luisterlijst, geen heropnamelijst.
- De 3 clips van de bank `test` en de clips korter dan 1,5 s zijn niet genormaliseerd (loudness is bij korte clips onbetrouwbaar).
- Na de reparatie is een steekproef van 3 herstelde clips opnieuw gemeten: -22,1 naar -19,3 LUFS, -15,1 naar -18,4 en -20,8 naar -19,9 (alle binnen 2,5 LU van -18, true peak onder -1,9 dBTP). De limiter en het opnieuw coderen laten de uitkomst een tot twee LU van het doel liggen. Niet alle 270 clips zijn opnieuw gemeten.

Samen spelen: geen spelregel gewijzigd; het zijn dezelfde clips met een andere volume, per speler lokaal afgespeeld.
