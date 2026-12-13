# golf7-wens-2: stand per issue

Branch golf7-wens-2 (op integratie-0.73). Niets in beeld of in Electron gezien. Gerichte node-tests, geen volledige suite.

| Issue | Status | Commit | Test | Niet gezien |
|---|---|---|---|---|
| #1657 Taal dicht | gedeeltelijk | 2998a9666 | scripts/jn_tokens_test.mjs, naam_minder_beweging_test.mjs | J/N-tokens in uitslag, handel, doel en konvooi en Minder beweging gedaan; de rest is al door p31 of eerder gedaan (J/N-vragen gebruiken {J}/{N}). Open: bijbaan of klus (eigenaar, https://github.com/NatusPella/GDE-Groningen/issues/1674). Taalfouten, jargon en woordbudget niet apart gemeten: text_audit staat groen. Niet in beeld. |
| #1666 Golf met een hand erin | gedeeltelijk | ca02546ee | scripts/golfslag_test.mjs (27), golfphysics_test, pitchputt_run_test | Wind per hole en ingekorte putlijn zitten in het spel; hoog en laag en raakfout zijn pure functies zonder toets of bord. Rest in https://github.com/NatusPella/GDE-Groningen/issues/1673. Niet gespeeld. |
| #987 Opening en eerste missies | al gebouwd | 04e08e365, 3c70278a9 (branch game-bugs-repo-check) | verhaal_onthulling_test | wacht-beeld: gehoor en beeld; p03 bepaalt de scene-opbouw. Eén lijn zonder stem staat in voice_coverage (TTS-ronde #735). |
| #989 Uitleg met iconen | al gebouwd op één punt na | golf2-p14 en eerder | uitleg_test, regelwidget_test, jobregels_test | Open: Wanted-niveaus als icoon (https://github.com/NatusPella/GDE-Groningen/issues/1675). Beeld ontbreekt. |
| #992 Designsysteem v3 galerij | al gebouwd | op main | ds_tokens_test | wacht-beeld: galerij in beide standen fotograferen. |
| #993 HUD-proef | al gebouwd | op main | hud_kleuren_test, ds3_schermen_test | wacht-beeld en oordeel eigenaar. |
| #999 v2-schermen naar zeefdruk | al gebouwd | b4d86e969, 4a1e2d03f, beeldscenes 13a1c72dc | ds3_schermen_test (131) | Beeldronde nodig. |
| #1037 Vaarroutelijn | al gebouwd | d956d4813, 58f5d9072 | vaarroute_woonboot_test | Beeld (veerpont met lijn). |
| #1038 Luchtroute | al gebouwd | f7d1e16e8, c7b6f9b8d | airline-tests | wacht-beeld. |
| #1081 Eindkaart met impact | al gebouwd | 09bd764bc e.a. | endcardimpact_test | Timing en geluid op gehoor, beeld. |
| #1117 Voetbalvelden en clubs | al gebouwd | ffda046e5, 24639998c, 3e8364372 | voetbalparken_test | Beeld van rit en landing (scenes voetbal-euroborg-*). |
| #1132 Verhaal WP9 beeld en verhaaltest | wacht op | - | - | Vraagt Electron (--story-test) en beeldrun; niet te doen zonder. |
