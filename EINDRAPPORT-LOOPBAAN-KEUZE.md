# Eindrapport: Loopbaan-keuzemomenten (29-11, #1393)

## Opdracht

Het verhaal voert de speler de loopbanen in, met een expliciete keuze wanneer de speler verder gaat met het verhaal of nog dieper de loopbaan ingaat.

**Prioriteit eigenaar:** "Ik vind het vooral belangrijk dat we in het verhaal de loopbanen ingaan, met de keuze van de speler wanneer die verder gaat of nog dieper de loopbaan ingaat."

## Ontwerp (samenvatting)

Een **loopbaan-keuzemoment** is een kleine kaart die op natuurlijke punten in het verhaal verschijnt:
1. **Na introductie** van een loopbaan (eerste stap gespeeld)
2. **Na een loopbaanrang-mijlpaal** (nieuwe rang bereikt)
3. **Bij einde van een hoofdstuk** waarin een loopbaan een rol speelde

De kaart biedt **drie opties**:
- **Verder met het verhaal**: het verhaal loopt door, de loopbaan blijft beschikbaar
- **Dieper de loopbaan in**: start de loopbaan-diepgangketen (optionele stappen, rangen, diensten)
- **Later beslissen**: kaartje blijft in Overzicht > Loopbanen staan

## Keuzemomenten per loopbaan

Totaal **11 voorbeeldmomenten** in de koppeltabel (game/js/career_choice_data.js):

| Loopbaan | Moment | Stap | Type | Duur (typ) |
|---|---|---|---|---|
| Klus | Intro | M02 | - | 0 min |
| Taxi | Intro | M06 | Diensten | 45 min |
| Trein | Intro | T1 | Diensten | 40 min |
| Bus | Intro | T2 | Diensten | 50 min |
| Hengelen | Intro | T2 | - | 0 min |
| Landbouw | Intro | M10 | Diensten + seizoenen | 180 min |
| Landbouw | Rang 2 | A1 | Trekker | 90 min |
| Water | Intro | M11 | Rondvaart + vracht | 90 min |
| Lucht | Intro | M12 | Helivlucht | 60 min |
| Vracht | Intro | M07 | Diensten | 45 min |
| Horeca | Intro | M09 | Café + wagen | 90 min |

**Let op:** De exacte koppeling met u40-stappen hangt af van de andere agents die parallel werken (u40-loopbanen, u40-kennismaking, u40-h4h11h12). Dit is een **voorbeeldset** gebaseerd op de huidige storyarc_nieuw.js.

## Hoofdlijn vs loopbaan-uren

**Ontwerp** (nog niet geïmplementeerd in het speelduurmodel):

- **Hoofdlijn:** Het verhaal uitspelen zonder optionele loopbaanverdieping → X uur
- **Loopbaan-verdieping (optioneel):** Gekozen loopbaanstappen → Y uur
- **Totaal:** X + Y uur (≥ 40 uur)

Het speelduurmodel (`scripts/playtime_*.mjs`) moet een nieuw veld krijgen om hoofdlijn en loopbaan-verdieping apart te tonen.

## Wat is gebouwd

### 1. Ontwerp en documentatie
- **docs/LOOPBAAN-KEUZE.md**: volledig ontwerp en werking
- **docs/verhaal/nieuw/09-script-loopbaan-keuze.md**: scriptteksten per loopbaan
- **docs/verhaal/TTS-NIEUW-29-11-loopbaan-keuze.md**: 25 regels voor opname (ca. 60-90 sec)

### 2. Data-laag (generiek, raak geen bestaande stappen aan)
- **game/js/career_choice_data.js**: koppeltabel stap-IDs → loopbanen + momenten
  - `getMomentsForStep`, `getMomentsForCareer`, `getMoment`
  - `validateCareerMoments`: validatie (0 fouten)
- **game/js/career_choice.js**: logica wanneer tonen, keuze afhandelen
  - `shouldShowCareerChoice`: moet een keuzemoment verschijnen?
  - `handleCareerChoice`: verwerk keuze (verder/dieper/later)
  - `getLaterMoments`: haal "later beslissen"-momenten op
- **game/js/career_choice_save.js**: opslag per speler (gde-loopbaan-keuze-v1)
  - `loadCareerChoiceProfile`, `saveCareerChoiceProfile`
  - `recordChoice`, `markChainCompleted`
  - Tolerante migratie: oude saves laden zonder veld

### 3. UI
- **game/js/career_choice_ui.js**: keuzekaart in huisstijl
  - Design system: cream paper, Bebas Neue, hard shadow
  - Toetsenbord: 1/2/3 of Escape
  - Touch: directe klik op knoppen
  - Responsief: past op 390x844
  - Inject CSS met `injectCareerChoiceStyles()`
- **.scr/loopbaan-keuze/index.html**: standalone visuele test
  - Test momenten: intro (Landbouw), rang 2 (Taxi), hoofdstuk (Bus)
  - Werkt met toetsenbord en touch

### 4. Tests
- **scripts/career_choice_test.mjs**: gedragstest
  - Validatie koppeltabel
  - Queries (getMomentsForStep, etc.)
  - handleCareerChoice voor alle keuzes
  - Opslag (save/load, migratie)
  - Simulatie verhaal met keuzemomenten
  - Later beslissen
  - Speelduur berekeningen
  - **Alle tests slagen** ✅

### 5. Changelog
- **CHANGELOG.md**: Nederlandse regel voor spelers onder `[Unreleased]`

## Wat NIET is gebouwd (buiten scope of tijd)

1. **Overzicht-sectie "Loopbanen"**: alleen ontwerp, niet gebouwd
2. **Integratie met story.js**: de keuzekaart wordt nog niet getriggerd vanuit het verhaal
3. **Koppeling met u40-stappen**: andere agents werken parallel, exacte koppeling volgt later
4. **Speelduurmodel bijwerken**: het veld "loopbaan-verdieping (optioneel)" moet nog toegevoegd
5. **Controller-ondersteuning**: alleen ontwerp (D-pad + A), niet geïmplementeerd
6. **Audio opnemen**: alleen TTS-lijst geschreven, opname doet coördinator

## Wat niet is gespeeld/gezien

- **Keuzekaart in het echte spel**: alleen standalone test-pagina (browser)
- **Overzicht-sectie**: niet gebouwd
- **Integratie met verhaal**: niet getest
- **Per-speler voortgang in Samen spelen**: alleen ontwerp en logica, niet in-game getest

## Tests

**Gedragstest:** `node scripts/career_choice_test.mjs`
- 8 tests, **alle slagen** ✅
- Validatie: 0 fouten
- Simulatie: keuzemomenten verschijnen correct, keuzes worden afgehandeld
- Later beslissen: werkt correct
- Tolerante save: oude saves laden zonder veld

**Visuele test:** `.scr/loopbaan-keuze/index.html`
- Keuzekaart toont correct
- Toetsenbord (1/2/3, Escape) werkt
- Touch werkt
- Responsief: past op 390x844
- Design system: cream paper, Bebas Neue, hard shadow

## Branch en commits

**Branch:** `loopbaan-keuze-29-11`

**Commits:**
1. `f7a280a9c`: Loopbaan-keuze: ontwerp, koppeltabel, logica en opslag
2. `3ab5c7caf`: Loopbaan-keuze: UI, test en visuele demo
3. `2f59e36d5`: Loopbaan-keuze: TTS-lijst, script en documentatie

**Laatste commit:** `2f59e36d5`

## Bestanden

| Bestand | Wat | Regels |
|---|---|---|
| `docs/LOOPBAAN-KEUZE.md` | Ontwerp en werking | 191 |
| `game/js/career_choice_data.js` | Koppeltabel | 184 |
| `game/js/career_choice.js` | Logica | 142 |
| `game/js/career_choice_save.js` | Opslag | 103 |
| `game/js/career_choice_ui.js` | UI (keuzekaart) | 288 |
| `.scr/loopbaan-keuze/index.html` | Visuele test | 359 |
| `scripts/career_choice_test.mjs` | Gedragstest | 286 |
| `docs/verhaal/TTS-NIEUW-29-11-loopbaan-keuze.md` | TTS-lijst | 68 |
| `docs/verhaal/nieuw/09-script-loopbaan-keuze.md` | Script | 160 |
| `CHANGELOG.md` | Changelog-regel | 1 |

**Totaal:** ca. 1782 regels

## Volgende stappen (voor de coördinator)

1. **Integratie met story.js**: roep `shouldShowCareerChoice` aan na elke stap, toon keuzekaart met `showCareerChoiceCard`
2. **Overzicht-sectie bouwen**: nieuw tabblad in Voortgang-menu
3. **Koppeling met u40-stappen**: update `career_choice_data.js` met echte stap-IDs van andere agents
4. **Speelduurmodel bijwerken**: voeg veld "loopbaan-verdieping (optioneel)" toe aan `playtime_*.mjs`
5. **TTS opnemen**: 25 regels (ca. 60-90 sec)
6. **In-game test**: volledig verhaal doorlopen met keuzemomenten
7. **Samen spelen test**: per-speler voortgang testen

## Opmerkingen

- **Generiek ontwerp:** De koppeltabel wijst alleen stap-IDs naar loopbanen; andere agents kunnen parallel werken zonder conflicten
- **Tolerante opslag:** Oude saves laden zonder `gde-loopbaan-keuze-v1`, alles blijft werken
- **Per-speler voortgang:** Ontwerp en logica zijn klaar, integratie met het spel volgt
- **Geen bottleneck:** De data-laag is generiek en gescheiden van de stappen van andere agents

## Conclusie

Het ontwerp en de data-laag voor loopbaan-keuzemomenten zijn **compleet**. De keuzekaart is visueel getest en werkt met toetsenbord en touch. Alle gedragstests slagen. De integratie met het echte spel (story.js, Overzicht-sectie) volgt in een volgende stap door de coördinator of een andere agent.

**Het systeem is klaar om te integreren.**
