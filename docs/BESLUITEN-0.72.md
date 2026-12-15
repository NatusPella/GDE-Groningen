# Besluiten voor release 0.72.0

Een kort overzicht per kopje; elk besluit staat ook als comment op het issue. Regel: niets is alleen voor wie het spel opende, kicken is het enige hostrecht (ADR 0069, AGENTS.md). Andere pakketten voegen hun eigen kopje toe.

## Designsysteem en menuschermen (branch v072-s13-menus, pakket S13)

Genomen door de agent van pakket S13; de eigenaar kan elk besluit terugdraaien. Er is niets aan canon of constitution veranderd.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Wie pauzeert: geen nieuw netwerkveld | #997 | Bij Samen spelen pauzeert het menu de wereld niet (onder de klok staat "De wereld loopt door"); een gast die wegvalt zet het spel stil via `coophold.js`, en dat scherm noemt hem al. Een veld "pauzeert" in het netwerkbericht is dus niet nodig; het zou ook een hostrecht naar een gedeelde keuze tillen zonder dat iets het gebruikt. | Een nieuw veld `pauzeert` in snapshot of EXTRA-bericht (protocolwijziging, testbankstap, geen gebruik). |
| HUD-proef blijft bij de eigenaar | #993 | De proef (binnenstad overdag en schemer, Hogeland, vol en Rustig drukwerk, 1280x800, 1920x1080 en 4K) is een keuring van de eigenaar. Deze ronde zijn alleen de pauzemenu- en schermbeelden bekeken; de HUD-beelden in 4K en op het Hogeland zijn niet gemaakt. Het issue blijft open en wacht op de eigenaar; de hexwaarden blijven voorlopig. | De hexwaarden nu vastzetten zonder keuring. |
| Eigen identiteit per context: proefset blijft de proefset | #1004 | Golf en farming staan met `ctxidentiteit_test`; de overige 20 tot 30 contexten volgen pas na keuring van de proefset door de eigenaar. | De rest alvast bouwen. |
| Opruimen van de oude set wacht op het glas van `.gm` | #1006 | `ds_versies_test` staat op nul verwijzingen naar v1, v2 of v3 buiten de allowlist. De oude componentenset staat nog in vier bestanden (de galerij, de rolvariabelen van glas en de kopnotitie) omdat `.gm` in `menu.css` en `pausemenu.css` het glas nog gebruikt (ratel: glas 111). Eerst die schermen omzetten, dan de definities weghalen. | De definities nu weghalen (breekt het menu). |
| Beeldscenes zijn onderdeel van het werk | #1001, #998, #1174 | Een scène die op een oude opzet leunt telt als een fout in de beeldservice, niet als een bevinding in het spel: nepsessie met `tick` en `removing`, hub pas na naam en akkoord, telefoonkaart pas na de rij. De scenes zijn bijgewerkt in `scripts/beeld/scenes.json`. | De scenes laten zoals ze waren (de foutkaart bedekte het beeld). |
