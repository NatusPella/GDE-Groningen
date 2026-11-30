# TTS-opnamelijst #735: definitieve lijst van deze ronde

Gegenereerd door `node scripts/tts_opnamelijst.mjs` uit `game/storydata/script.json`, `scripts/tts_lines.json`, `scripts/gronings_spoken.json` en `scripts/tts_cast.mjs`. Niet met de hand aanpassen; draai `node scripts/tts_opnamelijst.mjs --check` om te zien of deze lijst achterloopt.

**Stand van deze bronnen:** 759 clips staan klaar in de wachtrij (`scripts/tts_lines.json`), 604 verhaalregels wachten nog (0 op een stemkeuze, 604 op een Groningse spreektekst). Samen **1363 regels/clips**. De 37 bewust stille appjes (`channel: app-stil`) staan er niet op.

> Het issue #735 noemt 670 regels/671 clips (stand 6-11-2026). De scripts zijn de bron: inmiddels zijn er regels bijgekomen of opgenomen, dus deze lijst telt wat de code nu zegt. Zie "Verschil met #735" onderaan.

## Route (LiteLLM, #689)

- Endpoint: `https://litellm.natuspella.nl/v1beta/interactions` (de gateway van de eigenaar; `LITELLM_BASE_URL` overschrijft het adres).
- Modelalias: `google/gemini-3.8-flash-lite-tts`; stem en stijl komen per regel uit de wachtrij.
- De sleutel staat **niet** in de repo: de eigenaar zet `LITELLM_API_KEY` in zijn eigen `.env` (gitignored, `GDE_ENV` wijst naar een andere plek) of in de omgeving. Deze lijst leest `.env` niet en print geen sleutel.
- Batchcommando (wat de runbook gebruikt): `python3 scripts/tts_lines.py --budget 2.5`; de exacte curl per regel staat in `TTS-OPNAMELIJST-735.jsonl` (kolom `curl`).

## 1. Klaar om op te nemen (in de wachtrij)

| # | Bron (scène) | Stem | Bestandsnaam | Commando |
|---|---|---|---|---|
| 1 | h3-koos | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/koos_zijlema_vis_veertig_jaar_wa_249211c3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #1 |
| 2 | h3-koos | Tammo (Orus) | `lines/tammo/wie_koopt_de_standplaatsen_214a15df.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #2 |
| 3 | h3-koos | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/haring_is_vijf_euro_cb5a6aee.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #3 |
| 4 | h3-koos | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/een_antwoord_kost_meer_e2aa7f75.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #4 |
| 5 | h3-koos | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/mijn_kraam_staat_er_ook_in_elke__30f36ee2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #5 |
| 6 | h3-koos | Tammo (Orus) | `lines/tammo/ee_n_stempel_e_e_n_man_82a94bf0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #6 |
| 7 | h3-koos | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/ik_zeg_niks_dat_is_acht_euro_met_e9591d5d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #7 |
| 8 | h3-koos | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/niks_is_mijn_beste_product_6f4da35e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #8 |
| 9 | h3-borrel | Tammo (Orus) | `lines/tammo/een_agenda_voor_een_borrel_fdb63147.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #9 |
| 10 | h3-borrel | Tammo (Orus) | `lines/tammo/die_hebben_we_d83b1084.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #10 |
| 11 | h3-borrel | Tammo (Orus) | `lines/tammo/wij_hebben_geen_wagen_181be691.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #11 |
| 12 | h3-concierge | Tammo (Orus) | `lines/tammo/mevrouw_boelens_die_beslist_hier_05efd9a2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #12 |
| 13 | h3-concierge | Mevrouw Boelens (Sulafat) | `lines/mevrouw_boelens/ik_bepaal_niks_ik_houd_de_orde_w_9b140c15.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #13 |
| 14 | h3-concierge | Mevrouw Boelens (Sulafat) | `lines/mevrouw_boelens/zonder_stempel_hangt_het_niet_da_c29e1618.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #14 |
| 15 | h3-concierge | Tammo (Orus) | `lines/tammo/dat_hangt_er_al_782f02ca.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #15 |
| 16 | h3-concierge | Mevrouw Boelens (Sulafat) | `lines/mevrouw_boelens/sinds_vanochtend_met_stempel_ik__8ab814d6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #16 |
| 17 | h3-concierge | Mevrouw Boelens (Sulafat) | `lines/mevrouw_boelens/heeft_er_nu_ook_een_ik_ben_onpar_42f73dec.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #17 |
| 18 | h3-concierge | Mevrouw Boelens (Sulafat) | `lines/mevrouw_boelens/niet_voor_mij_voor_de_orde_en_bl_3b4da451.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #18 |
| 19 | h3-plantsoen | Tammo (Orus) | `lines/tammo/mooi_park_dc7b4366.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #19 |
| 20 | h3-plantsoen | Tammo (Orus) | `lines/tammo/mevrouw_wiersma_tiende_verdiepin_f2f24717.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #20 |
| 21 | h3-plantsoen | Mevrouw Wiersma (Pulcherrima) | `lines/mevrouw_wiersma/eenentwintig_4129f878.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #21 |
| 22 | h3-plantsoen | Tammo (Orus) | `lines/tammo/pardon_318ea091.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #22 |
| 23 | h3-plantsoen | Mevrouw Wiersma (Pulcherrima) | `lines/mevrouw_wiersma/zoveel_centimeter_zaten_jullie_g_899f2865.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #23 |
| 24 | h3-plantsoen | Mevrouw Wiersma (Pulcherrima) | `lines/mevrouw_wiersma/dat_is_een_trend_ik_lees_ook_de__f83e7ada.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #24 |
| 25 | h3-plantsoen | Tammo (Orus) | `lines/tammo/alles_is_van_de_stad_behalve_onz_d4203839.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #25 |
| 26 | h3-fiets | Tammo (Orus) | `lines/tammo/hidde_hij_maakte_mijn_eerste_fie_952c7c58.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #26 |
| 27 | h3-fiets | Tammo (Orus) | `lines/tammo/dat_zei_je_ook_toen_ik_acht_was_5779cb7d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #27 |
| 28 | N5.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/er_ligt_ook_een_brief_van_hindri_214ca6b8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #28 |
| 29 | J4 | Femke (Leda) | `lines/femke/het_is_toch_een_dubbele_date_rik_90c7dc34.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #29 |
| 30 | J4 | Rikus (Schedar) | `lines/rikus/het_is_een_dubbele_friet_f641608a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #30 |
| 31 | h1x-flat | Anita (Callirrhoe) | `lines/anita/ee_n_matras_drie_dozen_en_een_po_5e60d70a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #31 |
| 32 | h1x-flat | Tammo (Orus) | `lines/tammo/de_mosterd_is_van_oma_a0bb8f9a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #32 |
| 33 | h1x-flat | Anita (Callirrhoe) | `lines/anita/dan_nemen_we_die_mee_naar_boven__7940acac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #33 |
| 34 | h1x-flat | Tammo (Orus) | `lines/tammo/wat_is_dat_voor_kaartje_3b172bc4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #34 |
| 35 | h1x-flat | Anita (Callirrhoe) | `lines/anita/van_de_kiezelweek_vijf_jaar_gele_ac29148d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #35 |
| 36 | h1x-flat | Tammo (Orus) | `lines/tammo/een_lamp_of_een_bank_92f5c2c0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #36 |
| 37 | h1x-flat | Anita (Callirrhoe) | `lines/anita/eerst_een_lamp_op_een_bank_kun_j_d53ac6f6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #37 |
| 38 | h1x-flat | Anita (Callirrhoe) | `lines/anita/zes_weken_dan_weten_we_of_we_hie_84e4303e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #38 |
| 39 | h1x-flat | Tammo (Orus) | `lines/tammo/we_blijven_d0b418e4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #39 |
| 40 | h1x-bakkie | Berend Bos (Charon) | `lines/berend_bos/moi_het_bakkie_leeft_nog_geen_kr_01322e5c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #40 |
| 41 | h1x-bakkie | Anita (Callirrhoe) | `lines/anita/dank_u_dat_wij_hem_mochten_lenen_502f2766.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #41 |
| 42 | h1x-bakkie | Berend Bos (Charon) | `lines/berend_bos/ik_leen_hem_niet_ik_wil_dat_jull_80758cb9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #42 |
| 43 | h1x-bakkie | Tammo (Orus) | `lines/tammo/waarom_a7facbaa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #43 |
| 44 | h1x-bakkie | Berend Bos (Charon) | `lines/berend_bos/omdat_je_pas_weet_hoe_een_bak_ri_f22843d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #44 |
| 45 | h1x-bakkie | Anita (Callirrhoe) | `lines/anita/wat_moet_erin_ad105b4d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #45 |
| 46 | h1x-bakkie | Berend Bos (Charon) | `lines/berend_bos/een_bank_twee_stoelen_en_een_kas_a39c93ae.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #46 |
| 47 | h1x-bakkie | Berend Bos (Charon) | `lines/berend_bos/rij_zoals_je_met_je_oma_rijdt_da_d6f9d409.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #47 |
| 48 | h1x-bakkie | Tammo (Orus) | `lines/tammo/dat_doen_wij_3637f344.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #48 |
| 49 | h2x-stempel | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/uw_bon_is_betaald_de_auto_is_dus_58434820.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #49 |
| 50 | h2x-stempel | Anita (Callirrhoe) | `lines/anita/dank_u_waarom_staat_u_dan_weer_b_1b1e8749.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #50 |
| 51 | h2x-stempel | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/omdat_de_wijkronde_vandaag_een_s_ef2c1792.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #51 |
| 52 | h2x-stempel | Tammo (Orus) | `lines/tammo/wij_59a59bdc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #52 |
| 53 | h2x-stempel | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/jullie_kennen_de_stad_niet_dat_i_64aa8f8a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #53 |
| 54 | h2x-stempel | Anita (Callirrhoe) | `lines/anita/welke_plekken_de7979a2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #54 |
| 55 | h2x-stempel | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/vier_gebouwen_die_u_al_gezien_he_69d73198.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #55 |
| 56 | h2x-stempel | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/zes_minuten_daarna_is_de_dag_voo_7b213160.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #56 |
| 57 | h2x-stempel | Tammo (Orus) | `lines/tammo/zes_minuten_779ad003.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #57 |
| 58 | h2x-stempel | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/dat_is_een_grapje_geloof_ik_d0df7f2d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #58 |
| 59 | h2x-duif | Anita (Callirrhoe) | `lines/anita/goedenavond_meneer_veldkamp_2a12dc5c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #59 |
| 60 | h2x-duif | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/mijn_duif_is_weer_te_laat_ze_maa_b3280e10.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #60 |
| 61 | h2x-duif | Tammo (Orus) | `lines/tammo/welke_torens_fb64d2a1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #61 |
| 62 | h2x-duif | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/kijk_zelf_een_kerk_de_watertoren_84010eb2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #62 |
| 63 | h2x-duif | Anita (Callirrhoe) | `lines/anita/en_die_man_met_de_scooter_2c6044db.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #63 |
| 64 | h2x-duif | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/sander_die_heeft_ook_snacks_en_o_bf393ed5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #64 |
| 65 | h2x-duif | Tammo (Orus) | `lines/tammo/zo_59e36d85.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #65 |
| 66 | h2x-duif | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/dat_zeg_ik_ga_maar_de_duif_wacht_bdeeff03.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #66 |
| 67 | h2x-loket | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/volgende_formulier_veertien_b_431aa352.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #67 |
| 68 | h2x-loket | Anita (Callirrhoe) | `lines/anita/wij_hebben_een_werkbewijs_nodig__feb4d3af.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #68 |
| 69 | h2x-loket | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/dan_hebben_jullie_drie_dingen_no_296e7dcc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #69 |
| 70 | h2x-loket | Tammo (Orus) | `lines/tammo/hoeveel_geduld_3e6ee3c1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #70 |
| 71 | h2x-loket | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/zes_weken_dat_is_de_regel_ik_heb_e6b51385.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #71 |
| 72 | h2x-loket | Anita (Callirrhoe) | `lines/anita/wie_dan_wel_53331054.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #72 |
| 73 | h2x-loket | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/iemand_die_hier_vroeger_zat_hij__85499bce.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #73 |
| 74 | h2x-loket | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/tekenen_jullie_links_of_rechts_d_1756ea5e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #74 |
| 75 | h2x-loket | Tammo (Orus) | `lines/tammo/later_43dcfebc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #75 |
| 76 | h2x-loket | Jelle Terpstra (Fenrir) | `lines/jelle_terpstra/of_morgen_ik_ben_hier_altijd_dat_8c60a3a2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #76 |
| 77 | h4x-melken | Oom Hindrik (Enceladus) | `lines/oom_hindrik/zij_kan_het_jij_kijkt_be628c1a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #77 |
| 78 | h4x-melken | Anita (Callirrhoe) | `lines/anita/dat_heb_ik_van_thuis_geleerd_war_a3fd5ccb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #78 |
| 79 | h4x-melken | Tammo (Orus) | `lines/tammo/hoe_doe_je_dat_c8f3b921.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #79 |
| 80 | h4x-melken | Anita (Callirrhoe) | `lines/anita/zo_niet_trekken_knijpen_8eed0a15.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #80 |
| 81 | h4x-melken | Tammo (Orus) | `lines/tammo/oh_88fa5289.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #81 |
| 82 | h4x-melken | Oom Hindrik (Enceladus) | `lines/oom_hindrik/de_sloot_jongen_hij_ligt_er_sind_4b1f6fc3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #82 |
| 83 | h4x-melken | Anita (Callirrhoe) | `lines/anita/gaat_het_4698404f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #83 |
| 84 | h4x-melken | Tammo (Orus) | `lines/tammo/nat_a8822a26.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #84 |
| 85 | h4x-melken | Oom Hindrik (Enceladus) | `lines/oom_hindrik/dat_is_het_begin_straks_leer_je__412f3a64.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #85 |
| 86 | h4x-dijk | Oom Hindrik (Enceladus) | `lines/oom_hindrik/hier_houdt_het_op_doar_achter_is_289ca69b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #86 |
| 87 | h4x-dijk | Anita (Callirrhoe) | `lines/anita/het_wad_toch_bc4d2852.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #87 |
| 88 | h4x-dijk | Oom Hindrik (Enceladus) | `lines/oom_hindrik/het_wad_is_er_wel_maar_mijn_vade_2d59139b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #88 |
| 89 | h4x-dijk | Tammo (Orus) | `lines/tammo/wat_liet_u_achter_a04fc179.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #89 |
| 90 | h4x-dijk | Oom Hindrik (Enceladus) | `lines/oom_hindrik/niks_ik_ben_nooit_weggegaan_5b6da699.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #90 |
| 91 | h4x-dijk | Oom Hindrik (Enceladus) | `lines/oom_hindrik/die_bel_is_van_mijn_moeder_gewee_9e61f274.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #91 |
| 92 | h4x-dijk | Anita (Callirrhoe) | `lines/anita/dat_is_mooi_15d6586f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #92 |
| 93 | h4x-dijk | Oom Hindrik (Enceladus) | `lines/oom_hindrik/het_is_een_bel_maar_hij_hoort_bi_454db679.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #93 |
| 94 | h4x-bel | Oom Hindrik (Enceladus) | `lines/oom_hindrik/jullie_gaan_weer_terug_naar_de_s_2c78d53a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #94 |
| 95 | h4x-bel | Anita (Callirrhoe) | `lines/anita/wij_komen_terug_elke_zomer_dat_b_c947fd17.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #95 |
| 96 | h4x-bel | Oom Hindrik (Enceladus) | `lines/oom_hindrik/beloof_niets_wat_je_niet_kunt_ho_aae0316c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #96 |
| 97 | h4x-bel | Tammo (Orus) | `lines/tammo/de_bel_225fe888.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #97 |
| 98 | h4x-bel | Oom Hindrik (Enceladus) | `lines/oom_hindrik/als_je_ver_weg_bent_hoor_je_het__80683ec6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #98 |
| 99 | h4x-bel | Tante Aaltje (Achernar) | `lines/tante_aaltje/dat_is_de_eerste_keer_dat_hij_ie_1a32c0f7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #99 |
| 100 | h4x-bel | Anita (Callirrhoe) | `lines/anita/dank_u_wel_oom_hindrik_b60c2c31.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #100 |
| 101 | h4x-bel | Oom Hindrik (Enceladus) | `lines/oom_hindrik/zeg_het_maar_niet_kom_maar_terug_aeb21181.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #101 |
| 102 | d7x-wassink | Mevrouw Wassink (Erinome) | `lines/mevrouw_wassink/dries_ik_moet_voor_zessen_in_baf_f4cbe092.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #102 |
| 103 | d7x-wassink | Dries (Sadaltager) | `lines/dries/de_bus_gaat_om_vijf_voor_zes_dat_24514caf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #103 |
| 104 | d7x-wassink | Mevrouw Wassink (Erinome) | `lines/mevrouw_wassink/dan_moet_iemand_sneller_rijden_d_a1881073.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #104 |
| 105 | d7x-wassink | Anita (Callirrhoe) | `lines/anita/wij_rijden_wat_moet_er_gebeuren_90fdb3c8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #105 |
| 106 | d7x-wassink | Dries (Sadaltager) | `lines/dries/eerst_de_gewone_lijn_daarna_de_o_2dcd3126.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #106 |
| 107 | d7x-wassink | Tammo (Orus) | `lines/tammo/zonder_te_schudden_begrepen_f17c34f1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #107 |
| 108 | d7x-wassink | Mevrouw Wassink (Erinome) | `lines/mevrouw_wassink/mijn_zus_is_een_lastige_ze_kijkt_07a61fbe.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #108 |
| 109 | d7x-wassink | Dries (Sadaltager) | `lines/dries/en_daarna_naar_de_klok_rijd_maar_497623ca.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #109 |
| 110 | d7x-megafoon | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/hoort_u_mij_ja_u_hoort_mij_dat_i_b171ebf6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #110 |
| 111 | d7x-megafoon | Anita (Callirrhoe) | `lines/anita/zit_er_iemand_in_de_boot_505ad457.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #111 |
| 112 | d7x-megafoon | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/ik_praat_tegen_de_brug_die_luist_6804c320.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #112 |
| 113 | d7x-megafoon | Tammo (Orus) | `lines/tammo/moet_dat_met_een_megafoon_0bc30ffc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #113 |
| 114 | d7x-megafoon | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/een_stem_zonder_megafoon_is_een__187408e6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #114 |
| 115 | d7x-megafoon | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/de_steiger_is_nat_niemand_loopt__ed02ea9a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #115 |
| 116 | d7x-megafoon | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/niks_aan_de_hand_niemand_kijkt_4f40e41f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #116 |
| 117 | d7x-megafoon | Anita (Callirrhoe) | `lines/anita/je_zit_op_de_grond_2effa6af.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #117 |
| 118 | d7x-megafoon | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/dat_is_een_bewuste_keuze_mijn_he_d248d816.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #118 |
| 119 | d7x-rooster | Annemarie (Despina) | `lines/annemarie/dries_rijdt_de_vroege_dries_rijd_56887274.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #119 |
| 120 | d7x-rooster | Anita (Callirrhoe) | `lines/anita/geef_het_rooster_maar_ik_maak_he_545b8a24.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #120 |
| 121 | d7x-rooster | Annemarie (Despina) | `lines/annemarie/doe_je_dat_voor_niets_034e5c0d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #121 |
| 122 | d7x-rooster | Anita (Callirrhoe) | `lines/anita/voor_een_goed_koppel_op_de_lijn__5db4667f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #122 |
| 123 | d7x-rooster | Anita (Callirrhoe) | `lines/anita/dat_is_het_noodnummer_als_de_bus_dda6760d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #123 |
| 124 | d7x-rooster | Annemarie (Despina) | `lines/annemarie/en_als_jullie_niet_opnemen_7217ee80.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #124 |
| 125 | d7x-rooster | Tammo (Orus) | `lines/tammo/dan_nemen_we_toch_op_5f7e8fd6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #125 |
| 126 | d7x-rooster | Annemarie (Despina) | `lines/annemarie/dat_is_nu_het_beste_rooster_dat__70bf5ff2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #126 |
| 127 | d8x-heup | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/een_schipper_aan_de_wal_is_een_b_56d0fc9c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #127 |
| 128 | d8x-heup | Anita (Callirrhoe) | `lines/anita/hoe_gaat_het_met_je_heup_8e6ef909.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #128 |
| 129 | d8x-heup | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/dat_zegt_de_dokter_niet_dat_zeg__c176ceda.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #129 |
| 130 | d8x-heup | Tammo (Orus) | `lines/tammo/je_schreeuwt_altijd_47db3f5f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #130 |
| 131 | d8x-heup | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/dat_is_een_gewoonte_geen_schreeu_790b4a54.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #131 |
| 132 | d8x-heup | Anita (Callirrhoe) | `lines/anita/goedemiddag_dit_is_de_rondvaart_b34eb1f7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #132 |
| 133 | d8x-heup | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/hard_genoeg_met_je_buik_niet_met_7864d7d7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #133 |
| 134 | d8x-heup | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/hij_blijft_van_mij_maar_je_mag_h_ccbfcf5b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #134 |
| 135 | d8x-eerstevaart | Schipper Lammert (Iapetus) | `lines/schipper_lammert/stap_maar_aan_boord_de_drie_zust_345d0bbb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #135 |
| 136 | d8x-eerstevaart | Anita (Callirrhoe) | `lines/anita/hoe_stuur_je_zoiets_d5bc0d77.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #136 |
| 137 | d8x-eerstevaart | Schipper Lammert (Iapetus) | `lines/schipper_lammert/zacht_een_binnenvaarder_doet_wat_4b0b2ecb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #137 |
| 138 | d8x-eerstevaart | Tammo (Orus) | `lines/tammo/een_minuut_geleden_aa55b375.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #138 |
| 139 | d8x-eerstevaart | Schipper Lammert (Iapetus) | `lines/schipper_lammert/het_schip_is_traag_je_denkt_eers_7a5c1993.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #139 |
| 140 | d8x-eerstevaart | Schipper Lammert (Iapetus) | `lines/schipper_lammert/naar_de_sluis_bij_zoutkamp_en_da_f9ed9cef.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #140 |
| 141 | d8x-eerstevaart | Anita (Callirrhoe) | `lines/anita/en_als_we_te_vroeg_zijn_2d53f3af.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #141 |
| 142 | d8x-eerstevaart | Schipper Lammert (Iapetus) | `lines/schipper_lammert/dan_wachten_we_een_goede_schippe_1c66ef76.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #142 |
| 143 | d8x-touwtje | Dina (Laomedeia) | `lines/dina/kom_even_zitten_je_hebt_een_mooi_31d2f8d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #143 |
| 144 | d8x-touwtje | Anita (Callirrhoe) | `lines/anita/een_touwtje_bbdc2667.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #144 |
| 145 | d8x-touwtje | Dina (Laomedeia) | `lines/dina/rood_en_blauw_rood_is_het_schip__8475b9f3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #145 |
| 146 | d8x-touwtje | Dina (Laomedeia) | `lines/dina/niet_afdoen_tot_je_de_sluis_weer_771b8ba2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #146 |
| 147 | d8x-touwtje | Anita (Callirrhoe) | `lines/anita/en_wat_zegt_tammo_a59f3e0f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #147 |
| 148 | d8x-touwtje | Dina (Laomedeia) | `lines/dina/die_ziet_het_niet_die_kijkt_naar_99675863.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #148 |
| 149 | d8x-touwtje | Tammo (Orus) | `lines/tammo/ik_zie_het_wel_eb8b06e2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #149 |
| 150 | d8x-touwtje | Anita (Callirrhoe) | `lines/anita/ssst_c54052c1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #150 |
| 151 | d15x-pand | Sjabbe (Rasalgethi) | `lines/sjabbe/een_horloge_wie_draagt_zoiets_no_4565e4a7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #151 |
| 152 | d15x-pand | Tammo (Orus) | `lines/tammo/mijn_opa_het_is_voor_het_luik_dcb7c13e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #152 |
| 153 | d15x-pand | Sjabbe (Rasalgethi) | `lines/sjabbe/het_luik_het_luik_iedereen_heeft_fc02445c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #153 |
| 154 | d15x-pand | Tammo (Orus) | `lines/tammo/wat_het_luik_kost_ba28a23e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #154 |
| 155 | d15x-pand | Sjabbe (Rasalgethi) | `lines/sjabbe/dat_is_veel_voor_een_tikkend_hor_857fd008.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #155 |
| 156 | d15x-pand | Sjabbe (Rasalgethi) | `lines/sjabbe/het_ligt_in_de_la_zes_weken_daar_e91a9032.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #156 |
| 157 | d15x-pand | Tammo (Orus) | `lines/tammo/niemand_haalt_het_25694e9d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #157 |
| 158 | d15x-pand | Sjabbe (Rasalgethi) | `lines/sjabbe/er_haalt_altijd_iemand_iets_dat__31a37572.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #158 |
| 159 | d15x-tamtes | Henk (Sadaltager) | `lines/henk/de_wagen_heeft_een_naam_nodig_an_bdeca304.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #159 |
| 160 | d15x-tamtes | Anita (Callirrhoe) | `lines/anita/wat_staat_er_nu_ad7c9a45.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #160 |
| 161 | d15x-tamtes | Henk (Sadaltager) | `lines/henk/tam_dat_is_tammo_het_blijft_een__f5b867f3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #161 |
| 162 | d15x-tamtes | Tammo (Orus) | `lines/tammo/en_tes_f2324cfe.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #162 |
| 163 | d15x-tamtes | Henk (Sadaltager) | `lines/henk/tes_is_tessa_tam_en_tes_ik_zeg_n_7d1adf2d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #163 |
| 164 | d15x-tamtes | Henk (Sadaltager) | `lines/henk/ee_n_koekje_b925f1a0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #164 |
| 165 | d15x-tamtes | Anita (Callirrhoe) | `lines/anita/wat_bedoel_je_daarmee_fecde3e8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #165 |
| 166 | d15x-tamtes | Henk (Sadaltager) | `lines/henk/niks_ee_n_koekje_ik_schilder_4745fa54.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #166 |
| 167 | h5d-joost | Joost Ensing (Puck) | `lines/joost_ensing/sorry_sorry_agent_joost_ensing_f_8b75f3ea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #167 |
| 168 | h5d-joost | Anita (Callirrhoe) | `lines/anita/welke_mand_813565c4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #168 |
| 169 | h5d-joost | Joost Ensing (Puck) | `lines/joost_ensing/een_mand_met_soep_voor_een_porti_67ddf60b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #169 |
| 170 | h5d-joost | Tammo (Orus) | `lines/tammo/de_soep_is_van_mijn_tante_d9b93656.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #170 |
| 171 | h5d-joost | Joost Ensing (Puck) | `lines/joost_ensing/dan_is_het_geen_misdrijf_dan_is__d63853b7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #171 |
| 172 | h5d-joost | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/uw_helm_48ea7454.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #172 |
| 173 | h5d-joost | Joost Ensing (Puck) | `lines/joost_ensing/dat_ding_zit_er_sinds_de_vismark_1ce99e1d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #173 |
| 174 | h5d-joost | Joost Ensing (Puck) | `lines/joost_ensing/hij_kiest_u_dat_wordt_een_aantek_5e17b65d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #174 |
| 175 | h5d-joost | Anita (Callirrhoe) | `lines/anita/kom_morgen_maar_terug_dan_is_er__5056b4b0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #175 |
| 176 | h5d-joost | Joost Ensing (Puck) | `lines/joost_ensing/ik_kom_altijd_een_beetje_te_laat_5b826629.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #176 |
| 177 | h5d-melken | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/moi_zes_uur_de_koeien_hebben_jul_a36997d4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #177 |
| 178 | h5d-melken | Anita (Callirrhoe) | `lines/anita/waar_beginnen_we_68b9fd95.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #178 |
| 179 | h5d-melken | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/drie_rondes_eerst_de_kalfjes_dan_d3ac6484.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #179 |
| 180 | h5d-melken | Tammo (Orus) | `lines/tammo/dat_klinkt_eerlijk_b3461e4f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #180 |
| 181 | h5d-melken | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/dat_is_het_niet_maar_het_is_gewo_24fb087e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #181 |
| 182 | h5d-melken | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/tessa_de_emmer_staat_goed_tammo__cd9627a0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #182 |
| 183 | h5d-melken | Tammo (Orus) | `lines/tammo/ik_zoek_het_wel_uit_4ff30f7a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #183 |
| 184 | h5d-melken | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/dan_zoek_je_straks_ook_een_nieuw_1ab0f932.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #184 |
| 185 | h5d-melken.2 | Anita (Callirrhoe) | `lines/anita/tammo_kijk_dit_ei_b8c0b3ec.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #185 |
| 186 | h5d-melken.2 | Tammo (Orus) | `lines/tammo/het_is_een_ei_ba584355.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #186 |
| 187 | h5d-melken.2 | Anita (Callirrhoe) | `lines/anita/dezelfde_kleur_en_hetzelfde_gewi_0ef97e55.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #187 |
| 188 | h5d-melken.2 | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/hindrik_verkocht_ze_jarenlang_aa_d3ea10f2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #188 |
| 189 | h5d-melken.2 | Anita (Callirrhoe) | `lines/anita/met_de_bus_dat_is_oma_c657b196.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #189 |
| 190 | h5d-melken.2 | Tammo (Orus) | `lines/tammo/dit_zijn_oma_s_eieren_642615c1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #190 |
| 191 | h5d-melken.2 | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/dan_weten_jullie_meer_dan_ik_ik__0f989243.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #191 |
| 192 | h5d-melken.2 | Anita (Callirrhoe) | `lines/anita/zeg_niets_tegen_geesje_eerst_moe_f0205f80.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #192 |
| 193 | h5d-sleutel | Anita (Callirrhoe) | `lines/anita/je_kijkt_naar_die_sleutel_alsof__9e6780a1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #193 |
| 194 | h5d-sleutel | Tammo (Orus) | `lines/tammo/hij_rijdt_nauwelijks_en_hij_is_v_7dcef214.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #194 |
| 195 | h5d-sleutel | Anita (Callirrhoe) | `lines/anita/en_de_markt_begint_over_een_kwar_70336f3f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #195 |
| 196 | h5d-sleutel | Tammo (Orus) | `lines/tammo/niemand_rijdt_hem_alleen_ik_53381bc0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #196 |
| 197 | h5d-sleutel | Tammo (Orus) | `lines/tammo/eerste_versnelling_niet_tikken_b_412c8cfb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #197 |
| 198 | h5d-sleutel | Anita (Callirrhoe) | `lines/anita/dat_zeg_je_ook_tegen_de_koe_b41af1d6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #198 |
| 199 | h5d-sleutel | Tammo (Orus) | `lines/tammo/ik_zeg_dit_alleen_tegen_jou_51ba73b7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #199 |
| 200 | h5d-sleutel | Anita (Callirrhoe) | `lines/anita/bedankt_ik_breng_hem_heel_terug_0532c305.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #200 |
| 201 | h5d-sleutel | Tammo (Orus) | `lines/tammo/ik_weet_het_anders_loop_ik_achte_fad6ada1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #201 |
| 202 | h5d-hooi | Boer Foppe (Charon) | `lines/boer_foppe/bui_om_vier_uur_hooi_moet_er_voo_d034f3ac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #202 |
| 203 | h5d-hooi | Anita (Callirrhoe) | `lines/anita/hoe_weet_je_dat_7a89509c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #203 |
| 204 | h5d-hooi | Boer Foppe (Charon) | `lines/boer_foppe/de_zwaluwen_vliegen_laag_de_koei_72da09eb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #204 |
| 205 | h5d-hooi | Tammo (Orus) | `lines/tammo/wat_is_de_planning_05532cb4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #205 |
| 206 | h5d-hooi | Boer Foppe (Charon) | `lines/boer_foppe/drie_ritten_balen_op_de_wagen_wa_09d366e6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #206 |
| 207 | h5d-hooi | Boer Foppe (Charon) | `lines/boer_foppe/wie_het_hooi_droog_houdt_mag_mee_f8635a2f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #207 |
| 208 | h5d-hooi | Anita (Callirrhoe) | `lines/anita/dan_eten_we_mee_3e07e4a8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #208 |
| 209 | h5d-hooi.2 | Boer Foppe (Charon) | `lines/boer_foppe/drie_minuten_voor_vier_dat_is_mi_3d9397e9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #209 |
| 210 | h5d-hooi.2 | Tammo (Orus) | `lines/tammo/de_bui_komt_toch_e0979e13.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #210 |
| 211 | h5d-hooi.2 | Boer Foppe (Charon) | `lines/boer_foppe/de_bui_komt_altijd_het_gaat_erom_b513ae40.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #211 |
| 212 | h5d-hooi.2 | Anita (Callirrhoe) | `lines/anita/wat_krijgen_we_b041b982.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #212 |
| 213 | h5d-hooi.2 | Boer Foppe (Charon) | `lines/boer_foppe/een_zak_aardappelen_en_een_voors_93ce05a5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #213 |
| 214 | h5d-hooi.2 | Tammo (Orus) | `lines/tammo/zeker_weten_6e63fb52.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #214 |
| 215 | h5d-hooi.2 | Boer Foppe (Charon) | `lines/boer_foppe/behalve_in_de_middag_dan_niet_me_79b3c7ab.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #215 |
| 216 | h5d-hooi.2 | Anita (Callirrhoe) | `lines/anita/dan_eten_we_morgen_buiten_tot_de_5c3e2a27.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #216 |
| 217 | h6d-tactiek | Eppo Rozema (Alnilam) | `lines/eppo_rozema/dit_klontje_is_de_keeper_dit_de__af8e72fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #217 |
| 218 | h6d-tactiek | Anita (Callirrhoe) | `lines/anita/en_de_koekenpan_129ecb06.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #218 |
| 219 | h6d-tactiek | Eppo Rozema (Alnilam) | `lines/eppo_rozema/dat_is_de_verdediging_zwaar_maar_c75df405.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #219 |
| 220 | h6d-tactiek | Tammo (Orus) | `lines/tammo/en_de_bidon_b0536868.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #220 |
| 221 | h6d-tactiek | Eppo Rozema (Alnilam) | `lines/eppo_rozema/dat_ben_jij_tammo_je_bent_er_alt_acb9c3cd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #221 |
| 222 | h6d-tactiek | Eppo Rozema (Alnilam) | `lines/eppo_rozema/twee_trainingen_een_voor_het_sch_f67a2dec.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #222 |
| 223 | h6d-tactiek | Anita (Callirrhoe) | `lines/anita/en_als_de_bal_niet_komt_e3e84262.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #223 |
| 224 | h6d-tactiek | Eppo Rozema (Alnilam) | `lines/eppo_rozema/dan_loop_je_door_de_bal_komt_alt_eab14af5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #224 |
| 225 | h6d-tactiek.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/twee_trainingen_en_je_liep_zonde_8c62c505.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #225 |
| 226 | h6d-tactiek.2 | Anita (Callirrhoe) | `lines/anita/dat_heb_ik_van_jou_79f76b1a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #226 |
| 227 | h6d-tactiek.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/dat_heb_je_van_het_klontje_ik_wi_8536c015.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #227 |
| 228 | h6d-tactiek.2 | Tammo (Orus) | `lines/tammo/zondag_is_de_wedstrijd_6db0845f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #228 |
| 229 | h6d-tactiek.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/zondag_ligt_de_linksbuiten_eruit_f1d02383.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #229 |
| 230 | h6d-tactiek.2 | Anita (Callirrhoe) | `lines/anita/ik_wil_bed13f8c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #230 |
| 231 | h6d-tactiek.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/dan_heb_ik_een_klontje_voor_je_d_709e97f4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #231 |
| 232 | h6d-tactiek.2 | Tammo (Orus) | `lines/tammo/ik_draag_de_tas_ff392886.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #232 |
| 233 | h6d-invaller | Eppo Rozema (Alnilam) | `lines/eppo_rozema/links_ligt_er_niet_dus_tessa_en__b9c7b95e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #233 |
| 234 | h6d-invaller | Femke (Leda) | `lines/femke/hoi_sorry_sorry_ik_was_er_gister_c817c2a7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #234 |
| 235 | h6d-invaller | Anita (Callirrhoe) | `lines/anita/femke_van_het_dorpsteam_ce93c969.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #235 |
| 236 | h6d-invaller | Femke (Leda) | `lines/femke/jij_speelt_links_ik_sta_achter_j_c99f320a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #236 |
| 237 | h6d-invaller | Albert Teuben (Umbriel) | `lines/albert_teuben/twee_wedstrijden_vandaag_de_comp_7b0d3a64.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #237 |
| 238 | h6d-invaller | Tammo (Orus) | `lines/tammo/waar_sta_ik_56c89242.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #238 |
| 239 | h6d-invaller | Eppo Rozema (Alnilam) | `lines/eppo_rozema/bij_het_hek_met_de_tas_2b3242b3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #239 |
| 240 | h6d-invaller | Femke (Leda) | `lines/femke/tammo_je_mag_ook_roepen_7e36ed6e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #240 |
| 241 | h6d-invaller | Tammo (Orus) | `lines/tammo/ik_roep_niet_d549beb1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #241 |
| 242 | h6d-invaller | Femke (Leda) | `lines/femke/dan_roep_ik_voor_je_bd2317ff.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #242 |
| 243 | h6d-invaller.2 | Femke (Leda) | `lines/femke/twee_wedstrijden_ee_n_keer_gewon_e59db22f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #243 |
| 244 | h6d-invaller.2 | Anita (Callirrhoe) | `lines/anita/ik_was_er_niet_bij_met_mijn_hoof_fd4161c9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #244 |
| 245 | h6d-invaller.2 | Femke (Leda) | `lines/femke/jawel_je_liep_zonder_bal_dat_dee_478e9a5e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #245 |
| 246 | h6d-invaller.2 | Albert Teuben (Umbriel) | `lines/albert_teuben/een_ereplaats_op_het_bord_en_een_5d3f36cc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #246 |
| 247 | h6d-invaller.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/het_klontje_de_laatste_de_beste_c1f68a6a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #247 |
| 248 | h6d-invaller.2 | Anita (Callirrhoe) | `lines/anita/dank_je_eppo_dit_bewaar_ik_66b0ec9f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #248 |
| 249 | h6d-invaller.2 | Tammo (Orus) | `lines/tammo/ik_hou_hem_vast_in_mijn_jaszak_3354c563.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #249 |
| 250 | h6d-invaller.2 | Anita (Callirrhoe) | `lines/anita/bij_de_handschoen_7fd6f048.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #250 |
| 251 | h6d-hilbrand | Hilbrand (Sadachbia) | `lines/hilbrand/hilbrand_verslaggever_ik_schrijf_9b1e53ba.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #251 |
| 252 | h6d-hilbrand | Anita (Callirrhoe) | `lines/anita/wat_schrijf_je_over_ons_fdf10089.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #252 |
| 253 | h6d-hilbrand | Hilbrand (Sadachbia) | `lines/hilbrand/dat_de_hoekers_een_linksbuiten_h_c2b3998b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #253 |
| 254 | h6d-hilbrand | Tammo (Orus) | `lines/tammo/dat_klopt_65ca4fc6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #254 |
| 255 | h6d-hilbrand | Hilbrand (Sadachbia) | `lines/hilbrand/dat_staat_er_ook_tussen_haakjes__1f1bd84b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #255 |
| 256 | h6d-hilbrand | Tammo (Orus) | `lines/tammo/dat_is_een_functie_7e5769e8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #256 |
| 257 | h6d-hilbrand | Hilbrand (Sadachbia) | `lines/hilbrand/het_is_een_bijzin_maar_het_klopt_9a7cae26.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #257 |
| 258 | h6d-hilbrand | Anita (Callirrhoe) | `lines/anita/schrijf_er_maar_bij_dat_het_koud_bda26103.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #258 |
| 259 | h6d-hilbrand | Hilbrand (Sadachbia) | `lines/hilbrand/het_is_tweee_ntwintig_graden_93d28d77.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #259 |
| 260 | h6d-hilbrand | Anita (Callirrhoe) | `lines/anita/dan_was_het_heet_dad529aa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #260 |
| 261 | h6d-handschoen | Femke (Leda) | `lines/femke/daar_zijn_jullie_sorry_ik_ben_ee_eace0abb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #261 |
| 262 | h6d-handschoen | Anita (Callirrhoe) | `lines/anita/femke_wat_is_dat_met_die_handsch_c9007f1c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #262 |
| 263 | h6d-handschoen | Femke (Leda) | `lines/femke/dit_paar_is_nieuw_dit_paar_is_va_121231d0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #263 |
| 264 | h6d-handschoen | Anita (Callirrhoe) | `lines/anita/die_is_van_mij_tammo_heeft_hem_94452018.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #264 |
| 265 | h6d-handschoen | Tammo (Orus) | `lines/tammo/je_liet_hem_bij_het_hek_liggen_i_f54d836f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #265 |
| 266 | h6d-handschoen | Femke (Leda) | `lines/femke/en_toen_75444bd3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #266 |
| 267 | h6d-handschoen | Tammo (Orus) | `lines/tammo/toen_vergat_ik_het_03179ed1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #267 |
| 268 | h6d-handschoen | Femke (Leda) | `lines/femke/een_jaszak_is_een_prima_plek_voo_665eb12a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #268 |
| 269 | h6d-handschoen | Anita (Callirrhoe) | `lines/anita/hou_hem_maar_tammo_tot_ik_hem_no_56d6420f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #269 |
| 270 | h6d-handschoen | Femke (Leda) | `lines/femke/dat_klinkt_als_een_afspraak_ik_b_ad404373.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #270 |
| 271 | h12d-joost | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/agent_ensing_het_alarm_van_het_m_2e05e2fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #271 |
| 272 | h12d-joost | Joost Ensing (Puck) | `lines/joost_ensing/sorry_sorry_ik_meen_het_alarm_ge_9ea739cd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #272 |
| 273 | h12d-joost | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/het_alarm_gaat_altijd_drie_minut_1942348c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #273 |
| 274 | h12d-joost | Tammo (Orus) | `lines/tammo/dat_wisten_wij_ook_4ae3ffc1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #274 |
| 275 | h12d-joost | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/dat_is_geen_reden_om_het_op_te_s_b44983e7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #275 |
| 276 | h12d-joost | Joost Ensing (Puck) | `lines/joost_ensing/wilt_u_een_koekje_een_van_de_bak_c17f5bb6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #276 |
| 277 | h12d-joost | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/ik_eet_niet_tijdens_het_werk_en__779cfb9d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #277 |
| 278 | h12d-joost | Anita (Callirrhoe) | `lines/anita/wij_moeten_naar_het_museum_d9fd6df2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #278 |
| 279 | h12d-joost | Hoofdagent Wolthuis (Kore) | `lines/hoofdagent_wolthuis/dat_mag_maar_joost_komt_mee_hij__b3252b88.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #279 |
| 280 | h12d-joost | Joost Ensing (Puck) | `lines/joost_ensing/dat_is_een_compliment_geloof_ik_820e9b25.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #280 |
| 281 | h12d-plattegrond | Henk (Sadaltager) | `lines/henk/dit_is_de_plattegrond_dit_is_de__563cf8d6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #281 |
| 282 | h12d-plattegrond | Anita (Callirrhoe) | `lines/anita/de_camera_kijkt_toch_overal_05de7d32.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #282 |
| 283 | h12d-plattegrond | Henk (Sadaltager) | `lines/henk/de_camera_draait_hij_kijkt_negen_c7f1deb8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #283 |
| 284 | h12d-plattegrond | Henk (Sadaltager) | `lines/henk/dat_weet_ik_jij_houdt_de_ladder__175ccd76.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #284 |
| 285 | h12d-plattegrond | Anita (Callirrhoe) | `lines/anita/hier_is_de_hoek_daar_de_deur_neg_50f6174d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #285 |
| 286 | h12d-plattegrond | Tammo (Orus) | `lines/tammo/ik_tel_mee_dd94400a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #286 |
| 287 | h12d-plattegrond | Henk (Sadaltager) | `lines/henk/een_koekje_dat_is_voor_als_het_g_807d8383.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #287 |
| 288 | h12d-plattegrond | Anita (Callirrhoe) | `lines/anita/en_als_het_niet_goed_gaat_38c479c2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #288 |
| 289 | h12d-plattegrond | Henk (Sadaltager) | `lines/henk/dan_ook_een_koekje_maar_dan_zond_7b030a99.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #289 |
| 290 | h12d-avond | Anita (Callirrhoe) | `lines/anita/alles_zit_erin_handschoen_platte_d2f353b9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #290 |
| 291 | h12d-avond | Tammo (Orus) | `lines/tammo/de_ladder_past_niet_in_de_auto_469cb583.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #291 |
| 292 | h12d-avond | Anita (Callirrhoe) | `lines/anita/dan_loop_je_met_hem_0192f188.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #292 |
| 293 | h12d-avond | Tammo (Orus) | `lines/tammo/ik_heb_nog_nooit_een_ladder_gedr_86508d3b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #293 |
| 294 | h12d-avond | Anita (Callirrhoe) | `lines/anita/je_houdt_hem_dat_is_hetzelfde_7cae500e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #294 |
| 295 | h12d-avond | Anita (Callirrhoe) | `lines/anita/als_het_misgaat_dan_is_dit_de_ee_4e3ef1e7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #295 |
| 296 | h12d-avond | Tammo (Orus) | `lines/tammo/het_gaat_niet_mis_20259ad5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #296 |
| 297 | h12d-avond | Tammo (Orus) | `lines/tammo/dat_was_de_duif_751b95ee.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #297 |
| 298 | d10x-tjeerd | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/moi_bolhuis_wijkagent_van_paddep_531b12ac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #298 |
| 299 | d10x-tjeerd | Tammo (Orus) | `lines/tammo/moi_72f38cea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #299 |
| 300 | d10x-tjeerd | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/ze_waren_bij_een_dijk_zegt_de_me_9b68d574.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #300 |
| 301 | d10x-tjeerd | Anita (Callirrhoe) | `lines/anita/dat_klinkt_vervelend_595cf8aa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #301 |
| 302 | d10x-tjeerd | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/het_is_rustig_geweest_ik_heb_nik_61cf298f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #302 |
| 303 | d10x-tjeerd | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/ik_zag_het_wel_maar_ik_heb_niks__727b26df.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #303 |
| 304 | d10x-tjeerd | Anita (Callirrhoe) | `lines/anita/en_wat_gaat_u_nu_doen_0a7bbdc6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #304 |
| 305 | d10x-tjeerd | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/niks_mijn_wijk_is_rustig_mijn_ko_be12a3cf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #305 |
| 306 | d10x-tjeerd | Tammo (Orus) | `lines/tammo/dank_u_wel_cd916116.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #306 |
| 307 | d10x-tjeerd | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/waarvoor_ik_heb_niks_gezien_cd51b431.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #307 |
| 308 | d10x-tjeerd | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/willen_jullie_weten_hoe_een_wijk_c3d2617c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #308 |
| 309 | d10x-tjeerd | Anita (Callirrhoe) | `lines/anita/dat_doen_we_3489d503.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #309 |
| 310 | d10x-wijkronde | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/dit_is_een_hesje_daarmee_schrijf_ac344736.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #310 |
| 311 | d10x-wijkronde | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/lopen_kijken_schrijven_alleen_al_bc5a0f94.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #311 |
| 312 | d10x-wijkronde | Tammo (Orus) | `lines/tammo/een_praatje_f6a4f7c7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #312 |
| 313 | d10x-wijkronde | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/een_goed_praatje_scheelt_drie_bo_4fec4df0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #313 |
| 314 | d10x-wijkronde | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/drie_rondes_ik_zit_in_de_auto_en_9f441931.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #314 |
| 315 | d10x-wijkronde | Anita (Callirrhoe) | `lines/anita/dat_zeg_je_steeds_911ab1e0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #315 |
| 316 | d10x-wijkronde | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/dat_is_mijn_werk_68a4b213.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #316 |
| 317 | d10x-koelkast | Anita (Callirrhoe) | `lines/anita/ik_heb_een_kolom_bij_gemaakt_b6d5777d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #317 |
| 318 | d10x-koelkast | Anita (Callirrhoe) | `lines/anita/wie_kan_wat_jij_kunt_rijden_en_i_8e35da8d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #318 |
| 319 | d10x-koelkast | Tammo (Orus) | `lines/tammo/en_samen_acb8d612.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #319 |
| 320 | d10x-koelkast | Anita (Callirrhoe) | `lines/anita/samen_kunnen_we_nog_niks_dat_is__ede7360a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #320 |
| 321 | d10x-koelkast | Tammo (Orus) | `lines/tammo/dan_beginnen_we_met_niks_a2a3c30b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #321 |
| 322 | d10x-koelkast | Anita (Callirrhoe) | `lines/anita/het_kaartje_van_de_kiezelweek_bl_56764f83.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #322 |
| 323 | d10x-koelkast | Tammo (Orus) | `lines/tammo/de_mosterd_ook_b8216b1d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #323 |
| 324 | d10x-koelkast | Anita (Callirrhoe) | `lines/anita/de_mosterd_ook_faf38574.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #324 |
| 325 | d10x-koelkast | Anita (Callirrhoe) | `lines/anita/je_hebt_het_verkeerd_gespeld_73bb5ceb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #325 |
| 326 | d10x-koelkast | Tammo (Orus) | `lines/tammo/het_is_gronings_72dfc014.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #326 |
| 327 | d10x-avond | Hilbrand (Sadachbia) | `lines/hilbrand/je_staat_op_links_dat_zeg_ik_all_fe5a7cf8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #327 |
| 328 | d10x-avond | Tammo (Orus) | `lines/tammo/water_jassen_een_plek_voor_u_a327ca5c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #328 |
| 329 | d10x-avond | Hilbrand (Sadachbia) | `lines/hilbrand/een_plek_voor_mij_dat_is_nieuw_7bfbfa0c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #329 |
| 330 | d10x-avond | Tammo (Orus) | `lines/tammo/op_de_eerste_rij_naast_de_coach_2e149a52.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #330 |
| 331 | d10x-avond | Hilbrand (Sadachbia) | `lines/hilbrand/de_martinikerk_is_altijd_vijf_mi_e87ec533.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #331 |
| 332 | d10x-avond | Anita (Callirrhoe) | `lines/anita/dan_zijn_we_dus_al_te_laat_0f66d97e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #332 |
| 333 | d10x-avond | Anita (Callirrhoe) | `lines/anita/je_hoeft_niet_te_rennen_ik_speel_b707f4a8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #333 |
| 334 | d10x-avond | Tammo (Orus) | `lines/tammo/ik_regel_15532b5c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #334 |
| 335 | d11x-eieren | Geesje (Pulcherrima) | `lines/geesje/daar_zijn_jullie_het_eerste_ding_9619d8e6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #335 |
| 336 | d11x-eieren | Anita (Callirrhoe) | `lines/anita/de_eieren_van_geesje_9e5f77bf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #336 |
| 337 | d11x-eieren | Geesje (Pulcherrima) | `lines/geesje/kratten_van_dertig_de_klanten_in_df7065c5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #337 |
| 338 | d11x-eieren | Tammo (Orus) | `lines/tammo/niet_breken_eadcc8cf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #338 |
| 339 | d11x-eieren | Geesje (Pulcherrima) | `lines/geesje/de_vorige_keer_kwamen_ze_heel_aa_c9d7ffe3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #339 |
| 340 | d11x-eieren | Anita (Callirrhoe) | `lines/anita/we_doen_ons_best_9fa71316.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #340 |
| 341 | d11x-eieren | Geesje (Pulcherrima) | `lines/geesje/geen_best_heel_32fe0d61.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #341 |
| 342 | d11x-lijn | Oma Trijntje (Sulafat) | `lines/oma_trijntje/alles_is_binnen_ga_zitten_039e7bc9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #342 |
| 343 | d11x-lijn | Anita (Callirrhoe) | `lines/anita/vijf_dingen_vijf_vrienden_15ec2b68.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #343 |
| 344 | d11x-lijn | Oma Trijntje (Sulafat) | `lines/oma_trijntje/en_e_e_n_lege_pan_weten_jullie_w_4264aa70.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #344 |
| 345 | d11x-lijn | Tammo (Orus) | `lines/tammo/om_in_te_bakken_4eceabe4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #345 |
| 346 | d11x-lijn | Oma Trijntje (Sulafat) | `lines/oma_trijntje/dat_ook_maar_hij_staat_er_omdat__943b76e8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #346 |
| 347 | d11x-lijn | Anita (Callirrhoe) | `lines/anita/van_wie_dan_88ca37ac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #347 |
| 348 | d11x-lijn | Oma Trijntje (Sulafat) | `lines/oma_trijntje/van_wie_het_bakt_mijn_moeder_gaf_9c7fbedb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #348 |
| 349 | d11x-lijn | Oma Trijntje (Sulafat) | `lines/oma_trijntje/wie_het_recept_krijgt_moet_het_d_2ba21081.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #349 |
| 350 | d11x-lijn | Anita (Callirrhoe) | `lines/anita/en_als_wij_het_verkeerd_bakken_5918fb81.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #350 |
| 351 | d11x-lijn | Oma Trijntje (Sulafat) | `lines/oma_trijntje/dan_bakken_jullie_het_de_volgend_342622fb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #351 |
| 352 | d11x-lijn | Tammo (Orus) | `lines/tammo/ik_neem_hem_aan_d011ecf8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #352 |
| 353 | d11x-lijn | Oma Trijntje (Sulafat) | `lines/oma_trijntje/goed_proeven_doen_we_bij_beppe_e19c4377.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #353 |
| 354 | d16x-route | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/moi_ik_houd_de_route_vrij_van_ti_9aab0828.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #354 |
| 355 | d16x-route | Anita (Callirrhoe) | `lines/anita/dank_u_wel_b3d83ad7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #355 |
| 356 | d16x-route | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/ik_heb_niks_gedaan_ik_heb_het_ni_faf462fd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #356 |
| 357 | d16x-route | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/en_dit_is_joost_joost_ensing_joo_d16bedac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #357 |
| 358 | d16x-route | Joost Ensing (Puck) | `lines/joost_ensing/sorry_sorry_ik_ben_bij_de_vismar_a5e0cf55.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #358 |
| 359 | d16x-route | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/dit_is_de_grote_markt_bc5167e9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #359 |
| 360 | d16x-route | Joost Ensing (Puck) | `lines/joost_ensing/sorry_sorry_5440a3ad.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #360 |
| 361 | d16x-route | Tammo (Orus) | `lines/tammo/de_vismarkt_is_achter_u_befb73c9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #361 |
| 362 | d16x-route | Joost Ensing (Puck) | `lines/joost_ensing/dan_sta_ik_er_straks_wil_iemand__04b9c72f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #362 |
| 363 | d16x-route | Wijkagent Bolhuis (Alnilam) | `lines/wijkagent_bolhuis/neem_er_maar_een_hij_heeft_er_ge_594628ef.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #363 |
| 364 | d16x-hindrik | Oom Hindrik (Enceladus) | `lines/oom_hindrik/moi_tessa_moi_tammo_heb_je_de_be_e74d65b4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #364 |
| 365 | d16x-hindrik | Anita (Callirrhoe) | `lines/anita/altijd_bij_me_c28f55bb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #365 |
| 366 | d16x-hindrik | Oom Hindrik (Enceladus) | `lines/oom_hindrik/hij_hing_aan_de_beste_koe_van_ze_107e7adf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #366 |
| 367 | d16x-hindrik | Tante Aaltje (Achernar) | `lines/tante_aaltje/hij_wilde_mee_naar_het_ontzet_ik_ad47f86b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #367 |
| 368 | d16x-hindrik | Oom Hindrik (Enceladus) | `lines/oom_hindrik/rinkel_hem_straks_dan_weten_ze_d_7c1f5fde.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #368 |
| 369 | d16x-hindrik | Tante Aaltje (Achernar) | `lines/tante_aaltje/luid_en_iedereen_kijkt_03e7946c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #369 |
| 370 | d16x-hindrik | Anita (Callirrhoe) | `lines/anita/komt_u_kijken_ad586e9d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #370 |
| 371 | d16x-hindrik | Oom Hindrik (Enceladus) | `lines/oom_hindrik/aaltje_heeft_een_stoel_ik_zit_ac_d2469937.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #371 |
| 372 | dlx-windwijzer | Gerlof Hamminga (Iapetus) | `lines/gerlof_hamminga/daar_zijn_jullie_welkom_bij_de_w_475da1eb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #372 |
| 373 | dlx-windwijzer | Anita (Callirrhoe) | `lines/anita/dijkstra_zei_dat_u_mensen_leert__475cfcfe.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #373 |
| 374 | dlx-windwijzer | Gerlof Hamminga (Iapetus) | `lines/gerlof_hamminga/ik_leer_ze_luisteren_het_vliegen_6e6fb43f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #374 |
| 375 | dlx-windwijzer | Tammo (Orus) | `lines/tammo/luisteren_naar_wat_13c1469c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #375 |
| 376 | dlx-windwijzer | Gerlof Hamminga (Iapetus) | `lines/gerlof_hamminga/naar_de_wind_naar_je_heli_naar_d_db048741.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #376 |
| 377 | dlx-windwijzer | Gerlof Hamminga (Iapetus) | `lines/gerlof_hamminga/het_brevet_gaat_in_stappen_eerst_46da336c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #377 |
| 378 | dlx-windwijzer | Anita (Callirrhoe) | `lines/anita/en_wie_van_ons_gaat_dat_doen_4b0a1c19.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #378 |
| 379 | dlx-windwijzer | Gerlof Hamminga (Iapetus) | `lines/gerlof_hamminga/wie_het_wil_de_lucht_is_van_wie__619bcf86.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #379 |
| 380 | dlx-brevet | Gerlof Hamminga (Iapetus) | `lines/gerlof_hamminga/ik_heb_jullie_gezien_zacht_gelan_2aa17de0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #380 |
| 381 | dlx-brevet | Anita (Callirrhoe) | `lines/anita/dijkstra_zei_dat_ik_dat_nooit_zo_e9dadcfa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #381 |
| 382 | dlx-brevet | Gerlof Hamminga (Iapetus) | `lines/gerlof_hamminga/dijkstra_zegt_veel_dit_zegt_de_w_86aee5e3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #382 |
| 383 | dlx-brevet | Gerlof Hamminga (Iapetus) | `lines/gerlof_hamminga/het_brevet_van_de_windwijzer_daa_6a4eba72.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #383 |
| 384 | dlx-brevet | Gerlof Hamminga (Iapetus) | `lines/gerlof_hamminga/dank_de_wind_die_deed_het_meeste_5297d499.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #384 |
| 385 | h5-ypie | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/dat_is_zeldenrust_ik_doe_de_koei_7bb30ac4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #385 |
| 386 | h5-ypie | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/een_week_er_moest_iemand_57c7805d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #386 |
| 387 | h5-ypie | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/ik_zeg_niet_dat_jullie_dat_mogen_34e925a5.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #387 |
| 388 | h5-ypie | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/niks_dat_is_niet_slecht_bf1c72d0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #388 |
| 389 | h5-ypie | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/jij_houdt_de_staart_vast_dat_kun_f83ffc4c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #389 |
| 390 | h5-ypie | Tammo (Orus) | `lines/tammo/de_staart_fd5700b8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #390 |
| 391 | h5-ypie | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/dat_wordt_wat_anders_slaat_hij_j_83b49d40.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #391 |
| 392 | h5-ypie | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/morgen_moet_het_hooi_eraf_foppe__43749220.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #392 |
| 393 | h5-ypie | Ypie Boekema (Sadaltager) | `lines/ypie_boekema/vraag_niet_naar_de_tijd_dan_krij_0999dc02.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #393 |
| 394 | h5-weer | Boer Foppe (Charon) | `lines/boer_foppe/westenwind_vijf_een_beetje_druil_b3ffc1a1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #394 |
| 395 | h5-weer | Boer Foppe (Charon) | `lines/boer_foppe/de_zwaluwen_vliegen_laag_dat_is__5b286e35.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #395 |
| 396 | h5-weer | Tammo (Orus) | `lines/tammo/dus_dat_is_0caefc3d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #396 |
| 397 | h5-weer | Boer Foppe (Charon) | `lines/boer_foppe/een_beetje_druilerig_na_de_midda_ddf969b9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #397 |
| 398 | h5-weer | Boer Foppe (Charon) | `lines/boer_foppe/vorig_jaar_was_het_ook_een_beetj_1162e59c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #398 |
| 399 | h5-weer | Tammo (Orus) | `lines/tammo/dat_is_storm_29933df8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #399 |
| 400 | h5-weer | Boer Foppe (Charon) | `lines/boer_foppe/dat_zeg_ik_een_beetje_druilerig_ff91e74b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #400 |
| 401 | h5-weer | Boer Foppe (Charon) | `lines/boer_foppe/niet_slecht_je_kunt_het_zo_weer_a1bbc8b2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #401 |
| 402 | h5-weer | Boer Foppe (Charon) | `lines/boer_foppe/eelko_heeft_de_grote_maaier_hij__292a798d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #402 |
| 403 | h5-weer | Tammo (Orus) | `lines/tammo/een_maaier_met_een_naam_d2523b71.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #403 |
| 404 | h5-weer | Boer Foppe (Charon) | `lines/boer_foppe/alles_heeft_hier_een_naam_behalv_d5d7515e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #404 |
| 405 | h5-loonwerker | Eelko (Puck) | `lines/eelko/dit_is_dame_ludmilla_en_dat_is_g_c4c4ed3d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #405 |
| 406 | h5-loonwerker | Eelko (Puck) | `lines/eelko/een_machine_die_een_naam_heeft_b_2e0a4481.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #406 |
| 407 | h5-loonwerker | Eelko (Puck) | `lines/eelko/de_rest_heeft_nog_geen_naam_die__fec4724c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #407 |
| 408 | h5-loonwerker | Eelko (Puck) | `lines/eelko/foppe_belde_er_ligt_gras_op_zeld_0a05c356.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #408 |
| 409 | h5-loonwerker | Eelko (Puck) | `lines/eelko/hek_open_hek_dicht_ludmilla_gaat_5667195e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #409 |
| 410 | h5-loonwerker | Tammo (Orus) | `lines/tammo/hek_open_c2cdb15d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #410 |
| 411 | h5-loonwerker | Eelko (Puck) | `lines/eelko/en_aan_het_eind_van_de_zomer_is__95fa3eb4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #411 |
| 412 | h5-loonwerker | Eelko (Puck) | `lines/eelko/de_bietenkoningin_ze_is_eenentac_ba20c291.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #412 |
| 413 | h5-oogstfeest | Mintje (Leda) | `lines/mintje/dit_is_de_goede_plek_het_erf_is__d89fa311.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #413 |
| 414 | h5-oogstfeest | Mintje (Leda) | `lines/mintje/ik_ben_koningin_geweest_in_1962__1ccb90be.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #414 |
| 415 | h5-oogstfeest | Tammo (Orus) | `lines/tammo/bij_ons_9077324e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #415 |
| 416 | h5-oogstfeest | Mintje (Leda) | `lines/mintje/het_oogstfeest_is_er_elk_jaar_oo_c972c858.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #416 |
| 417 | h5-oogstfeest | Mintje (Leda) | `lines/mintje/geesje_de_eieren_anneke_uw_moede_393d7bdc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #417 |
| 418 | h5-oogstfeest | Mintje (Leda) | `lines/mintje/tweehonderd_is_te_weinig_maar_ze_8ad422ab.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #418 |
| 419 | h5-oogstfeest | Tammo (Orus) | `lines/tammo/de_bank_is_zwaar_73a09e76.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #419 |
| 420 | h5-oogstfeest | Mintje (Leda) | `lines/mintje/dat_is_een_goede_bank_niet_slech_6374cf17.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #420 |
| 421 | h5-oogstfeest | Mintje (Leda) | `lines/mintje/hindrik_zou_dit_mooi_vinden_hij__1968c556.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #421 |
| 422 | h6-scheids | Marten (Umbriel) | `lines/marten/even_stil_ik_heb_een_fluitje_en__604890aa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #422 |
| 423 | h6-scheids | Eppo Rozema (Alnilam) | `lines/eppo_rozema/ja_goed_zo_c6068a08.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #423 |
| 424 | h6-scheids | Albert Teuben (Umbriel) | `lines/albert_teuben/marten_fluit_al_dertig_jaar_op_o_1359da1f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #424 |
| 425 | h6-scheids | Marten (Umbriel) | `lines/marten/ik_zie_genoeg_ik_zag_dat_tessa_v_27d6fe2f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #425 |
| 426 | h6-scheids | Tammo (Orus) | `lines/tammo/zij_kreeg_de_bal_c8d11a69.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #426 |
| 427 | h6-scheids | Marten (Umbriel) | `lines/marten/dan_is_het_een_corner_of_een_doe_38383a7b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #427 |
| 428 | h6-scheids | Albert Teuben (Umbriel) | `lines/albert_teuben/het_klopt_nooit_dat_is_een_beetj_9c174a0e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #428 |
| 429 | h6-scheids | Marten (Umbriel) | `lines/marten/eppo_je_zegt_het_weer_is_het_goe_4669ede0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #429 |
| 430 | h6-scheids | Marten (Umbriel) | `lines/marten/ik_zag_het_niet_dus_het_is_een_g_38ffe192.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #430 |
| 431 | h6-cafe | Harmke (Vindemiatrix) | `lines/harmke/wat_mag_het_zijn_hier_geldt_e_e__2cb863d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #431 |
| 432 | h6-cafe | Harmke (Vindemiatrix) | `lines/harmke/marten_zei_van_wel_dat_is_genoeg_688d3eea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #432 |
| 433 | h6-cafe | Harmke (Vindemiatrix) | `lines/harmke/eppo_bedoelt_twee_fris_en_een_sa_f58c707a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #433 |
| 434 | h6-cafe | Tammo (Orus) | `lines/tammo/voor_haar_het_sap_101e6017.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #434 |
| 435 | h6-cafe | Harmke (Vindemiatrix) | `lines/harmke/zaterdag_het_dorpstoernooi_alle__6456b166.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #435 |
| 436 | h6-cafe | Harmke (Vindemiatrix) | `lines/harmke/ik_dat_doe_ik_altijd_daar_betale_4bc4c7d1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #436 |
| 437 | h6-cafe | Albert Teuben (Umbriel) | `lines/albert_teuben/ze_betaalt_niets_ze_doet_het_gew_a9021992.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #437 |
| 438 | h6-cafe | Harmke (Vindemiatrix) | `lines/harmke/dat_bedoel_ik_en_in_bedum_heeft__159aa6f6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #438 |
| 439 | h6-cafe | Harmke (Vindemiatrix) | `lines/harmke/voor_scheef_staan_jantina_staat__9d964264.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #439 |
| 440 | h7-toren | Jantina (Laomedeia) | `lines/jantina/kijk_kijk_goed_een_boete_voor_de_fa5e6c0b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #440 |
| 441 | h7-toren | Jantina (Laomedeia) | `lines/jantina/de_commissie_standplaatsen_noord_09c32993.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #441 |
| 442 | h7-toren | Tammo (Orus) | `lines/tammo/dertien_procent_72f95129.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #442 |
| 443 | h7-toren | Jantina (Laomedeia) | `lines/jantina/de_toren_staat_al_eeuwen_zo_en_h_b5b212c3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #443 |
| 444 | h7-toren | Jantina (Laomedeia) | `lines/jantina/j_terpstra_voorzitter_in_viervou_8371b7ce.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #444 |
| 445 | h7-toren | Jantina (Laomedeia) | `lines/jantina/dat_noemen_ze_een_grap_maar_ik_b_50a6fa8c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #445 |
| 446 | h7-toren | Tammo (Orus) | `lines/tammo/hij_staat_prachtig_scheef_5c598498.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #446 |
| 447 | h7-toren | Jantina (Laomedeia) | `lines/jantina/dat_zeg_ik_al_drie_dagen_jij_mag_07b45e93.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #447 |
| 448 | h7-toren | Jantina (Laomedeia) | `lines/jantina/bezwaar_is_ingediend_hij_blijft__0be6d06c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #448 |
| 449 | h14-kanaal | Jurrien (Rasalgethi) | `lines/jurrien/dag_jurrien_ik_heb_het_vervoer_v_20376b12.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #449 |
| 450 | h14-kanaal | Jurrien (Rasalgethi) | `lines/jurrien/dit_zijn_de_eerste_de_rest_komt__0517a7b1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #450 |
| 451 | h14-kanaal | Tammo (Orus) | `lines/tammo/veel_bieten_327a8db7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #451 |
| 452 | h14-kanaal | Jurrien (Rasalgethi) | `lines/jurrien/tien_kilometer_kanaal_geen_bocht_20da44c4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #452 |
| 453 | h14-kanaal | Jurrien (Rasalgethi) | `lines/jurrien/veertig_ton_het_kanaalfeest_is_e_def0e46b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #453 |
| 454 | h14-kanaal | Tammo (Orus) | `lines/tammo/er_is_een_kanaal_3a057ce6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #454 |
| 455 | h14-kanaal | Jurrien (Rasalgethi) | `lines/jurrien/dat_is_toeval_zo_gaat_het_hier_m_7dca77c8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #455 |
| 456 | h14-kanaal | Jurrien (Rasalgethi) | `lines/jurrien/waar_gaan_jullie_heen_bourtange__6a1c8804.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #456 |
| 457 | h14-kanaal | Jurrien (Rasalgethi) | `lines/jurrien/neem_de_lange_weg_de_korte_heeft_ec11f323.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #457 |
| 458 | h14-terapel | Berend Bos (Charon) | `lines/berend_bos/goidag_dit_is_gea_zij_heeft_de_s_7dc3790e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #458 |
| 459 | h14-terapel | Gea (Autonoe) | `lines/gea/mijn_veld_mijn_gras_jullie_kanon_6d068174.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #459 |
| 460 | h14-terapel | Berend Bos (Charon) | `lines/berend_bos/een_kanon_heeft_een_middenstip_n_cfc5588f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #460 |
| 461 | h14-terapel | Gea (Autonoe) | `lines/gea/een_kanon_heeft_een_rode_kaart_n_ae65fbdd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #461 |
| 462 | h14-terapel | Berend Bos (Charon) | `lines/berend_bos/vijftien_ik_had_er_zestien_maar__6c4697be.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #462 |
| 463 | h14-terapel | Tammo (Orus) | `lines/tammo/karton_wordt_nat_df3eabf8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #463 |
| 464 | h14-terapel | Gea (Autonoe) | `lines/gea/net_als_berend_hij_wist_het_niet_858c8f33.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #464 |
| 465 | h14-terapel | Gea (Autonoe) | `lines/gea/er_komt_niets_foppe_heeft_me_geb_ffa37e2d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #465 |
| 466 | h14-terapel | Gea (Autonoe) | `lines/gea/dat_weet_ik_ik_heb_de_kanonnen_d_4540ae41.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #466 |
| 467 | h14-terapel | Berend Bos (Charon) | `lines/berend_bos/wij_gaan_met_de_bus_stap_in_nul__660a9486.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #467 |
| 468 | h4y-markt | Tante Aaltje (Achernar) | `lines/tante_aaltje/dat_alles_per_gram_moet_op_de_gr_b33e79fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #468 |
| 469 | h4y-markt | Tammo (Orus) | `lines/tammo/dat_kan_toch_54f95ee3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #469 |
| 470 | h4y-markt | Tante Aaltje (Achernar) | `lines/tante_aaltje/kaas_aardappelen_bessen_netjes_n_4b5f4c0b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #470 |
| 471 | h4y-eieren | Geesje (Pulcherrima) | `lines/geesje/moi_ik_zeg_het_meteen_jullie_kom_b0035616.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #471 |
| 472 | h4y-eieren | Geesje (Pulcherrima) | `lines/geesje/het_zijn_de_beste_van_het_hogela_52ed2672.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #472 |
| 473 | h4y-eieren | Tammo (Orus) | `lines/tammo/soep_8015a637.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #473 |
| 474 | h4y-eieren | Geesje (Pulcherrima) | `lines/geesje/na_het_besluit_van_de_commissie__99a1fa0a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #474 |
| 475 | h4y-eieren | Geesje (Pulcherrima) | `lines/geesje/eerst_de_melk_dan_de_soep_ee_n_d_44d14a54.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #475 |
| 476 | h4y-eieren | Geesje (Pulcherrima) | `lines/geesje/het_licht_zegt_het_een_goed_ei_i_6b308d76.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #476 |
| 477 | h11y-plan | Oma Trijntje (Sulafat) | `lines/oma_trijntje/kom_erbij_zitten_dit_is_het_plan_fcca9a2c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #477 |
| 478 | h11y-plan | Oma Trijntje (Sulafat) | `lines/oma_trijntje/eieren_van_geesje_meel_van_roelf_ea42ed2b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #478 |
| 479 | h11y-plan | Tammo (Orus) | `lines/tammo/waarom_per_schip_ddea1d18.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #479 |
| 480 | h11y-plan | Oma Trijntje (Sulafat) | `lines/oma_trijntje/omdat_ik_het_zo_wil_de_mosterd_g_6c18f314.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #480 |
| 481 | h11y-plan | Oma Trijntje (Sulafat) | `lines/oma_trijntje/jelle_koopt_alles_op_wat_in_een__88f6f1b0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #481 |
| 482 | h11y-plan | Oma Trijntje (Sulafat) | `lines/oma_trijntje/en_daarna_proeven_wij_eerst_bij__544f1fcc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #482 |
| 483 | h11y-proef | Oma Trijntje (Sulafat) | `lines/oma_trijntje/en_ik_schrijf_op_nummer_e_e_n_fed60e24.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #483 |
| 484 | h11y-proef | Beppe (Aoede) | `lines/beppe/te_zout_dat_is_van_tammo_8ed7f99d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #484 |
| 485 | h11y-proef | Tammo (Orus) | `lines/tammo/dat_weet_je_niet_efc2d3f0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #485 |
| 486 | h11y-proef | Geesje (Pulcherrima) | `lines/geesje/het_ei_is_van_mij_dus_dat_is_goe_719e3141.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #486 |
| 487 | h11y-proef | Oma Trijntje (Sulafat) | `lines/oma_trijntje/dan_weten_we_het_oefenen_tot_je__ab805186.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #487 |
| 488 | h11y-jury | Mevrouw Hoving (Gacrux) | `lines/mevrouw_hoving/goedemorgen_ik_ben_mevrouw_hovin_4a1adbc8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #488 |
| 489 | h11y-jury | Mevrouw Hoving (Gacrux) | `lines/mevrouw_hoving/dit_is_onze_lijst_voor_de_noorde_f76bd3cf.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #489 |
| 490 | h11y-jury | Jurylid (Umbriel) | `lines/jurylid/elk_onderdeel_krijgt_een_cijfer__37233819.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #490 |
| 491 | h11y-jury | Jurylid (Umbriel) | `lines/jurylid/zeker_een_goede_eierbal_heeft_ee_8b098236.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #491 |
| 492 | h11y-jury | Tammo (Orus) | `lines/tammo/ik_lach_3abf50da.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #492 |
| 493 | h11y-jury | Mevrouw Hoving (Gacrux) | `lines/mevrouw_hoving/nog_geen_punt_meneer_dat_verdien_e90a9d16.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #493 |
| 494 | h11y-jury | Jurylid (Umbriel) | `lines/jurylid/oefen_op_echte_gasten_niet_op_fa_0aa10133.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #494 |
| 495 | h11y-brief | Hayo Prins (Algenib) | `lines/hayo_prins/hoort_hoort_brief_van_de_commiss_be5baade.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #495 |
| 496 | h11y-brief | Hayo Prins (Algenib) | `lines/hayo_prins/voor_het_bakken_in_de_open_lucht_27debac3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #496 |
| 497 | h11y-brief | Hayo Prins (Algenib) | `lines/hayo_prins/ik_lees_alleen_voor_wat_ik_voorl_efb2d8e3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #497 |
| 498 | h11y-brief | Tammo (Orus) | `lines/tammo/waar_halen_we_stempels_042eb811.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #498 |
| 499 | h11y-brief | Hayo Prins (Algenib) | `lines/hayo_prins/bij_het_loket_daar_zit_mevrouw_s_a2507c7b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #499 |
| 500 | h12y-bewaking | De bewaker (Alnilam) | `lines/de_bewaker/moi_ik_ben_de_bewaker_ik_ben_er__9792a1e3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #500 |
| 501 | h12y-bewaking | De bewaker (Alnilam) | `lines/de_bewaker/het_alarm_gaat_altijd_drie_minut_8bb65fc2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #501 |
| 502 | h12y-bewaking | Tammo (Orus) | `lines/tammo/drie_minuten_e8789a0b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #502 |
| 503 | h12y-bewaking | De bewaker (Alnilam) | `lines/de_bewaker/dat_is_een_hele_lange_tijd_ik_dr_6c1524a7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #503 |
| 504 | h12y-bewaking | De bewaker (Alnilam) | `lines/de_bewaker/die_klemt_dat_meld_ik_elke_week__49e4006e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #504 |
| 505 | h12y-bewaking | De bewaker (Alnilam) | `lines/de_bewaker/dan_heb_ik_niks_gezegd_ik_had_ge_4f541bbe.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #505 |
| 506 | h12y-omroep | Rikus (Schedar) | `lines/rikus/nachtstreek_een_luisteraar_meldt_0caa864c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #506 |
| 507 | h12y-omroep | Rikus (Schedar) | `lines/rikus/vanavond_blijft_het_droog_en_dat_51c58c83.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #507 |
| 508 | h12y-omroep | Henk (Sadaltager) | `lines/henk/hij_belt_dus_ook_nog_a1ba4f10.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #508 |
| 509 | h12y-omroep | Henk (Sadaltager) | `lines/henk/wij_zeggen_niks_wij_doen_07245506.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #509 |
| 510 | h12y-omroep | Tammo (Orus) | `lines/tammo/ee_n_koekje_43345228.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #510 |
| 511 | h12y-omroep | Henk (Sadaltager) | `lines/henk/ee_n_koekje_dan_rijden_we_de_rou_f31cf043.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #511 |
| 512 | h3x-pakketten | Sjabbe (Rasalgethi) | `lines/sjabbe/moi_ik_heb_vier_bestellingen_en__967e830a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #512 |
| 513 | h3x-pakketten | Sjabbe (Rasalgethi) | `lines/sjabbe/ik_kijk_naar_iedereen_jullie_sta_3889b740.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #513 |
| 514 | h3x-pakketten | Tammo (Orus) | `lines/tammo/wij_bezorgen_niet_3482d8ea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #514 |
| 515 | h3x-pakketten | Sjabbe (Rasalgethi) | `lines/sjabbe/vandaag_wel_de_bezorgpost_heeft__270bb2e3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #515 |
| 516 | h3x-pakketten | Sjabbe (Rasalgethi) | `lines/sjabbe/wat_de_klant_geeft_rij_rustig_de_eb24ee56.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #516 |
| 517 | h3x-soep | Beppe (Aoede) | `lines/beppe/vandaag_niet_er_is_een_soepkeuke_462f58ab.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #517 |
| 518 | h3x-soep | Tammo (Orus) | `lines/tammo/soep_op_een_fiets_knoeit_eff47142.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #518 |
| 519 | h3x-dobbe | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/dobbe_is_ziek_of_hij_doet_alsof_6e411cb2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #519 |
| 520 | h3x-dobbe | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/visboer_van_de_overkant_hij_heef_ccd5a661.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #520 |
| 521 | h3x-dobbe | Tammo (Orus) | `lines/tammo/vis_per_fiets_cf782300.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #521 |
| 522 | h3x-dobbe | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/voor_de_terrassen_het_wordt_snel_1d9f7b2d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #522 |
| 523 | h3x-dobbe | Koos Zijlema (Rasalgethi) | `lines/koos_zijlema/over_vis_zeg_ik_alles_over_de_re_52cf493d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #523 |
| 524 | h3x-krant | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/de_wijkkrant_moet_de_deur_uit_mi_2f263ea3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #524 |
| 525 | h3x-krant | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/ee_n_krant_per_brievenbus_niet_i_2911e51f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #525 |
| 526 | h3x-krant | Tammo (Orus) | `lines/tammo/nooit_in_de_plantenbak_79e9a547.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #526 |
| 527 | h3x-krant | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/vorige_keer_wel_mevrouw_wiersma__fb54cb06.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #527 |
| 528 | h3x-krant | Meneer Veldkamp (Alnilam) | `lines/meneer_veldkamp/mijn_duiven_letten_ook_op_ze_zeg_b633568c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #528 |
| 529 | h3x-verhuizing | Sjoerd (Umbriel) | `lines/sjoerd/het_is_eind_augustus_heel_grunn__e6a5a1fe.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #529 |
| 530 | h3x-verhuizing | Sjoerd (Umbriel) | `lines/sjoerd/jullie_hebben_een_gewone_auto_ee_7d7bdf12.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #530 |
| 531 | h3x-verhuizing | Tammo (Orus) | `lines/tammo/wat_gaat_er_in_de_bus_1e01fdb8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #531 |
| 532 | h3x-verhuizing | Sjoerd (Umbriel) | `lines/sjoerd/kasten_een_bank_en_een_fiets_het_511fa129.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #532 |
| 533 | h3x-verhuizing | Sjoerd (Umbriel) | `lines/sjoerd/studenten_verhuizen_zelden_zonde_cbd59e2a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #533 |
| 534 | h3x-balie | Mevrouw Boelens (Sulafat) | `lines/mevrouw_boelens/tammo_tessa_het_studieloket_heef_8851cff8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #534 |
| 535 | h3x-balie | Mevrouw Boelens (Sulafat) | `lines/mevrouw_boelens/mijn_collega_is_ziek_er_staat_ee_848f3fa2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #535 |
| 536 | h3x-balie | Tammo (Orus) | `lines/tammo/ik_kan_rekenen_c1450dd9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #536 |
| 537 | h3x-balie | Mevrouw Boelens (Sulafat) | `lines/mevrouw_boelens/dat_zeggen_ze_allemaal_bij_een_s_8eb9a4ac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #537 |
| 538 | h3x-balie | Mevrouw Boelens (Sulafat) | `lines/mevrouw_boelens/een_bedankje_het_affiche_komt_da_bf1918f7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #538 |
| 539 | h3x-kamerkoning | Floris Veltman (Schedar) | `lines/floris_veltman/in_kamerkoning_is_het_al_een_wee_b10a1ef6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #539 |
| 540 | h3x-kamerkoning | Floris Veltman (Schedar) | `lines/floris_veltman/binnen_is_het_ook_augustus_de_ve_27bd6d04.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #540 |
| 541 | h3x-kamerkoning | Tammo (Orus) | `lines/tammo/kunnen_wij_dat_oplossen_e31fb10c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #541 |
| 542 | h3x-label | Mevrouw Wiersma (Pulcherrima) | `lines/mevrouw_wiersma/er_stond_een_man_aan_mijn_deur_m_0a3852fc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #542 |
| 543 | h3x-label | Mevrouw Wiersma (Pulcherrima) | `lines/mevrouw_wiersma/ik_heb_hem_opgemeten_zijn_praatj_90980ed3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #543 |
| 544 | h3x-label | Tammo (Orus) | `lines/tammo/wilt_u_dat_wij_hem_ontmaskeren_6b46ed0d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #544 |
| 545 | h3x-label | Mevrouw Wiersma (Pulcherrima) | `lines/mevrouw_wiersma/ik_wil_dat_iemand_met_een_nette__6bf4823d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #545 |
| 546 | h3x-label | Mevrouw Wiersma (Pulcherrima) | `lines/mevrouw_wiersma/dat_dacht_ik_al_zijn_stem_is_saa_cf8dfebb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #546 |
| 547 | h6x-training | Eppo Rozema (Alnilam) | `lines/eppo_rozema/drie_trainingen_eerst_de_basis_d_ac5878ea.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #547 |
| 548 | h6x-training | Anita (Callirrhoe) | `lines/anita/het_plezier_mag_ook_eerst_db379bae.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #548 |
| 549 | h6x-training | Eppo Rozema (Alnilam) | `lines/eppo_rozema/het_plezier_komt_vanzelf_als_je__73f43ec7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #549 |
| 550 | h6x-training | Tammo (Orus) | `lines/tammo/ik_houd_de_bidons_7f46defb.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #550 |
| 551 | h6x-training | Eppo Rozema (Alnilam) | `lines/eppo_rozema/dat_is_een_rol_daar_ben_ik_blij__095ee60c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #551 |
| 552 | h6x-training | Eppo Rozema (Alnilam) | `lines/eppo_rozema/passen_schieten_lopen_in_die_vol_22ad2974.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #552 |
| 553 | h6x-training.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/drie_trainingen_je_rechterbeen_i_cdd02c71.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #553 |
| 554 | h6x-training.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/dan_kom_je_nog_veel_tegen_tot_vr_331f7b4a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #554 |
| 555 | h6x-training.2 | Tammo (Orus) | `lines/tammo/ze_was_goed_zeg_dat_0824bda4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #555 |
| 556 | h6x-training.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/ze_was_goed_ik_zeg_het_alleen_ni_7fbebbd8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #556 |
| 557 | h6x-folders | Albert Teuben (Umbriel) | `lines/albert_teuben/de_sponsor_wil_zijn_folders_in_e_ddb59901.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #557 |
| 558 | h6x-folders | Albert Teuben (Umbriel) | `lines/albert_teuben/alles_voor_de_voetbalvereniging__1e0d1d1f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #558 |
| 559 | h6x-folders | Tammo (Orus) | `lines/tammo/drie_rondes_hoeveel_brievenbusse_7eed5ef9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #559 |
| 560 | h6x-folders | Albert Teuben (Umbriel) | `lines/albert_teuben/genoeg_om_je_naam_te_kennen_de_m_0441e519.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #560 |
| 561 | h6x-folders | Albert Teuben (Umbriel) | `lines/albert_teuben/die_komen_als_de_brievenbussen_l_fc4fc333.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #561 |
| 562 | h6x-folders.2 | Albert Teuben (Umbriel) | `lines/albert_teuben/alle_brievenbussen_zelfs_de_brie_9a7298ca.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #562 |
| 563 | h6x-folders.2 | Tammo (Orus) | `lines/tammo/hij_nam_er_een_voor_de_oven_f7807924.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #563 |
| 564 | h6x-folders.2 | Albert Teuben (Umbriel) | `lines/albert_teuben/dan_staan_we_in_zijn_oven_beter__2afd0fc7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #564 |
| 565 | h6x-folders.2 | Albert Teuben (Umbriel) | `lines/albert_teuben/besteld_voor_jou_in_maat_tessa_2355b3b7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #565 |
| 566 | h6x-oefenduel | Eppo Rozema (Alnilam) | `lines/eppo_rozema/opstelling_tessa_links_dat_is_al_149f747e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #566 |
| 567 | h6x-oefenduel | Anita (Callirrhoe) | `lines/anita/wat_schrijf_je_dan_d9979c6b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #567 |
| 568 | h6x-oefenduel | Tammo (Orus) | `lines/tammo/succes_ik_sta_bij_de_bidons_5515468f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #568 |
| 569 | h6x-oefenduel | Eppo Rozema (Alnilam) | `lines/eppo_rozema/het_is_maar_een_oefenduel_c07b3729.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #569 |
| 570 | h6x-oefenduel.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/jij_loopt_als_iemand_die_niet_we_8833ea6c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #570 |
| 571 | h6x-oefenduel.2 | Tammo (Orus) | `lines/tammo/je_was_goed_gewoon_dat_wilde_ik__323fab04.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #571 |
| 572 | h6x-kantine | Albert Teuben (Umbriel) | `lines/albert_teuben/de_kantine_heeft_geen_keuken_de__632a5063.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #572 |
| 573 | h6x-kantine | Tammo (Orus) | `lines/tammo/dus_fietsen_wij_de_soep_1ff97ab9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #573 |
| 574 | h6x-kantine | Albert Teuben (Umbriel) | `lines/albert_teuben/drie_rondes_van_de_keuken_van_ke_a338d3fd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #574 |
| 575 | h6x-kantine | Albert Teuben (Umbriel) | `lines/albert_teuben/jullie_hebben_een_bakfiets_ik_he_ae71ff8a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #575 |
| 576 | h6x-kantine | Albert Teuben (Umbriel) | `lines/albert_teuben/het_is_wel_de_waarheid_97a5f4df.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #576 |
| 577 | h6x-kantine.2 | Albert Teuben (Umbriel) | `lines/albert_teuben/warm_allemaal_zelfs_de_laatste_p_0cdf4588.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #577 |
| 578 | h6x-kantine.2 | Tammo (Orus) | `lines/tammo/het_was_een_ongeluk_het_ging_goe_dcbbad15.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #578 |
| 579 | h6x-kantine.2 | Albert Teuben (Umbriel) | `lines/albert_teuben/dat_zijn_de_beste_ideee_n_de_res_d4b58767.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #579 |
| 580 | h6x-bekerduel | Eppo Rozema (Alnilam) | `lines/eppo_rozema/de_beker_twee_wedstrijden_dan_we_078d2bff.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #580 |
| 581 | h6x-bekerduel | Albert Teuben (Umbriel) | `lines/albert_teuben/heel_warffum_is_er_ook_de_bakker_531f87fe.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #581 |
| 582 | h6x-bekerduel | Tammo (Orus) | `lines/tammo/jij_bent_nooit_nerveus_30ff4bc3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #582 |
| 583 | h6x-bekerduel.2 | Eppo Rozema (Alnilam) | `lines/eppo_rozema/twee_wedstrijden_je_bent_geen_in_ce83cb33.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #583 |
| 584 | h6x-bekerduel.2 | Albert Teuben (Umbriel) | `lines/albert_teuben/de_hoekers_hebben_een_linksbuite_5b5a9ee9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #584 |
| 585 | h6x-bekerduel.2 | Tammo (Orus) | `lines/tammo/dan_gaan_we_daarheen_39d575cd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #585 |
| 586 | h7x-lijn | Dries (Sadaltager) | `lines/dries/je_mag_mijn_stoel_hij_weet_de_we_e541e476.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #586 |
| 587 | h7x-lijn | Anita (Callirrhoe) | `lines/anita/en_als_het_druk_is_232b0c12.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #587 |
| 588 | h7x-lijn | Dries (Sadaltager) | `lines/dries/dan_zeg_je_goedemorgen_tegen_ied_b92c8e63.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #588 |
| 589 | h7x-lijn | Mevrouw Wassink (Erinome) | `lines/mevrouw_wassink/ik_zit_voorin_dat_zit_ik_al_dert_9701ece1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #589 |
| 590 | h7x-lijn | Tammo (Orus) | `lines/tammo/ik_pak_uw_tas_90534b8c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #590 |
| 591 | h7x-lijn | Mevrouw Wassink (Erinome) | `lines/mevrouw_wassink/de_jongen_blijft_een_goed_hart_h_b0386986.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #591 |
| 592 | h7x-lijn.2 | Dries (Sadaltager) | `lines/dries/bijna_is_bij_de_bus_een_groot_wo_ced64688.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #592 |
| 593 | h7x-lijn.2 | Anita (Callirrhoe) | `lines/anita/staat_dat_ergens_b6d0c75f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #593 |
| 594 | h7x-schoolrit | Tammo (Orus) | `lines/tammo/ik_draag_de_rugzakken_c58e312e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #594 |
| 595 | h7x-schoolrit.2 | Tammo (Orus) | `lines/tammo/die_is_van_mij_ik_had_hem_op_7e88b24b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #595 |
| 596 | h7x-nachttaxi | Mevrouw Wassink (Erinome) | `lines/mevrouw_wassink/ik_ga_naar_mijn_zus_ze_slaapt_no_e3b6b3a7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #596 |
| 597 | h7x-nachttaxi | Mevrouw Wassink (Erinome) | `lines/mevrouw_wassink/aan_de_overkant_van_de_stad_dat__44e63f00.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #597 |
| 598 | h7x-nachttaxi | Tammo (Orus) | `lines/tammo/ik_zet_uw_tas_achterin_132b0f04.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #598 |
| 599 | h7x-nachttaxi | Mevrouw Wassink (Erinome) | `lines/mevrouw_wassink/hij_weet_het_al_het_is_een_goede_cc8d8947.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #599 |
| 600 | h7x-nachttaxi.2 | Tammo (Orus) | `lines/tammo/dat_klinkt_als_een_film_f962269a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #600 |
| 601 | h7x-spoor | Anita (Callirrhoe) | `lines/anita/wat_moet_ik_zien_785f99a8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #601 |
| 602 | h7x-spoor | Tammo (Orus) | `lines/tammo/wij_weten_het_zelf_niet_altijd_efac767d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #602 |
| 603 | h7x-spoor.2 | Tammo (Orus) | `lines/tammo/is_dat_een_rang_6e2d8591.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #603 |
| 604 | h7x-dienstrooster | Dries (Sadaltager) | `lines/dries/ik_loop_weer_ik_loop_nog_niet_ve_17be7e7c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #604 |
| 605 | h7x-dienstrooster | Annemarie (Despina) | `lines/annemarie/vier_ritten_de_laatste_van_de_we_e6ce70d2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #605 |
| 606 | h7x-dienstrooster | Dries (Sadaltager) | `lines/dries/hij_is_van_de_kantine_er_staat_e_544fceb1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #606 |
| 607 | h7x-dienstrooster | Tammo (Orus) | `lines/tammo/die_is_bijna_stuk_f0cbc3b3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #607 |
| 608 | h7x-dienstrooster | Dries (Sadaltager) | `lines/dries/hij_is_wat_hij_is_zo_ben_ik_ook_bc998878.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #608 |
| 609 | h7x-dienstrooster | Annemarie (Despina) | `lines/annemarie/het_rooster_hangt_klaar_wie_zet__14daec4e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #609 |
| 610 | h7x-dienstrooster | Tammo (Orus) | `lines/tammo/tessa_914f0a80.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #610 |
| 611 | h7x-dienstrooster | Anita (Callirrhoe) | `lines/anita/ik_heb_niks_gezegd_3e64328d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #611 |
| 612 | h7x-dienstrooster.2 | Dries (Sadaltager) | `lines/dries/vier_ritten_nul_klachten_dat_heb_73d84286.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #612 |
| 613 | h7x-dienstrooster.2 | Dries (Sadaltager) | `lines/dries/dan_komt_hij_nooit_meer_weg_goed_2a73af95.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #613 |
| 614 | h8x-rondvaart | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/je_moet_de_brug_laag_nemen_en_la_4115a4b3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #614 |
| 615 | h8x-rondvaart | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/toeristen_willen_een_schipper_di_cd5cc76e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #615 |
| 616 | h8x-rondvaart | Tammo (Orus) | `lines/tammo/ik_draag_de_reddingsvesten_3a7bb55e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #616 |
| 617 | h8x-rondvaart.2 | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/van_mij_ik_had_hem_in_mijn_zak_eb1dd854.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #617 |
| 618 | h8x-rondvaart.2 | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/ik_zag_het_vanaf_de_kant_je_bent_b5223e16.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #618 |
| 619 | h8x-rondvaart.2 | Tammo (Orus) | `lines/tammo/is_dat_veel_c7fa6e63.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #619 |
| 620 | h8x-rondvaart.2 | Wiebe Hazenberg (Alnilam) | `lines/wiebe_hazenberg/dat_is_genoeg_om_te_zeggen_dat_j_919e9757.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #620 |
| 621 | h8x-tour | Anita (Callirrhoe) | `lines/anita/hoeveel_bruggen_zijn_het_2d761e95.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #621 |
| 622 | h8x-tour | Tammo (Orus) | `lines/tammo/hoe_weet_je_dat_7c858478.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #622 |
| 623 | h8x-tour | Anita (Callirrhoe) | `lines/anita/dan_sturen_wij_er_omheen_fec91267.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #623 |
| 624 | h8x-tour.2 | Tammo (Orus) | `lines/tammo/ze_gaf_een_fooi_50696429.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #624 |
| 625 | h8x-veer | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/een_veerdienst_makkelijker_dan_s_b0d0e690.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #625 |
| 626 | h8x-veer | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/nee_maar_je_mag_het_geloven_dffcfa07.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #626 |
| 627 | h8x-veer | Tammo (Orus) | `lines/tammo/wat_is_mijn_taak_6f8c49d7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #627 |
| 628 | h8x-veer | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/je_telt_fietsen_meer_dan_twintig_4c3cafe9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #628 |
| 629 | h8x-veer | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/het_water_is_er_al_dat_scheelt_6f6bb822.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #629 |
| 630 | h8x-veer.2 | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/drie_keer_over_alle_fietsen_heel_315a79a0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #630 |
| 631 | h8x-veer.2 | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/bijna_is_niet_kwijt_bijna_is_erv_c2c53ada.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #631 |
| 632 | h8x-veer.2 | Tammo (Orus) | `lines/tammo/hij_is_blij_zie_je_het_6e0795c9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #632 |
| 633 | h8x-veer.2 | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/ik_ben_nooit_blij_ik_ben_tevrede_7fc547b9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #633 |
| 634 | h8x-wad | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/dit_schip_is_groter_dan_de_rubbe_5544ea19.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #634 |
| 635 | h8x-wad | De loods (Achird) | `lines/de_loods/loods_voor_de_lauwerszee_wie_vaa_d4325098.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #635 |
| 636 | h8x-wad | De loods (Achird) | `lines/de_loods/dan_zeg_ik_het_kort_houd_je_aan__ea46ea9f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #636 |
| 637 | h8x-wad | Tammo (Orus) | `lines/tammo/dat_is_kort_6f32c4f2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #637 |
| 638 | h8x-wad | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/dat_is_genoeg_meer_weet_ik_zelf__43687c05.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #638 |
| 639 | h8x-wad.2 | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/dat_is_een_kapitein_hoor_je_dat_1d3d3531.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #639 |
| 640 | h8x-wad.2 | Anita (Callirrhoe) | `lines/anita/hij_zei_het_niet_zo_13c2552d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #640 |
| 641 | h8x-wad.2 | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/hij_zei_het_met_zijn_stem_dat_is_9ee7c9be.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #641 |
| 642 | h8x-wad.2 | Tammo (Orus) | `lines/tammo/mag_ik_nu_de_koffie_6a09f5f1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #642 |
| 643 | h8x-wad.2 | Kapitein Klaas (Enceladus) | `lines/kapitein_klaas/nee_die_is_voor_de_kapitein_f175480c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #643 |
| 644 | h8x-binnenvaart | Schipper Lammert (Iapetus) | `lines/schipper_lammert/drie_vrachten_de_sluis_de_kisten_a16d624a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #644 |
| 645 | h8x-binnenvaart | Dina (Laomedeia) | `lines/dina/je_moet_er_om_negen_uur_zijn_nie_6ceb5878.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #645 |
| 646 | h8x-binnenvaart | Dina (Laomedeia) | `lines/dina/dan_staat_de_sluis_dicht_en_dan__fc69b002.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #646 |
| 647 | h8x-binnenvaart | Tammo (Orus) | `lines/tammo/dat_is_een_wiskundig_probleem_9081b388.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #647 |
| 648 | h8x-binnenvaart | Dina (Laomedeia) | `lines/dina/het_is_een_sluis_e1e6af33.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #648 |
| 649 | h8x-binnenvaart.2 | Dina (Laomedeia) | `lines/dina/drie_keer_om_negen_uur_dat_heb_i_d05698af.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #649 |
| 650 | h8x-binnenvaart.2 | Schipper Lammert (Iapetus) | `lines/schipper_lammert/je_vaart_goed_je_bent_bijna_een__d286f5b2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #650 |
| 651 | h8x-binnenvaart.2 | Schipper Lammert (Iapetus) | `lines/schipper_lammert/een_kapitein_komt_nooit_te_laat__c1b94bd3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #651 |
| 652 | h8x-binnenvaart.2 | Tammo (Orus) | `lines/tammo/dat_is_een_rare_kritiek_855cc7d3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #652 |
| 653 | h8x-binnenvaart.2 | Dina (Laomedeia) | `lines/dina/het_is_een_compliment_hij_kan_he_ac8b5680.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #653 |
| 654 | h10x-bieten | Tammo (Orus) | `lines/tammo/wat_is_mijn_werk_62527a8a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #654 |
| 655 | h10x-bieten | Tante Aaltje (Achernar) | `lines/tante_aaltje/je_pakt_thee_je_zet_hem_neer_je__e87867f2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #655 |
| 656 | h10x-bieten.2 | Tammo (Orus) | `lines/tammo/de_thee_is_op_bd234a9e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #656 |
| 657 | h10x-bieten.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/dan_heb_je_goed_gewerkt_dat_noem_7aae8fda.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #657 |
| 658 | h10x-balen | Anita (Callirrhoe) | `lines/anita/het_regent_niet_80b5c81c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #658 |
| 659 | h10x-balen | Tammo (Orus) | `lines/tammo/hoe_zwaar_zijn_die_balen_9103bd02.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #659 |
| 660 | h10x-balen.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/dan_hebben_we_mazzel_gehad_en_ee_1127078e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #660 |
| 661 | h10x-balen.2 | Tammo (Orus) | `lines/tammo/ik_heb_stro_in_mijn_schoenen_756f0e9b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #661 |
| 662 | h10x-balen.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/dat_is_de_bedoeling_dan_weet_je__08d848ef.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #662 |
| 663 | h10x-boerderij | Tante Aaltje (Achernar) | `lines/tante_aaltje/je_moeder_wil_zien_wat_jij_kunt__25fcfd4f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #663 |
| 664 | h10x-boerderij | Tammo (Orus) | `lines/tammo/wat_moeten_we_doen_afd55a05.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #664 |
| 665 | h10x-boerderij | Anita (Callirrhoe) | `lines/anita/ik_heb_het_met_de_ogen_dicht_ged_e8de5d27.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #665 |
| 666 | h10x-boerderij.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/je_moeder_knikte_dat_is_meer_dan_00e9061a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #666 |
| 667 | h10x-boerderij.2 | Tammo (Orus) | `lines/tammo/naar_mij_de5c799a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #667 |
| 668 | h10x-boerderij.2 | Tante Aaltje (Achernar) | `lines/tante_aaltje/naar_de_emmer_die_je_droeg_maar__976cb5f8.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #668 |
| 669 | h10x-stand | Tammo (Orus) | `lines/tammo/dan_maken_we_de_rij_korter_a523707a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #669 |
| 670 | h10x-feest | Tammo (Orus) | `lines/tammo/welke_krant_33787baa.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #670 |
| 671 | h10x-feest.2 | Tammo (Orus) | `lines/tammo/drie_rondes_was_genoeg_5bdf8759.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #671 |
| 672 | V1.3 | Albert Teuben (Umbriel) | `lines/albert_teuben/op_het_formulier_staat_al_wat_ji_9439d86d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #672 |
| 673 | h9-pont | Hettie (Erinome) | `lines/hettie/moi_stamgast_dezelfde_plek_als_a_c0149808.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #673 |
| 674 | h9-pont | Hettie (Erinome) | `lines/hettie/dat_zeggen_de_meeste_stamgasten__330bb27b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #674 |
| 675 | h9-pont | Hettie (Erinome) | `lines/hettie/dan_ben_je_een_stamgast_in_wordi_c2c56829.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #675 |
| 676 | h9-pont | Hettie (Erinome) | `lines/hettie/ik_run_niks_het_water_bepaalt_ik_3bad3ea4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #676 |
| 677 | h9-pont | Tammo (Orus) | `lines/tammo/wanneer_vaart_de_boot_9d36c1bc.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #677 |
| 678 | h9-pont | Hettie (Erinome) | `lines/hettie/als_het_water_er_is_over_een_uur_964eea4c.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #678 |
| 679 | h9-pont | Hettie (Erinome) | `lines/hettie/het_water_komt_weer_het_komt_alt_6e58a442.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #679 |
| 680 | h9-pont | Hettie (Erinome) | `lines/hettie/daar_achter_bij_de_afslag_zeg_te_a929b161.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #680 |
| 681 | h9-pont | Tammo (Orus) | `lines/tammo/welke_kip_b647f2e4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #681 |
| 682 | h9-pont | Hettie (Erinome) | `lines/hettie/je_ziet_hem_vanzelf_bd65ccc2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #682 |
| 683 | h9-kip | Hettie (Erinome) | `lines/hettie/zie_je_dat_stuk_kade_iedereen_lo_13de41df.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #683 |
| 684 | h9-kip | Hettie (Erinome) | `lines/hettie/daar_zit_de_kip_zij_bestuurt_de__3f152fb4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #684 |
| 685 | h9-kip | Tammo (Orus) | `lines/tammo/een_kip_9a2eb06a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #685 |
| 686 | h9-kip | Hettie (Erinome) | `lines/hettie/sinds_begin_deze_zomer_eerst_was_338be42f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #686 |
| 687 | h9-kip | Hettie (Erinome) | `lines/hettie/nu_loopt_het_schip_pas_uit_als_z_9287a57a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #687 |
| 688 | h9-kip | Hettie (Erinome) | `lines/hettie/de_haven_heeft_nooit_meer_files__8ca02ccd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #688 |
| 689 | h9-kip | Hettie (Erinome) | `lines/hettie/de_kip_is_ook_niet_te_omkopen_je_e3c65897.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #689 |
| 690 | h9-kip | Hettie (Erinome) | `lines/hettie/zij_at_de_mais_op_en_keek_de_and_d64f7642.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #690 |
| 691 | h9-afslag | Bram (Iapetus) | `lines/bram/veertig_9dfb9367.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #691 |
| 692 | h9-afslag | Bram (Iapetus) | `lines/bram/euro_voor_de_kist_bram_de_afslag_4f966e8b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #692 |
| 693 | h9-afslag | Tammo (Orus) | `lines/tammo/een_hand_745a5241.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #693 |
| 694 | h9-afslag | Bram (Iapetus) | `lines/bram/twee_vijftig_ad9e2d05.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #694 |
| 695 | h9-afslag | Bram (Iapetus) | `lines/bram/zestig_1602cc3d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #695 |
| 696 | h9-afslag | Tammo (Orus) | `lines/tammo/dat_was_een_glimlach_307a19d6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #696 |
| 697 | h9-afslag | Bram (Iapetus) | `lines/bram/honderd_dat_is_wat_het_kost_als__5de548c6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #697 |
| 698 | h9-afslag | Bram (Iapetus) | `lines/bram/ee_n_keer_garnalen_nul_keer_klag_7fd5f092.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #698 |
| 699 | h9-afslag | Tammo (Orus) | `lines/tammo/dankjewel_383181e9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #699 |
| 700 | h9-afslag | Bram (Iapetus) | `lines/bram/ee_n_vijftig_31c98d51.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #700 |
| 701 | h9-zandbank | Dina (Laomedeia) | `lines/dina/dat_was_gisteren_vandaag_ligt_er_f1619628.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #701 |
| 702 | h9-zandbank | Tammo (Orus) | `lines/tammo/een_zandbank_98b94242.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #702 |
| 703 | h9-zandbank | Dina (Laomedeia) | `lines/dina/hij_zet_zichzelf_op_de_kaart_de__5d8b1d5b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #703 |
| 704 | h9-zandbank | Tammo (Orus) | `lines/tammo/hij_heeft_een_bordje_1b364e6f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #704 |
| 705 | h9-zandbank | Dina (Laomedeia) | `lines/dina/dat_heeft_de_zandbank_zelf_neerg_cb7d8456.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #705 |
| 706 | h9-zandbank | Dina (Laomedeia) | `lines/dina/deze_wel_kijk_maar_naar_de_meeuw_61d33ae6.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #706 |
| 707 | h9-zandbank | Tammo (Orus) | `lines/tammo/eb_8811f312.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #707 |
| 708 | h9-zandbank | Dina (Laomedeia) | `lines/dina/zo_noemen_wij_het_veel_plezier_m_d78df917.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #708 |
| 709 | h9-reddingspost | Menno (Rasalgethi) | `lines/menno/moi_menno_van_de_reddingspost_ju_627b0154.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #709 |
| 710 | h9-reddingspost | Menno (Rasalgethi) | `lines/menno/ik_ken_ze_bij_naam_die_rode_is_g_69091d01.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #710 |
| 711 | h9-reddingspost | Tammo (Orus) | `lines/tammo/waarom_gerrit_486989c4.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #711 |
| 712 | h9-reddingspost | Menno (Rasalgethi) | `lines/menno/de_eerste_heette_zo_de_tweede_li_722a9c98.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #712 |
| 713 | h9-reddingspost | Menno (Rasalgethi) | `lines/menno/dan_mis_ik_hem_een_jaar_lang_daa_e7f9f6f3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #713 |
| 714 | h9-reddingspost | Menno (Rasalgethi) | `lines/menno/ik_zet_de_vlag_omhoog_en_ik_tel__c335ebd0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #714 |
| 715 | h9-reddingspost | Tammo (Orus) | `lines/tammo/en_de_wind_914ca6ac.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #715 |
| 716 | h9-reddingspost | Menno (Rasalgethi) | `lines/menno/die_zegt_niks_die_doet_het_gewoo_8c46a3ba.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #716 |
| 717 | h9-reddingspost | Menno (Rasalgethi) | `lines/menno/doe_maar_de_boei_wacht_74cb4169.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #717 |
| 718 | h9-wadgids | Sipke (Zubenelgenubi) | `lines/sipke/goedemorgen_sipke_wadgids_volgen_22dd2ba0.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #718 |
| 719 | h9-wadgids | Anita (Callirrhoe) | `lines/anita/wij_zijn_gestuurd_door_menno_van_0b0764e1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #719 |
| 720 | h9-wadgids | Sipke (Zubenelgenubi) | `lines/sipke/volgens_mij_heeft_hij_gelijk_geh_0282e1e3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #720 |
| 721 | h9-wadgids | Tammo (Orus) | `lines/tammo/wat_gaan_we_doen_51afdcbd.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #721 |
| 722 | h9-wadgids | Sipke (Zubenelgenubi) | `lines/sipke/volgens_mij_lopen_we_een_eindje__58b34a75.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #722 |
| 723 | h9-wadgids | Sipke (Zubenelgenubi) | `lines/sipke/volgens_mij_wel_en_het_is_altijd_2d882352.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #723 |
| 724 | h9-wadgids | Tammo (Orus) | `lines/tammo/altijd_4a89f967.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #724 |
| 725 | h9-wadgids | Sipke (Zubenelgenubi) | `lines/sipke/volgens_mij_is_altijd_een_groot__10185e21.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #725 |
| 726 | h9-wadgids | Sipke (Zubenelgenubi) | `lines/sipke/dan_komen_wij_terug_volgens_mij_9ebb3c6a.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #726 |
| 727 | h9-zeehonden | Sipke (Zubenelgenubi) | `lines/sipke/volgens_mij_liggen_ze_er_al_sind_f59a72f7.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #727 |
| 728 | h9-zeehonden | Sipke (Zubenelgenubi) | `lines/sipke/volgens_mij_zijn_ze_dat_ook_niet_fb96fa2f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #728 |
| 729 | h9-zeehonden | Tammo (Orus) | `lines/tammo/ik_doe_niks_c87ff02b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #729 |
| 730 | h9-zeehonden | Tammo (Orus) | `lines/tammo/voor_de_zekerheid_ddbc9937.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #730 |
| 731 | h9-zeehonden | Sipke (Zubenelgenubi) | `lines/sipke/volgens_mij_is_dat_het_slimste_w_0766a9c9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #731 |
| 732 | h9-zeehonden | Anita (Callirrhoe) | `lines/anita/wat_een_rust_je_kunt_het_bijna_h_8bf9c91f.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #732 |
| 733 | h9-zeehonden | Sipke (Zubenelgenubi) | `lines/sipke/het_is_eb_volgens_mij_is_dat_het_56dafe98.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #733 |
| 734 | h9-zeehonden | Tammo (Orus) | `lines/tammo/mooi_d0096908.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #734 |
| 735 | h9-zeehonden | Sipke (Zubenelgenubi) | `lines/sipke/volgens_mij_heb_ik_dat_nog_nooit_2a1e0da1.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #735 |
| 736 | h9-dijkgraaf | Egbert (Sadachbia) | `lines/egbert/truus_dat_zijn_de_nieuwe_jongelu_660e5a86.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #736 |
| 737 | h9-dijkgraaf | Egbert (Sadachbia) | `lines/egbert/egbert_dijkgraaf_ik_beheer_de_di_8443036e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #737 |
| 738 | h9-dijkgraaf | Tammo (Orus) | `lines/tammo/truus_is_een_schaap_7fcf462d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #738 |
| 739 | h9-dijkgraaf | Egbert (Sadachbia) | `lines/egbert/truus_is_mijn_adviseur_ze_zegt_o_8c060258.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #739 |
| 740 | h9-dijkgraaf | Egbert (Sadachbia) | `lines/egbert/niks_dat_is_goed_als_ze_zegt_moe_41ced9e2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #740 |
| 741 | h9-dijkgraaf | Tammo (Orus) | `lines/tammo/en_het_water_09f7f4d2.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #741 |
| 742 | h9-dijkgraaf | Egbert (Sadachbia) | `lines/egbert/truus_houdt_het_in_de_gaten_ik_h_e0f24108.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #742 |
| 743 | h9-dijkgraaf | Egbert (Sadachbia) | `lines/egbert/de_dijk_ligt_er_al_vijfhonderd_j_c989f89e.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #743 |
| 744 | h9-veer | Hettie (Erinome) | `lines/hettie/moi_stamgast_ook_aan_het_wachten_18cc2b93.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #744 |
| 745 | h9-veer | Anita (Callirrhoe) | `lines/anita/wij_wachten_alleen_jij_zei_dat_d_0ecdaef3.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #745 |
| 746 | h9-veer | Hettie (Erinome) | `lines/hettie/wachten_is_een_vak_je_moet_het_d_f93917db.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #746 |
| 747 | h9-veer | Tammo (Orus) | `lines/tammo/waar_wachten_we_op_0ee5aaa9.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #747 |
| 748 | h9-veer | Hettie (Erinome) | `lines/hettie/op_het_getij_op_het_veer_en_op_d_5d1db310.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #748 |
| 749 | h9-veer | Hettie (Erinome) | `lines/hettie/sinds_lauwersoog_dat_is_veertig__4059cd14.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #749 |
| 750 | h9-veer | Anita (Callirrhoe) | `lines/anita/mag_ik_op_de_kade_gaan_zitten_64774641.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #750 |
| 751 | h9-veer | Hettie (Erinome) | `lines/hettie/zitten_mag_een_stamgast_zit_alti_01775c96.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #751 |
| 752 | h9-veer | Tammo (Orus) | `lines/tammo/mooi_hier_5000172b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #752 |
| 753 | h9-veer | Hettie (Erinome) | `lines/hettie/dat_valt_pas_op_als_je_er_een_ti_bdb5e935.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #753 |
| 754 | h9-vogelhut | Rikus (Schedar) | `lines/rikus/moi_nachtstreek_aan_de_rand_van__69dc906d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #754 |
| 755 | h9-vogelhut | Anita (Callirrhoe) | `lines/anita/kijk_de_melkweg_05c8f784.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #755 |
| 756 | h9-vogelhut | Tammo (Orus) | `lines/tammo/negen_b89e7917.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #756 |
| 757 | h9-vogelhut | Tammo (Orus) | `lines/tammo/ik_tel_altijd_mee_b077488d.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #757 |
| 758 | h9-vogelhut | Rikus (Schedar) | `lines/rikus/het_water_komt_weer_het_komt_alt_abd44221.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #758 |
| 759 | h9-vogelhut | Tammo (Orus) | `lines/tammo/ik_blijf_nog_even_2d24dd5b.mp3` | `python3 scripts/tts_lines.py` · zie jsonl #759 |

De wachtrij heeft 759 clips (1 manifest(en): lines).

## 2. Wacht op een Groningse spreektekst of stemkeuze

| Stap | Reden | Regels |
|---|---|---|
| J4 | Groningse spreektekst ontbreekt | 2 |
| V1 | Groningse spreektekst ontbreekt | 2 |
| d10x-avond | Groningse spreektekst ontbreekt | 3 |
| d10x-koelkast | Groningse spreektekst ontbreekt | 4 |
| d10x-tjeerd | Groningse spreektekst ontbreekt | 8 |
| d10x-wijkronde | Groningse spreektekst ontbreekt | 6 |
| d11x-eieren | Groningse spreektekst ontbreekt | 5 |
| d11x-lijn | Groningse spreektekst ontbreekt | 9 |
| d15x-pand | Groningse spreektekst ontbreekt | 8 |
| d15x-tamtes | Groningse spreektekst ontbreekt | 6 |
| d16x-hindrik | Groningse spreektekst ontbreekt | 4 |
| d16x-route | Groningse spreektekst ontbreekt | 9 |
| d7x-megafoon | Groningse spreektekst ontbreekt | 7 |
| d7x-rooster | Groningse spreektekst ontbreekt | 1 |
| d7x-wassink | Groningse spreektekst ontbreekt | 7 |
| d8x-eerstevaart | Groningse spreektekst ontbreekt | 6 |
| d8x-heup | Groningse spreektekst ontbreekt | 6 |
| d8x-touwtje | Groningse spreektekst ontbreekt | 5 |
| dlx-brevet | Groningse spreektekst ontbreekt | 5 |
| dlx-windwijzer | Groningse spreektekst ontbreekt | 6 |
| h10x-balen | Groningse spreektekst ontbreekt | 2 |
| h10x-bieten | Groningse spreektekst ontbreekt | 2 |
| h10x-boerderij | Groningse spreektekst ontbreekt | 2 |
| h10x-feest | Groningse spreektekst ontbreekt | 2 |
| h10x-stand | Groningse spreektekst ontbreekt | 1 |
| h11y-brief | Groningse spreektekst ontbreekt | 5 |
| h11y-jury | Groningse spreektekst ontbreekt | 7 |
| h11y-plan | Groningse spreektekst ontbreekt | 6 |
| h11y-proef | Groningse spreektekst ontbreekt | 4 |
| h12d-avond | Groningse spreektekst ontbreekt | 4 |
| h12d-joost | Groningse spreektekst ontbreekt | 4 |
| h12d-plattegrond | Groningse spreektekst ontbreekt | 6 |
| h12y-bewaking | Groningse spreektekst ontbreekt | 6 |
| h12y-omroep | Groningse spreektekst ontbreekt | 6 |
| h14-kanaal | Groningse spreektekst ontbreekt | 9 |
| h14-terapel | Groningse spreektekst ontbreekt | 11 |
| h1x-bakkie | Groningse spreektekst ontbreekt | 7 |
| h1x-flat | Groningse spreektekst ontbreekt | 4 |
| h2x-duif | Groningse spreektekst ontbreekt | 5 |
| h2x-loket | Groningse spreektekst ontbreekt | 2 |
| h2x-stempel | Groningse spreektekst ontbreekt | 2 |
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
| h4x-bel | Groningse spreektekst ontbreekt | 5 |
| h4x-dijk | Groningse spreektekst ontbreekt | 6 |
| h4x-melken | Groningse spreektekst ontbreekt | 6 |
| h4y-eieren | Groningse spreektekst ontbreekt | 6 |
| h4y-markt | Groningse spreektekst ontbreekt | 2 |
| h5-loonwerker | Groningse spreektekst ontbreekt | 8 |
| h5-oogstfeest | Groningse spreektekst ontbreekt | 9 |
| h5-weer | Groningse spreektekst ontbreekt | 11 |
| h5-ypie | Groningse spreektekst ontbreekt | 10 |
| h5d-hooi | Groningse spreektekst ontbreekt | 11 |
| h5d-joost | Groningse spreektekst ontbreekt | 8 |
| h5d-melken | Groningse spreektekst ontbreekt | 11 |
| h5d-sleutel | Groningse spreektekst ontbreekt | 5 |
| h6-cafe | Groningse spreektekst ontbreekt | 10 |
| h6-scheids | Groningse spreektekst ontbreekt | 10 |
| h6d-handschoen | Groningse spreektekst ontbreekt | 7 |
| h6d-hilbrand | Groningse spreektekst ontbreekt | 2 |
| h6d-invaller | Groningse spreektekst ontbreekt | 14 |
| h6d-tactiek | Groningse spreektekst ontbreekt | 12 |
| h6x-bekerduel | Groningse spreektekst ontbreekt | 6 |
| h6x-folders | Groningse spreektekst ontbreekt | 9 |
| h6x-kantine | Groningse spreektekst ontbreekt | 8 |
| h6x-oefenduel | Groningse spreektekst ontbreekt | 5 |
| h6x-training | Groningse spreektekst ontbreekt | 9 |
| h7-toren | Groningse spreektekst ontbreekt | 9 |
| h7x-dienstrooster | Groningse spreektekst ontbreekt | 7 |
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

Alle 604 regels staan met bron, spreker, stem en beoogde bestandsnaam in `TTS-OPNAMELIJST-735.jsonl` (status `stemkeuze` of `spreektekst`); die kunnen pas in de wachtrij als de stem of de spreektekst er is.

## 3. Technische laadhint (aparte beslissing)

De nieuwe laadhint `"De weg hier wordt nog geladen. Even wachten…"` staat bewust **niet** in de wachtrij: `scripts/voicelines_collect.mjs` zet hem in `TECH_HINTS` (een technische melding, geen stem). Het issue #735 noemt hier 2 clips (Tammo/Anita) voor. Wil de eigenaar die toch, dan is dat een aparte opname en een uitzondering in `TECH_HINTS`; deze lijst telt hem niet mee. (TECH_HINTS bevestigd in de bron.)

## 4. Wat de eigenaar daarna doet

1. `node scripts/tts_opnameronde.mjs --budget 2.5` (vraagt niets en leest geen sleutel; de TTS-module leest de eigenaar-sleutel zelf).
2. `node scripts/build_story_data.mjs` zet de opgenomen regels op voiced (de wrapper doet dit al).
3. `node scripts/voice_coverage.mjs --quiet` moet daarna zonder ontbrekende regels blijven.
4. Deze lijst verversen met `node scripts/tts_opnamelijst.mjs` en het issue #735 bijwerken met de nieuwe stand.

## 5. Verschil met #735

Het issue telt 670 regels/671 clips (67 klaar + 604 wachtend, plus de laadhint van 2 clips). De huidige bronnen geven 1363 regels/clips: 759 klaar + 604 wachtend. Dat verschil komt doordat `script.json`, `gronings_spoken.json` en de opnames sinds 6-11 zijn bijgewerkt; deze lijst volgt de code, niet het issue.
