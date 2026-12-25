# Voertuigruiten en interieurs (#1739, #1460)

Melding van de eigenaar (19-12): "de ramen van auto's zijn niet doorzichtig, dus je kunt niet naar binnen kijken" en "hebben alle voertuigen al een eigen interieur?".
Dit document is de inventaris (gemeten met `node scripts/voertuig_inventaris.mjs`, zonder GPU), wat er is veranderd en wat nog ontbreekt.
De cijfers hieronder zijn gemeten in Node of uit de code gelezen. Wat in beeld is bekeken staat in de comments van #1739.

## Bevinding in een zin

Het interieur van buiten bestond al voor bijna alle auto-achtige voertuigen (`cabin3d.js`, een gedeelde mesh per voertuig tot 64 m); het glas (dekking 0,62, bijna zwarte tint 0x2b3740) en een donkere binnenkant maakten het onzichtbaar. De hoofdoplossing is dus het glas en de helderheid van de binnenkant, plus bekleding en rommel per voertuig, en het zware interieur in de geparkeerde auto's vervangen door dezelfde cabine.

## Inventaris per voertuigtype

Kolommen: (i) eigen voertuig, eerste persoon: bestuurdersplaats, dashboard, stuur, stoelen (`carinterior.js`, `carinteriorlayout.js`, `cockpitlayout.js`); (ii) is het interieur van buiten te zien bij NPC-, geparkeerde en andermans voertuigen (Samen spelen: dezelfde code op elke client); (iii) bestuurder of passagiers aanwezig; (iv) glas doorzichtig (na deze wijziging); (v) LOD. Driehoeken van het interieur van buiten op 5, 25 en 50 m (niveau 0, 1, 2 van `cabin3d.js`).

Het voertuigmodel heeft LOD (`vehiclelod3d.js`, soort `vehicle` in `lodregistry.js`): niveau 0 tot 42 m, niveau 1 tot 100 m (zonder interieur, naden en kleine delen), niveau 2 een silhouet; weg voorbij 450 m. De cabine van buiten heeft eigen afstandsniveaus: tot 14 m vol, tot 38 m midden, tot 64 m alleen vloer en blokken, daarbuiten niets.

| Type | (i) eigen, eerste persoon | (ii) van buiten door de ramen | (iii) mensen | (iv) glas | Interieur 5/25/50 m | Bestanden |
|---|---|---|---|---|---|---|
| Hatchback, sedan, stationwagen, SUV | ja | ja (ook geparkeerd, nieuw: cabine niveau 1 in het blok) | NPC: bestuurder, soms bijrijder (kans 18 tot 30 procent); geparkeerd: soms een wachtende (8 procent) | ja, helder | 248 / 116 / 50 | `cabin3d.js`, `carinterior.js`, `occupants.js` |
| Sportauto | ja (eigen stoelen, rolbeugel, geen achterbank) | ja | idem (12 procent) | ja | 248 / 92 / 38 | `carinteriorlayout.js` klasse sport |
| Held-auto (escort), pickup, roestauto, elektrisch | ja | ja | idem | ja | 248 / 116 / 50 | pickup en roest: eigen bouwer; de rest hybride |
| Taxi | ja, plus `ritcabine3d.js` voor de taxi van de rit | ja: taxameter, scheiding, donker leer | NPC: bestuurder, bijrijder 50 procent | ja | 380 / 116 / 50 | `carinteriorlayout.js` klasse taxi |
| Politieauto | ja | ja: kooi achter de voorstoelen | idem (55 procent) | ja | 440 / 116 / 50 | klasse politie |
| Bestelbus, geldwagen | ja | deels: cabine ja, laadruimte dicht (alleen een wand) | NPC: bestuurder | getint (bestelbus), donker (geldwagen) | 248 / 92 / 38 | klasse bestel |
| Ambulance | ja | deels: cabine ja, laadruimte alleen een wand en de sirenebediening | NPC: bestuurder | getint | 248 / 92 / 38 | klasse ambulance |
| Bakwagen, tankwagen | ja | ja: cabine met slaapbank, boordcomputer; geen lading | NPC: geen bijrijder; tankwagen heeft een eigen LOD | ja | 260 / 92 / 38 | klasse vrachtwagen |
| Foodtruck, snackwagen | ja (cabine) | deels: cabine ja, de verkoopruimte achterin nee | cabine | ja | 248 / 92 / 38 | klasse vrachtwagen |
| Trekker-limo (Jelle) | ja | ja (klasse auto, limoStoel in `seating3d.js`) | bestuurder, passagiers | ja | 176 / 116 / 50 | |
| Trekker | ja (cockpit) | ja | bestuurder | ja | 260 / 92 / 38 | `cockpitlayout.js` |
| Maaidorser, laadmachine | ja (cockpit) | ja | bestuurder | kleine ruitjes | 236 / 68 / 26 | `cockpitlayout.js` machine |
| Quad | nee (open, berijder) | nvt, open | berijder | nvt | geen | `hasCarInterior` sluit hem uit |
| Gelede bus, midibus | ja (klasse bus) | ja: passagiersruimte met stoelen, stangen en reizigers (`businterieur3d.js`, tot 85 m) | bestuurder en reizigers | ja | eigen LOD 20 / 45 / 85 m | `businterieur3d.js`, `businterieur.js` |
| Tram | geen model in de wereld (alleen verwijzingen in `vehicledoors.js`, `occupants.js`) | nee | nee | nee | nee | |
| Trein (locomotief, rijtuigen) | ja: machinistencabine en rijtuig (`treininterieur.js`, `treincabine.js`) | nee: alleen gebouwd voor de trein die je rijdt of waarin je zit; NPC-treinen zijn van buiten leeg achter de ruiten (ruitdekking 0,5) | machinist, reizigers binnen | ja (0,5), niets erachter | nvt | `railway3d.js`, `treininterieur.js` |
| Fiets, bakfiets, fatbike, step, bromfiets, motor | nvt, open | nvt: de berijder zit zichtbaar (`bikerider.js`) | berijder | geen ruiten | geen | `vehicle_bike.js`, `vehicle_scooter.js` |
| Kar met paard, politiepaard | nvt | nvt | ruiter | nvt | geen | |
| Helikopter | ja (cockpit) | ja: bel met stoelen en instrumenten | piloot | ja, kap 0,32 (was 0,45) | 214 / 94 / 38 | `heli3d.js`, `cockpitlayout.js` |
| Vliegtuig | ja (cockpit) | ja | piloot | ja, kap 0,32 (was 0,42) | 216 / 96 / 38 | `plane3d.js` |
| Luchtballon | mand (geen cabine) | nvt | passagiers in de mand | nvt | geen | `balloonride3d.js` |
| Boten met roef of stuurhut: sloep (roef), kajuitboot, rondvaart, spits, kempenaar, zeeschepen, sleper, skûtsje, zeilboot | ja (stuurhut of kuip) | ja: `bootinterieur3d.js` | schipper en passagiers | ruiten van de roef ja | eigen LOD | `bootinterieur3d.js`, `bootinterieur.js` |
| Open boten: watertaxi, kano, kajak, waterfiets, rubberboot, dinghy, sup, skiff, acht, roeiboot | nee, open | nvt: bemanning zichtbaar | bemanning | geen of een klein scherm | geen | |

Samenvatting: van de 18 rijen met een bestuurders- of passagiersruimte hebben er 13 een interieur van buiten (ja), 3 deels (bestelbus en geldwagen, ambulance, foodtruck: cabine wel, laadruimte niet) en 2 niet (de trein van de NPC, en de tram, die geen model heeft). Zonder bestuurdersruimte (open: fiets, motor, quad, paard, open boten, ballon) is het niet van toepassing.

## Wat is veranderd

Glas (`game/js/voertuigglas.js`, pure waarden; `models3d_vehicles.js`):

| Variant | Wie | Dekking dag | Dekking nacht | Was |
|---|---|---|---|---|
| standaard | personenauto's, taxi, politie, vrachtwagen, bus, trekker | 0,30 | 0,62 | 0,62 dag en nacht |
| getint | bestelbus, ambulance | 0,56 | 0,78 | 0,62 |
| donker | geldwagen | 0,84 | 0,90 | 0,62 |

- De glastint is lichter blauwgrijs (0x6c8797, was 0x2b3740), de ruwheid 0,5 (was 0,55) en de omgevingsweerkaatsing 0,3 (was 0,12): een zacht reflecterende ruit, zonder een nieuw programma. De variant zit in de materiaalkleur (tint) en de dekking.
- Dag en nacht: `syncCabins` (voertuigen binnen 64 m) en `setParkedGlowNight` (geparkeerde blokken) zetten de dekking op een raster van 0,1 daglicht; de dekking verandert dus hooguit tien keer per dag-nachtovergang en kost geen werk per frame. Beschadigd glas telt `+0,4 x schade` erbij, met de bestaande bovengrens 0,82; een wrak houdt zijn open glas (0,14).
- Materialen: het glas blijft per voertuig een eigen materiaal (schade, wrak en LOD-kopieën zetten het om, zoals voorheen); alle waarden komen uit drie gedeelde variantentabellen. Het aantal materialen per voertuig is niet gestegen (hatchback: 11).
- Sortering: het glas is transparant met `depthWrite: false`; de cabine en bestuurder zijn ondoorzichtig en worden in de opaque pass getekend (renderOrder 11), dus ze verdwijnen niet achter het glas. Geen alphaTest, geen extra vlakken: geen z-fighting erbij.
- Heli en vliegtuigkap: 0,32 (was 0,45 en 0,42).
- Niet gedaan: de voorruit iets donkerder dan de zij- en achterruiten. De romp heeft één glasgroep voor alle ruiten; apart tinten vraagt een aparte groep in elke bouwer en elke hybride rol (inschatting M).

Interieur (`cabin3d.js`, `voertuigbekleding.js`, `carinterior.js`):

- Bekleding per voertuig (zwart, grijs, beige, roodbruin) uit een hash van het voertuignummer; rommel in drie van de vijf gevallen: een tas op de bijrijdersstoel, een jas of een kratje op de achterbank (anders niets). Alleen klassen zonder eigen stof (auto, bestel, vrachtwagen); taxi, politie, sport en ambulance houden de hunne. De eigen auto in eerste persoon (`carinterior.js`) gebruikt dezelfde bekleding en indeling (`interiorLayout`): instappen geeft geen sprong.
- De binnenkant is lichter (vloer, wanden, hemel, ingebouwde gloed), zodat hij door het lichtere glas leest als een interieur en niet als een zwart gat.
- Geparkeerde auto's (`parked3d.js`): de gebakken blokken bevatten niet meer het eenvoudige interieur in de romp (1168 driehoeken per hybride auto) maar de cabine van niveau 1 per auto (116 driehoeken, bekleding per nummer). Geen bestuurder (alleen de bestaande wachtende, 8 procent).
- Geen extra drawcall: de rommel zit in de bestaande cabinemesh; de cabine in een gebakken blok zit in de bestaande bucket van het gedeelde materiaal.

## Prestaties (gemeten in Node, `scripts/voertuig_interieur_buiten_test.mjs`)

| Meting | Voor | Na |
|---|---|---|
| Straat met 60 rijdende voertuigen (mix van 8 typen, niveau 0, cabine dichtbij): drawcalls | 1062 | 1062 |
| idem: driehoeken (niveau 0 van alles; in het spel dunt de LOD dit uit) | 259565 | 259613 (+48: rommel) |
| Rommel per voertuig, dichtbij | 0 | hooguit 36 driehoeken (budget +400) |
| 21 geparkeerde auto's in één gebakken blok: driehoeken | 108782 | 89138 (ca. 935 minder per auto) |
| Geparkeerde auto's in de menigte: toevoeging per auto | 1168 (interieur in de romp) | 116 (cabine niveau 1, budget +150) |
| Materialen per voertuig (hatchback) | 11 | 11 |
| Geheugen per voertuig buiten gedeelde geometrie | | geen: de cabinegeometrie is gedeeld per klasse, maat, niveau en variant (hooguit 4 bekledingen x 4 rommel op niveau 0) |

Dit is een telling van scene-objecten en driehoeken; echte frametijd en 30 fps zijn niet gemeten (geen Electron). Het glas is goedkoper of gelijk: de dekking is één getal per materiaal.

## Wat niet is gezien

Alles. Er is niets in Electron bekeken. In beeld beoordelen: door het raam naar binnen kijken bij dag, nacht en regen; een geparkeerde straat (kleur en rommel, geen zwart blok in de ramen, geen flikkering bij het naderen op 14, 38 en 64 m); een rijdende bus (reizigers); een taxi (scheiding, taxameter); de ambulance (getint) en de geldwagen (bijna dicht); gebarsten glas; de lichtere LOD (niveau 1) van een auto op 45 m met de nachtdekking.

## Wat nog ontbreekt (met inschatting)

- Gedaan: de voorruit is donkerder (vertexkleur, `verdonkerVoorruit` in `voertuigglas.js`, geen extra materiaal); de bakwagencabine is aan de voorkant opengeknipt.
- Bestelbus en ambulance: de laadruimte is ingericht en te zien bij een open achter- of schuifdeur (`vrachtruimte.js`, #847). De achterruitjes zijn echte gaten in de romp met een laadruimte erachter (`vanAchterruiten` in `vehicle_van.js`).
- Foodtruck: verkoopruimte met toonbank en fornuis van buiten: S.
- Geparkeerde auto's: rommel en bekleding hebben dezelfde seed als de rijdende; de cabine is niveau 1 (geen hemel, geen A-stijlen, geen spiegel): S om niveau 0 voor de dichtste blokken te kiezen; een dichte straat op 8 m kan dat vragen.
- NPC-treinen (`ambienttrains.js`, `livetrains.js`): rijtuigen met stoelen en reizigers achter de ruiten van buiten: L (nieuwe modelbouw, `treininterieur.js` bouwt alleen dicht bij de speler).
- Tram: geen model in de wereld: L.
- Open boten (watertaxi, rubberboot): bankjes van de watertaxi en een zitplaats: S.
- Regen op het glas en condens: S.
- Motorrijders en fietsers: open; geen ruimte te vullen.

## Samen spelen

Het is beeld: elke client leidt glas (voertuigtype en vlaggen), bekleding en rommel (voertuignummer) en dekking (daglicht) zelf af. Geen nieuw bericht, geen nieuwe opslag; zie `docs/COOP-GAST.md` (Voertuigruiten en interieur van buiten) en `scripts/coop_coverage.json` (systeem `voertuigglas`).

## Tests

- `node scripts/voertuig_ruiten_test.mjs`: dekking per variant (0,28 tot 0,40 overdag), nacht dichter, schade, wrak, geen materiaal per voertuig, de bedrading in `scene3d.js` en `parked3d.js`.
- `node scripts/voertuig_interieur_buiten_test.mjs`: bekleding en rommel deterministisch, driehoekenbudget, stoel op de plek van de eigen-auto-indeling, LOD-afstanden, bestuurder en cabine in de juiste tekenvolgorde, een straat van 60 voertuigen, een gebakken blok geparkeerde auto's.
- Aangepast: `scripts/cabin_test.mjs` (tweede voertuig met dezelfde id deelt de geometrie), `scripts/vehicle_glass_test.mjs`, `scripts/garagepreview_test.mjs` (nieuwe glastint).
- Inventaris herhalen: `node scripts/voertuig_inventaris.mjs`.
