# Wegen, markeringen, overwegen en bruggen volgens de echte wereld

Naslag bij de spec `.specs-fire/standards/wereld.md` (regel 3: één systeem per onderwerp). Opdracht van de eigenaar
(19-12): de wegen zelf met stroken, richtingen, inrijverboden en maximumsnelheden, de markering op het wegdek, en
overwegen en bruggen die beter passen. Issue: #1460 (de werkstroom) en het eigen issue #1712 "Wegen, markeringen, overwegen en
bruggen volgens de echte wereld".

## Eén bron: `game/js/roadrules.js`

Alle regels van een weg zijn zuivere functies op een wegrij. Wie een limiet, een categorie of een markering nodig heeft,
vraagt het hier; er is geen tweede tabel.

| Vraag | Functie | Wie vraagt |
| --- | --- | --- |
| wettelijke limiet (km/h) in een richting, op een moment | `roadLimitKmh(road, { dir, minute, weekday, wet, builtUp })` | bord naast de meter (`speedlimit.js`), boete (`offences.js`), flitspaal (`flitspaal.js`), verkeers-AI (`aiRoadCruise`), borden langs de weg (borden-agent) |
| kruissnelheid van de AI | `aiRoadCruise(road, map, dir, fallback, klok)` | `vehicle/traffic.js` |
| bebouwde kom | `roadKom(map, road)`: het veld `kom`, anders de gebouwen rond het midden (`builtUpAt`) | idem |
| laadvenster van een autovrije straat | `loadingWindowOpen(road, moment, bezorger)` | (nog niet aangesloten, zie Open) |
| wegcategorie (Duurzaam Veilig) | `roadCategory(road)`: stroomweg, gow80, gow50, etw60, etw30, woonerf, fietsstraat | markering, audit |
| markering (CROW, essentiële herkenbaarheidskenmerken) | `markingPlan(road)`: kantstreep, asstreep, strookscheiding, rode fietsstroken, suggestiestroken | `roadsurface.js` |
| overwegsoort | `levelCrossingKind(tags)` | `stad_spoor.mjs`, `railway.js` |
| bakens voor een overweg | `crossingBeacons(road)` (240/160/80 m, 3/2/1 strepen) | (nog niet getekend) |
| doorrijhoogte onder een brug | `clearanceNeeded(onder)`: maxheight, anders 4,2 m (snelweg 4,6 m, fiets 2,5 m) | audit |

### Velden op een wegrij (wereldbouwer, `worldbuilder.js ruleFields`)

Alleen de sleutels die gelden; een oudere wereld heeft ze niet en krijgt de NL-standaard.

| Veld | Uit OSM | Betekenis |
| --- | --- | --- |
| `vmax`, `vmaxF`, `vmaxB` | `maxspeed`, `maxspeed:forward/backward` | km/h (ook `NL:urban`, `NL:zone30`, `walk`, mph) |
| `vmaxC` | `maxspeed:conditional` | as getagd, bijv. `100 @ (06:00-19:00); 130 @ (19:00-06:00)`, `80 @ wet` |
| `kom` | (bouw: `urbanAt >= 0,5`) | 1 binnen, 0 buiten de bebouwde kom |
| `zone` | `bicycle_road`/`cyclestreet`, `highway=pedestrian`, `zone:maxspeed`/`maxspeed:type` | `fietsstraat`, `voetgangers`, `woonerf`, `zone30` |
| `dlv` | `motor_vehicle:conditional`, `vehicle:conditional`, `motorcar:conditional`, `access:conditional` | laadvenster, as getagd |
| `owb` | `oneway:bicycle=no`, `cycleway=opposite*` | fietsers mogen tegen de richting in |
| `cyc` | `cycleway(:both/left/right)` | bits: fietsstrook R/L, fietspad R/L, suggestiestrook |
| `sw` | `sidewalk(:both/left/right)` | bits: trottoir R/L, of NONE (geen trottoir: `roadsurface.js` tekent er geen) |
| `surf` | `surface` | het wegdek (`roadsurface.js SURFACE_TAG`: asfalt, rode klinkers, grijze kinderkopjes, grind) |
| `lit`, `maxheight`, `bridgeName`, `svc` | `lit`, `maxheight`, `bridge:name`, `service` | verlichting, doorrijhoogte, brugnaam, soort dienstweg |

De extract houdt die tags (`scripts/world/fetch_corridor.py KEEP`), ook de overwegtags `crossing:barrier`,
`crossing:light`, `crossing:bell`, `crossing:saltire` en de oversteektags `crossing`, `crossing:markings`.

### Standaardlimieten (zonder tag)

| Wegsoort | binnen de kom | buiten | onbekend |
| --- | --- | --- | --- |
| motorway | 100 | 100 | 100 (130 alleen getagd) |
| motorway_link | 100 | 100 | 100 |
| trunk / trunk_link | 70 | 100 / 80 | 100 / 80 |
| primary, secondary (+link) | 50 | 80 | 50 |
| tertiary (+link) | 50 | 60 | 50 |
| unclassified, residential | 30 | 60 | 30 |
| living_street, zone woonerf | 15 | 15 | 15 |
| zone fietsstraat, zone30 | 30 | 30 | 30 |
| service, track | geen | geen | geen |

Gelijk aan de tabel `DEFAULT_KMH` van de borden-agent (v077-g-borden, `speedlimit.js`).

## Afstemming met de borden-agent (v077-g-borden)

Beide branches maakten één limietbron; bij het mergen moet er één overblijven. Voorstel (kost een kwartier):

1. `speedlimit.js legalLimitKmh(road, x, y)` van de borden blijft de ingang voor de borden en de matrixborden
   (`setDynamicLimit`, `setKomSource`).
2. Stap 2 en 3 daarin (`road.maxspeed`, `DEFAULT_KMH`) worden `roadLimitKmh(road, { builtUp: road.kom ?? komAt(x, y), dir, ...moment })`
   uit `roadrules.js`; dat leest ook `road.maxspeed`, dus geen veldnaam hoeft te wijken. De wereldbouwer schrijft `vmax`.
3. `limitKmh`/`limitCtx` (deze branch) en `legalLimitKmh` (borden) wijzen naar dezelfde functie; de AI gebruikt
   `aiRoadCruise` (deze branch: per richting, nacht, kom) of `cruiseCapMs` (borden) met dezelfde limiet.

De conflicten zitten in `speedlimit.js`, `offences.js`, `flitspaal.js`, `hud_panel.js` en `vehicle/traffic.js` (beide
branches vervangen `road.speed * 3,6` door de wettelijke limiet). `roadrules.js` heeft geen conflict.

## Markering (`roadsurface.js`)

Eén markeringsmesh per weg met de bestaande atlas (geen extra draw calls). Een weg met `kom` (nieuwe wereld) krijgt het plan
van zijn categorie; een oude wereld houdt de oude regel.

| Categorie | Kantstreep | Asstreep | Strookscheiding | Fiets |
| --- | --- | --- | --- | --- |
| stroomweg | doorgetrokken | (gescheiden rijbanen) | onderbroken 3-9 | |
| GOW 80 | doorgetrokken | dubbel doorgetrokken | onderbroken 3-9 | rode fietsstrook waar getagd |
| GOW 50 | geen (trottoirband) | onderbroken 3-6 (breedte >= 5,5 m) | onderbroken 3-6 | rode fietsstrook met streep 1-1 waar getagd |
| ETW 60 | onderbroken 3-3 | geen | | rode suggestiestroken (breedte >= 5,5 m) |
| ETW 30, woonerf, fietsstraat | geen | geen | | |

Verder ongewijzigd: haaientanden, stopstreep, zebra, pijlen per strook uit `turn:lanes` (één pijl per strook), busbaan.
Zebra's: alleen op een gemapte oversteek (`highway=crossing` met `crossing=zebra/marked/uncontrolled`, ±5 m) waar de kaart
oversteekgegevens heeft (250 m); zonder gegevens de oude regel. Klinkers en kinderkopjes (`surface`) krijgen geen verf.

## Stegen tussen de gevels (`scripts/world/road_streetspace.mjs`)

Een steeg (`service=alley`), woonerf, voetgangersstraat of straat met `sidewalk=no` vult de ruimte tussen de gevels: de
binnenpunten (niet gedeeld met een andere weg) schuiven naar het midden (hoogstens 2,5 m), de breedte wordt de ruimte
tussen de gevels (mediaan naar lengte, min 0,2 m, 3 tot 9 m), en er komt geen tegelstrook naast. Daarna smalt
`road_facades.mjs` hem waar een gevel dichterbij staat. Weeshuisgang (gid 355): 4 m (klasse) wordt 6,1 m (6,3 m tussen de
gevels). Een weg in meer dan één pack doet niet mee.

## Overwegen

`stad_spoor.mjs` geeft elke weg over een overweg de soort van de dichtstbijzijnde OSM-knoop (`barrier`, `light`, `bell`).
`railway.js`: volle bomen waar `full`, halve waar `half`, geen bomen waar `no` (een overweg zonder bomen houdt geen auto
tegen), geen knipperlichten waar `light=no`, geen bel waar `bell=no`; zonder tags de oude regel per weg.

## Bewijs zonder beeld: `scripts/world/wegen_realisme_audit.mjs`

    node scripts/world/wegen_realisme_audit.mjs --world=<game/world> --src=<data/cache/province> [--json=uit.json] [--strict]

Uitslag op de bestaande wereld van integratie-0.74 (alleen lezen, 19-12, vóór de nieuwe wereldbouw):

| Meting | Stad (58 tegels) | Provincie (2.978 tegels) |
| --- | --- | --- |
| eenrichting gelijk aan de bron | 100 % (10.708 wegen) | 100 % (69.913 wegen) |
| rijstroken gelijk aan de bron (waar `lanes` getagd) | 98,9 % (3.024 van 3.058) | 94,7 % (5.716 van 6.035) |
| maximumsnelheid in de wereld (`vmax`) | 0 % van 7.635 getagde wegen | 0 % van 38.281 getagde wegen (de wereld is van vóór deze branch) |
| pijlen per richting = rijstroken | 0 fout van 765 | 0 fout van 662 |
| zebra's: oude regel / nieuwe regel / op gemapte oversteek | 912 / 687 / 136 | 1.660 / 929 / 187 |
| overwegen in de wereld / in de bron | 4 / 314 | 0 |
| overweg weg-spoor hoogteverschil | max 0 cm (1 gemeten) | - |
| brugeinde-aansluiting >= 5 cm | 0 van 80 | 2 van 82 (Marneweg bij (-20037, -15925): 16 cm) |
| doorrijhoogte te laag | 2 (Middelberterweg over Meerstadlaan, 3,5 en 4,0 m) | 2 (Eemshavenweg 4,21 m onder een weg, 4,6 m nodig; Jukwerderweg boven een fietspad) |
| stegen smaller dan de ruimte tussen de gevels (> 1,5 m) | 831 van 902 (o.a. Weeshuisgang 6,3 m, 4 m getekend) | - |

Na de wereldbouw hoort `bron.limiet.aandeel` naar ~100 % te gaan, `velden.metKom` naar 100 % en `breedte.aandeel` sterk te
dalen. De zebra-regel "op een gemapte oversteek" is per constructie 100 %.

De bestaande wereldchecks met deze branch: `underpass_audit_test` 30/30. `junction_sim_test`, `network_drive_test`,
`lanes_test` en `lane_direction_test` liepen op de bronbestanden van integratie-0.74 (zie het issue voor de uitslag);
`ring_probe` en `drive_audit` zijn zwaar en voor de coördinator.

## Voor de coördinator: de wereldbouw

De extract moet opnieuw (de bron houdt nu meer tags), daarna de wereld:

    python scripts/world/extract_province.py          # ca. 4 min (koud), Groningen en Drenthe
    cd desktop && npm run stage                         # ca. 45 tot 55 min met wereld (de cache-sleutel bevat nu roadrules.js en road_streetspace.mjs)
    node scripts/world/wegen_realisme_audit.mjs --world=desktop/build/game/world --src=data/cache/province --strict

Verwacht: de tegels worden iets groter (een paar velden per autoweg, kolomsgewijs; schatting +1 tot +3 %, ruim onder de
toegestane +30 %); meet `index.json`/`index-provincie.json` voor en na. Daarna `ring_probe`, `drive_audit`,
`junction_sim_test`, `network_drive_test` en `underpass_audit_test` op de nieuwe wereld.

## Samen spelen

Alles is een zuivere functie van de tegels (dezelfde wegrij, dezelfde regels): elke speler ziet dezelfde wegen,
markeringen en overwegen. De limiet op het bord naast de meter en de boete zijn per speler (die rijdt); de AI en de
overwegen draaien bij wie het spel opende, de gast ziet de bomen via het bestaande overwegbericht. `roadrules.js` valt in
`scripts/coop_coverage.json` onder `road*`.

## Open

- Overwegen in de provincie: 314 OSM-overwegen, de wereld kent er 4 (alleen de stad, `meta.levelCrossings`). De provincie
  heeft een eigen pad nodig (overwegen per tegel, `railway.js` gestreamd); groot werk, eigen issue.
- Bakens (240/160/80 m), het andreaskruis als bord, de slingers bij voet- en fietsoverwegen: de regel staat
  (`crossingBeacons`), het tekenen nog niet.
- Laadvenster: `loadingWindowOpen` is er, maar de navigatie en de boete vragen het nog niet (een bezorger in een
  voetgangersgebied blijft een overtreding).
- Bruggen: de aansluiting en doorrijhoogte worden gemeten; de vier gevallen hierboven zijn nog niet opgelost; C17-borden
  (maxheight) horen bij de borden-agent; `bridge_fixes.json` met vaste gid's is niet vervangen door positie-id's.
- Marneweg (16 cm), diagnose: de brug is op de tegelgrens (tegel 213_597 / 213_598, x = -20037,3) in twee rijen geknipt
  (gid 20001681 en 20001403) en elke helft kreeg een eigen hoogteprofiel: 5,65 m aan de ene kant van de knip, 5,81 m aan
  de andere. Oplossing hoort in het provincieprofiel (`province_profile.mjs`/`profile.mjs`): de knoop op de tegelgrens als
  gedeelde knoop meenemen in één oplossing, of na het knippen de z op de knip gelijk trekken. Ernaast ligt de
  fietsbrug (gid 20001691) met een bult (0 -> 2,8 -> 0,47 -> 0 m over 23 m); zelfde soort oorzaak vermoed. Niet aangeraakt
  zonder wereldbouw om het te controleren.
- BGT/NWB (PDOK): niet gebruikt; de breedte komt uit OSM en de gevels. Een BGT-wegdeelvlak zou de stegenregel exact maken.
- Spitsstrook, parkeervakken, invalidenplaats, bushaltemarkering, drempels, verkeerseilanden: niet getekend.
- Niet in beeld bekeken (geen Electron in deze ronde).
