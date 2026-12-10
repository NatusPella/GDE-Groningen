# F4g: shader-haperingen bij het eerste beeld (#1460)

Branch `fase4-opwarm`. Vraag: welke programma's linkt het spel pas bij hun eerste tekenbeurt, ná de opwarm bij de start, en hoe krijgen we
dat naar 0 (of een kleine, verklaarde rest) zonder het laden merkbaar te verlengen?

## De meting

`node scripts/qa/opwarm_rondrit.mjs --tag=<naam>` (pagina: `scripts/qa/opwarm_rondrit.page.js`) start Electron met de echte opwarm
(`--url-flags=warm`), slaat de film over en rijdt een vaste rondrit met bevroren klok en weer:

stad overdag te voet, met de auto (met slip), bij het station, 's avonds, 's nachts te voet en met de auto; platteland overdag, ver en 's nachts;
water met een boot; Bourtange koud; drie tussenfilmpjes (M20.3, M18.intro, M25.intro, voorbereid zoals het spel dat in de stap ervoor doet);
een treinrit; 's nachts één prop van elke soort omver (19 soorten); dageraad; en een tweede ronde stad overdag en 's nachts.

Elke groei van `renderer.info.programs` na het startscherm wordt gelogd met object, ouderketen, materiaal, programmaparameters en het verschil
met het dichtstbijzijnde bestaande programma (`programwatch.js`). Soorten: **tekenen** (pas bij de eerste tekenbeurt gelinkt: dit is de
hapering of het ontbrekende stukje beeld), **compile** (bewust voorbereid) en **opwarm-stand-in** (de opwarmwachtrij, laag 31).
Uitvoer: `opwarm-<tag>.json` en een tabel per fase.

## Oorzaken (wat bij het tekenen linkte)

| Wat | Waarom |
| --- | --- |
| De routelijn (GPS-lint) | begon als lege geometrie zonder kleurkanaal: bij de eerste route een variant met `vertexAlphas` |
| Schaduw van geparkeerde auto's, pools van de statische scène | de schaduwpas tekent zonder scène, dus zonder mist; de opwarm compileerde de schaduwvariant mét mist (sleutel klopte nooit) |
| Omvallende props 's nachts (paaltje, fietsenrek, ...) | het losse lichaam (`makeMesh`) werd nooit opgewarmd, en alleen in de lichtstand van het moment |
| De kamer van M18.intro 's nachts, gebouwen die bijkomen, nieuwe pools | alleen de huidige lichtstand voorbereid; de nachtrig gaat ook overdag aan (zwaailichten, een set die hem leent) |
| Treinen op afstand | LOD-niveau 1 van een wagen staat onzichtbaar naast de wagen; `renderer.compile` slaat het onzichtbare over |
| Maaistroken, struiken en waterbakken van de weilanden | de laag (`parcelambience3d.js`) ontstaat in de eerste frame van het spel, ná de opwarm |

## Wat er veranderd is

- `routeribbon3d.js`: `emptyRibbonGeometry()`, een onzichtbare plaatshouder met dezelfde kanalen als het echte lint.
- `prewarm3d.js`: schaduw-stand-ins in beide lichtstanden en zonder mist (`withoutFog`), batches per lichtstand én per schaduw/kleur.
- `breakables.js`: één opwarmkopie per prop-soort (`bodyWarmKey`), gedoseerd (één per 0,2 s), via `setBodyWarmer` in `scene3d.js`.
- `scene3d.js`: `precompile` warmt ook de andere lichtstand (via de opwarm); `drawHub.onPool` idem, met de schaduwvariant zonder mist.
- `railway3d.js`: `buildTrainWarmup(type)`, per treinsoort een tweeling met LOD-niveaus in de opwarmlijst bij de start.
- `parcelambience3d.js` / `parcelambiencelive.js`: `env.warm` (= `warmProgramsOf`) voor de groep en elke latere plantmesh.
- Uitzetten om te vergelijken: `?perfoff=beidelicht`, `omvalwarm`.

## Voor en na

Programma's die bij de eerste tekenbeurt linkten, na het startscherm, op de hele rondrit:

| Run | Code | Laden tot game-started | startWarm | filmLicht | variantlijst | shaders | Programma's start → eind | Bij het tekenen |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| voor-r2 | main | 54,1 s | 13,3 s | 8,9 s | 1,3 s | 4,0 s | 393 → 465 | 7 (kortere rondrit) |
| voor3 | main | 58,4 s | 13,2 s | 8,3 s | 1,4 s | 4,1 s | 390 → 469 | **10** |
| na | ronde 1+2 | 49,1 s | 13,5 s | 8,2 s | 1,6 s | 3,3 s | 388 → 469 | 4 |
| na2 | ronde 1+2 | 34,1 s | 10,1 s | 6,1 s | 3,0 s | 3,2 s | 390 → 469 | 11 (pools en weilanden, toen nog niet gedekt) |
| na3 | + pools | 38,1 s | 10,5 s | 6,1 s | 3,3 s | 1,8 s | 391 → 478 | 3 |
| na4 | alles | 35,9 s | 10,1 s | 6,1 s | 3,0 s | 1,7 s | 395 → 469 | **1** |

De tweede ronde (stad dag en nacht) linkt in alle runs na de wijziging niets meer bij het tekenen.

**Laadtijd.** De machine was tijdens de voor-runs drukker (alle marks hoger); een gepaarde meting op een stille machine is niet gedaan. Wat
wel te zien is: de lijst met varianten (`variantlijst`, de treintweelingen) kost ca. 1,6 s meer, maar die loopt achter het startscherm;
`startWarm`, `filmLicht` en `shaders` worden niet langer. De totale laadtijd van de na-runs (34 tot 49 s) ligt onder die van de voor-runs.

## Rest en open punten

- **De doorzichtige salonruit van een trein op afstand** (`lod:train:wagen-wink-car--1#1:1`, 's nachts): het enige programma dat in na4 nog
  bij het tekenen linkt. De tweeling in de opwarmlijst dekt de dichte delen; dit doorzichtige niveau valt kennelijk in een andere variant. De
  linkwacht (`guardFirstUse`) slaat die tekenbeurt over tot het programma klaar is: een paar frames geen ruit in een verre trein, geen stilstand.
- **Gebouwen die vlak voor je opduiken** (na3, 's nachts, 2 programma's): de andere lichtstand staat dan al in de opwarmwachtrij, maar de
  tekenbeurt was eerder. Ook hier houdt de linkwacht het bij een gemist beeld; ze vervagen toch al in (`bldfade`).
- De effecten die F4c vond (remsporen, verre props, blob-instances, lampenkap, vliegtuigen) linkten op deze rondrit **met** de opwarm bij de
  start niet bij het tekenen; F4c mat zonder opwarm (`--stil`). Een vliegtuig kwam in elke run één keer langs.

## Samen spelen

Alleen beeld, in ieders eigen spel; de opwarm draait per speler lokaal en er gaat niets over het net. Een gast warmt dezelfde lijst op.

## Nog niet bekeken

Geen schermafbeeldingen: alles is gemeten via `renderer.info.programs` en de programwatch. Niet gemeten: de web-versie, Android, een
gepaarde laadtijd op een stille machine, en fps tijdens de opwarm van props en pools (gedoseerd, maar niet apart gemeten).
