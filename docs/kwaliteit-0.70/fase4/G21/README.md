# G21: de opwarmrij ontdubbelt per programma en loopt leeg (#1460)

Branch `fase4-opwarmrij`, vervolg op [G20](../G20/README.md). G20 vond twee dingen in de opwarmrij van `game/js/scene3d/prewarm3d.js`:

1. De rij liep na het laadscherm nooit leeg. Er stonden 2500 tot 3800 stand-ins in en dat aantal groeide. `prewarmQueued()` werd daardoor
   niet meer onwaar, en alles wat daarop wachtte, liep tot zijn time-out.
2. Een stand-in van een pool viel als "dood" uit de rij zodra de pool groeide, en kwam niet meer terug.

## Oorzaak

**Waarom de rij groeit.** De rij hield een stand-in bij per **materiaal**, met als sleutel `m.id.version|indeling`. Er was dus geen stand-in
per programma. Veel materialen delen echter één programma: een kloon per auto, per voetganger of per gebouw, en een kopie per pool. Elke
nieuwe auto en elk nieuw gebouw zette daardoor nieuwe stand-ins in de rij, ook als hun programma al lang bestond.

Na het laadscherm verwerkte de rij acht stand-ins per batch. Elke batch duurde minstens een halve seconde: de eerste linkvraag kwam pas na
twee keer 250 ms. Dat is hoogstens 16 per seconde, terwijl er in de stad veel meer bijkwamen. Volgens de tellers kwamen er in een rondrit
13.600 stand-ins in de rij:
- 5.500 werden getekend;
- 8.100 vielen weg als dood, omdat hun auto al weg was voordat ze aan de beurt kwamen.

Het was geen dubbele inschrijving: elk object werd één keer per materiaal ingeschreven.

**Waarom een pool wegviel.** `DrawPool.rebuildGeometry` (`multidraw3d.js`) gooit bij het groeien de oude geometrie weg. De stand-in tekende
nog die oude geometrie en gold daarom als dood. De scan sloeg de pool daarna over, want hij had zijn materiaal al gezien. Het programma van
die pool werd dus niet meer opgewarmd.

## Wat er veranderd is (`prewarm3d.js`)

- **Opzoeken per stand-in** (`examinePrewarm`). Dit gebeurt elk beeld, ook terwijl er een batch op zijn link wacht.
  - Elke stand-in wordt apart gecompileerd tegen een scène met alleen de lichten, de mist en de omgeving. Bij een bekend programma is dat
    een cache-treffer: alleen de parameters, geen link.
  - Dat geeft het echte three-programma. De sleutel is `programma.id|mesh-indeling`.
  - Is die sleutel al gedekt (getekend, in de lopende batch of opgezocht en wachtend), dan valt de stand-in weg. Alleen wat nieuw is, gaat
    in een batch.
  - De lichtenlijst volgt wat `render()` ziet: een verborgen groep verbergt ook zijn lichten. Hij wordt elke 500 ms ververst. De lichtrig
    schakelt via de eigen `visible` van zijn lichten, dus `withLightRig` blijft gewoon werken.
- **Dosering.** Het opzoeken start de links.
  - Na het laadscherm komen er hoogstens twee nieuwe programma's per beeld bij, en één als het spel in dat beeld zelf al compileerde. Ter
    vergelijking: perf-r3 zag 44 nieuwe programma's in één beeld, en het spel zelf staat er 6 per beeld toe.
  - Hoogstens vier batches opgezochte stand-ins wachten tegelijk.
  - Een batch is nu vooral een tekening van programma's die al gelinkt zijn. Hij telt na het laadscherm 24 stand-ins (was 8) en stelt de
    eerste linkvraag na 250 ms.
  - Een batch met alleen een nieuwe mesh-indeling (het programma is al getekend) tekent meteen in het volgende beeld.
  - Achter het laadscherm blijft de batch 64.
- **Een gegroeide pool blijft gedekt** (`reviveProxy`).
  - Is de geometrie van een stand-in weggegooid, terwijl de bron nog hetzelfde materiaal met dezelfde mesh-indeling tekent, dan neemt de
    stand-in de huidige geometrie van de bron over. Bij een pool neemt hij ook de matrixtextuur over.
  - Wat echt weg is, blijft weg: een verdwenen auto of een weggegooid materiaal.
- `prewarmStats()` telt wat er gebeurt: in de rij gezet, opgezocht, dubbel, dood, teruggekomen, getekend en de batches.
- `?perfoff=opwarmrij` zet het oude gedrag terug, voor de A/B-meting (docs/ONTWIKKELEN.md).

## Bewijs

### 1. Pure test: `scripts/opwarmrij_test.mjs` (31)

De test gebruikt een nep-renderer die programma's deelt op een sleutel, zoals three dat doet, en een klok. Hij controleert:
- 310 materialen met twee programma's: één stand-in per programma en mesh-indeling getekend, 307 als dubbel weggevallen, en de rij leeg
  na twee batches;
- 40 nieuwe programma's tegelijk: hoogstens twee per beeld;
- een aanwas van 360 per seconde: oud groeit de rij boven 1000, nieuw blijft ze op 12 of minder en is ze direct leeg zodra de aanwas stopt;
- een pool die groeit in de rij of tijdens de batch: hij wordt getekend met de nieuwe geometrie. Oud viel hij weg;
- een verdwenen voorwerp en een weggegooid materiaal: die blijven weg;
- de opzoek-scène: zonder lichten van een verborgen groep, met de mist, en met een nieuw licht na het verversen.

### 2. F4g-opwarmrondrit: `scripts/qa/opwarm_rondrit.mjs`

Dit is dezelfde stage, met de wereld van een recente build. Zes runs zijn afwisselend gedraaid. Alleen `?perfoff=opwarmrij` verschilt.

| run | bij het tekenen gelinkt | wachten op de opwarmrij (3 sets + trein) | stand-ins in de rij / getekend / dood | rij aan het eind |
| --- | --- | --- | --- | --- |
| oud 1 | 1 (trein-LOD) | 12,2 / 12,2 / 12,0 / 10,6 s | 13.676 / 5.562 / 8.103 | 7 |
| oud 2 | 1 (trein) | 9,9 / 12,1 / 12,1 / 12,0 s | 13.687 / 5.511 / 8.145 | 23 |
| oud 3 | 2 (trein-LOD, plattelandsprop) | 13,0 / 12,1 / 10,6 / 12,0 s | 13.611 / 5.513 / 8.089 | 8 |
| nieuw 1 | 1 (trein) | 0 / 0 / 0 / 0 | 13.179 / 715 / 922 (11.540 dubbel) | 2 |
| nieuw 2 | 0 | 0 / 0,2 / 0 / 0 | 11.142 / 704 / 1.280 (9.158 dubbel) | 0 |
| nieuw 3 | 0 | 0 / 0 / 0 / 0 | 10.534 / 707 / 1.541 (8.286 dubbel) | 0 |

De nieuwe runs zijn gedaan met de definitieve dosering. Drie eerdere runs met batches van 8 gaven ook 1, 1 en 1 link bij het tekenen en
0 tot 0,2 s wachten.

Uitkomst:
- **De wachttijd verdwijnt.** Oud wachtte de rondrit voor elke set en de trein 10 tot 13 s: de rij werd niet leeg tot de time-out van 12 s.
  Nieuw is dat 0 s.
- **Er wordt veel minder getekend.** Nieuw tekent 700 stand-ins in plaats van 5.500, voor dezelfde dekking.
- **Teruggekomen pools:** 12 tot 19 per run.
- **Links bij het tekenen.** Hier blijft het verschil klein: oud 1, 1 en 2, nieuw 1, 0 en 0. Wat overblijft, zijn de wagens van de trein
  (MeshStandard met vertexkleur), geen pools. De spreiding van 1 tot 11 die F4g zag, kwam in deze zes runs niet terug. Dat de gegroeide
  pool die spreiding verklaarde, is dus niet bewezen. De pool is nu wel gedekt.

### 3. fpslaad, binnenfase

`node scripts/perf/fpslaad.mjs --slot --variant=na=desktop/build/game --variant=oud=desktop/build/game::perfoff=opwarmrij --rounds=3 --dur=15000 --only=binnen`

De meting liep **niet exclusief**: tegelijk draaiden Electron-processen van andere agents. De fps-getallen zijn daarom alleen indicatief.
De wachttijd en de tellers zijn wel hard.

| | nieuw | oud |
| --- | --- | --- |
| wachten op de opwarmrij vóór het filmpje | **0 / 0 / 0 ms** | 12.056 / 12.226 / 12.159 ms (time-out) |
| rij op dat moment | 0 / 0 / 0 | 2.969 / 2.713 / 2.885 |
| binnen fps gem / p5 / p1 (mediaan) | 27,1 / 20 / 15 | 25,3 / 15 / 10 |
| gepaard (nieuw − oud) | hoofdthread **−8,9 ± 0,4 ms** per beeld, p1 +53 ± 7 %, p5 +11 ± 11 %, laadtijd 0 ± 2,7 s | |

Met batches van 8 (de eerste versie) wachtte de binnenfase nog 7 tot 12 s: de rij was klein (0 tot 125), maar liep in 2 van de 3 runs
niet helemaal leeg. Daarom staat de dosering nu per beeld en niet per batch. Volgens de drempel van F4l is er **geen verslechtering**.

Data: `meting-g21.json` (beide fpslaad-reeksen en de rondrit-samenvatting).

### 4. Tests

Allemaal groen:
- `opwarmrij_test` (31, nieuw);
- `opwarmlijst_test` (61);
- `binnenvloer_test` (206);
- `binnenset_overgang_test` (57);
- `interior_isolation_test` (83);
- `gfx_budget_test`;
- `fpslaad_test`;
- `rules_audit --from=origin/main`: 0 bevindingen.

## Gevolg elders

`main.js` zet het spawnbudget voor verkeer op 4 zolang `prewarmBusy()` waar is. Met de oude rij was dat na het laadscherm vrijwel altijd
zo. Het verkeer vult zich nu dus weer op het normale tempo, zoals bedoeld. Ook de lussen van het laadscherm die op `prewarmBusy()` wachten
(openingsbeelden, tour) kunnen nu eerder stoppen. De laadtijd veranderde in de metingen niet aantoonbaar.

## Bijvangst

`opwarm_rondrit.mjs` haalt `electron.log` vóór de run weg. Een run die de tijdslimiet haalde, gaf anders het resultaat van de vorige run in
dezelfde map; dat gebeurde hier één keer. Daarnaast is er `--limiet=<min>` voor een drukke machine.

## Samen spelen

Geen spelwijziging. Het gaat alleen om welke shaders elke speler lokaal voorbereidt; er gaat niets over het net. Een gast heeft zijn eigen
rij.

## Nog niet bekeken

- Een exclusieve fps-meting (alle sloten, stille machine).
- De web-versie, Android en de lage preset (schaduwen uit, dus geen diepte-stand-ins).
- De wagens van de trein die nog bij het tekenen linken (1 per run, in beide varianten). Dat is een eigen tweeling-kwestie (`buildTrainWarmup`)
  en staat los van de rij.
