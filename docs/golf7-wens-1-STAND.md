# Stand golf7-wens-1

Branch golf7-wens-1 (vanaf integratie-0.73). Geen Electron, geen beeld, geen meting gedraaid: alles hieronder is alleen met gewone node getoetst.

| Issue | Status | Commit | Test | Niet gezien |
| --- | --- | --- | --- | --- |
| #1640 Fotomodus | gedeeltelijk: sluitergeluid, vaste fotomap zonder bewaarvenster plus Map openen, B zet de balk weg | f833f8e88 | scripts/fotomodus_test.mjs (61), scripts/fotomap_test.mjs (6) | geluid, de map in Afbeeldingen, de balk; harde pauze zit in golf3-p30 (nog niet in deze basis). Rest: #1678 |
| #1622 Taxi en bezorgen | gedeeltelijk: rapportcijfer en Soepel-teller | 6bccbc1b8 | scripts/sidejobfeel_test.mjs (15) | de melding na een dienst. Rest: #1676. sidejobcontext_test faalt al op de basis (regex startJob met takeover) |
| #1625 Inbreken | gedeeltelijk: schone klus betaalt de helft meer; statistieken staan in STAT_DEFAULTS (getest) | zie git log | scripts/inbraak_test.mjs | de melding in beeld. Rest: #1677 |
| #1642 Reputatie | gedeeltelijk: de winkelier groet naar je naam en bezoeken | zie git log | scripts/reputation_test.mjs (110) | de melding in een winkel. Rest: #1679 |
| #1304 PR-regel beelden | al gebouwd (0a9da328f) | | scripts/pr_beelden_test.mjs | workflow nog niet in Actions gedraaid |
| #1508 Einde inspreken | al gebouwd (0976a8419, e0b60a8c4) | | voice_coverage | |
| #1577 Vracht spraak en haakje | al gebouwd (020937b3b, 2a64a65ae, a4f5840fa) | | | opnemen wacht op coordinator |
| #1286 Bijbanen game feel | al gebouwd; hertest in beeld blijft | | sidejobfeel_test, sidejobbeats_test | dienstkaart in beeld |
| #1172 Trailer ontdek | wacht op beeld (Electron-opname) | | | alles |
| #1173 Benchmark in beeld | wacht op beeld en meting | | | alles |
| #1594 v8CacheOptions | wacht op meting | | | alles |
| #116 Playtest | geen bouwwerk | | | |

Samen spelen: alle vier de gebouwde delen zijn per speler en lokaal; niets over het net.
