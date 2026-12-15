# Changelog-concept 0.72.0

Regels per werkstroom, nog niet in `CHANGELOG.md`. De coördinator zet ze bij de release onder `## [0.72.0]`.

## Snellere releasegate (ADR 0071)

- Releases en tooling, niet voor spelers zichtbaar: de releasegate gebruikt een groene CI-run op dezelfde commit als bewijs voor de statische fase en draait lokaal alleen de wereldtests en de audits die CI niet dekt (voorheen 54 minuten achter elkaar); de statische fase en de wereldfase draaien tegelijk, terwijl perf, beeld en de verhaaltest exclusief blijven. Nieuw is `release_gate.mjs --stage=ci` voor op `ci/integratie`: het bewijs per commit bewaren en de review van alleen die merge klaarzetten. Bewijs geldt voor precies één commit en zonder bewijs valt de gate terug op de volledige lokale suite. De verplichte AI-review op de releasecommit blijft. Zie docs/RELEASEGATE.md.
