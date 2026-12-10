# Romantiek: tempo en inventaris (29-11)

Melding van de eigenaar: "Je kunt ook iets te vroeg kusjes geven tussen Tammo & Tessa." Dit blad zegt waar romantiek tussen de twee hoofdpersonen voorkomt, wanneer het mag en hoe het verhaal dat tempo wil. De data staat in `game/js/romancepace.js` (tabel `ROMANCE_MOMENTS`, elk moment met `vanafStap`); `scripts/romance_pace_test.mjs` houdt de tabel tegen de echte stappenlijst (`storyarc_nieuw.js`).

## Het tempo volgens de bijbel

- Bijbel `01-verhaal-en-personages.md` §5: ze beginnen als beste vrienden die plagen; stiekem meer, anderen zien het al; geen bekentenis vóór het slot, hooguit een bijna; elk signaal subtiel en tweezijdig.
- Overzicht `nieuw/00-OVERZICHT.md` (kus-timing, herzien 29-11): M16 is een bijna, de breuk M20, de knuffel M22 (verontschuldiging), de eerste echte kus en een stel pas na het slot (M26, H16).
- Afspraak voor deze tabel: vriendschappelijke gebaren altijd; een romantische flirt vanaf M13; M16 is een bijna (geen kus); de echte kus (ook de vrije, toets K) pas als M26 (het Ontzet) gespeeld is; hand vasthouden en dansen pas na M26.

## Inventaris: wat bestond en wanneer

| Moment | Waar | Stand vóór | Wat gebeurt er | Oordeel |
|---|---|---|---|---|
| Vrij kusje (toets K) | `player.js tryKiss`, `prompts.js`, `pausemenu.js` | alleen na M26 (`story.js kissUnlockedNow`: M26 gespeeld en elke eerdere missie door; was M16 tot het besluit van 29-11) | hart boven het paar, +25 gezondheid, teller "Kusjes" | poort klopte, maar stond los van de bijbel en had geen vervanger; nu uit de tabel en met hoge vijf ervoor |
| Bijna in de botsauto | M16.4 (`09-script-akte3.md`) | M16 | gezichten een hand breed uit elkaar, een auto ramt de hunne, "Au", daarna "Niks. Lolly?"; geen kus, geen kusanimatie (`lean` en `shake`) | herschreven op besluit eigenaar 29-11 (bijbel §5.3); nieuwe regels staan in `docs/verhaal/TTS-NIEUW-29-11-bijna-kus.md` |
| Knuffel na de verontschuldiging | M22.4 | M22, na de breuk M20 | knuffel in de schuur | blijft |
| "Kus!" op de Markt | M26.7 | M26 | een kind roept, Tessa lacht het weg | blijft |
| Hand vasthouden bij het graf | `h16-oudwoude` | H16 | handen vast, Beppe's briefje | blijft (stel pas na het slot) |
| Dansen op het feest | M29.2 | nazomer | hoofd tegen zijn schouder | blijft |
| Koe-hand | N5 (`cutscenes_h4h6.js`) | H4 | Tessa leidt Tammo's hand langs de koe | vriendschap |
| Naast elkaar op de deken | `h3-plantsoen` | H3 | "schuift een stukje dichterbij", Wiersma meet 21 naar 17 cm | signaal van een bijfiguur; zonder aanraking in beeld |
| Twee stoelen naast elkaar | `h4-aaltje` | H4 | Tante Aaltje zet ze zo | signaal (bijbel §5.2) |
| "Geef me je hand ... voor de grip" | M06 | H12 | praktisch en een grap, ze lopen naast elkaar | blijft (opgenomen tekst) |
| Naast elkaar in de vogelhut | `h9-vogelhut` | H9 | "Ik blijf nog even" / "Dan blijf ik ook" | signaal, geen aanraking |
| Bijna op de dijk | N9 | H10 | hoofden dichtbij, een schaap onderbreekt | bijna uit de bijbel (§5.3) |
| De lange blik | M11.6 | H13 | te lang aankijken, haar telefoon trilt | signaal |
| Eerste voorzichtige flirt | M14 | H13 | "Tammo. Je bent rood." | flirt, na de flirtgrens M13 |
| Snelle zinnen en emotes (Samen spelen) | `multiplayerphrases.js` | altijd | zwaaien, duim, lachen, klappen, schouders, buigen | geen romantische emote; geen wijziging nodig |
| Overgangskeuzes `romantiek:*` (vervallen 10-12) | - | na M01, M08, M16, M30 | de scènes zelf (kaartje, jas, "Welke zaterdag?", wat nu) | de keuzes zijn eruit (eigenaar 10-12); de scènes spelen zonder keuzemoment |
| Tammo's bio | `storyarc_nieuw.js` CHARACTERS | vanaf het begin | "al sinds de studie verliefd ... Hij zegt het nooit." | dramatische ironie (bijbel §5 regel 4); blijft |
| Kus-/knuffelanimaties | `missionstory.js` poses `kissT`/`kissA`, `models3d_people.js` arms `hug` | n.v.t. | de kuspose wordt door geen enkele stap gebruikt (`s.kiss` staat nergens aan); `hug` is een zit- of scooterhouding | niets te vervangen; de cutscene-animatielijst heeft geen kus of knuffel |

Er is in de scènes vóór M16 geen romantische kus, knuffel of handhouding in beeld of in de tekst gevonden: de scriptscan in de test (kus, knuffel, omhels, elkaars hand, hand in hand, hoofd tegen schouder) vindt alleen scènes op of na M16. Het "te vroege kusje" was dus alleen nog mogelijk door de poort van de toets K, niet door een scène.

## Wat er nu gebeurt

- De toets K bij de metgezel is vóór M26 een **hoge vijf** (ster, +10 gezondheid, "Hoge vijf met Tessa!"); na M26 het kusje (hart, +25), de eerste echte kus. Nooit een foutmelding. De prestatie "Kusjes" telt alleen echte kusjes.
- De kus-stap komt uit de tabel (`KISS_STEP_ID`); `story.js` rekent hem zoals eerder (nu M26 gespeeld en elke eerdere missie door). Alleen een save die al na M16 maar voor M26 stond, krijgt de kus later; er gaat niets stuk (de poort is afgeleid, niet opgeslagen).
- **Samen spelen:** de regel kent geen rol (Tammo of Tessa) en geen gastheer; elke speler volgt zijn eigen voortgang (#429). Een gast die verder is, mag eerder kussen dan de gastheer, en andersom.

## Voor de eigenaar (blijft staan: de gesproken tekst zegt het zelf)

1. **Besloten op 29-11 (eigenaar):** de botsauto in M16 is een *bijna* (bijbel §5.3). M16.4 is herschreven, de kusanimatie ontbreekt (die was er niet), de poort van de vrije kus staat op M26 ("Straks", M26.7, wordt hier ingelost). Eén keuze van de bouw: de eerste echte kus is de vrije kus (toets K) na het Ontzet; een uitgeschreven kusscène in M29 of de nazomer is aan de verhaalkant en nog niet geschreven. De oude opname van "Eruit! Hier wordt gebotst, niet gekust!" blijft in de repo, ongebruikt.
2. **M06 "Geef me je hand"** (opgenomen, H12) en het motief "Voor de grip" blijven een grap over grip; een hand wordt niet getoond.
3. **h3-plantsoen** (H3): "schuift een stukje dichterbij" en de meting 21 naar 17 centimeter zeggen dat ze naar elkaar toe groeien, vroeg in het verhaal. De regie toont niets; tekst laten staan of schrappen is een inhoudelijke keuze.
4. **N9, de dijk** (H10): een bijna vóór de flirt in M14; bijbel-conform, tekst en regie laten staan.
5. **Tammo's bio** noemt dat hij verliefd is vanaf de eerste kaart.
