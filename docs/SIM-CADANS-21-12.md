# Simulatiecadans per systeem (21-12)

Spec: [mechanica.md](../.specs-fire/standards/mechanica.md) (prestaties), besluit [ADR 0095](../.specs-fire/standards/adr/0095-stabiel-60-fps-doel.md). Issue #1760, stap 2 van de volgorde van #1758.

## Wat er is

`game/js/simcadence.js` (puur, getest met `scripts/sim_cadans_test.mjs`):

- `createStepClock`: zet beeldtijd om in hele stappen van 1/60 s, met een maximum per beeld (5). Wat daarboven ligt valt weg: geen inhaalslag, dus geen spiraal.
- `createCadence(SIM_RATES)`: een trage systeem draait op elke N-de stap, met een eigen fase (gulden-snede-spreiding), zodat ze niet op hetzelfde beeld vallen. Het systeem krijgt de speeltijd sinds zijn vorige run, dus timers houden hetzelfde totaal.
- `?perfoff=cadans` zet alles terug op elk beeld met de beelddt (A/B zonder code te wijzigen).
- Pauze: `updateGameplay` draait niet, dus niets loopt in. Na een beeld van meer dan 250 ms (tabwissel, laden) reset de cadans. Een gast tikt niet mee: `updateGameplay` keert voor hem eerder terug en `runLoop('gameplay','guest')` blijft per beeld.

## Inventaris van `updateGameplay` en de keuze

Alles draaide op de beelddt (max 0,05 s), dus bij 144 Hz 144 keer per seconde. Nu:

| Systeem | Was | Nu |
| --- | --- | --- |
| updateWeather | elk beeld | 30 Hz |
| updateGoal, updateOnboarding | elk beeld | 15 Hz |
| updateWorldEvents, updateClearZones, updateEvenementen, updateFlavour, updateStationLife, updateParcelAmbience, updateLivingWorld | elk beeld | 10 Hz |
| updateSikkomFeed, updatePhoneFeed, updateCalendar, updateCityDay, updateRegioLeven, updateAchievementTracker, boerderijTijd | elk beeld | 5 Hz |
| speler, voertuigen, voetgangers, dieren, gevecht, politie, missies, verhaal, dag en nacht, audio, HUD, 3D | elk beeld | ongewijzigd |
| updateMuggings, updateWerf, updateStreetEvents, updateVignetten, updateParkeergarages | elk beeld | ongewijzigd: bewegen zichtbaar een figuur of voertuig |

Een systeem komt alleen in de tabel als het geen invoer leest, geen eigen dt-klem heeft en niets verplaatst dat de camera of het beeld volgt (gecontroleerd met grep, niet met een meting).

## Wat bewust niet is gedaan

- **Geen vaste stap voor de kern** (speler, verkeer, voetgangers). Die lezen invoerrandjes (`wasPressed`, muisbeweging) die `input.endFrame` per beeld wist; een beeld zonder stap of met twee stappen laat een toets verloren gaan of dubbel tellen. Zonder interpolatie van voertuigen en figuren haperen 30 Hz-voertuigen ook zichtbaar. De klok levert al `alpha` voor een volgende ronde.
- Verkeer-AI, voetgangers en dieren op afstand lopen al via simlagen en simload; verder omlaag vraagt interpolatie.
- HUD en kaart hebben al eigen cadans.

## Gemeten

Niets in het spel gemeten (geen Electron-runs). De winst is een schatting: de gekozen systemen zijn goedkoop (samen waarschijnlijk 0,3 tot 1 ms per beeld); het nut zit vooral in een kleinere staart en minder werk op schermen boven 60 Hz.
