# Kwaliteitsronde 0.70: werk-kader (loopbanen, rangen, bijbanen, geld, winkels)

Audit voor #1460, 09-12. Bekeken als spelontwerper: werkt elk systeem als spel, en hoe loopt de geldlus over 40 tot 80 uur?
Bewijs: code, de pakkettests (allemaal groen, zie onder) en de geldsimulatie (`scripts/lib/playtime_money.mjs`,
`scripts/lib/economiesim.mjs`). **Niets van dit pakket is in het echte spel bekeken** (geen Electron-slot gebruikt): alles hieronder
is "nog niet bekeken (alleen code/test)".

Cijfers 1-5: doel, lus, feedback, beloning, samenhang, samen spelen.

| Systeem | Bestanden | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|---|
| Loopbanen en vakken | loopbaan.js, loopbaanlive.js, loopbaanui.js | 4 | 4 | 4 | 2 | 4 | 4 | HALF |
| Keuzemomenten loopbaan (#1393) | career_choice.js | 3 | 2 | 3 | 3 | 3 | 3 | POLISH (was KAPOT, gefixt) |
| Rang vervoer | vervoer.js, dienstrang.js | 4 | 4 | 4 | 3 | 4 | 4 | POLISH |
| Rang water | boatcareer.js | 4 | 4 | 4 | 3 | 4 | 4 | POLISH |
| Bijbanenkader | sidejobs.js, sidejobkit.js, sidejobgate.js | 5 | 4 | 4 | 4 | 4 | 3 | POLISH |
| Geld en kasboek | finance.js, economy.js, hudmoney.js | 3 | 4 | 3 | 4 | 3 | 4 | POLISH |
| Spaardoel | spaardoel.js (Te doen) | 2 | 3 | 3 | 3 | 2 | 4 | HALF |
| Winkels | shops.js, shopui.js, shopbon.js | 4 | 4 | 5 | 3 | 4 | 4 | POLISH |
| Beleidswinkel | beleidswinkel.js | 2 | 4 | 4 | 2 | 3 | 4 | POLISH |

Telling: AF 0, POLISH 7, HALF 2, KAPOT 0 (één KAPOT gevonden en meteen gefixt).

## De geldlus over 40 tot 80 uur

Uit de simulatie op de live verhaalstappen (startgeld 500, netto vrij spelen ongeveer 1.330 bruto en 950 netto per uur, kosten 380 per uur):

| Profiel (deel vrij spelen) | Speeltijd | Verhaal betaalt | Vrij verdiend | Laatste aankoop van de lijst | Eindsaldo |
|---|---|---|---|---|---|
| Alleen verhaal (0,1) | 65 u | 50.300 | 8.700 | helikopter op 62 u, duurste perceel niet | 7.700 |
| Licht gemengd (0,2) | 74 u | 50.300 | 19.600 | duurste perceel op 72 u | 3.700 |
| Gemengd (0,3) | 84 u | 50.300 | 33.600 | duurste perceel op 73 u, daarna 11 u zonder doel | 13.700 |
| Gemengd zoals economie_sim (0,6) | 147 u | 50.300 | 117.700 | alles op 57 u, daarna 90 u zonder doel | 73.900 |
| Grinder (0,85) | 392 u | 50.300 | 444.700 | alles op 47 u | 307.700 |

Oordeel:
- **Voor de gewone speler van 40 tot 80 uur klopt het.** Het verhaal betaalt ongeveer 70 procent van al het geld; de verlanglijst (brommer tot en met het
  duurste vaste perceel, samen ongeveer 38.000) raakt pas tegen het eind op. Tussen 15 en 35 uur zit een speler die alleen het verhaal speelt
  rond de 500 tot 1.000 euro: krap, maar nooit onder nul en het werkbewijs blijft haalbaar (story_money_test 8/8).
- **Met de boerderij erbij is er altijd iets om voor te sparen.** De machinecatalogus kost samen ongeveer 100.000 (maaidorser 38.000); een speler van
  74 tot 84 uur heeft daarna nog zes machines open. Bezit (scalende perceelprijs) komt daar nog bij.
- **Wie niet boert, verdient na ongeveer 40 uur te veel.** Het duurste voertuig is 5.500 (ruim vijf uur netto); daarboven zijn er geen dure
  wensen buiten boerderij en bezit. Bij de economie_sim-verdeling is het vermogen na 60 uur 18 keer de duurste auto (na 10 uur 3,5).
- **Het groeigevoel van Farming Simulator ontbreekt in de sim en grotendeels in het spel:** het netto uurloon groeit niet met wat je koopt. De
  loonfactor van een vak is hooguit +30 procent, een bijbaanniveau +15 procent per niveau; een gekochte machine of perceel maakt de sim niet rijker.
  Of de boerderij in het spel wel meegroeit is van het boerderijpakket (niet bekeken).
- **De loopbaan voelt in de eerste uren als groei, daarna niet meer.** Niveau 2 komt na 4 tot 15 minuten, het hoogste niveau na 1,4 tot 4,8 uur
  gericht spelen (bus 2,2 u, boerderij 2,6 u, vrij hengelen 1,4 u). In een spel van 60 uur is je hoofdvak dus vroeg "af". Een niveau geeft bij 15
  van de 19 vakken alleen een titel en 5 procent loon; echte nieuwe handelingen per niveau zijn er alleen bij Spoor (kaartjes op 3), Landbouw (boerrang,
  hofwinkel op 3, campagne op 6) en Water (verhaalsporen). Het hoogste niveau per groep geeft 20 procent garagekorting, een gratis botsautoritje of je
  titel op de kaart: te klein voor uren werk.

## Gefixt in deze branch

1. **Keuzemomenten verschenen nooit** (`game/js/career_choice.js`): `shouldShowCareerChoice` las `profiel[vak].niveau`, maar het echte profiel
   (`loopbaanlive.js getProfiel`) bewaart vakken onder `vakken` en heeft geen `niveau`. Alle elf keuzekaarten (tien intro, één rang) bleven dus weg;
   de tests gebruikten een nepprofiel met de verkeerde vorm. Nu leest de check beide vormen; nieuwe test met het echte profiel in
   `scripts/career_choice_trigger_test.mjs`.
2. **Kasboek**: alle loopbaaninkomsten (boerderijverkoop, contracten, hofwinkel, vissen, premies, vliegschool, voetbal) boekten als "Overig
   inkomsten". Nu boekt `loopbaanVerdien` op de naam van het vak (Landbouw, Vissen, ...), het kasboek bewaart tot 40 posten per kant en de laptop
   (Warkplak, `furniture.js`) toont ook de grootste inkomsten. Test in `scripts/finance_test.mjs`.
3. **Pandjeszaak**: de verkoop van een gejatte auto boekte zonder label; nu "Verkoop" (`shops.js`).

## Taken per systeem

### Loopbanen en vakken: HALF
- Elk vak krijgt per niveau minstens één echte ontgrendeling (een zwaardere of betere dienst, een tweede route, een eigen voertuig), zoals Spoor en Landbouw
  al hebben. Nu is het voor 15 van 19 vakken alleen titel en +5 procent. `loopbaan.js VAARDIGHEDEN`, gates in de bijbaanmodules. L, nieuw issue.
- Het eindniveau duurt te kort voor 40-80 uur (1,4 tot 4,8 uur). Drempels (`XP_DREMPELS`) oprekken of een prestigelaag na niveau 6; de balanstest
  (`loopbaan_balans_test.mjs`, "niveau 6 na hooguit 24 uur") meenemen. M, nieuw issue.
- Groepsvoordelen op het hoogste niveau zijn mager (gratis botsautoritje voor Werk). Kies iets dat in de geldlus telt, bijvoorbeeld korting bij de
  boerderijwinkel of een betere bijbaanpremie. `GROEP_VOORDELEN`. S.
- Vrij hengelen is de snelste weg naar niveau 6 (1,4 u) en levert nauwelijks geld: controleren of dat de bedoeling is. S.

### Keuzemomenten loopbaan: POLISH
- In het spel nalopen dat de kaart nu na M02, M06, T1, T2, M07, M09, M10, M11, M12 en A1 verschijnt (Electron-verhaaltest of spelbot). S.
- Een intro-moment verschijnt alleen als het vak al punten heeft op het moment dat de stap klaar is; nagaan of de stap zelf het vak begint, anders
  verschijnt de kaart pas bij de volgende stap of nooit. `career_choice.js`, `career_choice_data.js`. S.

### Rang vervoer en water: POLISH
- `vervoer.js ROLLEN` belooft per rang een rol (nachtdienst op 3, eigen standplaats op 5) en `VAARDIGHEDEN.water` zegt dat De Drie Zusters op
  niveau 4 komt, maar geen bijbaan is op loopbaanniveau gesloten (`sidejobgate.js` kijkt alleen naar het verhaal). Of de tekst eerlijk maken, of
  taxinacht en binnenvaart/zeeschip echt op die rang zetten. S tot M.

### Bijbanenkader: POLISH
- Samen spelen: 18 van de 52 banen werken met een gast, 34 staan op nee, waaronder de eerste klus van zes vakken (lijn, fietsdepot, vigilantia,
  promotie, kermisdraai, helix). Voor "Farming Simulator met vrienden" moeten in elk geval de startbanen en de landbouwbanen (balenrit, boerderij)
  een helperrol krijgen (`coopbijbaan.js BIJBAAN_REGELS`, `coopstatus.js`). M per baan.
- Twee niveausystemen naast elkaar (baanniveau 1-5 met +15 procent, vakniveau 1-6 met +5 procent) zijn uitgelegd (#668), maar samen met de streak
  (+60 procent) is het loon per ronde moeilijk te voorspellen. Overwegen de streak te begrenzen of te tonen in de bon. S.

### Geld en kasboek: POLISH
- Het kasboek staat alleen op de laptop in de flat. Een speler die zijn boerderij als bedrijf runt wil het overal zien (telefoon of pauzemenu,
  per categorie, per dag). `finance.js summary`, `furniture.js`. M.
- Nog ongeveer 24 spelbestanden (zonder test- en devmenu) passen `world.money` aan zonder `noteMoney` (onder meer story.js, postgame.js, pg_foodtruck.js, kermis.js, muggings.js,
  snackketen.js, dorpsuitjes.js): die posten heten "Overig". S per bestand.
- Auto's jatten en verkopen bij de pandjeszaak (sportwagen 450, politiewagen 500) kent geen limiet; bij een paar minuten per auto is dat sneller
  dan elke bijbaan. Een daglimiet zoals bij export in de referentie, of een lagere prijs. `shops.js pandSections`, `RESALE`. S.
- De geldsim (`playtime_money.mjs wishlist`) kent geen machines en geen bezit; de test "verhaal alleen koopt niet alles" zegt daardoor weinig over
  sparen. Machines en een bezitstap aan de lijst toevoegen. S.

### Spaardoel: HALF
- Het spaardoel kiest alleen uit de machinecatalogus en verschijnt pas als het land open is. Wie niet boert, heeft nooit een spaardoel in Te doen.
  Breder maken: voertuigen, percelen, bezit en beleid uit de bestaande winkels, met een keuze van de speler (vastzetten). `spaardoel.js`,
  `todo.js spaardoelItems`. M.
- Na ongeveer 40 uur (niet-boer) is er geen wens boven 5.500. Een duur einddoel buiten de boerderij binnen de bestaande scope (een duur voertuig,
  het duurste bezit) in de winkels en in het spaardoel. M.

### Winkels: POLISH
- Prijzen in de gewone winkels lopen tot 850, voertuigen tot 5.500: na de eerste tien uur is geen winkelaankoop meer een beslissing. Zie spaardoel. M.

### Beleidswinkel: POLISH
- Drie maatregelen voor samen 900 euro: na een uur spelen gekocht en daarna geen doel meer. Prijzen laten meeschalen met de wereld of meer
  maatregelen in dezelfde vorm. Het beleid staat per apparaat (gde-beleid-v1), dus een nieuwe save heeft het al: bewust, maar in het scherm zeggen.
  `beleidswinkel.js BELEID`. S.

## Samen spelen (samenvatting)

Loopbaan, rang, spaardoel, beleid en kasboek zijn per speler en lokaal (J voor iedereen, ieder in zijn eigen spel); een gast krijgt bij een gedeelde
beloning zijn eigen loonfactor (`loopbaanGast`). Dat werkt en is terecht. Het gat zit in de bijbanen: twee derde staat op N.

## Tests die groen zijn

beleidswinkel, boerrang, dienstrang, economie_sim, endgame_economie, farmshop, finance, loopbaan (alle tien), loopbaandienst(_regie), shopbind, shopbon,
shoplist, shops, snackrang, spaardoel, winkel_tekst, winkel_wapens, winkelkit, hudmoney, sidejobgate, vervoer, boatcareer, story_money, career_choice,
career_choice_trigger.

## Nog niet bekeken

Alles in het echte spel: de Loopbanen-schermen, de keuzekaart na de fix, het kasboek op de laptop, de winkelbon, de Beleidswinkel en een bijbaan
met een gast. Geen screenshots.
