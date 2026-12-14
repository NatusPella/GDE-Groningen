# Feedback-hercontrole golf 13: STAND (14-12-2026)

Branch `golf13-feedback` (vanaf integratie-0.73), taak: hercontrole van de gesloten hertest-issues en de niet-afgevinkte checklistpunten (#1668). Bron: `feedback-inventaris` (3667 punten) en `gh issue list --state closed --label hertest` (640 issues, meer dan de 366 uit #1668 omdat het label sindsdien is gegroeid).
De volledige tabel per issue staat in [golf13-feedback-TABEL.md](golf13-feedback-TABEL.md).

## GEDAAN

1. Tabel per hertest-issue (640): bewijs in git (commits die het nummer noemen), in tests (`scripts/*_test.mjs` met het nummer), in de changelog en of de laatste comment zegt dat het nog niet in beeld is bekeken.
   - 564 aanwezig met code en test of changelog; 55 alleen een commit (geen test, geen changelog); 1 alleen de changelog; 20 zonder nummer in commit, test of changelog.
   - Van die 20 heb ik de sluitcomment van allemaal gelezen: 18 zijn opgelost of niet te reproduceren, met bewijs in de comment (commit of test van een ander nummer, vooral de #463-ronde: #541 camera_mobiel_test, #542 hud_layout_test, #538 vliegschool_stand_test, #536 busui_test, #535 bus_hobbel_test, #534 viewdist_test). #451 is besloten niet te bouwen (tekst- en voicechat: voorwaarde "makkelijk en gratis" niet gehaald) en #551 is een ontwerpkeuze (speedboot in het verkeer). #533 (onzichtbare muren en de sluis) staat gesloten terwijl de laatste comment zegt "niet bekeken" en "issue blijft open": dat is de enige echte kandidaat voor heropenen en heeft nu het label wacht-beeld.
2. Label `wacht-beeld` gezet op 240 gesloten hertest-issues waar de laatste comment letterlijk "nog niet bekeken" of "wacht op beeld" zegt en er commit of test is (geen sluiting of heropening). Lijst: zie de kolom "Wacht beeld" in de tabel.
3. Checklistpunten (319 niet afgevinkt in gesloten issues, 295 na aftrek van punten die naar gesloten subissues wijzen): 26 punten verwijzen naar subissues (24 daarvan gesloten); de rest is vooral #434 tot en met #438 (131 punten, playtest 23-10) en #985 (52 punten, UX-audit). Steekproef: van #985 zijn 1323, 1324, 1337, 1342, 1344, 1348 aantoonbaar in de code opgelost (settings.js `KEEP_ON_RESET`, hud_panel.js leest de gebonden toets, spullen.js tellers, geen "Enter (of E)" meer); van #434 tot en met #438 is 0530 (scenerest.js meldt dubbele regels niet opnieuw) en 0623 (cooproles.js is in gebruik) opgelost. De punten zijn dus vooral onaangevinkt, niet onopgelost.
4. Echt ontbrekend en nu gebouwd (3 kleine fixes, test `scripts/feedback_hercontrole_test.mjs`, 6 controles):
   - ADR-index (#703): ADR 0053 en 0066 stonden niet in `.specs-fire/standards/adr/README.md`.
   - Solo-sessie-audit (#701): `docs/SOLO-SESSIE-AUDIT.md` is een momentopname van vóór `coopsolo.js`; nu in `docs/archief/2026-11/` met archiefkop en uit de index van `docs/README.md`.
   - COOP-TESTBANK (#701): noemde twee testbestanden (`coopbestuurflow_test.mjs`, `coopregressie_test.mjs`) die niet meer bestaan.
5. Nederlandse changelogregel onder [Unreleased]; Samen spelen: geen spelgedrag geraakt, dus voor gast en host gelijk.

## BEZIG

Niets.

## VOLGENDE STAPPEN

1. #533 (gesloten, maar de plekken bij het loket Middenstad-Oost en de sluis zijn nooit bekeken): in beeld controleren en dan sluiten of heropenen; dat besluit de coördinator.
2. De 55 issues die alleen een commit hebben (zie tabel, status "zwak") een bronscan of pure test geven of het bewijs in een comment zetten.
3. De 295 checklistpunten per punt controleren, te beginnen bij #985 (52) en #434 tot en met #438 (131): per punt een code- of testverwijzing, of een eigen issue. Daarna de vakjes afvinken (coördinator).
4. Alleen-beeld-controle: de 240 `wacht-beeld`-issues in een speelronde (mens of spelbot) bekijken; groeperen op de twintig meest herhaalde klachten (voorstel in #1668).
5. `scripts/gronings_spoken.json` heeft nog twee wezenvermeldingen met winterregels (#467: "Van de winter ook niet", "in de winter wel terug"); de regels zelf zijn uit de audiobank. Verwijderen kan als `dialect_woorden_test` en `dialect_check` dan groen blijven (niet gedraaid).
6. Ontwerpkeuzes die als gesloten staan maar niet zijn gebouwd: #551 (speedboot in het AI-verkeer), #451 (tekst- en voicechat).
7. `scripts/docs_index_test.mjs` faalt op vijf golf12-STAND-docs die nog niet in `docs/README.md` staan (golf12-samen-a, golf12-samen-b, golf12-techniek, golf12-toestand, golf12-vaarbugs): niet van deze branch; de coördinator voegt ze toe bij het mergen. Dit hercontrole-STAND en de TABEL zijn ook nieuw en horen in dezelfde index.
8. #1668 houdt de rest: eerst de 319 punten sorteren, dan per klacht een speelronde.

## BESLUITEN EN VALKUILEN

- Een issue heet hier "aanwezig" als een commit, test of changelogregel het nummer noemt. Dat bewijst niet dat het spel het goed doet: veel fixes noemen het nummer van een sluitende ronde (#463) in plaats van het eigen nummer, en een nummer in een testbestand kan een verwijzing zijn en geen dekking.
- De heuristiek voor wacht-beeld kijkt alleen naar de laatste comment. Een issue zonder die zin kan toch nog op beeld wachten.
- `gh issue edit` is alleen gebruikt voor het label; geen issue gesloten of heropend.
- Het scratchpad is gedeeld met andere agents: eigen bestanden staan in een eigen submap. Een `cat > bestand` zonder invoer blokkeert de shell.
- De Edit-tool weigert andere worktrees; alle aanpassingen zijn met node-scripts gedaan.

## Wat niet in beeld gezien is

Alles. Geen spel, geen Electron, geen beeld. Alleen `git log`, bronscans en de comments van de issues. Alleen de test `feedback_hercontrole_test` en `docs_index_test` zijn gedraaid (de tweede faalt op de vijf golf12-docs, zie hierboven).
