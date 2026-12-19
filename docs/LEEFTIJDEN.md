# Leeftijdscategorieën: student, volwassene en bejaarde (19-12)

Issue: #1757 (eigen issue) en #1460 (stand). Pagina met de drie categorieën als echte 3D-figuren, proporties, verdeling en feedbackknoppen: [leeftijden.html](leeftijden.html) (gegenereerd met `node scripts/leeftijd_pagina.mjs`, geen foto's).
**Niets hiervan is in Electron of in het echte spel bekeken.** Gemeten is in node (pure rekenlaag, de echte modulaire mens met de skinning van three zonder GPU, de echte `updateBullets`).

## 0. De regel: geen minderjarige personages

Besluit eigenaar 19-12: er bestaan **geen minderjarige personages** in het spel. Er waren tussendoor vier categorieën gebouwd (kind en tiener, daarna één Tiener van ca. 15 jaar met een eigen beschermingslaag en kind-guard); die categorie is vervallen en alle code, data en tests ervoor zijn verwijderd (`kindveilig.js`, `tienerGroep`, schooltijd-spawns van minderjarigen, de tienermaat in `personSize` en `torsoshape`, de kind-guard in `leeftijdkleding.js`). Er blijft een invariant-test: `scripts/leeftijd_test.mjs` ('INVARIANT: geen minderjarige personages') en `geenMinderjarigen(cat)` in `leeftijd.js`.
**Migratie** (`migreerLeeftijd`): `child`, `kid`, `minor`, `toddler`, `kind`, `tiener`, `young` en elke leeftijd in jaren onder 28 (ook onder 18) worden `student`; `adult` wordt `volwassen`, `old` `bejaard`, een onbekende waarde `volwassen`. Dat geldt voor saves, looks, dossiers en NPC-definities. `castoutfits.ageClass` geeft voor een dossierleeftijd onder de 18 `adult` (als jongvolwassene gebouwd). Het netwerkveld blijft terugwaarts compatibel (zelfde waardeblok): de code 1 (kind, oude versie) decodeert naar student; er wordt nooit meer een 1 verstuurd.

## 1. De categorieën

| Categorie | Leeftijd | Lengte | Proporties | Tempo | Bijzonder |
|---|---|---|---|---|---|
| `student` | 18 tot 27 | man 1,70-1,93, vrouw 1,58-1,79 | normaal | 1,05 | gekleurd haar vaker (14%), groepjes |
| `volwassen` | 28 tot 64 | idem | normaal | 1,0 | |
| `bejaard` | 65+ | man 1,64-1,86, vrouw 1,52-1,72 | schouders 0,94, stoep 0,12 | 0,8 (met hulpmiddel 0,6 tot 0,7) | grijs/wit/kaal, rimpels, bril 45%, platte pet, stok (18%) of rollator (7%) |

Alles staat in `game/js/leeftijd.js` (pure module): `CATEGORIEEN`, `PROFIEL`, `leeftijdsVorm(seed, cat, vrouw)`, `haarKeuze`, `lengteVan`, `leeftijdVan(seed, plekContext)`, `hulpmiddelVan`, `migreerLeeftijd`, `legacyVan`. Tammo en Tessa (24) zijn `student`, Oma Trijntje (92) `bejaard`. **Alle categorieën zijn voor schade, doelwit, beroving en verkeer gewone volwassenen**: stok en rollator zijn alleen uiterlijk en animatie.

## 2. Figuurbouwer

- `models3d_people.js` (eigen model): `resolveLook` kent `ageCat`; `gait` 0,8 voor bejaard. `torsoshape.js`: bejaard iets smallere schouders. `modularpeople.js` bleef zoals hij was.
- `pedcat.js`: `pedLeeftijd(ped)` (categorie, vastgelegd uit het zaad als hij ontbreekt), `pedHulpmiddel(ped)`. `pedlook.js`: `leeftijdLook` (student: geverfd haar; bejaard: stoep, gang, bril, `look.prop` 'stok' of 'rollator') en `farSchaal` (verre menigte, `farcrowd3d.js` heeft een `schaal`-parameter). `scene3d.js` `pedModularAppearance` gebruikt de categorie (geen willekeurige oud-vlag meer; 4491 regels).
- Kleding: alle kleding past op elke categorie. `leeftijdkleding.js`: `adviesGewicht(item, cat)` leest `item.advies = { student, volwassen, bejaard }` (de kleding-agent levert de gewichten; zonder veld een standaardadvies: bejaard in wielerkleding of voetbalkleding 0,2; altijd minstens 0,02), `adviesOutfit` vervangt een stuk met kans (1 - gewicht), `npcLookVoorLeeftijd` vervangt `npcLook` in `scene3d.js`. Het advies is een kans, geen filter.

## 3. Spawn en verdeling

`game/js/leeftijdverdeling.js` (pure): `leeftijdVerdeling(buurt, uur, weekdag, plek)` geeft `{ student, volwassen, bejaard }` (samen 1). Grondgetal uit het buurtprofiel (`a` = [0-15, 15-25, 25-45, 45-65, 65+] in %, `stu`, of `buurtMix().leeftijd`); de klasse 0-15 telt niet mee als figuren. Bij scholen lopen studenten en volwassenen (personeel).

- **Studenten**: universiteit, Academiegebouw, studentenwijk, studentenstraat, pleinen, parken, terrassen, skatepark; zomermiddag en -avond meer dan 's ochtends; cafés en uitgaan in de avond, vrijdag- en zaterdagavond meer. `studentGroep(seed, plek, uur, weekdag)`: groepjes van 2 tot 6 (een op de zes alleen), gedrag `picknick`, `biertafel`, `zitten`, `lezen`, `terras`, `roeien`, `fietsen`. Merkloze flesjes en bekers, geen sigaretten.
- **Bejaarden**: zorgcentra, markt (ochtend), park, kerk (zondag), supermarkt, bankjes, Grote Markt en terrassen overdag; 's avonds x0,25, 's nachts x0,05 (bij het uitgaan om 02:00 onder 4%). `bejaardenGroep`: 2 tot 4 samen, `zitten` (bankje of muurtje; houding handen op de knieën, in de schoot of benen gekruist, licht voorovergebogen), `lopen_langzaam` (0,6 tot 0,8), `rusten` op de rollator, `oversteken`.
- **Wereld**: `pedleeftijd.js` `zetLeeftijd(ped, world, x, y)` legt de categorie vast bij de geboorte (`spawnPedsRaw`) uit plek (`plekVoorWijk`), uur, weekdag en buurt; bij een zorgcentrum meer rollators. Buurtbron los: `zetBuurtBron((x, y) => mixVan(index.at(x, y)))` (v077-d-stad `buurtmix.js`, nog niet gekoppeld). `map.meta.schools|scholen`, `playgrounds`, `careHomes|zorgcentra`, `pools`, `beaches` worden gebruikt als de kaart ze heeft (nu alleen `horeca`; voed ze uit OSM). Een voetganger zonder categorie krijgt er een uit zijn zaad.

## 4. Samen spelen

Zie docs/COOP-GAST.md (sectie Leeftijdscategorieën): de categorie reist mee in het uiterlijkbericht (coopextra.js, bits 3 tot 5 van de vlaggenbyte: 2 student, 3 volwassen, 4 bejaard, 5 en 6 bejaard met stok of rollator, 0 onbekend); een gast tekent dezelfde figuur. Een medespeler is student of ouder.

## 5. Tests

- `node scripts/leeftijd_test.mjs` (17): schema, migratie (inclusief alle kind-waarden), lengte en proporties over 3000 zaden, verdeling per plek en tijd, studenten- en bejaardengroepen, een bejaarde met stok of rollator is voor een kogel een volwassene, netcodering (code 1 decodeert naar student), kleding-advies en de invariant 'geen minderjarige personages'.
- `node scripts/leeftijd_figuur_test.mjs` (5): drie categorieën, beide geslachten, zonder NaN op de geskinde punten, lengte, animaties Idle/Walk/Run/Wave/zitten, driehoeksbudget (ca. 4.100 per figuur, voor elke categorie gelijk), eigen model, verre menigte.
- Aangepast: `vehiclehit_test` ('young' is student), `castoutfits_test` (dossierleeftijd onder 18).

## 6. Wat de andere agents nodig hebben

- **Kleding-agent**: `advies: { student, volwassen, bejaard }` per stuk (gewichten); geen kindermaten of kinderkleding meer.
- **Karaktermaker**: speler en maker zijn student of ouder; alle kleding vrij.
- **Animatie-agent**: `look.prop` 'stok' of 'rollator'; zitpose 'bankzitting bejaard' (licht voorovergebogen, handen op de knieën of in de schoot, benen gekruist); rusten op de rollator; langzaam lopen. Props-suggestie voor studenten: picknick- of biertafelset, merkloze flesjes en bekers, laptop, rugzak of tote bag, een roeiboot die vier tot zes studenten samen dragen.
- **Drukte-/buurtmodel (alleen lezen)**: `leeftijdVerdeling` leest `buurtMix().leeftijd`; koppel met `zetBuurtBron`.

## 7. Plaatsen met kinderen of leerlingen in de bestaande code (gemeld, niet herschreven)

Deze moeten voor de regel 'geen minderjarige personages' worden herzien (verhaal, tekst of rekwisiet):
- `game/js/sidejob_rideworld.js` (14x 'kinderen', `maakKinderen`, soort `schoolkind`) en `game/js/sidejobprops3d.js` ('A school child': een modulaire mens op kinderhoogte met rugzak) en `game/js/coopextra3d.js` (soort `schoolkind` in de lijst van bijbaanrekwisieten): de bijbaan 'schoolkinderen ophalen'.
- `game/js/sidejobpack_rules.js` (schoolreisje), `game/js/bijbaanregels.js` en `game/js/sidejob_bijbaan.js` (kinderen), `game/js/loopbaanbarks_data.js` (9x kinderen, 1x kleinkinderen), `game/js/storysteps.js`, `storysteps_loopbanen.js`, `storyarc_nieuw.js`, `storyarc_loopbanen.js` (kinderen in verhaaltekst), `game/js/characterdossiers_minor.js` (kinderen), `game/js/thuis3d.js` (zoontje), `game/js/herkenningspunten.js` (basisschool, een plek, geen figuur), `game/js/voetbalbeats.js`, `game/js/verhaalui.js`, `game/js/radionewsdata.js`, `game/js/radioads.js`, `game/js/keuzewerk.js`, `game/js/shopdata.js`, `game/js/pausemenu.js`, `game/js/prompts.js`, `game/js/microinteractions.js`.
- Geluid: `game/js/sfx/wijkklank.js` en `game/js/sfx/ambience.js` (de laag 'kinderen': spelende kinderen in de wijkklank).
- Het oude kinderpad in de figuurbouwer (`child` in `modularpeople.js`, `modularlooks.js`, `kledingvolume.js` basislaag): bestaand en nu onbereikbaar via de leeftijdscategorieën; schoon op als de bijbaan hierboven is herzien. `vehiclehit.js` `isMinorPed` blijft als veiligheidsnet (nooit gore op iets met een kindvlag).

## 8. Electron-controlelijst (nog niet bekeken)

1. Proporties en lengte van student, volwassen en bejaard naast elkaar; geen rek bij schouder, elleboog, knie en heup in lopen en rennen.
2. Bejaarden lopen langzaam met stoep (stok en rollator als rekwisiet bestaat nog niet), zitten op een bankje.
3. Spawn per plek en tijd: studenten bij de universiteit en in Paddepoel/Oosterparkwijk, picknickgroepen in het park (zonder tafel op het gras), bejaarden bij zorgcentra en markt (kaartdata ontbreekt nog), 02:00 in de binnenstad.
4. Geen figuur van kinderformaat in de stad; de bijbaan uit punt 7 toont nog wel schoolkinderen.
5. Samen spelen met twee instanties: de gast ziet dezelfde categorie en lengte. fps niet gemeten.

## 9. Niet gedaan

Geen Electron en geen fps-meting; de pagina is niet in een browser bekeken. Rollator en stok als zichtbaar rekwisiet, de zitpose en de picknicktafel liggen bij de animatie- en props-agent. Kaartdata voor scholen, speelplekken en zorgcentra en de buurtmix-koppeling ontbreken nog. De groepsregels zijn pure functies met tests; de wereld spawnt nog geen groepen (dat is het drukte-/buurtmodel). De plaatsen in punt 7 zijn niet herschreven.
