# Voertuigaudit 29-11: zijn alle voertuigen er nog?

Aanleiding: de melding van tester Maurits ("mist voertuigen, zoals de raket") en de vraag van de eigenaar ("zijn alle auto's en voertuigen er weer?").
De audit loopt door het register (`vehicleregister.js`), de winkelvoorraad (`shopdata.js`, 55 sleutels), de garage (`ownedvehicles.js`, `garageknown.js`), de
save (`shops.js`) en de Samen-spelen-codec (`coopworld.js`). `scripts/vehicles_complete_test.mjs` (938 controles) houdt dit vast: een verdwenen
voertuig, een onbereikbaar voertuig of een voertuig dat een gast als hatchback ziet maakt hem rood.

## Conclusie

Er is geen voertuig uit de code of de winkel verdwenen: alle 55 winkelvoertuigen en alle 30 families staan er, bouwen een mesh, staan in het winkelmenu of de
garagecatalogus, overleven opslaan en laden en komen in de garagelijst. Er waren wel drie echte gaten, en een jetpack en een raketvoertuig bestaan niet in de code
(de raket is de sportwagen Eemshaven Raket; de raketwerper is een wapen).

## De raket: waarom Maurits hem miste

De Eemshaven Raket (`raket`, model `sport`, €3.200 bij Ome Harm) is er gewoon. Twee dingen samen laten hem verdwijnen:

1. Sinds 22-11 toont de garage een voertuig pas als je het kent (`garageknown.js`, eigenaarsbesluit; een nieuw spel begint met alleen de Escapade ontdekt).
2. Ontdekken telde alleen voertuigen die uit de winkel kwamen (`v.stockKey`). Een Raket uit het verkeer heeft die sleutel niet, ook al heet hij precies zo
   (`vehiclenames.js`: `sport` heet bij een oneven id "Eemshaven Raket"). Wie er een pakte of in stapte, ontdekte hem dus nooit, en bij een nieuwe speler
   bleef de garage vol lege tegels. Dat geldt voor alle koopmodellen die ook in het verkeer rijden (Mug, Kanselier, Wervelwind, Borgheer, Sjouwer en meer).

Reparatie: `noteSeated` valt terug op de naam van het model (`ownedvehicles.js verkeersSleutel`), alleen voor koopmodellen (niet voor wat je verdient: politie,
ambulance, tankwagen, limo, snackwagen). Het pakt hetzelfde pad als eerder: per speler, buiten de save, met de ontdekmelding "Je ziet hem nu terug in de garage".
Wat Maurits al bestuurd had zonder dat het telde, is niet terug te halen; vanaf nu telt het. Een Raket kopen bij Ome Harm werkte altijd.

Niet de oorzaak (gecontroleerd): de save-migratie (`applyShopSave` laat alle bekende sleutels door, vier fixtures met `raket` laden), `vehicle_identity.js` (raakt alleen
verhaalvoertuigen), aircraft- en plane-wijzigingen, en voortgang per speler (#429): de Raket heeft geen vrijspeelregel, alleen een prijs.

## Andere gaten, gerepareerd

| Gat | Oorzaak | Reparatie |
|---|---|---|
| Trekker-limo (Terpstra) niet te krijgen | vrijspeelregel `ringweg` wees naar een gepensioneerde missie (`RETIRED_MISSIONS`) die nooit meer klaar komt | regel `ringweg` telt nu `colonne` (M23, Jelles limo-achtervolging) of de oude missie; saves met de limo veranderen niet |
| Maaidorser en laadmachine zien een gast als hatchback | `VOERTUIG_MODELLEN` (coopworld.js) kende ze niet | achteraan aangevuld; een oudere client valt terug op de hatchback |

## Bewust geen register-voertuig of niet gezien

- Ballon (`vehicle_balloon.js`): luchtvaartuig dat volgens zijn eigen kop nog niet in beeld, camera of `vehicle.js` hangt; bewust buiten het register. Niet aangeraakt.
- Het vliegtuig (`plane`), de kart, het politiepaard en de trein zijn attracties of dier of openbaar vervoer: geen bezit, met reden in het register.
- Jetpack: komt in de code niet voor.

## Tabel: alle winkelvoertuigen (aanwezig, verkrijgbaar, bewaarbaar, gast)

Elke regel is door de test gehaald: model in het register, mesh met eindige maten, route, winkelmenu, opslaan en laden, garagelijst, gast.

| Sleutel | Naam | Model | Route | Aanwezig | Bewaarbaar | Gast |
|---|---|---|---|---|---|---|
| omafiets | Omafiets | bike | koop €75 bij Trap & Toeter | ja | ja | ja |
| stadsfiets | Stadsfiets | bike | koop €110 bij Trap & Toeter | ja | ja | ja |
| fatbike | Fatbike "Dikke Tinus" | bike | koop €350 bij Trap & Toeter | ja | ja | ja |
| brommer | E-step Zoemzoem | scooter | koop €600 bij Trap & Toeter | ja | ja | ja |
| quad | Wierde Quad | quad | koop €950 bij Ome Harm (dealer) | ja | ja | ja |
| mug | Hunze Mug | hatch | koop €800 bij Ome Harm (dealer) | ja | ja | ja |
| koopman | Reitdiep Koopman | wagon | koop €1150 bij Ome Harm (dealer) | ja | ja | ja |
| klusbus | Oldambt Klusbus | van | koop €1300 bij Ome Harm (dealer) | ja | ja | ja |
| wervelwind | Wadden Wervelwind | sport | koop €2400 bij Ome Harm (dealer) | ja | ja | ja |
| trekker | Ommelander Trekker "Stuurse Henk" | tractor | koop €1500 bij Ome Harm (dealer) | ja | ja | ja |
| transportfiets | Transportfiets | bike | koop €95 bij Trap & Toeter | ja | ja | ja |
| barrel | Studentenbarrel | bike | koop €35 bij Trap & Toeter | ja | ja | ja |
| bakfiets | Bakfiets Kroost-Karretje | bike | koop €450 bij Trap & Toeter | ja | ja | ja |
| deelstep | Deelstep Stadswesp | scooter | koop €450 bij Trap & Toeter | ja | ja | ja |
| snorscooter | Snorscooter Brommie | scooter | koop €900 bij Trap & Toeter | ja | ja | ja |
| stormvogel | Wadden Stormvogel | motor | koop €4200 bij Trap & Toeter | ja | ja | ja |
| knetter | Hunze Knetter | motor | koop €3100 bij Trap & Toeter | ja | ja | ja |
| klassieker | Dollard Klassieker | motor | koop €2300 bij Trap & Toeter | ja | ja | ja |
| pruttelaar | Tweetakt Pruttelaar | scooter | koop €1100 bij Trap & Toeter | ja | ja | ja |
| knakker | Dollard Knakker | hatch | koop €650 bij Ome Harm (dealer) | ja | ja | ja |
| pienter | Eemsmond Pienter | hatch | koop €700 bij Ome Harm (dealer) | ja | ja | ja |
| roestbak | Dollard Roestbak | hatch | koop €350 bij Ome Harm (dealer) | ja | ja | ja |
| statig | Wadden Statig | sedan | koop €1400 bij Ome Harm (dealer) | ja | ja | ja |
| kanselier | Hunze Kanselier | sedan | koop €1550 bij Ome Harm (dealer) | ja | ja | ja |
| regent | Reitdiep Regent | sedan | koop €1700 bij Ome Harm (dealer) | ja | ja | ja |
| stationair | Dollard Stationair | wagon | koop €1100 bij Ome Harm (dealer) | ja | ja | ja |
| landjonker | Wadden Landjonker | suv | koop €2100 bij Ome Harm (dealer) | ja | ja | ja |
| borgheer | Hunze Borgheer | suv | koop €2300 bij Ome Harm (dealer) | ja | ja | ja |
| raket | Eemshaven Raket | sport | koop €3200 bij Ome Harm (dealer) | ja | ja | ja |
| taxi | Taxi Stadstaxi 050 | taxi | koop €1800 bij Ome Harm (dealer) | ja | ja | ja |
| nachtbraker | Taxi Nachtbraker | taxi | koop €1900 bij Ome Harm (dealer) | ja | ja | ja |
| pakezel | Hunze Pakezel | van | koop €1250 bij Ome Harm (dealer) | ja | ja | ja |
| bezorgbus | Pakkie Nou Bezorgbus | van | koop €1400 bij Ome Harm (dealer) | ja | ja | ja |
| bakwagen | Oldambt Bakwagen | truck | koop €2600 bij Ome Harm (dealer) | ja | ja | ja |
| sjouwer | Eemshaven Sjouwer | truck | koop €2800 bij Ome Harm (dealer) | ja | ja | ja |
| midibus | Stadsbus Wijkhopper | midibus | koop €3800 bij Ome Harm (dealer) | ja | ja | ja |
| stadsbus | Stadsbus Diepenrinkel | bus | vrijspelen: bus niveau 2 | ja | ja | ja |
| poen | Poen Express Kluiswagen | cashvan | vrijspelen: missie M02 Even pinnen | ja | ja | ja |
| ambulance | Ambulance Spoedrit | ambulance | vrijspelen: missie M08 Fatbike-terreur | ja | ja | ja |
| politie | Politie Achtervolger | police | vrijspelen: prestatie Foetsie | ja | ja | ja |
| tankwagen | Us Mem Vet Tankwagen | truck | vrijspelen: missie M07 Al het vet van Grunn | ja | ja | ja |
| trekkerlimo | Terpstra Trekker-limo | trekkerlimo | vrijspelen: missie M23 De colonne | ja | ja | ja |
| fjordfrituur | snackwagen | foodtruck | vrijspelen: M26 Het Ontzet / postgame | ja | ja | ja |
| kano | Kano Peddelpiet | boat | koop €150 bij Bootje Huren | ja | ja | ja |
| kajak | Kajak Waterjuffer | boat | koop €120 bij Bootje Huren | ja | ja | ja |
| waterfiets | Waterfiets Zwaantje | boat | koop €220 bij Bootje Huren | ja | ja | ja |
| bijboot | Bijbootje Woonbootje | boat | koop €300 bij Bootje Huren | ja | ja | ja |
| rubberboot | Rubberboot Stuiterbal | boat | koop €700 bij Bootje Huren | ja | ja | ja |
| sloep | Sloep Nait Soezen | boat | koop €900 bij Bootje Huren | ja | ja | ja |
| speedboot | Speedboot Grachtengast | boat | koop €1800 bij Bootje Huren | ja | ja | ja |
| roeiboot | Roeiboot Krabbenlap | boat | koop €260 bij Bootje Huren | ja | ja | ja |
| zeilboot | Zeilboot Lekker Windje | boat | koop €1400 bij Bootje Huren | ja | ja | ja |
| rondvaartboot | Rondvaartboot Stadjer | boat | koop €3500 bij Bootje Huren | ja | ja | ja |
| wiekenwubbo | Wieken Wubbo | heli | koop €5500 bij Rotor Roelf | ja | ja | ja |
| politieboot | Politieboot | boat | vrijspelen: prestatie Heel Grunn zoekt je | ja | ja | ja |

## Tabel: alle families uit het register


| Familie | Klasse | Te krijgen via |
|---|---|---|
| hatch | auto | winkel (4 sleutels) |
| sedan | auto | winkel (3 sleutels) |
| wagon | auto | winkel (2 sleutels) |
| suv | auto | winkel (2 sleutels) |
| sport | auto | winkel (2 sleutels) |
| van | auto | winkel (3 sleutels) |
| truck | auto | winkel (3 sleutels) |
| taxi | auto | winkel (2 sleutels) |
| cashvan | auto | winkel (1 sleutels) |
| ambulance | auto | winkel (1 sleutels) |
| police | auto | winkel (1 sleutels) |
| foodtruck | auto | winkel (1 sleutels) |
| escort | auto | vondst/start |
| bus | auto | winkel (1 sleutels) |
| midibus | auto | winkel (1 sleutels) |
| trekkerlimo | auto | winkel (1 sleutels) |
| limo | auto | winkel (1 sleutels) |
| tractor | auto | winkel (1 sleutels) |
| quad | auto | winkel (1 sleutels) |
| bike | tweewieler | winkel (6 sleutels) |
| scooter | tweewieler | winkel (4 sleutels) |
| motor | tweewieler | winkel (3 sleutels) |
| boat | boot | winkel (11 sleutels) |
| heli | lucht | winkel (1 sleutels) |
| plane | attractie | Het vliegtuig is een rondvlucht-attractie (planeflight.js), geen bezit |
| maaidorser | attractie | De Korenwolf maaidorser koop of huur je bij de boerderij (machines.js, Boerderij > Machines), niet in de voertuigwinkel; hij heeft geen tuning |
| laadmachine | attractie | De Laadkabouter koop of huur je bij de boerderij (machines.js, Boerderij > Machines), niet in de voertuigwinkel; hij heeft geen tuning |
| horse | dier | Een politiepaard is een dier, geen voertuig om te kopen of te tunen |
| kart | attractie | Karts worden op de kartbaan gehuurd (kartbaan.js) |
| train | ov | Openbaar vervoer op het spoor: niet te bezitten of te tunen |


## Raakvlakken en niet gezien

- Aangeraakt: `garageknown.js`, `ownedvehicles.js`, `shops.js` (vrijspeelregel en één export), `coopworld.js` (twee modelnamen). Niet aangeraakt: luchtverkeer, controller-menu, Stadskanaal, ov-overlap, kwaliteit-modellen, career_choice, hints-skip.
- Niet in beeld gezien: de garage met een nieuw profiel, de ontdekmelding bij een Raket uit het verkeer, een gast die de maaidorser ziet (alleen in node getoetst).
- Niet gecontroleerd: of de kaart van de wereld wel een Ome Harm-dealer heeft op elke plek (de dealers komen uit de winkelpoi's van de wereld, niet uit de code); een volledige Electron-run.
- Samen spelen: de ontdekking is per speler en lokaal, een gast ontdekt dus voor zijn eigen garage; niets gaat over het net.
