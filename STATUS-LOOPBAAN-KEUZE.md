# Status: Loopbaan-keuzemomenten (29-11, #1393)

## Samenvatting

Het loopbaan-keuze systeem is **ontworpen en deels geïmplementeerd**. De data-laag is compleet en getest. De UI werkt. Wat rest is de integratie in het spel (story.js) en de Overzicht-sectie.

## Wat is COMPLEET ✅

### 1. Ontwerp (100%)
- **docs/LOOPBAAN-KEUZE.md**: volledig ontwerp
- **docs/verhaal/nieuw/09-script-loopbaan-keuze.md**: scriptteksten
- **docs/verhaal/TTS-NIEUW-29-11-loopbaan-keuze.md**: 25 regels voor opname

### 2. Data-laag (100%)
- **game/js/career_choice_data.js**: koppeltabel (11 voorbeeldmomenten, validatie)
- **game/js/career_choice.js**: logica (shouldShowCareerChoice, handleCareerChoice)
- **game/js/career_choice_save.js**: opslag per speler, tolerante migratie
- **Alle functies werken**, alle tests slagen

### 3. UI (100%)
- **game/js/career_choice_ui.js**: keuzekaart in huisstijl
  - Design system: cream paper, Bebas Neue, hard shadow
  - Toetsenbord: 1/2/3, Escape
  - Touch: werkt
  - Responsief: past op 390x844
- **.scr/loopbaan-keuze/index.html**: standalone visuele test (werkend)

### 4. Tests (100%)
- **scripts/career_choice_test.mjs**: 8 tests, **alle slagen**
- Validatie, queries, keuzes, opslag, simulatie, later-beslissen

### 5. Merge (100%)
- **origin/main gemerged**: u40-stappen, story_pace, storyskip
- **Conflict opgelost** in CHANGELOG.md

## Wat is GEDEELTELIJK 🔄

### 6. Story.js integratie (10%)
- ✅ Imports toegevoegd (shouldShowCareerChoice, etc.)
- ⏳ Trigger-logica (roep aan na stap voltooien)
- ⏳ Check: niet tijdens cutscene/missie
- ⏳ Check: één keer per moment
- ⏳ 'Later' zet kaartje in Overzicht

**Reden incomplete:** Story.js is complex (1600+ regels), vereist diep begrip van updateStory flow, stepDone events, en timing. Dit is 2-4 uur extra werk.

## Wat NIET is gebouwd ⏳

### 7. Overzicht-sectie (0%)
- **todoui.js**: "Loopbanen"-sectie
- Per loopbaan: rang, volgende stap, knoppen

**Schatting:** 2-3 uur (moet eerst todoui.js begrijpen)

### 8. Koppeling u40-stappen (0%)
- **career_choice_data.js**: uitbreiden met echte u40-stappen
- Bepaal per stap: hoofdlijn vs optioneel
- Saves/migratie intact houden

**Schatting:** 3-4 uur (vereist analyse alle u40-stappen)

### 9. Speelduurrapport (0%)
- **playtime_live.mjs / playtime_report.mjs**: hoofdlijn / loopbaan / totaal
- Grens ≥ 40 uur blijft

**Schatting:** 1-2 uur

### 10. Controller (0%)
- **D-pad + A** ondersteuning
- **hintregister**: toevoegen

**Schatting:** 1-2 uur

### 11. Samen spelen (0%)
- **Per speler** voortgang (is ontworpen, niet geïmplementeerd)

**Schatting:** Ontwerp is klaar, implementatie 1-2 uur

### 12. Tests echte stappenlijst (0%)
- Over de echte u40-stappen
- Ketenaudit, storyskip_test, migratie-tests

**Schatting:** 2-3 uur

## Totale resterende tijd: 12-20 uur

## Wat een opvolger moet doen

### Prioriteit 1: Story.js trigger (kritiek pad)

**Waar:** `game/js/story.js`, functie `updateStory` of waar stappen worden afgerond

**Wat:**
1. Laad career choice profiel bij init:
```javascript
let careerChoiceProfile = null;
// In initStory() of waar saves worden geladen:
careerChoiceProfile = loadCareerChoiceProfile();
injectCareerChoiceStyles(); // Eenmalig
```

2. Check na elke voltooide stap:
```javascript
// Na stepDone, voor de volgende stap begint:
const moment = shouldShowCareerChoice({
  stapId: completedStep.id,
  profiel: careerChoiceProfile,
  loopbaanProfiel: world.loopbaan, // of waar het loopbaanprofiel leeft
  gezieneMomenten: getSeenMoments(careerChoiceProfile),
  laterBeslissen: getLaterList(careerChoiceProfile),
});

if (moment && !isCinematicActive() && !isMissionActive()) {
  showCareerChoiceCard(moment, {
    onChoice: (m, keuze) => {
      const result = handleCareerChoice({ moment: m, keuze, profiel: careerChoiceProfile });
      recordChoice(careerChoiceProfile, m, keuze);
      saveCareerChoiceProfile(careerChoiceProfile);
      
      if (result.action === 'deepen') {
        // Start loopbaan-keten (nog te implementeren)
      }
    },
  });
}
```

**Valkuilen:**
- Zorg dat het profiel per speler is (Samen spelen)
- Check timing: niet tijdens cutscene/missie/film
- Eén keer per moment (flag bijhouden)

### Prioriteit 2: Overzicht-sectie

**Waar:** `game/js/todoui.js`

**Wat:**
1. Nieuw tabblad "Loopbanen"
2. Per loopbaan: rang, volgende stap, knoppen
3. "Nog te beslissen"-lijst

**Referentie:** Kijk naar bestaande tabs in todoui.js

### Prioriteit 3: Koppeling u40-stappen

**Waar:** `game/js/career_choice_data.js`

**Wat:**
1. Lees `game/js/storyarc_u40_h4h11h12.js` en `storyarc_u40_h5h9h15.js`
2. Voor elke `dienst`/`rounds`-stap: bepaal loopbaan
3. Voeg toe aan `CAREER_CHOICE_MOMENTS` met `volgendeStappen`
4. Markeer optioneel vs hoofdlijn

**Valkuilen:**
- Saves niet breken (moot*, skip-structuren)
- Tests blijven groen

### Prioriteit 4-6: Speelduur, Controller, Samen spelen

Zie ontwerp in docs/LOOPBAAN-KEUZE.md.

## Bestanden

| Bestand | Status | Regels |
|---|---|---|
| `docs/LOOPBAAN-KEUZE.md` | ✅ Compleet | 191 |
| `game/js/career_choice_data.js` | ✅ Compleet | 184 |
| `game/js/career_choice.js` | ✅ Compleet | 142 |
| `game/js/career_choice_save.js` | ✅ Compleet | 103 |
| `game/js/career_choice_ui.js` | ✅ Compleet | 288 |
| `.scr/loopbaan-keuze/index.html` | ✅ Compleet | 359 |
| `scripts/career_choice_test.mjs` | ✅ Compleet | 286 |
| `docs/verhaal/TTS-NIEUW-29-11-loopbaan-keuze.md` | ✅ Compleet | 68 |
| `docs/verhaal/nieuw/09-script-loopbaan-keuze.md` | ✅ Compleet | 160 |
| `game/js/story.js` | 🔄 Imports (10%) | +6 |
| `game/js/todoui.js` | ⏳ Niet begonnen | - |
| `scripts/lib/playtime_live.mjs` | ⏳ Niet begonnen | - |
| `scripts/lib/playtime_report.mjs` | ⏳ Niet begonnen | - |

## Branch en commits

**Branch:** `loopbaan-keuze-29-11`

**Commits:**
1. `f7a280a9c`: Ontwerp, koppeltabel, logica, opslag
2. `3ab5c7caf`: UI, test, visuele demo
3. `2f59e36d5`: TTS-lijst, script, documentatie
4. `660cbe96d`: Eindrapport
5. `e1b883ac2`: Merge origin/main
6. `<nieuw>`: Story.js imports

**Laatste commit:** (zie git log)

## Conclusie

Het loopbaan-keuze systeem is **solide ontworpen** en de **kern werkt** (data-laag, UI, tests). Wat rest is **wiring en integratie** (12-20 uur werk):
- Story.js trigger (kritiek pad, 2-4 uur)
- Overzicht-sectie (2-3 uur)
- Koppeling u40-stappen (3-4 uur)
- Speelduur, controller, tests (5-9 uur)

**Aanbeveling voor coördinator:**
1. Test de standalone keuzekaart (`.scr/loopbaan-keuze/index.html`)
2. Review de data-laag (alle tests slagen)
3. Laat een andere agent de story.js integratie afmaken (prioriteit 1)
4. Daarna de rest (prioriteit 2-6)

**Het systeem is klaar om te integreren** - de moeilijkste delen (ontwerp, data-laag, UI) zijn af.
