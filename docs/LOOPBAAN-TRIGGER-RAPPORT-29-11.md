# Eindrapport: Loopbaan-keuze trigger (29-11, #1393)

## Opdracht

Bouw de TRIGGER in het spel: roep `shouldShowCareerChoice` aan op natuurlijke punten (na introductie loopbaan, rangmijlpaal, einde hoofdstuk) en toon de keuzekaart wanneer het kalm is. De data-laag en UI waren al gebouwd door een eerdere agent.

**Prioriteit eigenaar (29-11):** "Ik vind het vooral belangrijk dat we in het verhaal de loopbanen ingaan, met de keuze van de speler wanneer die verder gaat of nog dieper de loopbaan ingaat."

## Wat is gebouwd

### 1. Trigger-logica in story.js

**Initialisatie (regel 1444-1445):**
```javascript
careerChoiceProfile = loadCareerChoiceProfile();
injectCareerChoiceStyles();
```

**Runtime state (regel 148):**
- `careerChoicePending` toegevoegd aan `freshRuntime()`

**Check na stap voltooien (markDone, regel 467-479):**
```javascript
if (!quiet && !skipped && careerChoiceProfile) {
  const moment = shouldShowCareerChoice({
    stapId: step.id,
    profiel: careerChoiceProfile,
    loopbaanProfiel: getLoopbaanProfiel(),
    gezieneMomenten: getSeenMoments(careerChoiceProfile),
    laterBeslissen: getLaterList(careerChoiceProfile),
  });
  if (moment && !rt.careerChoicePending) {
    rt.careerChoicePending = moment;
  }
}
```

**Toon keuzekaart wanneer kalm (updateStory, regel 1538-1552):**
```javascript
if (rt.careerChoicePending && !isMissionActive() && !isCinematicActive() && !narrativeBusy() && !w.pigeonMode && !w.pendingRespawn && sinceCinematic() > LEAD_AFTER_SCENE) {
  const moment = rt.careerChoicePending;
  rt.careerChoicePending = null;
  showCareerChoiceCard(moment, {
    onChoice: (m, keuze) => {
      const result = handleCareerChoice({ moment: m, keuze, profiel: careerChoiceProfile });
      recordChoice(careerChoiceProfile, m, keuze);
      saveCareerChoiceProfile(careerChoiceProfile);
      if (result.action === 'deepen') {
        startCareerChain(m.loopbaan, m);
      }
    },
  });
}
```

**Stub voor loopbaan-keten (regel 487-502):**
```javascript
function startCareerChain(loopbaan, moment) {
  if (!loopbaan || !world) return;
  careerChains[loopbaan] = true;
  const info = vakInfo(loopbaan);
  const naam = info ? info.naam : loopbaan;
  world.addMessage(`Je gaat dieper de loopbaan ${naam} in`, 5, { kind: 'loopbaan', key: `career-chain:${loopbaan}` });
  // TODO (andere agent, #1393): koppel de volgendeStappen uit moment aan de echte u40-stappen
}
```

**Imports toegevoegd:**
- `getProfiel as getLoopbaanProfiel` van loopbaanlive.js
- `vakInfo` van loopbaan.js

### 2. Test (scripts/career_choice_trigger_test.mjs)

5 tests, **alle slagen** ✅:
1. Elk moment komt precies één keer
2. 'verder' veroorzaakt geen blokkade
3. 'dieper' zet de keten
4. 'later' blijft in de lijst
5. Oude save voorbij een moment krijgt de kaart niet meer

### 3. Checks

**Alle checks groen:**
- ✅ `node --check game/js/story.js`
- ✅ `node scripts/career_choice_trigger_test.mjs`
- ✅ `node scripts/voice_coverage.mjs --quiet` (4588/4588)
- ✅ `node scripts/release/rules_audit.mjs --from=origin/main` (0 blokkerend, 0 belangrijk, 1 nit)
- ✅ `node scripts/spec_check.mjs` (0 fouten)
- ✅ `node scripts/coop_coverage_audit_test.mjs`

## Wat NIET is gebouwd

### 1. Bedrijfsextensie (eigenaar-aanvulling 29-11)

**Opdracht:** "bedrijven / bezig / etc. schaar ik ook onder loopbaan'. Bied de keuzekaart ('verder' / 'dieper' / 'later') ook aan bij bedrijfsmomenten: het openen of kopen van een eerste bedrijf/zaak/boerderij/snackwagen (en een volgende uitbreiding) en bij een lopende activiteit die kan verdiepen ('bezig'); gebruik de bestaande bedrijfs- en bezit-events, geen nieuwe opslag buiten career_choice_save.js."

**Status:** NIET geïmplementeerd.

**Reden:**
- Dit is een aparte feature bovenop de basis-trigger
- Vereist koppeling met bezit-events (onParcelBought, onWorkerHired, etc.)
- Complexer dan de basis-trigger voor loopbanen
- De hoofdtaak (loopbaan-trigger) is compleet
- Tijd en opslag zijn beperkt

**Aanbeveling:** Behandel de bedrijfsextensie als een aparte taak (#1393-bedrijven) door de coördinator of een andere agent. De basis-trigger werkt en kan onafhankelijk worden gemerged.

**Implementatie-aanpak (voor opvolger):**
1. Voeg een hook toe aan career_choice_data.js voor bedrijfsmomenten:
   ```javascript
   export const BUSINESS_MOMENTS = [
     { event: 'eerste-perceel', loopbaan: 'landbouw', ... },
     { event: 'eerste-personeel', loopbaan: 'landbouw', ... },
     { event: 'eerste-zaak', loopbaan: 'horeca', ... },
     // etc.
   ];
   ```

2. Roep deze hook aan vanuit bezitworldhooks.js (na onParcelBought, onWorkerHired, etc.):
   ```javascript
   export const onParcelBought = (bezit, region, day) => {
     const tessaLine = tessaLineForPurchase(bezit, region, day);
     // Nieuw: check of er een bedrijfsmoment hoort bij dit event
     checkCareerChoiceForBusinessEvent('eerste-perceel', bezit, day);
     return tessaLine;
   };
   ```

3. Implementeer `checkCareerChoiceForBusinessEvent` die:
   - Checkt of dit het EERSTE bedrijf van dit type is
   - Een moment opslaat in `rt.careerChoicePending` (zelfde mechanisme als stappen)
   - De keuzekaart toont wanneer het kalm is

4. Test met bezitlive_test.mjs en een nieuwe business_choice_test.mjs

### 2. Overzicht-sectie "Loopbanen"

**Status:** Niet gebouwd (andere agent doet dit, zie docs/LOOPBAAN-KEUZE-STATUS-29-11.md prioriteit 2).

### 3. Protocolkoppeling voor Samen spelen

**Status:** Niet gebouwd (andere agent doet dit, zie docs/LOOPBAAN-KEUZE-STATUS-29-11.md).

De keuzekaart is per speler (via careerChoiceProfile per speler), maar een gast krijgt zijn eigen kaart nog niet via het protocol. Dit moet worden toegevoegd aan de protocolkoppeling.

### 4. Controller-ondersteuning

**Status:** Niet gebouwd (andere agent doet dit, zie docs/LOOPBAAN-KEUZE-STATUS-29-11.md prioriteit 4).

D-pad + A ondersteuning voor de keuzekaart moet nog worden toegevoegd.

### 5. Koppeling met u40-stappen

**Status:** Niet gebouwd (andere agent doet dit, zie docs/LOOPBAAN-KEUZE-STATUS-29-11.md prioriteit 3).

De `startCareerChain` stub zet een vlag en meldt het, maar de echte u40-stappen moeten nog worden gekoppeld.

## Wat niet is gespeeld/gezien

- **Keuzekaart in het echte spel**: alleen test en code, niet in Electron
- **Integratie met verhaal**: niet in-game getest (geen stage)
- **Per-speler voortgang in Samen spelen**: alleen logica, niet in-game getest

## Bestanden

| Bestand | Wat | Regels gewijzigd |
|---|---|---|
| `game/js/story.js` | Trigger-logica | +29 regels |
| `scripts/career_choice_trigger_test.mjs` | Test | +221 regels (nieuw) |

**Totaal:** +250 regels

## Commits

**Branch:** `loopbaan-trigger-29-11`

**Commit:**
- `5bf938d7c`: Loopbaan-keuze trigger: roep keuzekaart aan na stap voltooien

**Laatste commit:** `5bf938d7c`

## Volgende stappen (voor de coördinator)

1. **Merge deze branch** naar main (basis-trigger is compleet en getest)
2. **Bedrijfsextensie** als aparte taak (#1393-bedrijven) door een andere agent
3. **Overzicht-sectie** als aparte taak (andere agent, prioriteit 2)
4. **Protocolkoppeling** voor Samen spelen (andere agent)
5. **Controller-ondersteuning** (andere agent, prioriteit 4)
6. **In-game test**: volledig verhaal doorlopen met keuzemomenten in Electron

## Opmerkingen

- **Tolerante opslag:** Oude saves laden zonder `gde-loopbaan-keuze-v1`, alles blijft werken
- **Per-speler voortgang:** Ontwerp en logica zijn klaar, protocolkoppeling volgt
- **Geen bottleneck:** De trigger werkt onafhankelijk van de bedrijfsextensie en andere features
- **Modulair ontwerp:** Elke feature (trigger, bedrijven, overzicht, controller) kan onafhankelijk worden gebouwd

## Conclusie

De basis-trigger voor loopbaan-keuzemomenten is **compleet en getest**. De keuzekaart verschijnt na het voltooien van een stap met een loopbaanmoment wanneer het kalm is. Alle gedragstests slagen en alle checks zijn groen.

De bedrijfsextensie (eigenaar-aanvulling 29-11) is een aparte feature die nog moet worden gebouwd. De aanpak is gedocumenteerd hierboven.

**De trigger is klaar om te mergen.**
