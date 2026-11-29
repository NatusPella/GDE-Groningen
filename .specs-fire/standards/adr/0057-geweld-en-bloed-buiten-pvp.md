# 0057 - Geweld en bloed buiten PvP, achter een schakelaar

- **Status:** besloten (eigenaar, 29-11-2026)
- **Datum:** 2026-11-29
- **Spec:** `.specs-fire/standards/mechanica.md`, `AGENTS.md` constitution 6
- **Verwant:** #60 (leeftijdsclassificatie), #454 (PvP)

## Context

Constitution 6 liet bloed en gore alleen toe in PvP. De eigenaar besloot op 29-11 zelf: "Geweld en bloed mogen wel!". Mensen die door een voertuig worden geraakt moeten ragdollen en, naar snelheid en kracht, bloed en uit elkaar spattende lichamen tonen. De code (gore3d.js, instelling `gore`) bestond al, maar de regel liep achter.

## Besluit

1. Buiten PvP mogen bloed, geweld en uit elkaar spattende NPC's getoond worden, alleen voor verzonnen NPC's.
2. Instelling "Geweld en bloed tonen" (sleutel `gore`), standaard aan. Uit: dezelfde ragdoll met stof, sterretjes en rondvliegende hoedjes en schoenen, zonder bloed of lichaamsdelen.
3. Grenzen: nooit een echte persoon, slachtoffer of naam; geen kinderen (`isMinorPed` in vehiclehit.js sluit ze uit van gore); geen blijvend verlies (NPC's verdwijnen of staan op, bloed ruimt na hoogstens 30 s op); bestaande wanted- en politieregels gelden; het spel blijft 18+ (#60).
4. Per snelheid (vehiclehit.js): vanaf 4 m/s een stoot (ragdoll, geen bloed), vanaf 7 m/s een wegslinger (hoge lancering, bloedspatten), vanaf 12,5 m/s een harde klap (lichaam springt uiteen, bloed op weg en voertuig).
5. Samen spelen: de NPC-toestand is wereldtoestand van de host; het effect wordt lokaal getekend volgens de eigen instelling. Geen nieuw netwerkbericht.

## Afgewezen

- **Geen gore:** botst met het besluit van de eigenaar.
- **Gore alleen in PvP:** de oude regel; de eigenaar wil het ook tegen NPC's.
- **Altijd aan zonder schakelaar:** niet geschikt voor streams en screenshots, en een speler moet het kunnen uitzetten.

## Gevolgen

Tests bewaken de grenzen (`vehiclehit_test.mjs`). Oude spec- en doc-regels "geen bloed buiten PvP" zijn bijgewerkt. Werk aan PvP-bloed (#454) blijft ongewijzigd.
