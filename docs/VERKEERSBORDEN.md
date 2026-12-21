# Verkeersborden volgens het RVV 1990

Naslag bij `game/js/roadsigns/` (spec: `.specs-fire/standards/wereld.md`). De eigenaar vond dat de borden niet klopten met het echt. Dit document beschrijft hoe het nu werkt, wat de afspraken met de wereldbouw zijn en wat nog open staat.
Bewegwijzering: [BEWEGWIJZERING.md](BEWEGWIJZERING.md). Snelweg, matrixborden en de Ring: [SNELWEGBEBORDING.md](SNELWEGBEBORDING.md). Galerij: [verkeersborden-galerij.html](verkeersborden-galerij.html).

## Modules

| bestand | wat |
|---|---|
| `roadsigns/catalog.js` | 267 borden: A t/m L, onderborden, spoor, wegnummers, hectometer en matrixbeelden. Per bord: vorm, maat in mm, RAL-tinten, rand, pictogram als vector, montage (paal 7,6 cm; onderrand 2,2 m bij een voetpad, 1,5 m in de berm; 0,6 m zijdelings). |
| `roadsigns/draw.js` | Tekent een bord en een wegwijzer. Eén bron voor SVG (de galerij) en canvas (de atlas in het spel). |
| `roadsigns/signfont.js` | Breedtes van de bordenletter (Barlow Condensed SemiBold), uit de TTF gelezen door `scripts/roadsigns_font.mjs`. |
| `roadsigns/placement.js` | Waar welk bord staat, puur uit het wegennet. Opslag: 12 bytes per bord. |
| `roadsigns/signs3d.js` | De borden in 3D: één gedeelde atlas, een InstancedMesh per bordsoort en een voor alle palen, één programma. |
| `roadsigns/wayfinding.js` | Gerouteerde bewegwijzering (zie BEWEGWIJZERING.md). |
| `roadsigns/msi.js`, `msi3d.js` | Matrixportalen op de echte plekken (zie SNELWEGBEBORDING.md). |
| `speedlimit.js` `legalLimitKmh` | Dé limietbron: bord, AI (`cruiseCapMs`), boete (`offences.js`, `flitspaal.js`) en het bordje naast de meter lezen alle vier deze functie. |

Verwijderd: `roadsignrules.js` (snelheid uit gebouwdichtheid), `signblades.js` en de verzonnen wegwijzers in `streetclutter.js` (Centrum, Zernike enz. willekeurig verspreid), de borden in de straatrommel en de wegwijzers op kompasrichting (`placesigns.js` junctionBoards). Er is nu één systeem.

## Eén limiet

`legalLimitKmh(road, x, y)` bepaalt de limiet in deze volgorde:
1. **Dynamische limiet.** Het matrixbord achter je, tot 900 m ver (`msi.js msiLimitAt`, via `setDynamicLimit`).
2. **`road.maxspeed`** (km/h, uit OSM).
3. **Standaard volgens het RVV 1990**, binnen of buiten de kom:

| wegsoort | kom | buiten |
|---|---|---|
| motorway, motorway_link | 100 | 100 |
| trunk / link | 70 | 100 / 80 |
| primary, secondary (en links) | 50 | 80 |
| tertiary | 50 | 60 |
| unclassified, residential | 30 | 60 |
| living_street | 15 | 15 |
| busway | 50 | 50 |

   De kom is `road.kom` als die is gezet, anders de komcirkel van het plaatsnaambord (`placesigns.js entryOf`, zodat het H1-bord en de limiet op dezelfde plek wisselen). Zonder plaatsdata is het een schatting uit het tempo van de weg.
4. **Weg zonder soort:** het eigen tempo, afgerond op 5 km/h (het oude gedrag).

De vaste borden langs de weg rekenen met `dynamic = false`, dus zonder matrixborden.
De AI rijdt `min(eigen tempo van de weg, limiet)`, behalve bij een achtervolging.

## Plaatsingsregels (placement.js)

Elk bord staat rechts van het verkeer dat het leest, 0,6 m van de rand van de rijbaan tot de rand van het bord, en kijkt naar dat verkeer. Een paal staat nooit op een rijbaan of fietspad. Twee borden op dezelfde plek: het tweede schuift 1,2 m op.

| regel | borden |
|---|---|
| snelheid | A1 waar de limiet over de doorgaande route wisselt; herhaling na een kruispunt op een weg met een afwijkende limiet (niet 50 of 80); 30-zone A1-30-ZB / A2-30-ZE bij de ingang en uitgang van een erftoegangsweg |
| eenrichting | C2 aan het uiteinde (inrijden verboden), C3 aan het begin |
| voorrang | B6, of B7 waar de kruising een stop heeft; D1 boven B6 bij een rotonde; B1 op de voorrangsweg |
| zebra | L2 voor elke oversteek op een gebiedsontsluitingsweg |
| autoweg | G1/G3 aan het begin van een toerit, G2/G4 aan het eind van een afrit |
| doodlopend | L8 bij een woonstraat zonder aansluiting aan het eind |
| overweg | J10 (slagbomen); buiten de kom 240 m ervoor, met aftelbakens 3-2-1 op 240/160/80 m; het Andreaskruis staat al bij de overweg (railway/overwegen) |
| verkeerslichten | J32 150 m voor een kruising met lichten buiten de kom (limiet 70 of hoger) |
| fietspad | G11 3 m na het begin van een vrijliggend fietspad (80 m of langer) bij een weg met limiet 60 of meer; rechts van de fietser, 2,2 m onderrand; op de provinciekaart 343 borden |
| bebouwde kom | H1/H2 (plaatsnaambord en einde kom): blauw met witte letters, `placesigns.js` |

Nog niet: G13 (onverplicht fietspad; de kaart kent het verschil niet), E-parkeren buiten de bestaande parkeerborden in `streetclutter.js`, bushalte (L-bord; het bestaande haltebord blijft), en het herhalen van A1 na elke kruising op 80-wegen buiten de kom.

## Interface met de wereldbouw (infra, branch v077-g-echt)

Ik lees deze wegattributen als ze er zijn. Ontbreekt er een, dan geldt de terugval:
- `road.maxspeed` (km/h, getal): uit OSM `maxspeed` → stap 2 hierboven. Terugval: de standaard.
- `road.kom` (true/false): optioneel. Terugval: de komcirkel.
- `road.oneway`, `road.type`, `road.cat`, `road.width`: bestaan al.
- `road.ref` (wegnummer, bv. "N46"): voor wegnummerschildjes. Staat nog niet in het provinciale net (`provincie-roads.json.gz`); als `ref` daar komt, kan de bewegwijzering de schildjes tonen.
- Kruispunten `traffic_signals`, `priority_road` en `give_way`/`stop`: `junctions.js` levert ze aan `placement.js` (B6/B7/B1/J32).
- Vluchtstroken, geluidsschermen, vangrails en lichtmasten zijn geometrie van de infra-agent, niet van dit systeem.

## Wereldbouw: wat de coördinator draait

- **Volledig:** de wereldbouw zoals gewoon (`node scripts/world/build_province.mjs …` via de stage). `writeProvince` schrijft nu ook `wegwijzers.json.gz` naast `provincie-roads.json.gz`. Dat kost ongeveer 15 s extra.
- **Los, op een gebouwde wereld (genoeg zolang de wegen niet veranderen):**
  ```
  node scripts/world/build_wegwijzers.mjs --world=desktop/build/game/world
  ```
  Duur ongeveer 15 s; schrijft `wegwijzers.json.gz` (≈150 KB). Zonder dat bestand zijn er geen wegwijzers. Alle andere borden komen uit de kaart en hebben geen bouwstap nodig.
- **Matrixportalen:** `game/data/msi_groningen.json` staat in de repo. Bijwerken staat in SNELWEGBEBORDING.md.

## Prestaties

- **Atlas:** één canvas van 2048×2048 met cellen van 128 px, voor- en achterkant per bordsoort. De vorm komt uit de alfa (alphaTest), dus er is geen geometrie per vorm.
- **Meshes en programma's:** een InstancedMesh per bordsoort (18 soorten in de stad) en een voor alle palen. Eén MeshStandardMaterial, dus geen extra programmavarianten. De matrixborden gebruiken een MeshBasicMaterial met map, hetzelfde soort als de bordenatlas van streetfurniture3d.
- **LOD:** binnen ongeveer 60 m de scherpe atlas, verder de mipmaps (een gekleurd vlak), voorbij 260 m niets.
- **Rekenwerk:** de plaatsing rekent één keer per wegversie (alle borden van de stadskaart: ≈0,25 s, eerder 0,4 s voor roadsignrules). Hij wordt hooguit elke 3 s opnieuw berekend en de instances worden pas na 12 m beweging opnieuw gevuld.
- **Budgettest:** `roadsigns_placement_test.mjs` controleert dat het drukste stuk ≤ `SIGN_CAP` (900) blijft en dat er ≤ 64 soorten tegelijk zijn.

## Samen spelen

Borden, wegwijzers en matrixportalen zijn een wereldfeit. Elke speler (host en gast) rekent ze uit dezelfde kaart en dezelfde bestanden, en er gaat niets over het net.
De toestand van een matrixportaal (file, ongeluk, regen) komt uit het verkeer en het weer dat de speler zelf ziet. De weersklok volgt de host, het verkeer is lokaal. Een gast kan dus bij een file een ander beeld zien dan de host. Dat is bewust: de limiet die hem beboet is die van zijn eigen beeld.
Tests: `roadsigns_placement_test.mjs` (deterministisch), `roadfurniture_test.mjs`.

## RVV-codes: wat de opdracht noemde en wat het RVV 1990 zegt

| in de opdracht | RVV 1990 | bord |
|---|---|---|
| C14 snelheid | A1 (A2 einde, A4 advies) | maximumsnelheid |
| F1 kom | H1/H2 | bebouwde kom (blauw, wit) |
| G7 eenrichting | C3 (C2 = inrijden verboden) | eenrichtingsweg |
| F1 inhalen | F1 | inhaalverbod |
| G7 | G7 | voetpad |

## Bewijs

- `node scripts/roadsigns_catalog_test.mjs`: catalogus, tekenen zonder NaN, binnen het vak.
- `node scripts/roadsigns_placement_test.mjs`: limietbron, compacte opslag, determinisme en budget. Met GAME_WORLD ook op de echte wereld.
- `node scripts/roadfurniture_test.mjs`: met GAME_WORLD. Elk bord rechts van het verkeer en buiten de rijbaan, snelheid gelijk aan speedlimit.js.
- `GAME_WORLD=… node scripts/world/verkeersborden_audit.mjs`: op de stadskaart 4499 borden van 18 soorten; 44 van 44 snelheidsborden tonen de limiet van het spel.
- `node scripts/roadsigns_gallery.mjs [--check]`: de galerij.

Nog niet bekeken: de borden in 3D in het spel. Er mocht geen Electron draaien en de galerij is SVG. De camerapunten voor de beeldronde staan in SNELWEGBEBORDING.md.
