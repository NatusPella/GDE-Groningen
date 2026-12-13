# TTS-opnamelijst #735: definitieve lijst van deze ronde

Gegenereerd door `node scripts/tts_opnamelijst.mjs` uit `game/storydata/script.json`, `scripts/tts_lines.json`, `scripts/gronings_spoken.json` en `scripts/tts_cast.mjs`. Niet met de hand aanpassen; draai `node scripts/tts_opnamelijst.mjs --check` om te zien of deze lijst achterloopt.

**Stand van deze bronnen:** 903 clips staan klaar in de wachtrij (`scripts/tts_lines.json`), 12 verhaalregels wachten nog (0 op een stemkeuze, 12 op een Groningse spreektekst). Samen **915 regels/clips**. De 37 bewust stille appjes (`channel: app-stil`) staan er niet op.

> Het issue #735 noemt 670 regels/671 clips (stand 6-11-2026). De scripts zijn de bron: inmiddels zijn er regels bijgekomen of opgenomen, dus deze lijst telt wat de code nu zegt. Zie "Verschil met #735" onderaan.

## Route (LiteLLM, #689)

- Endpoint: `https://litellm.natuspella.nl/v1beta/interactions` (de gateway van de eigenaar; `LITELLM_BASE_URL` overschrijft het adres).
- Modelalias: `google/gemini-3.8-flash-lite-tts`; stem en stijl komen per regel uit de wachtrij.
- De sleutel staat **niet** in de repo: de eigenaar zet `LITELLM_API_KEY` in zijn eigen `.env` (gitignored, `GDE_ENV` wijst naar een andere plek) of in de omgeving. Deze lijst leest `.env` niet en print geen sleutel.
- Batchcommando (wat de runbook gebruikt): `python3 scripts/tts_lines.py --budget 2.5`; de exacte curl per regel staat in `TTS-OPNAMELIJST-735.jsonl` (kolom `curl`).

## 1. Klaar om op te nemen (in de wachtrij)

| # | Bron (scène) | Stem | Bestandsnaam | Commando |
|---|---|---|---|---|
| 1 | M11.1 | Tammo (Orus) | `lines/tammo/twee_75069400.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #1 |
| 2 | M11.1 | Tammo (Orus) | `lines/tammo/springen_van_een_boot_op_een_and_1eca4296.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #2 |
| 3 | M11.1 | Tammo (Orus) | `lines/tammo/hij_luistert_niet_06c97fb8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #3 |
| 4 | M11.2 | Tammo (Orus) | `lines/tammo/groter_dan_ik_dacht_f49a1364.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #4 |
| 5 | M11.3 | Tammo (Orus) | `lines/tammo/een_broodtrommel_geen_bal_01ea8101.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #5 |
| 6 | M11.3 | Tammo (Orus) | `lines/tammo/zijn_oma_pakt_nog_zijn_brood_in_d4b3bbf9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #6 |
| 7 | M11.3 | Tammo (Orus) | `lines/tammo/je_kijkt_raar_8e4db7bd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #7 |
| 8 | M11.4 | Tammo (Orus) | `lines/tammo/waarom_zout_f44286ed.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #8 |
| 9 | M11.5 | Tammo (Orus) | `lines/tammo/dat_zie_ik_9cea6af7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #9 |
| 10 | M11.5 | Tammo (Orus) | `lines/tammo/ik_dacht_dat_dat_een_vlek_was_39651b07.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #10 |
| 11 | M11.5 | Tammo (Orus) | `lines/tammo/groter_dan_een_vlek_14cfba4d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #11 |
| 12 | M11.6 | Tammo (Orus) | `lines/tammo/hier_zat_ik_vroeger_als_het_thui_08798569.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #12 |
| 13 | M11.6 | Tammo (Orus) | `lines/tammo/met_een_zakje_friet_dat_telt_bef2de86.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #13 |
| 14 | M11.6 | Tammo (Orus) | `lines/tammo/die_gaan_toch_niet_onder_020be8db.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #14 |
| 15 | M11.6 | Tammo (Orus) | `lines/tammo/wie_appt_je_nou_weer_f6be9b31.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #15 |
| 16 | M11.6 | Tammo (Orus) | `lines/tammo/nog_steeds_lang_ee926ca9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #16 |
| 17 | M11.7 | Tammo (Orus) | `lines/tammo/ik_ben_geen_schaap_f7287b65.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #17 |
| 18 | M11.7 | Tammo (Orus) | `lines/tammo/drie_emmers_zout_11fa3d13.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #18 |
| 19 | B2 | Tammo (Orus) | `lines/tammo/een_groot_nat_veld_fde19033.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #19 |
| 20 | B2 | Tammo (Orus) | `lines/tammo/dan_is_het_een_groot_nat_erfgoed_30b97353.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #20 |
| 21 | B2 | Tammo (Orus) | `lines/tammo/voor_honderd_mensen_a5bea9be.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #21 |
| 22 | B2 | Tammo (Orus) | `lines/tammo/in_de_stad_hebben_we_de_martinit_440e8896.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #22 |
| 23 | B2 | Tammo (Orus) | `lines/tammo/waarom_ken_je_dit_allemaal_d65e636d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #23 |
| 24 | B2 | Tammo (Orus) | `lines/tammo/tijdens_het_rijden_2a61c644.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #24 |
| 25 | B2 | Tammo (Orus) | `lines/tammo/ik_navigeer_op_gevoel_8e76e445.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #25 |
| 26 | B2.1 | Tammo (Orus) | `lines/tammo/koe_4ab375ce.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #26 |
| 27 | B2.2 | Tammo (Orus) | `lines/tammo/ee_n_f2b225c3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #27 |
| 28 | B2.2 | Tammo (Orus) | `lines/tammo/ee_n_en_zeventig_jaar_a5991b8d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #28 |
| 29 | K1 | Tammo (Orus) | `lines/tammo/je_kijkt_al_een_kwartier_naar_da_76b85b4a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #29 |
| 30 | K1 | Tammo (Orus) | `lines/tammo/zo_langzaam_lees_je_niet_b99ef348.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #30 |
| 31 | K2 | Tammo (Orus) | `lines/tammo/ik_zei_genoeg_95ba89a9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #31 |
| 32 | K2 | Tammo (Orus) | `lines/tammo/voor_mij_was_het_veel_24d24b34.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #32 |
| 33 | K2 | Tammo (Orus) | `lines/tammo/ik_wist_het_al_lang_ik_wist_alle_43c988a0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #33 |
| 34 | K2 | Tammo (Orus) | `lines/tammo/hoeveel_melk_je_in_je_koffie_doe_38ff886d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #34 |
| 35 | K2 | Tammo (Orus) | `lines/tammo/het_is_een_begin_7cd43b40.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #35 |
| 36 | Z1 | Tammo (Orus) | `lines/tammo/je_hoeft_niet_te_schreeuwen_we_s_6e72e156.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #36 |
| 37 | Z1 | Tammo (Orus) | `lines/tammo/veertig_702a0214.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #37 |
| 38 | Z1 | Tammo (Orus) | `lines/tammo/ik_kan_een_boot_sturen_een_keer__6019a10a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #38 |
| 39 | Z1 | Tammo (Orus) | `lines/tammo/wie_zijn_dat_4aea1793.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #39 |
| 40 | Z1 | Tammo (Orus) | `lines/tammo/ik_kijk_naar_de_kade_032acc1a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #40 |
| 41 | Z2 | Tammo (Orus) | `lines/tammo/een_week_en_daarna_18ec5386.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #41 |
| 42 | Z2 | Tammo (Orus) | `lines/tammo/een_spits_van_achtendertig_meter_6b26e798.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #42 |
| 43 | Z3 | Tammo (Orus) | `lines/tammo/we_hebben_geen_haast_81714140.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #43 |
| 44 | Z3 | Tammo (Orus) | `lines/tammo/ik_weet_het_wel_44e31a1c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #44 |
| 45 | M12.1 | Tammo (Orus) | `lines/tammo/een_dokter_met_een_heli_5d52382d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #45 |
| 46 | M12.1 | Tammo (Orus) | `lines/tammo/natuurlijk_hang_i_k_c8f27623.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #46 |
| 47 | M12.1 | Tammo (Orus) | `lines/tammo/ja_dank_je_dat_je_het_vraagt_18ce42db.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #47 |
| 48 | M12.2 | Tammo (Orus) | `banter/id-moi-zacht_1_t_564220.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #48 |
| 49 | M12.2 | Tammo (Orus) | `lines/tammo/een_gewone_vrijdag_eb5ef39d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #49 |
| 50 | M12.3 | Tammo (Orus) | `lines/tammo/de_aktetas_naast_jelle_6f616776.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #50 |
| 51 | M12.3 | Tammo (Orus) | `lines/tammo/ik_hang_ik_hang_echt_985c0d01.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #51 |
| 52 | M12.3 | Tammo (Orus) | `lines/tammo/ik_heb_hem_9d66d72a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #52 |
| 53 | M12.3 | Tammo (Orus) | `lines/tammo/jij_bent_mooi_48ef9aeb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #53 |
| 54 | M12.4 | Tammo (Orus) | `lines/tammo/ik_had_hoogtevrees_a8931daf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #54 |
| 55 | M12.4 | Tammo (Orus) | `lines/tammo/hij_was_mooi_094f9068.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #55 |
| 56 | M12.4 | Tammo (Orus) | `lines/tammo/wat_zit_erin_51510fd5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #56 |
| 57 | M12.4 | Tammo (Orus) | `lines/tammo/en_het_laatste_plakje_a77081ab.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #57 |
| 58 | M13.1 | Tammo (Orus) | `lines/tammo/ee_n_container_tussen_alle_windm_8c652039.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #58 |
| 59 | M13.1 | Tammo (Orus) | `lines/tammo/ze_zijn_bijna_allemaal_rood_42c24a9c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #59 |
| 60 | M13.2 | Tammo (Orus) | `lines/tammo/ik_beweeg_niet_bcbaa034.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #60 |
| 61 | M13.2 | Tammo (Orus) | `lines/tammo/niet_te_voorkomen_9b9a1c70.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #61 |
| 62 | M13.2 | Tammo (Orus) | `lines/tammo/ik_doe_mijn_best_7a77306d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #62 |
| 63 | M13.3 | Tammo (Orus) | `lines/tammo/dan_wil_jelle_het_terug_223a91d7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #63 |
| 64 | M13.3 | Tammo (Orus) | `lines/tammo/een_kantoor_1e9277d7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #64 |
| 65 | M13.3 | Tammo (Orus) | `lines/tammo/prima_fc7cf607.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #65 |
| 66 | O6 | Tammo (Orus) | `lines/tammo/het_is_niet_van_ons_het_is_van_o_88cc7125.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #66 |
| 67 | M14.1 | Tammo (Orus) | `lines/tammo/dat_neem_ik_je_kwalijk_666f8b1b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #67 |
| 68 | M14.1 | Tammo (Orus) | `lines/tammo/ik_voelde_het_0c299bf1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #68 |
| 69 | M14.1 | Tammo (Orus) | `lines/tammo/ik_rij_e57d8c24.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #69 |
| 70 | M14.1 | Tammo (Orus) | `lines/tammo/daar_heb_ik_niks_aan_decfc905.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #70 |
| 71 | M14.2 | Tammo (Orus) | `lines/tammo/oogcontact_gemaakt_hij_gaf_voorr_59a6f295.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #71 |
| 72 | M14.2 | Tammo (Orus) | `lines/tammo/ik_trek_nooit_aan_het_stuur_34bbd078.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #72 |
| 73 | M14.3 | Tammo (Orus) | `lines/tammo/je_ziet_er_goed_uit_met_wind_df9b09ab.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #73 |
| 74 | M14.3 | Tammo (Orus) | `lines/tammo/dat_bedoelde_ik_niet_a36963e4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #74 |
| 75 | M14.3 | Tammo (Orus) | `lines/tammo/dat_bedoelde_ik_wel_d1cd904a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #75 |
| 76 | M14.3 | Tammo (Orus) | `lines/tammo/dat_is_de_wind_9e826567.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #76 |
| 77 | J2 | Tammo (Orus) | `lines/tammo/wat_neem_je_wel_aan_3830a245.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #77 |
| 78 | T3 | Tammo (Orus) | `lines/tammo/het_koopboek_plakje_zes_bloem_en_242783ab.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #78 |
| 79 | T3 | Tammo (Orus) | `lines/tammo/roelfien_1ec1df60.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #79 |
| 80 | T3 | Tammo (Orus) | `lines/tammo/een_vliegtuigje_357c40d1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #80 |
| 81 | T3 | Tammo (Orus) | `lines/tammo/dus_we_gaan_eerst_naar_huis_8a804bdc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #81 |
| 82 | T3 | Tammo (Orus) | `lines/tammo/een_kermis_in_de_provincie_fb12f845.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #82 |
| 83 | T3 | Tammo (Orus) | `lines/tammo/dat_wist_ik_019f3db2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #83 |
| 84 | T3 | Tammo (Orus) | `lines/tammo/een_beetje_9011892c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #84 |
| 85 | M15.1 | Tammo (Orus) | `lines/tammo/dat_klopt_wel_8e2ccc69.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #85 |
| 86 | M15.1 | Tammo (Orus) | `lines/tammo/ik_heb_nog_nooit_gevlogen_b30da04a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #86 |
| 87 | M15.1 | Tammo (Orus) | `lines/tammo/dat_telt_niet_ba4cc238.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #87 |
| 88 | M15.2 | Tammo (Orus) | `lines/tammo/links_rechts_links_ba937a6e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #88 |
| 89 | M15.2 | Tammo (Orus) | `lines/tammo/het_staat_goed_c839175c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #89 |
| 90 | M15.3 | Tammo (Orus) | `lines/tammo/dank_je_roelfien_909dd021.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #90 |
| 91 | M15.5 | Tammo (Orus) | `lines/tammo/wij_hebben_de_jury_weggejaagd_2c4fd19d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #91 |
| 92 | M15.5 | Tammo (Orus) | `lines/tammo/hij_laat_die_koffer_niet_los_e6976559.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #92 |
| 93 | M15.6 | Tammo (Orus) | `lines/tammo/ze_moet_nog_eten_e6620456.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #93 |
| 94 | M15.6 | Tammo (Orus) | `lines/tammo/ik_heb_niks_gezegd_bc4c3a4e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #94 |
| 95 | M16.1 | Tammo (Orus) | `story/m5/intro_2_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #95 |
| 96 | M16.1 | Tammo (Orus) | `lines/tammo/sinds_nu_76c51547.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #96 |
| 97 | M16.1 | Tammo (Orus) | `lines/tammo/ik_drink_maar_e_e_n_ac2a7f7c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #97 |
| 98 | M16.2 | Tammo (Orus) | `lines/tammo/een_eerstejaars_ze_zijn_overal_7f999e11.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #98 |
| 99 | M16.2 | Tammo (Orus) | `lines/tammo/dat_geloof_ik_7167b2d1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #99 |
| 100 | M16.2 | Tammo (Orus) | `lines/tammo/nog_eentje_dan_9301fd43.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #100 |
| 101 | M16.3 | Tammo (Orus) | `lines/tammo/moi_jongens_lekker_gebotst_9c6a21d0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #101 |
| 102 | M16.4 | Tammo (Orus) | `lines/tammo/links_tessa_links_e2e86bcf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #102 |
| 103 | M16.4 | Tammo (Orus) | `lines/tammo/dat_deel_kan_ik_1a871e51.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #103 |
| 104 | M16.4 | Tammo (Orus) | `lines/tammo/au_2499c834.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #104 |
| 105 | M16.5 | Tammo (Orus) | `lines/tammo/heeft_hij_de_bal_bij_zich_4a824da5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #105 |
| 106 | M16.5 | Tammo (Orus) | `lines/tammo/over_twee_dagen_1b1e2b36.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #106 |
| 107 | M16.5 | Tammo (Orus) | `lines/tammo/tot_drie_tenten_daarna_wordt_het_bd35c10a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #107 |
| 108 | M16.6 | Tammo (Orus) | `lines/tammo/in_de_botsauto_mocht_ik_niet_stu_c8a41b33.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #108 |
| 109 | M16.6 | Tammo (Orus) | `lines/tammo/nee_maar_ik_zit_wel_naast_je_64762fbf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #109 |
| 110 | M16.6 | Tammo (Orus) | `lines/tammo/moi_72f38cea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #110 |
| 111 | B3 | Tammo (Orus) | `lines/tammo/wat_draait_daar_84103f1b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #111 |
| 112 | B3 | Tammo (Orus) | `lines/tammo/dan_is_het_een_grote_molen_8568dbd0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #112 |
| 113 | B3 | Tammo (Orus) | `lines/tammo/wel_1d98e767.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #113 |
| 114 | B3 | Tammo (Orus) | `lines/tammo/keukens_75178e14.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #114 |
| 115 | B3 | Tammo (Orus) | `lines/tammo/een_tante_van_mij_kookte_erin_ze_030c6fcd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #115 |
| 116 | B3 | Tammo (Orus) | `lines/tammo/dan_zet_ik_mijn_friteuse_daar_9f65225e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #116 |
| 117 | B3 | Tammo (Orus) | `lines/tammo/de_dollard_een_bocht_in_de_zee_f8eb40bc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #117 |
| 118 | B3 | Tammo (Orus) | `lines/tammo/een_bocht_met_ambitie_8acfa9c2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #118 |
| 119 | B3 | Tammo (Orus) | `lines/tammo/jij_ook_niet_421865b6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #119 |
| 120 | B3.1 | Tammo (Orus) | `lines/tammo/eigenlijk_heet_een_groep_van_die_4edc6370.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #120 |
| 121 | B3.1 | Tammo (Orus) | `lines/tammo/het_is_ook_iets_een_park_97f9758d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #121 |
| 122 | B3.2 | Tammo (Orus) | `lines/tammo/net_zo_hoog_als_zijn_frikandel_7167ca90.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #122 |
| 123 | B3.2 | Tammo (Orus) | `lines/tammo/het_is_een_eenheid_8ac9190e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #123 |
| 124 | B3.3 | Tammo (Orus) | `lines/tammo/jij_zingt_het_refrein_ik_de_bas_7d9652b7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #124 |
| 125 | B3.3 | Tammo (Orus) | `lines/tammo/iemand_moet_de_bodem_leggen_f53c93fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #125 |
| 126 | O7 | Tammo (Orus) | `lines/tammo/over_zaterdag_475af7e1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #126 |
| 127 | O7 | Tammo (Orus) | `lines/tammo/laat_maar_efae8585.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #127 |
| 128 | L1 | Tammo (Orus) | `lines/tammo/goedemorgen_wij_komen_voor_een_v_812e0c91.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #128 |
| 129 | L1 | Tammo (Orus) | `lines/tammo/dus_je_hebt_geen_stuur_415a4dbe.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #129 |
| 130 | L1 | Tammo (Orus) | `lines/tammo/ik_kijk_heel_goed_2218b100.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #130 |
| 131 | L2 | Tammo (Orus) | `lines/tammo/hij_zwaait_14990924.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #131 |
| 132 | L2 | Tammo (Orus) | `lines/tammo/je_hoort_niets_hier_boven_651d965e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #132 |
| 133 | L2 | Tammo (Orus) | `lines/tammo/tessa_ik_wou_nog_zeggen_18d6a833.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #133 |
| 134 | L2 | Tammo (Orus) | `lines/tammo/het_schaap_ja_het_schaap_a741dc0e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #134 |
| 135 | L2 | Tammo (Orus) | `lines/tammo/wat_wilde_ik_ook_alweer_zeggen_f9e7fc02.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #135 |
| 136 | J3 | Tammo (Orus) | `lines/tammo/en_377e47bb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #136 |
| 137 | J3 | Tammo (Orus) | `lines/tammo/eigenlijk_is_de_koffie_heel_goed_7ced1d9d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #137 |
| 138 | K3 | Tammo (Orus) | `lines/tammo/het_is_drie_uur_s_nachts_2e26490a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #138 |
| 139 | K3 | Tammo (Orus) | `lines/tammo/twee_bedden_voor_een_kasboekje_a46b9e27.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #139 |
| 140 | W2 | Tammo (Orus) | `lines/tammo/zo_werkt_verkopen_niet_162c762f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #140 |
| 141 | W2 | Tammo (Orus) | `lines/tammo/waarom_een_foto_4cb6b71e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #141 |
| 142 | M17.1 | Tammo (Orus) | `lines/tammo/is_dat_een_regel_678987ae.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #142 |
| 143 | M17.1 | Tammo (Orus) | `lines/tammo/hoe_weten_we_wanneer_c974b6a0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #143 |
| 144 | M17.1 | Tammo (Orus) | `lines/tammo/en_als_we_de_maat_missen_c53010be.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #144 |
| 145 | M17.2 | Tammo (Orus) | `lines/tammo/fluiten_kan_ik_5d0c0235.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #145 |
| 146 | M17.2 | Tammo (Orus) | `lines/tammo/hij_kijkt_altijd_c099be31.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #146 |
| 147 | M17.2 | Tammo (Orus) | `lines/tammo/ik_zie_alleen_een_brug_321db361.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #147 |
| 148 | M17.2 | Tammo (Orus) | `lines/tammo/dicht_nu_0c9a050a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #148 |
| 149 | M17.3 | Tammo (Orus) | `lines/tammo/de_limo_met_de_koffer_cf755dc4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #149 |
| 150 | M17.3 | Tammo (Orus) | `lines/tammo/om_middernacht_net_als_de_museum_179e51ac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #150 |
| 151 | M17.3 | Tammo (Orus) | `lines/tammo/toeval_heeft_ook_een_server_en_e_1c58d23e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #151 |
| 152 | M17.5 | Stien (Vindemiatrix) | `lines/stien/edzo_zei_dat_jullie_kwamen_ee_n__3601e795.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #152 |
| 153 | M17.5 | Tammo (Orus) | `lines/tammo/en_de_mensen_dan_8fdafdaf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #153 |
| 154 | J4 | Tammo (Orus) | `lines/tammo/het_is_geen_date_576d45b4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #154 |
| 155 | J4 | Tammo (Orus) | `lines/tammo/hij_betaalde_onze_tafel_en_de_ka_5da0eca4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #155 |
| 156 | M18.1 | Tammo (Orus) | `lines/tammo/wiebelwerk_websites_met_karakter_895abfbf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #156 |
| 157 | M18.1 | Tammo (Orus) | `lines/tammo/wie_de_camera_s_uitzet_heeft_de__dc0ff2b1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #157 |
| 158 | M18.1 | Tammo (Orus) | `lines/tammo/we_waren_er_wel_5a250bfc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #158 |
| 159 | M18.2 | Tammo (Orus) | `lines/tammo/dat_ging_makkelijk_9b6f57c0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #159 |
| 160 | M18.6 | Tammo (Orus) | `lines/tammo/die_staat_bij_de_serverdeur_377a6c89.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #160 |
| 161 | M18.7 | Tammo (Orus) | `lines/tammo/is_dat_gratis_cf2f6f86.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #161 |
| 162 | M18.3 | Tammo (Orus) | `lines/tammo/de_update_altijd_om_middernacht__4a805caa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #162 |
| 163 | M18.3 | Tammo (Orus) | `lines/tammo/jelle_2a43911c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #163 |
| 164 | M18.3 | Tammo (Orus) | `lines/tammo/de_bewaker_met_het_koekje_en_twe_4480a4e0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #164 |
| 165 | M18.3 | Tammo (Orus) | `lines/tammo/de_toegangspas_van_mevrouw_hovin_ad5082d0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #165 |
| 166 | M18.3 | Tammo (Orus) | `lines/tammo/dus_wij_kraakten_een_leeg_museum_9013140a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #166 |
| 167 | M18.3 | Tammo (Orus) | `lines/tammo/voor_wie_439433c0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #167 |
| 168 | M18.4 | Tammo (Orus) | `lines/tammo/een_alibi_5ea15927.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #168 |
| 169 | M18.4 | Tammo (Orus) | `lines/tammo/dan_is_het_niet_wiebelwerk_9a501059.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #169 |
| 170 | M18.4 | Tammo (Orus) | `lines/tammo/mem_weer_wat_zei_ze_b7c8947b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #170 |
| 171 | M18.4 | Tammo (Orus) | `lines/tammo/het_is_augustus_478597e4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #171 |
| 172 | O8 | Tammo (Orus) | `lines/tammo/wij_zijn_niet_de_dieven_fc766cc7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #172 |
| 173 | N9 | Tammo (Orus) | `lines/tammo/dat_is_een_vliegtuig_ede311b5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #173 |
| 174 | N9 | Tammo (Orus) | `lines/tammo/ik_kijk_naar_de_beer_hij_kijkt_t_a0e94892.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #174 |
| 175 | N9 | Tammo (Orus) | `lines/tammo/dat_is_een_schaap_5c7a8d80.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #175 |
| 176 | N9 | Tammo (Orus) | `lines/tammo/dat_was_mijn_laatste_schone_10a84225.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #176 |
| 177 | N9 | Tammo (Orus) | `lines/tammo/welterusten_80228df7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #177 |
| 178 | J5 | Tammo (Orus) | `lines/tammo/wij_hebben_er_drie_ad06f6a2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #178 |
| 179 | M19.1 | Tammo (Orus) | `lines/tammo/wie_rijdt_hem_dan_266b6c9a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #179 |
| 180 | M19.1 | Tammo (Orus) | `lines/tammo/ik_heb_nog_nooit_een_trein_bestu_b095c311.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #180 |
| 181 | M19.1 | Tammo (Orus) | `lines/tammo/vergelijkbaar_e4a5539b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #181 |
| 182 | M19.2 | Tammo (Orus) | `lines/tammo/dit_is_de_rem_4f5950ae.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #182 |
| 183 | M19.2 | Tammo (Orus) | `lines/tammo/dit_is_gas_f8099f9d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #183 |
| 184 | M19.2 | Tammo (Orus) | `lines/tammo/die_ook_2f0b6966.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #184 |
| 185 | M19.3 | Tammo (Orus) | `lines/tammo/ik_heb_een_trein_bestuurd_3dd674eb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #185 |
| 186 | M19.3 | Tammo (Orus) | `lines/tammo/vier_van_de_vijf_zijn_dan_niet_v_2b63e747.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #186 |
| 187 | M19.3 | Tammo (Orus) | `lines/tammo/daarom_zit_mevrouw_hoving_in_zij_c0c5d7e7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #187 |
| 188 | J6 | Tammo (Orus) | `lines/tammo/huisgenoten_cf272748.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #188 |
| 189 | J6 | Tammo (Orus) | `lines/tammo/een_man_mag_naar_soep_lachen_4c92b678.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #189 |
| 190 | T4.1 | Tammo (Orus) | `lines/tammo/je_valt_de_vesting_aan_d81d18ac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #190 |
| 191 | T4.1 | Tammo (Orus) | `lines/tammo/welkom_in_de_bus_tinus_1754584e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #191 |
| 192 | T4.2 | Tammo (Orus) | `lines/tammo/er_zijn_genoeg_stoelen_deb18de5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #192 |
| 193 | T4.2 | Tammo (Orus) | `lines/tammo/ik_zit_hier_056842b5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #193 |
| 194 | T4.2 | Tammo (Orus) | `lines/tammo/dat_was_jelle_9636c543.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #194 |
| 195 | T4.3 | Tammo (Orus) | `lines/tammo/jij_telde_ze_70d005ca.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #195 |
| 196 | M20.1 | Tammo (Orus) | `lines/tammo/wie_valt_aan_0c79e97e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #196 |
| 197 | M20.1 | Tammo (Orus) | `lines/tammo/een_ding_voor_friezen_b0338154.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #197 |
| 198 | M20.2 | Tammo (Orus) | `lines/tammo/wat_is_de_bezigheid_e7ea6b53.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #198 |
| 199 | M20.2 | Tammo (Orus) | `lines/tammo/houd_even_vast_de_sleutel_zit_er_61645050.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #199 |
| 200 | M20.2 | Tammo (Orus) | `lines/tammo/ik_spring_als_ik_val_was_het_de__eb9d4340.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #200 |
| 201 | M20.3 | Tammo (Orus) | `lines/tammo/jij_kende_mem_528e38ea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #201 |
| 202 | M20.4 | Tammo (Orus) | `lines/tammo/ik_houd_hem_0d1f3e34.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #202 |
| 203 | M20.5 | Tammo (Orus) | `lines/tammo/tige_tank_foar_de_auto_j_hij_bed_4d242a35.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #203 |
| 204 | M20.5 | Tammo (Orus) | `lines/tammo/wie_heb_je_verteld_waar_we_waren_a7262ac7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #204 |
| 205 | M20.5 | Tammo (Orus) | `lines/tammo/je_appt_al_de_hele_week_met_frie_fb1eb4e4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #205 |
| 206 | M20.5 | Tammo (Orus) | `lines/tammo/ik_vraag_het_alleen_6c045294.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #206 |
| 207 | M20.5 | Tammo (Orus) | `lines/tammo/je_zegt_nooit_iets_ebff8b06.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #207 |
| 208 | M20.5 | Tammo (Orus) | `lines/tammo/ik_heb_er_geen_d7ed97c8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #208 |
| 209 | M21.4 | Tammo (Orus) | `banter/h11-pass-moi_3_t_136ba6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #209 |
| 210 | M21.4 | Tammo (Orus) | `lines/tammo/het_maakt_niet_uit_wie_eh_05ff323e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #210 |
| 211 | M21.4 | Tammo (Orus) | `lines/tammo/ik_zeg_het_niet_goed_734abef1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #211 |
| 212 | M21.4 | Tammo (Orus) | `lines/tammo/voor_ons_a9d62008.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #212 |
| 213 | B4 | Tammo (Orus) | `lines/tammo/een_veldje_met_doelen_ik_regel_e_c7dcc2b3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #213 |
| 214 | B4 | Tammo (Orus) | `lines/tammo/dat_is_veendam_bijna_net_zo_groo_43a39943.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #214 |
| 215 | B4 | Tammo (Orus) | `lines/tammo/ik_ben_hier_nog_nooit_afgeslagen_28ba0df3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #215 |
| 216 | B4 | Tammo (Orus) | `lines/tammo/dat_bedoel_ik_8151fda0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #216 |
| 217 | B4 | Tammo (Orus) | `lines/tammo/ik_dacht_dat_het_de_buren_waren_6b421007.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #217 |
| 218 | B4 | Tammo (Orus) | `lines/tammo/dat_is_ook_een_antwoord_456219aa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #218 |
| 219 | B4 | Tammo (Orus) | `lines/tammo/een_goed_antwoord_5dbb9c27.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #219 |
| 220 | B4.1 | Tammo (Orus) | `lines/tammo/precies_dat_bedoelde_ik_e998a39f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #220 |
| 221 | B4.2 | Tammo (Orus) | `lines/tammo/nemen_ze_de_koe_mee_3089f0a5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #221 |
| 222 | B4.2 | Tammo (Orus) | `lines/tammo/dan_weet_zij_het_eerder_dan_ik_d5efa224.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #222 |
| 223 | O9 | Tammo (Orus) | `lines/tammo/niet_goed_ik_heb_het_niet_goed_g_2842ea93.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #223 |
| 224 | O9 | Tammo (Orus) | `lines/tammo/je_koos_de_auto_niet_de_bal_35500f2d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #224 |
| 225 | O9 | Tammo (Orus) | `lines/tammo/dat_is_waar_ik_kom_naar_tinus_dc3da0a9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #225 |
| 226 | M22.1 | Tammo (Orus) | `lines/tammo/de_escapade_is_van_mij_e4d4e6ad.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #226 |
| 227 | M22.1 | Tammo (Orus) | `lines/tammo/hij_is_van_ons_hij_weet_het_alle_143790e1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #227 |
| 228 | M22.2 | Tammo (Orus) | `lines/tammo/een_escapade_met_een_gat_be5e5c91.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #228 |
| 229 | M22.2 | Tammo (Orus) | `lines/tammo/het_bovenstuk_is_blauw_dat_was_n_801ec107.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #229 |
| 230 | M22.2 | Tammo (Orus) | `lines/tammo/welke_naam_50a4fe25.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #230 |
| 231 | M22.2 | Tammo (Orus) | `lines/tammo/het_rijmt_7147bbea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #231 |
| 232 | M22.2 | Tammo (Orus) | `lines/tammo/het_liep_vijf_minuten_voor_opa_z_055a7def.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #232 |
| 233 | M22.3 | Tammo (Orus) | `lines/tammo/vierhonderd_kilo_a2fc5db2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #233 |
| 234 | M22.3 | Tammo (Orus) | `lines/tammo/ik_zit_vast_6360f1a1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #234 |
| 235 | M22.3 | Tammo (Orus) | `lines/tammo/dat_heb_ik_niet_f66c50ab.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #235 |
| 236 | M22.4 | Tammo (Orus) | `lines/tammo/sorry_dat_ik_nooit_wat_zeg_02ce452d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #236 |
| 237 | M22.4 | Tammo (Orus) | `lines/tammo/het_voelde_raar_96696100.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #237 |
| 238 | M22.4 | Tammo (Orus) | `lines/tammo/jij_zweeg_voor_een_ander_ik_zwee_dc1429cd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #238 |
| 239 | M22.4 | Tammo (Orus) | `lines/tammo/je_ging_alleen_achter_de_trein_a_e0e4b1f1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #239 |
| 240 | M22.4 | Tammo (Orus) | `lines/tammo/zeven_c6a9bf1a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #240 |
| 241 | M22.4 | Tammo (Orus) | `lines/tammo/jij_fries_9e971020.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #241 |
| 242 | M22.4 | Tammo (Orus) | `lines/tammo/dat_verklaart_waarom_je_moi_zegt_782d1a17.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #242 |
| 243 | M22.4 | Tammo (Orus) | `lines/tammo/twee_keer_50b3fb22.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #243 |
| 244 | M22.4 | Tammo (Orus) | `lines/tammo/en_die_jas_in_augustus_111df8fa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #244 |
| 245 | M22.4 | Tammo (Orus) | `lines/tammo/je_bleef_nergens_e90a6e76.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #245 |
| 246 | M23.2 | Lammert (Iapetus) | `lines/lammert/ik_zit_achterin_bij_edzo_in_de_b_307d52ca.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #246 |
| 247 | B5 | Tammo (Orus) | `lines/tammo/waar_zie_je_dat_aan_dc2be555.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #247 |
| 248 | B5 | Tammo (Orus) | `lines/tammo/ik_heb_nooit_ergens_anders_gewoo_baac3006.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #248 |
| 249 | B5 | Tammo (Orus) | `lines/tammo/een_tegeltje_651cb7f2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #249 |
| 250 | M23.3 | Tammo (Orus) | `lines/tammo/van_jelles_mem_2c7fcc2e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #250 |
| 251 | M23.6 | Tammo (Orus) | `lines/tammo/en_jelle_32685490.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #251 |
| 252 | M23.7 | Tammo (Orus) | `lines/tammo/dat_zei_hij_in_de_modder_ook_944e0fc3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #252 |
| 253 | M23.4 | Tammo (Orus) | `lines/tammo/de_grootste_stoet_van_de_stad_me_b2e63acd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #253 |
| 254 | M24.1 | Tammo (Orus) | `lines/tammo/hij_hangt_een_vlag_aan_onze_tore_180bffcc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #254 |
| 255 | M24.1 | Tammo (Orus) | `lines/tammo/het_is_vandalisme_22dfc978.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #255 |
| 256 | M24.1 | Tammo (Orus) | `lines/tammo/geen_idee_2e3afc6f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #256 |
| 257 | M24.1 | Tammo (Orus) | `lines/tammo/ik_fluit_hij_pikt_f79a7342.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #257 |
| 258 | M24.3 | Tammo (Orus) | `lines/tammo/niet_voor_de_duif_voor_mij_ik_fl_dd5b9795.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #258 |
| 259 | M24.3 | Tammo (Orus) | `lines/tammo/voor_de_grip_d5a4691c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #259 |
| 260 | O10 | Tammo (Orus) | `lines/tammo/hoeveel_f6b424a2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #260 |
| 261 | O10 | Tammo (Orus) | `lines/tammo/dat_is_nieuw_f3a4c2bc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #261 |
| 262 | O10 | Tammo (Orus) | `lines/tammo/er_zit_nog_een_vel_in_141d2580.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #262 |
| 263 | O10 | Tammo (Orus) | `lines/tammo/waarom_stuurt_hij_ons_die_2f813424.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #263 |
| 264 | M25.1 | Oma Trijntje (Sulafat) | `lines/oma_trijntje/mosterd_van_edzo_eieren_van_gees_f716287b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #264 |
| 265 | M25.1 | Tammo (Orus) | `lines/tammo/oma_hoe_zei_opa_het_eigenlijk_te_54c22775.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #265 |
| 266 | M25.1 | Tammo (Orus) | `lines/tammo/en_wist_je_het_35831ad9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #266 |
| 267 | M25.2 | Tammo (Orus) | `lines/tammo/zo_721cc867.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #267 |
| 268 | M25.2 | Tammo (Orus) | `lines/tammo/het_is_een_bal_26cd9882.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #268 |
| 269 | M25.3 | Tammo (Orus) | `lines/tammo/van_grunn_bfe982e1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #269 |
| 270 | M25.3 | Tammo (Orus) | `lines/tammo/het_is_jouw_droom_jij_kiest_7d48df3a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #270 |
| 271 | M25.6 | Tammo (Orus) | `lines/tammo/ik_zeg_liever_niks_19071d3e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #271 |
| 272 | M26.1 | Tammo (Orus) | `lines/tammo/ik_bak_nooit_onder_druk_1296b715.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #272 |
| 273 | M26.3 | Tammo (Orus) | `lines/tammo/grof_meel_dat_knispert_5d93f089.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #273 |
| 274 | M26.4 | Tammo (Orus) | `lines/tammo/de_ballen_staan_bij_de_jury_de_k_0b864a38.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #274 |
| 275 | M26.4 | Tammo (Orus) | `lines/tammo/bert_mijn_duiven_24ab59dc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #275 |
| 276 | M26.4 | Tammo (Orus) | `lines/tammo/ik_fluit_87e258bc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #276 |
| 277 | M26.4 | Tammo (Orus) | `lines/tammo/hij_is_consistent_09e843e0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #277 |
| 278 | M26.14 | Anita (Callirrhoe) | `lines/anita/dank_je_edzo_dc6f95c6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #278 |
| 279 | M26.14 | Tammo (Orus) | `lines/tammo/zijn_bus_zijn_regels_3994f241.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #279 |
| 280 | M26.15 | Tammo (Orus) | `lines/tammo/de_trekker_en_de_martinitoren_ki_57e609c7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #280 |
| 281 | M26.5 | Tammo (Orus) | `lines/tammo/ik_heb_ze_niet_gevraagd_3f1a4d71.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #281 |
| 282 | M26.5 | Tammo (Orus) | `lines/tammo/eierbal_hij_is_warm_315ded2b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #282 |
| 283 | M26.13 | Tammo (Orus) | `story/duo/s6/intro_1_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #283 |
| 284 | M26.13 | Tammo (Orus) | `lines/tammo/hij_praat_gronings_15c2a835.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #284 |
| 285 | M26.7 | Tammo (Orus) | `lines/tammo/kon_minder_a00feb0f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #285 |
| 286 | E1 | Tammo (Orus) | `lines/tammo/het_is_grunn_8c76e263.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #286 |
| 287 | E1 | Tammo (Orus) | `lines/tammo/nee_van_de_volgende_ook_niet_alv_784c92a8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #287 |
| 288 | E1 | Tammo (Orus) | `lines/tammo/vaste_klant_uitverkocht_voor_vie_d7602217.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #288 |
| 289 | E1 | Tammo (Orus) | `lines/tammo/op_de_achterkant_staat_straks_me_dd852573.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #289 |
| 290 | E2 | Tammo (Orus) | `lines/tammo/dat_zegt_hij_heel_hard_2914d9a2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #290 |
| 291 | E2 | Tammo (Orus) | `lines/tammo/wij_bakken_door_f052f01c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #291 |
| 292 | F1 | Tammo (Orus) | `lines/tammo/tessa_we_moeten_naar_tinus_bb4b39f3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #292 |
| 293 | F1 | Tammo (Orus) | `lines/tammo/je_zei_het_is_een_tekening_28fd815b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #293 |
| 294 | F1 | Tammo (Orus) | `lines/tammo/je_kijkt_naar_die_wagen_zoals_ik_7672ee95.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #294 |
| 295 | F1 | Tammo (Orus) | `lines/tammo/naar_de_motor_die_ik_er_in_gedac_28cc8f17.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #295 |
| 296 | F1 | Tammo (Orus) | `lines/tammo/dan_naar_de_trekhaak_3f024d45.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #296 |
| 297 | F1 | Tammo (Orus) | `lines/tammo/met_deze_aanhanger_492de6f3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #297 |
| 298 | F2 | Tammo (Orus) | `lines/tammo/de_gasslang_is_goed_alles_klopt__3d4f4bf6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #298 |
| 299 | F2 | Tammo (Orus) | `lines/tammo/niks_ik_zeg_het_uit_gewoonte_7e8fbb47.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #299 |
| 300 | F2 | Tammo (Orus) | `lines/tammo/zoals_oma_zei_c7b49001.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #300 |
| 301 | F2 | Tammo (Orus) | `lines/tammo/is_dat_een_knop_of_een_gebed_0bcb3ef7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #301 |
| 302 | F2 | Tammo (Orus) | `lines/tammo/dat_was_mijn_plan_al_ded2f476.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #302 |
| 303 | F2 | Tammo (Orus) | `lines/tammo/sinds_de_escapade_cd5e5aa5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #303 |
| 304 | F3 | Oma Trijntje (Sulafat) | `lines/oma_trijntje/ga_zitten_vandaag_gaat_het_offic_613dabec.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #304 |
| 305 | F3 | Anita (Callirrhoe) | `lines/anita/oma_wat_is_dat_voor_schrift_4f4267b5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #305 |
| 306 | F3 | Oma Trijntje (Sulafat) | `lines/oma_trijntje/het_recept_van_1953_ik_heb_het_o_91e75067.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #306 |
| 307 | F3 | Tammo (Orus) | `lines/tammo/het_stond_nergens_5e000e4a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #307 |
| 308 | F3 | Oma Trijntje (Sulafat) | `lines/oma_trijntje/het_stond_in_mijn_hoofd_dat_word_6740e397.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #308 |
| 309 | F3 | Mem Terpstra (Gacrux) | `lines/mem_terpstra/ze_heeft_het_drie_keer_overgesch_fff6d475.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #309 |
| 310 | F3 | Oma Trijntje (Sulafat) | `lines/oma_trijntje/vet_eieren_zout_grof_meel_moster_0f4ff04e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #310 |
| 311 | F3 | Oma Trijntje (Sulafat) | `lines/oma_trijntje/hier_tekenen_allebei_dan_is_het__8f70a5c9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #311 |
| 312 | F3 | Anita (Callirrhoe) | `lines/anita/een_recept_hoeft_niet_getekend_t_2860116f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #312 |
| 313 | F3 | Oma Trijntje (Sulafat) | `lines/oma_trijntje/bij_mij_wel_ik_schrijf_het_e_e_n_df4c0535.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #313 |
| 314 | F3 | Durk (Algieba) | `lines/durk/mogen_wij_dan_getuige_zijn_a986f944.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #314 |
| 315 | F3 | Mem Terpstra (Gacrux) | `lines/mem_terpstra/ze_mogen_ze_schrijven_netjes_f2b6c0df.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #315 |
| 316 | F3 | Tammo (Orus) | `lines/tammo/dus_de_wagen_is_nu_een_zaak_4e200401.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #316 |
| 317 | F3 | Oma Trijntje (Sulafat) | `lines/oma_trijntje/de_wagen_is_van_jullie_het_recep_dc6b40fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #317 |
| 318 | F4 | Tammo (Orus) | `lines/tammo/ik_heb_ook_geen_vergunning_11157e3e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #318 |
| 319 | F4 | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/ik_wilde_winnen_voor_u_035d93de.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #319 |
| 320 | F4 | Mem Terpstra (Gacrux) | `lines/mem_terpstra/het_gaat_om_de_snacks_jonge_niet_31a4c847.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #320 |
| 321 | F4 | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/en_uw_vergunning_voor_de_vismark_c1352ef2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #321 |
| 322 | F4 | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/volgende_zomer_sta_ik_daar_met_e_839c686a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #322 |
| 323 | F4 | Tammo (Orus) | `lines/tammo/dan_bakken_wij_harder_2d479eb7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #323 |
| 324 | F5 | Tammo (Orus) | `lines/tammo/beppe_s_pan_staat_op_de_goede_pl_a19f0f42.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #324 |
| 325 | F5 | Tammo (Orus) | `lines/tammo/de_goede_minuten_abfca1d8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #325 |
| 326 | F5 | Tammo (Orus) | `lines/tammo/je_handschoen_454d586c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #326 |
| 327 | F5 | Tammo (Orus) | `lines/tammo/ik_wil_bij_jou_blijven_7b7a374c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #327 |
| 328 | F5 | Tammo (Orus) | `lines/tammo/dus_e7004a98.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #328 |
| 329 | F5 | Anita (Callirrhoe) | `lines/anita/dat_duurde_vijf_jaar_b99b008d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #329 |
| 330 | F5 | Tammo (Orus) | `lines/tammo/zijn_we_nu_een_stel_f1cadd3a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #330 |
| 331 | F5 | Anita (Callirrhoe) | `lines/anita/een_stel_met_een_wagen_dat_is_ee_a08a8bf5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #331 |
| 332 | M27.1 | Tammo (Orus) | `lines/tammo/graag_f0d04895.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #332 |
| 333 | M27.1 | Tammo (Orus) | `lines/tammo/en_de_kat_12d06093.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #333 |
| 334 | M27.2 | Tammo (Orus) | `lines/tammo/de_kat_wil_niet_in_de_mand_ffd2be53.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #334 |
| 335 | M27.2 | Tammo (Orus) | `lines/tammo/dat_is_een_eind_fietsen_e10b80bc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #335 |
| 336 | M28.1 | Tammo (Orus) | `lines/tammo/ik_rij_altijd_rustig_7f7ae3a5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #336 |
| 337 | M28.2 | Tammo (Orus) | `lines/tammo/en_u_ca344d24.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #337 |
| 338 | M28.3 | Tammo (Orus) | `lines/tammo/hij_went_wel_8d63ac1c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #338 |
| 339 | M28.3 | Tammo (Orus) | `lines/tammo/dat_weet_ze_5c3a8ab4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #339 |
| 340 | O11 | Tammo (Orus) | `lines/tammo/wat_wilde_hij_nou_ad2edf35.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #340 |
| 341 | M29.1 | Tammo (Orus) | `lines/tammo/die_wist_de_weg_b59c4759.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #341 |
| 342 | M29.2 | Tammo (Orus) | `lines/tammo/een_eierbal_dat_is_anders_e75b2145.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #342 |
| 343 | M29.3 | Tammo (Orus) | `lines/tammo/ik_zal_het_zeggen_e684a0fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #343 |
| 344 | T5.1 | Tammo (Orus) | `lines/tammo/waarom_een_proef_d0357400.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #344 |
| 345 | T5.2 | Tammo (Orus) | `lines/tammo/je_hebt_de_klok_bijgehouden_02752332.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #345 |
| 346 | M30.2 | Tammo (Orus) | `lines/tammo/dat_is_meedoen_c38a78e5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #346 |
| 347 | M30.4 | Tammo (Orus) | `lines/tammo/duiven_links_op_de_hoeden_nu_0aa26d26.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #347 |
| 348 | M30.5 | Tammo (Orus) | `lines/tammo/u_heeft_gewonnen_b4855710.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #348 |
| 349 | M30.6 | Tammo (Orus) | `lines/tammo/thuis_is_waar_de_kar_staat_0a2d542b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #349 |
| 350 | O12 | Tammo (Orus) | `lines/tammo/rijden_ae689725.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #350 |
| 351 | O12 | Tammo (Orus) | `lines/tammo/waar_jij_wilt_a0d451de.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #351 |
| 352 | O12 | Tammo (Orus) | `lines/tammo/dan_beginnen_we_overal_5766cc7a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #352 |
| 353 | O12 | Tammo (Orus) | `lines/tammo/als_ze_van_het_luik_afblijven_d358d23f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #353 |
| 354 | F6 | Tammo (Orus) | `lines/tammo/ee_n_stip_maar_wel_de_onze_2a7c7de4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #354 |
| 355 | F6 | Tammo (Orus) | `lines/tammo/en_een_escapade_met_karakter_b63a9950.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #355 |
| 356 | F6 | Tammo (Orus) | `lines/tammo/alles_blijft_open_de_boerderij_d_a71a51f5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #356 |
| 357 | F6 | Tammo (Orus) | `lines/tammo/dan_rijden_we_a72f86ca.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #357 |
| 358 | F6 | Tammo (Orus) | `lines/tammo/eerst_de_hereweg_77dadf67.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #358 |
| 359 | S71 | Tammo (Orus) | `lines/tammo/een_vergunning_met_een_stempel_e_82b837d4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #359 |
| 360 | S72 | Tammo (Orus) | `lines/tammo/hij_nam_er_twee_die_twee_gaan_ni_2a5c33fd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #360 |
| 361 | S74 | Tammo (Orus) | `lines/tammo/iemand_anders_doet_jouw_luik_ope_1abc974a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #361 |
| 362 | S74 | Tammo (Orus) | `lines/tammo/valt_me_niet_tegen_711c5139.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #362 |
| 363 | h2x-duif | Tammo (Orus) | `lines/tammo/zo_59e36d85.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #363 |
| 364 | h12d-plattegrond | Tammo (Orus) | `lines/tammo/ik_houd_de_ladder_41637aa4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #364 |
| 365 | d10x-tjeerd | Tammo (Orus) | `lines/tammo/moi_72f38cea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #365 |
| 366 | h11-mem | Tammo (Orus) | `lines/tammo/tessa_wie_appt_er_zo_laat_60485cd3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #366 |
| 367 | h11-mem | Tammo (Orus) | `lines/tammo/zeg_haar_dat_we_eten_92636977.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #367 |
| 368 | h11-inschrijving | Tammo (Orus) | `lines/tammo/klein_gedrukt_telt_ook_a708e47d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #368 |
| 369 | h11-inschrijving | Tammo (Orus) | `lines/tammo/dat_deed_hij_nog_niet_20043a29.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #369 |
| 370 | h11-inschrijving | Tammo (Orus) | `lines/tammo/we_hebben_een_auto_4158cf17.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #370 |
| 371 | h12-hoving | Tammo (Orus) | `lines/tammo/waar_gaat_u_heen_db59b290.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #371 |
| 372 | h12-hoving | Tammo (Orus) | `lines/tammo/wij_bewaken_hem_5eb446ff.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #372 |
| 373 | h12-hoving | Tammo (Orus) | `banter/h2-pass-weigering_1_t_aa796b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #373 |
| 374 | h12-hoving | Tammo (Orus) | `banter/h2-pass-weigering_3_t_23460b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #374 |
| 375 | h12-hoving | Tammo (Orus) | `banter/h2-pass-weigering_5_t_1009bc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #375 |
| 376 | h13-bankje | Anita (Callirrhoe) | `lines/anita/ik_heb_thee_gezet_uit_haar_pot_94bf1c5c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #376 |
| 377 | h13-bankje | Tammo (Orus) | `lines/tammo/ze_zette_hem_altijd_te_sterk_9531c661.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #377 |
| 378 | h13-bankje | Anita (Callirrhoe) | `lines/anita/hij_is_te_sterk_9af3b579.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #378 |
| 379 | h13-bankje | Tammo (Orus) | `lines/tammo/dan_klopt_hij_df6c21bb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #379 |
| 380 | h13-bankje | Tammo (Orus) | `lines/tammo/ze_zei_zeg_het_niet_te_laat_824e4cf6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #380 |
| 381 | h13-bankje | Tammo (Orus) | `lines/tammo/dat_zei_ze_er_niet_bij_9b76c5d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #381 |
| 382 | h14-perron | Tammo (Orus) | `lines/tammo/tessa_711bae23.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #382 |
| 383 | h14-perron | Tammo (Orus) | `lines/tammo/ter_apel_55da1d5e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #383 |
| 384 | h15-jas | Tante Aaltje (Achernar) | `lines/tante_aaltje/ik_ruim_haar_keuken_op_deze_is_v_fe85f5bc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #384 |
| 385 | h15-jas | Tammo (Orus) | `lines/tammo/haar_soeppan_5cd8ce84.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #385 |
| 386 | h15-jas | Tante Aaltje (Achernar) | `lines/tante_aaltje/ze_zei_het_vorige_zomer_al_de_pa_c1336a95.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #386 |
| 387 | h15-jas | Tammo (Orus) | `lines/tammo/ik_kook_nergens_aac14438.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #387 |
| 388 | h15-jas | Tante Aaltje (Achernar) | `lines/tante_aaltje/jullie_bouwen_een_wagen_hoor_ik_db678321.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #388 |
| 389 | h15-jas | Tammo (Orus) | `lines/tammo/daar_zit_een_friteuse_in_327069c4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #389 |
| 390 | h15-jas | Tante Aaltje (Achernar) | `lines/tante_aaltje/dan_zet_je_de_pan_ernaast_ze_wil_d33581de.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #390 |
| 391 | h15-jas | Anita (Callirrhoe) | `lines/anita/hij_past_op_de_plank_boven_het_l_89a92ba9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #391 |
| 392 | h15-brief | Tammo (Orus) | `lines/tammo/hij_denkt_dat_wij_getrouwd_zijn_85759b6b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #392 |
| 393 | h16-oudwoude | Oma Trijntje (Sulafat) | `lines/oma_trijntje/ze_belde_mij_e_e_n_keer_of_de_jo_66537a5b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #393 |
| 394 | h16-oudwoude | Anita (Callirrhoe) | `lines/anita/ze_zei_altijd_dat_wij_vrienden_w_0cbe452f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #394 |
| 395 | h16-oudwoude | Tammo (Orus) | `lines/tammo/dag_beppe_e4c60091.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #395 |
| 396 | h16-oudwoude.2 | Tammo (Orus) | `lines/tammo/hij_denkt_dat_we_getrouwd_zijn_b7d79387.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #396 |
| 397 | h16-oudwoude.2 | Tammo (Orus) | `lines/tammo/of_drie_dagen_d89972c7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #397 |
| 398 | h16-vrijdag | Anita (Callirrhoe) | `lines/anita/elf_uur_luik_open_26a3a6fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #398 |
| 399 | h16-vrijdag | Tammo (Orus) | `lines/tammo/het_was_al_open_b77206ec.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #399 |
| 400 | h16-vrijdag | Berend Bos (Charon) | `lines/berend_bos/ee_n_met_mosterd_ik_proef_niet_m_f9e2f000.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #400 |
| 401 | h16-vrijdag | Henk (Sadaltager) | `lines/henk/het_luik_piept_ik_zeg_niks_49d2276e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #401 |
| 402 | h16-vrijdag | Tammo (Orus) | `lines/tammo/hij_piept_al_een_week_ef254bf5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #402 |
| 403 | h16-vrijdag | Henk (Sadaltager) | `lines/henk/dan_is_hij_ingereden_ee_n_koekje_eb3959d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #403 |
| 404 | h16-vrijdag | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/weer_naar_jou_zo_8724063a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #404 |
| 405 | h16-vrijdag | Anita (Callirrhoe) | `lines/anita/hij_is_gewoon_populair_3c0a16d8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #405 |
| 406 | h16-vrijdag | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/gestempeld_en_ondertekend_dat_is_cc618336.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #406 |
| 407 | h16-vrijdag | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/ik_neem_er_twee_een_voor_de_coll_1d0f3c51.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #407 |
| 408 | h16-vrijdag | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/goedemorgen_buren_bij_ons_vandaa_0e6e5c3f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #408 |
| 409 | h16-vrijdag | Anita (Callirrhoe) | `lines/anita/dat_is_tegen_de_regels_ad9920da.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #409 |
| 410 | h16-vrijdag | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/ik_heb_het_nagekeken_het_mag_59c4ab91.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #410 |
| 411 | h16-vrijdag | Tammo (Orus) | `lines/tammo/dan_wordt_het_een_mooie_zomer_ae48e704.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #411 |
| 412 | h16-bankje | Tammo (Orus) | `lines/tammo/dag_beppe_twee_eierballen_van_te_99597342.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #412 |
| 413 | h16-bankje | Tammo (Orus) | `lines/tammo/we_zijn_samen_je_wist_het_al_83852025.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #413 |
| 414 | h4-beheer | Tammo (Orus) | `lines/tammo/de_omroeper_van_de_grote_markt_bc45b84a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #414 |
| 415 | h4-beheer | Tammo (Orus) | `lines/tammo/kippen_hebben_een_bon_ba4c5002.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #415 |
| 416 | h4-aaltje | Tammo (Orus) | `lines/tammo/twee_stoelen_vlak_naast_elkaar_09cca009.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #416 |
| 417 | h4-aaltje | Tammo (Orus) | `lines/tammo/we_zijn_collega_s_19ab85e5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #417 |
| 418 | h4-aaltje | Tammo (Orus) | `lines/tammo/het_zijn_stoelen_507f5e57.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #418 |
| 419 | h5-mand | Tammo (Orus) | `lines/tammo/beppe_heeft_de_koeien_gehoord_4ef6fc99.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #419 |
| 420 | h5-mand | Tammo (Orus) | `lines/tammo/eet_u_zelf_wel_462f85e1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #420 |
| 421 | h5-mand | Tammo (Orus) | `lines/tammo/ik_rijd_58f3b20d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #421 |
| 422 | h5-mand | Tammo (Orus) | `lines/tammo/zonder_kras_9b8ab9f0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #422 |
| 423 | h6-bord | Tammo (Orus) | `lines/tammo/dat_is_een_cirkel_728bd19c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #423 |
| 424 | h6-bord | Tammo (Orus) | `lines/tammo/ik_hou_hem_vast_4983f821.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #424 |
| 425 | V2 | Tammo (Orus) | `lines/tammo/wie_is_dit_aca6dcd4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #425 |
| 426 | h7-wijziging | Tammo (Orus) | `lines/tammo/de_bus_stopt_hier_gewoon_e926d1fb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #426 |
| 427 | h7-wijziging | Tammo (Orus) | `lines/tammo/ik_draag_uw_tas_f05da5a0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #427 |
| 428 | h8-rubberboot | Tammo (Orus) | `lines/tammo/ik_hou_stuurboord_jij_stuurt_4bc6a3e7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #428 |
| 429 | h8-rubberboot | Tammo (Orus) | `lines/tammo/daar_ligt_een_eend_4beba278.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #429 |
| 430 | h8-rubberboot | Tammo (Orus) | `lines/tammo/dat_is_de_bedoeling_449b6ac4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #430 |
| 431 | h10-lamp | Tammo (Orus) | `lines/tammo/hier_f9e62737.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #431 |
| 432 | h10-lamp | Tammo (Orus) | `lines/tammo/ik_wist_het_25161c8a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #432 |
| 433 | h10-lamp | Tammo (Orus) | `lines/tammo/het_is_een_lamp_7a456fa8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #433 |
| 434 | h10-lamp | Tammo (Orus) | `lines/tammo/dat_is_de_lamp_e0f42724.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #434 |
| 435 | h10-euroborg | Tammo (Orus) | `lines/tammo/daar_sta_ik_1135a5e1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #435 |
| 436 | h10-euroborg | Tammo (Orus) | `lines/tammo/dat_was_mijn_taak_33c04f54.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #436 |
| 437 | h10-bestelling | Tammo (Orus) | `lines/tammo/wat_is_een_pre_order_0aa3ae07.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #437 |
| 438 | h10-bestelling | Tammo (Orus) | `lines/tammo/ee_n_bestelling_veertig_eierball_d469b318.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #438 |
| 439 | V1.1 | Tammo (Orus) | `lines/tammo/wij_zijn_tammo_en_tessa_wij_liep_31cb2152.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #439 |
| 440 | V1.2 | Tammo (Orus) | `lines/tammo/tessa_kan_dit_ze_was_bij_elk_str_44630298.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #440 |
| 441 | V1.2 | Tammo (Orus) | `lines/tammo/ik_regel_de_schoenen_en_de_papie_7d6b7566.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #441 |
| 442 | V1.3 | Tammo (Orus) | `lines/tammo/de_papieren_regel_ik_ik_heb_een__7eae2332.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #442 |
| 443 | V1.3 | Tammo (Orus) | `lines/tammo/ik_hield_de_tas_vast_en_je_hands_b5557304.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #443 |
| 444 | V3.2 | Tammo (Orus) | `lines/tammo/dat_is_een_goede_afspraak_b0320cf8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #444 |
| 445 | V3.4 | Tammo (Orus) | `lines/tammo/schrijft_u_dat_op_430523bd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #445 |
| 446 | V3.6 | Tammo (Orus) | `lines/tammo/het_stadion_ruikt_naar_frietjes_f3b95a6d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #446 |
| 447 | Missie-cutscenes | Tammo (Orus) | `story/m2/fail_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #447 |
| 448 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/iedereen_doet_weleens_iets_voor__6f8d051e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #448 |
| 449 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/die_barman_had_een_snor_5fb00741.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #449 |
| 450 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/goed_om_te_weten_77938a03.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #450 |
| 451 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/moi_3b0ba6b5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #451 |
| 452 | Missie-cutscenes | Tammo (Orus) | `story/m5/fail_1_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #452 |
| 453 | Missie-cutscenes | Tammo (Orus) | `story/m6/fail_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #453 |
| 454 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/daar_is_hij_tenminste_veilig_d7ff9c77.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #454 |
| 455 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/en_die_trekker_limo_vlaggetjes_m_3fbdbaae.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #455 |
| 456 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/hij_wilde_alleen_maar_brood_c76294dc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #456 |
| 457 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/drie_minuten_is_kort_4c41a096.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #457 |
| 458 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/weg_is_het_vet_5e7397b4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #458 |
| 459 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/weet_ik_15768772.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #459 |
| 460 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/die_meeuwen_waren_groter_dan_mij_57a7cbcf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #460 |
| 461 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/chocola_we_hebben_een_boot_gekaa_a8d3e5b8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #461 |
| 462 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/hij_is_romantischer_dan_ik_7aedc806.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #462 |
| 463 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/het_sku_tsje_is_weg_met_zeil_en__8e4870f5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #463 |
| 464 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/hij_is_zwaar_hij_smelt_niet_89e31119.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #464 |
| 465 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/alles_van_jelle_is_sneller_dan_h_80bd06d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #465 |
| 466 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/tige_tank_foar_de_auto_j_de_snac_bece8bc9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #466 |
| 467 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/wie_heb_je_verteld_waar_we_wonen_3d37769d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #467 |
| 468 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/ik_luisterde_naar_rikus_en_ik_be_ff9bed5b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #468 |
| 469 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/iemand_uit_friesland_dat_was_zij_8e0a74d6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #469 |
| 470 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/een_moeder_ik_was_jaloers_op_een_ba08190a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #470 |
| 471 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/omelet_achterin_overal_50b32ed9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #471 |
| 472 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/woist_ja_wel_69987c14.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #472 |
| 473 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/ik_had_er_meer_die_waren_minder__07a2a32a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #473 |
| 474 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/plan_a_is_ook_van_jou_0ede5c78.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #474 |
| 475 | Missie-cutscenes | Tammo (Orus) | `story/duo/s0/intro_1_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #475 |
| 476 | Missie-cutscenes | Tammo (Orus) | `story/duo/s0/outro_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #476 |
| 477 | Missie-cutscenes | Tammo (Orus) | `story/duo/s1/intro_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #477 |
| 478 | Missie-cutscenes | Tammo (Orus) | `story/duo/s1/outro_1_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #478 |
| 479 | Missie-cutscenes | Tammo (Orus) | `story/duo/s2/intro_1_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #479 |
| 480 | Missie-cutscenes | Tammo (Orus) | `story/duo/s2/outro_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #480 |
| 481 | Missie-cutscenes | Tammo (Orus) | `story/duo/s3/intro_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #481 |
| 482 | Missie-cutscenes | Tammo (Orus) | `story/duo/s3/outro_1_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #482 |
| 483 | Missie-cutscenes | Tammo (Orus) | `story/duo/s4/intro_1_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #483 |
| 484 | Missie-cutscenes | Tammo (Orus) | `story/duo/s4/outro_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #484 |
| 485 | Missie-cutscenes | Tammo (Orus) | `story/duo/s5/intro_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #485 |
| 486 | Missie-cutscenes | Tammo (Orus) | `story/duo/s5/outro_1_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #486 |
| 487 | Missie-cutscenes | Tammo (Orus) | `story/duo/s6/outro_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #487 |
| 488 | Missie-cutscenes | Tammo (Orus) | `story/duo/s7/intro_0_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #488 |
| 489 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/wij_tweee_n_tegen_de_rest_3561f0e6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #489 |
| 490 | Intro-montage | Tammo (Orus) | `lines/tammo/sympathiek_is_toch_goed_5f906362.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #490 |
| 491 | Intro-montage | Tammo (Orus) | `lines/tammo/en_waar_moet_hij_staan_jij_kunt__c5e4a5ac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #491 |
| 492 | Rondvaart-missie | Schipper Wiebe (megafoon) (Alnilam) | `story/schipper_wiebe_megafoon/ik_ken_elke_brug_in_de_stad_jull_9e78d549.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #492 |
| 493 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/welkom_aan_boord_we_varen_een_ro_f27d6e64.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #493 |
| 494 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/vragen_over_de_kroegen_aan_mij_38eb54cb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #494 |
| 495 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/hier_langs_het_water_het_ebbinge_7f36fcce.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #495 |
| 496 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_stadsschouwburg_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #496 |
| 497 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/de_maagdenbrug_waar_die_naam_van_30afa75d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #497 |
| 498 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_prinsentuin_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #498 |
| 499 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_d_olle_grieze_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #499 |
| 500 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/hoogste_toren_van_nederland_trou_19d5b9a5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #500 |
| 501 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/dat_bedoelde_ik_ook_26710718.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #501 |
| 502 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/te_veel_4bfaca6b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #502 |
| 503 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/dit_is_het_schuitendiep_hier_leg_de7554ec.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #503 |
| 504 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/links_het_gedempte_kattendiep_vr_569f0c54.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #504 |
| 505 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_steentilbrug_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #505 |
| 506 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/handig_voor_als_je_ooit_snel_de__68038726.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #506 |
| 507 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/kijk_dat_noem_ik_nou_een_duideli_2843d601.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #507 |
| 508 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_oosterhaven_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #508 |
| 509 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/achter_de_trompsingel_de_oosterp_29407c8a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #509 |
| 510 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/in_1672_lag_bommen_berend_voor_d_dd86433c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #510 |
| 511 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/geeft_niks_is_al_even_geleden_b65de25b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #511 |
| 512 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_herebrug_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #512 |
| 513 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/we_varen_nu_over_het_verbindings_d794bcf0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #513 |
| 514 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/net_als_mijn_fiets_in_de_schuur_39a595b4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #514 |
| 515 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_het_hoofdstation_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #515 |
| 516 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_emmabrug_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #516 |
| 517 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/het_is_allemaal_e_e_n_ring_mevro_35665ad0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #517 |
| 518 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/ik_had_geen_latijn_wel_een_fiets_00bdf6fe.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #518 |
| 519 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_der_aa_kerk_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #519 |
| 520 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/het_riviertje_heet_de_a_omdat_ze_4142736a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #520 |
| 521 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/dus_ik_had_half_gelijk_2f6bd196.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #521 |
| 522 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_hoge_der_a_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #522 |
| 523 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/de_visserbrug_of_eigenlijk_volge_eca636fb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #523 |
| 524 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/nu_vooral_de_weg_naar_een_visje__9e78b042.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #524 |
| 525 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_noorderhaven_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #525 |
| 526 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/hier_vlakbij_ligt_het_noorderpla_f827d9ff.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #526 |
| 527 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_de_kijk_in_t_jatbrug_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #527 |
| 528 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/precies_a93eb57c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #528 |
| 529 | Rondvaart (gids) | Tammo (gids) (Orus) | `story/m7/gids_het_academiegebouw_tammo.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #529 |
| 530 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/fietsen_47f4da79.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #530 |
| 531 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/dat_was_het_rondje_dames_en_here_e4e00b60.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #531 |
| 532 | Rondvaart (gids) | Tammo (gids) (Orus) | `lines/tammo_gids/het_is_ook_gewoon_waar_54014e67.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #532 |
| 533 | Rondvaart-missie | Tammo (Orus) | `lines/tammo/klaas_zei_dat_hij_tot_vieren_in__6bbe128a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #533 |
| 534 | Rondvaart-missie | Tammo (Orus) | `lines/tammo/behalve_nu_cc056e9e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #534 |
| 535 | Rondvaart-missie | Tammo (gids) (Orus) | `lines/tammo_gids/goed_waar_was_ik_dames_en_heren__69380f64.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #535 |
| 536 | Rondvaart-missie | Tammo (Orus) | `lines/tammo/ik_lees_alles_van_een_bierviltje_8f61847e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #536 |
| 537 | Rondvaart-missie | Tammo (Orus) | `lines/tammo/wat_is_ermee_41ae2f1c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #537 |
| 538 | Rondvaart-missie | Tammo (Orus) | `lines/tammo/dat_is_vandaag_mijn_werk_cb7e15fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #538 |
| 539 | Rondvaart-missie | Tammo (Orus) | `lines/tammo/straks_624071a2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #539 |
| 540 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/links_het_groninger_museum_46a0be80.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #540 |
| 541 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/nee_het_is_niet_ingestort_het_ho_54edc6a1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #541 |
| 542 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/binnen_hangt_kunst_buiten_hangen_073ea079.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #542 |
| 543 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/we_varen_onder_de_herebrug_door_481908a1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #543 |
| 544 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/gaat_die_open_dan_staan_boven_ho_3e74ec6c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #544 |
| 545 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/niemand_klaagt_nou_ja_iedereen_k_5cff85b5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #545 |
| 546 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/de_oosterhaven_woonboten_sloepen_5ef56989.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #546 |
| 547 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/wie_hier_woont_heeft_een_tuin_di_909d2e7b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #547 |
| 548 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/zwaai_maar_ze_zwaaien_terug_of_z_d6a7f924.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #548 |
| 549 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/het_schuitendiep_vroeger_kwamen__3a8bf2a3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #549 |
| 550 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/nu_komen_hier_vooral_fietsen_bin_104c5c75.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #550 |
| 551 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/elk_jaar_vissen_ze_er_honderden__7ce375d6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #551 |
| 552 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/rechts_net_om_de_hoek_de_poelest_72bf360f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #552 |
| 553 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/overdag_slaapt_het_hier_om_twaal_0a796e23.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #553 |
| 554 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/en_om_vier_uur_zegt_heel_grunn_h_98cc0de4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #554 |
| 555 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/links_de_prinsentuin_uit_de_zeve_eea49195.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #555 |
| 556 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/rozen_buxus_en_een_zonnewijzer_d_e2f30b4a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #556 |
| 557 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/het_theehuis_is_open_als_het_nie_6e2ddb48.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #557 |
| 558 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/kijk_rechts_over_de_daken_d_olle_e4b7dc8b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #558 |
| 559 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/zevenennegentig_meter_de_langste_0b75afcc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #559 |
| 560 | Rondvaart-bijbaan (gids) | Tammo (Orus) | `lines/tammo/wie_de_trap_op_loopt_krijgt_uitz_f1978d1a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #560 |
| 561 | Missie-scènes | Tammo (Orus) | `lines/tammo/dus_we_moeten_zwemmen_9a4aba23.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #561 |
| 562 | Missie-scènes | Tammo (Orus) | `lines/tammo/en_de_bewakers_bc591e8d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #562 |
| 563 | Missie-scènes | Tammo (Orus) | `lines/tammo/met_een_slot_erop_en_de_code_6fbcd64c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #563 |
| 564 | Missie-scènes | Tammo (Orus) | `lines/tammo/of_we_worden_schoonmakers_ik_heb_3aab7b9e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #564 |
| 565 | Missie-scènes | Tammo (Orus) | `lines/tammo/jij_bent_de_baas_jij_kiest_be5115b8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #565 |
| 566 | Missie-scènes | Tammo (Orus) | `lines/tammo/instappen_de_motor_draait_al_bce8d6de.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #566 |
| 567 | Missie-scènes | Tammo (Orus) | `lines/tammo/sinds_nu_vol_gas_92673ed2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #567 |
| 568 | Missie-scènes | Tammo (Orus) | `lines/tammo/op_grunn_59974cf4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #568 |
| 569 | Missie-scènes | Tammo (Orus) | `lines/tammo/op_de_laatste_4415f4e0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #569 |
| 570 | Missie-scènes | Tammo (Orus) | `lines/tammo/een_wat_1880e53e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #570 |
| 571 | Missie-scènes | Tammo (Orus) | `lines/tammo/vijf_knopen_vijf_keer_fluiten_75e1a307.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #571 |
| 572 | Missie-scènes | Tammo (Orus) | `lines/tammo/dertig_meter_vlag_losgepikt_door_b8c0254e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #572 |
| 573 | Missie-scènes | Tammo (Orus) | `lines/tammo/moi_ik_kom_voor_de_eierbal_d80b1b47.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #573 |
| 574 | Missie-scènes | Tammo (Orus) | `lines/tammo/hij_knispert_hij_is_zacht_30caa6e3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #574 |
| 575 | Missie-scènes | Tammo (Orus) | `lines/tammo/waar_is_de_echte_jelle_c44ca678.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #575 |
| 576 | Missie-scènes | Tammo (Orus) | `lines/tammo/tessa_de_auto_ik_hou_de_eierball_5e8ed06c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #576 |
| 577 | Missie-scènes | Tammo (Orus) | `lines/tammo/kom_op_jongens_ee_n_keer_luister_fdb507ec.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #577 |
| 578 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/kroegentocht_vier_kroegen_e_e_n__f3573880.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #578 |
| 579 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/te_voet_he_de_hele_poelestraat_s_7f6d72be.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #579 |
| 580 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/de_oude_ebbingestraat_smal_druk__99a3369a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #580 |
| 581 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/loop_de_straat_uit_over_de_ebbin_3ed45cc3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #581 |
| 582 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/de_tankwagen_van_us_mem_vet_staa_ec9de707.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #582 |
| 583 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/kaap_hem_spring_erin_of_schiet_o_5abb487c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #583 |
| 584 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/jelle_heeft_een_reuzenvlag_aan_d_e6859c66.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #584 |
| 585 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/fluit_een_duif_bij_de_toren_en_p_95d878ff.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #585 |
| 586 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/jelle_s_sku_tsje_gooit_los_met_d_3396cfe3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #586 |
| 587 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/vaar_er_met_je_huurboot_achteraa_a8a18403.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #587 |
| 588 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/rotor_roelf_leent_zijn_demoheli__05190c77.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #588 |
| 589 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/eerst_het_umcg_dan_jelles_ballon_d07b4162.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #589 |
| 590 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/tammo_s_escapade_is_gejat_op_zij_7195175c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #590 |
| 591 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/alleen_vraag_rond_volg_het_piepj_6d7c9c65.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #591 |
| 592 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/jelle_daagt_jullie_uit_voor_de_n_4819ba7f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #592 |
| 593 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/doe_de_boodschappen_voor_de_echt_ea9c6d5e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #593 |
| 594 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/gronings_ontzet_de_noordelijke_s_c980a213.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #594 |
| 595 | Missie-intro (terugval) | Tammo (Orus) | `lines/tammo/hou_de_kraam_heel_tegen_het_vuur_774a6f17.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #595 |
| 596 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/wacht_wat_rijdt_daar_het_museumt_28cbe83c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #596 |
| 597 | Missie-cutscenes | Tammo (Orus) | `lines/tammo/een_trekker_met_een_limousine_er_8b66c397.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #597 |
| 598 | Duivenmodus | ~m (Puck) | `lines/bubbles/m/he_mijn_jas_7f0f1e9f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #598 |
| 599 | Duivenmodus | ~f (Aoede) | `lines/bubbles/f/he_mijn_jas_646a0ca2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #599 |
| 600 | Duivenmodus | ~m (Rasalgethi) | `lines/bubbles/m/kreng_van_een_duif_4c082595.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #600 |
| 601 | Duivenmodus | ~f (Autonoe) | `lines/bubbles/f/kreng_van_een_duif_e6138078.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #601 |
| 602 | Duivenmodus | ~m (Puck) | `lines/bubbles/m/he_belediging_van_een_ambtenaar_91b09051.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #602 |
| 603 | Duivenmodus | ~m (Iapetus) | `lines/bubbles/m/mijn_pet_mijn_nieuwe_pet_230311f2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #603 |
| 604 | Duivenmodus | ~m (Sadaltager) | `lines/bubbles/m/he_mijn_patat_7e8711fa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #604 |
| 605 | Duivenmodus | ~f (Vindemiatrix) | `lines/bubbles/f/he_mijn_patat_4d59927d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #605 |
| 606 | Duivenmodus | ~m (Rasalgethi) | `lines/bubbles/m/dat_was_mijn_kroket_3003d9f7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #606 |
| 607 | Duivenmodus | ~f (Sulafat) | `lines/bubbles/f/dat_was_mijn_kroket_0cc9bca2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #607 |
| 608 | Duivenmodus | ~m (Enceladus) | `lines/bubbles/m/ach_wat_een_dikke_duif_80477442.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #608 |
| 609 | Duivenmodus | ~f (Sulafat) | `lines/bubbles/f/ach_wat_een_dikke_duif_b572fb48.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #609 |
| 610 | Duivenmodus | ~m (Schedar) | `lines/bubbles/m/kijk_een_duifje_42abba31.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #610 |
| 611 | Duivenmodus | ~f (Pulcherrima) | `lines/bubbles/f/kijk_een_duifje_1f096f64.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #611 |
| 612 | Wereld (bijnamen & koeien) | ~m (Orus) | `lines/bubbles/m/d_olle_grieze_in_zicht_bijna_thu_5b9e154b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #612 |
| 613 | Wereld (bijnamen & koeien) | ~m (Orus) | `lines/bubbles/m/daar_is_d_olle_grieze_weer_dan_z_60649a59.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #613 |
| 614 | Wereld (bijnamen & koeien) | ~m (Orus) | `lines/bubbles/m/bijna_thuis_d_olle_grieze_wacht__f339b7e8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #614 |
| 615 | Radio Proat | Geesje (Radio Proat) (Pulcherrima) | `lines/geesje_radio_proat/reclame_bouwpakhuis_zelf_in_elka_e9f6687f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #615 |
| 616 | Na het verhaal (intro) | Tammo (Orus) | `lines/tammo/ik_spring_normaal_alleen_over_ee_d7f6f163.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #616 |
| 617 | Na het verhaal (intro) | Tammo (Orus) | `lines/tammo/en_een_meeuw_op_het_dak_zoals_be_c78f1ed5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #617 |
| 618 | Na het verhaal (snackwagen) | Tammo (Orus) | `lines/tammo/ik_doe_de_mayo_dat_kan_ik_bbbc932b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #618 |
| 619 | Na het verhaal (snackwagen) | Tammo (Orus) | `lines/tammo/luik_open_ik_heb_een_schort_om_313e8fb3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #619 |
| 620 | Na het verhaal (snackwagen) | Tammo (Orus) | `lines/tammo/kijk_die_rij_tot_aan_d_olle_grie_e0f94799.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #620 |
| 621 | Na het verhaal (snackwagen) | Tammo (Orus) | `lines/tammo/we_zijn_rijk_nou_ja_rijker_8e96d4d5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #621 |
| 622 | Na het verhaal (snackwagen) | Tammo (Orus) | `lines/tammo/niemand_klaagde_dat_is_hier_een__9dc59934.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #622 |
| 623 | Na het verhaal (snackwagen) | Tammo (Orus) | `lines/tammo/een_kroket_is_geen_frikandel_gen_97f44ffd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #623 |
| 624 | Ommeland (wereldeinden) | Tammo (Orus) | `lines/tammo/hier_houdt_grunn_op_kon_minder_e_8751dfc9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #624 |
| 625 | Ommeland (wereldeinden) | Tammo (Orus) | `lines/tammo/welkom_in_friesland_die_pijl_wij_8bbe118b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #625 |
| 626 | Ommeland (wereldeinden) | Tammo (Orus) | `lines/tammo/de_laatste_frituur_voor_het_eind_f415745e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #626 |
| 627 | Ommeland (wereldeinden) | Tammo (Orus) | `lines/tammo/dus_hier_eindigen_al_die_gejatte_f1e125a6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #627 |
| 628 | Ommeland (wereldeinden) | Tammo (Orus) | `lines/tammo/laatste_lichting_nooit_eindelijk_faefae64.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #628 |
| 629 | Ommeland (wereldeinden) | Tammo (Orus) | `lines/tammo/twaalf_keer_het_einde_van_de_wer_8c8bf3b8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #629 |
| 630 | Na het verhaal (De Koe van Ome Jan) | Tammo (Orus) | `lines/tammo/wie_steelt_er_nou_een_koe_47bcdbe2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #630 |
| 631 | Na het verhaal (De Koe van Ome Jan) | Tammo (Orus) | `lines/tammo/wat_moeten_die_nou_met_een_koe_e80bc798.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #631 |
| 632 | Na het verhaal (De Koe van Ome Jan) | Tammo (Orus) | `lines/tammo/graag_gedaan_jan_kon_minder_980b03a7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #632 |
| 633 | Na het verhaal (De Koe van Ome Jan) | Tammo (Orus) | `lines/tammo/kom_op_geertje_naar_huis_d28fdf5d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #633 |
| 634 | Na het verhaal (De Koe van Ome Jan) | Tammo (Orus) | `lines/tammo/geertje_blijft_staan_terug_ze_wa_3eae1f08.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #634 |
| 635 | Na het verhaal (De Koe van Ome Jan) | Tammo (Orus) | `lines/tammo/die_trekker_zit_vlak_achter_haar_4e3ce379.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #635 |
| 636 | Na het verhaal (De Koe van Ome Jan) | Tammo (Orus) | `lines/tammo/ram_die_trekker_dan_zijn_ze_even_08235729.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #636 |
| 637 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/we_zijn_ze_kwijt_rustig_aan_nu_n_9b53c3be.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #637 |
| 638 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/klemgereden_eruit_en_wegwezen_0fe71167.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #638 |
| 639 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/die_heeft_de_pliesie_gebeld_door_6b5243c4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #639 |
| 640 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/oei_dat_zag_de_pliesie_d8c06d61.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #640 |
| 641 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/flits_daar_gaat_mijn_geld_89ba17ef.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #641 |
| 642 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/hij_staat_in_de_fik_eruit_nu_ab3e6df7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #642 |
| 643 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/we_zinken_eruit_eruit_eba9b719.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #643 |
| 644 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/ik_kan_niet_meer_naar_de_kant_976ac4b6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #644 |
| 645 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/code_rood_hou_je_fiets_maar_goed_a9317401.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #645 |
| 646 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/een_eierbal_en_nog_warm_ook_f434558b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #646 |
| 647 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/allemaal_elke_eierbal_van_grunn__38c6a0fe.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #647 |
| 648 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/die_is_van_ons_hij_staat_in_de_g_0a1b908d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #648 |
| 649 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/promotie_meer_geld_maar_ook_zwaa_189476ea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #649 |
| 650 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/nieuw_record_kon_minder_he_3c45c6e1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #650 |
| 651 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/we_hebben_een_trein_dit_wordt_ee_a8af4bcf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #651 |
| 652 | HUD-kaarten (Tammo/Tessa) | Tammo (Orus) | `lines/tammo/eerst_afmaken_waar_we_mee_bezig__40c11152.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #652 |
| 653 | Berichten (verhaal) | Tammo (Orus) | `sms/tammo/nog_even_dit_het_staat_op_je_kaa_8cff249a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #653 |
| 654 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/eerst_de_stroomkast_twee_camera__85314790.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #654 |
| 655 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/camera_s_op_herhaling_nu_de_acht_be674738.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #655 |
| 656 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/zaal_1_die_bewaker_loopt_rondjes_d45891e1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #656 |
| 657 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/overall_aan_emmer_mee_die_bewake_548e6f3d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #657 |
| 658 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/pasje_erlangs_en_door_de_glazen__23a0ac70.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #658 |
| 659 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_entreehal_ee_n_bewaker_loopt__16b635cf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #659 |
| 660 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/zaal_3_bukken_onder_de_hoge_lase_bb190cd6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #660 |
| 661 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/alarm_het_kussen_was_een_drukpla_09dabe32.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #661 |
| 662 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/jij_stuurt_ik_kijk_achterom_schu_bf684798.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #662 |
| 663 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/uitstappen_jong_fatbikes_ontwijk_f446d217.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #663 |
| 664 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/even_stilstaan_c24209f3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #664 |
| 665 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/nog_pliesie_achter_ons_eerst_afs_bfd51d3d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #665 |
| 666 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/uitstappen_bij_de_duiven_een_dui_c5c698a5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #666 |
| 667 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/even_stilstaan_anders_kan_er_nie_46bff9dc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #667 |
| 668 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/met_de_auto_he_die_hoort_erbij_c18b6f52.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #668 |
| 669 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/uitstappen_dit_doe_je_te_voet_3bdc2de9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #669 |
| 670 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/dit_gaat_over_het_water_pak_een__43ff9072.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #670 |
| 671 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/chocola_9cdab153.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #671 |
| 672 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/hij_slingert_durk_krijgt_de_zenu_b2a528ef.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #672 |
| 673 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/hij_slingert_nog_even_de_banden__5fb94ea6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #673 |
| 674 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/hij_grist_de_eierbal_0d28be01.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #674 |
| 675 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ze_rijden_de_escapade_zo_de_goed_65c1f5eb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #675 |
| 676 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/te_laat_de_escapade_staat_al_op__8dce568b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #676 |
| 677 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/au_vonken_nog_een_keer_rustig_23abfb3c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #677 |
| 678 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/laat_mij_maar_alle_zekeringen_te_582b0025.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #678 |
| 679 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/gezien_de_bewaker_schijnt_je_rec_62405a68.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #679 |
| 680 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ik_gooi_een_steentje_in_het_wate_8e1dd8ed.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #680 |
| 681 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ik_laat_een_emmer_vallen_nu_ze_k_25d0085a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #681 |
| 682 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/geef_maar_ik_doe_het_met_mijn_bi_6cf1739f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #682 |
| 683 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/pasje_binnen_vlugge_vingers_zeg_febbe053.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #683 |
| 684 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ik_tik_op_het_raam_nu_010a1978.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #684 |
| 685 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/piep_die_laser_zag_je_terug_naar_50ec9a02.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #685 |
| 686 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ik_zie_een_kastje_met_laser_erop_09e84d8f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #686 |
| 687 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/probeer_1953_negentien_vijf_drie_25bc73fa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #687 |
| 688 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/nee_die_klikte_niet_voel_maar_ee079d67.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #688 |
| 689 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/handen_vol_eerst_neerzetten_488b5b86.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #689 |
| 690 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/eerst_deze_fiets_in_het_busje_ze_798a7b41.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #690 |
| 691 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/eerst_dit_naar_de_achterkant_van_585ce7f4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #691 |
| 692 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/eerst_dit_naar_de_voordeur_c27b1332.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #692 |
| 693 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/weer_eentje_het_depot_in_d2acfe2d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #693 |
| 694 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/label_erop_busje_in_a0a39420.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #694 |
| 695 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/nog_eentje_minder_in_de_weg_cb54c253.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #695 |
| 696 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/gas_eraf_de_toeristen_willen_het_57bcefeb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #696 |
| 697 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/he_de_deuren_zijn_nog_open_71018d52.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #697 |
| 698 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/te_vroeg_lekker_rap_maar_de_dien_450aff67.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #698 |
| 699 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/voor_op_schema_de_passagiers_kla_03675990.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #699 |
| 700 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/regen_de_friet_wordt_slap_doortr_8fe93d02.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #700 |
| 701 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/aangekomen_sjouw_alles_uit_het_b_5fb1e016.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #701 |
| 702 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/met_drank_op_achter_het_stuur_de_e881428d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #702 |
| 703 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/brand_geblust_dat_scheelt_n_boel_da9cb1ab.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #703 |
| 704 | Hints (Tammo/Tessa) | Anita (Callirrhoe) | `hints/anita/brand_geblust_dat_scheelt_n_boel_f860b2dd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #704 |
| 705 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/gas_vasthouden_luik_dicht_en_weg_18db98da.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #705 |
| 706 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/plons_duiven_kunnen_niet_zwemmen_17e814b3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #706 |
| 707 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/niet_nu_die_meeuw_kijkt_mee_9fd2b0a7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #707 |
| 708 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/een_meeuw_hij_wil_je_patat_3193d48a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #708 |
| 709 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/boink_die_meeuw_spreekt_fries_2abb9bb3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #709 |
| 710 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/zitmoi_nu_snap_ik_waarom_ze_hem__91f00cbf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #710 |
| 711 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ee_n_schroefje_te_weinig_ach_een_c581b3b1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #711 |
| 712 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/lekker_lichtje_nu_is_het_echt_ge_c5f8c908.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #712 |
| 713 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/wat_een_bed_hier_kom_ik_nooit_me_47767eea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #713 |
| 714 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/stekkies_verkocht_aan_de_buren_g_686d2c65.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #714 |
| 715 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/oma_trijntje_heeft_gelijk_he_die_ac4cbeb2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #715 |
| 716 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/als_we_hem_vinden_brengen_we_hem_5765c82e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #716 |
| 717 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ver_weg_he_open_de_kaart_daar_be_8bf3f56b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #717 |
| 718 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/dat_is_een_heel_eind_via_de_kaar_5774d079.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #718 |
| 719 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ver_weg_he_er_rijdt_ook_een_bus__f3131ee5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #719 |
| 720 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/wist_je_dat_het_ook_met_het_ov_k_b4f8fbae.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #720 |
| 721 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/geen_zin_om_zo_ver_te_rijden_pak_52a181c4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #721 |
| 722 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/haal_jelles_sku_tsje_in_en_sprin_cd0b8279.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #722 |
| 723 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/daar_vaart_hij_het_reitdiep_af_z_fc508ddd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #723 |
| 724 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/het_zout_van_oma_ligt_bij_noordp_8755ba1a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #724 |
| 725 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/drie_zoutkuipen_op_de_kwelder_he_0a279425.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #725 |
| 726 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/drie_kuipen_zout_rennen_naar_de__41380aff.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #726 |
| 727 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/breng_geesjes_zestig_eieren_heel_4196b08a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #727 |
| 728 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_trekker_staat_bij_de_schuur_i_9fc0de96.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #728 |
| 729 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_dorpsweg_is_afgezet_via_de_wi_b5b77de8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #729 |
| 730 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/halfweg_even_stil_de_kratten_zij_ab3a2ac5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #730 |
| 731 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/door_naar_usquert_de_kerk_staat__0a263686.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #731 |
| 732 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/als_jelle_de_koffer_loslaat_pakk_e70a5784.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #732 |
| 733 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/over_het_kerkenpad_door_de_kerkt_98401152.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #733 |
| 734 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/bijna_bij_de_sloot_jelle_zit_er__83facecc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #734 |
| 735 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/jelle_ligt_in_de_sloot_naar_de_b_8613e1d9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #735 |
| 736 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/loop_heelhuids_door_de_fatbikes__b50edf9d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #736 |
| 737 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/een_sloep_op_het_oosterdiep_elf__0c965364.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #737 |
| 738 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/brug_acht_negen_en_tien_niet_te__307c9ec5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #738 |
| 739 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/brug_elf_aan_de_overkant_staat_d_4cb80d6a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #739 |
| 740 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/wiebelwerk_websites_met_karakter_9b0ee7d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #740 |
| 741 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/wiebelwerk_websites_met_karakter_9f3359e6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #741 |
| 742 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/beantwoord_de_intake_een_fout_an_3aec82c8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #742 |
| 743 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_accountmanager_belt_een_colle_22463d3f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #743 |
| 744 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/hij_loopt_twee_stappen_achter_je_e2090ad3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #744 |
| 745 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/drie_camera_s_in_de_gang_wacht_t_1987446b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #745 |
| 746 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/het_logboek_van_12_augustus_blij_86b32ed7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #746 |
| 747 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/tessa_heeft_het_logboek_geprint__d999167b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #747 |
| 748 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/het_perron_in_veendam_de_machini_313015c0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #748 |
| 749 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_trein_staat_stil_de_machinist_aa5be044.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #749 |
| 750 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/instappen_met_e_bij_de_kop_w_is__9bbe11a8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #750 |
| 751 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/vesting_bourtange_fakkels_een_gr_5a320fa1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #751 |
| 752 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/het_beleg_begint_berend_is_de_bi_d17a7d8f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #752 |
| 753 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/blijf_op_de_wal_staan_de_kartonn_6715d693.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #753 |
| 754 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/het_leger_van_de_bisschop_komt_a_f916d8ba.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #754 |
| 755 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/blijf_op_de_noordwal_staan_tot_h_4b4f7d1a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #755 |
| 756 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/durk_en_douwe_houden_je_bezig_na_34ed86d4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #756 |
| 757 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/durk_en_douwe_springen_mee_aanlo_12c36149.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #757 |
| 758 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/mem_en_oma_trijntje_zitten_in_de_f06b7018.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #758 |
| 759 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/houd_de_deur_van_de_kruitkelder__c4aaa50f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #759 |
| 760 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_tweede_deur_geeft_mee_rennen_c1608fb9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #760 |
| 761 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/houd_ook_de_tweede_deur_daarna_d_c0796402.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #761 |
| 762 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_derde_deur_de_bal_blijft_hier_5c29331b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #762 |
| 763 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_laatste_deur_daarna_naar_de_p_51cf9b30.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #763 |
| 764 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/links_is_vrij_naar_de_poort_bere_bf9402a5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #764 |
| 765 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_naspeling_is_klaar_blijf_even_f1dc5452.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #765 |
| 766 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_kras_van_de_wagon_zit_op_de_e_947f02ce.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #766 |
| 767 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/mems_appje_de_trein_met_de_rode__47a5cae7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #767 |
| 768 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/hij_trekt_al_op_langs_het_spoor__b4f28ea7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #768 |
| 769 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_trein_rijdt_druk_op_spatie_om_e87508db.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #769 |
| 770 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/jelles_mannen_staan_op_de_wagon__7c76ec5e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #770 |
| 771 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/oma_heeft_alle_vrienden_met_hun__9e75fa96.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #771 |
| 772 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/blijf_bij_de_wagen_henk_bouwt_he_23021a92.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #772 |
| 773 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/henk_zaagt_een_gat_in_de_zijkant_6eeaa325.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #773 |
| 774 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/instappen_tinus_wijst_naar_het_w_e086fa47.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #774 |
| 775 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/gas_sturen_niet_vastlopen_henk_w_1ad93cad.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #775 |
| 776 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/durk_en_douwe_in_jelles_limo_hou_48a47a30.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #776 |
| 777 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/rij_hem_de_modder_in_als_de_acht_feed3d3d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #777 |
| 778 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/vast_tinus_haakt_de_trekker_aan__1c10146f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #778 |
| 779 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/rij_voorop_de_colonne_volgt_zola_91ac2b9b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #779 |
| 780 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ee_n_vriend_rijdt_vlak_naast_jul_7596b732.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #780 |
| 781 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/instappen_tessa_zei_wij_voorop_010388aa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #781 |
| 782 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/rij_voorop_naar_aduard_wie_te_ve_b6a4af07.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #782 |
| 783 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/nog_vijf_kilometer_de_hele_colon_3f1e45dc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #783 |
| 784 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/bak_in_oma_s_keuken_ei_zout_grof_8245aa8b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #784 |
| 785 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/oma_s_volgorde_eerst_het_ei_dan__ec64947f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #785 |
| 786 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/kwart_voor_drie_de_limo_rijdt_na_964ada11.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #786 |
| 787 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/oma_s_volgorde_ei_zout_grof_meel_f0d16170.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #787 |
| 788 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/kwart_voor_drie_instappen_de_lim_49ac03e7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #788 |
| 789 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/berend_proeft_voor_het_laatst_ze_62b01348.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #789 |
| 790 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/willemiens_huis_in_loppersum_boe_f98990b9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #790 |
| 791 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/boeken_in_kleine_dozen_blijf_bij_fdc6386a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #791 |
| 792 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/breekbaar_in_de_krant_blijf_in_d_7f7b7f24.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #792 |
| 793 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_kat_wil_nergens_in_wacht_tot__ff6cf3bc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #793 |
| 794 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_dozen_staan_klaar_naar_de_ver_bac6a78e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #794 |
| 795 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_verhuisbus_staat_voor_het_hui_1a6213e6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #795 |
| 796 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/rustig_rijden_niet_om_de_spullen_39698032.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #796 |
| 797 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/een_buurtfeest_op_het_erf_in_lop_2616ebd4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #797 |
| 798 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/tafels_op_het_erf_blijf_staan_to_c000632a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #798 |
| 799 | Keuzegesprekken | Willemien (Aoede) | `lines/willemien/de_lange_tafel_nog_waar_moet_die_b5ed39bf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #799 |
| 800 | Keuzegesprekken | Willemien (Aoede) | `lines/willemien/voor_het_huis_dan_zien_ze_dat_he_177e8e41.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #800 |
| 801 | Keuzegesprekken | Willemien (Aoede) | `lines/willemien/onder_de_boom_daar_zaten_we_vroe_a27b3c65.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #801 |
| 802 | Keuzegesprekken | Willemien (Aoede) | `lines/willemien/midden_op_het_erf_dan_hoeft_niem_180524fd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #802 |
| 803 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_foto_hangt_in_de_gang_waar_je_e13e3c7c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #803 |
| 804 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/een_hooiberg_op_de_heide_ten_noo_1080b90b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #804 |
| 805 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/aanvallen_eerst_de_gracht_lammer_21ccc193.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #805 |
| 806 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/boven_jullie_komt_meel_hoofd_oml_05122999.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #806 |
| 807 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/blijf_op_het_bolwerk_staan_tot_d_540de35e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #807 |
| 808 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/blijf_op_het_bolwerk_staan_tot_d_f95fd7f1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #808 |
| 809 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/het_derde_bolwerk_tinus_trekt_de_6d7ab59c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #809 |
| 810 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/blijf_op_het_bolwerk_staan_tot_d_86e5e467.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #810 |
| 811 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/drie_vlaggen_naar_de_poort_en_ho_8e7349ca.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #811 |
| 812 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_snackwagen_staat_open_iederee_0a1ce2d5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #812 |
| 813 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_rij_staat_binnen_achter_de_gl_bb1d8947.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #813 |
| 814 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/blijf_in_de_rij_staan_tot_4117_w_679bfc91.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #814 |
| 815 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/alles_bij_elkaar_nu_inschrijven__c1c11d35.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #815 |
| 816 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/berend_pakt_zijn_sleutels_terug__8944add9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #816 |
| 817 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/eerst_de_grote_markt_vijftienhon_424120cf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #817 |
| 818 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/in_de_kooi_van_de_kraan_lammert__35747c02.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #818 |
| 819 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/van_boven_zag_je_hem_de_blauwe_a_85b46e75.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #819 |
| 820 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/het_papierenvak_zit_achter_drie__cf842834.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #820 |
| 821 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/klaar_terug_door_de_stapels_naar_60e97afb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #821 |
| 822 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/de_auto_blijft_bij_de_sluis_lamm_2a083678.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #822 |
| 823 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/instappen_de_trekker_limo_van_je_d9cbd146.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #823 |
| 824 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/naar_de_sluis_van_delfzijl_over__24b97c12.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #824 |
| 825 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/roelfiens_rode_gewasspuiter_staa_e9f47e39.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #825 |
| 826 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/opstijgen_en_laag_over_het_graan_5ebb9c06.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #826 |
| 827 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/spandoek_opgepikt_laag_blijven_n_028b69f4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #827 |
| 828 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/ze_lezen_het_door_de_rij_kramen_3b76a234.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #828 |
| 829 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/voorbij_de_kermis_nu_terug_naar__959c5f21.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #829 |
| 830 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/terug_naar_de_strook_gas_terug_m_4167ca05.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #830 |
| 831 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/podium_in_de_kiezelrace_dan_vert_48887f24.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #831 |
| 832 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/instappen_de_tankwagen_staat_bij_ce5b97f5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #832 |
| 833 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/instappen_bij_dijkstra_spatie_om_64a6e3c8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #833 |
| 834 | Hints (Tammo/Tessa) | Tammo (Orus) | `hints/tammo/loop_langs_drie_tenten_en_drink__8059ba59.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #834 |
| 835 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/dat_is_een_pan_met_een_verhaal_b4ad0266.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #835 |
| 836 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/ik_morgen_06f3414d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #836 |
| 837 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/wie_neemt_de_badkamer_als_eerste_336b767f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #837 |
| 838 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/je_zit_hier_aan_tafel_fea6e5c5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #838 |
| 839 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/er_stond_geen_naam_op_b7efcbb8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #839 |
| 840 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/ik_las_dat_als_een_suggestie_94c081ce.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #840 |
| 841 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/koffie_f36dc5b3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #841 |
| 842 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/ik_zet_er_twee_neer_dan_kies_jij_841b8af1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #842 |
| 843 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/ik_zie_mijn_naam_zeven_keer_4c93519f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #843 |
| 844 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/dat_is_een_eerlijke_ruil_538fc4bb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #844 |
| 845 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/je_wekker_ging_om_zes_uur_af_b3a0faa4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #845 |
| 846 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/dat_wist_de_hele_flat_nu_ook_036f0bde.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #846 |
| 847 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/roerei_of_spiegelei_fbb82d0d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #847 |
| 848 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/roerei_dan_zie_je_niet_dat_het_m_6fa95b47.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #848 |
| 849 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/het_is_goed_97201844.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #849 |
| 850 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/omdat_het_altijd_goed_is_d92e590d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #850 |
| 851 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/waar_c8edf50c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #851 |
| 852 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/je_haar_zit_anders_644e671d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #852 |
| 853 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/het_staat_je_goed_op_dinsdag_d90c71d7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #853 |
| 854 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/ik_heb_een_eierbal_gebakken_voor_cc47fdbb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #854 |
| 855 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/hij_is_creatief_edae7e63.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #855 |
| 856 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/dan_krijgt_de_frietwagen_een_nie_8a2c5b1e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #856 |
| 857 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/een_grote_zodat_jij_hem_ziet_d9bbeb81.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #857 |
| 858 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/maakt_niet_uit_6bb74591.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #858 |
| 859 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/omdat_jij_naast_me_zit_be3522fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #859 |
| 860 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/dans_je_mee_8a0a7d71.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #860 |
| 861 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/overal_waar_jij_staat_3baa671e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #861 |
| 862 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/koffie_staat_klaar_027f0493.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #862 |
| 863 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/wacht_ik_moet_even_gaan_zitten_c976ceff.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #863 |
| 864 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/dan_de_kade_7aff1578.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #864 |
| 865 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/daarna_iets_met_jou_08fdcd3e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #865 |
| 866 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/je_weet_het_nog_43472179.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #866 |
| 867 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/dat_is_veel_6de340a5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #867 |
| 868 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/het_is_tweee_ntwintig_graden_631b8d35.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #868 |
| 869 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/omdat_ik_het_fijn_vind_fccf497e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #869 |
| 870 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/niemand_zoekt_ons_ac33b0eb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #870 |
| 871 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/ik_wen_eraan_f6cb9f1f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #871 |
| 872 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/roerei_zoals_jij_het_wilt_04f2dcd3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #872 |
| 873 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/dat_was_de_oefening_43009ff6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #873 |
| 874 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/vijf_98324fee.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #874 |
| 875 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/ik_zei_toch_morgen_597766da.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #875 |
| 876 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/ik_ben_een_man_van_mijn_woord_22c2d0db.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #876 |
| 877 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/wat_doen_we_vandaag_a4252802.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #877 |
| 878 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/niks_is_een_goed_plan_073a6a22.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #878 |
| 879 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/rikus_heeft_altijd_gelijk_0b3dddc3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #879 |
| 880 | Terugkeer (vignetten) | Tammo (Orus) | `lines/tammo/dan_zal_het_wel_kloppen_4bcf6172.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #880 |
| 881 | Beppe (gesprekken thuis) | Tammo (Orus) | `lines/tammo/beppe_96cc59b2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #881 |
| 882 | Beppe (gesprekken thuis) | Tammo (Orus) | `lines/tammo/ze_maakte_altijd_te_veel_6106902c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #882 |
| 883 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/dan_rolt_hij_door_ballen_kunnen__7c8bd70d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #883 |
| 884 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/het_is_een_feit_troost_komt_na_a_abaf4e87.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #884 |
| 885 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/ik_ben_haar_zaakwaarnemer_ik_reg_6a335f99.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #885 |
| 886 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/sinds_vanochtend_half_negen_973f5ba1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #886 |
| 887 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/er_zit_een_contract_in_voor_als__c49236b3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #887 |
| 888 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/is_dat_een_compliment_2b4027c6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #888 |
| 889 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/ik_ben_de_zaakwaarnemer_f018a6dc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #889 |
| 890 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/ik_sta_bij_het_hek_waar_jij_het__6f887176.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #890 |
| 891 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/ik_heb_ook_een_map_adcb9566.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #891 |
| 892 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/hij_is_zwaar_eacfa744.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #892 |
| 893 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/het_is_een_perceel_dat_weegt_mee_489b68c0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #893 |
| 894 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/ik_heb_geen_verstand_van_koeien_24b9c6ed.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #894 |
| 895 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/ik_zat_erbij_dat_is_niet_hetzelf_f5772141.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #895 |
| 896 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/met_soep_3b379d63.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #896 |
| 897 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/ik_til_8d62b2db.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #897 |
| 898 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/is_er_een_handleiding_e2a80ce5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #898 |
| 899 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/welke_knop_0c02790f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #899 |
| 900 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/een_plekje_09afc851.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #900 |
| 901 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/het_is_een_goed_woord_cb5882d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #901 |
| 902 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/zes_uur_waarvoor_42ae6b11.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #902 |
| 903 | Carrièrescènes (begin voetbal en Bezit) | Tammo (Orus) | `lines/tammo/het_is_zomer_ef8ea11b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #903 |

De wachtrij heeft 903 clips (5 manifest(en): lines, banter, story, sms, hints).

## 2. Wacht op een Groningse spreektekst of stemkeuze

| Stap | Reden | Regels |
|---|---|---|
| F3 | Groningse spreektekst ontbreekt | 7 |
| h16-oudwoude | Groningse spreektekst ontbreekt | 1 |
| h16-vrijdag | Groningse spreektekst ontbreekt | 4 |

Alle 12 regels staan met bron, spreker, stem en beoogde bestandsnaam in `TTS-OPNAMELIJST-735.jsonl` (status `stemkeuze` of `spreektekst`); die kunnen pas in de wachtrij als de stem of de spreektekst er is.

## 3. Technische laadhint (aparte beslissing)

De nieuwe laadhint `"De weg hier wordt nog geladen. Even wachten…"` staat bewust **niet** in de wachtrij: `scripts/voicelines_collect.mjs` zet hem in `TECH_HINTS` (een technische melding, geen stem). Het issue #735 noemt hier 2 clips (Tammo/Anita) voor. Wil de eigenaar die toch, dan is dat een aparte opname en een uitzondering in `TECH_HINTS`; deze lijst telt hem niet mee. (TECH_HINTS bevestigd in de bron.)

## 4. Wat de eigenaar daarna doet

1. `node scripts/tts_opnameronde.mjs --budget 2.5` (vraagt niets en leest geen sleutel; de TTS-module leest de eigenaar-sleutel zelf).
2. `node scripts/build_story_data.mjs` zet de opgenomen regels op voiced (de wrapper doet dit al).
3. `node scripts/voice_coverage.mjs --quiet` moet daarna zonder ontbrekende regels blijven.
4. Deze lijst verversen met `node scripts/tts_opnamelijst.mjs` en het issue #735 bijwerken met de nieuwe stand.

## 5. Verschil met #735

Het issue telt 670 regels/671 clips (67 klaar + 604 wachtend, plus de laadhint van 2 clips). De huidige bronnen geven 915 regels/clips: 903 klaar + 12 wachtend. Dat verschil komt doordat `script.json`, `gronings_spoken.json` en de opnames sinds 6-11 zijn bijgewerkt; deze lijst volgt de code, niet het issue.
