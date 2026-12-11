# F4l: fps en laadtijd na fase 3 en fase 4 (#1460)

Branch `fase4-perf`. Vraag: zijn het spel en het laden trager geworden door de vloersnede van fase 3 (F3p/F3s: straat, stoep, gras,
gewas en LOD-grond niet door de vloer van een binnenset) of door de opwarm van fase 4 (F4g)? De drempels uit de opdracht: p5 meer dan 3%
lager of de laadtijd meer dan 1 s langer, dan de oorzaak zoeken en repareren.

## De meting

`node scripts/perf/fpslaad.mjs --exclusief --variant=<naam>=<gamemap>[::<url-vlaggen>] ... --rounds=4 --dur=15000`
(pagina: `scripts/perf/fpslaad.page.js`, rekenwerk met test: `scripts/perf/fpslaad_lib.mjs`, `scripts/fpslaad_test.mjs`).

- **Exclusief**: de meting wacht tot geen enkel Electron-slot bezet is en er geen `electron.exe` draait, neemt dan alle drie de sloten
  en geeft ze aan het eind vrij. Elke run noteert vooraf het aantal Electron-processen en de CPU-belasting: in alle metingen 0 processen
  en 1 tot 37% CPU.
- **Gepaard**: per ronde draait elke variant één keer, de volgorde schuift elke ronde op. Een verschil wordt per ronde berekend
  (zelfde machinetoestand) en gegeven als gemiddelde ± standaardfout. Het telt als verslechtering bij meer dan 3% minder p5 en meer
  dan twee standaardfouten.
- **Elke run**: een verse Electron met een wegwerpprofiel, de echte opwarm (`?warm`), 1920x1080, preset `quality:hoog,autoResolution:false`.
  Gemeten wordt de laadtijd tot spel-gestart (`__loadMarks.gameStart`). Daarna komt een vaste route met vaste klok en helder weer; de
  speler wordt elk beeld langs een vaste lijn gezet:
  - stad-dag: te voet over de foot-route rond de Grote Markt, 14:00;
  - stad-nacht: dezelfde route om 23:00;
  - platteland: met de auto van Loppersum naar Appingedam;
  - water: een boot bij Zoutkamp;
  - binnen: het tussenfilmpje van M18.intro in zijn kamerset, met 1 snijvolume actief.

  Per fase: fps gemiddeld, p5 en p1 (uit de 95e en 99e percentiel van de frametijd), de langste frametijd, beelden boven 50 ms en de
  hoofdthreadtijd per beeld (`hook.js`).
- **Builds**: alle builds draaien op dezelfde gekopieerde wereld (`GDE_PREBUILT_WORLD`); alleen de JS verschilt.

**Kanttekening bij de absolute cijfers.** In deze omgeving start Electron alleen met `--in-process-gpu`. Het GPU-werk draait dan in het
proces van de pagina en de beelden vallen op veelvouden van de schermperiode (mediaan 66,7 ms, ongeveer 15 fps). De absolute fps zeggen
daarom niets over wat een speler ziet; de verschillen tussen varianten in dezelfde opstelling wel. De hoofdthreadtijd per beeld bevat
hier ook het GPU-werk dat de pagina moet wachten.

## 1. Main tegenover vóór de vloersnede en vóór de opwarm

- main: `667147f8d`
- voor-vloer: `fd43b4645`, de eerste ouder van de merge van fase3-vloer
- voor-opwarm: `69a0a4630`, de eerste ouder van de merge van fase4-opwarm

4 rondes, data in `meting-builds.json`.

Mediaan per variant (fps gemiddeld / p5 / p1):

| Fase | main | voor-vloer | voor-opwarm |
| --- | --- | --- | --- |
| laadtijd tot spel-gestart | 34,4 s | 36,0 s | 34,3 s |
| stad-dag | 16,6 / 9,3 / 6,0 | 16,5 / 10,0 / 4,6 | 15,6 / 7,6 / 5,2 |
| stad-nacht | 16,4 / 10,0 / 6,3 | 16,8 / 12,0 / 7,6 | 16,4 / 11,0 / 5,0 |
| platteland | 15,7 / 9,0 / 3,2 | 17,1 / 9,0 / 2,7 | 17,9 / 11,0 / 2,9 |
| water | 19,4 / 12,0 / 5,1 | 21,1 / 13,5 / 3,2 | 20,5 / 12,0 / 3,4 |
| binnen | **18,3 / 15,0 / 12,0** | 15,7 / 9,8 / 3,1 | 10,3 / 1,8 / 1,4 |

Gepaard (main min vergelijking; voor fps-cijfers betekent positief dat main beter is):

- **Laadtijd**
  - tegen voor-vloer: main +0,2 ± 1,5 s
  - tegen voor-opwarm: main +0,4 ± 0,5 s

  Beide onder de drempel van 1 s. De spreiding komt vooral uit het voorladen van de wegen: dat duurt 6 tot 11 s per run,
  ook binnen dezelfde build.
- **p5 tegen voor-vloer**: geen verschil groter dan twee standaardfouten.
  - stad-nacht: −12 ± 8%
  - water: +5 ± 13%
- **Water tegen voor-vloer** was wel aantoonbaar slechter, maar niet op p5:
  - fps gemiddeld −8,8 ± 3,0%
  - hoofdthread +3,8 ± 1,0 ms per beeld
- **Binnen**: main is veel beter dan beide oude builds, met 15 fps p5 tegen 9,8 en 1,8. Een langste beeld van 83 ms tegen 575 en 742 ms.
  Dat is de opwarm van F4b, F4c en F4g: de oude builds compileerden de shaders van de kamer tijdens het filmpje.

Volgens de drempel van de opdracht is er **geen verslechtering**. Toch is op het water gezocht waar die 4 ms vandaan komen.

## 2. De oorzaak: de straatsnede op grote grondvlakken

Met `?perfoff=` in hetzelfde gestagede main zijn varianten gemeten. Nieuw: `binnensnede` en `straatsnede` in `interiorcut3d.js`,
`snedever` in `farlod.js`. Voor de meting `welke` was er ook `snedegras` in `grass.js`; die schakelaar is na de meting weer weggehaald, omdat het gras de oorzaak niet was en `binnenvloer_test` de volgorde daar keurt. Data in `meting-snede.json`, `meting-fix.json` en `meting-welke.json`.

Water, main tegenover een variant (hoofdthread in ms per beeld; positief = main kost meer):

| Variant | Meting | Hoofdthread | p5 | fps gem |
| --- | --- | ---: | ---: | ---: |
| hele binnensnede uit | snede | 6,3 ± 1,3 | −32 ± 8% | −9,9 ± 1,4% |
| alleen straatsnede uit (F3p/F3s) | snede | 5,5 ± 1,9 | −24 ± 10% | −5,9 ± 2,5% |
| alleen straatsnede uit | fix | 7,7 ± 1,2 | −15 ± 5% | −17,5 ± 2,7% |
| alleen straatsnede uit | welke | 6,5 ± 5,2 | −19 ± 20% | −11,5 ± 7,5% |
| alleen ver-LOD uit (6 materialen van farlod) | welke | 6,4 ± 6,6 | −28 ± 18% | −12,3 ± 10,6% |
| alleen gras uit | welke | 3,0 ± 4,9 | +3 ± 17% | −6,2 ± 9,9% |

- **Water**: de straatsnede kost op het water consequent 5 tot 8 ms per beeld, ook als er geen enkel snijvolume actief is
  (`cutVolumes` 0 in alle buitenfasen). Het grootste deel zit in de vlakke LOD-grond en het LOD-water van `farlod.js`, met water en
  groen tot aan de horizon.
- **Andere fasen**: stad dag en nacht tonen geen verschil. Het platteland wisselt per meting: −14 ± 9 ms, −8 ± 3 ms en −0,3 ± 0,4 ms,
  dus niet stabiel.
- **Laadtijd**: zonder straatsnede is het laden 0,4 tot 3 s korter. Dat verschilt per meting en komt deels uit stappen vóór de shaders,
  dus niet aantoonbaar door de snede.

**Wat níét hielp.** De lus van de snede achter één uniforme vertakking `if (uIntN > 0)` zetten (meting `fix`) won niets: het
verschil met straatsnede-uit bleef 7,7 ± 1,2 ms. De kosten zitten dus niet in het doorrekenen van de zes volumes. Ze zitten in de
aanwezigheid van de snede in de shader: een `discard` en een extra varying, terwijl er geen volume is. Waarschijnlijk zet de `discard`
de vroege dieptetest uit voor die grote vlakken. Die wijziging is teruggedraaid.

## 3. Wat er (nog) niet is gerepareerd, en waarom

De echte reparatie is: de snede in de grote grondmaterialen alleen in het programma zetten als er een kamer met eigen vloer actief is.
Dat kan met een define die meeschakelt met `setInteriorCutVolumes`. Daarvoor moeten beide varianten vooraf opgewarmd en vastgepind
zijn (`pinShaderPrograms`). Anders linken bij elke overgang naar een binnenset tientallen programma's opnieuw in beeld, en dat is
precies de hapering die F4b, F4c en F4g net hebben weggewerkt.

Die wijziging raakt de overgang naar binnen (F4c), de opwarm (F4g) en de vloer van de sets (F3p/F3s), en moet in beeld worden gekeurd
(geen straat of gras door de vloer, geen ontbrekende grond na de overgang). Dat is in deze sessie niet gedaan. De meting voldoet aan de
drempel van de opdracht: geen p5-verlies boven 3% met meer dan twee standaardfouten tegen de oude builds, en geen laadtijd boven 1 s.
Daarom is de wijziging niet blind doorgevoerd. **Voorstel voor een vervolgtaak**, met de meting erbij:
`fpslaad.mjs --variant=main=... --variant=zonder=...::perfoff=snedever`.

## Baseline voor de perf-gate

De perf-gate (`scripts/release/perf_gate.mjs`) verwacht de uitvoer van `scripts/perf/run.mjs` (de releaseroutes), niet die van deze
meting. Zijn baseline (`scripts/release/baselines/perf-baseline.json`) is nog leeg en wordt volgens de afspraak door de coördinator
gevuld met `release_gate --stage=perf --update-baseline`. De cijfers hier zijn daarom geen gate-baseline. Ze zijn wel de vergelijking
voor de volgende fps-ronde: draai `fpslaad.mjs` met dezelfde vlaggen en vergelijk met `meting-builds.json`.

## Samen spelen

Geen spelwijziging: alleen meetgereedschap en vier `?perfoff=`-schakelaars (alleen in een testrun via de url). Niets gaat over het net.

## Nog niet bekeken

- Geen beelden: alles is gemeten via frametijden, de laadmarkeringen en `renderer.info`.
- Niet gemeten: de web-versie, een opstelling met een losse GPU-thread (de gewone spelersopstelling), lagere presets en Samen spelen.
