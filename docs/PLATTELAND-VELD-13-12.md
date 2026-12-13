# Platteland: veldobjecten, dieren en vogels (13-12, #1438 golf 2)

Vraag van de eigenaar (13-12): zijn op het platteland de kale groene vlaktes gevuld met werkende trekkers, velden vol gewassen of dieren? Het ontwerp van 29-11
([WEILAND-LEVEN-29-11.md](<WEILAND-LEVEN-29-11.md>)) gaf kavels, gewassen, vee, balen en AI-boeren; dit werk voegt toe wat nog ontbrak. Alles blijft een pure functie
van perceel-id, streek en speltijd: geen bericht, geen opslag, geen netwerk, geen `Math.random` (Samen spelen: host en gast zien hetzelfde).

## Wat erbij is

| Wat | Waar | Hoe |
|---|---|---|
| Gewassen per streek: koolzaad, mais, tarwe, aardappelen, bieten, uien | `ruralregion.js` (`CROP_SETS`), `parcelambience.js` (`LOOK`, `q.crops`), `farmcrops3d.js` (vormen `raap` en `mais`) | De rotatie per kavel kiest uit de lijst van de streek. Koolzaad en mais zijn alleen beeld (niet in de markt van de boerderij: `GEWAS_IDS` blijft gelijk), zomers: peulen en kolven. |
| Streken Waddenkust en Hondsrug erbij | `ruralregion.js` (`landStreek`) | Lijn van punten met een bereik; wint van de gewone streek van `regioleven.js`, dat ongewijzigd blijft. |
| Sloten in de grasstrook tussen kavels | `parcelfield.js` (`ditches`) | Donker water van 1,6 m in de strook van 3 of 4 m; kans per streek (klei hoog, zand laag). |
| Hekken om weides met vee, drinkbakken bij koeien en schapen | `fenceOf`, `troughs` | Palen om de 3,6 m, twee rails, binnen het kavel; geen hek rond kavels met meer dan 520 m omtrek. |
| Elektriciteitslijn | `poles`, `wires` | Palen van 9 m om de 40 m langs een strook, twee draden per overspanning. |
| Schuilhut, windpomp | `shelters`, `pumps` | Bij weides met vee; de windpomp draait (speltijd). |
| Silo en kapschuur, hooiberg | `silos`, `barns`, `ricks` | Silo en kapschuur in de hoek van een gewaskavel vanaf 8 ha akker (daar groeit geen gewas); hooiberg (roedenberg) naast een hooikavel. |
| Geiten | `goats`, `goatAt` | Op een weide zonder kudde of op ruw gras; lopen rond als functie van de speltijd. |
| Liggend vee | `lying`, `restFraction` | Tot vier liggende koeien, schapen of paarden per kudde; 's middags (11 tot 15 uur) en 's nachts ligt de helft, bij melktijd bijna niemand. |
| Vogels | `birds`, `skyFlocks`, `gullsAround` | Ganzen en kieviten op de grond (vliegen op voor jouw camera binnen 20 m en komen na een minuut terug), een reiger bij een sloot, ganzen in een V hoog in de lucht 's ochtends en in de middag, meeuwen achter een trekker die ploegt of oogst. |

De trekkers, de boeren en hun werktuigen (ploegen, zaaien, maaien, hooien, balen persen, oogsten; overdag, hoogstens drie binnen 800 m) bestonden al
(`activeFarmers`, `parcelambience3d.js`); de meeuwen en het uitsluiten van gewas rond erf en hooiberg zijn nieuw.

**Afwijking van PERCEELRANDEN-21-11 (#1092) op verzoek van de eigenaar (13-12).** Daar stond: geen procedurele randen, een kavel-knip is een kleurverschil.
Hekken en sloten staan nu wel, maar alleen als decor binnen een niet-gekocht perceel (nooit op gekochte percelen, nooit op een kaartobject: dezelfde
`edgeBlocked`-filter als de kavels) en niet als perceelgrens. Ze volgen de kavels die zelf al vaststonden, niet het raster van de wereld. Een hek of sloot uit de
kaart (OSM) en een decorhek kunnen naast elkaar staan; dat is niet gemeten (geen test van dubbele palen).

## Tekenlaag en budget (`parcelfield3d.js`)

Alles is `InstancedMesh` met vertexkleur en `MeshLambertMaterial`: **24 meshes (tekencalls) in totaal**, vast, ongeacht hoeveel er staat; per soort een afstandsgrens
en een plafond (`CAP`). Stilstaande dingen worden alleen bij een tik van de laag (elke 2,5 s of bij krimp na aankoop) opnieuw gezet; alleen geiten, windpompwiel
en vogels bewegen per beeld (hoogstens enkele honderden matrices). Een gekocht perceel krimpt weg met de rest van het decor (geen pop).

| Soort | Plafond | Afstand |
|---|---|---|
| sloten | 260 | 420 m |
| hekpalen / rails | 900 / 1800 | 230 m |
| palen / draden | 140 / 320 | 480 m |
| gebouwen (schuilhut, silo, kapschuur, hooiberg, windpomp) | 40 / 24 / 24 / 24 / 16 | 460 m |
| drinkbakken | 70 | 260 m |
| liggende dieren (koe, schaap, paard) | 60 / 70 / 30 | 300 m |
| geiten staand / liggend | 60 / 60 | 300 m |
| vogels op de grond | 110 per soort | 220 m |
| vogels in de lucht (lichaam / vleugels) | 90 + 60 / 180 + 120 | 1000 m |

Gemeten in node (geen GPU): `rebuild` over 13 echte ontwerpen 0,2 ms, `frame` 0,03 ms, eerste veldontwerp van een perceel hoogstens enkele ms. **Fps is niet
gemeten** (geen echte GPU; AGENTS.md houdt fps-metingen exclusief). Afgestemd met pakket 16: zie het comment op #1052.

## Verdeling over de provincie (`scripts/world/parcel_field_audit.mjs`)

Op de wereld van 13-12 (10.600 percelen > 2 ha, 10.581 met ontwerp). Per 100 ha:

| Streek | Percelen | ha | Sloten | Hekpalen | Palen | Schuilhutten | Silo | Kapschuur | Geiten | Liggend |
|---|---|---|---|---|---|---|---|---|---|---|
| Hogeland | 1.455 | 12.711 | 47,8 | 43,7 | 12,7 | 0,25 | 1,63 | 1,75 | 0,09 | 1,7 |
| Hunsingo | 1.154 | 6.575 | 52,6 | 1.327 | 16,3 | 5,73 | 0,58 | 0,67 | 2,62 | 45,1 |
| Lauwerskust | 1.233 | 11.145 | 45,2 | 87,1 | 11,0 | 0,51 | 0,77 | 1,01 | 0,15 | 3,4 |
| Veenkoloniën | 1.011 | 15.241 | 25,8 | 18,1 | 8,1 | 0,04 | 1,60 | 1,67 | 0,05 | 0,7 |
| Oldambt | 733 | 12.510 | 27,3 | 48,8 | 7,4 | 0,18 | 1,70 | 1,53 | 0,04 | 1,8 |
| Westerkwartier | 430 | 1.764 | 36,1 | 1.005 | 17,6 | 2,27 | 0,17 | 0,40 | 7,43 | 23,6 |
| Waddenkust | 414 | 4.819 | 36,0 | 10,0 | 8,3 | 0,06 | 1,10 | 1,33 | 0,00 | 0,4 |
| Hondsrug | 114 | 1.322 | 14,5 | 17,2 | 6,2 | 0,00 | 1,06 | 1,59 | 0,68 | 0,1 |

(De hoge hekpalen en liggende dieren in Hunsingo en het Westerkwartier komen van de kleine weides daar; de akkerstreken hebben vrijwel geen hek.) Gewassen op de
akkerkavels: Veenkoloniën vooral aardappelen, Oldambt graan met koolzaad en bieten, Westerkwartier vooral mais, Hondsrug mais, aardappelen, bieten en graan,
Waddenkust graan, uien en koolzaad. Het dichtheidsbudget over 120 willekeurige uitkijkpunten (ruimte van 800 m): gemiddeld 15 sloten, 22 hekpalen, 6 palen in
beeld; hoogste 520 hekpalen (plafond 900), 36 sloten (260), 21 palen (140); **geen plafond geraakt**. In 86 vensters van 1 km (2.828 monsters) staat niets op een
weg, in water, op spoor of in een huis.

## Samen spelen

Gelijk voor host en gast, per perceel-id en speltijd (kalenderdag en wereldklok, die de gast van de host krijgt); niets in een bericht, snapshot of savegame. Wat een
speler koopt verdwijnt bij alle spelers die dat perceel als bezet kennen (`perceelBezet` incl. de claim van een medespeler). Lokaal per speler: het opvliegen van
vogels voor de eigen camera en de krimp bij aankoop. Wie later aansluit of wegvalt merkt niets: er is geen staat. Test: `scripts/coop/landveld_test.mjs` (host rekent in
indexvolgorde, gast achterstevoren met eigen cache en eigen laag: bit voor bit gelijk, geen `Math.random`, klok of netwerk in de bronbestanden).

## Beeld (nog niet bekeken)

Scenes `veld-*` in `scripts/beeld/scenes.json` (17 stuks: weides en akkers in Westerkwartier, Hogeland, Waddenkust, Hunsingo, Oldambt, Veenkoloniën, Hondsrug,
elektriciteitslijn, boeren die ploegen, maaien en balen persen, ganzen in de lucht en in de weide); nieuw is de actie `{dag: n}` voor de speldag. De squad heeft
geen Electron gedraaid: **niets van het veld, de dieren en de vogels is in beeld gezien.** De geometrieën zijn alleen in node op afmetingen en eindigheid gekeurd.

## Niet gedaan

Fps; in beeld bekijken; echte hekken en sloten tegen de OSM-hekken en -sloten (dubbele palen); een eigen skelet voor geiten (ze zijn vaste standen met een kleine
beweging); windmolens van de provincie zijn al de skyline van `countrymodels.js`; geen eigen hoogtevolgende sloot (een vlak over de grond van het midden).
