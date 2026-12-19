# Gebouwsoort en gevelstijl uit BAG en RCE (#1504)

Vervolg (19-12): het gebouwprofiel, de echte daken uit de 3D BAG-dakvlakken en de dakkleur uit de luchtfoto staan in
[GEBOUWEN-REALISME.md](GEBOUWEN-REALISME.md).

Naslag bij [ADR 0070](../.specs-fire/standards/adr/0070-bag-gebruiksdoel-en-bouwjaar-bepalen-type-en-stijl.md). Alleen tijdens het bouwen van de wereld; het spel haalt niets op.

## Data

| Bestand | Maker | Inhoud |
|---|---|---|
| `data/world/bag_pand.json.gz` | `node scripts/world/fetch_bag_pand.mjs` (PDOK BAG-pandlaag, CC0, ca. 5 minuten, hervatbaar via `data/cache/bag-pand`) | per pand: id, plek, oppervlakte, bouwjaar, aantal verblijfsobjecten, gebruiksdoelen (bitmasker, `USE_BITS` in `game/js/buildingtype.js`) |
| `data/world/rijksmonumenten.json.gz` | `node scripts/world/fetch_rijksmonumenten.mjs` (PDOK, RCE, CC BY 4.0) | plek en nummer van de rijksmonumenten (3941 in en rond de provincie) |
| `data/world/3dbag_province.json.gz` | `scripts/world/fetch_3dbag.py --province` | hoogte en dak; de kolommen `lv` (bouwlagen) en `year` komen er bij de volgende ophaalronde bij (de lezer, `bag3d.mjs`, kan beide uitvoeringen lezen) |

Verversen: de twee scripts opnieuw draaien en de bestanden committen; daarna de wereld opnieuw bouwen. Geen adressen, geen huisnummers, geen eigenaren.

## Regels

`game/js/buildingtype.js` (puur) heeft `typeFromBag` (gebruik, objecten en lagen naar soort), `eraOf` (bouwperiode) en `refineByNeighbours` (gedeelde muren naar rij, hoek, twee-onder-een-kap, vrijstaand). `worldbuilder.js buildBuilding` roept het aan, `build_province.mjs` doet de buren per pak. `GDE_BAGTYPE=0` zet de regels uit (de basislijn van de audit). De gevelstijl per periode staat in `models3d_buildings.js` (`ERA_FAMILIES`, `ERA_STYLE`, `facadeOf`).

## Audit en vergelijking

- `GDE_PROVINCE_SRC=<pad naar data/cache/province> node scripts/world/gebouwtype_audit.mjs [--json=pad]`: per wijk (`scripts/world/gebouwtype_plekken.json`) het aandeel panden waar het spelsoort afwijkt van de BAG-klasse, voor en na. Stand 13-12: 45,6 % voor, 5,6 % na, over 14 wijken en 19.445 panden met BAG-gegevens.
- `node scripts/world/gebouwtype_vergelijk.mjs`: schrijft `docs/gebouwen-vergelijk/index.html`: luchtfoto (PDOK, door de browser opgehaald), spel voor en na, BAG-klasse en het spelbeeld uit de beeldservice (`beeld.yml`, scenes `gebouwen-*` in `scripts/beeld/scenes.json`; de screenshots horen in `docs/gebouwen-vergelijk/beeld/`).
- Tests: `scripts/buildingtype_test.mjs` en `scripts/buildingtype_render_test.mjs`.

## Beperkingen

- De audit meet samenhang met de BAG, niet de waarheid; de BAG kan achterlopen.
- De plekken van de playtester zijn nog niet aangeleverd (open vraag in #1504); de lijst bevat representatieve wijken per bouwperiode. Een playtesterplek krijgt `"playtester": true` in het plekkenbestand.
- De stijl per periode is een andere keuze uit bestaande paletten en raamverhoudingen, geen nieuwe modellen (trapgevels, erkers en dergelijke vragen eigen geometrie).
