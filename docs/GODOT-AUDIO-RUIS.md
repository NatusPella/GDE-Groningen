# Ruis en schade in de opnames (Godot-versie en JS-spel)

Stand 28-12. Alles is gemeten met een script en in beeld nagekeken op een steekproef (golfvorm en spectrogram).
**Niets is beluisterd.** Een melding betekent "nakijken", geen zekerheid.

Godot leest de opnames direct uit `game/audio` (geen import of hercodering; alleen `package.sh` met
`GDE_AUDIO_SMALL=1` hercodeert). Een herstelde clip geldt dus voor beide spellen.

## Aantallen

15769 opnames onderzocht (stemmen, radio, tv, effecten, omgeving, muziek). 2712 zijn bewerkt.
Een clip kan meer dan een melding hebben.

| Melding | Betekenis | Voor | Na |
|---|---|---:|---:|
| staartruis | ruis na de laatste klank (#1434) | 1482 | 20 |
| hard-einde | stopt zonder uitdoving | 831 | 6 |
| blips | reeks korte stootjes rond of tussen de woorden | 447 | 27 |
| ruisknal | hard blok ruis na de woorden | 133 | 1 |
| stoot | losse tik of stoot aan het eind | 104 | 0 |
| brabbel | verdacht traag (minder dan 5,5 letters per seconde) | 34 | 22 |
| dc | gelijkspanning | 4 | 0 |
| ruisvloer | hoorbare ruis tussen de woorden | 4 | 1 |
| clipping | overstuurd | 1 | 1 |
| **clips met een melding** | | **2739** | **74** |

## Oorzaken

- De staartreparatie van #1434 (docs/TTS-RUIS-29-11.md) is niet op latere TTS-rondes toegepast. Dit was het grootste deel.
- 59 eerder herstelde clips waren op main teruggevallen op de oude versie. Ze zijn teruggezet uit commit 7df0e4366.
- Nieuwe TTS-fouten: blokken ruis na de tekst en reeksen stootjes.
- Afspeelketen: de Godot-master had geen begrenzer (toegevoegd, -0,5 dB). De synthetische branding en het riet
  ruisten te veel en de doorlopende synthlagen tikten bij de lusnaad (beide aangepast in `Synth.cs`). Geen schade door
  import of herbemonstering. De radio-afstemruis is bedoeld. Niet aangepast: de motorgenerator heeft een buffer van
  0,1 s en kan bij een hapering leeglopen.

## Bewerking

- `scripts/audio_repair.mjs` (met ffmpeg): ruisblok afsnijden, stootjes wegknippen of dempen, gelijkspanning
  verwijderen, staart repareren, luidheid herstellen, duur in de manifests bijwerken. Een knip die een geluid van
  250 ms of langer zou meenemen, of meer dan 18 letters per seconde overlaat, wordt geweigerd.
- Originelen staan in de git-historie.
- SoundCraft is bekeken en niet gebruikt: het exporteert alleen wav, aiff en flac, heeft geen spectrale ruisonderdrukker
  en de schade bestaat uit stukken die je moet uitknippen; een gate kan woordeinden afkappen.

## Godot-stemmen (30-12)

265 nieuwe opnamen (vooral `voicelines/lines/godot/`) zijn met `audio_repair.mjs` hersteld: 238 staarten en 51 reeksen stootjes (een clip kan beide hebben), in twee rondes. Niets opnieuw ingesproken, niets als vals alarm aangenomen. Daarna is de basislijn herschreven; alleen nieuwe regels. Niet beluisterd.

## Grenzen van de meting

- Geijkt op de clips van commit 80011b4fd (voor en na #1434): 108 van 110 slechte clips gemeld voor de reparatie.
- Losse tikken zijn niet als melding opgenomen: het waren vooral plofklanken.
- Een geknipte clip kan nog een stootje overhouden, en een knip kan een heel kort woord hebben geraakt. Luisteren blijft nodig.

## Opnieuw inspreken: 49 clips (gedaan op 28-12, akkoord eigenaar, ongeveer $0,02)

Met bewerken niet te redden. Nog **niet** opgenomen. 49 opnames, 1441 tekens, dezelfde stemmen en stijl.
Kosten geschat op ongeveer $0,05 (eerder kostten 896 clips $0,51), dus ruim onder de grens van $15.
De opdrachten staan in `scripts/tts_jobs_audio_ruis.json`.

1. Verwijder de genoemde bestanden (`tts_lines.py` slaat bestaande, actuele opnames over).
2. `python scripts/tts_lines.py --jobs scripts/tts_jobs_audio_ruis.json --dry-run`, daarna zonder `--dry-run` met `--budget 1`.
3. `node scripts/audio_repair.mjs` op de nieuwe bestanden, dan `node scripts/audio_quality.mjs --write-baseline`,
   `LIMIT` in `audio_quality_test.mjs` verlagen en `node scripts/voice_coverage.mjs --quiet`.

| Bestand (onder game/audio) | Spreker | Tekst | Melding |
|---|---|---|---|
| `voicelines/banter/h7-pass-hardop_1_a_c8972c.mp3` | Anita | Dat was de wind. | brabbel |
| `voicelines/dayroutine/Anita_bac3866c.mp3` | Anita | Dit is een tekening. | blips |
| `voicelines/lines/Anita_f50e9b1a.mp3` | Anita | Hou je pet vast. | staartruis, blips |
| `voicelines/lines/anita/beppe_wij_zijn_37bfc15d.mp3` | Anita | Beppe, wij zijn... | blips, brabbel |
| `voicelines/lines/anita/dat_bedoelde_ik_ook_312ee50f.mp3` | Anita | Dat bedoelde ik ook. | blips |
| `voicelines/lines/anita/dat_is_geen_beer_e724c885.mp3` | Anita | Dat is geen beer. | brabbel |
| `voicelines/lines/anita/dat_is_veel_e8b75389.mp3` | Anita | Dat is veel. | blips |
| `voicelines/lines/anita/dat_lijkt_me_beperkt_5e621b80.mp3` | Anita | Dat lijkt me beperkt. | blips |
| `voicelines/lines/anita/dat_was_netjes_5bc36b2f.mp3` | Anita | Dat was netjes. | brabbel |
| `voicelines/lines/anita/de_brug_komt_eraan_en_ik_ook_dbc440f3.mp3` | Anita | De brug komt eraan, en ik ook. | brabbel |
| `voicelines/lines/anita/de_hoogwaterlijst_hangt_klaar_vo_ccbac4df.mp3` | Anita | De hoogwaterlijst hangt klaar voor het weekend. | staartruis, blips |
| `voicelines/lines/anita/de_scanner_gebruik_ik_nog_maar_z_e926dc90.mp3` | Anita | De scanner gebruik ik nog maar zelden. | blips |
| `voicelines/lines/anita/een_bouwtekening_lees_ik_als_een_c3557f3f.mp3` | Anita | Een bouwtekening lees ik als een krant. | blips |
| `voicelines/lines/anita/een_bult_rustig_7a7a29ac.mp3` | Anita | Een bult. Rustig. | brabbel |
| `voicelines/lines/anita/een_eierbal_voor_zijn_oma_d6b4453e.mp3` | Anita | Een eierbal. Voor zijn oma. | brabbel |
| `voicelines/lines/anita/en_de_afzender_is_ea75d3a2.mp3` | Anita | En de afzender is... | brabbel |
| `voicelines/lines/anita/er_is_nog_genoeg_48c1346b.mp3` | Anita | Er is nog genoeg. | brabbel |
| `voicelines/lines/anita/het_bod_viel_tegen_a34073c6.mp3` | Anita | …Het bod viel tegen. | brabbel |
| `voicelines/lines/anita/het_is_dinsdag_a7479158.mp3` | Anita | Het is dinsdag. | brabbel |
| `voicelines/lines/anita/het_touw_trekt_harder_dan_ik_ver_4e3f2b8e.mp3` | Anita | Het touw trekt harder dan ik verwachtte. | blips |
| `voicelines/lines/anita/het_water_in_mijn_neus_was_een_v_4b5b297c.mp3` | Anita | Het water in mijn neus was een verrassing. | staartruis, blips |
| `voicelines/lines/anita/ik_ben_nerveus_bf9372ca.mp3` | Anita | Ik ben nerveus. | blips |
| `voicelines/lines/anita/ik_heb_vandaag_al_drie_keer_gevr_783e18da.mp3` | Anita | Ik heb vandaag al drie keer gevraagd of het mag. | blips |
| `voicelines/lines/anita/ik_hou_de_wieken_liever_op_afsta_b88d9954.mp3` | Anita | Ik hou de wieken liever op afstand. | blips |
| `voicelines/lines/anita/ik_lees_de_vrachtbrief_als_een_g_67573a51.mp3` | Anita | Ik lees de vrachtbrief als een goed boek. | blips |
| `voicelines/lines/anita/je_zei_net_iets_dd310473.mp3` | Anita | Je zei net iets. | brabbel |
| `voicelines/lines/anita/jelle_je_zou_niet_meedoen_edc0ca58.mp3` | Anita | Jelle. Je zou niet meedoen. | blips |
| `voicelines/lines/anita/kijk_naar_de_sterren_d9445389.mp3` | Anita | Kijk naar de sterren. | blips |
| `voicelines/lines/anita/mijn_koplampen_vertellen_mij_waa_d5f66049.mp3` | Anita | Mijn koplampen vertellen mij waar de bocht komt. | blips |
| `voicelines/lines/anita/mijn_partner_wijst_steeds_naar_e_ca171b62.mp3` | Anita | Mijn partner wijst steeds naar een plek waar ik niet sta. | blips |
| `voicelines/lines/anita/mijn_skateboard_heeft_meer_schra_481c3239.mp3` | Anita | Mijn skateboard heeft meer schrammen dan ik, en ik heb er veel. | blips |
| `voicelines/lines/anita/mijn_zwembroek_zit_niet_zoals_op_4afcd422.mp3` | Anita | Mijn zwembroek zit niet zoals op het plaatje. | blips |
| `voicelines/lines/anita/nou_zien_ze_ons_we_l_8692ca21.mp3` | Anita | Nou zien ze ons wél. | brabbel |
| `voicelines/lines/anita/veel_vertraging_heb_ik_zien_kome_3e8d6266.mp3` | Anita | Veel vertraging heb ik zien komen en gaan. | blips |
| `voicelines/lines/anita/wat_staat_er_nu_ad7c9a45.mp3` | Anita | Wat staat er nu? | brabbel |
| `voicelines/lines/anita/welke_kant_draai_je_een_schroef__fe1181e6.mp3` | Anita | Welke kant draai je een schroef ook alweer los? | blips |
| `voicelines/lines/anita/wij_hebben_geen_laarzen_aan_b9bee11d.mp3` | Anita | Wij hebben geen laarzen aan. | blips |
| `voicelines/lines/beppe/en_tessa_eet_ze_genoeg_zo_n_slim_f9dea93f.mp3` | Beppe | En Tessa? Eet ze genoeg? Zo'n slim meisje vergeet dat soms. | ruisknal |
| `voicelines/lines/bubbles/f/waar_is_mijn_fiets_0abb9fdd.mp3` | ~f | Waar is mijn fiets? | brabbel |
| `voicelines/lines/bubbles/m/au_wat_dust_doe_917bf9e5.mp3` | ~m | Au! Wat dust doe? | brabbel |
| `voicelines/lines/durk/douwe_hij_is_los_2c22348f.mp3` | Durk | Douwe. Hij is los. | brabbel |
| `voicelines/lines/jelle_terpstra/dit_is_jelle_terpstra_de_bal_is__00b5ae48.mp3` | Jelle Terpstra | Dit is Jelle Terpstra. De bal is bij mij. En de Snackprijs is dus van Us Mem Snacks. | blips |
| `voicelines/lines/jelle_terpstra/helaas_drie_dagen_2bf426f8.mp3` | Jelle Terpstra | Helaas drie dagen. | brabbel |
| `voicelines/lines/jelle_terpstra/kijk_maar_naar_mijn_hekweach_gri_f0aada62.mp3` | Jelle Terpstra | Kijk maar naar mijn hekweach, Grinzer! | blips |
| `voicelines/lines/loketbediende/loket_b_is_nu_loket_a_e74726a9.mp3` | Loketbediende | Loket B is nu loket A. | brabbel |
| `voicelines/lines/tammo/dan_eerst_het_loket_586dc693.mp3` | Tammo | Dan eerst het Loket. | brabbel |
| `voicelines/lines/tammo/doe_bist_schier_48033102.mp3` | Tammo | Doe bist schier. | brabbel |
| `voicelines/lines/tammo/ik_rij_nooit_rap_c5c23bf6.mp3` | Tammo | Ik rij nooit rap. | brabbel |
| `voicelines/lines/tammo/zodra_de_dobber_schokt_ben_ik_kl_796adb47.mp3` | Tammo | Zodra de dobber schokt, ben ik klaar. | blips |

## Overige meldingen: 25 clips (beoordelen op gehoor)

| Bestand | Melding | Tekst |
|---|---|---|
| `scenario/padel_loop.mp3` | clipping |  |
| `voicelines/anita/kus.ogg` | ruisvloer |  |
| `voicelines/lines/Anita_5bf0bdb3.mp3` | hard-einde | Ik zeg het wel. Jij kijkt streng. |
| `voicelines/lines/anita/alles_is_groter_dan_een_duif_dui_0ada105a.mp3` | hard-einde | Alles is groter dan een duif, duivenkoning. |
| `voicelines/lines/anita/bij_mist_neem_ik_de_tijd_de_tijd_4c54a354.mp3` | staartruis | Bij mist neem ik de tijd, de tijd is er toch. |
| `voicelines/lines/anita/de_kleine_fout_in_mijn_schouder__5d230337.mp3` | staartruis | De kleine fout in mijn schouder is eruit gesleten. |
| `voicelines/lines/anita/de_noordwind_kent_mijn_route_inm_fad327a4.mp3` | staartruis | De noordwind kent mijn route inmiddels. |
| `voicelines/lines/anita/de_passagier_met_de_hoed_hield_z_345d9713.mp3` | staartruis | De passagier met de hoed hield zijn hoed, wij allebei onze koers. |
| `voicelines/lines/anita/doe_de_friteuse_aan_b9492f7c.mp3` | staartruis | Doe de friteuse aan. |
| `voicelines/lines/anita/door_wie_695a2fb4.mp3` | staartruis | Door wie? |
| `voicelines/lines/anita/een_goed_programma_loopt_als_een_3e51fa7c.mp3` | staartruis | Een goed programma loopt als een goed horloge. |
| `voicelines/lines/anita/een_lob_kan_ook_een_wapen_zijn_f1e86925.mp3` | staartruis | Een lob kan ook een wapen zijn. |
| `voicelines/lines/anita/elk_toestel_dat_ik_vloog_voelt_a_a5d85b2e.mp3` | staartruis | Elk toestel dat ik vloog, voelt als een oude vriend. |
| `voicelines/lines/anita/elke_botsauto_krijgt_om_het_kwar_5b8bae15.mp3` | hard-einde | Elke botsauto krijgt om het kwartier een nieuwe accu. |
| `voicelines/lines/anita/het_hout_kent_mijn_handen_mijn_h_b7882457.mp3` | staartruis | Het hout kent mijn handen, mijn handen kennen het hout. |
| `voicelines/lines/anita/het_voelt_als_een_bedrijf_ccbd8a0f.mp3` | staartruis | Het voelt als een bedrijf. |
| `voicelines/lines/anita/het_weer_slaat_nooit_om_het_is_z_95192a09.mp3` | hard-einde | Het weer slaat nooit om. Het is zomer. |
| `voicelines/lines/anita/hij_fluit_61a5969f.mp3` | staartruis | Hij fluit. |
| `voicelines/lines/anita/ik_loop_met_papieren_door_de_gan_74b3a10b.mp3` | staartruis | Ik loop met papieren door de gang zonder te laten vallen. |
| `voicelines/lines/anita/ik_vroeg_niks_542f0da0.mp3` | staartruis | Ik vroeg niks. |
| `voicelines/lines/anita/ik_was_bijna_een_fiets_kwijt_9945e842.mp3` | staartruis | Ik was bijna een fiets kwijt. |
| `voicelines/lines/anita/ik_zie_waar_hij_zit_zonder_mijn__47bb2376.mp3` | staartruis | Ik zie waar hij zit zonder mijn bril. |
| `voicelines/lines/anita/mijn_stem_draagt_en_ik_laat_hem__3a2a89b1.mp3` | hard-einde | Mijn stem draagt en ik laat hem rusten. |
| `voicelines/lines/anita/nee_tammo_e8635f2c.mp3` | staartruis | Nee, Tammo. |
| `voicelines/lines/anita/wierenga_mulder_22b40792.mp3` | hard-einde | Wierenga-Mulder. |

## Bewaking

`node scripts/audio_quality_test.mjs` herkent gemaakte testsignalen, meet elke nieuwe of gewijzigde opname
(vergeleken met `scripts/audio_quality_baseline.json`) en faalt als het aantal bekende meldingen boven 74 komt.
Volledige meting: `node scripts/audio_quality.mjs` (ongeveer 25 minuten).

## Meting 29-12 (#1434, #1677)

- Volledige ruismeting: 18230 clips, 25 meldingen. De 23 ingesproken clips daaronder (Tessa) zijn opnieuw opgenomen
  (`scripts/tts_jobs_stemmen_ruis.json`); over zijn `scenario/padel_loop.mp3` (overstuurd) en `voicelines/anita/kus.ogg`
  (ruisvloer). Een Tammo-regel die veel te zacht was (-33 LUFS) is ook opnieuw ingesproken.
- Luidheid van alle stemclips: 14 clips met een piek van 0 dB of hoger zijn teruggeregeld. Buiten -21 tot -15 LUFS
  blijven ruim 300 clips, voor zover nagekeken korte; die zijn niet aangepast.
- Niets hiervan is beluisterd.
