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

## Afstemming met de borden-agent (v077-g-borden, samengevoegd)

`v077-g-borden` is op deze branch samengevoegd. Eén ingang: `speedlimit.js legalLimitKmh(road, x, y, ctx)`, die de borden
(`roadsigns/placement.js`), het bordje bij de meter, de boete, de flitspaal en de AI (`cruiseCapMs`) lezen. Volgorde: matrixbord
(`setDynamicLimit`), dan de wegdata via `roadrules.js roadLimitKmh` (vmax per richting, `maxspeed:conditional`, `road.maxspeed`),
dan de standaardtabel (`roadrules.js defaultLimitKmh`, gelijk aan de tabel van de borden) met de kom uit `road.kom`, anders de
plaatsbron (`setKomSource`), anders de gebouwen rond de weg (`limitCtx`), anders het tempo van de weg. `roadrules_test`
controleert dat bord en regel voor elke wegsoort binnen en buiten de kom gelijk zijn.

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

`stad_spoor.mjs buildLevelCrossings` maakt de overwegen uit de `railway=level_crossing`-knopen (gegroepeerd binnen 18 m) met
de wegen die het spoor erop snijden, voor de stad (`cityRail`, `meta.levelCrossings`) en sinds #1712 ook voor de provincie
(`build_province.mjs`, alle packs, buiten de dekking van de stad; ze gaan via `provincie-land.json` en
`corridorrail.js applyCityRoutes` naar `map.levelCrossings`, zonder dubbele met de stad binnen 30 m). Waarom de provincie er
geen had: het tegelpad las de knopen wel in (`extract_province.py RAIL_NODE`), maar alleen het stadspad bouwde er overwegen
van; de provincie had geen meta voor overwegen. Een proefbouw van twee packs (Hoendiep/Peizerweg en Waterhuizen) gaf 21
overwegen.

Elke weg over een overweg krijgt de soort van de dichtstbijzijnde OSM-knoop (`barrier`, `light`, `bell`). `railway.js`: volle
bomen waar `full`, halve waar `half`, geen bomen waar `no` (een overweg zonder bomen houdt geen auto tegen), geen
knipperlichten waar `light=no`, geen bel waar `bell=no`; zonder tags de oude regel per weg.

Bakens (RVV J11 met onderbord): op een weg met een limiet van 60 km/h of meer en zonder volle bomen een wit bord met 3, 2 en
1 rode strepen op 240, 160 en 80 m voor de overweg, rechts van het verkeer, langs de weg gemeten (ook voorbij het einde van
een wegstuk, over het ene stuk dat doorloopt). `railway3d.js` tekent ze met de overweg (één geometrie, drie materialen) en
zet een provincie-overweg met zijn bakens op het maaiveld (`groundHeightAt`, opnieuw zodra een tegel binnenstroomt).

## Bruggen

- **Packrand.** Een brug over de rand van twee packs werd twee keer opgelost, telkens over een ander deel; de helften sloten
  op de tegelrand niet aan (Marneweg: 5,81 m tegen 5,65 m). `province_profile.mjs sameProfileAcrossPacks`: het tweede pack
  neemt het profiel van het eerste over waar ze overlappen, het verschil loopt naar zijn eigen einde uit. Nagerekend met een
  bouw van de twee packs: 5,81 / 5,81 m.
- **Doorrijhoogte**, gemeten met het dek 1,0 m dik (`roadprofile.js DECK`) tegen `clearanceNeeded`:
  - Middelberterweg over Meerstadlaan (stad, 3,5 en 4,0 m; nodig 4,2): generatorfout. OSM heeft de Middelberterweg als brug
    (layer 1) zonder maxheight en de Meerstadlaan zonder tunnel, layer of maxheight; de stadsoplosser tilt het dek niet ver
    genoeg (4,5 tot 5,0 m hoogteverschil, `CLEARANCE.road + DECK` = 5,6 m).
  - weg 20033904 over de Eemshavenweg (provincie, 4,21 m; nodig 4,6): generatorfout van 0,39 m. De Eemshavenweg (N46, trunk)
    heeft op die stukken `maxheight=default` (geen getal), dus 4,6 m volgens de regel; de packoplosser haalt 5,21 m in plaats
    van 5,6 m.
  - Jukwerderweg (brug, layer 1) over een fietspad (-0,45 m): generatorfout; het fietspad onder de brug heeft geen layer en
    geen gedeelde knoop, en de oplosser ziet de kruising niet (vermoedelijk binnen de 6 m van een brugeinde die niet meetelt).
  - Niet opgelost: alle drie vragen een oplosser die het dek verder tilt of de onderste weg laat zakken, en een wereldbouw om
    het na te rekenen.
- **Fietsbrug naast de Marneweg** (gid 20001691, OSM 183610320): een bult van 0 -> 2,8 -> 0,47 -> 0 m over 23 m. De brug moet
  over een dienstweg eronder; de aanlopen zijn geen brug en krijgen in de provincie geen profiel, dus de hele helling zit in
  het brugstuk. Geprobeerd: de aanlopen (een fietspad van hoogstens 400 m dat alleen op het brugeinde aansluit) een vlak
  profiel als vertrekpunt geven, zoals een brug; de oplosser liet ze vlak en de bult bleef (hij spreidt de helling van 6 %
  voor een fietspad niet over de aanlopen). Teruggedraaid; de oplossing zit in `profile.mjs solve`, niet gedaan.
- **Beweegbare bruggen** bestonden al (`movablebridges.js`, `bridge:movable` uit OSM: klap, draai, hef): waarschuwing, bomen,
  wachtend verkeer en bruglichten; een beweegbare brug ligt op straatniveau. Niets aan veranderd.
- **Correcties per brug** (`game/bridge_fixes.json`) gaan nu op een id uit de plek (`positieid.js` met de soort `brug`, het
  midden tussen de twee einden), zodat ze na een herbouw met andere gid's hun weg vinden; `tileworld.js` zoekt elke weg van
  een tegel op die plek. De oude gid blijft terugval. Migratie: `node scripts/world/bridge_fixes_migrate.mjs --world=<wereld>
  --write` (12 van 12 gevonden op de wereld van integratie-0.74).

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

De extract moet opnieuw (de bron houdt nu de wegregel- en overwegtags, `fetch_corridor.py KEEP`, die `extract_province.py`
overneemt), daarna de wereld. De cache-sleutel van `desktop/build.mjs` bevat `roadrules.js`, `road_streetspace.mjs`,
`stad_spoor.mjs` en `province_profile.mjs`, dus een stage bouwt vanzelf opnieuw.

    python scripts/world/extract_province.py          # ca. 4 min koud (Geofabrik-download plus extract), 32 s met een cachehit
    cd desktop && npm run stage                         # ca. 45 tot 55 min met wereld
    cd .. && node scripts/world/wegen_realisme_audit.mjs --world=desktop/build/game/world --src=data/cache/province --json=wegen.json --strict   # ca. 3 min

Verwacht in de audit: `bron.limiet.aandeel` naar bijna 100 %, `velden.metKom` 100 %, `overweg.inWereld` in de provincie van
0 naar ca. 300, `brug.aansluitingBoven5cm` 0 (de Marneweg), `breedte.aandeel` sterk lager; `--strict` faalt nog op een
zebra buiten een gemapte oversteek, een overweg met 3 cm of meer hoogteverschil of een brugaansluiting van 5 cm of meer.
Tegelgroei: een paar velden per autoweg en per overweg, kolomsgewijs; schatting +1 tot +3 %, ruim onder de toegestane
+30 %; meet `index.json`/`index-provincie.json` en `provincie-land.json` voor en na.

Daarna op de nieuwe wereld: `ring_probe`, `drive_audit`, `junction_sim_test`, `network_drive_test`, `underpass_audit_test`,
`bridge_fixes_test` (de correcties vinden hun weg op de plek) en `landfile_test`.

## Samen spelen

Alles is een zuivere functie van de tegels (dezelfde wegrij, dezelfde regels): elke speler ziet dezelfde wegen,
markeringen en overwegen. De limiet op het bord naast de meter en de boete zijn per speler (die rijdt); de AI en de
overwegen draaien bij wie het spel opende, de gast ziet de bomen via het bestaande overwegbericht. `roadrules.js` valt in
`scripts/coop_coverage.json` onder `road*`.

## Open

- Het andreaskruis als los bord en de slingers bij voet- en fietsoverwegen: niet getekend.
- Laadvenster: de wet (`trafficlaw.js`) geeft binnen het venster geen overtreding meer voor een auto in een autovrije straat;
  de navigatie routeert er nog niet doorheen.
- Bruggen: de drie te lage doorrijhoogtes en de fietsbrug naast de Marneweg (zie Bruggen); C17-borden (maxheight) horen bij
  de borden.
- De hoogte van weg en spoor op een provincie-overweg: de packoplosser pint ze niet (`province_profile.mjs` geeft geen
  overwegen mee); de audit meet het na de wereldbouw.
- BGT/NWB (PDOK): niet gebruikt; de breedte komt uit OSM en de gevels. Een BGT-wegdeelvlak zou de stegenregel exact maken.
- Spitsstrook, parkeervakken, invalidenplaats, bushaltemarkering, drempels, verkeerseilanden: niet getekend.
- Niet in beeld bekeken (geen Electron in deze ronde).

## Godot-versie: de rand van de weg (#1712)

`godot/tools/Gde.Baker/Streetscape.cs` legt de randen, `building.gdshader` tekent de slijtage (geen extra driehoeken). Alles volgt uit de kaartgegevens; de hoogtes van de wereld veranderen niet, dus rijden en lopen blijft gelijk.

| Vorm | Waar |
|---|---|
| Stoepband met voegen, goot met zand en onkruid, kolken | straten met stoep binnen de bebouwde kom |
| Verzonken band | zebra, dwarsend voet- of fietspad, parkeervak langs de straat |
| Doorlopende stoep met inritbanden (geen haaientanden) | woonerf of 30-straat die uitkomt op een grotere weg |
| Een straatvlak zonder band | `living_street` |
| Rommelige overgang naar zand en gras | asfalt buiten de bebouwde kom, niet op snelwegen |

Niet gedaan: verhoogde kruisingsplateaus. De kaartgegevens in de repo kennen geen `traffic_calming`; een regel op wegtype alleen zou ze op verzonnen plekken leggen. Nodig: die OSM-tag ophalen bij het bouwen (ADR 0070 noemt nu PDOK, Kadaster en RCE; akkoord van de eigenaar nodig).
