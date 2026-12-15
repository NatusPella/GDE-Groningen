# Changelog-concept 0.72.0

Regels per werkstroom, nog niet in `CHANGELOG.md`. De coördinator zet ze bij de release onder `## [0.72.0]`.

## Snellere releasegate (ADR 0071)

- Releases en tooling, niet voor spelers zichtbaar: de releasegate gebruikt een groene CI-run op dezelfde commit als bewijs voor de statische fase en draait lokaal alleen de wereldtests en de audits die CI niet dekt (voorheen 54 minuten achter elkaar); de statische fase en de wereldfase draaien tegelijk, terwijl perf, beeld en de verhaaltest exclusief blijven. Nieuw is `release_gate.mjs --stage=ci` voor op `ci/integratie`: het bewijs per commit bewaren en de review van alleen die merge klaarzetten. Bewijs geldt voor precies één commit en zonder bewijs valt de gate terug op de volledige lokale suite. De verplichte AI-review op de releasecommit blijft. Zie docs/RELEASEGATE.md.

## Bezit en voetbal (v072-bezit-voetbal)

- Bezit: een pand van een medespeler krijgt in de wereld nu ook een paal met een bord "Van <naam>" in zijn kleur, net als een perceel van een medespeler (#1100).
- Samen spelen: de palen komen uit de claims van de sessie; elke speler ziet de panden van de anderen en zijn eigen panden als "Van jou". Het is per speler, niets is alleen van de host; wie wegvalt of later aansluit krijgt de panden via de bestaande overdracht bij het aansluiten, en een pand dat je zelf bezit blijft altijd "Van jou". Test: bezitmarker_test en bezitcoop_test.
