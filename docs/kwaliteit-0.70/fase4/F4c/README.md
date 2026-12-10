# F4c: overgangen en meldingen in scènes (#1460)

Branch `fase4-overgang`. Drie restpunten van [F4b](../F4b/README.md): de harde sprong naar zwart als een missiestap een binnenset ingaat,
twee shaders die bij het begin van de kruitkelderscène (M20.3) nog linkten, en een prestatiekaart midden in die scène.

## 1. De overgang naar een binnenset

**Was:** `stagesets.js fadeIntoSet` zette de zwarte laag in één beeld op 1 en vervaagde dan in 0,45 s. De set, de speler en de kamercamera
stonden er meteen, dus wat je zag was: spelbeeld, hard zwart, kamer.

**Nu** dezelfde regel als het begin van een cutscene (`cutsceneready.js START`):

- een lineaire duik van 240 ms uit het laatste spelbeeld; de allereerste duik legt eerst de begintoestand vast (anders sprong ook die);
- onder volledig zwart (de laag gemeten dicht, `closedK` 0,98, hoogstens 400 ms later) komt de set neer: de kamer in de scène, de lege zone,
  het binnenvolume, de sweep (`onShow`), en pas dan houdt de missie de speler op zijn plek en neemt hij de kamercamera (`stageSetShown`);
- het zwart blijft minstens 120 ms en tot de shaders en texturen van de set klaar zijn (`scene3d.js objectGpuReady`), hoogstens 3 s;
- dan 260 ms terug. Nooit een duik die halverwege omkeert.
- De stap ervoor bouwt de set van de volgende stap alvast buiten beeld en linkt zijn shaders (`stagesets.js prepareStageSet`, vanuit
  `missions.js prepareNextScene`), zoals F4b dat voor cutscenes doet. Twee dezelfde sets achter elkaar houden dezelfde kamer (niets voor te bereiden).
- De toast van M16 in de kroeg is een cutscene met een eigen poort: die set staat er meteen (`fade: false`).

Electron (`node scripts/qa/binnenset_overgang.mjs --shots`; ms sinds de start van de stap):

| set | start | kamer neer | klaar | zwart | grootste stap per beeld | nieuwe programma's |
|---|---|---|---|---|---|---|
| Loket | koud | 402 | 2132 | 1566 | 0,42 | 81 |
| Loket | voorbereid | 355 | 931 | 259 | 0,35 | 4 |
| Kruitkelder | koud | 335 | 755 | 263 | 0,21 | 9 |
| Kruitkelder | voorbereid | 344 | 758 | 251 | 0,21 | 2 |

"Koud" is hier de set nooit gezien en niet voorbereid; voor het Loket valt dan ook de straat eromheen nog te compileren (81 programma's),
dat blijft onder zwart. Voorbereid is het zwart ~0,25 s (de duik loopt de laatste tiende, plus het vaste minimum). De grootste stap per beeld
is de duik over een traag beeld (40 tot 80 ms), geen sprong. Beelden: `set-loket-voor-a-duik.jpg` (spelbeeld), `-b-zwart`, `-c-binnen`.

## 2. De kruitkelder: twee shaders

Herkomst gemeten met een haak op `renderer.info.programs` (fase, object, materiaal, het verschil met het dichtstbijzijnde programma):
het waren geen programma's van de set of de scène, maar van de wereld eromheen, die pas linkten bij hun eerste beeld:

- het **schuim van een boot in de gracht** (`boatwake3d.js`): doorzichtig en dubbelzijdig, en three tekent dat in twee passen met twee
  programma's (achterkant `flipSided`, dan voorkant). De opwarm bij de start had alleen de voorkant. Nu `forceSinglePass` (een plat lint: één pas
  is genoeg) en een tweeling in de opwarmlijst (`buildWakeWarmup`);
- de **vonken van de breekbare props** (`breakables.js`, een acteur die tegen een prop loopt): nu een tweeling van beide deeltjespools in de
  opwarmlijst (`buildBreakablesWarmup`), met dezelfde materiaalmakers als de echte pools.

Electron, in de volgorde van F4b (eerst de koude scènes met de treinrit, dan M20.3 voorbereid): bij het begin van M20.3 ontstaat geen enkel
programma meer bij het tekenen; de vier tot zes nieuwe komen allemaal uit de voorbereiding (`compile`). Het zwart van 203 ms van F4b
is niet opnieuw met `cutzwart.mjs` gemeten.

## 3. Meldingen tijdens een scène

De wachtrij (`notifyqueue.js`) hield nieuwe meldingen al vast tijdens een cutscene (hold `cutscene`), en de telefoon (`pf-held`) en de
HUD-kaarten (`hc-held`) stapten al opzij via `narrative.js heldBack()`. De prestatiekaart niet: zijn klok stond stil, maar hij bleef staan,
omdat de animatie van het moment (`ds-moment-stempel`, fill both) de dekking op 1 hield tegen de HUD-verberging in.

Nu stapt de prestatiekaart opzij met hetzelfde mechanisme (`heldBack()`, `visibility: hidden`), staat zijn klok stil en komt hij na de scène
terug met de rest van zijn tijd. De overgang naar een binnenset telt ook als scène: hold `binnenset` in de wachtrij en kind `set` in
`narrative.js`. Electron (kruitkelder, prestatie "Instappen, deuren sluiten" vlak voor de scène): voor de scène zichtbaar, in de scène
`visibility: hidden` (twee metingen), daarna weer zichtbaar. Beelden: `melding-a-voor.jpg`, `melding-b-scene.jpg` (dezelfde plek als
F4b's `na-M20.3-voor-b-loopt.jpg`, nu zonder kaart), `melding-c-na.jpg`.

## Tests

`scripts/binnenset_overgang_test.mjs` (53 controles): de overgang puur (volgorde, nooit een omkeer, kort zwart als klaar, wachten tot klaar,
bovengrens, wachten op een dichte laag), de set zonder DOM, de missiebron, de tweelingen van de opwarm, de wachtrij en `heldBack`. Verder
groen: stagesets, binnenset, binnenmissies, realsets, interior_isolation, binnensets_cine, narrative, notifyqueue, meldingen_audit,
import_cycles, farmworkers, boat_water, bord_omver, impactbalance, de prestatietests.

## Open

- Bij het eerste bezoek aan een plek linken nog andere wereldeffecten pas bij hun eerste beeld (gezien: `fx-skidmarks` en `farprops` met
  `+flipSided`, `blob-instances`, een lampkap met `+instancing`, `ambientaircraft`). Vermoedelijk dezelfde oorzaak als het schuim (de
  achterkantpas van doorzichtige dubbelzijdige materialen, of een instancing-variant); niet aangeraakt, buiten de kruitkelder.
- De muren van een kamer (`rooms3d.js`) linkten bij een koude set soms pas bij het tekenen, onder het zwart; niet zichtbaar.
- De overgang is gezien met de probe (de set los gebouwd), niet in een doorgespeelde missie; de kamercamera en de houdplek komen in de probe
  niet mee (in de missie wel, `stageSetShown`).

## Samen spelen

Alleen beeld, lokaal per speler; er gaat niets over het net. De binnenset en zijn voorbereiding horen bij de missie van wie het spel opende
(een gast bouwt geen stapsets). Meldingen: ieder zijn eigen wachtrij. Test: `binnenset_overgang_test` (puur); geen Samen-spelen-run.
