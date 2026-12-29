# 0070 - BAG-gebruiksdoel en bouwjaar bepalen het soort en de stijl van een gebouw

- **Status:** besloten
- **Datum:** 2026-12-13
- **Spec:** `.specs-fire/standards/wereld.md` (gebouwen); `docs/GEBOUWEN-BAG.md`

## Context

Een playtester meldde (11-12, #1504) dat bebouwing niet klopt met de werkelijkheid: huizen tegenover hoogbouw, overal dezelfde
stijl. Oorzaak: het soort gebouw kwam uit de OSM-tag, en de meeste panden hebben alleen `building=yes` of een slordige tag
(`apartments` op een pand met twee woningen). De 3D BAG gaf hoogte en dak, maar niet het gebruik; het bouwjaar werd weggegooid.
Een audit op 14 wijken (`scripts/world/gebouwtype_audit.mjs`) liet zien dat het spelsoort bij 45,6 % van de panden afweek van de BAG.
Besluit eigenaar 11-12: het plan van #1504 is akkoord.

## Besluit

- Per pand halen we bij het BOUWEN van de wereld drie dingen uit de BAG-pandlaag van PDOK (Kadaster, CC0): het gebruiksdoel
  (bitmasker), het aantal verblijfsobjecten en het bouwjaar (`scripts/world/fetch_bag_pand.mjs` naar `data/world/bag_pand.json.gz`).
  Geen adressen, geen huisnummers, nooit de verblijfsobjectlaag. De 3D BAG-provinciecompactie bewaart nu ook bouwlagen en bouwjaar.
- De plek van rijksmonumenten komt uit het register van de RCE via PDOK (`fetch_rijksmonumenten.mjs`, CC BY 4.0): alleen plek en nummer.
- `game/js/buildingtype.js` (puur) bepaalt het soort uit gebruiksdoel, aantal objecten en bouwlagen (flat: zes of meer objecten, of drie of
  meer onder elkaar op drie lagen; hoogbouw vanaf negen lagen, galerij vanaf vijf, anders portiek; winkelpand; kantoor, industrie, school,
  zorg, bijgebouw) en uit de gedeelde muren met de buren (rij of hoek, twee-onder-een-kap, vrijstaand). Een specifieke OSM-tag (kerk, school,
  schuur, boerderij, kas, woonboot) blijft gelden; een zwakke tag (`apartments`, `house`, `retail`) volgt BAG als die het tegenspreekt.
- De gevelstijl volgt de bouwperiode (voor 1900, 1900-44, 1945-69, 1970-89, vanaf 1990) met de bestaande generatoren: andere
  palet-families en raamverhoudingen in `models3d_buildings.js`; een rijksmonument krijgt de historische gevel. Geen extra meshes of
  materialen per pand (`scripts/buildingtype_render_test.mjs`), dus de fps verandert niet.
- De rijen in de tegel krijgen de velden `year`, `bk`, `ug`, `vo`, `mon` en `tsrc`. De bron is een bestand in de repo; de wereldbouw
  (Actions) haalt niets op.
- **Constitution 4:** dit is ontwikkeltijd-ophalen van openbare gegevens zonder spelergegevens (alleen een kaartvak als vraag), zoals de 3D
  BAG en AHN al gaan; het spel zelf haalt niets op. Een wijziging van constitution 4 is daarom niet nodig. Bronvermelding: NOTICE.md,
  `docs/LICENTIES.md` en de aftiteling.

## Aanvulling 19-12: het gebouwprofiel, 3D BAG-dakvlakken en luchtfoto

- Per pand een **gebouwprofiel** (`game/js/buildingprofile.js`, puur): soort, stijl, dakvorm, nokrichting, gevel- en dakkleur, gevelritme
  en de kans op schoorsteen, dakkapel, trapgevel en etalage. Het profiel wordt bij het opbouwen van het mesh uit de rijvelden afgeleid en
  staat niet in de tegel; de sleutel is de positieId van het pand. Gevel- en dakkleur zijn alleen bestaande tinten van de generator.
- De **dakvorm, goot en nokrichting** komen uit de LoD 2.2-dakvlakken van de 3D BAG (`scripts/world/fetch_3dbag_dak.py` naar
  `data/world/3dbag_dak.json.gz`, CC BY 4.0, alleen getallen per pand). De **dakkleur** komt uit de open luchtfoto van PDOK
  (`scripts/world/fetch_dakkleur.mjs` naar `data/world/dakkleur.json.gz`, CC BY 4.0, een kleurklasse per dak). Beide alleen tijdens de
  ontwikkeling, met terugval op de oude keten als het bestand er niet is. Nieuwe rijvelden: `rd`, `dk`, `her` (en `colour`, `rcolour`,
  `mat` nu ook in de provincie). Naslag: `docs/GEBOUWEN-REALISME.md`, `docs/DATA-BRONNEN.md`.
- Afgewezen: de volledige LoD 2.2-geometrie in de tegel (groot, veel draw calls; ADR-vrij voorbereid in `docs/BAG-LOD22.md`); een nieuw
  materiaal per dakkleur (meer materialen en draw calls; riet, groen en blauw worden op de dichtstbijzijnde tint getekend); het profiel
  als tegelsectie (groter, en een migratie van tegels zonder winst: de afleiding kost ca. 10 us per pand).

## Aanvulling 29-12: verkeersplateaus uit OpenStreetMap

- `Gde.Baker osm-roads` leest uit het OpenStreetMap-uittreksel dat al in `data/cache/` staat (ODbL, niets opnieuw opgehaald) ook
  `traffic_calming=table` en `choked_table` (verhoogde kruisingsplateaus).
  De uitkomst staat in `godot/data-src/roads/osm-road-features.json`; alleen plek en soort, geen persoonsgegevens.
- Plateaus zijn alleen getekend: de hoogte voor wielen en voeten blijft die van de weg. Drempels en kussens (`hump`, `cushion`) zijn
  niet meegenomen.

## Afgewezen

- **Alleen OSM.** Dit is de oude stand: de tag ontbreekt of liegt op ruim de helft van de panden; het aantal woningen staat er niet in.
- **Een handmatige lijst.** Honderdduizenden panden; elke lijst veroudert en is niet te controleren. Alleen de handgemaakte gebouwen
  (Martinitoren, station, missieplekken) blijven met de hand.
- **Luchtfoto-classificatie.** Een model dat op luchtfoto's het soort raadt is duur, onzeker en niet reproduceerbaar; de BAG zegt het
  gewoon. De luchtfoto (PDOK) dient alleen als vergelijking op de pagina `docs/gebouwen-vergelijk/` om het spelbeeld te beoordelen.
- **Het verblijfsobjectenbestand (met adressen).** Meer detail, maar adressen horen niet in de repo (constitution 4); de pandlaag geeft het
  aantal objecten en de gebruiksdoelen zonder adres.
- **Per object een eigen gebouw.** Niet nodig: het type per pand volstaat voor de generator en de interieurs (ADR 0049).

## Gevolgen

- De hele wereld moet opnieuw gebouwd worden (world-build.yml); tegels worden iets groter door de extra kolommen.
- Het type is nu een afgeleide uit BAG: een pand zonder BAG-record (of dat niet te koppelen is) valt terug op de oude regel.
- De audit meet de samenhang met de BAG, niet de waarheid; de BAG zelf kan achterlopen op de werkelijkheid.
- De audit is de vaste maat: `node scripts/world/gebouwtype_audit.mjs` (met de OSM-pakken), voor en na elke wijziging aan de regels.
