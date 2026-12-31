# 0128 - De missies staan weer in de canonvolgorde

- **Status:** besloten
- **Datum:** 2026-12-31
- **Spec:** [verhaal.md](../verhaal.md); de tabel in `docs/verhaal/nieuw/00-OVERZICHT.md`

## Besluit

De speelvolgorde volgt weer M01 tot en met M26 (eigenaar, 31-12). De kraak (M06) komt direct na M05, in akte 1; het vet, de soep (M07, M08) en de inschrijving komen daarna; M11 staat vóór M12 en M15 vóór M16. De eierbalwedstrijd (`d11x-lijn` tot en met `h11y-vergunning`) komt na M17. De vijf stappen die daardoor dubbel waren, zijn geschrapt: `h11y-plan`, `d11x-eieren`, `h11y-meel`, `h11y-zout` en `h11y-mosterd` (M07 tot en met M11 halen die ingrediënten al).

Beppe's afscheid (`h16-oudwoude`) blijft laat: na de wedstrijd, omdat zij daarin nog leeft. Dat wijkt af van de canon van 11-12 ("direct na M06").

## Waarom

In de volgorde van 0.75 kwam de kraak pas na uren zijverhaal, terwijl personages de gestolen bal, het vet en het recept al veel eerder noemden, en werden vrienden een tweede keer voorgesteld met een tweede boodschappenlijst.

## Saves

Saves houden per speler de namen van voltooide stappen bij, geen volgnummers. Wat klaar is blijft klaar, een geschrapte naam wordt genegeerd, en een lopende missie die niet meer aan de beurt is begint niet half. Een speler halverwege gaat verder bij de eerste stap in de nieuwe volgorde die hij nog niet deed. Geen migratie. In Samen spelen geldt dit per speler. Test: `ASaveFrom075LosesNothingRepeatsNothingAndNeverSticks` en `TwoPlayersFromOneOldSaveEachGoOnFromTheirOwnPoint`.

## Afgewezen

- **De late kraak houden en de teksten aanpassen.** Vraagt nieuwe opnames en lost de dubbele boodschappen niet op.
- **`h16-oudwoude` direct na M06 zetten.** Beppe spreekt daarna nog in latere stappen.
- **De dubbele stappen ombouwen tot iets nieuws.** Nieuwe scènes en nieuwe stemmen; kan later als eigen wens.
