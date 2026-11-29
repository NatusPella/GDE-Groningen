# Gewone dagen, flashbacks en stadsreacties (29-11, #1370 en #1371)

Naslag bij de verhaalbijbel `docs/verhaal/bijbel-28-11/03-wereld-en-bouwplan.md` (2.1 en fase 2). De code staat in `game/js/dayroutine.js` (zuivere data en regels), `game/js/citystate.js` (stadsreacties, thuisstanden) en `game/js/cityday.js` (de lijm met het spel); de test is `scripts/dayroutine_test.mjs`.

## Wat het is

- **Gewone dagen**: vier korte, terugkerende dagdelen met vaste uren: het ochtendritueel (Tammo en Tessa), een buurtpraatje, een klein verzoekje en de avondafsluiting. 26 fragmenten als data (`GEWONE_DAGEN`), elk met een voorwaarde `na` (het verhaal is voorbij die stap), hooguit één keer per speler en één fragment per dagdeel per dag.
- **Flashbacks**: 7 korte vertelscènes (vijf tot zeven regels) die op een verhaalmijlpaal ontgrendelen (`FLASHBACKS`), 's avonds spelen als de speler rustig is en één keer. De gespeelde komen als dagboekregel terug (`flashbackDagboek`).
- **Stadsreacties**: 13 aangekondigde veranderingen (naast de drie thuisstanden) in `VERANDERINGEN`: borden, posters, kramen, buurtfeest, een extra bus en NPC-zinnen. Eerst een aankondiging (krantje, telefoon, kaartje of bord), pas bij de volgende dagwissel of reis zichtbaar. Dressing en bevolking, nooit geometrie; nooit iets weg.

## Regels (door de test bewaakt)

- Een fragment noemt alleen namen die al zijn ingeleid (`NAME_INTRO`) en loopt niet vooruit op het verhaal (`LATE_WORDS`: bijvoorbeeld de erfenis of Jelle).
- Niet tijdens een missie, scène of ander bezig-zijn (`playerBusy`).
- Geen herhaling: `gedaan` onthoudt elk fragment.
- Saves: het optionele veld `dagen` (naast `stad`) leest tolerant; een oude save zonder veld start leeg, onbekende ids blijven staan.

## Samen spelen

Alles is per speler en lokaal. Een gewone dag, een flashback en een aankondiging spelen in het eigen spel van wie ze ziet (zijn eigen dagwissel, uur en verhaalstap); een gast draait `cityday.js` niet en ziet de wereld-dressing van wie het spel opende. Beloning en voortgang (een klein verzoekbedrag, de gespeelde fragmenten) zijn per speler en staan in de eigen save. Wie wegvalt of later aansluit verliest niets en krijgt niets dubbel, want `gedaan` en `aangekondigd` staan in de eigen save. Dekking: `scripts/dayroutine_test.mjs` en `scripts/citystate_test.mjs` (twee spelers, eigen stand).

## Wat nog niet af is

- De regels zijn ondertitel (`textOnly`) tot de stemronde: zie `docs/verhaal/TTS-NIEUW-29-11-gewone-dagen.md`.
- Het verzoekje toont plek en bedrag als kaartje; het is nog geen speelbare bijbaan met afrekening.
- Het moment 'reis' kent citystate.js al, maar er hangt nog geen reishaak aan (alleen de dagwissel voert door).
- De bouwer plaatst de dressing uit `world.stadDressing` nog niet in de stad (de data en de zichtbaarheidsregels staan klaar).
- Niet in beeld gezien en niet gespeeld in het spel: alleen in node getest.
