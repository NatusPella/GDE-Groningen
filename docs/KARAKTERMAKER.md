# Karaktermaker (19-12): het uiterlijk van Tammo en Tessa

Eén bron voor drie plekken: het begin van het spel, de kast en het pashokje. Alles voor beide personages: **geen geslachtsvergrendeling** (besluit eigenaar, 19-12). Tammo draagt een jurk of lang haar, Tessa een pak of een baard, en alles wat het spel kent is voor beide te kiezen.

Code: `game/js/uiterlijk.js` (puur: catalogus, standaard, validatie, code, save), `game/js/karaktermaker.js` (puur: stappen en rijen van de drie standen), `game/js/karaktermakerui.js` (DOM: het beginscherm), `game/js/karakterkast.js` (haar in de kast). Tests: `scripts/uiterlijk_test.mjs`, `scripts/karaktermaker_flow_test.mjs`, `scripts/coop/uiterlijk_net_test.mjs`.

## 1. Het begin van het spel

Na de moeilijkheidskaart en vóór de opening (`startscreen.js` `chooseLook`) komt de kaart "Hoe zien Tammo en Tessa eruit?" (DS3: `.os-kaart`, `.dk-rij`, toetsen en controller, geen muis nodig). Links een groot voorbeeld van voren van het gekozen personage (de echte figuurbouwer via `createSharedPreview`, `frame: 'vol'`; slepen draait, de rij Draaien ook), erboven de wissel Tammo en Tessa en eronder Draaien en Beweging (staan of lopen). Rechts twee groepen: Uiterlijk (Bouw, Lengte, Huidskleur, Haarstijl, Haarkleur, Ogen, Baard en snor) en Kleding (een hele outfit uit `startLooks`, en per plek pet, jas, shirt, broek of rok, schoenen en tas een stuk met een kleurstip). Onderaan een vaste balk met Willekeurig, Standaard, Overslaan en Klaar; de kaart past van 900x600 tot ultrabreed en de rechterkant scrolt als het niet past. Pijl omhoog en omlaag kiest, links en rechts wisselt (de controller stuurt dezelfde toetsen). Een kledingkeuze staat in `st.kleding[ch]` en wordt bij Klaar gegeven en aangetrokken (niets kiezen: de gewone kleren). Escape slaat over. Overslaan of niets kiezen is het standaarduiterlijk: er verandert niets en er komt niets in de save. Een testrun (`AUTO`, `autoplay`, `menutest`, `?moeilijkheid=`) slaat de kaart over. De naam blijft Tammo en Tessa, de stem blijft.

De keuze wacht in `karaktermaker.js` (`zetWachtend`) tot het nieuwe spel er is; `shops.js` `updateShops` past hem toe (`pasWachtendToe`), zodat een reset van de kast hem niet wist. Een geladen save wist een wachtende keuze (`applyShopSave`).

## 2. De kast

De bestaande kast (`wardrobeSections`, `shops.js wardrobeMenu`) toont alleen wat je bezit. Nieuw: de secties Haarstijl en Haarkleur (`karakterkast.js`) met alleen haar dat je hebt: gekozen in de maker of betaald bij de kapper (pas als de aankoop niet meer terug te draaien is). Bouw, lengte, huid, ogen en gezicht zijn na het begin vast. **Mijn outfits** heeft nu acht plekken (`PRESET_COUNT`; een oude save met vijf laadt gewoon, de rest is leeg); snelwissel is toets 6.

## 3. De winkel

Het pashokje (`fittingRoomMenu`, `clothingpanel.js` `fittingSections`) en de balie zijn het bestaande winkelsysteem: aanbod, prijs, kortingen, kopen en terugdraaien (`shopStock`, `shopPrice`, `givePiece`). `karaktermaker.js` heeft er dezelfde regels als pure functies bij (`openPashokje`, `pas`, `bon`, `koop`, `pashokjeTerug`, `pashokjeUit`): passen raakt de kast niet, kopen ontgrendelt en kleedt aan, zonder geld gebeurt er niets, naar buiten ga je altijd gekleed (`ensureDressed`).

## 4. Data en save

Catalogus in `uiterlijk.js`: bouw (slank, gemiddeld, breed), lengte (-2 tot +2 stappen van 1,5%), 10 huidtinten (`zomer` is de huidige), 17 haarstijlen, 15 haarkleuren (4 nieuwe, append-only), 6 ogenkleuren, baard en snor (4 stijlen), startkleuren. Ook als data aanwezig maar nog **niet getekend** (`getekend: false`, de maker toont ze niet): sproeten, lippen, oogopmaak, nagellak, ondergoedstijl (boxer, slip, bikinislip, sportbroekje; Geen, hemd, sport-bh, bralette). Zodra het model ze kent zet je `getekend` aan; `naarLook` geeft ze al door als `look.freckles`, `lipColor`, `eyeMakeup`, `nailColor`, `underTop`, `underBottom`.

Save: `shops` krijgt naast `kleding` het blok `uiterlijk` (`{ v: 1, tammo: { u, hs, hk }, anita: {...} }`, alleen voor personages die gekozen hebben). Een save zonder het blok laadt als "niet gekozen": het huidige standaarduiterlijk, niets verandert aan het model (`overlayVoor` geeft null). Kapotte waarden vallen per veld terug op de standaard (`cleanUiterlijk`). `gde-save-v1` en de saveversie blijven ongewijzigd. Kapsel en bouw staan, zoals altijd, in het `kleding`-blok en de outfit-code.

`naarLook(uiterlijk, ch)` geeft `{ appearance, look, worn, kleding }` voor de figuurbouwer; `randomUiterlijk(seed, ch)` is deterministisch. `shops.js applyLooks` zet huid, lengte en ogen als overlay op `TAMMO_APPEARANCE` en `ANITA_APPEARANCE`.

## 5. Samen spelen

Elke speler is gelijkwaardig; niets hangt af van de host. Kiezen, kast en pashokje zijn lokaal; tussenstappen gaan nooit over het net. Wat anderen zien: het optionele veld `avatar.ui` (code `u1` plus 14 tekens, 16 in totaal: bouw, lengte, huid, ogen, sproeten, lippen, oogopmaak, nagels, ondergoed, haarstijl, haarkleur, baard) naast `avatar.outfit` (kleding, haar, bouw). Het gaat mee in de hello (`handshakeInfo`), in het bericht `outfit` (`u`) bij een wijziging, in de spelerslijst (late join) en in de `outfits`-berichten als de lijst te groot is. Alleen een speler die gekozen heeft stuurt een code; zonder veld blijft elk bericht byte voor byte gelijk. Elke client bouwt de figuur zelf uit de code (`coopspeler.js avatarLook`: huid, lengte en ogen); een oude client negeert `ui` en toont de standaardlook. Dedup: `stuurOutfit` stuurt alleen bij een andere combinatie van outfit en uiterlijk. Wegvallen: de code verdwijnt met de spelerslijst. Hostwissel: elke speler heeft zijn eigen code, niets is host-eigen. Kopen is per speler (eigen geld, eigen kast). Wie Tammo of Tessa speelt: de bestaande keuze `avatar.fig` (G48, `multiplayerfigure.js`); de rolverdeling is niet veranderd. Compatibel met de nieuwe lijstverzending van #1737: de code reist mee in dezelfde avatar die al in de lijst en de `outfits`-berichten staat. Test: `scripts/coop/uiterlijk_net_test.mjs` (3 spelers, late join, wegvallen, hostwissel, oude client).

## 6. Cutscenes en het verhaal

Elke plek die Tammo of Tessa bouwt gebruikt de twee gedeelde objecten `TAMMO_APPEARANCE` en `ANITA_APPEARANCE` (`models3d_people.js`), waar `applyLooks` de keuze in zet: cutscenehost, carbidintro, intromontage, companion, ballonvaart, voetbal, padel, kermis, heist, hengelen, helirun, loopbaanscenes, firstpersonhands, hud_panel en de kledingvoorbeelden. Dus het gekozen lichaam, huid, haar en gezicht gelden in alle scènes. Wat het verhaal aan kleding voorschrijft blijft scriptmatig (`forceStoryLook`, werkkleding, clubtenue) met het gekozen lichaam en haar. De trailer en promo-scènes mogen een vaste look houden. Uitzonderingen die de keuze nog niet volgen: de keuzefiguren in de voorlobby (`coopplayers.js figuurLook`, vaste huid) en `heist.js` (kopieert de look en zet hem terug). Er zijn geen aparte mannelijke of vrouwelijke verhaaloutfits; de NPC-banter (`outfitreact.js`) oordeelt niet over kleding (twee regels zijn neutraal gemaakt).

## 7. Leeftijd en veiligheid

Alleen volwassen Tammo en Tessa (net student af): geen kinder- of tienerkeuze. Geen naakt: de basislaag is neutrale onderkleding; bij Klaar en Kopen is er altijd een bovenstuk, onderstuk (of jurk) en schoenen (`ensureDressed`); in het pashokje mag alles uit om te passen, maar naar buiten ga je gekleed (`pashokjeUit`). Alle teksten Nederlands; labels neutraal (Alles, Heren, Dames, Uni als sortering via `KLEDING_TABS`, nooit als beperking).

## 8. Open, niet gedaan, en wat in Electron beoordeeld moet worden

Zie de controlelijst in de commit en in het issue: het beginscherm met een echte controller, sproeten, make-up en ondergoedstijl zichtbaar in het model, zwaaien als animatie, het beginscherm in de Samen-spelen-flow voor een gast, en 2 tot 3 instanties voor `avatar.ui`.
