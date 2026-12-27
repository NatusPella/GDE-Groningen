# Verlies beeldkwaliteit: JS-game -> Godot-port (buiten gebouwen, personages, voertuigen)

Stand: branch godot/main (6cf9fc6eb). Alleen code vergeleken; niets gebouwd, gestart of in beeld gezien.
Paden: JS = `game/js/`, G = `godot/src/Gde.Game/`, B = `godot/tools/Gde.Baker/`.

## Wat al gelijk of beter is (niet herstellen)
- Zonnestand (incl. SUMMER_STRETCH 1,55) en de 9 lichtsleutels: `Gde.Simulation/Environment/Sun.cs`, `G/Atmosphere/LightMood.cs`.
- Schaduwen tot 250/400 m in 4 splits, gloed, SSAO/SSR, ACES: `QualityLevel.cs`.
- Regen 4000 druppels (JS 2500), plassen, nat oppervlak, onweer, regenboog, sterren: `atmosphere.gdshaderinc`, `Storm.cs`, `sky.gdshader`.
- 16-32 echte lantaarnlampen (JS 11): `LampField.cs`. Verkeersborden, plaatsnaamborden, wegwijzers, jachthavens: `B/SceneryMeshes.cs`.

## De 12 grootste verliezen (op volgorde van zichtbaarheid)

### 1. Gras, bloemen, riet, struiken en bodem
- JS `grass.js`: 10 groensoorten met eigen basis/droog/mos/sleets/strooisel/maai/wild; pollen 0-3,6 per m² x dichtheid, straal 40 m, tot 45.000 instanties (middel 28 m, 16.000); 4 types (gras, bloem, struik, heg); wind; platdrukken door speler en voertuigen (`updatePushers`, 4 duwers); grondshader met droge vlekken, mos, sleetse aarde, maaistrepen (pitch 5 m), strooisel; randstroken langs stoep en pad. `bermgroei.js`/`bermgroei3d.js`: riet/ruig gras om de 1,3 m langs sloten, straal 130 m, tot 5000, pol van 10 sprieten met pluim.
- Godot `B/Verges.cs`, `G/Props.cs` (GrassTuft = 7 driehoeken, Flowers), `B/Ground.cs` (platte kleur), `building.gdshader` surface 7 (ruis): pol om de 6-8 m (ca. 0,02 per m²), max 9000 per tegel van 1 km², 90 m zicht, weilanden/bos alleen binnen 10 m van een weg, geen struiken, geen wind, geen platdrukken. Riet = opgeschaalde graspol om de 2,2 m.
- Herstel: niet bakken maar runtime per cel van 10-16 m rond de camera: MultiMesh via RenderingServer, deterministische hash, dichtheid uit een per cel gebakken groenmasker; `visibility_range` met dither; één vertexshader voor wind (globals `gde_wind`, `gde_time`) en duwers (4 vec4-globals). Riet als eigen mesh. Grondshader: `Surface.Grass` uitbreiden met soort-id (UV2/CUSTOM) voor droog/mos/sleets/maaistreep.

### 2. Bomen: soorten, vorm, kleur, wind
- JS `greenery.js` SPECIES: 15 soorten (linde, plataan, eik, beuk, es, esdoorn, kastanje, populier, wilg, berk, den, kers, els, knotwilg, fruitboom), 6 kroonvormen (round, oval, spreading, columnar, weeping, conical), eigen hoogte/kroonstraal/stam/loof/bast; tweede lob; hoogte ±6%; per boom helderheid ±10% en tint; `crownBump`/`crownShade`; kers wordt zomers meestal linde/esdoorn/plataan (`summerSpecies`). `treewind.js`: zwaai 0,07-0,55 m + bladtrilling. `scene3d.js`: billboards voorbij de verre kroon, omgereden boom valt (`treeprops.js`).
- Godot `B/Furniture.cs:Trees`, `G/Props.cs`: 15 soorten -> 6 vormen (Tree = 8 soorten: index 0-6 en 12; SmallTree = kers, knotwilg, fruitboom met dezelfde dikke stam), alle kronen identiek gekleurd, gladde bol, geen wind, geen zomerkers, FarTree = klont per 25 m. Treurwilg en knotwilg zijn niet herkenbaar.
- Herstel: 15 meshes (of 6 kroonmeshes + stammen) met bobbels en AO in vertexkleur; per instantie kleur via MultiMesh `use_colors`/`custom_data` (soort-kleur + hash); windshader met `gde_wind`; LOD via `visibility_range` + `VISIBILITY_RANGE_FADE_SELF`, billboard (octahedraal of kruisvlak) veraf. `summerSpecies` en `treeDims` in `Gde.World`, zodat botsing en beeld gelijk zijn.
- Godot-eigen punt: `prop.gdshader` gooit ALLES binnen 4-9 m van de camera weg (ook banken, palen, gras, en in de schaduwpass hun schaduw). JS verbergt alleen kronen die het zicht blokkeren en houdt de schaduw (`crownShadowOnly`). Alleen op boomkronen toepassen en niet in de schaduwpass.

### 3. Water en vaarten
- JS `water3d.js`, `watertones.js`: diepteverloop oever->midden (0,3-9 m), schuimrand, kroos, drijvende blaadjes, stroomrichting langs de vaart, deining 0,12 m (+0,08 regen, extra op zee), doorzicht in ondiep water, weerspiegeling van kadehuizen met nachtelijke ramen en lantaarnstrepen, wolkenspiegeling, kielzog (4 boten, tilt het water op, `kielzogveld.js`), getij (`tidewater.js`), zee zonder polygoon (`seawater.js`/seatiles).
- Godot `G/Atmosphere/water.gdshader`, `B/Ground.cs`: één platte kleur 0x3d6f8e (blauwer dan JS donkergroen 0x0b2420/0x2c4a38), alleen rimpels, fresnel en regenringen.
- Herstel: baker legt per watervertex oeverafstand, stroomrichting en "kade"-vlag in UV/UV2 (raster per cel in plaats van grote driehoeken); shader: diepte, schuim, kroos, blaadjes; `ALPHA` + `hint_depth_texture` voor doorzicht; kadespiegeling procedureel (SSR is er al, niet genoeg voor nacht); kielzog als 4 globale vec4 of een SubViewport-golfveld; getij = Y-verschuiving van zeemeshes uit de simulatieklok (voor iedereen gelijk).

### 4. Straatmeubilair en straatdetail
- JS `streetfurniture.js` (15 soorten incl. regels: vangrail, portaal met borden, hectometerpaal, geluidsscherm, drempel), `streetdetail.js` (33 soorten: voortuinhaag, lattenhek, schutting, tuinpad, kliko x3, fiets x3, plantenbak, kabelkast, bermpaal, brievenbus, carport, pallets, huisnummer, laadpaal, gevelplant, bankje bij de deur ...), `streetclutter.js` (16 fietsen, 4 scooters, 4 kliko's, 4 containers, kiosk, reclamezuil, stoepborden, zwerfafval, stickers, brugleuningen), `cityprops.js`, `propmodels3d.js`; omver te rijden (`breakables.js`); data `data/stadsmeubilair_groningen.json.gz`.
- Godot `B/Furniture.cs`, `G/Props.cs`: ca. 20 soorten + haag/hek/vangrail als lijn; alleen wat in de tegeltabel staat plus lampen. Tuinen, fietsen, kliko's en terrassen ontbreken; straten lijken leeg.
- Herstel: `detailForTile` en `furnitureForTile` overzetten naar C# in de baker (deterministisch, zelfde hash), de stadsdata inlezen, modellen als glTF of via de bestaande `Props.Builder`; MultiMesh per soort per cel, `visibility_range` 90-150 m. Omverrijden: instantie-id bijhouden, simulatie beslist, één event aan iedereen.

### 5. Wegen, stoepen en markeringen
- JS `roadsurface.js` (1863 r.), `roadrules.js:markingPlan` (CROW: 7 wegcategorieën, doorgetrokken/onderbroken/dubbel, suggestiestroken, fietsstroken 1,5-1,8 m, rood), pijlen, bus- en fietssymbolen, haaientanden, putdeksels en kolken, stoeprand 0,13 m, klinkers in de binnenstad (straal 1500 m), zachte materiaalovergangen (`surfaceblend.js`), rijstrookversmallingen (`lanetaper.js`), drempels, wegafsluitingen.
- Godot `B/Roads.cs`, `B/Verges.cs`, shader surface 8-10: asfalt/klinker/fietspad, middenstreep (shader), kant- en rijstrookstrepen, stopstreep, haaientanden, zebra. Geen stoeprand, symbolen, putten, fietsstroken, overgangen.
- Herstel: `markingPlan`/`lanes` naar `Gde.World`; baker maakt kerb-geometrie (Detail-mesh) en markeringsquads met UV in een atlas (of één trim-texture); putten/kolken als quads of `Decal` dichtbij (max aantal per cel).

### 6. Voertuig- en wereldeffecten (rook, stof, sporen, vonken, puin, vuurwerk, vuur)
- JS `fx3d.js`: remsporen met vervaging, bandenrook, stof op gras/grind, opspattend water, uitlaat, landingsstof, rook uit wrakken (420 pufs), 180 vonken, 140 brokken + losse bumpers, deuken, paardenvijgen; `gunfx3d.js`, `knockfx3d.js`, `divefx3d.js`, `aircraftfx3d.js`; vuurwerk in `worldevents.js` (shells, licht, vertraagde knal).
- Godot: geen remsporen/bandenrook/stof/spatwater/uitlaat/kielzog. `CombatEffects.cs` = 600 ongelichte kubusjes; wrakrook 4x `CpuParticles3D`; vuurwerk 6 `GpuParticles3D` van kubussen, zonder spoor, flits of lichtval.
- Herstel: `GpuParticles3D` met `emit_particle()` vanuit één emitter per effecttype en zachte billboardtexture (proximity fade); remsporen als ringbuffer-`ArrayMesh` of `ImmediateMesh`; vuurwerk met `sub_emitter`, trails en kortstondige `OmniLight3D`. Alles lokaal afgeleid uit gerepliceerde voertuigstaat, geen netberichten erbij.

### 7. Gewassen en perceeldecor
- JS `farmcrops3d.js`: 6 plantvormen (boom, koolzaad, mais, struik/aardappel, knol/biet-ui, halm/graan-gras) x 4 stadia met aren, kolven, knollen, fruit; stoppels en ploegvoren; `LAYOUT` per gewas (regelafstand, stap 1,2-3,2 m); BRP-gewasmapping (`cropcalendar.js`). `parcelfield.js`/`parcelfield3d.js`: sloten, hekken, palen met draad (R 480 m), schuilhutten, silo's, kapschuren, hooibergen, windpompen, drinkbakken, geiten, liggende koeien/schapen/paarden, opvliegende vogels (vaste plafonds, ca. 24 tekencalls).
- Godot `G/Countryside/CountrysideView.cs:DrawCrops`: één graspol, alleen verticaal geschaald en gekleurd, max 6000 om de 3,5 m tot 110 m; weiland niets; akker is daarbuiten egaal. Geen perceeldecor. (Vee en boeren zijn er wel.)
- Herstel: 6x4 meshes, MultiMesh per gewas/stadium per perceelcel; veraf akkershader met rijen (rijhoek + gewaskleur als instance uniform). Perceeldecor deterministisch uit perceel-id in de baker.

### 8. Nacht op straat: voertuiglichten en lichtbronnen
- JS `nightlights3d.js`: kop- en achterlichtkegels voor alle voertuigen binnen 95 m (96), spots voor speler en dichtstbijzijnde auto's, blauwe zwaailichten die de straat kleuren (I 46, 19 m), zoeklicht (`searchlight.js`), mondingsflits als licht, lantaarns ook op voet- en fietspaden (30 m); `weerlook.js`: koplampen ook bij regen/mist.
- Godot: alleen eigen koplamp (`Driving/CockpitView.cs`) en emissie op voertuigen (`vehicle.gdshader`); `Verges.cs:Lamps` geeft service-, fiets- en voetpaden geen regellampen.
- Herstel: pool van `SpotLight3D` (8-24, zonder schaduw, `distance_fade`) + lichtvlek-decals in MultiMesh; `OmniLight3D` voor zwaailicht en mondingsflits; regels `service`/`path` toevoegen in de baker.

### 9. Stadssfeerlaag en vogels/insecten in de lucht
- JS `ambience3d.js` + `ambiencedata.js` (5 zones): lichtsnoeren, terrassen, neonborden, aangelichte torens, Witte Paard met fietsenstalling en lichtmasten, historische schepen, rondvaartboot, blauwe loopbrug, muziektent; `skyprops3d.js` (traumaheli, ballonnen, helipad), `summerflies3d.js`.
- Godot: duiven/meeuwen (`City/BirdView.cs`), ballonnen en rondvaart bestaan; de zonedecoratie, neon, snoeren, aanlichting, muziektent/loopbrug en zomervliegjes niet gevonden (`Summer.Flies` wordt berekend maar niet getekend).
- Herstel: `ambienceplan.js` naar de baker (statisch, emissieve meshes + MultiMesh), nachtfactor via `gde_night`; zomervliegjes als kleine `GpuParticles3D` aan de camera.

### 10. Spoorwegovergangen, spoor en bruggen
- JS `railway3d.js` (1170 r.): overwegen met bomen, knipperlichten, andreaskruis, bakens 240/160/80 m, dwarsliggers, bovenleiding, seinen; `roadstructures3d.js` (landhoofden, liggers, pijlers om 24 m, keermuren met hek, tunneldak met licht), `bridgerails.js`, `movablebridges3d.js` (dekmarkering, seinpalen).
- Godot: simulatie kent overwegen (`Simulation/Transit/TrainSystem.cs:CrossingView`) en het belgeluid speelt, maar **niets tekent bomen of lichten**: auto's stoppen voor niets. Portalen zonder draad (`B/Rails.cs`); bruggen alleen wand, leuning, simpele pijler; beweegbaar dek = één box (`Transit/BridgeMeshes.cs`).
- Herstel: `CrossingMeshes` naar voorbeeld van `BridgeMeshes`, gevoed door `CrossingView` (ook voor gasten via snapshot); draad als dunne baked strip; tunnelverlichting als emissieve vakken.

### 11. Kleurstemming en nabewerking (DESIGN_SYSTEM, ADR 0040)
- JS `daynight.js` (ook `shadowTint`, `hiTint`, `lift`), `worldpalette.js` (materiaalkleuren naar bordgroen/papier/inkt), `worldgrade.js`/`worldgrade3d.js` (9 dagdelen x 9 waarden, weer-verschuivingen, raster in schaduw en papierkorrel op hoog; standaard 'subtiel'), `postfx3d.js` (cutscenetinten, slowmotion, flits).
- Godot: `LightMood` neemt 7 van 9 kleuren en 9 van 10 getallen over (geen schaduwtint, lichttint, lift), geen wereldgrading, geen palet, geen instelling; `vignette.gdshader` en saturatie/contrast alleen.
- Herstel: per dagdeel een LUT (`Environment.adjustment_color_correction`, `Texture3D` op de CPU opgebouwd en alleen bij verandering) voor tints, lift en papier/inkt; palet toepassen in de baker (`Style.cs`); raster/korrel als `CompositorEffect` of in de bestaande canvas-overlay.

### 12. Lucht en atmosfeer
- JS `cloudshadow.js`/`atmosphere3d.js` (trekkende wolkenschaduw over het land), `atmosphere.js` (hoogtenevel 6e-4 met falloff 110 m; x1,8 in gouden uur; mist ligt als laag van 22 m over de velden; hitte +60%), `sunrules.js:shadowSoftness` (x1,35 bij lage zon), maanfase (`sky3d.js`, `weerlook.maanFase`), sterrenaantal per stand, `weatherlook.SKYLINE_FOG` (Martinitoren blijft leesbaar), `areamood.js` (streeksfeer Waddenkust, Lauwersmeer, Veenkoloniën), monumenttint.
- Godot `AtmosphereDirector.cs`, `sky.gdshader`: geen wolkenschaduw, uniforme exponentiële mist (geen hoogtefalloff, alleen een camerahoogte-demping), maan altijd vol, geen streeksfeer (wel regio-tint), geen mistgrens voor de toren (bij mist 0,008 is 400 m al ca. 96% weg).
- Herstel: `Environment.fog_height` + `fog_height_density`; wolkenschaduw als globale ruisfunctie in een include voor alle wereldshaders (via `light()` of albedo); `DirectionalLight3D.light_angular_distance` naar zonshoogte; maanfase als uniform in de sky; skyline-materiaal met eigen `FOG`-uitvoer en plafond; `areaMoodWeights` porten.

## Verdeling in 3 herstelpakketten

Eerst (klein, vooraf, één persoon): GTL-formaat uitbreiden (soort-id/tint per instantie, extra UV2 voor water en grond, nieuwe InstanceKinds) en `gde_wind`-globals. Anders botsen A en B op `BakedTile.cs`.

- **A. Land en water** (punten 1, 2, 3, 7): `Ground.cs`, `Verges.cs`, boomdeel van `Furniture.cs`, `Props.cs` (bomen/gras), `water.gdshader`, `CountrysideView.cs`, grondtakken van `building.gdshader`. Grootste zichtbare winst.
- **B. Straat en infrastructuur** (punten 4, 5, 10, lamp-regels uit 8): `Roads.cs`, `Furniture.cs` (meubilair), `Rails.cs`, nieuwe `StreetDetail.cs` en `CrossingMeshes`. Begin met de overweg (spelregel zichtbaar).
- **C. Licht, lucht en effecten** (punten 6, 8, 9, 11, 12): `Atmosphere/*`, `CombatEffects.cs`, nieuwe `VehicleFx`, voertuiglichten, sfeerlaag. Raakt nauwelijks de baker (alleen punt 9).

Prestatie en multiplayer: alles is lokaal beeld uit kaart, klok, weer en gerepliceerde staat (niets extra over het net, behalve omgevallen meubilair/bomen: één event, gelijk voor iedereen). MultiMesh per cel, vaste plafonds per soort, kwaliteitsstanden in `QualityLevel.cs` (nu geen dichtheidsknop: toevoegen voor gras, props, deeltjes).

## Niet nagekeken
Niets in beeld gezien. Niet vergeleken: eindeloos platteland voorbij de kaartrand (`countryfield.js`), wadplaten, activiteitendecors, binnenruimtes, evenementdecors, wereld-fauna (vlinders, weidevogels) tegenover `CountrysideSystem.Wild`.
