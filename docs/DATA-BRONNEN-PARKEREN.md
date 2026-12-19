# Databronnen: Parkeren (sectie voor docs/DATA-BRONNEN.md)

Dit bestand bestaat apart omdat docs/DATA-BRONNEN.md op de basis van deze branch niet bestaat (het staat op v077-d-stad). De merge-agent voegt de sectie hieronder samen met dat bestand. Methode, getallen en aannames: [ECHTE-DATA-PARKEREN.md](ECHTE-DATA-PARKEREN.md).

## Parkeren

Alles tijdens de ONTWIKKELING opgehaald (constitution 4, regel 4); het spel leest alleen de drie databestanden uit zijn eigen map en haalt niets op.

| bron | wat | licentie | bronregel (credits) | bestand |
|---|---|---|---|---|
| Gemeente Groningen, WFS maps.groningen.nl/geoserver/geo_info: Parkeervakken, Parkeerzones, Parkeerautomaten, Schilwijk parkeren (opgehaald 19-12-2026) | vakken, zones, tarieven, maximale duur, betaaltijden, automaten | CC BY 4.0 | Bron: Gemeente Groningen (open data), CC BY 4.0 | game/data/parkeren_groningen.json.gz |
| OpenStreetMap-bijdragers via het Geofabrik-extract van de provincie Groningen (19-12-2026) | parking_space, amenity=parking met fee, maxstay, access, capacity, park_ride, opritten (service=driveway), fietsstallingen, laadpunten, parking:both=no | ODbL 1.0 | © OpenStreetMap-bijdragers (ODbL) | game/data/parkeren_osm.json.gz, ruw: data/parkeren_osm_raw.json.gz |
| Basisregistratie Grootschalige Topografie (PDOK), laag wegdeel, functie parkeervlak | parkeervlakken van de hele provincie, gevuld met rijen en gangpaden | CC0 | BGT, Kadaster via PDOK | game/data/parkeren_bgt.json.gz |

Geen persoonsgegevens: geen namen, exploitanten, merken of kentekens in de data (scripts/parkeerdata_test.mjs keurt het). Het credits-scherm vermeldt de eigenaar-regel (geen echte namen, alleen NatusPella) niet anders dan hierboven: dit zijn organisaties, geen personen.

Tarieven van de gemeente staan in de data; de bedragen van een naheffing of boete, de tarieven van parkeerterreinen en garages en alle bezettingscurven zijn BENADERD of AANNAME (zie ECHTE-DATA-PARKEREN.md, tabel Data en aanname).
