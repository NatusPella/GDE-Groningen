# Canonbesluiten 13-12 (coördinator, namens de eigenaar: "beslis zelf")

Bron: Fable-verhaalaudit (audit-verhaal.md). Besluit per punt, met de reden.

1. **Kraak (M06) blijft op zijn plek** (stap 222, ruim uur 27). Terugzetten zou de stapvolgorde en dus bestaande saves, missievoorwaarden en tests raken vlak voor de release. De ongeveer 60 tot 90 regels die nog uitgaan van de oude volgorde (M05.3 "vannacht", N9, h12y, M15.5, overgangen, radio, appjes) worden herschreven; M05 kondigt de kraak niet meer als "vannacht" aan maar als een idee zonder datum.
2. **Tessa's jeugd:** erf bij Siddeburen, zomers bij Mem. De biecht in M22.4 wordt een verdieping, geen eerste onthulling; "steeds verhuisd" vervalt. Ze leerde melken op het erf van haar ouders, niet op Zeldenrust.
3. **Toeval:** Tammo at Oma's eierballen en Oma kocht eieren bij Hindrik blijven (dorpse toevalligheid, goed voor humor). Tessa molk bij Tammo's oudoom en Tessa logeerde naast Mem vervallen.
4. **Stien:** 70 en Veendam (naamkaart en script); dossier aanpassen, "Sietske Haarsma" weg.
5. **Anneke:** Siddeburen; Tante Aaltjes bieten gaan naar een ander erf.
6. **Klaas** is schipper in Zoutkamp; de kaarttekst past zich aan. **Oma** woont aan de Noorderhaven.
7. **Mem is Jelles oma**; de kaarttekst "zoon/moeder" wordt herschreven.
8. **Jelle is een eerlijke concurrent:** "Hij koopt door." blijft, het pand aan de Hereweg en "De standplaatsen en de molen hield hij." gaan eruit. Gevolg voor de bal: geen.
9. **Inzet finale:** de beste eierbal wint de bal-erkenning; de standplaats komt uit artikel zes van 1953 en staat los daarvan (M26.2 "Twee aparte dingen"). M25.3 wordt daarop aangepast.
10. **Wagen-twist:** "Tessa wil een wagen"; de Escapade wordt niet de wagen. De tekening TAM & TES in de opening mag blijven.
11. **Eindes:** F4 (met een betere bal, eerlijk), F5 en de gewone vrijdag blijven; F3, het bankje en de finalekaart-dubbeling met E2 gaan eruit of worden samengevoegd.
12. **"Grunn" voor de stad:** mag door Tammo en Rikus in dialoog; vertelstem, kaarten en Tessa houden de taalregel ("Grunn", nooit "de Grunn").
13. **Echte namen:** verzinnen. Loodswezen, Niemeyer-gebouw, UMCG en Euroborg als werkplek krijgen verzonnen namen; echte plaatsen en gebouwen als decor mogen blijven.
14. **Duiven en Tammo:** één regel uitleg.
15. **Sander Poelman:** krijgt een afloop (zijn veertig eierballen worden nooit geleverd), hij gaat er niet uit.

Uitvoering: golf3-p29. Alle gewijzigde speltekst op een TTS-lijst; opnames door de coördinator, pas als het budget het toelaat.

## Aanvulling 19-12 (eigenaar, via de coördinator)

16. **Sticker en flyer (#1691):** de sticker FCG en de flyer Vera hebben verzonnen namen (DNL en Marit); geen echte club of artiest. Staat al in `streetclutter.js`, bewaakt door `besluiten_tekst_13_12_test`.
17. **Kapitein Klaas woont in Zoutkamp (#1698):** zijn woonboot ligt in de haven van Zoutkamp; de Noorderhaven in Stad blijft een plek waar hij vaak komt. Dossier (`characterdossiers_story.js`), script en dit besluit volgen elkaar; Oma blijft aan de Noorderhaven (besluit 6).
18. **Bijbaan, niet klus (#1674, #1657):** in speltekst heet het overal "bijbaan"; "klus" wordt afgekeurd in `text_audit`, met een allowlist met reden voor woorden als "klusjesman" en "klusbus" (iets anders) en voor namen in code.
