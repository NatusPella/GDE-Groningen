# Changelog-concept 0.72.0

Regels per werkstroom, nog niet in `CHANGELOG.md`. De coördinator zet ze bij de release onder `## [0.72.0]`.

## Snellere releasegate (ADR 0071)

- Releases en tooling, niet voor spelers zichtbaar: de releasegate gebruikt een groene CI-run op dezelfde commit als bewijs voor de statische fase en draait lokaal alleen de wereldtests en de audits die CI niet dekt (voorheen 54 minuten achter elkaar); de statische fase en de wereldfase draaien tegelijk, terwijl perf, beeld en de verhaaltest exclusief blijven. Nieuw is `release_gate.mjs --stage=ci` voor op `ci/integratie`: het bewijs per commit bewaren en de review van alleen die merge klaarzetten. Bewijs geldt voor precies één commit en zonder bewijs valt de gate terug op de volledige lokale suite. De verplichte AI-review op de releasecommit blijft. Zie docs/RELEASEGATE.md.

## Bezit en voetbal (v072-bezit-voetbal)

- Bezit: een pand van een medespeler krijgt in de wereld nu ook een paal met een bord "Van <naam>" in zijn kleur, net als een perceel van een medespeler (#1100).
- Samen spelen: de palen komen uit de claims van de sessie; elke speler ziet de panden van de anderen en zijn eigen panden als "Van jou". Het is per speler, niets is alleen van de host; wie wegvalt of later aansluit krijgt de panden via de bestaande overdracht bij het aansluiten, en een pand dat je zelf bezit blijft altijd "Van jou". Test: bezitmarker_test en bezitcoop_test.

## Levende stad en kwaliteitsmachine (branch v072-leven)

- Verkeer: een auto die je snijdt, tegemoet komt of rakelings passeert reageert nu bij elke ontmoeting op dezelfde manier, voor iedere speler. De opmerking in de tekstballon hoort ook een medespeler die dichtbij rijdt, ook als de speler die het spel opende ver weg is (#1315). Samen spelen: het verkeer blijft van de wereld van wie het spel opende; de reactie hangt nu af van de bestuurder en het moment, dus een hostwissel verandert niets. Het boze gebaar van de bestuurder is voor een gast nog niet te zien (de bestuurdersfiguur wordt per apparaat getekend); niet in beeld bekeken.
- Kwaliteit: een branch die iets raakt wat de speler ziet, wordt bij de merge afgekeurd zonder bewijs dat het beeld is bekeken (regel "Beelden:" in een commit, een beeld in de diff, of "Geen visuele wijzigingen:" met reden). `node scripts/ci/branch_beelden_check.mjs --from=<basis>`, test `scripts/branch_beelden_test.mjs` (#1304). Samen spelen: niet van toepassing, dit is een ontwikkelregel.

## Ontwerp en beeld (v072-ontwerp)

- Prestaties: de framebudgetten per systeem staan nu ook als leesbaar document (`docs/PERF-BUDGETS.md`), gemaakt uit dezelfde data als de waakhond, met het doel van 60 beelden per seconde naast wat nu is toegestaan. Een test faalt als document en data uit elkaar lopen. Het document zegt eerlijk dat 60 beelden per seconde nog niet is aangetoond (#1321). Samen spelen: de budgetten gelden voor iedere speler lokaal; er verandert niets in berichten of voortgang.
- Regie: de twintig belangrijkste scènes (opening, eerste missie, de begindelen van de akten, de finale) staan vast in een lijst met een beeldscène per scène voor de beeldronde. Een test bewaakt dat elke scène shots, een regienoot en geen blokkerende regievondst heeft, en dat geen scène boven de 90 seconden zonder regienoot blijft of nog langer wordt (#1325). Samen spelen: scènes zijn voor iedereen gelijk en het spel dat opende bepaalt de wereld; dit raakt geen spelgedrag. Niet in beeld bekeken en niet door de eigenaar goedgekeurd.

## S02 Techniek zonder beeld

- Opslaan: het spel kijkt nu in kleine stukjes of er iets te bewaren valt, zodat dat geen haperingen in het beeld meer geeft. Je ziet er niets van; bewaren gaat even snel en even vaak als eerst. Dit doet iedereen in zijn eigen spel, ook bij Samen spelen.
- Samen spelen: wie het wachtwoord van een sessie probeert te raden, wordt na vijf foute pogingen in een minuut dertig seconden buitengesloten, ook met het goede woord. Dit geldt voor de hele sessie en alleen de gastheer houdt het bij; er komt geen nieuw recht voor de gastheer bij.
- De vluchtboot van de museumroof krijgt na de openingsscène altijd een vrije koers, ook als je de missie net daarvoor stopt.
- Releases: de gate overslaan kan alleen nog met een vastgelegd akkoord van de eigenaar; zonder dat weigert het releasescript.
- Gezocht blijft na laden bewust op nul, en je loopbaanprofiel hoort bij jou en niet bij een opslagplek. Beide staan nu vast in de regels en in een test.
