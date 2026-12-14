# Changelog 0.72.0 (concept)

Regels die bij de release onder `[Unreleased]` in `CHANGELOG.md` komen. Elke regel is Nederlands, met de Samen-spelen-regel erbij.

## Levende stad en kwaliteitsmachine (branch v072-leven)

- Verkeer: een auto die je snijdt, tegemoet komt of rakelings passeert reageert nu bij elke ontmoeting op dezelfde manier, voor iedere speler. De opmerking in de tekstballon hoort ook een medespeler die dichtbij rijdt, ook als de speler die het spel opende ver weg is (#1315). Samen spelen: het verkeer blijft van de wereld van wie het spel opende; de reactie hangt nu af van de bestuurder en het moment, dus een hostwissel verandert niets. Het boze gebaar van de bestuurder is voor een gast nog niet te zien (de bestuurdersfiguur wordt per apparaat getekend); niet in beeld bekeken.
- Kwaliteit: een branch die iets raakt wat de speler ziet, wordt bij de merge afgekeurd zonder bewijs dat het beeld is bekeken (regel "Beelden:" in een commit, een beeld in de diff, of "Geen visuele wijzigingen:" met reden). `node scripts/ci/branch_beelden_check.mjs --from=<basis>`, test `scripts/branch_beelden_test.mjs` (#1304). Samen spelen: niet van toepassing, dit is een ontwikkelregel.
