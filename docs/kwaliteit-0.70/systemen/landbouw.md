# Landbouw: auditrapport 0.70

Auditor-pakket van #1460, 09-12. Blik: game designer en speler, met als intern ijkpunt de lus van een grote boerensimulatie (ploegen, zaaien, bemesten, oogsten, laden, verkopen, uitbreiden; samen een bedrijf runnen). Die referentie komt nooit in speltekst.

**Hoe bekeken.** Code van het hele pakket gelezen; 25 tests van het pakket groen op `origin/main` 5caaeda3f (boerderij 29/29, boerderijwereld 11/11 en na de fix 12/12, werktuigen, machines, percelen, gewasmarkt, contracten, boerrang, boerstory, herdchores, farmshop, livestock, herdview, farmstaff, farmworkers, parcelcare, bietenrules, boerderijgast, farmfieldguest, farm_delivery, karakterbonus en de UI-tests). Balans doorgerekend met de echte regels (`.scr/balans.mjs`, niet in git). In het echte spel: één volledige ronde in headless Electron (eigen stage van deze branch met de wereld van `kw-voetbal`, slot uit gde-locks, wegwerpprofiel in `.scr/`), met de echte toetsen E, T, G en X en de machines kinematisch over de rijen gezet zoals de spelbot (het stuurgevoel is dus niet gemeten). Gekocht: trekker, ploeg, cultivator, zaaimachine, mestwaaier, aanhanger en maaidorser. Ploegen, zaaien, bemesten en oogsten met de maaidorser lukten op De Zonnehoek (96% netjes, 2.146 kg aardappelen), laden met E bij het erf, de route naar Coöperatie Noorderveld op de kaart, lossen met E: +€559. Daarna Landbouw niveau 2 (Zaaier). De groei is met `tikUren` overgeslagen. Het cultiveren koppelde in deze run niet: de X om de ploeg los te maken viel samen met de personagewissel bij het instappen (het script, niet het spel; koppelen met E werkte bij de andere vier werktuigen). Beelden per stap in `beeld/landbouw/`.

## Scorekaart

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Akkerlus (boerderij, boerderijlive, werkgang) | 4 | 4 | 4 | 3 | 4 | 2 | POLISH |
| Machines en werktuigen (koppelen, aftakas, hef, tanken) | 4 | 4 | 4 | 2 | 3 | 3 | POLISH |
| Gewasmarkt en contracten | 3 | 4 | 3 | 2 | 3 | 2 | POLISH |
| Vruchtwisseling en vruchtbaarheid (boerderij.rotatieBonus, bodemAdvies) | 3 | 4 | 3 | 3 | 4 | 3 | POLISH |
| Verzekering en bestrijding (parcelcare) | 2 | 3 | 2 | 3 | 3 | 2 | POLISH |
| Hoeve Zeldenrust en rangen (boerstory, boerrang, farmrankscenes) | 4 | 2 | 3 | 3 | 4 | 2 | HALF |
| Vee (livestock, herdchores, herdview) | 3 | 2 | 2 | 2 | 3 | 1 | HALF |
| Hofwinkel (farmshop) | 2 | 2 | 2 | 1 | 3 | 1 | HALF |
| Personeel en verpachten (farmstaff, farmworkers) | 3 | 3 | 3 | 3 | 3 | 2 | POLISH |
| Bietenoogst (sidejob_bieten, bietenrules) | 4 | 4 | 4 | 3 | 4 | 4 | AF |

Telling: AF 1, POLISH 6, HALF 3, KAPOT 0.

## Beelden

`beeld/landbouw/`: 01 erf, 03 ploegen met de HUD-strook, 04 geploegd (voren), 07 zaaien, 08 gezaaid, 09 bemesten, 11 halfgroei, 12 rijp, 13 oogsten met de maaidorser, 14 stoppel, 15 laadprompt, 16 geladen met de route naar de afnemer, 17 losprompt, 18 afgeleverd (+€559), 19 het paneel Machines, 20 het erf van hoeve Zeldenrust. De klok liep door, dus vanaf 11 is het nacht.

## Gefixt in deze branch

- **Laden bij elk eigen erf** (`boerderijwereld.js` `loadPlek`): laden met de aanhanger kon alleen bij het thuis-erf. De schenking van hoeve Zeldenrust verandert thuis niet (blijft De Zonnehoek bij Hoogkerk), dus wie bij Warffum op de akker van de hoeve oogstte, moest met de aanhanger ruim 20 km naar Hoogkerk om te laden. Nu kan het bij elk erf van jou. Test in `boerderijwereld_test.mjs` (12/12).
- **Diesel en morsen per machine** (`boerderijwereld.js` `rijdt`, `lading`): de teller voor diesel en slijtage (`S.draaiT`) en de vorige snelheid voor het morsen (`S.last`) waren gedeeld. Rijden de host en een gast tegelijk, dan verbruikte elke machine ongeveer de helft van zijn diesel en remde de ene aanhanger de andere. Nu per voertuig.
- **"Dat kan nu niet." na een klaar veld** (`boerderijwereld.js` `nietNuTekst`): wie na het ploegen met de ploeg omlaag over het veld bleef rijden, kreeg een kale weigering. Nu: "Ploegen kan hier nu niet. Volgende stap: zaaien, met de zaaimachine." Gezien in de beeldrun, test.
- **Dubbele punt in de koppelhint** ("Laad de oogst bij je erf met E..", in beeld op het tipkaartje). Test.
- **HUD met een lege aanhanger** (`farmhud.js`): na het lossen zei de strook "Koppel een werktuig met E" terwijl de aanhanger nog vast zat (beeld 18). Nu "Lege aanhanger: laad de oogst bij je erf met E". Test in `farmstatus_test.mjs`.
- **mechanica.md**: "medeboer wacht op akkoord" vervangen door het akkoord van 09-12 en de verwijzing naar dit rapport.

## Wat de lus waard is (doorgerekend met de echte regels)

Eén ronde met eigen machines, netjes werk (90%), zonder ziekte of droogte:

| Perceel | Gewas | Oogst | Omzet | Materiaal | Groei (speluren = minuten) | Alles via de loonwerker |
|---|---|---|---|---|---|---|
| De Zonnehoek 1,2 ha | aardappelen | 2.003 kg | €521 | €80 | 30 | €415 |
| De Zonnehoek 1,2 ha | graan | 2.894 kg | €463 | €75 | 40 | €415 |
| De Zonnehoek 1,2 ha | suikerbieten | 4.452 kg | €401 | €70 | 48 | €415 |
| Akker Zeldenrust 5 ha | aardappelen | 8.976 kg | €2.334 | €80 | 30 | €1.725 |

Het werk zelf is vijf keer vier rijen van 100 m (ploegen, cultiveren, zaaien, bemesten, oogsten) plus koppelen, laden en een rit naar de afnemer: ongeveer 10 tot 12 minuten spelen, plus 30 tot 48 minuten groeien waarin je iets anders doet. Daarmee is De Zonnehoek met ongeveer €400 per ronde een zakcentje naast de ~€1.300 per vrij uur van `playtime_money.mjs`; `economiesim.mjs` rekent met €330 per 10 minuten, en dat haal je alleen als je de groeitijd elders vult. De hoeve (5 ha) geeft vier keer zoveel voor precies hetzelfde rijwerk, want de akker is altijd vier rijen van 100 m (`werkgang.js` `RIJEN`, `RIJ_LEN`) en alleen de opbrengst schaalt mee met de hectares (`boerderij.opbrengstKg`, begrensd op 4x). Het machinepark kost €56.200 (trekker €9.000, vijf werktuigen €9.200, maaidorser €38.000): op De Zonnehoek ~130 rondes terugverdientijd, op de hoeve ~25. Voor de speler die "uitbreiden" zoekt is de stap naar meer en grotere percelen dus de echte motor; dat is goed, maar het rijwerk voelt op 5 ha hetzelfde als op 1,2 ha.

## Taken per systeem

### Akkerlus: POLISH

De lus is compleet en speelbaar zonder doodlopende weg: elke stap heeft een melding, een kleur en strepen op het veld, voren, het gewas per groeistadium, een stoppelveld en een HUD-strook met voortgang, snelheidsband en wat er nog nodig is. Wat ontbreekt om het "af" te laten voelen:

1. **Te doen kent de akker niet** (S, nieuw): `todo.js` heeft voor de boerderij alleen een spaardoel. "Akker De Zonnehoek is oogstklaar", "de schuur is vol: lever af" en "contract loopt over 1 dag af" horen in Te doen met een kaartdoel. Bron is er al: `boerderij.opties`, `harvestReadyLine`, `CT.actief`.
2. **Twee wegen naar hetzelfde veld** (M, nieuw): de bijbaan "Eigen boerderij" (`sidejob_boerderij.js`, gehuurde trekker per taak, `werkgang.js`) en het werk met je eigen machines (`boerderijwereld.js`, `werktuigen.js`) werken op hetzelfde perceel met andere regels (andere rijbreedte, andere machinenamen, de bijbaan kent cultiveren en spuiten niet). Kies één ingang in het spel: de bijbaan als "loonwerk met een geleende trekker" voor wie nog geen machines heeft, en noem dat zo in de bijbaankaart en het paneel.
3. **De akker is altijd vier rijen van 100 m** (M, nieuw): een perceel van 5 ha voelt hetzelfde als 1,2 ha. Laat het aantal rijen meeschalen met de hectares (bijvoorbeeld 4 rijen per 1,2 ha, hoogstens 12), en laat `opbrengstKg` dan de rijen volgen in plaats van de ha-factor. Raakt `werkgang.js`, `werktuigen.js` (`nieuwWerk`, `CELLEN`), `bietenrules.akkerRijen`, `boerderijwereld.bouwVeldMesh` en `fieldsite`.
4. **Eén schuur voor het hele bedrijf** (M, nieuw): `b.schuur` is één vracht; oogsten op een tweede perceel kan pas als de schuur leeg is ("Eerst de schuur leeg"). Met meer percelen (of samen) is dat een rem. Oogst die niet in de schuur past naar de opslag van het dichtstbijzijnde eigen erf (`PC.bergOp`, bestaat al) en laad vanaf het erf.
5. **De akker is een smalle strook in een grasland** (S-M, beeld 04, 08, 12): vier rijen van 5 m zijn 20 m breed; vanaf de kant zie je een bruine streep in een groot weiland zonder sloot, hek of greppel. Een rand (palen staan er al op de hoeken), een sloot of een slootkant langs de lange zijden, en de rij-schaal van taak 3 maken er een akker van.
6. **Personagewissel bij elk instappen** (S, nieuw): elke keer dat je in een machine van de boerderij stapt komt "Tessa neemt het over: dit is haar terrein." en bij uitstappen "Tammo neemt het weer over." Bij koppelen, tanken en laden stap je vaak in en uit; in de run kwamen ze acht keer. Toon de regel een keer per sessie (`karakterbonus.trackActivity`).
7. **De afnemer is een punt op de weg** (S-M, beeld 17 en 18): Coöperatie Noorderveld ligt op een straat tussen woonhuizen, zonder loods, weegbrug of bord. De bietenoogst heeft al een weegbrug en een kippende oplegger (`bietenhal.js`); een laag-poly losplek met een bord per afnemer (verzonnen namen) maakt het afleveren een aankomst.
8. **De maaidorser rooit ook aardappelen, bieten en uien** (L, #1373): de bietenrooier en een derde trekkerklasse ontbreken nog (modellen van de voertuigbouwer). Tot dan is "maaidorser" voor knollen raar maar speelbaar.

### Machines en werktuigen: POLISH

Koppelen met E (in de trekker of te voet), T voor de hef, G voor de aftakas, X los, R tanken: allemaal met een prompt, een melding en een klik. Diesel en slijtage lopen, een lege of versleten machine kruipt naar huis.

1. **De laadmachine doet niets** (M, nieuw): de Laadkabouter L45 staat voor €14.000 (of €90 per dag) te koop vanaf rang 3, heeft een model, cabine en diesel, maar geen werk in `boerderijwereld.js` (`werkSet` kent alleen trekker en maaidorser). Geef hem de taak "laden": bij het erf laadt hij de aanhanger sneller of zonder de 45 m-regel, of verplaatst hij de oogst van de schuur naar de opslag. Of haal hem uit de catalogus tot hij iets doet; dat laatste is verbergen en past niet bij het besluit van 09-12.
2. **De balenpers staat in de rangtekst, maar is niet te koop** (S tekst, L functie, nieuw): `boerrang.RANG_OPENT[3]` belooft "de balenpers", `percelen.MACHINE_CATALOGUS` heeft hem, maar `werktuigen.WERKTUIG` niet, dus het paneel toont hem niet. Bouw het werktuig (maaien, dan persen: balen als lading op de aanhanger naar de Hooimarkt), of pas de tekst van rang 3 aan.
3. **Aftakas en hef voor een gast gaan vanzelf** (`autoBediening`): prima als hulp, maar een gast ziet geen prompt voor koppelen en geen stand van zijn hef. Zie Samen spelen hieronder.

### Gewasmarkt en contracten: POLISH

1. **Prijs zonder seizoen of vraag** (S-M): de dagprijs schommelt binnen 20% rond de basis, onafhankelijk van wat je levert. Een kleine prijsdaling na een grote levering van hetzelfde gewas (en herstel per speldag) maakt de keuze "nu verkopen of opslaan" echt; opslag op het erf bestaat al.
2. **Contractbonus is klein** (S): 12 tot 30% boven de basisprijs over 600 tot 3.800 kg, dus €20 tot €80. Naast een ronde van €400 nauwelijks een reden om een contract aan te nemen. Verdubbel de marge of geef bij een voldaan contract een rangpunt extra.
3. **De afnemers liggen allemaal bij Hoogkerk** (`boerderijwereld.AFNEMER_PLEK`): vanaf de hoeve bij Warffum is elke rit ruim 20 km. Een tweede afnemer per gewas in het Hogeland maakt de hoeve speelbaar (S, alleen een plek en een verzonnen naam).

### Vruchtwisseling en vruchtbaarheid: POLISH

Klein en goed: drie verschillende gewassen op rij +5% en de grond raakt half zo moe, en `bodemAdvies` zegt in één zin wat te doen. Alleen zichtbaar in het paneel; zet de vruchtbaarheid ook in de HUD-strook bij het zaaien (S).

### Verzekering en bestrijding (parcelcare): POLISH

Werkt via de bulkknoppen in Land en bedrijf (`bezitui.js`). De speler ziet niet waarom hij zou verzekeren tot de eerste stortbui hem raakt. Toon bij een oogstverlies ("Oogst 20% lager: ...") meteen de verzekering als tip (S).

### Hoeve Zeldenrust en rangen: HALF

Het verhaal, de schenking, de rangen met reden in het scherm en de vijf rangmomenten met Ypie, Lutje, mevrouw Hofstra en Jorrit zijn er. Maar de hoeve is als plek nog niet af:

1. **De schenking verandert thuis niet** (S, nieuw): `PC.schenk` zet hoeve Zeldenrust erbij, maar `bd.thuis` blijft De Zonnehoek. Nieuwe machines komen dan op het erf bij Hoogkerk, 20 km van je nieuwe akker. Laat de schenking vragen "Maak Zeldenrust je thuis?" of zet het meteen, en verhuis de machines niet (die staan waar ze staan). Laden kan sinds deze branch bij elk erf.
2. **Met de hoeve kun je eerst niet oogsten** (M, nieuw): voor wie de hoeve kreeg is de maaidorser pas vanaf rang 4 (Loonwerker) en de maaier vanaf rang 2. Op rang 1 kun je ploegen, zaaien en bemesten, maar oogsten alleen via de loonwerker in het menu (€150 per ha). Dat staat nergens uitgelegd. Zeg het in de schenkingsregel en op de veldkaart ("Oogsten: de loonwerker doet het tot je Loonwerker bent; of leen de dorser van Ypie"), of laat Ypie de dorser per dag verhuren vanaf rang 1 (dat past bij haar rangmoment "leent een trekker").
3. **Het Oogstfeest** (M, #1373, #1379): ontbreekt.
4. **Medeboer** (M, #1380): zie Samen spelen.

### Vee: HALF

Twaalf koeien op de weide van de hoeve, een dagsim met melk, voer en ziekte, en voeren en melken als knoppen in het pauzemenu (`boerderijui.js` regel 330). Dat is geen boerenwerk in de wereld: je drukt een knop. Melken geeft +10% (geen melkrobot-aftrek), voeren +5%: bij twaalf koeien is dat €12 per speldag en 6 xp.

1. **Voeren en melken in de wereld** (M, nieuw): een E-prompt bij de stal of het voerhek van de hoeve (herdview3d heeft de koeien al), een korte handeling (voer uitrijden met de trekker en de mestwaaier als voerwagen, of melken in de stal met een balk), en de knop in het menu als terugval.
2. **Melk verkopen is onzichtbaar** (S): de melk gaat in de dagsim van Bezit. Laat Lutje de melkrijder (rangmoment 3) elke ochtend op het erf stoppen met een melding en het bedrag.
3. **Beloning** (S): maak de dierklus de moeite waard ten opzichte van een akkerronde (bijvoorbeeld +20% melk die dag), anders slaat de speler hem over.

### Hofwinkel: HALF

150 kg per speldag tegen 130% van de basisprijs: voor aardappelen hooguit €43 per speldag, verkocht met een knop in het menu, en alleen van wat op het erf van de hoeve ligt (je moet de oogst er dus eerst met de hand heen brengen via schuur → erf). Er is geen winkel in de wereld.

1. **Een kraam in de wereld** (M, nieuw): een tafel met kistjes en een bordje "Hoeve Zeldenrust" op het erf (laag-poly, zonder merk), met een E-prompt; de klanten kopen vanzelf zolang er voorraad is (zoals de dagsim van Bezit), met een melding "De hofwinkel verkocht vandaag ...".
2. **Hogere grens per dag** (S): 150 kg is 7% van één ronde De Zonnehoek; 500 kg maakt het een keuze tussen afnemer en winkel.

### Personeel en verpachten: POLISH

Per perceel Zelf, Personeel of Verpacht, met zichtbare AI-werkers die de cellen kleuren (`farmworkers3d`, `paintWorkerCell`). Goed opgezet. De bulkknoppen staan in Land en bedrijf, niet in het Boerderij-paneel: een speler die zijn akkers in het Boerderij-paneel beheert, vindt het personeel niet (S: een knop "Personeel en pacht" op de Percelen-tab die naar Land en bedrijf springt).

### Bietenoogst (bijbaan): AF

De verhaalbijbaan (A1) met de weegbrug, het publiek bij de hoop, de regelkaart en samen spelen als helper (`coopbijbaan.js`). Valt netjes weg zodra je een eigen akker hebt (#437).

## Samen spelen: wat er moet gebeuren voor "samen een boerderij runnen"

Uitgangspunt: de bevindingen van de Samen-spelen-audit (`au-samen-spel-09-12`, `docs/kwaliteit-0.70/systemen/samen-spel.md`, regels 1 tot 4 van de takenlijst). Hier per gat de oplossing en de grootte, vanuit de code van de boerderij.

| Gat | Oorzaak in de code | Oplossing | Bestanden | Grootte |
|---|---|---|---|---|
| Een gast in een machine kan niet laden of lossen: E laat hem uitstappen | `interactBoerderijWereld` stopt bij `coopRole === 'client'`; de E van de gast komt bij de host als `{ k: 'trek' }` en gaat naar `bestuurGebruik` (uitstappen) | Exporteer uit `boerderijwereld.js` een `gastMachineGebruik(w, v)` die het laad- en losdeel van de E-afhandeling voor voertuig `v` doet (dezelfde code als nu, met `v` in plaats van de speler, en `bericht` via `coopMeld`). Roep hem op de host aan in de afhandeling van `trek` vóór `bestuurGebruik`; geeft hij `true`, dan niet uitstappen. Het prompt van de gast (laden, lossen) via de bestaande promptregel van EXTRA. Geld: de verkoop gaat via `loopbaanVerdien` van de host en deelt zoals elke verdienste | `boerderijwereld.js`, `coopnet.js` (host-afhandeling van `trek`), `boerderijwereld_test.mjs` | M |
| Twee machines op twee percelen zetten steeds het actieve perceel om | `S.werk`, `bd.actief` en `b.veld` bestaan maar één keer; `werkStapWereld` roept `zetActief` bij elk ander perceel | `S.werk` per perceel (een `Map` op perceel-id) en de regels per perceel laten werken: een `metVeld(b, id, fn)` in `boerderij.js` die `syncVeld` tijdelijk naar dat perceel zet, `fn` uitvoert en terugzet, zonder melding. `werkStapWereld` gebruikt dat in plaats van `zetActief`; de melding "De boerderij werkt nu op ..." vervalt | `boerderij.js`, `boerderijlive.js` (`neemTaak`, `rondAf` met een veld-id), `boerderijwereld.js`, test met twee rigs op twee percelen | M |
| Eén schuur: de tweede oogst wacht op de eerste levering | `b.schuur` is één vracht | Zie Akkerlus taak 4: wat niet in de schuur past naar de opslag van het eigen erf | `boerderij.js`, `boerderijlive.js`, `boerderijwereld.js` | M |
| Bijbanen `boerderij`, `balenrit`, `melkrit`, `suikerbieten` zijn N | Geen regel in `coopbijbaan.js`, dus `samenStatus` valt terug op nee | Het vrachtpatroon (bijrijder die met E helpt laden en lossen) bestaat al voor `vracht`: een regel per baan in `BIJBAAN_REGELS` plus de haak `positie`/`actie` in de baan zelf | `coopbijbaan.js`, de vier `sidejob_*.js`, `coopstatus.js` | S per baan |
| Medeboer: vee voeren en melken, hofwinkel, contracten | Vee, winkel en contracten lezen alleen de eigen opslag; een gast ziet de koeien niet (`herdsVisible`) | De gast doet de klus in de wereld van de host: de E-prompt bij de stal (zie Vee taak 1) werkt voor iedereen in de sessie en schrijft in de opslag van de host (`doeDierklus` op de host, het xp naar de gast via `coopDeel`). Koeien via EXTRA zoals de velden (#985: `registreerVelden` heeft het patroon). Hofwinkel en contracten blijven van de eigenaar van de boerderij; de gast krijgt zijn deel van de verkoop | `herdchores.js`, `bezitlive.js`, `herdview.js`, `coopextra.js`, `boerderijwereld.js` | M |
| Een gast ziet geen koppelprompt en geen stand van hef en aftakas | `bepaalPrompt` en `boerderijHudStand` stoppen bij `coopRole === 'client'` | De host stuurt per gast-bestuurder de rig-stand mee (hef, aftakas, werktuig, lading, taak en voortgang: 6 bytes) via EXTRA; de gast toont dezelfde HUD-strook | `boerderijwereld.js`, `coopextra.js`, `farmhud.js` | S-M |
| De eigen boerderij van een gast in de wereld van de host | `boerderijgast.js` is een balk met Spatie | Na 0.70 (L, #1380) | | L |

Met de eerste twee regels en de bijbanen kunnen twee spelers in 0.70 echt samen een bedrijf draaien: de een ploegt perceel A, de ander oogst perceel B en rijdt de aanhanger naar de afnemer. De medeboer op de hoeve maakt het rond.

## Nog niet bekeken

- Samen spelen met een echte gast in het spel (alleen code, tests en de Samen-spelen-audit).
- De rangmomenten en de schenkingsscène in beeld (de schenking is in de run met `schenkHoeveCompleet` nagebootst; het erf van de hoeve stond in beeld (beeld 20), de koeien op de wei waren 's nachts niet te zien).
- Het cultiveren in beeld (zie hierboven), het spuiten en de maaier op gras.
- Het stuurgevoel van de trekker met aanhanger over de weg (de machines zijn kinematisch over de rijen en naar de afnemer gezet).
- Personeel en verpachten in beeld (de AI-werkers op het veld).
- De bietenoogst-bijbaan in beeld (deze ronde niet; de scorekaart-agent bijsystemen speelt de bredere werk-geld-lus).
- Geluid van het veldwerk (alleen dat de haken er zijn: `sfxEvent` bij koppelen en per klus).
