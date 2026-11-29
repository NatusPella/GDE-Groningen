# TTS-opnamelijst #735: definitieve lijst van deze ronde

Gegenereerd door `node scripts/tts_opnamelijst.mjs` uit `game/storydata/script.json`, `scripts/tts_lines.json`, `scripts/gronings_spoken.json` en `scripts/tts_cast.mjs`. Niet met de hand aanpassen; draai `node scripts/tts_opnamelijst.mjs --check` om te zien of deze lijst achterloopt.

**Stand van deze bronnen:** 161 clips staan klaar in de wachtrij (`scripts/tts_lines.json`), 373 verhaalregels wachten nog (0 op een stemkeuze, 373 op een Groningse spreektekst). Samen **534 regels/clips**. De 37 bewust stille appjes (`channel: app-stil`) staan er niet op.

> Het issue #735 noemt 670 regels/671 clips (stand 6-11-2026). De scripts zijn de bron: inmiddels zijn er regels bijgekomen of opgenomen, dus deze lijst telt wat de code nu zegt. Zie "Verschil met #735" onderaan.

## Route (LiteLLM, #689)

- Endpoint: `https://litellm.natuspella.nl/v1beta/interactions` (de gateway van de eigenaar; `LITELLM_BASE_URL` overschrijft het adres).
- Modelalias: `google/gemini-3.8-flash-lite-tts`; stem en stijl komen per regel uit de wachtrij.
- De sleutel staat **niet** in de repo: de eigenaar zet `LITELLM_API_KEY` in zijn eigen `.env` (gitignored, `GDE_ENV` wijst naar een andere plek) of in de omgeving. Deze lijst leest `.env` niet en print geen sleutel.
- Batchcommando (wat de runbook gebruikt): `python3 scripts/tts_lines.py --budget 2.5`; de exacte curl per regel staat in `TTS-OPNAMELIJST-735.jsonl` (kolom `curl`).

## 1. Klaar om op te nemen (in de wachtrij)

| # | Bron (scène) | Stem | Bestandsnaam | Commando |
|---|---|---|---|---|
| 1 | h4y-markt | Tante Aaltje (Achernar) | `lines/tante_aaltje/dat_alles_per_gram_moet_op_de_gr_b33e79fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #1 |
| 2 | h4y-markt | Tante Aaltje (Achernar) | `lines/tante_aaltje/kaas_aardappelen_bessen_netjes_n_4b5f4c0b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #2 |
| 3 | h4y-markt | Tante Aaltje (Achernar) | `lines/tante_aaltje/fijn_wie_goed_weegt_krijgt_van_m_11ce9787.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #3 |
| 4 | h11y-plan | Anita (Callirrhoe) | `lines/anita/wij_halen_het_zelf_fb568218.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #4 |
| 5 | h11y-proef | Beppe (Aoede) | `lines/beppe/jongens_ik_proef_niets_als_ik_we_efd486b9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #5 |
| 6 | h11y-proef | Beppe (Aoede) | `lines/beppe/te_zout_dat_is_van_tammo_8ed7f99d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #6 |
| 7 | h11y-proef | Anita (Callirrhoe) | `lines/anita/dan_beginnen_we_bij_de_robotkok__7075f910.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #7 |
| 8 | h11y-jury | Anita (Callirrhoe) | `lines/anita/bediening_telt_dus_ook_mee_4db1ada4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #8 |
| 9 | h11y-brief | Anita (Callirrhoe) | `lines/anita/en_wie_heeft_het_wel_bedacht_8180c13a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #9 |
| 10 | h12y-bewaking | Anita (Callirrhoe) | `lines/anita/wij_zijn_van_het_museum_een_beet_78a27ef7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #10 |
| 11 | h12y-bewaking | Anita (Callirrhoe) | `lines/anita/en_de_achterdeur_5cd5cbfa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #11 |
| 12 | h12y-bewaking | Anita (Callirrhoe) | `lines/anita/dank_je_wel_dat_is_precies_wat_w_08bb1d43.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #12 |
| 13 | h12y-omroep | Anita (Callirrhoe) | `lines/anita/hij_zegt_het_zo_vaak_dat_het_bij_074476de.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #13 |
| 14 | h3x-pakketten | Anita (Callirrhoe) | `lines/anita/en_jij_kijkt_naar_ons_4becb2bc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #14 |
| 15 | h3x-soep | Anita (Callirrhoe) | `lines/anita/beppe_je_fietst_elke_dag_8b35627f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #15 |
| 16 | h3x-soep | Beppe (Aoede) | `lines/beppe/vandaag_niet_er_is_een_soepkeuke_462f58ab.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #16 |
| 17 | h3x-soep | Beppe (Aoede) | `lines/beppe/genoeg_eet_daarna_een_boterham_88264de9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #17 |
| 18 | h3x-dobbe | Anita (Callirrhoe) | `lines/anita/wie_is_dobbe_4cc11d91.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #18 |
| 19 | h3x-dobbe | Anita (Callirrhoe) | `lines/anita/en_jij_zegt_niks_over_de_standpl_8ce77eda.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #19 |
| 20 | h3x-krant | Anita (Callirrhoe) | `lines/anita/wij_bezorgen_ze_wel_8c566006.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #20 |
| 21 | h3x-verhuizing | Anita (Callirrhoe) | `lines/anita/en_wij_hebben_een_bus_a98a549d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #21 |
| 22 | h3x-balie | Anita (Callirrhoe) | `lines/anita/een_gat_d200d6c8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #22 |
| 23 | h3x-kamerkoning | Floris Veltman (Schedar) | `lines/floris_veltman/in_kamerkoning_is_het_al_een_wee_b10a1ef6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #23 |
| 24 | h3x-kamerkoning | Anita (Callirrhoe) | `lines/anita/het_is_augustus_a3ec6bd4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #24 |
| 25 | h3x-kamerkoning | Floris Veltman (Schedar) | `lines/floris_veltman/binnen_is_het_ook_augustus_de_ve_27bd6d04.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #25 |
| 26 | h3x-kamerkoning | Anita (Callirrhoe) | `lines/anita/dat_is_een_baan_a8568c2d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #26 |
| 27 | h3x-label | Anita (Callirrhoe) | `lines/anita/dat_kan_tammo_80807ec1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #27 |
| 28 | h6x-training | Anita (Callirrhoe) | `lines/anita/het_plezier_mag_ook_eerst_db379bae.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #28 |
| 29 | h6x-training.2 | Anita (Callirrhoe) | `lines/anita/ik_speel_links_336f4954.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #29 |
| 30 | h6x-folders.2 | Anita (Callirrhoe) | `lines/anita/zijn_de_shirts_er_650138ac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #30 |
| 31 | h6x-oefenduel | Hilbrand (Sadachbia) | `lines/hilbrand/ik_schrijf_het_op_ik_schrijf_all_405af425.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #31 |
| 32 | h6x-oefenduel | Anita (Callirrhoe) | `lines/anita/wat_schrijf_je_dan_d9979c6b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #32 |
| 33 | h6x-oefenduel | Hilbrand (Sadachbia) | `lines/hilbrand/wat_ik_ervan_vind_pas_na_afloop_61366092.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #33 |
| 34 | h6x-oefenduel | Anita (Callirrhoe) | `lines/anita/dat_zeg_je_altijd_voor_een_duel__8824fc05.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #34 |
| 35 | h6x-oefenduel.2 | Hilbrand (Sadachbia) | `lines/hilbrand/ik_schrijf_een_talent_nog_niet_b_e1a1b8e9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #35 |
| 36 | h6x-oefenduel.2 | Hilbrand (Sadachbia) | `lines/hilbrand/nee_dan_word_je_bewust_aca673b6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #36 |
| 37 | h6x-kantine | Anita (Callirrhoe) | `lines/anita/waarom_doet_niemand_anders_dit_c4aa70a8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #37 |
| 38 | h6x-kantine | Anita (Callirrhoe) | `lines/anita/dat_beantwoordt_mijn_vraag_niet_e71f3e05.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #38 |
| 39 | h6x-kantine.2 | Anita (Callirrhoe) | `lines/anita/de_selderij_was_tammo_s_idee_3357bd41.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #39 |
| 40 | h6x-bekerduel | Anita (Callirrhoe) | `lines/anita/dat_zeg_ik_tegen_mezelf_het_help_0255afa0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #40 |
| 41 | h6x-bekerduel.2 | Hilbrand (Sadachbia) | `lines/hilbrand/ik_schrijf_ze_verdient_een_grote_2b1ebf51.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #41 |
| 42 | h6x-bekerduel.2 | Anita (Callirrhoe) | `lines/anita/veendam_3bfcf6ae.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #42 |
| 43 | h6x-bekerduel.2 | Hilbrand (Sadachbia) | `lines/hilbrand/dat_was_het_veld_waar_ik_aan_dac_fb98a651.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #43 |
| 44 | h7x-lijn | Annemarie (Despina) | `lines/annemarie/drie_ritten_op_de_lijn_winsum_op_cf10dfe6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #44 |
| 45 | h7x-lijn | Anita (Callirrhoe) | `lines/anita/en_als_het_druk_is_232b0c12.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #45 |
| 46 | h7x-lijn.2 | Annemarie (Despina) | `lines/annemarie/drie_ritten_alle_haltes_geen_min_23d2ddf3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #46 |
| 47 | h7x-lijn.2 | Annemarie (Despina) | `lines/annemarie/je_bent_geen_haltewachter_meer_j_ec57bff3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #47 |
| 48 | h7x-lijn.2 | Annemarie (Despina) | `lines/annemarie/nu_wel_op_het_rooster_b53e33a0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #48 |
| 49 | h7x-schoolrit | Annemarie (Despina) | `lines/annemarie/drie_ritten_met_de_zomerschool_a_ae2739f4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #49 |
| 50 | h7x-schoolrit | Anita (Callirrhoe) | `lines/anita/hoeveel_zijn_het_dc3c483b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #50 |
| 51 | h7x-schoolrit | Annemarie (Despina) | `lines/annemarie/meer_dan_je_denkt_minder_dan_je__6cb4fb67.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #51 |
| 52 | h7x-schoolrit | Annemarie (Despina) | `lines/annemarie/dat_zijn_er_achtentwintig_veel_p_99cf48ad.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #52 |
| 53 | h7x-schoolrit | Anita (Callirrhoe) | `lines/anita/rijd_rustig_zegt_dries_c41f44d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #53 |
| 54 | h7x-schoolrit.2 | Annemarie (Despina) | `lines/annemarie/achtentwintig_kinderen_achtentwi_caff6bb5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #54 |
| 55 | h7x-schoolrit.2 | Annemarie (Despina) | `lines/annemarie/je_rijdt_stil_je_remt_zacht_dat__ca03df08.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #55 |
| 56 | h7x-nachttaxi | Anita (Callirrhoe) | `lines/anita/waar_woont_ze_df31ea95.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #56 |
| 57 | h7x-nachttaxi.2 | Annemarie (Despina) | `lines/annemarie/drie_ritten_niemand_gemist_wassi_30fa85f7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #57 |
| 58 | h7x-nachttaxi.2 | Annemarie (Despina) | `lines/annemarie/dat_is_veel_voor_wassink_je_bent_5eeed28b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #58 |
| 59 | h7x-spoor | Jochem Luiken (Rasalgethi) | `lines/jochem_luiken/twee_ritten_kijk_wat_er_in_de_tr_5a51ba91.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #59 |
| 60 | h7x-spoor | Anita (Callirrhoe) | `lines/anita/wat_moet_ik_zien_785f99a8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #60 |
| 61 | h7x-spoor | Jochem Luiken (Rasalgethi) | `lines/jochem_luiken/dan_heb_je_het_goed_gezien_53b05a4b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #61 |
| 62 | h7x-spoor | Anita (Callirrhoe) | `lines/anita/en_de_dienstregeling_ad5ab679.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #62 |
| 63 | h7x-spoor | Jochem Luiken (Rasalgethi) | `lines/jochem_luiken/die_klopt_soms_779e382d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #63 |
| 64 | h7x-spoor.2 | Jochem Luiken (Rasalgethi) | `lines/jochem_luiken/twee_ritten_je_keek_uit_het_raam_6f49e8e5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #64 |
| 65 | h7x-spoor.2 | Anita (Callirrhoe) | `lines/anita/ik_keek_naar_tammo_die_uit_het_r_3d865928.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #65 |
| 66 | h7x-spoor.2 | Jochem Luiken (Rasalgethi) | `lines/jochem_luiken/dan_zie_je_meer_dan_ik_je_bent_k_0f05220b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #66 |
| 67 | h7x-spoor.2 | Jochem Luiken (Rasalgethi) | `lines/jochem_luiken/het_is_een_knipper_dat_is_genoeg_d00dee1b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #67 |
| 68 | h7x-dienstrooster | Annemarie (Despina) | `lines/annemarie/vier_ritten_de_laatste_van_de_we_e6ce70d2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #68 |
| 69 | h7x-dienstrooster.2 | Annemarie (Despina) | `lines/annemarie/je_bent_dienstroosterheld_het_st_0902bf1d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #69 |
| 70 | h7x-dienstrooster.2 | Anita (Callirrhoe) | `lines/anita/ik_hang_de_sleutel_aan_de_bus_da_7d7d51f1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #70 |
| 71 | h8x-rondvaart | Anita (Callirrhoe) | `lines/anita/lachen_861532fb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #71 |
| 72 | h8x-rondvaart.2 | Noor (Autonoe) | `lines/noor/drie_boten_drie_keer_vol_een_toe_6b665acb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #72 |
| 73 | h8x-rondvaart.2 | Anita (Callirrhoe) | `lines/anita/je_lachte_bij_de_brug_ca636f1e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #73 |
| 74 | h8x-tour | Noor (Autonoe) | `lines/noor/de_lange_tour_elke_brug_heeft_ee_ade40edb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #74 |
| 75 | h8x-tour | Anita (Callirrhoe) | `lines/anita/hoeveel_bruggen_zijn_het_2d761e95.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #75 |
| 76 | h8x-tour | Noor (Autonoe) | `lines/noor/eenentwintig_met_drie_die_niet_b_fdea6426.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #76 |
| 77 | h8x-tour | Noor (Autonoe) | `lines/noor/een_mevrouw_uit_zwolle_wees_ze_a_e52d596d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #77 |
| 78 | h8x-tour | Anita (Callirrhoe) | `lines/anita/dan_sturen_wij_er_omheen_fec91267.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #78 |
| 79 | h8x-tour.2 | Noor (Autonoe) | `lines/noor/drie_keer_de_lange_tour_ik_ken_n_6fee29da.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #79 |
| 80 | h8x-tour.2 | Anita (Callirrhoe) | `lines/anita/je_vertelde_ze_met_een_gezicht_869380b2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #80 |
| 81 | h8x-tour.2 | Noor (Autonoe) | `lines/noor/ik_moet_geloofwaardig_zijn_de_me_09171604.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #81 |
| 82 | h8x-tour.2 | Noor (Autonoe) | `lines/noor/voor_het_geloofwaardige_jullie_z_db30d9d7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #82 |
| 83 | h8x-veer | Anita (Callirrhoe) | `lines/anita/echt_b18788f1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #83 |
| 84 | h8x-veer | Anita (Callirrhoe) | `lines/anita/dat_is_veel_e8b75389.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #84 |
| 85 | h8x-veer.2 | Anita (Callirrhoe) | `lines/anita/ik_was_bijna_een_fiets_kwijt_9945e842.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #85 |
| 86 | h8x-wad | De loods (Achird) | `lines/de_loods/loods_voor_de_lauwerszee_wie_vaa_d4325098.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #86 |
| 87 | h8x-wad | Anita (Callirrhoe) | `lines/anita/wij_de_nieuwe_schipper_adac5508.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #87 |
| 88 | h8x-wad | De loods (Achird) | `lines/de_loods/dan_zeg_ik_het_kort_houd_je_aan__ea46ea9f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #88 |
| 89 | h8x-wad.2 | De loods (Achird) | `lines/de_loods/twee_tochten_geen_zandplaat_gera_8525553b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #89 |
| 90 | h8x-wad.2 | Anita (Callirrhoe) | `lines/anita/hij_zei_het_niet_zo_13c2552d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #90 |
| 91 | h8x-binnenvaart | Anita (Callirrhoe) | `lines/anita/waarom_niet_7a0831c5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #91 |
| 92 | h8x-binnenvaart.2 | Anita (Callirrhoe) | `lines/anita/bijna_1638a764.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #92 |
| 93 | h10x-bieten | Tante Aaltje (Achernar) | `lines/tante_aaltje/bieten_drie_rondes_en_ze_liggen__03f374b8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #93 |
| 94 | h10x-bieten | Anita (Callirrhoe) | `lines/anita/het_weer_slaat_nooit_om_het_is_z_95192a09.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #94 |
| 95 | h10x-bieten | Tante Aaltje (Achernar) | `lines/tante_aaltje/dat_zeg_ik_ook_maar_de_bieten_lu_8f955326.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #95 |
| 96 | h10x-bieten | Tante Aaltje (Achernar) | `lines/tante_aaltje/je_pakt_thee_je_zet_hem_neer_je__e87867f2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #96 |
| 97 | h10x-bieten | Anita (Callirrhoe) | `lines/anita/dat_is_zijn_rol_00c12ccc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #97 |
| 98 | h10x-bieten | Tante Aaltje (Achernar) | `lines/tante_aaltje/elke_boerderij_heeft_er_een_680198ba.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #98 |
| 99 | h10x-bieten.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/drie_rondes_geen_bietje_vergeten_a9676101.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #99 |
| 100 | h10x-bieten.2 | Anita (Callirrhoe) | `lines/anita/ik_zag_er_een_achterblijven_9600ed8b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #100 |
| 101 | h10x-bieten.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/die_is_voor_de_mus_hij_heeft_ook_26436222.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #101 |
| 102 | h10x-bieten.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/dan_heb_je_goed_gewerkt_dat_noem_7aae8fda.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #102 |
| 103 | h10x-balen | Tante Aaltje (Achernar) | `lines/tante_aaltje/die_balen_moeten_naar_de_schuur__9c1e4186.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #103 |
| 104 | h10x-balen | Anita (Callirrhoe) | `lines/anita/het_regent_niet_80b5c81c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #104 |
| 105 | h10x-balen | Tante Aaltje (Achernar) | `lines/tante_aaltje/dat_zegt_de_man_op_de_radio_ook__98490992.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #105 |
| 106 | h10x-balen | Tante Aaltje (Achernar) | `lines/tante_aaltje/zwaarder_dan_je_denkt_lichter_da_e0db8cf6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #106 |
| 107 | h10x-balen | Anita (Callirrhoe) | `lines/anita/dat_zeggen_ze_hier_van_alles_f05461cb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #107 |
| 108 | h10x-balen.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/droog_alles_het_mag_nu_regenen_0b90c29f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #108 |
| 109 | h10x-balen.2 | Anita (Callirrhoe) | `lines/anita/er_viel_geen_druppel_814f9c07.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #109 |
| 110 | h10x-balen.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/dan_hebben_we_mazzel_gehad_en_ee_1127078e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #110 |
| 111 | h10x-balen.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/dat_is_de_bedoeling_dan_weet_je__08d848ef.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #111 |
| 112 | h10x-boerderij | Tante Aaltje (Achernar) | `lines/tante_aaltje/je_moeder_wil_zien_wat_jij_kunt__25fcfd4f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #112 |
| 113 | h10x-boerderij | Anita (Callirrhoe) | `lines/anita/ze_kijkt_al_50be387d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #113 |
| 114 | h10x-boerderij | Tante Aaltje (Achernar) | `lines/tante_aaltje/ze_kijkt_altijd_dat_is_haar_werk_542f3372.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #114 |
| 115 | h10x-boerderij | Tante Aaltje (Achernar) | `lines/tante_aaltje/drie_rondes_melken_voeren_de_kip_94b93f46.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #115 |
| 116 | h10x-boerderij | Anita (Callirrhoe) | `lines/anita/ik_heb_het_met_de_ogen_dicht_ged_e8de5d27.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #116 |
| 117 | h10x-boerderij | Tante Aaltje (Achernar) | `lines/tante_aaltje/doe_het_nu_met_de_ogen_open_af604f0e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #117 |
| 118 | h10x-boerderij.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/je_moeder_knikte_dat_is_meer_dan_00e9061a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #118 |
| 119 | h10x-boerderij.2 | Anita (Callirrhoe) | `lines/anita/ze_knikte_naar_tammo_b76086cd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #119 |
| 120 | h10x-boerderij.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/naar_de_emmer_die_je_droeg_maar__976cb5f8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #120 |
| 121 | h10x-boerderij.2 | Anita (Callirrhoe) | `lines/anita/het_is_een_begin_b5569fea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #121 |
| 122 | h10x-stand | Sander Poelman (Puck) | `lines/sander_poelman/een_stand_naast_de_euroborg_mijn_3723275d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #122 |
| 123 | h10x-stand | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/er_hangt_een_bord_er_is_een_stem_4ee926c3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #123 |
| 124 | h10x-stand | Anita (Callirrhoe) | `lines/anita/wat_is_het_probleem_2b20f4a1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #124 |
| 125 | h10x-stand | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/de_rij_is_langer_dan_de_vergunni_ffecd651.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #125 |
| 126 | h10x-stand | Sander Poelman (Puck) | `lines/sander_poelman/dat_noem_ik_klantvriendelijk_8b02cc53.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #126 |
| 127 | h10x-stand.2 | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/drie_rondes_de_rij_is_binnen_de__8542bdd0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #127 |
| 128 | h10x-stand.2 | Sander Poelman (Puck) | `lines/sander_poelman/ik_had_verwacht_dat_het_erger_zo_23ed02a1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #128 |
| 129 | h10x-stand.2 | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/dat_verwachtte_ik_ook_ik_ben_tel_0c877304.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #129 |
| 130 | h10x-stand.2 | Anita (Callirrhoe) | `lines/anita/je_klinkt_blij_c4006436.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #130 |
| 131 | h10x-stand.2 | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/dat_is_een_professionele_stem_68a80338.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #131 |
| 132 | h10x-feest | Sander Poelman (Puck) | `lines/sander_poelman/de_studenten_zoeken_schenkers_dr_a9fe982b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #132 |
| 133 | h10x-feest | Anita (Callirrhoe) | `lines/anita/en_we_krijgen_821b4d2e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #133 |
| 134 | h10x-feest | Sander Poelman (Puck) | `lines/sander_poelman/fooi_en_verhalen_4a4b2a67.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #134 |
| 135 | h10x-feest | Hilbrand (Sadachbia) | `lines/hilbrand/ik_schrijf_het_ook_op_voor_de_kr_00217385.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #135 |
| 136 | h10x-feest | Hilbrand (Sadachbia) | `lines/hilbrand/mijn_eigen_het_schrift_ee830273.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #136 |
| 137 | h10x-feest.2 | Sander Poelman (Puck) | `lines/sander_poelman/drie_rondes_niemand_viel_in_de_v_1735bf4c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #137 |
| 138 | h10x-feest.2 | Hilbrand (Sadachbia) | `lines/hilbrand/ik_schrijf_een_goede_avond_zonde_ebff69d5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #138 |
| 139 | h10x-feest.2 | Anita (Callirrhoe) | `lines/anita/dat_is_nieuw_voor_ons_f374dd88.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #139 |
| 140 | h10x-feest.2 | Sander Poelman (Puck) | `lines/sander_poelman/dan_moeten_we_dat_vaker_doen_f577c9a2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #140 |
| 141 | h9-kip | Anita (Callirrhoe) | `banter/h16-pass-ruzie_4_a_bcce6f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #141 |
| 142 | h9-reddingspost | Anita (Callirrhoe) | `lines/anita/wij_komen_terug_als_de_heli_er_i_589a962d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #142 |
| 143 | h9-wadgids | Anita (Callirrhoe) | `lines/anita/wij_zijn_gestuurd_door_menno_van_0b0764e1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #143 |
| 144 | h9-wadgids | Anita (Callirrhoe) | `lines/anita/is_het_veilig_70d4ab0b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #144 |
| 145 | h9-wadgids | Anita (Callirrhoe) | `lines/anita/wat_als_het_water_terugkomt_40259d40.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #145 |
| 146 | h9-zeehonden | Anita (Callirrhoe) | `lines/anita/ze_zien_er_tevreden_uit_16f3fc1d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #146 |
| 147 | h9-zeehonden | Anita (Callirrhoe) | `lines/anita/je_hebt_je_handen_in_je_zakken_8309ddce.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #147 |
| 148 | h9-zeehonden | Anita (Callirrhoe) | `lines/anita/wat_een_rust_je_kunt_het_bijna_h_8bf9c91f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #148 |
| 149 | h9-dijkgraaf | Anita (Callirrhoe) | `lines/anita/goedenavond_is_dit_de_dijkgraaf_3fcad153.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #149 |
| 150 | h9-dijkgraaf | Anita (Callirrhoe) | `lines/anita/wat_zegt_ze_nu_7030f0d5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #150 |
| 151 | h9-dijkgraaf | Anita (Callirrhoe) | `lines/anita/dus_de_dijk_is_veilig_30a6b6dd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #151 |
| 152 | h9-veer | Anita (Callirrhoe) | `lines/anita/wij_wachten_alleen_jij_zei_dat_d_0ecdaef3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #152 |
| 153 | h9-veer | Anita (Callirrhoe) | `lines/anita/hoe_lang_wacht_jij_al_5aecc014.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #153 |
| 154 | h9-veer | Anita (Callirrhoe) | `lines/anita/mag_ik_op_de_kade_gaan_zitten_64774641.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #154 |
| 155 | h9-veer | Anita (Callirrhoe) | `lines/anita/groot_en_grijs_maar_ik_blijf_nog_8cf75fd0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #155 |
| 156 | h9-vogelhut | Anita (Callirrhoe) | `lines/anita/kijk_de_melkweg_05c8f784.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #156 |
| 157 | h9-vogelhut | Anita (Callirrhoe) | `lines/anita/zeg_eens_wat_047418e3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #157 |
| 158 | h9-vogelhut | Anita (Callirrhoe) | `lines/anita/dat_is_acht_keer_deze_week_dat_j_3d85a64c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #158 |
| 159 | h9-vogelhut | Anita (Callirrhoe) | `lines/anita/je_telt_mee_1b7c74bf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #159 |
| 160 | h9-vogelhut | Anita (Callirrhoe) | `lines/anita/zou_het_hier_altijd_zo_stil_zijn_e373cbc6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #160 |
| 161 | h9-vogelhut | Anita (Callirrhoe) | `lines/anita/dan_blijf_ik_ook_d8668255.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #161 |

De wachtrij heeft 161 clips (2 manifest(en): lines, banter).

## 2. Wacht op een Groningse spreektekst of stemkeuze

| Stap | Reden | Regels |
|---|---|---|
| h10x-balen | Groningse spreektekst ontbreekt | 2 |
| h10x-bieten | Groningse spreektekst ontbreekt | 2 |
| h10x-boerderij | Groningse spreektekst ontbreekt | 2 |
| h10x-feest | Groningse spreektekst ontbreekt | 2 |
| h10x-stand | Groningse spreektekst ontbreekt | 1 |
| h11y-brief | Groningse spreektekst ontbreekt | 5 |
| h11y-jury | Groningse spreektekst ontbreekt | 7 |
| h11y-plan | Groningse spreektekst ontbreekt | 6 |
| h11y-proef | Groningse spreektekst ontbreekt | 4 |
| h12y-bewaking | Groningse spreektekst ontbreekt | 6 |
| h12y-omroep | Groningse spreektekst ontbreekt | 6 |
| h14-kanaal | Groningse spreektekst ontbreekt | 9 |
| h14-terapel | Groningse spreektekst ontbreekt | 11 |
| h3-borrel | Groningse spreektekst ontbreekt | 3 |
| h3-concierge | Groningse spreektekst ontbreekt | 7 |
| h3-fiets | Groningse spreektekst ontbreekt | 2 |
| h3-koos | Groningse spreektekst ontbreekt | 8 |
| h3-plantsoen | Groningse spreektekst ontbreekt | 7 |
| h3x-balie | Groningse spreektekst ontbreekt | 5 |
| h3x-dobbe | Groningse spreektekst ontbreekt | 5 |
| h3x-kamerkoning | Groningse spreektekst ontbreekt | 1 |
| h3x-krant | Groningse spreektekst ontbreekt | 5 |
| h3x-label | Groningse spreektekst ontbreekt | 5 |
| h3x-pakketten | Groningse spreektekst ontbreekt | 5 |
| h3x-soep | Groningse spreektekst ontbreekt | 1 |
| h3x-verhuizing | Groningse spreektekst ontbreekt | 5 |
| h4y-eieren | Groningse spreektekst ontbreekt | 6 |
| h4y-markt | Groningse spreektekst ontbreekt | 2 |
| h5-loonwerker | Groningse spreektekst ontbreekt | 8 |
| h5-oogstfeest | Groningse spreektekst ontbreekt | 9 |
| h5-weer | Groningse spreektekst ontbreekt | 11 |
| h5-ypie | Groningse spreektekst ontbreekt | 10 |
| h6-cafe | Groningse spreektekst ontbreekt | 10 |
| h6-scheids | Groningse spreektekst ontbreekt | 10 |
| h6x-bekerduel | Groningse spreektekst ontbreekt | 6 |
| h6x-folders | Groningse spreektekst ontbreekt | 9 |
| h6x-kantine | Groningse spreektekst ontbreekt | 8 |
| h6x-oefenduel | Groningse spreektekst ontbreekt | 5 |
| h6x-training | Groningse spreektekst ontbreekt | 9 |
| h7-toren | Groningse spreektekst ontbreekt | 9 |
| h7x-dienstrooster | Groningse spreektekst ontbreekt | 6 |
| h7x-lijn | Groningse spreektekst ontbreekt | 6 |
| h7x-nachttaxi | Groningse spreektekst ontbreekt | 5 |
| h7x-schoolrit | Groningse spreektekst ontbreekt | 2 |
| h7x-spoor | Groningse spreektekst ontbreekt | 2 |
| h8x-binnenvaart | Groningse spreektekst ontbreekt | 10 |
| h8x-rondvaart | Groningse spreektekst ontbreekt | 7 |
| h8x-tour | Groningse spreektekst ontbreekt | 2 |
| h8x-veer | Groningse spreektekst ontbreekt | 9 |
| h8x-wad | Groningse spreektekst ontbreekt | 7 |
| h9-afslag | Groningse spreektekst ontbreekt | 10 |
| h9-dijkgraaf | Groningse spreektekst ontbreekt | 8 |
| h9-kip | Groningse spreektekst ontbreekt | 8 |
| h9-pont | Groningse spreektekst ontbreekt | 10 |
| h9-reddingspost | Groningse spreektekst ontbreekt | 9 |
| h9-veer | Groningse spreektekst ontbreekt | 8 |
| h9-vogelhut | Groningse spreektekst ontbreekt | 6 |
| h9-wadgids | Groningse spreektekst ontbreekt | 8 |
| h9-zandbank | Groningse spreektekst ontbreekt | 8 |
| h9-zeehonden | Groningse spreektekst ontbreekt | 8 |

Alle 373 regels staan met bron, spreker, stem en beoogde bestandsnaam in `TTS-OPNAMELIJST-735.jsonl` (status `stemkeuze` of `spreektekst`); die kunnen pas in de wachtrij als de stem of de spreektekst er is.

## 3. Technische laadhint (aparte beslissing)

De nieuwe laadhint `"De weg hier wordt nog geladen. Even wachten…"` staat bewust **niet** in de wachtrij: `scripts/voicelines_collect.mjs` zet hem in `TECH_HINTS` (een technische melding, geen stem). Het issue #735 noemt hier 2 clips (Tammo/Anita) voor. Wil de eigenaar die toch, dan is dat een aparte opname en een uitzondering in `TECH_HINTS`; deze lijst telt hem niet mee. (TECH_HINTS bevestigd in de bron.)

## 4. Wat de eigenaar daarna doet

1. `node scripts/tts_opnameronde.mjs --budget 2.5` (vraagt niets en leest geen sleutel; de TTS-module leest de eigenaar-sleutel zelf).
2. `node scripts/build_story_data.mjs` zet de opgenomen regels op voiced (de wrapper doet dit al).
3. `node scripts/voice_coverage.mjs --quiet` moet daarna zonder ontbrekende regels blijven.
4. Deze lijst verversen met `node scripts/tts_opnamelijst.mjs` en het issue #735 bijwerken met de nieuwe stand.

## 5. Verschil met #735

Het issue telt 670 regels/671 clips (67 klaar + 604 wachtend, plus de laadhint van 2 clips). De huidige bronnen geven 534 regels/clips: 161 klaar + 373 wachtend. Dat verschil komt doordat `script.json`, `gronings_spoken.json` en de opnames sinds 6-11 zijn bijgewerkt; deze lijst volgt de code, niet het issue.
