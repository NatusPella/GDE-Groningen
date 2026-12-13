# 0065 - Een fietser omver duwen of slaan: ragdoll met letsel naar snelheid

- **Status:** besloten (eigenaar, 13-12-2026)
- **Datum:** 2026-12-13
- **Spec:** `AGENTS.md` constitution 6, `.specs-fire/standards/mechanica.md`; uitvoering in `game/js/bikerider.js` (`riderInjury`) en `game/js/pedestrians.js` (`throwRider`); test `scripts/bikerider_test.mjs`
- **Verwant:** ADR 0057 (geweld en bloed buiten PvP), #944, #60 (18+)

## Context

#944: je kunt iemand van de fiets slaan (de worp bestond al, zonder bloed en met vaste schade). De eigenaar besloot op 13-12 dat een fietser die omver gaat een ragdoll krijgt met bloed en letsel naar snelheid, zoals in GTA. ADR 0057 staat bloed buiten PvP al toe voor verzonnen NPC's achter een schakelaar, maar noemde alleen aanrijdingen door een voertuig.

## Besluit

1. De regel van ADR 0057 geldt ook voor een fietser die de speler van de fiets slaat, duwt of aanrijdt.
2. Het letsel volgt de snelheid (fiets plus kracht van de klap): schram (< 4 m/s, geen bloed), letsel (4 tot 7, bloedplas, ligt langer, wankelt na het opstaan), zwaar (7 tot 12,5, bloedspatten en grote plas, net in leven) en dood (vanaf 12,5, bloedt uit, het lichaam blijft heel). Dezelfde drempels als `vehiclehit.js`.
3. Dezelfde grenzen als 0057: alleen verzonnen NPC's, nooit kinderen (`isMinorPed`), uit te zetten met "Geweld en bloed tonen" (dan blijft de ragdoll over), geen blijvend verlies (bloed ruimt op), het spel blijft 18+, wanted- en politieregels gelden.
4. Samen spelen: de val is wereldtoestand van de host, het bloed wordt lokaal getekend volgens de eigen instelling. Geen nieuw bericht.

## Afgewezen

- **Een vaste, milde val zonder bloed:** botst met het besluit van de eigenaar en met hoe de rest van het spel een aanrijding toont.
- **Uiteenspatten bij een val van de fiets:** te veel voor een val; het lichaam blijft heel, gibs blijven voor aanrijdingen op hoge snelheid.
- **Letsel op een vaste waarde per wapen:** een klap op een stilstaande fiets is geen klap op een fiets van 30 km/u; de snelheid telt.

## Gevolgen

`AGENTS.md` en `constitution.md` noemen de fietser. Een nieuwe vorm van getoond geweld tegen NPC's krijgt eerst een ADR of een regel hier.
