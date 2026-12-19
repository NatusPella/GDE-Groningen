# Databronnen van het spel

Constitution 4: het SPEL haalt niets op bij het spelen (behalve de bestaande opt-in live bussen en treinen). Alle bronnen hieronder zijn tijdens de ONTWIKKELING opgehaald (beleefd, hooguit 1 verzoek per seconde, User-Agent `GDE-Groningen-dev/1.0`, zonder persoonsgegevens), de ruwe bestanden staan buiten git en alleen het compacte afgeleide bestand staat in de repo. Methode per onderdeel: [ECHTE-DATA-OMGEVING.md](ECHTE-DATA-OMGEVING.md). Opgehaald op 19-12-2026 (#1460).

## Getij (game/js/getij_constanten.js)
- **Bron:** Rijkswaterstaat, Waterwebservices (open data), de astronomische waterhoogte (grootheid WATHTE, procestype astronomisch, cm t.o.v. NAP, 10 minuten). Stations: Eemshaven (haven), Delfzijl, Lauwersoog (Waddenzee), Schiermonnikoog (Waddenzee) en Nieuwe Statenzijl (Dollard).
- **Periode:** 1 tot en met 30 juni 2025 (30 dagen, 4320 waarden per station).
- **Licentie:** open data van Rijkswaterstaat (CC0 volgens de dienst); naamsvermelding: Rijkswaterstaat.
- **Verwerking:** `scripts/data/getij_fit.mjs` past met kleinste kwadraten 14 componenten (M2, S2, N2, 2N2, MU2, K1, O1, Q1, M4, MS4, MN4, M6, 2MS6, MSf) plus een gemiddelde aan. Rest (rms) 0,08 tot 0,14 m: K2, P1 en L2 zijn in 30 dagen niet te scheiden van S2, K1 en M2.

## Omgevingsgeluid (game/data/geluid_lden.bin)
- **Bron:** RIVM, geluidbelastingkaarten Lden via Atlas Leefomgeving, WCS `https://data.rivm.nl/geo/alo/wcs`. Lagen: wegverkeer 2022, treinverkeer 2023, industrie 2024 en vliegverkeer 2022.
- **Licentie:** open data van de overheid (de dienst meldt AccessConstraints en Fees: NONE). Een expliciete licentietekst is niet gevonden: controleer die op data.overheid.nl voor het publiceren. Naamsvermelding: RIVM, Atlas Leefomgeving.
- **Verwerking:** WCS GetCoverage in blokken van 10 x 10 km (10 m pixels, dB direct), energiegemiddeld naar 250 m, klassen van 2,5 dB, run-length opgeslagen. Zie [GELUID-LDEN.md](GELUID-LDEN.md).

## Dieren (game/data/fauna_grid.json)
- **Bron:** GBIF.org, occurrence-dichtheid via de kaart-API (`https://api.gbif.org/v2/map/occurrence/adhoc/{z}/{x}/{y}.mvt`, vierkante bins). Filters: country NL, licentie CC0 en CC-BY 4.0, jaren 2015 tot 2025, maanden juni tot september, een taxon per soortgroep, kader provincie Groningen. Er is geen GBIF-download gedaan, dus geen download-DOI; citeer als "GBIF.org (19 december 2026) GBIF Occurrence Data, kaart-API".
- **Grootste bijdragende datasets** (99.452 records in totaal): LBBG_SCHIERMONNIKOOG (CC0, 10.5281/zenodo.22297322), eBird Observation Dataset (CC-BY, 10.15468/aomfnb), iNaturalist Research-grade Observations (alleen CC-BY en CC0, 10.15468/ab3s5x), O_ASSEN (CC0, 10.5281/zenodo.10053903), EcoCertified cameraTrap survey (CC-BY, 10.15468/m9b3e4), O_VLIELAND (CC0, 10.5281/zenodo.10053988), NABU|naturgucker (CC-BY, 10.15468/uc1apo).
- **Verwerking:** 1 km-cellen in het speelkader, per soortgroep een klasse 0 tot 4 (rang van de niet-lege cellen). Geen waarnemers en geen exacte coördinaten in de repo. Beperking: waarnemingen volgen deels de waarneemdruk; één GPS-dataset van gezenderde meeuwen bepaalt de meeuwdichtheid.

## Niet gelukt
- **Platen van het Wad (OSM):** de Overpass-servers waren op 19-12-2026 niet bereikbaar (502/504), dus de platen zijn gegenereerd, niet getekend naar OSM. Zie ECHTE-DATA-OMGEVING.md.
