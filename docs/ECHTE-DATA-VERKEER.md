# Echte data voor het verkeer: drukte en de volledige dienstregeling (19-12-2026)

Twee bestanden in `game/data/`, allebei tijdens de ONTWIKKELING gebouwd uit open data en als compact databestand in de repo gezet. Het spel haalt er niets
voor op (constitutie 4); de live bussen en treinen (opt-in, ADR 0063 en 0067) blijven zoals ze waren en gebruiken deze tabellen als terugval.
Bronnen, licenties en data van ophalen: [DATA-BRONNEN.md](DATA-BRONNEN.md). Issue: "Echte data: drukte en volledige dienstregeling", bord #1460.

## 1. Echte drukte: `game/data/drukte_profielen.json` (30 kB)

Bouwen: `node scripts/data/drukte_build.mjs --cache=<map met de ruwe bestanden>` (regels in `scripts/data/drukte_lib.mjs`, test `scripts/drukte_test.mjs`).
Spel: `game/js/drukte.js` (puur) met één functie `drukte(segment, uur, weekdag, { vakantie })` die een getal 0..1 geeft.

**Wat erin zit**

| Deel | Bron | Methode |
|---|---|---|
| Auto's per wegklasse, werkdag en weekend, 24 uur elk | Rijkswaterstaat INWEVA 2024 (`uurverdeling_werkdagen_2024` en `uurverdeling_weekdagen_2024`, WFS, CC0): het gemiddelde uurverloop per wegvak van het hoofdwegennet, 649 wegvakken in en rond de provincie (A7, A28, N7, N31, N33, N46) | wegvakken per klasse opgeteld en genormaliseerd (gemiddelde 1): `snelweg` (A-wegen buiten de stad, 273 vakken), `ring` (alles binnen het RD-vak van de stad, 129), `regionaal` (N-wegen, 247). Het weekend is afgeleid uit werkdag en het gemiddelde van alle zeven dagen (7 x alle = 5 x werk + 2 x weekend); `weekendVol` is het weekenddagtotaal ten opzichte van een werkdag (ring 0,61) |
| Lokale straten (`straat`, `dorp`) | geen open uurtelling | **modelkeuze**, staat zo in het bestand: straat = 60% ring + 40% vlak, dorp = 50% regionaal + 50% vlak |
| Fietsers: werkdag, zaterdag, zondag | gemeente Utrecht, fietstellingen 2016 (CC0): 10 vaste telpunten, het hele jaar | uurverloop per dag van de week van fietsen en bromfietsen, per telpunt genormaliseerd en opgeteld. **Stand-in** voor het Nederlandse fietsritme (spits om 8 en 17 uur), geen Groningse meting |
| Zomer (vakantie) fietsers | idem, de maandtabel | juli en augustus ten opzichte van maart tot en met juni, september en oktober, mediaan over de telpunten: werkdag 0,77, zaterdag 0,83 |
| Zomer auto's en voetgangers | geen open maanddata | **aanname**: forenzenverkeer neemt af (ring 0,90, straat 0,88, snelweg 1,00); voetgangers zijn voor twee derde fietsritme en voor een derde vlak |
| Drukte-index per segment (0..1 ten opzichte van de klasse) | INWEVA (649 wegvakken, plek in RD) en de telcijfers van de gemeente Groningen (CC BY 4.0, 70 straten, 2019: het laatste jaar voor de pandemie) | index = intensiteit / drukste van de klasse; een straat wordt op naam gevonden (`segmentVan`) |

**Wat het spel ermee doet** (alles achter `?perfoff=drukte`: dan het oude uurverloop van `simlagen.js tijdFactor`)

- `trafficrhythm.js carTargetFactor`, `bikeTargetFactor` en `pedTargetFactor` krijgen het weekdagtype en de vakantie (`echt = { weekdag, vakantie }`). De spits (07:30 tot 09:00 en 16:30 tot 18:00)
  is op de ring, de A7, de A28 en in de stad het drukst, 's nachts is het bijna leeg, het weekend heeft een middagpiek zonder spits. Het doel komt NOOIT boven het oude doel (factor hooguit 1):
  de caps (`scaledTarget`, `simload.js`, het spawnbudget, 30 fps-norm) blijven leidend. Test: over alle uren, dagen en klassen is elke factor 0..1 en zonder NaN.
- `roadSpawnWeight`: een bekende weg (de telcijfers van de gemeente, A7, ring) trekt 0,6 tot 1,2 maal het gewicht van zijn soort; een onbekende weg blijft 1.
- Voetgangers (`streetpopulation.js maintainPedestrians(world, factor)`): het doel 45 gaat naar 8 tot 45 naar uur en dag (voorheen vast).
- Vakantie: dag 1 tot en met 3 van het spel (vrijdag 14 tot en met zondag 16 augustus) vallen in de zomervakantie van regio noord; daarna is het school- en collegetijd. De speldag en het uur komen uit de
  spelkalender (`calendarday.js today`, een gast: `coopDag`) en de speelklok (`world.clock`).

**Niet gelukt, eerlijk**

- NDW Dexter (historische intensiteit en de fietsdata van NDW): de open-data-export vraagt een rapport per e-mail aan; dat is niet geautomatiseerd en zou een e-mailadres vragen. Niet gebruikt.
- Fietstelweek: er is geen direct te downloaden segmentbestand gevonden (de data zit achter bikeprint en de ftw-pakketten); niet gebruikt. De NDW-fietsintensiteitsklassen 2023/2024 staan alleen op de Zuid-Hollandse geoserver (alleen die provincie).
- De drukte is dus voor auto's echt (RWS, provincie Groningen), voor straten in de stad alleen als index per bekende straat en een afgeleid uurverloop, en voor fietsers een stand-in uit Utrecht.
- Nog niet in beeld bekeken: het verschil in drukte in een echte run (Electron) en de fps-norm met de lagere en hogere doelen per uur.

**Controle (audit)**: `scripts/drukte_test.mjs` rekent de top-10 drukste wegvakken per klasse en de top-10 drukste straten van de gemeente Groningen opnieuw uit de ruwe bron (zodra die in de cachemap staat) en vergelijkt ze met het bestand.

## 2. Volledige dienstregeling, offline: `game/data/dienstregeling_groningen.json` (800 kB, 121 kB gz)

Bouwen: `node scripts/data/gtfs_filter.mjs --gtfs=<map met de uitgepakte gtfs-nl.zip>` (regels in `scripts/data/gtfs_filter_lib.mjs`). De GTFS (230 MB, CC0) wordt tijdens de ontwikkeling in een eigen map buiten git
gehaald en gefilterd met een bbox: een rit telt mee als hij een halte heeft binnen 52,95..53,50 N en 6,05..7,30 E; van de rit blijven de haltes binnen een rand van 0,1 graad.

**Wat erin zit**: 2965 haltes (naam zonder perronaanduiding, plek), 208 lijnen (echt lijnnummer, bus of trein), 2109 patronen (een lijn, een richting, een bestemming, de haltes in volgorde en de
tijden ertussen) en 16.384 ritten (patroon en starttijd) voor een werkdag, zaterdag en zondag. Geen vervoerder, geen kleur van een vervoerder (constitutie 2).

**Welke dag**: de treinen volgen een zomerdag in 2027 (woensdag 18, zaterdag 21 en zondag 22 augustus; dezelfde dagen als `game/trainschedule.json`, `scripts/trainschedule_build.mjs`). De stadsbussen van de
grote vervoerder staan in de feed alleen tot 21 maart 2027 (de zomerdienst is nog niet gepubliceerd), dus de bussen volgen een gewone dag begin maart 2027 (dinsdag 9, zaterdag 13, zondag 14 maart).
Dat is een gewone schooldag-dienst, geen zomervakantiedienst: bij het volgende ophalen (na publicatie van de zomerdienst) kan `--bus-werk=` en volgende een zomerdag nemen.

**Wat het spel ermee doet** (`game/js/echtedienst.js` puur, `echtedienstlijm.js` de lijm; alles achter `?perfoff=dienstregeling`)

- **Bussen op hun rit**: voor een lijn van de wereld met een echt lijnnummer (`busroutes.js`, `koppelLijn`) worden de haltes van de echte patronen op de lijn gesnapt (`project`, binnen 60 m, minstens de helft van het
  patroon, monotoon langs de lijn). `buspop.js manageBusPopulation` zet een bus alleen waar een rit nu hoort te rijden (`actieveRitten`), nooit twee keer dezelfde rit, en 's nachts of buiten de dienst niets.
  Een lijn zonder echte tegenhanger houdt het oude gedrag. De bus rijdt na het neerzetten zijn eigen AI (halteren, wachten), dus de plek wijkt af van het rooster naarmate hij rijdt.
- **Haltenamen**: elke halte van de wereld krijgt de echte naam van de dichtstbijzijnde echte halte (binnen 70 m); `busservice.js stopName` gebruikt hem, dus de halteborden, het HUD-kaartje en de planner.
- **Planner en halte**: de reisplanner (`ovopties.js busTrip`, `reiskaart.js`) rekent de wachttijd tot de volgende rit in plaats van vier minuten, en zegt "Volgende bus 18: 14:27" bij de optie en in het
  halte-menu (`bushalte.js`). Het resultaat hangt van de minuut af (de cache van `reisOptiesVoor` heeft hem in de sleutel).
- **Treinen**: de treinen in de wereld volgen al het echte rooster van `game/trainschedule.json` (dezelfde GTFS en dezelfde dagen, `trainservice.js`); dit bestand voegt de treinvertrekken aan de
  planner toe via dezelfde functies. Test: het aantal vertrekken op Groningen op een werkdag is gelijk aan dat van `trainschedule.json` (374).
- **Live** (opt-in) blijft zoals het was; zonder live bron of voor een lijn zonder live voertuig rijdt alles hiernaar.

**Controle**: `controleer(r)` keurt de tijden per patroon (monotoon), de ritduur (bus hooguit 4 uur, trein 6) en onmogelijke sprongen (meer dan 60 m/s, of meer dan 1,5 km in nul seconden) en de ritten
(gesorteerd, binnen 36 uur, patroon bestaat). Test: `scripts/echtedienst_test.mjs` (parser, filter, dagtype, verloop, snap naar halte, geen nachtdienst, stadslijnen 1 tot 24, de treinlijnen naar Zwolle, Assen,
Leeuwarden, Delfzijl, Roodeschool en Bad Nieuweschans).

**Nog niet gedaan, eerlijk**: de ritten na middernacht van de vorige dag (GTFS-tijden boven 24:00 zitten bij de dag waar de rit begon, niet bij de volgende), een zomervakantiedienst voor de bussen, het
volgen van het rooster door een bus die al rijdt (alleen de start), en alles wat in beeld moet: nog niet bekeken in Electron.

## Samen spelen

Alles is deterministisch uit de gedeelde speeltijd en de speldag: iedere speler leest hetzelfde bestand en rekent met dezelfde klok, dus dezelfde dienstregeling en dezelfde drukte, zonder nieuw
netwerkbericht. De bussen en het verkeer zelf zijn van de wereld van wie het spel opende en gaan zoals voorheen met de snapshot naar de gasten; de planner en de borden zijn lokaal en lezen de dag van de
gezamenlijke klok (`coopDag`). Beloning: geen. Wegvallen of later aansluiten: niets te herstellen, want er is geen eigen toestand. `scripts/coop_coverage.json`: `echtedienst*` bij OV, `drukte` bij populatie.
