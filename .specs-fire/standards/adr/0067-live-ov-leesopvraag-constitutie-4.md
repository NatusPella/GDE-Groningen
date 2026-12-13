# 0067 - Live treinen en bussen: een openbare leesopvraag, met uitzetter en terugval (constitutie 4)

- **Status:** besloten
- **Datum:** 2026-12-13
- **Spec:** constitutie 4 (`AGENTS.md`, besluit eigenaar 24-10 en 13-12); `.specs-fire/standards/constitution.md`; uitvoering van de
  bussen in ADR [0063](0063-live-bussen-host-haalt-op.md); treinen in #1085, bussen in #922 en #1493

## Context

Constitutie 4 verbiedt dat het spel iets naar externe diensten stuurt. De eigenaar gaf op 24-10 al een uitzondering voor het OPHALEN van
openbare gegevens (de live buslocaties van #395). Voor de live treinen (#1085: echte dienstregeling, vertragingen en uitval op de
vertrekborden) en de live bussen (#922, #1493) was een ruimere formulering nodig, zodat niet elke bron opnieuw een besluit vraagt.
De eigenaar besliste op 13-12: live treinen en bussen als leesopvraag, met een uitzetter, en de constitutie uitbreiden.

## Besluit

- Het spel mag openbare reisinformatie OPHALEN (live treinen en bussen: posities, vertragingen, uitval, de dienstregeling van vandaag).
  Alleen een gewone leesopvraag: geen account of sleutel van de speler, geen spelergegevens, geen kenmerk van de speler in de opvraag.
- In Instellingen staat een uitzetter voor live OV. Uit betekent: geen enkele opvraag.
- Terugval: is de bron niet bereikbaar (fout, time-out, leeg, geblokkeerd, geweigerd) dan rijdt alles de eigen dienstregeling van het
  spel, zonder melding aan de speler en zonder dat iets uit beeld verdwijnt of springt.
- Samen spelen: één speler per sessie vraagt op (nu de host), overdraagbaar bij een hostwissel (ADR 0063; uitvoering en geen hostrecht, ADR
  [0069](0069-geen-hostrechten-behalve-kicken.md)); de uitkomst gaat met de snapshot of het EXTRA-bericht naar de gasten. De anderen
  benaderen de bron niet.
- Een bron mag alleen via de uitvoering in de repo (het main-proces van Electron of een gewone leesopvraag in de webversie). Een
  nieuwe bron noemt de uitvoerder in het issue en volgt deze regels; zoals bij elke bron: zonder IP-adressen of gegevens van de speler op te slaan.
- Wat een speler te zien krijgt (lijnnummers, bestemmingen, plaatsnamen van haltes) blijft data van de bron, geen merk. Namen van
  vervoerders komen niet in beeld (constitutie 2).

## Afgewezen

- **Elke speler vraagt zelf op:** verschillende bussen en treinen per speler, en het verdubbelt de opvragen (zie 0063).
- **Alleen een opgenomen dienstregeling meeleveren:** geeft geen vertraging of uitval; de dienstregeling verandert elke week.
- **Een eigen server van de eigenaar als tussenstation:** kosten en beheer, en nog steeds een externe dienst.
- **Geen terugval, de bron gelden:** een spel dat zonder internet leeg is, is stuk; de eigen dienstregeling blijft de basis.

## Gevolgen

- AGENTS.md (constitutie 4) en `.specs-fire/standards/constitution.md` noemen live treinen en bussen als toegestane leesopvraag.
- Elke nieuwe opvraag krijgt een test met een opgenomen antwoord (`scripts/fixtures/`) en een test voor de uitzetter en de terugval.
