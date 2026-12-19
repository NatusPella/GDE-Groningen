# Databronnen van de echte wereld

Welke openbare bronnen de wereldbouw gebruikt om de provincie te laten kloppen, met licentie, script en waar de data staat.
De licentieregels en naamsvermeldingen staan in [LICENTIES.md](LICENTIES.md) en [NOTICE.md](../NOTICE.md); de dekking per
kenmerk in [ECHTE-WERELD-DEKKING.md](ECHTE-WERELD-DEKKING.md).

Vaste afspraken (constitution 4, ADR 0070-lijn): deze bronnen worden alleen tijdens het BOUWEN van de wereld opgehaald, door een
script in `scripts/world/`, nooit door het spel zelf. De ruwe downloads staan buiten git (`data/cache/`, gitignored), het spel krijgt
alleen de afgeleide tegels en bestanden in `game/world/`. Geen spelergegevens, geen namen of adressen van mensen. Echte plaats-,
straat- en waternamen mogen; merken en bedrijfsnamen uit een bron komen nooit in speltekst of beeld.

| Bron | Wat we eruit halen | Script | Ruwe data | Licentie |
| --- | --- | --- | --- | --- |
| OpenStreetMap (Geofabrik-extracten Groningen en Drenthe) | wegen, spoor, water, gebouwen, landgebruik, straatmeubilair, windturbines, hoogspanningsmasten en -lijnen, plaatsen | `extract_province.py` | `data/cache/*.osm.pbf`, `data/cache/province/` | ODbL |
| 3DBAG (TU Delft, 3DGI) | gebouwhoogte en dakvorm | `fetch_3dbag.py` | `data/cache/3dbag-province/`, `data/world/3dbag*.json.gz` | CC BY 4.0 |
| BAG-pandlaag (Kadaster, PDOK) | gebruiksdoel, verblijfsobjecten, bouwjaar | `fetch_bag_pand.mjs` | `data/world/bag_pand.json.gz` | CC0 1.0 |
| Rijksmonumenten (RCE, PDOK) | plek en nummer | `fetch_rijksmonumenten.mjs` | `data/world/rijksmonumenten.json.gz` | CC BY 4.0 |
| AHN (PDOK) | terreinhoogte | `fetch_ahn.py` | `data/cache/ahn/`, `data/world/ahn/` | CC0 |
| Bestuurlijke gebieden, BAG-woonplaatsen, CBS-wijken en -buurten (PDOK) | grenzen van gemeenten, woonplaatsen, wijken, buurten | `fetch_grenzen.mjs` | `data/cache/grenzen/` | CC BY 4.0 / PDM 1.0 |
| **BRP Gewaspercelen (RVO, PDOK)** | het gewas per landbouwperceel (peildatum 15 mei; jaar 2025 bij de eerste download op 19-12-2026), welke gazons graslanden zijn | `fetch_brp.mjs` | `data/cache/brp/brp_gewassen.json.gz` (ca. 4 MB, 153.847 percelen, 221 gewassen) | Public Domain Mark 1.0 |
| OVapi GTFS (dienstregeling) | vertrektijden en sporen | zie LICENTIES.md | `game/trainschedule.json` | CC0 |

## BRP Gewaspercelen

- **Ophalen:** `node scripts/world/fetch_brp.mjs` (ca. 4 tot 10 minuten, ca. 330 pagina's van 1.000 features, ca. 1 GB verkeer
  in geometrie; schrijft 4 MB). Het RD-vak is dat van de rijksmonumenten (provincie met Drenthe-strook). Landschapselementen
  (sloten, heggen, bomenrijen) slaan we over; die heeft de kaart al uit OSM.
- **Bewaard:** per perceel de gewascode, het oppervlak en de buitenste ring (2 m vereenvoudigd, op 1 m afgerond, wereldframe).
  Plus de tabel code -> [gewasnaam, categorie]. Geen bedrijfsnummers, geen eigenaren (de BRP-uitsnede van PDOK heeft die niet).
- **Afleiding:** `scripts/world/brp_gewas.mjs` zet de gewasnaam om naar wat het spel kan tekenen (aardappelen, bieten, graan, uien,
  mais, koolzaad, gras, fruit; de rest 'overig') en kent elk perceel van de wereld het gewas toe met de meeste steekproefpunten.
- **Waar het in komt:** `bezit-percelen.json` (kolom 9 + `crops`, `cropSource`), de tegelsectie PARCELS (`use: 'grasland'`) en de
  rotatielijsten in `game/js/ruralarea.js` (gemaakt met `gewas_realisme_audit.mjs --sets`).
- **Bijwerken:** eens per jaar na de nieuwe peildatum: opnieuw ophalen, `bezit_index.mjs` en de provinciebouw draaien en de
  rotatie met `--sets` vernieuwen. Het spel blijft altijd zomer: een gewas wordt in zijn zomerstadia getekend.

## Nog niet gebruikt (kandidaten, zie ECHTE-WERELD-DEKKING.md)

| Bron | Waarvoor | Licentie | Opmerking |
| --- | --- | --- | --- |
| NWB-wegen (Rijkswaterstaat, PDOK) | maximumsnelheden en wegnummers waar OSM gaten heeft | CC0 | bij branch v077-g-wegen |
| NDW-verkeersintensiteiten | drukte per uur per weg (indicatief, voor het dagritme van het verkeer) | open data NDW (gebruiksvoorwaarden nalopen) | alleen als vast profiel per wegsoort, nooit live |
| CBS Landbouwtelling per gemeente | vee per soort per gemeente (dichtheid van kuddes) | CC BY 4.0 | koppeling met `parcelambience.js` FAUNA |
| Rijkswaterstaat getijtafels (Waddenzee, Eems) | getijzones en waterstand | open data RWS | het spel heeft nu een vast peil per waterlichaam (`waterlevels.js`) |
| Vaarwegen-informatie (RWS FIS) | bedieningstijden van bruggen en sluizen | open data RWS | sluizen en beweegbare bruggen staan al op de echte plek |
