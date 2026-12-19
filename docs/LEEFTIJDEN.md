# Leeftijdscategorieën: tiener, student, volwassen en bejaard (19-12)

**Aanpassing 2 (19-12):** bejaarden zijn volwassenen voor schade, doelwit, beroving en verkeer; alleen de Tiener blijft beschermd (harde grens: geen mechaniek waarin een minderjarig personage schade lijdt of gedood wordt; het alternatief zou zijn de categorie te schrappen, dan is de jongste NPC een student van 18).

**Aanpassing (besluit eigenaar 19-12, later):** kind en tiener zijn één groep, de **Tiener (ca. 15 jaar, 14 tot 16, 1,60 tot 1,75 m)**; geen kleine kinderen meer (6-12 jaar, kinderlengte, kinderpose en -stem zijn geschrapt). De interne naam blijft `kind` (outfit-code, saves en het netwerkveld blijven gelijk: dezelfde waardeblok 1 tot 4); in de UI en docs heet hij Tiener. Alle veiligheidsregels hieronder gelden onverkort voor de Tiener. De leeftijdsmaat is één waarde (`kindMaat(t)`: t is alleen de variatie per zaad, 14-16 jaar); proporties dicht bij volwassen: hoofd ca. 1/7 (iets groter), schouders 0,88-0,92, benen 0,97-0,99, iets slanker (breedte 0,93), tempo 1,05. Eén maat voor de kleding-agent: de tiener-schaal (lengte/1,8, `personSize`); geen kindermaten. Verdeling: tieners bij scholen (schooltijden), pleinen, skate- en sportplekken (`skatepark`, `sport`), strand en zwembad, nooit 's nachts of in 18+-plekken; groepjes van 2 tot 4 (`tienerGroep`). Waar hieronder nog 'kind' met 6 tot 17 jaar, 1,15-1,45 m of 'kinderpak' staat, lees Tiener ca. 15 jaar.

Issue: #1460 (stand), eigen issue "Leeftijdscategorieën: kind/tiener, student, volwassen en bejaard". Besluit eigenaar 19-12.
Pagina met de vier categorieën als echte 3D-figuren, proporties, verdeling en feedbackknoppen: [leeftijden.html](leeftijden.html) (gegenereerd met `node scripts/leeftijd_pagina.mjs`, geen foto's).
**Niets hiervan is in Electron of in het echte spel bekeken.** Gemeten is in node (pure rekenlaag, de echte modulaire mens met de skinning van three zonder GPU, de echte `updateBullets`/`blastPeople`).

## 1. De categorieën

| Categorie | Leeftijd | Lengte | Proporties (t.o.v. volwassen) | Tempo | Bijzonder |
|---|---|---|---|---|---|
| `kind` = Tiener | 14 tot 16 jaar (ca. 15) | 1,60-1,75 m | hoofd ca. 1/7, benen 0,97-0,99, schouders 0,88-0,92 | 1,05 | T-shirt en korte broek als basislaag |
| `student` | 18 tot 27 | man 1,70-1,93, vrouw 1,58-1,79 | normaal | 1,05 | gekleurd haar vaker (14%), groepjes |
| `volwassen` | 28 tot 64 | idem | normaal | 1,0 | |
| `bejaard` | 65+ | man 1,64-1,86, vrouw 1,52-1,72 | schouders 0,94, stoep 0,12 | 0,8 (met hulpmiddel 0,6 tot 0,7) | grijs/wit/kaal, rimpels, bril 45%, platte pet, stok (18%) of rollator (7%) |

Alles staat in `game/js/leeftijd.js` (pure module): `CATEGORIEEN`, `PROFIEL`, `kindMaat(t)`, `leeftijdsVorm(seed, cat, vrouw, t)`, `haarKeuze`, `lengteVan`, `leeftijdVan(seed, plekContext)`, `hulpmiddelVan`.
**Migratie:** `migreerLeeftijd('young'|'adult'|'old'|'child'|'kid'|'minor'|jaren|onbekend)` geeft `student|volwassen|bejaard|kind|volwassen`; `legacyVan(cat)` geeft de oude naam terug voor code die er nog op vergelijkt (torsoshape, modularlooks, models3d_people). Saves, looks, dossiers en tests blijven werken. Tammo en Tessa (24) zijn `student` (`leeftijdVanJaren`), Oma Trijntje (92) `bejaard`.
**Let op:** `isMinorPed` (vehiclehit.js) nam 'young' voor minderjarig; dat is nu `student` en niet meer beschermd als kind (de gore-regel van een volwassene geldt), tests aangepast.

## 2. Figuurbouwer

- `models3d_people.js` (eigen model): `resolveLook` kent `ageCat` en `ageT`; een kind krijgt T-shirt, korte broek, geen baard, nooit kaal, `heightScale` uit de leeftijdsmaat, `gait` 1,2.
- `modularpeople.js`: `personSize(rig, seed, { child, ageT, female })` schaalt een kind op de lengte uit de maat (gecompenseerd voor het grotere hoofd, 5%), breedte en `headScale` (hoofdbot ca. 1,05); het skelet en de basisbotten van het net blijven gelijk, alleen de schaal en de hoofdbot per figuur.
- `torsoshape.js`: smallere schouders voor kind en bejaard (`kindMaat(t).schouder`, 0,96).
- `pedlook.js`: `leeftijdLook(cat, ped, npcLook, fan, female)` (kind: kind-guard; student: geverfd haar; bejaard: stoep, gang, bril, `look.prop` 'stok' of 'rollator') en `farSchaal` (verre menigte: `farcrowd3d.js` kreeg een `schaal`-parameter).
- `scene3d.js` `pedModularAppearance` gebruikt de categorie van de voetganger (`pedLeeftijd`) in plaats van de oude willekeurige oud-vlag; scene3d.js blijft onder 4500 regels (4491 regels).
- Kleding: **alle kleding past op elke categorie** (hetzelfde basismodel). `leeftijdkleding.js`: `adviesGewicht(item, cat)` leest `item.advies = { kind, student, volwassen, bejaard }` (de kleding-agent levert de gewichten; zonder veld geldt een standaardadvies: kind in een pak 0,15, dienstkleding 0,05; bejaard in wielerkleding 0,2; altijd minstens 0,02), `adviesOutfit(seed, rol, ctx, cat)` vervangt een stuk met kans (1 - gewicht) door een ander uit de pool van de rol, en `npcLookVoorLeeftijd` is de vervanger van `npcLook` in `scene3d.js`. Het advies is een kans, geen filter; de speler en de karaktermaker (volwassen) kiezen alles.

## 3. Spawn en verdeling

`game/js/leeftijdverdeling.js` (pure functies): `leeftijdVerdeling(buurt, uur, weekdag, plek, { dag, vakantie })` geeft `{ kind, student, volwassen, bejaard }` (samen 1). Het grondgetal komt uit het buurtprofiel (`a` = [0-15, 15-25, 25-45, 45-65, 65+] in %, `stu` = % studenten, of de uitkomst van `buurtMix` met `leeftijd` en `student`); daarna tijdfactoren en plekfactoren.

- **Kinderen**: nooit tussen 22:00 en 06:30, 21:00-22:00 bijna niet; nooit in `cafe`, `kroeg`, `uitgaan`, `industrie`; werkdagen buiten schoolvakantie: naar school 07:45-08:30 (x2,2), in de les (08:30-15:00) x0,08, uit school rond 15:00 x2,4; weekend en schoolvakantie (dag 1 tot 3 van de verzonnen kalender, `isSchoolvakantie`) de hele dag buiten; speelplek, zwembad, strand, park, woonwijk en school hoger.
- **Studenten**: universiteit, Academiegebouw en studentenwijk (x3 tot x4,5), studentenstraat, pleinen, parken, terrassen; zomermiddag en -avond (14-21 u) meer dan 's ochtends; cafés en uitgaan in de avond, vrijdag- en zaterdagavond x1,3. `studentGroep(seed, plek, uur, weekdag)`: groepjes van 2 tot 6 (een op de zes alleen), gedrag `picknick` (gras, Noorderplantsoen en Stadspark), `biertafel` (studentenstraat), `zitten` (bank, trap), `lezen`, `terras`, `roeien` (roeiclub, samen een boot dragen), `fietsen`; laat in de avond op weg naar het uitgaan. Dranken en eten zijn merkloze flesjes en bekers, geen sigaretten.
- **Bejaarden**: zorgcentra (x6), markt (ochtend), park, kerk (zondag), supermarkt, bankjes, Grote Markt en terrassen overdag; 's avonds x0,25, 's nachts x0,05 (bij het uitgaan om 02:00 een kleine kans, onder 4%). `bejaardenGroep(seed, plek, uur, weekdag)`: 2 tot 4 samen (zorgcentrum en park 2 tot 3), gedrag `zitten` (bankje of muurtje, houding handen op de knieën, handen in de schoot of benen gekruist, licht voorovergebogen), `lopen_langzaam` (tempo 0,6 tot 0,8), `rusten` (even op de rollator zitten) en `oversteken` (rustig).
- **Wereld**: `pedleeftijd.js` `zetLeeftijd(ped, world, x, y)` legt de categorie vast bij de geboorte (`spawnPedsRaw` in pedestrians.js), uit plek (`plekVoorWijk`: het wijkprofiel van trafficfleet.js plus wat in de buurt is), uur, weekdag en de buurt. De buurtbron is los: `zetBuurtBron((x, y) => mixVan(index.at(x, y)))` (v077-d-stad `buurtmix.js`, nog niet gekoppeld; zonder bron geldt het landelijk gemiddelde). `map.meta.schools|scholen`, `playgrounds|speelplekken`, `careHomes|zorgcentra`, `pools|zwembaden`, `beaches|stranden` worden gebruikt als de kaart ze heeft (nu alleen `horeca`): voed ze uit OSM (`amenity=school`, `leisure=playground`, `amenity=nursing_home` of `social_facility`).
- Een voetganger die niet bij zijn geboorte een categorie kreeg (nachtgroepen, scènefiguren, oude routes) wordt nooit een kind (`ZONDER_KINDEREN`): plek en uur zijn dan onbekend.

## 4. Veiligheid en spelregels (hard)

Alles beslist `game/js/kindveilig.js`; de regels daarbuiten vragen het daar.

1. **Beschermde voetgangers** (`pedBeschermd`): alleen de Tiener. **Bejaarden (ook met stok of rollator) zijn volwassenen** (besluit eigenaar 19-12: het spel is 18+ en kent geen aparte bescherming voor ouderen): voor schade, doelwit, beroving en verkeer gedragen ze zich als een volwassene; hun stok, rollator, gang en gedrag blijven. De Tiener is nooit slachtoffer: slagen (`combat.js`), kogels (`hitPedestrians`, de kogel gaat erlangs), `damagePed`, explosies (`blastAt`), auto's (`checkVehicleImpact`: opzij geduwd, schrikreactie) en treinen (`railway.js`) raken ze niet: geen schade, geen ragdoll, geen bloed, geen kill-teller. De richthulp (`aimassist.js`) slaat ze over. `kanDoelwitZijn`, `kanBerooptWorden`, `kanUitgekleedWorden` en `magInMissieMetGeweld` zijn er voor mission-, beroof- en uitkleedcode (geen straatpad dat nu een kind kiest; de regel is de plek om aan te haken). Ze krijgen een korte schrikreactie (`kindSchrik`).
2. **Verkeer**: `walkerAheadLimit` (vehicle/traffic.js) remt voor tieners met een zijmarge van 3,2 m, 42 m vooruit, nooit afgeleid (`KIND_VERKEER`), via de lijst van `verversKinderen` (pedestrians.js, elke twee frames). Achtervolgers (`chase`) gebruiken die regel niet, maar raken ze toch niet (punt 1).
3. **Kleding**: altijd gekleed. `kindVerboden(stuk, ctx)`, `kindWorn(worn, ctx)`, `kindOutfitVeilig(worn)`, `kindLook(look, ctx)`: nooit ondergoed, lingerie, bikini, sport-bh alleen, crop top alleen of minimale sets; badkleding (`badshort` + `uvshirt`, of `badpak_mouw`) alleen in een water-, strand- of zwembadcontext. `leeftijdkleding.js` `outfitCodeVoorLeeftijd(code, cat)` haalt een outfit-code van buiten (net, save) door dezelfde guard. Een kind in een pak of dienstkleding mag (gewicht laag).
4. **Plekken en tekst**: `kindMagOpPlek`/`categorieVoorPlek` (nooit in kroeg, club, sekshop, casino, wapenwinkel, politieverhoor, uitgaan, industrie: daar wordt een binnenfiguur volwassen), `kindTekstOk` (geen 18+-woorden in kinderregels). Er zijn nog geen banter-regels voor kinderstemmen en er is geen nieuwe TTS gemaakt: **kinderstemmen ontbreken** in de bestaande set (te melden aan de stemmenlijst).
5. **Samen spelen**: zie docs/COOP-GAST.md (sectie Leeftijdscategorieën). De categorie reist mee in het uiterlijkbericht (bits 3 tot 5 van de vlaggenbyte, 1 tot 4 de categorie, 5 en 6 bejaard met stok of rollator, 0 onbekend: een oudere versie stuurt niets), een gast tekent hetzelfde. Een medespeler is nooit een kind (Tammo en Tessa zijn student).

## 5. Tests

- `node scripts/leeftijd_test.mjs` (27 controles): schema, migratie, lengte en proporties per categorie over 3000 zaden, verdeling per plek en tijd (kind nooit 's nachts, nooit in kroeg/uitgaan/industrie, school, vakantie, studenten- en bejaardengroepen), de veiligheid in de echte code (`updateBullets` en `blastPeople`: de Tiener onaantastbaar, een bejaarde met hulpmiddel gewoon een volwassene), een fuzz van 3000 willekeurige outfits en outfit-codes door de kind-guard, het advies per leeftijd en de netcodering.
- `node scripts/leeftijd_figuur_test.mjs` (6): alle categorieën, beide geslachten, zonder NaN op de geskinde punten, lengte op het echte lichaam, animaties Idle/Walk/Run/Wave/zitten, driehoeksbudget (ca. 3.800 per figuur, een tiener kost niet meer dan een volwassene), het eigen model en de verre menigte.
- Aangepast: `scripts/vehiclehit_test.mjs` ('young' is geen minderjarige meer). Gedraaid zonder fout: 60 tests die torsoshape, farcrowd3d, modularpeople, railway, aimassist, combat, traffic of models3d_people raken, `coopextra_test`, `empty_catch_test` (383), `coop_coverage_audit` (geen fout voor deze modules), `modules_doc_test`.

## 6. Wat de andere agents nodig hebben

- **Kleding-agent (af30f1b9a42c26ad7)**: `advies: { kind, student, volwassen, bejaard }` per stuk in `clothingdata.js` (gewichten; nu standaardadvies in `leeftijdkleding.js`), badkleding-ids `badshort`, `uvshirt`, `badpak_mouw` (alleen water), kinderpak en kindermaten via de leeftijdsmaat (schaal van het lijf, `personSize`). Verboden voor kinderen (kind-guard, op id): `bikini`, `lingerie`, `ondergoed`, `onderbroek`, `boxer`, `slip`, `string`, `bh`, `sportbh`, `crop`, `croptop`, `topje`, `badpak` (zonder mouwen). Geef nieuwe ids van die soort een naam die de guard herkent, of breid `KIND_VERBODEN_STUK` uit. Voor de kapselverdeling per leeftijd: `PROFIEL[cat].kapsels` en `haarkleur` (npcLook gebruikt `NPC_HAIR` met een eigen vocabulaire; de modulaire figuur volgt `ctx.old` en `look.ageCat`).
- **Karaktermaker (aede80755a1f102be)**: de speler en de maker zijn volwassen of student; geen kind-spelersfiguur; alle kleding vrij.
- **Animatie-agent (a7070b095b1183cdf)**: rekwisieten `look.prop` = 'stok' (houten stok met kromme handgreep) of 'rollator' (in een hand of met twee handen); zitpose 'bankzitting bejaard' (licht voorovergebogen, handen op de knieën of in de schoot, benen gekruist; `bejaardenGroep(...).houding`); rusten op de rollator; langzaam lopen met kleine stappen (gang 0,6 tot 0,8); kindertempo (loop 1,2x). **Props-suggestie voor studenten**: picknick- of biertafelset (opklapbare tafel met bankjes) voor het park en de studentenstraat, merkloze flesjes en bekers, laptop op tafel, rugzak of tote bag, roeiboot die vier tot zes studenten samen dragen; zonder die set zitten de groepen op gras of trap (`studentGroep().zit`).
- **Verkeer/buurt (v077-d-verkeer, v077-d-stad, alleen lezen)**: `leeftijdVerdeling` leest het buurtprofiel in de vorm van `buurtMix().leeftijd`; koppel met `zetBuurtBron`. Het gedrag van NPC's (spawns) blijft bij die agent; ik raak alleen het spawnpunt `spawnPedsRaw` aan.

## 7. Electron-controlelijst (nog niet bekeken)

1. Proporties: loop in de stad op een schooldag om 15:15 en kijk naar de kinderen en tieners: lengte (Tiener 1,60-1,75), hoofd (groot bij een kind), smallere schouders, geen rek of scheuren bij schouder, elleboog, knie en heup in lopen en rennen; student, volwassen en bejaard naast elkaar (zelfde straat).
2. Animaties per leeftijd: kinderen sneller en met kleinere passen (1,2x), bejaarden langzaam met stoep, stok en rollator (rekwisiet bestaat nog niet: `look.prop` doet nog niets zichtbaars), zitten op een bankje, zwaaien.
3. Spawn per plek en tijd: 08:00 en 15:15 bij een school (kaartdata ontbreekt nog: nu alleen via wijkprofiel), 02:00 in de binnenstad (geen kind, hooguit een bejaarde met kleine kans), weekend in een park (picknickgroepen studenten zonder tafel: op het gras), schoolvakantie dag 1 tot 3 (kinderen overdag), zorgcentrum (nog geen kaartdata), Paddepoel en Oosterparkwijk (studenten).
4. Verkeer dat voor kinderen stopt: rij met 40 km/h op een straat met een kind aan de rand en op het zebrapad; de auto remt ruim voor, ook 's avonds en bij regen.
5. Schiet, sla, rijd en blaas op in de buurt van een tiener: geen schade, geen ragdoll, geen bloed, een korte schrikreactie; de richthulp kiest hem niet; hij loopt weg; een volwassene of bejaarde (ook met stok of rollator) naast hem wordt gewoon geraakt.
6. Kleding: een kind draagt T-shirt en korte broek (soms een pak), nooit ondergoed; in zwembad of strand badshort met UV-shirt; de verre menigte (voorbij 75 m) toont kinderen kleiner.
7. Samen spelen met twee instanties: de gast ziet dezelfde categorie en lengte als de gastheer.
8. fps: het driehoeksbudget van een kind is gelijk aan dat van een volwassene; meet in een drukke straat (niet gemeten).

## 8. Niet gedaan en waarom

- Geen Electron en geen fps-meting (slot gereserveerd); de pagina `leeftijden.html` is in een eigen renderer-loze generator gemaakt en niet in een browser bekeken.
- Geen kinderstemmen of nieuwe TTS (afspraak: melden); geen banter voor kinderen.
- Rollator en stok als zichtbaar rekwisiet, de zitpose en de picknicktafel: bij de animatie- en props-agent; hier alleen het gedrag en `look.prop`.
- Kaartdata voor scholen, speelplekken en zorgcentra (OSM) en de koppeling met `buurtmix.js`: nog niet in main; de verdeling werkt zonder (wijkprofiel en landelijk gemiddelde) en pakt ze op zodra `map.meta` of `zetBuurtBron` ze levert.
- De groepsgedragingen (`studentGroep`, `bejaardenGroep`) zijn pure regels met tests; de wereld spawnt nog geen groepen op die regels (dat is het drukte-/buurtmodel van v077-d-stad/-verkeer, alleen lezen).
- Mission-, beroof- en uitkleedcode kiest nu geen kinderen (de bestaande code werkt op volwassen thema's: berovingen gebruiken eigen volwassen dieven en de speler als slachtoffer); de guard staat klaar en wordt in de aanroeper gebruikt zodra er een straatfunctie komt die willekeurig een voetganger kiest.
