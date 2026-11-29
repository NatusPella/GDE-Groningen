# Bugtriage 29-11, groep mensen

Branch `triage-mensen-29-11` (vanaf origin/main 8e7410701, niet gepusht). Alleen Node-tests gedraaid; machine zeer belast, dus geen Electron of headless Chrome gestart en niets in beeld gezien of beluisterd. Geen codewijzigingen: geen van de negen issues kon zonder beeld of gehoor worden afgerond.

| Issue | Onderwerp | Uitkomst | Bewijs (groen op origin/main) | Open / voorgestelde aanpak |
|---|---|---|---|---|
| #1403 | Objecten in handen | open (hertest) | handheld_test 348, animstate_test 277, handobjects_audit_test 1262 controles (526 gevallen, slechtste palm 4,7 cm) | Beeld in Electron: kleding, haar en jas over de handen; fiets- en autobestuurders; voetbal, schep, hark, paraplu |
| #1350 | Ragdoll en IK | open (hertest) | ragdoll_modular_test 4953 controles, 0 fouten | Overrijden door een auto, handen aan stuur en wapen, voet op helling, ragdoll bij Samen spelen: alleen in beeld |
| #1349 | Nieuwe animaties en voertuigfouten | gedeeltelijk gerepareerd | shaderview_test, quadstuur_test, vehicle_zfight_test (24 voertuigen), indicator_geometry_test ok | Open: bus-reiziger in hurkhouding, quad-berijder te rechtop, handen net boven de grepen, tweewieler-knipperlichten draaien niet mee; alles beeldwerk |
| #1198 | Spraakbubbels | gerepareerd, wacht op beeld | overlap_fixes_test 73/73, hud_layout_issues_test 80 | Spreker op dijk of in kuil in beeld; hertest blijft |
| #958 | Uit het water klimmen door de kade | opgelost-bewezen | zwemklim_test 22 controles ok; eerder zwemklim_wereld_audit: 2999 zwempunten, 0 slechte plekken | 915 punten hebben geen klimplek binnen 1,3 m (geen bug, wel mogelijk vervolg) |
| #1084 | Audio-glitches | open (hertest) | audio_mix_test 513, audio_ketenaudit_test 0 fouten van 46, aircraft_sfx_test 0 van 156 | Luisteren: limiter-pompen, lusklikken in scenariomuziek en G-Music |
| #1021 | Ruisgeluid bij Nikky | open (hertest) | audio_ruisbronnen_test 32/32; scripts/audio/ruis_test.mjs haalde de time-out van 250 s op de belaste machine (eerder 4342 groen) | Bron bij Nikky onbewezen zonder luisteren of Nikky's diagnoseblok |
| #1076 | Nepinterieurs in ramen | open (hertest) | interiorglass_test, staticbatch_normals_test ok | Eerstepersoonsafstanden 40 tot 140 m en moiré in etalageruiten in beeld |
| #917 | Z-fighting op gebouwen | open | building_nudge_test 6/6, farlod_hide_test 9, vehicle_zfight_test 24, wereldkleur_test 61 ok | Spoor voor losse plekjes; alleen met een playtest; zfight_audit over provinciale kits uitbreiden |

Raakvlakken met lopende agents: #1349 (voertuigen) en #1076 (wereldbeeld) vallen onder qa-wereld en qa-ui; niets aangeraakt.
Samen spelen: geen wijziging, dus geen changelogregel.
