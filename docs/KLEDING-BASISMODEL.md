# Kleding: basismodel is onderkleding, alle kleding een eigen laag (19-12)

Issue: #1151 en #1460. Besluit eigenaar 19-12: "het base model heeft al te veel kleding: man alleen een onderbroek, vrouw onderbroek en BH; alle kleding als 3D model extra".
Galerij met alle outfits en feedbackknoppen: [kleding-3d.html](kleding-3d.html) (gegenereerd met `node scripts/kleding_galerij.mjs`). Eerste item is het basismodel zelf.
**Niets hiervan is in Electron of in het echte spel bekeken.** Alles hieronder is gemeten in node (pure rekenlaag, de echte modulaire mens, de skinning van three zonder GPU) en bekeken in de eigen 3D-galerij en in een eigen renderer.

## 1. Audit: wat zat in het basislichaam

De modulaire mens bestaat uit delen van het Quaternius-pack (`game/models/mensen/*.json`, slot hoofd / romp / benen / voeten). Elk deel heeft per vertex een palet-materiaal; de kleding zat dus ingebakken in de delen.

| Onderdeel | Waar in de code | Was | Nu |
|---|---|---|---|
| Shirt, trui, jas, vest, das (materialen Suit, Purple, White, Worker_Vest, Brown, Black, Tie...) in het rompdeel | `rig.man.parts` slot romp; `colorFor` (`modularpeople.js`) kleurt het hoofdmateriaal met `look.shirt` | ingebakken | **weg** (`stripIndices`: alleen huid van handen en hals blijft) |
| Broek, rok (LightBlue, Suit, Brown...) | slot benen; `look.pants` | ingebakken | **weg** |
| Schoenen en sokken (Black, Red_Dark, White...) | slot voeten; `look.shoes` | ingebakken | **weg** (de voet is een huidkleurige schil in de basislaag) |
| Helm, hoed, pet in het hoofd (Worker_Yellow, Beige van Farmer_Head) | slot hoofd | ingebakken | **weg** (`HEAD_DROP`) |
| Kapsel, ogen, wenkbrauwen, snor, oorbellen, huid van het gezicht | slot hoofd | huid/haar | **blijft** |
| Huid van handen en hals | slot romp, bot WristL/R en Neck binnen 15 cm van het bot | huid | **blijft** (pack-driehoeken) |
| Armen, romp, benen, voeten (huid) | geen pack-geometrie onder de kleding aanwezig | ontbrak (kleding bedekte alles) | **nieuw**: basislaag (`kledingvolume.js` model `basis`) |
| Ondergoed | niet aanwezig | - | **nieuw**: boxer (man), onderbroek + sport-bh (vrouw), kleur uit `BASE_UNDER` per zaad |
| Kind | `look.age === 'child'` | kleding van het pack | basislaag = T-shirt + korte broek (nooit bloot) |
| Eigen model (`models3d_people.js`) | torso uit `torsoshape.js` | eigen shirt/broek in de romp | alleen voor de test en de galerij als lichaam beschikbaar (`volumebody.js`); het spel gebruikt de modulaire mens |
| Politiepet en uniformdetails | `modularwear.js` politiepet, politieuniform | kledingdeel | blijft; het uniform zelf is nu `uniformjas` (volume) |
| Kleine accessoires (ketting, polsband, kousen, baard, voetbalshirt-patroon) | `modularwear.js` | kledingdeel | ongewijzigd |

De pack-delen blijven als **meetlat** bestaan (`ctx.points` in `wearContext`): de kleding ligt op doorsneden van de kledingvorm van het pack; de basislaag ligt 1,2 cm daarbinnen, zodat elk stuk (ease minstens 1,2 cm, jassen 2,6 cm) er ruim buiten ligt en nergens z-fight.

## 2. Hoe het werkt

- `kledingvolume.js` (pure geometrie): modellen `basis`, `torso` (jas/trui/hemd/shirt/vest/jurk-lijfje), `broek`, `rok`, `schoen`, `hoed`, `sjaal`, `tas`, `bril`, `handschoen`, `schort`. Punten hangen aan een bot of aan twee botten (`bone2`/`w2`) rond elleboog, knie en rug; ringen per lid staan evenwijdig (geen rek aan de binnenkant van de elleboog).
- `volumedefs.js`: welk catalogusstuk welk model met welke maten krijgt (86 stukken); `ensureCoverage` vult bovenstuk, onderstuk en schoenen aan uit de soort van de look (`look.top`, `look.bottom`, `look.shoeType`).
- `modularlooks.js`: elke look krijgt `basislaag` (eerste kledingdeel) en `kledingvolume` (laatste); voorbijgangers uit een zaad (`modularLook`) krijgen hun stuk uit de soort van hun pack-deel (`pedestrianWear`).
- `modularpeople.js`: `geometryFor` neemt van het pack alleen de behouden driehoeken (`stripIndices`, per rig en deel gecachet) en bakt de lagen in het ene lijf-mesh: **nul extra drawcalls, nul extra materialen, nul extra bot-updates**.
- Niveaus: niveau 1 (speler, verhaalfiguren), niveau 0 (menigte), niveau -1 (LOD 1 en 2 van de bestaande LOD-keten, zeer grof). De LOD-keten is nog de bestaande van drie niveaus (zie "Niet gedaan").
- Samen spelen: niets over het net; zie `docs/COOP-GAST.md`.

## 3. Driehoeken per figuur (mannelijke figuur, 19 herkenbare outfits)

| Maat | Voor (pack-delen) | Na, dichtbij (niveau 1) | Na, menigte (niveau 0) |
|---|---|---|---|
| gemiddeld over de 19 outfits (man en vrouw) | 6375 | 5138 | 3918 |
| laagste / hoogste outfit (man) | 6340 | 4486 / 5562 | 3600 / 3978 |

Het hoofd (haar, gezicht: 1700 tot 2500 driehoeken van het pack) is het grootste deel en is niet vereenvoudigd: dat is de reden dat de doelen uit de opdracht (L0 3500 en lager) nog **niet** gehaald zijn voor een volledig geklede figuur. Alleen de kleding en de basislaag: menigte hoogstens 762, dichtbij hoogstens 1826 driehoeken per figuur (test `kleding_volume_test`; budgetten 1200 en 2500). De basislaag zelf: man en vrouw 450 (niveau 0) en 1000 (niveau 1) driehoeken of minder.

## 4. Animatie: kleding volgt het lijf

`scripts/kleding_animatie_test.mjs` zet alle 33 clips van de modulaire mens (begin, 1/3, 2/3 van de cyclus) op vier outfits en meet de rek van elke kant van basislaag en kleding. Uitkomst: **alle clips onder 2,6 keer de rek in rust, geen NaN**; hoogste: Death01 2,60, Wave 2,52, Sprint en Jog 2,42, Sitting_Exit 2,42, Swim_Fwd 2,40, Punch 2,41. Het streefcijfer uit de opdracht (1,6) is **niet** gehaald; Walk en Run liggen op 1,6 tot 1,9. Er is geen gat bij 90 graden knie of elleboog gemeten, maar overlap-controle per pose is nog niet gebouwd.
De animatiekosten stijgen niet: de lagen hangen aan de bestaande botten (22), er zijn geen extra bot-updates (`modularpeople_test`: 15,7 microseconde per mens per beeld voor en na).

## 5. Tests

- `scripts/kleding_volume_test.mjs`: koppeling catalogus -> model (86 stukken), alle modellen op 2 modulaire mensen en 12 lichaamsvormen van het eigen model op niveau 0 en 1, begrotingen, basismodel (alleen onderkleding), kinderen gekleed, dekking (elke look, rolpool, NPC-uitrusting, verhaalfiguur, agent heeft bovenstuk + onderstuk + schoenen), migratie van oude looks, doorsteken (modulair: 3,7% van de schilpunten binnen 8 mm van het lijf, 0,6% dieper dan 2 cm; eigen model: alle punten van romp, armen en benen op alle 12 vormen minstens 1 cm resp. 6 mm), buiging, determinisme, galerij.
- `scripts/kleding_animatie_test.mjs`: zie boven.
- Bestaande tests aangepast omdat het basismodel anders is: `modularwear_test`, `modularpeople_test` (LOD-winst per niveau nu 20% en 45%; `lodregistry.js` soort person minCut `[0.2, 0.45]`), `modulartail_test`.
- `kleding_clipping_test` faalt ook zonder deze wijziging (113 tegen 89 stukken; reeds op de basis).

## 6. Stand per punt van de tweede opdrachtenlijst (19-12, avond)

| Punt | Stand |
|---|---|
| 1. Supporter | **gedaan en getest** (`kleding_supporter_test.mjs`, 9 tests). Wat er mis was: de strepen waren een atlas-vlak met brede, gebroken banden en geen strepen op de mouwen; het embleem was over 126 graden van de borst uitgerekt (`outfitdetail.js`, supportershirt, `wapen_stad` hoek -0,65 tot 1,55) en groen op groen onzichtbaar; de sjaal lag onder de schouderpas verstopt; er was één set zonder variatie; supporters werden nergens aangezet (niemand gaf `matchday` door). Nu: verticale strepen in vertexkleur over romp en mouwen (`stripes` in `kledingvolume.js`), het wapen links op de borst met zwarte rand, twaalf zomersets (`outfitdefs.js`, rolpool `sets`), de sjaal om de nek, en `wedstrijddagAandeel` (`outfitrol.js`, aangesloten in `scene3d.js` `pedOutfitOpts`) zet supporters alleen rond een thuiswedstrijd binnen 700 m van het stadion in groepjes (cellen van 35 m). Het lopen naar de poort is het bestaande `arenacrowd.js` `walkersFor`; zingen of juichen heb ik niet aangeraakt. Kinderen: de basislaag is een T-shirt en korte broek en het volume vult aan; een kleine supporterset voor kinderen bestaat niet. Zes supporters staan als sectie 'Supporters' in de 3D-galerij (man/vrouw, vijf bouwen). |
| 2. Doorsteken en rek | **deels**. Walk 1,46 en Run 1,65 (grens 1,7 en 1,8 in de test); de extreme clips blijven 2,0 tot 2,6 (Sprint 2,09, hurken 2,08, zitten 2,17, Death01 2,60). De eigen driehoeken van het pack rekken in dezelfde clips 2,6 (Walk), 2,8 (Run), 4,3 (Sprint), 5,1 (hurken): een rek van 1,6 voor alle clips is dus strenger dan het pack zelf en is niet gehaald. Doorsteken: 2,1% van de schilpunten binnen 8 mm en 0,5% dieper dan 2 cm van de basislaag (voor de wijziging 3,7% en 0,6%); de zolen liggen op de grond, de kragen bij de hals zijn de dunne plekken. Gedaan: zachtere botovergangen (lineair, breedte 0,2), basisvoet 1,4 cm boven de grond, strengere grenzen in de tests. |
| 3. Verbergen | **gedaan, kleine winst** (`hideSpec` in `volumedefs.js`, `kleding_verbergen_test.mjs`, 5 tests): strook-voor-strook weglaten van de basislaag onder romp-, broek- en mouwstukken met 1 cm marge (aangetoond met een straaltest op de buitenste kledinglaag), niet bij hals, elleboog, knie, panden, rok, kind en voeten; `?perfoff=kledingverberg`; rode debug-schakelaar in de galerij. Basislaag 680 -> 532 driehoeken (22% lichter), hele figuur 5139 -> 4991 (3%). Het doel van 25 tot 45% minder lichaamsdriehoeken en L0 <= 3500 is niet gehaald: het haar en gezicht van het pack (1700 tot 2500 driehoeken) zijn niet vereenvoudigd. Per stuk is geen handmatig `dekt`-masker gemaakt: de dekking volgt uit de maten van het stuk. |
| 4. Vier LOD-niveaus | **niet gedaan.** Er zijn vier niveaus van detail in de kleding (1 speler, 0 menigte, -1 voor LOD 1 en 2) maar de keten blijft drie niveaus (`lodregistry.js` person: grenzen 25 en 60 m). Een vierde niveau (blokfiguur) raakt `animstate`, `farcrowd3d` en het register; dat heb ik niet aangedurfd zonder Electron. `minCut` voor person is verlaagd van [0,35, 0,6] naar [0,2, 0,45], onderbouwing: het pack-lichaam (romp, benen, voeten: 3900 van 6400 driehoeken) is vervangen door een basislaag van 450 tot 1000 driehoeken en de kleding is in niveau 0 en -1 al grof, dus er valt minder weg per niveau; alleen het hoofd en de handen verkleinen nog. Terugzetten kan als er een vierde niveau komt. |
| 5. Veerketens, cloth en haar | **niet gedaan.** Geen extra botten, geen ketens, geen instelling, geen `kleding_veer_test`. |
| 6. kleding_clipping_test | **opgelost**: de catalogus groeide (24 herkenbare outfitstukken: 89 -> 113 stukken zonder npc-stukken) en de dienstpet (`polhat`) is in het eigen model nu een pet met klep in plaats van de politiepet, die niet bij elk kapsel past. De test slaagt (17 tests). |
| Poppetjesmaker | door een andere agent (`v077-x-poppetje`); interface in punt 8 hieronder. |

## 7. Bekende punten om in Electron te beoordelen

- Ondergoed en huid zijn effen vertexkleuren; de huid van handen en hals komt uit het pack en kan een tint afwijken van de basislaag.
- Politie: de uniformdetails (koppel, epauletten) zijn gebouwd op het oppervlak van het pack en liggen deels onder de nieuwe jas.
- Sneakers en schoenen zijn laag; het pack heeft hoge enkels die er niet meer zijn (de schil houdt de enkel op 10 cm).
- Kleine huidspikkels op de zoom van een shirt waar basislaag en shirt dicht bij elkaar liggen.
- De schouder- en nekzone (kraag, capuchon) is in rust gecontroleerd, niet bij alle poses.

## 8. Interface-overzicht voor de poppetjesmaker en andere lezers (stabiel)

Alles is puur JavaScript (ES-modules, geen DOM) behalve `modularpeople.js` (three.js). In node: `import './scripts/node3d.mjs'` en daarna `import()` van de modules; de rigs laden met `registerModularRig('man'|'vrouw', json, bin)` uit `game/models/mensen/`.

| Wat | Waar | Vorm |
|---|---|---|
| Stukken en slots | `clothingdata.js` | `ITEMS` (id, slot, kind, label, base prijs, `price`, kleuren, desc), `SLOTS`/`SLOT_IDS` (hat, glasses, face, neck, jewel, top, outer, bottom, shoes, back, wrist, hands, legs, guard), `ITEM_BY_ID`, `parsePiece('jack.blauw')`, `pieceLabel`, `piecePrice` |
| Kleuren | `clothingdata.js` | `PALETTE` (id -> [naam, hex]), `colorHex(id)` |
| Looks en rolpools | `clothingdata.js`, `outfitdefs.js` | `LOOKS` (id, label, pieces), `ROLE_POOLS` (rol -> slot -> [[stuk, gewicht, kleuren]] of `sets` voor de supporter), `outfitVoorRol(rol, seed)`, `supportersVoorWedstrijd(seed, n)` (`outfitrol.js`) |
| Outfit-code | `clothing.js` | `encodeOutfit(worn)` / `decodeOutfit(code)`: `worn` is slot -> 'stuk.kleur'; versie `k1` + per stuk vier tekens base 36 (itemnummer = volgorde in `ITEMS`, kleurnummer = volgorde in `PALETTE`); append-only catalogus |
| Van outfit naar uiterlijk | `clothing.js` | `outfitToLook(worn, base)` geeft `{ shirt, pants, shoes, cap, look }` met `look.volume` ([[model, maten, itemId]]), `look.detail` (patronen) en de oude soortvelden (`look.top`, `look.bottom`, `look.shoeType`) |
| Lagen met volume | `volumedefs.js` | `VOLUME_ITEMS` (itemId -> [model, maten, evt. tweede deel]), `volumeLook(worn)`, `ensureCoverage(volume, look, kleuren)` (vult bovenstuk, onderstuk, schoenen aan) |
| Geometrie van een laag | `kledingvolume.js` | `buildVolume(model, ctx, maten, niveau)` -> `{ pos, col (sRGB hex per punt), bone, bone2, w2 (0..255), idx, hid, tris }` in de rustassen van de rig (meters, mens kijkt langs +x, links is -z); niveau 1 = dichtbij, 0 = menigte, -1 = zeer grof; `BASE_UNDER` (ondergoedpalet), `VOLUME_MODELS`, `VOLUME_BUDGET` |
| De hele mens | `modularpeople.js` | `buildModularFromAppearance({ ...outfitToLook(worn), skin, seed, variant: 'male'|'female', look, vary (menigte), body ('gemiddeld'|'smal'|'breed'|'lang'|'kort'), noWear })`; `m.userData.body.geometry` = het ene lijf-mesh (rustpositie, vertexkleuren, skinIndex/skinWeight), `m.userData.qLook` = de look (`wear` = ['basislaag', ..., 'kledingvolume'], `wearParams`), `M.wearContext(rig, look, face)` = het ctx voor `buildVolume` |
| Animatie | `modularpeople.js` | `modularClipNames(m)` (33 clips: Idle, Walk, Run, Wave, UAL_*), `poseModularClip(m, naam, u)` (u 0..1) en daarna `m.updateMatrixWorld(true)`; skinning per punt met `m.userData.body.applyBoneTransform(i, v)`. De clipdata staat in `rig.clips[naam]` (quats Int16 /32767 per bot per frame, pos per frame) en de botten in `rig.man.bones` (naam, `inv` = inverse bindmatrix) voor een eigen implementatie in HTML |
| Compacte geometrie voor HTML | `scripts/lib/kleding_galerij3d.mjs` | `encode({ pos, colors, idx })`: int16 millimeter-punten, uint8 kleurindex met palet (sRGB), uint16 indexen, base64; decoder in de pagina (`decode`) |
| Lichaamsvormen | `volumebody.js` | `ownBody({ female, build: 'slim'|'normal'|'heavy', age })` geeft een lichaam (ctx, afstandsfunctie) uit `torsoshape.js` voor het eigen model; de modulaire mensen zijn man en vrouw met `body` als schaal (bs, hs uit `BODY_TYPES` in `clothinghair.js`) |
| Niveaus | `modularpeople.js` | `look.wearParams.*.level`: 1 (speler), 0 (menigte, `vary`), -1 voor LOD 1 en 2; geometriecache per (look, lod) |
| Basislaag | `kledingvolume.js` model `basis` | params `{ skin, under, female, child, shirt, shorts, level }`; `look.wearParams.basislaag` |
| Verbergen van bedekte driehoeken | `volumedefs.js` `hideSpec(pieces)` -> `{ k: [[hoogte0, hoogte1]], arm, leg, feet }` in `look.wearParams.basislaag.hide`; `?perfoff=kledingverberg`; debug: `buildVolume('basis', ctx, { ...params, hide: null }, 1)` tegen dezelfde met `hide` | niveaus van de romp (0 heup, 1 hals), afstanden langs arm en been |
| Animatie-controle | `scripts/kleding_animatie_test.mjs` | rek per clip |

Regels voor een lezer: nooit `.env`; de outfit-code is het enige dat over het net gaat; kinderen niet in de maker; geen echte merken; alle teksten Nederlands.
