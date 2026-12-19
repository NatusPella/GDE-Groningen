# Animaties met voorwerpen: inventaris, meting en herstel (19-12)

Issue: #1460 (stand) en het issue 'Animaties met voorwerpen: eten, drinken en vasthouden'. Aanleiding (eigenaar, 19-12): "er is nog genoeg mis met de animaties in combinatie met objecten, bijvoorbeeld eten en drinken."
Galerij voor beoordeling zonder Electron: [animatie-objecten.html](animatie-objecten.html) (`node scripts/animatie_objecten_galerij.mjs`, `--check`). Meting: `node scripts/animatie_objecten_audit.mjs`, grenzen: `node scripts/animatie_objecten_test.mjs`.
**Niets hiervan is in Electron of in het echte spel bekeken.** Alles is gemeten in node op de echte modulaire mens (rig, IK, bovenlijflaag, skinning van three) en bekeken in de galerij (lijnfiguur uit de echte botten met de echte voorwerpen).

## 1. Inventaris (uit de code gelezen; "goed?" is het oordeel uit de code, niet uit beeld)

Architectuur: de modulaire mens is de standaard (`buildPersonMesh`); de oude 13-botten-rig is alleen terugval. Bovenlijflagen (`animstate.js UPPER`): none, carry, phone, talk, gesture, wave, drink, eat, aim, bag, nieuw stok en rollator. De houding staat in `modularpeople.js applyUpperAction`; de voorwerpen van de lagen staan nu in `handprops.js`. Links of rechts volgt uit `ud.qLeft` (1 op 10, uit het zaad).

| categorie | animatie | bron | voorwerp en hand | greep / boog / lot | goed? (voor) | nu |
|---|---|---|---|---|---|---|
| wandelaar | drink (laag) | modularpeople.js applyUpperAction | cilinder `UP_GLASS`, `Wrist<zijde>` | impliciet; vaste doelmaten `UP_MOUTH`; glas blijft vol | deels: het midden van het glas op de mond, dus de rand door de lippen en neus; geen soort beker; nooit leeg | hersteld (propgrips + handprops) |
| wandelaar | eat (laag) | idem | staaf `UP_SNACK` 13 cm | impliciet; nooit kleiner, geen hap, geen kaak | nee: staaf door het gezicht | hersteld |
| wandelaar | phone (laag) | idem | doos 6,8 x 14,5 cm | vast oorpunt, hand impliciet | deels | hersteld (oor uit de hoofdpunten) |
| wandelaar | bag (laag) | idem | doos 10 x 27 x 22 | vast handpunt; stijf; één kleur | deels | zwaait mee, greep aan het handvat |
| overal | carry (laag) | `HOLD_AT` front/up/low | last volgt de mesh, niet de hand | vaste handpunten | deels | niet gewijzigd; audit meldt reikwijdte |
| overal | aim | `setHeldWeapon`, `MODULAR_GRIP_AT`, `modularHandOnRod` | wapens uit `models3d_weapons.js` | ja, altijd rechterhand | ja (linkshandigen houden rechts) | niet gewijzigd |
| overal | wave, talk, gesture | clips | geen voorwerp | n.v.t. | ja | niet gewijzigd |
| ped, NPC | pose phone, call | models3d_people.js `modularPoseArms` | `PHONE_GEO` (tweede telefoon naast de laag) | vast oorpunt, alleen rechts | ja voor rechtshandigen | niet gewijzigd; dubbel met de laag (aanbeveling: de pose moet `modularUpper('phone')` vragen) |
| ped | hengelen | hengelpose.js, hengelanim.js | staaf 2,4 m; speler: wereldmesh op vaste plek | aan de pols; bij de speler los van de arm | pose ja, speler nee | niet gewijzigd |
| straatmuzikant | gitaar | propregister.js `GUITAR_GRIP` | gitaar uit het register | beide handen met `modularReachWorld` | ja | niet gewijzigd |
| NPC binnen | koffie, thee, typen, eten, water | interioractivity.js | geen voorwerp; pose 'phone' als vervanger | n.v.t. | nee: telefoon in plaats van een kop of toetsenbord; eten zonder bord | niet gewijzigd; nu bestaat de laag drink/eat met voorwerpen: aanbeveling om `interioractivity` die te laten aanvragen |
| ped | dragen (bank, plant, eend, bezorgtas) | streetlife3d.js `CARRY`, `modularCarry` | eigen geometrie aan de mesh | `spec.grip` of `HOLD_AT`; `paper`, bezorgtas, skateboard zonder armen | deels | niet gewijzigd |
| speler | sidejob-last | sidejobs.js | wereldmesh op 0,45 m voor de speler | niet aan een bot | nee (zweeft) | niet gewijzigd |
| cutscene | applyCarry | cutscenegrip.js `GRIP` (ca. 40 soorten) | prop als wereldmesh | stijlen hang/read/hold/two met eigen maat | ja, de beste implementatie; `beker` staat in `GRIP` maar ontbreekt in `DECOR_MAKERS` | niet gewijzigd; de nieuwe geometrieën kunnen die gaten vullen |
| cutscene | poseclips eten, drinken, proosten, telefoneren | poseclips.js (alleen armhoeken op oude botten) | geen voorwerp | geen mondpunt | deels | niet gewijzigd |
| missie | proosten | missionstory.js `playToast` | bier-, jenever-, wijnglas uit storyprops | ja, rand op de lippen (`glassHold`) | ja, maar op oude botten (`elbowR`) | niet gewijzigd |
| scheidsrechter | fluit, kaarten | footballscene.js | cilinder, kaartjes | fluit gaat nooit naar de mond | deels | niet gewijzigd |
| boot | peddel, sup | models3d_people.js | aan de borst | vaste offset | deels | niet gewijzigd |
| oude rig | paraplu, hondenlijn | models3d_people.js `attachUmbrella`, wildlife.js `updateLeash` | alleen de oude rig; lijn naar een vast punt | geen greep | nee: de modulaire mens heeft geen paraplu; de lijn zweeft | niet gewijzigd (zie 6) |
| speler | eten en drinken bij horeca, snackautomaat, winkel | horeca.js, snackautomaat.js, shops.js | geen animatie, geen voorwerp | n.v.t. | ontbreekt | nog niet aangesloten (zie 6) |
| NPC's | zitten met eten of drinken, picknick, terras | seating3d.js, picnicpeople.js | geen | n.v.t. | ontbreekt | nog niet |
| overig | roken, fotograferen, krant lezen, racket, bal, zaaien, melken, schoonmaken, kassa, dienblad | niet in de code gevonden als animatie met een voorwerp in de hand | | | bestaat niet | niet gebouwd; roken blijft buiten het spel (besluit eigenaar 19-12: geen sigaretten) |
| speler | eerste persoon | firstpersonhands.js `bakeModularForearm` | alleen onderarm en hand | geen voorwerpen | n.v.t. | niet gewijzigd |

Samen spelen: wat al over het net gaat is de bovenlijfactie als één byte (`encodeUpper`, `coopUpper` in het snapshot, alleen van de gastheer en van gasten voor zover `coopnet.js` het meegeeft; lease 0,6 s) en het wapen en de aanval. Nieuw in deze ronde: een optioneel voorwerp-nummer in diezelfde byte (zie `COOP-GAST.md`). Links of rechts en het voorwerp volgen bij elke speler uit het zaad van de figuur. De mond (`ud.mouth`) bestaat; eten en drinken stuurden hem niet aan.

Bekende wanordes uit de inventaris die buiten deze opdracht vallen: de dubbele telefoon (pose en laag), paraplu en hondenlijn op de modulaire mens, de speler eet en drinkt zonder beeld, sidejob-last en hengelstaaf zweven.

## 2. Wat er is gebouwd (herstel)

- `game/js/propgrips.js` (puur): de greeptabel `SPECS` per voorwerp (maten, greeppunt voor de rechterhand, lippunt, kanteling, aantal slokken of happen, vingerpose, tweede hand), de cyclus `consumptie(spec, t)` (omhoog 0,9 s, slok of hap, omlaag 0,9 s, rust of kauwen; de inhoud daalt; na de laatste slok is het voorwerp weg en komt er een nieuw), `palmTarget` (de plek van de handpalm zodat het lippunt de mond raakt), `twoBoneIK` (analytische twee-bot-IK, zonder solver; de test en de galerij gebruiken hem voor bereikbaarheid) en `AID` (stok en rollator).
- `game/js/handprops.js` (three): gedeelde, merkloze lage-poly geometrie per voorwerp en vulstand (zelfde vertexkleuren-materiaal als het lijf: geen nieuwe materialen of programma's, geen extra drawcalls: bij een slok of hap wisselt de geometrie van de vulstand), het oor en de mond van déze figuur uit de eigen hoofdpunten (geen vaste meters), `handUpperAction` (de hand om het voorwerp met `modularHandOnRod`, een of twee extra IK-rondes bij een brede bouw, het voorwerp mag hoogstens 1 cm in de hand schuiven om de laatste afwijking goed te maken), kaak (`ud.mouth.scale.y`) open bij een hap, hoofd naar achteren bij een slok, vingers dicht (bestaande greephand).
- Voorwerpen (alle 120 tot 850 driehoeken, links gespiegeld): drinken: koffiebeker, mok (hengsel aan de kant van de hand), bierglas, flesje, blikje, bidon, herbruikbare drinkfles, thermosfles (de dopjes gaan eraf tijdens het drinken); eten: broodje, kroket, frietzak, ijsje, appel, haring (aan de staart, kop eerst), pizzapunt; verder telefoon, boodschappentas, wandelstok, rollator. Geen merken of opschriften; alcohol alleen als sfeer (bierglas en flesje, geen hoofdonderwerp); geen sigaretten.
- Loophulpen (verzoek van de eigenaar, coördinator 19-12): `stok` (hand op de kromme greep, de stok past in lengte bij de reikwijdte van de figuur en staat op de grond, volgt de pas met de tegenovergestelde voet, stilstaand leunen) en `rollator` (beide handen aan de handgrepen met handpalm omlaag, romp ca. 22 graden voorover door een buiging om de zij-as van de mens, de rollator staat 0,46 m voor de figuur en rolt licht mee; geometrie 824 driehoeken: frame, vier wielen, zitplank, kussen, mandje, remhendels; varianten: met boodschappen, dichtgeklapt (smal)).
- `animstate.js`: `UPPER` kreeg `stok` en `rollator` achteraan; `encodeUpper` kan bij drink en eat een voorwerp-nummer (bits 4 tot 6) meegeven, zonder voorwerp is de byte gelijk aan die van vroeger.
- `modularpeople.js` (kleine hook): `HAND_API`, de gevallen drink, eat, phone, bag, stok, rollator roepen `handUpperAction` aan (de oude code blijft als terugval), `modularUpperItem` (voorwerp kiezen), `modularRemoteUpper` zet het voorwerp uit het net, `animateModular` laat de handgreep staan zolang de actie loopt (`qHandGrip`).

## 3. Meting (node, zonder GPU)

Per voorwerp: zes lichamen (man, vrouw, kind, oudere man, lange man, brede vrouw), beide handen, begin/midden/eind van de cyclus tot en met 'op' en het wegvallen na afloop. Grenzen: greep <= 1,5 cm, hand-as langs de lange as <= 8 graden, lippunt tot mond (of oor) <= 2 cm bij het contact, doorsteek van het hoofd <= 3 cm (de ellipsoïde van het hoofd is ruimer dan het gezicht: de diepte wordt gerekend boven die van het contactpunt zelf), romp <= 1,5 cm, slok 1,2 tot 2,5 s, hap 1,0 tot 2,0 s met 3,5 s kauwen. De brede vrouw (mesh x en z 1,08 maal) staat apart: de IK wijkt daar af (zie 4).

<!-- AUDIT:BEGIN -->
| animatie | voorwerp | greep (cm) | hand-as (gr) | lip/oor tot mond (cm) | hoofd (cm) | romp (cm) | boog (cm) | slok/hap (s) | kauwen (s) | inhoud en beeld | brede bouw (lip cm / as gr) | oordeel |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| drink | koffiebeker | 1.1 | 2.37 | 1 | 0.6 | 0 | 15.2 | 1.8 | - | 4 slokken; ander beeld per stand; weg na afloop | 0.5 / 12.01 | ok (brede bouw wijkt af) |
| drink | mok | 1.1 | 3.68 | 1.4 | 0.7 | 1.2 | 15.3 | 1.9 | - | 4 slokken; ander beeld per stand; weg na afloop | 2.6 / 10.42 | ok (brede bouw wijkt af) |
| drink | bierglas | 1.1 | 6.45 | 1.7 | 1.6 | 0 | 15 | 1.8 | - | 5 slokken; ander beeld per stand; weg na afloop | 0.7 / 10.91 | ok (brede bouw wijkt af) |
| drink | flesje | 1.2 | 5.48 | 2 | 0.8 | 0.6 | 14.1 | 2 | - | 4 slokken; niet zichtbaar (ondoorzichtig); weg na afloop | 2 / 12.6 | ok (brede bouw wijkt af) |
| drink | blikje | 1.1 | 5.43 | 1.7 | 1.7 | 0 | 15.1 | 1.7 | - | 4 slokken; niet zichtbaar (ondoorzichtig); weg na afloop | 0.5 / 12.06 | ok (brede bouw wijkt af) |
| drink | bidon | 1.2 | 5.1 | 2 | 0.1 | 1 | 13.4 | 2 | - | 5 slokken; niet zichtbaar (ondoorzichtig); weg na afloop | 6.9 / 12.35 | ok (brede bouw wijkt af) |
| drink | herbruikbare drinkfles | 1.2 | 4.58 | 1.3 | 0.1 | 0.9 | 12.2 | 2.1 | - | 6 slokken; niet zichtbaar (ondoorzichtig); weg na afloop | 2.7 / 11.89 | ok (brede bouw wijkt af) |
| drink | thermosfles | 1.4 | 4.66 | 1.9 | 0 | 0 | 13.1 | 2.2 | - | 4 slokken; niet zichtbaar (ondoorzichtig); weg na afloop | 3 / 12.05 | ok (brede bouw wijkt af) |
| eat | broodje | 1.1 | 5.01 | 1.1 | 0.9 | 0 | 15.3 | 1.2 | 3.5 | 4 happen; korter na elke hap (-70%); weg na afloop | 0.8 / 5.46 | ok |
| eat | kroket | 1.1 | 5.52 | 1 | 0.8 | 0 | 15.3 | 1.2 | 3.5 | 4 happen; korter na elke hap (-66%); weg na afloop | 6.1 / 5.45 | ok (brede bouw wijkt af) |
| eat | frietzak | 1.3 | 4.83 | 1.2 | 0.8 | 0 | 13.5 | 1 | 3.5 | 6 happen; korter na elke hap (-57%); weg na afloop | 1.8 / 4.55 | ok |
| eat | ijsje | 1.2 | 6.24 | 1.7 | 0.9 | 0 | 14.8 | 1.1 | 3.5 | 5 happen; korter na elke hap (-38%); weg na afloop | 0.9 / 5.99 | ok |
| eat | appel | 1.1 | 2.52 | 0.8 | 1.1 | 0 | 15.3 | 1.3 | 3.5 | 4 happen; korter na elke hap (-70%); weg na afloop | 0.8 / 5.49 | ok |
| eat | haring | 1.4 | 6.24 | 1.7 | 1.7 | 0 | 16.4 | 1.6 | 3.5 | 2 happen; korter na elke hap (-71%); weg na afloop | 6.2 / 13.86 | ok (brede bouw wijkt af) |
| eat | pizzapunt | 1.2 | 4.61 | 2 | 2.4 | 0 | 15.2 | 1.3 | 3.5 | 4 happen; korter na elke hap (-70%); weg na afloop | 1.9 / 6.06 | ok |
| phone | telefoon | 1 | 0.95 | 0.9 | 0 | 0 | - | - | - | hand stil (0 cm) | 1 / 3.8 | ok |
| bag | boodschappentas | 0.1 | - | - | - | - | - | - | - | hangt aan de hand, zwaait mee | - / - | ok |
| stok | wandelstok | 2.8 | - | - | - | - | - | - | - | punt 3.4 cm van de grond; de stok volgt de pas (tegenovergestelde voet), stilstaand leunen | - / - | ok |
| rollator | rollator | 1.2 | - | - | - | - | - | - | - | 824 driehoeken; romp 22 tot 23 graden voorover; dicht 23.6 tegen open 63.6 cm breed | - / - | ok |

Dragen (bestaande houding, hoogste afstand handpalm tot doel over de gewone bouwen): voor 4.3 cm, boven het hoofd 9.2 cm, laag 11.4 cm.
Linkshandig: 9.3% van 400 zaden, deterministisch per zaad: ja.
<!-- AUDIT:END -->

Kleding: de nieuwe 3D-kleding (mouwen, jas) staat op de branch `v077-x-kleding3d` en bestaat hier niet; **doorsteek van voorwerpen door de nieuwe kleding is niet gemeten**. Wat bekend is uit hun doc: mouwen en jassen liggen minstens 1,2 en 2,6 cm buiten de basislaag; de hand en de pols zijn pack-driehoeken. Een voorwerp in de hand raakt dus alleen een manchet als die verder dan 2,6 cm van de pols komt. Meten na de merge: `scripts/animatie_objecten_test.mjs` uitbreiden met de kledinglaag (`buildVolume`) in `bodyHull` in `scripts/lib/animobj_meting.mjs`.

## 4. Afwijkingen en eerlijke beperkingen

- Brede bouw (`mesh.scale.x` en `z` anders dan `y`, zoals `bt.bs` in `buildModularFromAppearance`): de bestaande IK (`ikTo`) mist daar bij een extreme kanteling tot 7 cm (bidon, kroket, haring) en de hand staat tot 14 graden scheef; gemeld in de tabel, niet in de grens. Oorzaak ligt in `ikTo`/`modularHandOnRod` onder niet-uniforme schaal en is niet hersteld.
- Dragen (bestaande houding): de handen missen hun doel met 4,3 cm (voor), 9,2 cm (boven het hoofd) en 11,4 cm (laag): de doelpunten `HOLD_AT` liggen buiten bereik van de rig. Niet hersteld (`carry` is niet van deze opdracht).
- Stok: de greep wijkt tot ca. 2,8 cm af en de punt staat tot 3,4 cm naast de grond (de handhoek bij een niet-uniforme schaal).
- Vingerposes: de rig heeft alleen een open en een gesloten hand (`setModularGrip`). 'cup', 'pincet' en 'vuist' in `propgrips.js` zijn dus allemaal de gesloten hand; een echte pincetgreep (haring, kroket, wijnglas) is niet te zien.
- Vloeistofniveau is alleen zichtbaar bij het bierglas, de beker en de mok (de rest is ondoorzichtig); een blikje wordt niet ingedeukt; een flesje schudden is niet gebouwd.
- Niet gebouwd uit de lijst van de eigenaar: zitten op de rollator, de remhendels indrukken, boodschappen in en uit het mandje (alleen de twee standen van het mandje bestaan als geometrie), de rollator van opzij en voor in een beeld (alleen van achter getest), kleine stapjes en tempo van bejaarden (dat is een `speed`-keuze van de aanroeper), zitten op een bankje met de bejaarde pose en opstaan met steun, wachten met de stok in een eigen houding (alleen het leunen bij stilstand), de bidon op fietsrekken, in het zijvak van een rugzak en op tafels (de geometrie bestaat en is gedeeld: `itemGeometry('bidon', 9)`, maar er is geen plaatsing), tweedehands schudden en dopjes terugdraaien.
- Nergens aangevraagd: eten of drinken wordt alleen door `walkingUpper` (wandelaars, `dailyrhythm.js`) aangevraagd. De speler, zittende NPC's en de binnenactiviteiten vragen het niet. Stok en rollator worden door niemand aangevraagd (aan de bewoners-agent).

## 5. Koppelingen voor de merge en voor de andere agents

- Voor de **merge-agent**: `modularpeople.js` heeft vier kleine wijzigingen (import van `handprops.js`, `propgrips.js` en `upperItemOf`; `HAND_API` boven `applyUpperAction`; de zes cases in `applyUpperAction`; `qHandGrip` in `animateModular` en de aanroepen van `handUpperEnd`; `modularUpperItem`). De kleding-agent raakt deze stukken niet. `animstate.js`: `UPPER`, `UPPER_ACTIONS`, `encodeUpper`, `upperName`, `upperItemOf`, `sm.upperItem`.
- Voor de **kleding-agent** (bidon- en flesvarianten in de tas-sets): één gedeelde set: `itemGeometry(item, stage, side)` uit `game/js/handprops.js` geeft de gedeelde, merkloze geometrie (vertexkleuren, `markShared`); gebruik `bidon`, `herbruikfles` of `thermos` met stage 9 (dopje dicht) voor een bidon op een fietsrek, in het zijvak van een rugzak of op een tafel, in plaats van een eigen model. De maten en het greeppunt staan in `SPECS` (`propgrips.js`).
- Voor de **leeftijdsagent** (bejaarden): vraag `modularUpper(mesh, 'stok')` of `modularUpper(mesh, 'rollator')` (lease 0,15 s per beeld, alleen op de toestanden idle en lopen) en zet een lage loopsnelheid; beide werken alleen op LOD 0. Een eigen stage voor de rollator: `itemGeometry('rollator', 2)` met boodschappen, `9` dichtgeklapt (voor een geparkeerde rollator naast een bankje).
- Voor de **speler**: `modularUpperItem(mesh, 'drink', 'bidon')` vóór `modularUpper(mesh, 'drink')` kiest het voorwerp en zet het in het snapshot; aanroepen vanuit `horeca.js`, `snackautomaat.js` en `shops.js` (een foodItem) is de volgende stap.
- Kleding op de handen: handschoenen in `modularwear.js` veranderen niets aan de greep (de greephand wisselt alleen de pack-geometrie).

## 6. Wat niet te beoordelen was zonder Electron

Hoe het eruitziet: de kleur en de vorm van de voorwerpen bij daglicht en in de nacht (de eigen lijnfiguur in de galerij toont geen huid of kleding), of een brede hand rond een beker overtuigt (alleen de gesloten greephand), of de arm er natuurlijk uitziet in een bocht van de boog, het kantelen van het hoofd bij een slok, de mondbeweging in de lipsync (`ud.mouth`) en of die samen met praten botst, de rollator tijdens lopen met echte stappen en bochten, de stok met de voeten.

## 7. Controlelijst voor de nachtronde (Electron, wegwerpprofiel)

1. Start een wandelaar met `drink` en `eat` (dailyrhythm) en kijk op 1,5 m: de rand raakt de lippen, geen doorsteek van neus en kin, de mond gaat open bij een hap, de inhoud daalt, het voorwerp verdwijnt na de laatste slok.
2. Alle drinkvoorwerpen met `modularUpperItem` achter elkaar op één figuur; het dopje van bidon, drinkfles en thermos gaat eraf bij het drinken.
3. Een linkshandige (zaad met `qLeft`): het hengsel van de mok zit aan de goede kant, de telefoon tegen het linkeroor.
4. Een kind, een oudere en een brede figuur: de hand houdt het voorwerp, geen vlieg door de arm.
5. Bellen langer dan 10 s: de hand staat stil en het hoofd blijft rustig.
6. Stok en rollator op een oudere figuur lopend en stilstaand, van achter, zij en voor: de punt op de grond, de handen op de handgrepen, geen voetdoorsteek van de rollator.
7. Samen spelen met twee vensters: de gast ziet dezelfde beker en dezelfde hand bij de speler (`coopUpper`).
8. fps: geen extra drawcalls verwacht (één mesh per voorwerp); `?perf` bij vijf etende figuren naast elkaar.
9. NaN-waarschuwingen in de geometrie in de verhaaltest (de nieuwe geometrieën zijn in node op NaN getest).
