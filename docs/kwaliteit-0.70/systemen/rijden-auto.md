# Systeemaudit 0.70: auto rijden, stelen, garage, tuning, bezit en boetes

Kwaliteitsronde 0.70 (#1460), spelsysteem-audit. Branch `au-rijden-auto-09-12` (vanaf origin/main 5caaeda3f).
Pakket: rijden (`vehicle.js`, `gearbox.js`, `indicators.js`), stelen (`vehicle/enter.js`, `carjackvictim.js`, pandjeszaak in `shops.js`),
schade en wrakken (`vehicledamage.js`, `vehiclewreck.js`, `wrakopruim.js`), garage en overspuiten (`garages.js`, `heatcooldown.js`),
tuning (`tuningplan.js`, `vehiclelook.js`, `tuningworkshopui.js`), eigen voertuigen en dealers (`ownedvehicles.js`, `shopdata.js`, `garageui.js`),
parkeergarages (`parkeergarage.js`, `garageplan.js`), boetes en flitspalen (`offences.js`, `flitspaal.js`, `trafficlaw.js`).

**Niet dubbel.** Rijgevoel, camera, instappen met Y, schadeniveau, pop-in en AI-verkeer staan in de scorekaart `kw-voertuigen-09-12`
(`docs/kwaliteit-0.70/voertuigen.md`). De geldkraan van gejatte auto's staat in `au-werk-kader-09-12`. De gratis bezorging van een kwijt
voertuig via een safehouse staat in `au-bezit-09-12`. Politie en gezocht staan in `au-vechten-misdaad-09-12`. Hier gaat het om doel, lus,
beloning en samenhang per systeem.

**Hoe bekeken.** Alleen code en tests: **nog niet bekeken in het spel**. Er is geen Electron-run gedaan (slots schaars, het rijden zelf is in
kw-voertuigen gemeten). 26 tests gedraaid, allemaal groen: `flitspaal` 16, `offences` 17, `carjackvictim` 41, `garage_draaien` 20,
`garage_schade` 46, `garagetoestand` 9, `gearbox`, `heatcooldown` 2, `indicators` 13, `tuningplan` 144, `tuningdraft` 102, `tuningworld` 594,
`vehicle_steal` 9, `vehicle_wreck` 15, `wrakopruim` 14, `vehicledamage`, `vehicleenter` 4, `beleidswinkel` 13, `garageplan` 201,
`home_garage` 7, `vehiclelook` 1020, `pandinruil` 10, `fines` 13, `lekkeband` 3, `garagepics` 570, `garagepreview` 123.
`garage_kopen` en `garage_zone` slaan zichzelf over (geen `game/world` in deze worktree).

## Cijfers

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Auto rijden (versnellingsbak, richtingaanwijzers) | 4 | 4 | 3 | 3 | 4 | 4 | POLISH |
| Voertuig stelen (instappen, bestuurder, pandjeszaak) | 4 | 4 | 4 | 2 | 3 | 3 | POLISH |
| Schade en wrakken | 3 | 4 | 4 | 3 | 4 | 4 | POLISH |
| Garage: repareren, overspuiten, platen | 4 | 4 | 4 | 2 | 4 | 2 | POLISH |
| Tuning (onderdelen, opvoeren, pimpen) | 2 | 4 | 4 | 2 | 2 | 3 | HALF |
| Eigen voertuigen en dealers | 3 | 4 | 4 | 2 | 4 | 4 | POLISH |
| Parkeergarages | 1 | 3 | 3 | 1 | 1 | 1 | HALF |
| Verkeersboetes en flitspalen | 2 | 3 | 3 | 2 | 3 | 1 | POLISH |

Telling: AF 0, POLISH 6, HALF 2, KAPOT 0.

## Het grote beeld

Het rijden zelf en het stelen zijn diep en kunnen zich meten met de referentie. Je kunt elke stilstaande auto jatten, ook een auto met
bestuurder. De bestuurder wordt boos, rent je na, klopt op het raam, belt 112 en haalt zijn auto later terug (`carjackvictim.js`).
Bijrijders vluchten. Een getuige meldt de diefstal, en een ander voertuig of overspuiten laat de politie je sneller kwijtraken.
Schade heeft fasen: deuken per zone, losse onderdelen, een lekke band, brand en een explosie. Henk belt als je eigen auto er slecht aan toe is.

Wat ontbreekt, is een reden om geld in auto's te steken. Alles is goedkoop tegenover wat de speler verdient (vrij spelen: ongeveer
1.334 euro per uur, `scripts/lib/economiesim.mjs`):

- **Tuning:** alle onderdelen samen kosten ongeveer 400 euro, volledig opvoeren ongeveer 1.585 euro.
- **Garage:** overspuiten kost 60 euro en wist alle vijf sterren. Andere platen kosten 90 tot 290 euro en zijn daarmee altijd duurder dan overspuiten.
- **Boetes:** een flitspaal kost 10 tot 25 euro.

Tuning heeft ook geen podium. Het autotreffen (`tuningmeet.js`) is alleen decor: je kunt er je auto niet laten zien en verdient er niets mee.

## Taken per systeem

### Auto rijden (POLISH)
- Alles uit de scorekaart kw-voertuigen (boomwacht van de volgcamera, instappen met Y, eerste persoon, synthgeluid). Hier niets dubbel.
- **Spec ontbreekt.** `mechanica.md` heeft geen sectie over rijden, stelen, garage, schade of boetes. Alleen Autotuning staat erin.
  Voeg een korte sectie "Voertuigen en verkeer" toe met doel, regels, getallen (CRASH_DAMAGE_SCALE 0,32, prijzen, boetes), bestanden en tests. S, nieuw.

### Voertuig stelen (POLISH)
- **Geldkraan.** Een gejatte auto verkopen kent geen limiet: sport 450, politie 500 (`shops.js` RESALE, `pandSections`).
  De parkeergarages zetten er ruim vijftig auto's klaar. Zie werk-kader voor de oplossing (bijvoorbeeld een dagquotum of een bestellijst van de heler). M, bestaand (werk-kader).
- **Niets na het jatten.** Een gejatte auto kun je niet houden: er is geen "zet in je garage" zoals in de referentie.
  Dat is een keuze. Leg hem vast in de spec en zeg het bij de eerste diefstal ("houden kan niet, verkopen bij Pand & Poen wel"). S, nieuw.
- **Bijbaanvoertuigen.** Niet nagegaan of de wagen van een bijbaan (taxi, bezorgbus) bij Pand & Poen te verkopen is. Die krijgt
  `stolenByPlayer` zodra je erin zit (`shops.js:2215`), en alleen `missionCar`, `playerOwned` en `isHeroCar` zijn uitgezonderd. Controleren. S.

### Schade en wrakken (POLISH)
- De balans (te mild) staat in kw-voertuigen, punt 4. Hier alleen de samenhang: reparatie kost bij de Garage maximaal ongeveer 150 euro
  plus onderdelen (`economy.js repairCost`). Bij de tuningwerkplaats kost "Deuken eruit" altijd 35 euro, hoe groot de schade ook is
  (`shops.js workshopSections`). Twee prijzen voor dezelfde dienst, en de goedkope wint altijd. Maak er één prijsregel van. S, nieuw.

### Garage: repareren, overspuiten, platen (POLISH)
- **De politie kan meekijken.** Het garagemenu wist sterren, ook als de politie je net heeft gezien. Winkels, het pashokje en het safehouse
  gaan juist op slot bij `policeWatching` (`shops.js:663`, `safehuizen.js:64`); `garages.js garageMenu` en `paintShop` controleren dat niet.
  Zo kun je met vijf sterren en een auto achter je de bay in rijden en voor 60 euro schoon weer naar buiten. Pas dezelfde regel toe:
  "Henk doet de deur niet open met de politie erachter". S, nieuw (balans, licht ontwerp: reviewer-panel).
- **Platen zijn zinloos.** Overspuiten (60 euro) wist alles en is altijd goedkoper dan platen (`economy.js platesCost`: 40 + 50 per ster).
  Mogelijke oplossing: overspuiten wist hoogstens twee sterren, platen alles, of de prijs van overspuiten groeit ook per ster. S, nieuw.
- **Samen spelen.** Een gast heeft een eigen gezocht-niveau (`coopgezocht.js`), maar geen garagemenu. `tryGarageInteract` draait niet in
  `updateGastLokaal` (`main.js:1455`) en Spuit & Klaar zegt "alleen in je eigen spel" (`shops.js:708`). Een gast kan dus niet repareren
  en geen sterren kwijtraken bij een garage; dat lukt alleen in de missiestap 'garage'. Repareren en platen komen niet in de wereld van
  de ander terecht, dus een lokale regel (eigen geld, schade of sterren via een bericht naar de host) is verdedigbaar. Zet het nu als
  "nee" in `docs/COOP-GAST.md` (daar staan alleen kopen en tuning) of bouw het. M, nieuw.

### Tuning (HALF)
- **Geen doel.** Prestatie-onderdelen tellen alleen in races, het uiterlijk nergens. Het autotreffen is decor: eigenaars praten, je
  kunt meedoen noch winnen. Binnen de huidige scope: laat het treffen een kleine keuring per avond doen (look-code tegen het thema van
  die dag, beloning in geld of een prestatie), of verbind de onderdelen met de straatraces (een klasse per opvoerniveau). M, nieuw.
- **Te goedkoop.** Alle onderdelen samen kosten ongeveer 400 euro (`tuningplan.js OPTIONS` 9 tot 80 euro), volledig opvoeren 1.585 euro
  (`shops.js CAR_UPGRADES`). Na twee uur spelen heb je alles. Meer prijstrappen (een tweede turbo, een racepakket) of prijzen die
  meeschalen met de auto passen bij het spaardoel uit werk-kader. M, nieuw.
- **Upgrades aan een gejatte auto** zijn toegestaan, met de waarschuwing "blijven er niet aan hangen". Dat is correct, maar geld weggooien
  zonder tweede druk. Vraag dan een bevestiging (zoals bij verkopen). S, nieuw.

### Eigen voertuigen en dealers (POLISH)
- **Waarom kopen?** Een eigen auto heeft tuning, bezorging met de telefoon (10 euro), geen getuige en geen sterren. Dat is goed, maar het
  winkeltekstje zegt het nergens. De duurste auto kost 2.400 en de heli 5.500, terwijl een gejatte sportwagen gratis is. Zet het verschil
  in de dealertekst ("van jou: tuning blijft, Henk belt, geen politie"). S, nieuw.
- **Plafond.** Na ongeveer 40 uur is er geen auto meer om naar toe te sparen (zie werk-kader). Dat geldt hier ook. Bestaand (werk-kader).
- **Kwijt voertuig gratis via het safehouse:** zie bezit. Bestaand (bezit).

### Parkeergarages (HALF)
- **Geen doel.** Twee ondergrondse hallen (Forum, Ossenmarkt) met ruim vijftig auto's om te jatten. Je kunt er je eigen auto niet
  neerzetten, het kost niets, er staat geen uitleg bij en er is geen eigen kaarticoon gevonden (alleen het facilitylabel
  'Parkeergarage', `facilities.js:76`). Ze zijn ook geen schuilplek voor de politie (`parkeergarage.js` kent `wanted` niet).
  Kies één rol binnen de bestaande scope: een schuilplek (sterren koelen sneller af, zoals een pand) of de plek waar je eigen auto's
  staan. Zet hem daarna op de kaart, met een tip. M, nieuw.
- **Alleen voor de opener.** `parkeergarage.js` gebruikt overal `hoofdspeler(w)`. Een gast kan de poort niet in en wat er gebeurt als
  de opener met een gast als bijrijder naar binnen rijdt, is niet getest (de hal bestaat alleen bij de opener). Leg het vast als "N" in
  `coopstatus.js` en `docs/COOP-GAST.md`, of maak de hal lokaal per speler. M, nieuw.

### Verkeersboetes en flitspalen (POLISH)
- **Gefixt:** zie hieronder.
- **Bedragen zonder gewicht.** Een flitspaal kost 10 tot 25 euro (`economy.js SPEED_FINE`), en dan pas na een waarschuwing per paal.
  Door rood rijden kost 50, tegen het verkeer in 60 en te hard 45 (`offences.js`), alleen als er een agent kijkt. Bij ongeveer 1.334 euro
  per uur doet geen boete pijn. Dat is satire, geen leed, maar maak de flitspaal minstens gelijk aan de andere boetes (45). S, nieuw (eigenaar).
- **Flitspalen staan elke sessie ergens anders** (`initFlitspaal` met `Math.random`). Je kunt ze dus niet leren kennen en een gesloopte
  paal staat na het laden gewoon weer ergens. Gebruik een vast zaad per weg. S, nieuw.
- **Samen spelen.** Flitspaal, boetes en de mobiel achter het stuur draaien alleen bij wie het spel opende (`main.js` updateGameplay).
  Een gast krijgt nooit een boete. Dat staat niet in `coopstatus.js` of `docs/COOP-GAST.md`. Vastleggen als "nee", of lokaal maken
  (eigen geld, eigen beleid). S, nieuw.

## Gefixt in deze branch (commit c3b24c732)

- **Flitspaal volgt het beleid en de vrijstellingen** (`flitspaal.js`). Het "Soepel flitsbeleid" uit de beleidswinkel (#492, 250 euro)
  verlaagde elke verkeersboete, maar niet die van de flitspaal zelf. Nu wel (25%). De flitspaal flitste ook tijdens een missie, een
  bijbaan, met zwaailicht en in een politieauto of bus. Hij gebruikt nu dezelfde `exempt()` als de andere boetes. De melding zei "u reed"
  na een waarschuwing met "je reed": nu overal "je". Bedrag met `euro()`.
- **`trafficlaw.js charge`**: bedrag met `euro()`.
- **Werkplaats en lekke band** (`shops.js workshopSections`). "Deuken eruit" stond op "Mankeert niks" bij een lekke band (spijkermat of
  scherven laten de gezondheid op 100%) en plakte de band ook niet. Nu wel.
- Tests: `node --check` op de drie bestanden, `flitspaal` 16/16, `offences` 17/17, `beleidswinkel` 13/13, `fines` 13/13, `lekkeband` 3/3,
  `garage_schade` 46/46, `clothing`, `garagepics`, `garagepreview`, `m05_winkelpad`: groen. De flitspaal zelf heeft geen Node-test
  (`flitspaal.js` laadt THREE van een CDN); de regel `flitspaalrules.js` is ongewijzigd.
- Samen spelen: alleen lokaal; er verandert niets over het net.

## Nog niet bekeken (alleen code en test)

Alles in dit document: er is geen Electron-run gedaan. Concreet niet gezien: het garagemenu met de politie erachter, de pandjeszaak met
een gejatte auto, een flitspaal en de nieuwe melding, de werkplaats met een lekke band, de parkeergarage (in- en uitrijden, de hal),
het autotreffen, de tuningwerkplaats-UI, en Samen spelen live (alleen code gelezen).
