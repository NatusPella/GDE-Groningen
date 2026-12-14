# Changelog 0.72.0, concept

Regels voor de `[Unreleased]`-sectie van 0.72.0, per werkstroom onder een eigen kopje. De coördinator zet ze bij het maken van de release over naar `CHANGELOG.md`.

## Ontwerp en beeld (v072-ontwerp)

- Prestaties: de framebudgetten per systeem staan nu ook als leesbaar document (`docs/PERF-BUDGETS.md`), gemaakt uit dezelfde data als de waakhond, met het doel van 60 beelden per seconde naast wat nu is toegestaan. Een test faalt als document en data uit elkaar lopen. Het document zegt eerlijk dat 60 beelden per seconde nog niet is aangetoond (#1321). Samen spelen: de budgetten gelden voor iedere speler lokaal; er verandert niets in berichten of voortgang.
- Regie: de twintig belangrijkste scènes (opening, eerste missie, de begindelen van de akten, de finale) staan vast in een lijst met een beeldscène per scène voor de beeldronde. Een test bewaakt dat elke scène shots, een regienoot en geen blokkerende regievondst heeft, en dat geen scène boven de 90 seconden zonder regienoot blijft of nog langer wordt (#1325). Samen spelen: scènes zijn voor iedereen gelijk en het spel dat opende bepaalt de wereld; dit raakt geen spelgedrag. Niet in beeld bekeken en niet door de eigenaar goedgekeurd.
