# Vloot: eigen modellen per echte klasse en de vlootverdeling

Wens van de eigenaar (19-12): "baseer je voor de voertuigen ook zoveel mogelijk op echte modellen, zonder hun design te stelen, maar net
zoals GTA; in de stijl/basis zoals we die via het vehicle pack binnen hebben." Issue en voortgang: #1460 (kwaliteitsronde) en het
issue "Voertuigen: eigen modellen per echte klasse en echte vlootverdeling". Dit document is de naslag; de getallen staan in
`game/js/fleetdata.js`, de modellen in `game/js/vehicle_catalog.js`.

## Aanpak (GTA)

Per echte voertuigklasse een **eigen verzonnen model** met een eigen merk- en modelnaam, met de herkenbare verhoudingen van de klasse
(wielbasis, overhang, daklijn, hoogte, dakreling, uitlaten) maar nooit het exacte design, de grille, het embleem of de kenmerkende lijnen
van een echt model. De namen zijn Groningse streekwoorden met een knipoog (Kardinge Mussie, Hogeland Knuffel, Oldambt Zuinigaard);
`scripts/verboden_automerken.mjs` houdt ongeveer 450 echte merken en modellen buiten de speltekst, ook namen die er een letter vanaf
zitten. De carrosserieën komen uit het CC0-autopakket van Quaternius (`game/js/models/qcars.js`, `docs/MODEL-LICENTIES.md`); elk model
is een eigen getekende maat op een van die rompen, met onze deuren, wielen, interieur en schade (de hybride bouwer van 23-11).
Geen nieuwe downloads.

Wat een model eigen maakt (`trek` in de catalogus, `game/js/vehicle_traits.js`): de maat (lengte, breedte, hoogte, dus ook de wielbasis),
de koplamprand (ring, smalle balk of blok), een ledstrip achter, een bumperlip, een of twee uitlaten, een dakreling, zwarte spiegelkappen,
het velgontwerp (vijf of tien spaken, gesloten plaat, brede spaken) en een kentekenhouder. Een oudere generatie (bouwjaar vier jaar of meer
voor de eerste verkoop van het huidige ontwerp) is korter, smaller en een tikje hoger, met ronde lampen en zonder ledstrip.

## Audit: de 24 modellen van voor 19-12 tegenover de echte vloot

| Klasse (echte vloot) | Voor 19-12 | Nu |
| --- | --- | --- |
| Stadsauto's (A-segment) | geen; de ene hatchback was ook de stadsauto | 3 eigen modellen (kort, hoog) |
| Compacte hatchbacks (B) | de hatchback, 4,3 m | 3 modellen, 4,0 tot 4,1 m |
| Middenklasse hatchbacks (C) | idem | 3 modellen, 4,3 tot 4,4 m |
| Stationwagens | 1 model | 2 modellen met dakreling |
| Sedans | 1 model | 2 modellen (Voorzitter en Raadsheer) |
| SUV's en crossovers | 1 model | 3 modellen (compact tot groot) |
| Elektrische auto's | de hatchback met een ev-neus | 2 modellen met eigen neus en ledstrip |
| Bestelbussen | 1 model (5,0 m) | 3 maten: 4,5, 5,0 en 5,8 m |
| Taxi's | 1 model | 2 modellen |
| Politie | 1 compacte auto met streep | 3 uitvoeringen (compact, stationwagen, SUV) met Battenburg-patroon en lichtbalk |
| Pick-ups | 1 (eigen bouwer) | ongewijzigd; open punt |
| Ambulance, bakwagen, tankwagen, foodtruck | 1 elk | ongewijzigd |
| Stadsbus en midibus, trein | 1 elk | ongewijzigd; de treinkleuren zijn eigen (geen operator van echt) |
| Trekkers, maaidorser, laadmachine, quad | 1 elk | ongewijzigd |
| Brandweerwagen en vuilniswagen | **bestonden niet** | 2 vormen op het bakwagen-chassis (`vehicle_truck_variants.js`), zeldzaam in het verkeer |
| Streekbus van 12 m, trein met een eigen operator | bestaan niet | open punt (zie onder) |
| Fietsen, scooters, motoren, boten | 12+ fietstypen, scooter, moped, 3 motoren, 10 bootsoorten | ongewijzigd |

## De verdeling (fleetdata.js)

- **Soort per wijkprofiel** (`KIND_GEWICHT`): in de studentenwijk roestbakken en stadsauto's, in de villawijken SUV's, sedans, stationwagens
  en elektrisch, op bedrijventerreinen bestelbussen en vrachtwagens, in het centrum taxi's, bezorgbussen en kleine hatchbacks. De
  standaardwijk volgt grofweg het Nederlandse wagenpark: ruim 40% hatchbacks (stad, compact, midden, elektrisch en roestbakken samen), een zesde SUV, een tiende stationwagen, 8% sedan, 13% bestel- en bezorgbussen.
- **Aandeel per wijkprofiel** (procent van het verkeer, uit `KIND_GEWICHT` en `HATCH_MIX`; de rest is pick-up, sport, taxi, vracht, tokkie):

  | Soort | standaard | student | chic | bakfiets | industrie | centrum |
  | --- | --- | --- | --- | --- | --- | --- |
  | Stadsauto | 8,2 | 12,8 | 0,6 | 10,6 | 1,9 | 12,2 |
  | Compacte hatchback | 11,7 | 10,2 | 1,8 | 10,6 | 3,8 | 8,5 |
  | Middenklasse hatchback | 9,3 | 2,6 | 3,7 | 5,3 | 3,8 | 3,7 |
  | Stationwagen | 10,3 | 4,1 | 17,6 | 26,5 | 3,8 | 6,7 |
  | Sedan | 7,7 | 4,1 | 17,6 | 8,5 | 3,8 | 8,9 |
  | SUV | 16,3 | 3,1 | 26,4 | 6,4 | 3,8 | 4,4 |
  | Elektrisch | 6,9 | 3,1 | 17,6 | 12,7 | 1,9 | 11,1 |
  | Bestelbus en bezorgbus | 12,9 | 9,2 | 2,6 | 12,8 | 47,7 | 28,9 |
  | Roestbak | 4,3 | 40,9 | 0 | 3,2 | 0 | 0 |
  | Taxi | 1,7 | 1,5 | 0 | 0 | 0 | 10,0 |
  | Vrachtwagen | 1,3 | 0 | 0 | 0 | 21,0 | 0 |

- **Hatchback-klasse** (`HATCH_MIX`): stad, compact en midden per wijkprofiel (in het centrum de helft stadsauto's, in de villawijk 60% midden).
- **Kleur** (`KLEUR_AANDEEL`): grijs 28%, zwart 22%, wit 17%, blauw 13%, rood 8%, groen 4%, beige 4%, overig 4%; per wijk een neiging
  (`KLEUR_NEIGING`: de studentenwijk verbleekt, de villawijk zwart en wit); een bestelbus is voor 55% wit, een taxi zwart of wit.
- **Leeftijd** (`LEEFTIJD`): 20% tot 3 jaar, 22% van 4 tot 7, 24% van 8 tot 12, 19% van 13 tot 17, 15% van 18 tot 24; gemiddeld ruim elf
  jaar. De leeftijd bepaalt de generatie (oud of nieuw ontwerp) en het vuil en de roest (`vehiclewear.js`: vanaf 12 jaar een beetje, vanaf 18 vol).
- **Geparkeerd**: dezelfde verdeling zonder taxi's, bezorg- en vrachtwagens. Een gebakken blok bewaart een voorbeeld per modelobject
  (`parked3d.js`), dus elk wijkprofiel heeft een vast zwembad van 48 voorbeelden (quotumverdeling over soort, klasse, kleur en leeftijd,
  daarom de fout van hoogstens een auto per categorie); een vak kiest er een op de hash van zijn plek: dezelfde straat heeft altijd dezelfde auto's.

`scripts/fleet_distribution_test.mjs` trekt 20.000 auto's per wijkprofiel en toetst soort (2 procentpunt), kleur (1,5), leeftijd (4) en
hatchmix, plus het zwembad en het determinisme. Fietsen, bussen en trekkers volgen hun eigen tabellen (`trafficfleet.js`,
`streetlifedata.js`, `countrylife.js`) en zijn hier niet herverdeeld.

## Samen spelen

Het model volgt uit het voertuig zelf, dus niemand hoeft iets te synchroniseren behalve wat al in de snapshot zit. In het uiterlijkrecord
van `net/codec.js` komen achter de tuning-code drie bytes: het versieveld (`KATALOOG_VERSIE`), de **modelcode** (1 byte: modelnummer in de
bovenste zeven bits, generatie in het laagste) en de leeftijd in jaren (voor het vuil). Een ouder spel slaat het veld over via de lengte
van het record; een gast met een onbekende versie tekent een gewone auto van de soort. De wereld is van wie het spel opende (de
verkeerskeuze), een gast ziet hetzelfde model en dezelfde kleur, er is geen per-speler-voortgang. Test: `scripts/vehicle_catalog_test.mjs`
(de rondreis door de codec) en de bestaande coöp-voertuigtests.

## Bewijs zonder beeld

- `scripts/vehicle_catalog_test.mjs`: per model en generatie gebouwd (knopen, meshes en materialen binnen het budget van `scenebudget_test.mjs`,
  vier wielen waarvan twee sturend, deuren met een echt gat, kenmerken aanwezig, lichtbalk bij de politie, wielen draaien), namen tegen de
  verboden lijst (ook bijna-gelijke klank), silhouetten onderling verschillend, de modelcode door de codec.
- `scripts/fleet_distribution_test.mjs`: de verdeling.
- `docs/voertuigen-galerij.html`: alle modellen als SVG-zijaanzicht uit de echte geometrie (gegenereerd door `scripts/voertuigen_galerij.mjs`,
  geen beeld van het echte spel).

## Open punten

Een 12 m-streekbus, een treinstel met een eigen operator (intercity en sprinter), een ambulance-bus in een tweede maat, een containerwagen en een trekker-oplegger ontbreken als model; elk is een nieuwe bouwer of variant met register-, winkel- of spawnregels, een coöp-regel (`vehicleregister.js`) en een eigen issue. De brandweer en de vuilniswagen hebben geen eigen register- of winkelregel (ze rijden alleen mee in het verkeer; je kunt ze jatten als elke auto). De bestelbus heeft nog één hoogte (de bouwer kent
een dakhoogte); de pick-up en de trekkers hebben nog geen eigen varianten. Nog niet bekeken: de modellen in het echte spel (alleen
geometrie en SVG-zijaanzichten; geen Electron, afspraak van deze ronde).
