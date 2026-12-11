# Kwaliteitsronde 0.70: Bezit (#1460)

Pakket: percelen en erven, panden en bedrijven, ketens en bevoorrading, woningen, bezitgebeurtenissen en nieuws, snackwagen en snackketen, reputatie en goodwill, sponsor- en clubpanden, safehuizen, thuis en inrichting, huisdieren.
Branch `au-bezit-09-12` (vanaf origin/main `5caaeda3f`), 09-12.

**Hoe bekeken.** Code gelezen (met bewijs per bestand:regel) en de tests gedraaid. Ik heb **niets in het echte spel gezien**: de Electron-slots waren schaars, en de lus werk-geld-uitbreiden speelt de scorekaart-agent `kw-bijsystemen-09-12` in het spel. Elk systeem hieronder is dus **nog niet bekeken (alleen code/test)**.
De cijfers lopen van 1 (slecht) tot 5 (af) en gelden ná de fixes in deze branch.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Percelen en erven (`percelen`, `parcelfarm`, `bezitkoop`, `bezitprijs`) | 4 | 4 | 4 | 3 | 4 | 4 | POLISH |
| Panden en bedrijven (`business`, `bezit`, `bezitbeheer`, `businessstaff`) | 3 | 2 | 3 | 2 | 3 | 2 | HALF |
| Ketens en bevoorrading (`bezitchain`, `supplychain`, `chaintrucks`) | 2 | 3 | 3 | 2 | 3 | 2 | HALF |
| Woningen (`housing`) | 2 | 2 | 2 | 1 | 1 | 2 | HALF |
| Gebeurtenissen en nieuws (`bezitevents`, `bezitnews`) | 3 | 3 | 3 | 3 | 3 | 3 | POLISH |
| Snackwagen / Snackimperium (`snackvan`, `snacklive`, `snackui`, `snackrang`, `rival`) | 3 | 3 | 3 | 3 | 3 | 2 | POLISH |
| Fjord-dienst na het verhaal (`pg_foodtruck`, `postgame`) | 4 | 3 | 4 | 2 | 3 | 1 | POLISH |
| Kroketkoning, de snackketen (`snackketen`, `snackrules`) | 1 | 3 | 3 | 3 | 1 | 1 | HALF |
| Reputatie en goodwill (`reputation`, `goodwill`) | 2 | 3 | 2 | 3 | 3 | 2 | POLISH |
| Sponsor- en clubpanden (`sponsorpanden`, `voetbalbezit`, `voetbalsponsors`) | 2 | 3 | 2 | 2 | 3 | 1 | POLISH |
| Safehuizen (`safehuizen`, `safehuisplek`) | 3 | 3 | 3 | 2 | 3 | 1 | HALF |
| Thuis en inrichting (`home`, `homebase`, `inrichting`, `furniture`) | 4 | 4 | 4 | 3 | 4 | 3 | POLISH |
| Huisdieren (`dierenbezit`) | 1 | 1 | 2 | 1 | 1 | – | KAPOT |

**Telling:** AF 0, POLISH 7, HALF 5, KAPOT 1.

**Het grote beeld.** Bezit is breed en goed getest. Alles is een pure functie van de speldag, met tientallen tests. Toch voelt het nog als een spreadsheet en niet als een bedrijf dat je runt:
- **Panden:** de modellen voor prijs, voorraad, openingstijden, personeel en klanten bestaan en zijn getest, maar de speler kan er niet aan draaien.
- **Snackwagen:** vier losse dingen heten zo (Snackimperium, Fjord, Kroketkoning en Muurkroket). Ze delen geen geld, rang of voorraad.
- **Huisdieren:** je betaalt voor een dier dat nergens verschijnt.

Voor "Farming Simulator met vrienden" mist vooral twee dingen: aan de knoppen draaien, en het bedrijf in de wereld zien.

## Gefixt in deze branch

Alle fixes zijn klein. `node --check` en de bijbehorende tests zijn groen.

1. **Terugbetaling na een wereldbouw.** Verdween een perceel na een nieuwe wereldbouw, dan werd het teruggedraaid "met terugbetaling", maar het geld kwam alleen in `totals.earned`. Nu komt het in je geld, met een melding van het Notariaat, en maar één keer (`bezitlive.payReconcileRefund`). Er staat een test bij in `bezitlive_test`.
2. **Nieuwsregels:** ze kregen allemaal dezelfde key `bz-nieuws`, dus alleen de laatste bleef staan. Nu heeft elke regel een eigen key.
3. **Inhalen:** bedrijven, ketens en nieuws halen nu 120 dagen in, net als de percelen (`MAX_CATCHUP_DAYS`). Eerst was dat 60, en dag 61 tot 120 viel stil weg.
4. **Verzadiging van winkels:** `sameType` stond vast op 0. De anti-exploit "de k-de winkel van hetzelfde type in dezelfde plaats krijgt minder" deed dus nooit iets; nu wel. Er is nog geen test met de live dagtik en twee winkels.
5. **Ziek vee:** de dierenarts kostte twee keer. Het nieuws rekende hem af, en daarna vroeg Bezit "Bel de dierenarts" voor hetzelfde. Nu meldt het nieuws alleen de ziekte en verwijst het naar Bezit.
6. **Tekst in het nieuws:** "Veenkoloniën" heeft nu een trema, en de streek staat er niet meer dubbel in. Eerst stond er "Veenkoloniën: Het is al dagen droog in Veenkolonien".
7. **Sponsorpand:** een sponsor die je tijdens het spel tekent, krijgt nu meteen een pand. `clubui` gaf een zoeker mee die `{x, y}` verwacht, terwijl `clubPlace` `[x, y]` geeft. Hij vond dus nooit een pand, en de speler zag "nog geen pand" tot hij herlaadde. Ook "Frituur Frituur" kan niet meer als sponsornaam voorkomen.
8. **Us Mem** koopt geen verkoper meer weg uit je eigen wagen, alleen uit een medewerkerswagen.
9. **Lege snackwagen:** er komt nu een regel in het dagnieuws, en de voorspelling rekent met de echte voorraad. Eerst stond er "vandaag ongeveer €X winst" bij een lege wagen.
10. **Snackdoel "Je wagen op een standplaats":** telde al mee met alleen een vergunning. Nu niet meer.
11. **Standplaats:** toont de naam van de medewerker ("de wagen van Sieb") in plaats van het interne id ("wagen w1").
12. **Kroketkoning, de hint na het kopen:** er stond "[E] kassa legen", maar de volgende E verbouwde voor €800. De hint is nu eerlijk.
13. **Kroketkoning, de kassa's:** die vulden zich alleen binnen 400 m van een vestiging (de activiteitenfilter). Nu vullen ze zich overal, via de nieuwe vlag `tickAlways`.
14. **Safehuis, teksten:**
    - Het pad is nu "Pauzemenu › Veroverd" (was "Loopbaan › Veroverd").
    - De nep-toetsen "[Kast]" en "[Deur]" zijn weg.
    - "Dit huis is al van jou" verschijnt alleen als dat ook zo is.
15. **Huisdieren:** een nieuw dier begint tevreden (eerst meteen "verwaarloosd"), en er staat "1 dier" in plaats van "1 dieren".
16. **Thuis:** de opbrengst van stekjes staat in het kasboek onder Verkoop (eerst onder "Overig").

## Taken per systeem

Grootte: S is minder dan een halve dag, M is een tot twee dagen, L is meer.

### Panden en bedrijven: HALF
- **Knoppen voor prijs, voorraad, openingstijden en personeel in Beheer.** `setPandKnop` (`bezitlive.js`), `hire`, `fire` en `candidates` (`businessstaff.js`) en `customerPlan` worden in het spel nergens aangeroepen. Toch zegt de dagreden "stel iemand aan" en "iets lager" (`business.js:316`). **M**, #1102.
- **De rendementsschatting** rekent zonder loon en zonder personeelsfactor (`bezitrendement.js:27` en `:41`, `bezitbedrijven.js:28`). Daardoor belooft "snelst terug" ongeveer twee keer te veel. **S**, nieuw onder #1102.
- **`setExclusionContext` wordt nooit aangeroepen.** Je kunt dus het pand van je missiedoel kopen, of een verhaalplek of je eigen huis (`businessexclusion.js:97`). Vul het aan in `main.js`. **S**, nieuw.
- **Verkopen** boekt niets in het Bezit-kasboek (`B.boek`) en maakt geen geluid (`bezitlive.js:296`). **S**.
- **Panden en Samen spelen:** `koopPand` stuurt geen claim, en `bezitcoop.ID_RE` kent alleen percelen en standplaatsen. Twee spelers kunnen dus hetzelfde pand kopen. **M**, nieuw.
- **Dode UI in `bezitui.js`:** `veeHtml`, `businessesHtml`, `mobileHtml`, `homesHtml` en `forSaleHtml` worden alleen in tests gebruikt. Ook de ongebruikte variabelen in `summaryHtml`. Opruimen of aansluiten. **S**.

### Ketens en bevoorrading: HALF
- **Een keten is nu vooral een overzicht.** De speler kan de panden in de keten niet bijsturen (zie Panden). `settleChain`, `setOwned` en `setDistance` (`supplychain.js`) worden in het spel niet gebruikt. Na de knoppen van Panden: een "stuur de vrachtwagen"- of leveringsklus, zodat de wagens van `chaintrucks3d` iets betekenen. **M**, #1103.
- **Negatieve ketenbonus:** bij een lage streekprijs kan de bonus onder nul zakken (`bezitchain.js:181`), zonder uitleg. Toon dat in het overzicht. **S**.
- **Nit:** `bezitui.js:184` toont een vaste `euro(800)` in plaats van `L.UPGRADE_COST`. **S**.

### Woningen: HALF
- **De woningen bestaan niet in de wereld.** Hun id ligt boven 2^33 en hun plek is willekeurig binnen 800 m (`housing.js:39`). Ze hebben dus geen deur, geen paal en geen interieur. Koppel ze aan echte woonpanden uit de pandindex, of haal ze uit Te koop. **M**, #1409.
- **Na het kopen is er niets te doen.** Er is geen huurder, geen huurprijs en geen keuze om er zelf te wonen. De terugverdientijd is ongeveer 670 speldagen. `homebase.registerHome` en `moveWithStory` liggen al klaar om er een thuis van te maken. **M**, #1372 en #1409.

### Percelen en erven: POLISH
- **Geen Te doen-taak** "koop je eerste perceel" zodra de tak Land opengaat. Nu zijn er alleen een melding en de kaartlaag. **S**.
- **Pacht is veruit de beste investering.** Hij levert 0,9% van de koopprijs per speldag, zonder beheer: terug in ongeveer 111 speldagen. Panden halen netto 0,1 tot 0,2%. Trek die dichter naar elkaar, of maak pacht minder zeker. **S**, een balansbesluit.
- **Bezit en boerderij staan in localStorage, naast de savegame** (`savescope.js`). Vermoeden: wie na een aankoop een oudere save van hetzelfde slot laadt, houdt het perceel én het geld. Testen. **S**.
- **De kaartprijs laat `difficultyFactor('price')` weg** (`bezitlive.js:245`). Nu nog onschuldig, want de factor is 1. **S**.

### Gebeurtenissen en nieuws: POLISH
- **Het nieuws belooft dingen die het spel niet doet:**
  - "Landbouwbeurs: 15% korting op machines": `fairPrice` wordt nergens toegepast.
  - "Veiling: een perceel of pand voor een koopje": `auctionOffer` wordt niet gebruikt.
  - De trekkertrek zegt zelf dat hij nog niet te spelen is.

  Pas het toe in de machine- en perceelkoop, of haal de regels uit `eventsOn` (`bezitevents.js:242` en `:248`). **S tot M**, #1103.
- **Kapotte machine:** de melding zegt "Het duurt N dagen", maar zet alleen de slijtage op 100. De kosten (`b.cost`) worden nooit gerekend (`bezitlive.js`, tickNews). **S**.
- **"Je geld is op: de kosten lopen door" klopt niet** (`holdingreport.js:21`). `dayTick` zet het geld op minimaal 0, dus kosten die je niet kunt betalen vervallen. Pas de tekst aan, of laat een schuld oplopen. **S**.
- **De inspectieboete** gebruikt `€${fine}` in plaats van `euro()`. **S**.

### Snackwagen (Snackimperium): POLISH
- **Het verhaal zegt dat de wagen van jou is, maar je moet hem kopen.** `storymilestones.js:19` zegt dat de Escapade "Tam & Tes" heet, maar `bezitlive.schenkMobiel` wordt nergens aangeroepen. Schenk de wagen bij die verhaalstap, of pas de tekst aan. **S**, #1129 en #1378.
- **Een medewerkerswagen zonder standplaats kan niet verhuizen.** Dat gebeurt als de vergunning verloopt of de plek aan Us Mem is verkocht. `snacklive.moveFleet` bestaat, maar er is geen knop. Voeg in `snackui.spotsHtml` "Zet wagen hier" toe. **S**.
- **De fasevolgorde klopt niet.** `wagen:team` (M20) gaat eerder open dan `wagen:standplaats` (M26) (`snackstory.js`). **S**.
- **Weinig actief werk:** alleen elke 5 speldagen "Vul aan". Koppel de Fjord-dienst (de actieve minigame) aan de eigen Bezit-wagen. **M**, #1378.
- **Us Mem doet niets zichtbaars in de wereld**, alleen tekst. **M**, #1139.
- **Een eigen naam kiezen is nooit gebouwd.** `snackvanplan.setOwnSign` en `snackstory.ownSignFor` zijn dood. **S**.
- **Gast in Samen spelen:** "Meewerken (6 uur)" geeft direct €84, zonder spel eraan (`snacklive.js:197`). **M**.

### Fjord-dienst: POLISH
- **De dienst is eindeloos te herhalen.** De bonus is tot €450 per dienst van ongeveer 75 tot 90 s, zonder afkoeltijd. Dat is ruwweg 10 keer een bijbaan per uur. Vermoeden: niet in het spel nagerekend. Geef de bonus één keer per speldag, of zet een afkoeltijd per plek. **S**, ontwerpkeuze voor de coördinator.
- **De dagomzet valt waarschijnlijk weg na slapen.** Slapen zet de klok op 7,5 uur. De controle in `postgame.js:574` vraagt `prev < 7 && c >= 7 && c - prev < 1` (vermoeden). Betaal per kalenderdag. **S**.
- **Geen rol voor een gast** (`coopstatus`: lokaal). **M**.

### Kroketkoning: HALF
- **Bijna onvindbaar.** `spots()` geeft alleen je eigen vestigingen. Zonder vestiging is er dus geen prompt, geen kaarticoon en geen Te doen-regel (`activityfilter.js`, `activities.js:511`).
- **Toch koopt E bij een snackbar meteen een vestiging** voor €1.200, zonder vraag of bevestiging. `activityPrompt` en `tryActivityInteract` controleren `activityVisible` ook niet, dus dat kan al vóór akte 5. **S tot M**, #1378.
- **Kroketkoning staat los van Bezit:**
  - het valt niet onder de rem op passief inkomen;
  - het staat niet in Land en bedrijf;
  - "Kroketkoning Herenstraat" blijft van Rinus (`missie_snackbar.js:10`), ook als jij die zaak bezit.

  Kies: als horecapanden onder Bezit, of duidelijk als aparte activiteit. **M**, ontwerpkeuze.
- **Kroketkoning en de Fjord ontbreken in de BRONNEN van `economiesim`.** De geldcurve rekent dus zonder hen. **S**.

### Reputatie en goodwill: POLISH
- **Vier meters voor ongeveer hetzelfde:**
  - `S.rep`;
  - `goodwill.js` (sat, goodwill, loyal);
  - `reputation.js` (fame, kind, buurt);
  - een vijfde goodwill in `bezitnews.js:22`.

  De speler ziet drie balken met overlappende namen. Breng het in de UI terug tot twee: Naam en Buurt. **M**.
- **`reputation.js` belooft "een prijs is 5% anders, een rij is langer".** Maar `priceFactor` wordt nergens gebruikt, en `queueLength` is alleen een zin: `snackvans3d` toont geen rij. Pas het toe, of haal de belofte weg. **S**.
- **Het doel "goodwill 50"** telt ook een gewonnen geschil (`snackvan.js:590`). Pas het label aan. **S**.

### Sponsor- en clubpanden: POLISH
- **Het pand is onzichtbaar.** Er is geen waypoint, Te koop markeert het niet, en de omzetbonus op thuiswedstrijddagen (+4 tot 10%) wordt nergens getoond. **S**.
- **Twee pandzoekers met andere regels.** `voetbalbezit.makeSponsorPandIndex` filtert niet op te koop en wil `{x, y}`. `scripts/ui/voetbal_scenes.js:222` gebruikt hem nog. Kies er één. **S**.
- **Dode code:**
  - `voetbalbezit.sponsorBonus`, `facadeNames` en `ownsSponsorPand`;
  - in `voetbalclub_bezit` de tribunes, `bankRecall` en `claimWinner`.

  **S**.

### Safehuizen: HALF
- **Een gast kan niets.** Hij ziet wel de vraag, maar E geeft "Dit werkt nog maar deels samen". De kop van `safehuizen.js` belooft "eigen sleutel, eigen kamer", en `coopstatus` zegt DEELS. Verberg de vraag voor een gast (**S**), of bouw een eigen huisje per speler (**M**).
- **De garage brengt gratis elk eigen voertuig, ook een kwijt of gesloopt exemplaar** (`safehuizen.js:356-368`). Zo omzeil je de vervangkosten en de wachttijd van de telefoon (`ownedvehicles.js:479`). Vraag `replacementFee`, of laat kwijte voertuigen weg. Filter ook boten en heli's eruit. **S**.
- **De inrichting is alleen een label.** Ze groeit vanzelf, je koopt niets, en de kamer ziet er altijd hetzelfde uit. Het enige effect is de onderduiktijd; het keukenblok doet niets. **M**.
- **Bankje en plantenbak** verschijnen pas als het huis opnieuw in beeld komt (`safehuizen.js:603`). Bouw opnieuw zodra `niveau|eigen` verandert. **S**.
- **Vermoeden:** snelreizen naar een huis dat nog niet geplaatst is, gebruikt het voorlopige punt. De deur kan daarna tot 900 m verderop staan. Roep vóór de reis `plaats(h)` aan. **S**.

### Thuis en inrichting: POLISH
- **Verhuizen ontbreekt.** `homebase.js` (Oma, havenkantoor, schuur, `moveWithStory`) bestaat alleen als data en in tests. **M**, #1372.
- **"EIKEA" ligt erg dicht bij een echt merk.** Laat de eigenaar toetsen aan constitutie 2. **S**, eigenaar.
- **Thuis heeft geen regel in `coopstatus.js`.** Een gast staat altijd buiten (`spawnbinnen.js`). Leg vast wat de bedoeling is. **S**.

### Huisdieren: KAPOT
- **Je betaalt voor niets.**
  - `dierenbezit.js` wordt alleen gebruikt door de dierenhoek in de Avondwinkel (`shops.js`).
  - Er verschijnt geen dier in de wereld of in de flat.
  - `verval` wordt nooit aangeroepen.
  - De verbeteringen beloven "meer melk", "klaar om op te rijden", "komt als je fluit" en "wol om te verkopen". Niets daarvan bestaat.
  - Een koe of schaap hier staat los van de kuddes in Bezit (`livestock.js`).
- **Voorstel:** voor 0.70 de dierenhoek uit de winkel halen (**S**). Of één huisdier echt maken: een kat of hond in de flat die je volgt, met eten en dagelijkse verzorging via `verval` (**L**). Zie #1463.

## Samen spelen in het kort
- **Wat werkt:**
  - claims op percelen en standplaatsen; bij een conflict krijg je je geld volledig terug;
  - een eigen imperium per speler.
- **Wat ontbreekt:**
  - panden worden niet geclaimd;
  - `workShare` wordt niet gebruikt (G11, 11-12: weggehaald; het loon per strook in `boerderijwereld.js` is de ene regel);
  - Kroketkoning is alleen voor de host;
  - safehuizen werken niet voor een gast;
  - de Fjord heeft geen rol voor een gast.
- Voor "Farming Simulator met vrienden" zijn gedeelde panden en echt meewerken het belangrijkst.

## Niet bekeken
Niets uit dit pakket is in het spel gezien. Vooral in beeld te brengen:
- het scherm Land en bedrijf na een speldag;
- de nieuwe meldingen (Notariaat en lege wagen);
- de hint van Kroketkoning;
- de kamer van het safehuis;
- de dierenhoek.

`safehuisplek_test` en `furniture_test` sloegen zichzelf over, omdat deze worktree geen `data/cache/province` heeft.
