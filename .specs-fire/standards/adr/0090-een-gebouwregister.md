# 0090 - Eén gebouwregister: de keuze van het model, de LOD, het uiterlijk en de rol van een gebouw staat op één plek

- **Status:** voorgesteld (eigenaar-aanleiding 19-12; de aansluiting volgt na de hero-merge)
- **Datum:** 2026-12-19
- **Spec:** `.specs-fire/standards/wereld.md` (§ Gebouwregister)
- **Code:** `game/js/gebouwregister.js`, `scripts/gebouwregister_test.mjs`, `scripts/hero_dubbel_test.mjs`, `scripts/world/gebouwregister_rapport.mjs`, `scripts/lib/gebouwregister_bronnen.mjs`
- **Gerelateerd:** 0077 (hero-landmarks met LOD, op de hero-branches) en 0083 (gebouwen met vier LOD-niveaus, op v077-p-gebouwlod), `docs/GEBOUWREGISTER-INVENTARIS.md` (inventaris en migratieplan), #1460

## Context

Een gebouw krijgt zijn model, LOD, kleur en rol van minstens twaalf plekken op main en nog eens tien op de v077-branches (`models3d_buildings.js`,
`landmarks3d.js` `builderOf`, `marktgebouwen.js`, de kitlaag, `thuis3d.js`, de zeven hero-registers, de top 5000, het gebouwprofiel, `farlod.js`).
Ze herkennen een gebouw elk op een eigen manier (naam, `b.landmark`, een plek met een straal van 3 tot 60 m, het BAG-nummer) en ze kennen elkaar niet:
de volgorde volgt de plek van een `if`. Het House of Groningen had zo drie modellen (de thuistoren, een hero van stad3 en de kit `flat`); op de echte wereld
liggen 340 gebouwen onder twee of meer bronnen en 10 paren hero tegen hero op hetzelfde pand (inventaris sectie D). De eigenaar vroeg (19-12): is het niet gek
dat gebouwen op zoveel plekken gedefinieerd staan?

## Besluit

1. **Eén register** (`gebouwregister.js`, puur, zonder three.js en zonder globale toestand die tests stoort). Elke bron registreert zich; `kies(gebouw)` beslist.
2. **Sleutel = het BAG-pand-id**, anders de OSM-id (met de tegel als die bekend is), anders het rij-id, anders het positieId (`positieid.js`). Eén pure normalisatie
   (`normaliseerSleutel`, `sleutelsVan`). Een naam is nooit een sleutel: hij is een kenmerk dat samen met een plek telt.
3. **Vaste voorrang:** gameplay (`b.model`: woning, missiegebouw, bezit) > hero > kit > top 5000 > gewoon profiel. Binnen een soort beslist `prio` (een oud handmatig model
   heeft `-10` en wordt de reserve onder een nieuwe hero), dan de sterkte van de overeenkomst (sleutel boven naam en plek), dan de id. Een hoger niveau overschrijft een lager
   **per veld**: de hero levert het model, het profiel de kleur, de gameplay de rol.
4. **De LOD hangt aan het item.** `kies().lod` is een soort uit `lodregistry.js` (`landmark`, `hero`, `kit`, `building5000`, `building`); het register zegt welke soort,
   `lodregistry.js` en `lodkit3d.js` blijven de bron van de afstanden.
5. **Zichtbaarheid:** `dubbel()` (dezelfde sleutel, of middelpunten binnen 15 m met meer dan 50% overlap) en `rapport()` maken elke dubbele dekking zichtbaar; een paar dat
   niet door rang of prio beslist wordt, is een botsing en faalt de test (budget alleen omlaag).
6. **Migratie zonder modelcode te verplaatsen:** alleen de keuze-aanroep verhuist. Schaduwmodus eerst (oud en nieuw vergelijken), dan per stap een bron (inventaris sectie G).

## Afgewezen

- **Alles in één bestand** (de data van alle bronnen in één tabel). Dat dwingt tien branches tot één merge-conflictpunt en maakt `gebouwregister.js` een bestand dat elke
  bouwer moet kennen. Het register kent alleen de *keuze*; de bouwers en hun gegevens blijven bij hun bron.
- **Elke bron houdt zijn eigen register en een test controleert** (zoals `hero_dubbel_test.mjs` op stad2 met een handmatige JSON). Dat is de situatie van nu: de test ziet
  alleen wat een agent erin zet, en de runtime volgt nog steeds de volgorde van de `if`'s. De test wist het probleem niet; hij meldt het soms.
- **Sleutel = naam.** Namen zijn niet uniek (een "Stadhuis" staat overal; zeventien delen heten Winkelcentrum Paddepoel), veranderen mee met OSM en ontbreken bij de meeste
  gebouwen die een hero krijgen (steden, stations, stad2 hebben geen naam in de kaartdata).
- **Sleutel = positie met een straal.** Zo doen B3 tot B7 het nu, met 3, 8 of 9 m; te groot voor een rijtjeshuis, te klein voor een fabriek, en niet stabiel als de wereld
  anders wordt opgebouwd. Een plek blijft toegestaan als *terugval* naast een sleutel (de snapshot kent alleen punten), nooit als de hoofdsleutel van nieuwe bronnen.
- **De voorrang per gebouw laten instellen** (een veld `winnaar` in de data). Dat verplaatst het probleem naar de data en maakt elke nieuwe bron een handmatige keuze.
  Een vaste regel is voorspelbaar, uitlegbaar (`kies().reden`) en testbaar.
- **De volgorde van registreren laten tellen.** Zo is elke merge van twee branches een stille wijziging. De volgorde is volledig (rang, prio, sterkte, id) en de test
  bewijst dat ze niet van de volgorde van registreren afhangt.
- **Het register in de wereldbouw bakken** (de keuze in de tegel). Een nieuwe bron zou dan elke tegel opnieuw bouwen en een oude save kan een andere keuze zien dan de
  code. Het register draait bij het laden van een tegel in het spel, deterministisch uit de tegelrij en de registraties; er verandert niets aan de opslag.

## Gevolgen

- Het register is eerst een losse module (geen aanroeper in het spel; `buildonly` en niet-coöp-relevant, met reden). Gedrag verandert pas bij de aansluiting (inventaris G).
- Een nieuwe bron registreert zich; een nieuwe `if` in `buildBuildingMeshRaw`, `builderOf` of `ownBuildingModel` en een nieuwe `...EntryFor` met een eigen straal zijn afgewezen in review.
- `hero_dubbel_test.mjs` en het rapport worden de bewaking; het budget van de botsingen (`scripts/gebouwregister_budget.json`) gaat naar 0.
- Samen spelen: de keuze hangt alleen af van het gebouw en de code; elke speler komt op hetzelfde model, er gaat niets over het net, en geen host heeft hier een recht.
