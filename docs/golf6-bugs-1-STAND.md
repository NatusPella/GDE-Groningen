# Stand golf6-bugs-1 (13-12)

Branch golf6-bugs-1 vanaf integratie-0.73. Alleen Node, geen Electron, niets in beeld of geluid bekeken.

| Issue | Status | Commit | Test | Niet bekeken |
|---|---|---|---|---|
| #1582 racers | al opgelost | 21a454d89 (in integratie-0.73, golf2-p22a) | scripts/coop/racers_gast_tcp_test.mjs 11/11 (opnieuw gedraaid) | echt venster |
| #1559 host-only restanten verhaal | al opgelost voor opening (golf1-p04), scene starten/overslaan (golf1-p03), kermis (7f1db662d), racers, fierljep, koe, skutsje, heli (golf2-p22a/b, 4e83a6e26); wacht op voor punt 3 (tekst "van: wereld") en 4 (bruggen, overgangsscenes) | zie links | gast_verhaal_test, duelgast_test | tweede instantie |
| #1643 register en docs gelijk | deels gerepareerd (B15: COOP-HOSTONLY-AUDIT.md noemde acht onderdelen nog "nee"); rest wacht op | 2c081be31 | scripts/coop/doc_register_gelijk_test.mjs (faalt op het oude document) | B12 en K10: welke kant klopt, twee vensters; K2, K9, COOP-GAST voetbal niet nagelopen |
| #1608 gast start even makkelijk | wacht op | | | B4/B5 (busy en sterren van de host blokkeren een gast) is code-afgeleid; de fix wijzigt de politie-uitkomst in coopmissie_test, coopcheck434_test, eerste_uren_gast_test en vraagt een eigenaarsbesluit (gelijkspel, M06 met computerfiguur) |
| #1565 host-only missiestappen en voertuigrollen | wacht op | | | politieauto en bootstap voor gasten vragen voertuigfysica per gast en een echt venster |
| #1602 auditpunten 9 tot 25 | wacht op | | | punten 11, 12, 13, 14, 15, 22 tot 25: 14 en 24 raken constitution 10 (eigenaar); CSP afdwingen vraagt een schone console in Electron |
| #1534 hangs | wacht op | | hitchlog_test (bestaand) | de grootste hang (gras, straatdetail, voetgangerssites) is verholpen in epic-perf; eindmeting in Electron op een echte rit ontbreekt |
| #1299 Fable-restlijst | wacht op | | | punten 1, 3, 4 (beeld, verhaaltest), 11, 12 (#1016, #1292), 13 (#1298), 14 (#1287) |
| #1040 heappiek | wacht op | | lrucache, memwatch, heapmap, tilebudget (bestaand) | heapmeting op een rit van 10 minuten in Electron |
| #1668 hertest | wacht op | | | vraagt een speelronde met een mens of de spelbot per klacht |
