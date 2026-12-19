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

## 6. Niet gedaan, of niet af (eerlijk)

Deze opdrachten kwamen binnen terwijl het basismodel in aanbouw was; ze zijn **niet** uitgevoerd:
- kleding en haar met secundaire beweging (veerketens), instelling en test (`kleding_veer_test`);
- verbergen van driehoeken die onder kleding liggen (`kleding_verbergen_test`, `?perfoff=kledingverberg`); de driehoeken van het pack-lichaam zijn wel al weg, de basislaag wordt niet verborgen;
- vier LOD-niveaus met DitherLOD en registratie per niveau (`kleding_lod_test`); nu bestaan niveau 1, 0 en -1 voor de kleding;
- de poppetjesmaker `docs/kleding-poppetje.html` met alle animaties, in- en uitstappen en outfit-code;
- animatieweergave in de galerij;
- de supporter-controle en `kleding_supporter_test` (wel: de supporter-set is in de galerij als eerste outfit te bekijken; de platte kaart toont groen-wit);
- `docs/KLEDING-DETAIL-19-12.md` is nog niet bijgewerkt voor de nieuwe lagen.

## 7. Bekende punten om in Electron te beoordelen

- Ondergoed en huid zijn effen vertexkleuren; de huid van handen en hals komt uit het pack en kan een tint afwijken van de basislaag.
- Politie: de uniformdetails (koppel, epauletten) zijn gebouwd op het oppervlak van het pack en liggen deels onder de nieuwe jas.
- Sneakers en schoenen zijn laag; het pack heeft hoge enkels die er niet meer zijn (de schil houdt de enkel op 10 cm).
- Kleine huidspikkels op de zoom van een shirt waar basislaag en shirt dicht bij elkaar liggen.
- De schouder- en nekzone (kraag, capuchon) is in rust gecontroleerd, niet bij alle poses.
