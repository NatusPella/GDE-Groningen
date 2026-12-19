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

## Aanvulling 19-12 (v076-sport, reviewer-panelprincipe: drie leesrondes, meerderheid)

16. **Zijverhalen blijven zonder stem** (#1621). Het databestand zei dat al, de vijftien teksten zijn kort en veranderen met elk nieuw zijverhaal; een TTS-ronde per zijverhaal is de kosten niet waard. Mocht de eigenaar later stem willen, dan gaat dat via een TTS-lijst, niet via dit besluit.
17. **Elk zijverhaal heeft een omkering, een hart, een ding en een bericht** (docs/ZIJVERHAAL-SJABLOON.md). Het ding is een aandenken in de verzameling, nooit geld: de geldkromme verandert niet.
18. **Een frase per streek** (#1641): elke streek heeft één korte, verzonnen groetfrase in algemeen Nederlands met een streekwoord dat de speler kan raden; geen Gronings dialect in de frase, want Gronings alleen met zorg. "Grunn" blijft de naam van de stad, nooit "de Grunn". Zie game/js/streekfrasen.js.
19. **Bankjesboek** (#1641): een bankje is een rustplek met een kort, verzonnen gastenboekje; elke zitting levert één regel van een anonieme voorbijganger (geen echte namen, geen leed). Zie game/js/bankjesboek.js.
20. **Het Loket (M03) houdt zijn leges van 150 euro** (#1615, audit-fun 20): het verhaal leunt erop (Tessa legt de rest bij) en de geldkromme blijft gelijk. Wat de speler ervoor terugkrijgt wordt nu gezegd: het werkbewijs en de brommer in de winkel (nasleep in missions_nieuw.js).
21. **Stilte in gesprekken** (#1658): een scène van acht of meer beurten krijgt één `{pause=0.6}` (0,9 s bij een emotioneel slot) na de beste grap of de scherpste zin, alleen op [NIEUW]-regels zodat opnames niet stil vallen. Een stilte van 1,0 s of meer kan shots laten verschuiven; M30.1 staat daarom op 0,8 s.

## Aanvulling 19-12 (v077-s-verhaal; eigenaar, via de coördinator)

22. **Sticker en flyer (#1691):** de sticker FCG en de flyer Vera hebben verzonnen namen (DNL en Marit); geen echte club of artiest. Staat al in `streetclutter.js`, bewaakt door `besluiten_tekst_13_12_test`.
23. **Kapitein Klaas woont in Zoutkamp (#1698):** zijn woonboot ligt in de haven van Zoutkamp; de Noorderhaven in Stad blijft een plek waar hij vaak komt. Dossier (`characterdossiers_story.js`), script en dit besluit volgen elkaar; Oma blijft aan de Noorderhaven (besluit 6).
24. **Bijbaan, niet klus (#1674, #1657):** in speltekst heet het overal "bijbaan"; "klus" wordt afgekeurd in `text_audit`, met een allowlist met reden voor woorden als "klusjesman" en "klusbus" (iets anders) en voor namen in code.

## Aanvulling 19-12 (v077-v-slot, reviewer-panelprincipe: drie onafhankelijke beoordelaars, meerderheid)

25. **De laatste regels van het slot blijven** (#1387). De stille scène F5 eindigt zoals hij was: "Dus." / "Dat duurde vijf jaar." / "Zijn we nu een stel?" / "Een stel met een wagen. Dat is een zaak." / "Kon minder." / "Kon veel minder." Het panel koos dit met twee tegen één (de andere stem wilde de vraag over het stel schrappen; een einde zonder woorden kreeg geen stem): het vaste compliment landt als liefdesverklaring en de zaak en de liefde vallen samen. Wat de beoordelaars eensgezind vroegen, is regie, geen tekst: een korte stilte na "Dus." (`{pause=0.6}`, alleen op die [NIEUW]-regel), een totaal van de kade voordat er iets gezegd wordt, en na het laatste woord blijft het beeld ruim drie seconden stil (`tail` in `cutscenes_akte5.js`).
26. **Het slotfeest: wie hielp komt terug** (#1387). Na de uitslag van het Ontzet en de standplaats volgen twee korte feestscènes op de Grote Markt (M26.19 met Edzo en Geesje, M26.20 met Tinus en Bert), elk met hoogstens drie sprekers en alleen personages die de speler al kent. Wie geen eigen scène heeft, staat in de laatste regels van Rikus (E3). Geen nieuwe namen, geen geld.
27. **Het eerste uur** (#1368): soep bij Beppe (N3) en de polder rond haar huis (h1x-verken) staan direct na M01, zodat de eerste verkenning buiten de stad in het eerste uur valt. Een oude save telt een gedane stap als gedaan; niets anders verschuift.
