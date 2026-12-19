# Databronnen van de echte-data-bestanden (verkeer)

Alles hieronder is tijdens de ONTWIKKELING opgehaald (nooit door het spel zelf), met een generieke User-Agent (`GDE-Groningen-dev/1.0`, zonder persoonsgegevens) en hooguit één verzoek per seconde.
De ruwe bestanden staan buiten git (`data/cache/ov/` van de integratieworktree); alleen de compacte afgeleiden staan in de repo. Uitleg en methode: [ECHTE-DATA-VERKEER.md](ECHTE-DATA-VERKEER.md).

| Bestand in de repo | Bron | Licentie | Opgehaald | Bouwscript |
|---|---|---|---|---|
| `game/data/dienstregeling_groningen.json` | OVapi, statische GTFS `https://gtfs.ovapi.nl/nl/gtfs-nl.zip` (230 MB, feed 18-12-2026 tot 11-12-2027). Gebruikt: `routes`, `stops`, `trips`, `stop_times`, `calendar_dates`; `shapes` (ODbL) niet | CC0-1.0 (de gebruikte tabellen) | 19-12-2026 | `scripts/data/gtfs_filter.mjs` |
| `game/data/drukte_profielen.json` (auto's) | Rijkswaterstaat, INWEVA 2024: WFS `https://geo.rijkswaterstaat.nl/services/ogc/gdr/inweva/ows`, lagen `uurverdeling_werkdagen_2024` en `uurverdeling_weekdagen_2024`, BBOX RD 190000,550000,275000,620000 (658 wegvakken) | CC0 1.0 | 19-12-2026 | `scripts/data/drukte_build.mjs` |
| `game/data/drukte_profielen.json` (straten) | gemeente Groningen, telcijfers autoverkeer op een gemiddelde werkdag `https://data.groningen.nl/sites/default/files/open-data/tellingen_autoverkeer_werkdag.csv` (2010 tot en met 2020; gebruikt 2019) | CC BY 4.0 (naamsvermelding: de aftiteling) | 19-12-2026 | idem |
| `game/data/drukte_profielen.json` (fietsers) | gemeente Utrecht, fietstellingen 2016 `https://open.utrecht.nl/sites/default/files/open-data/utrecht-fietstellingen-2016-totaal.xlsx` (stand-in voor het fietsritme) | CC0 1.0 | 19-12-2026 | idem |

Niet gebruikt, met reden: NDW Dexter (open-data-export per e-mailrapport), Fietstelweek (geen direct downloadbaar segmentbestand gevonden), NDW-fietsintensiteitsklassen (alleen Zuid-Holland).
