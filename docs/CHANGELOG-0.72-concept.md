# Changelog 0.72.0 (concept)

Regels die bij de release onder `[Unreleased]` in `CHANGELOG.md` komen. Elke regel is Nederlands, met de Samen-spelen-regel erbij.

## Sport, water en lucht (branch v072-s06-sport)

- Voetbal: de scheidsrechter geeft voordeel (#1688). Wordt de dribbelaar in de aanvalshelft neergehaald terwijl zijn team de bal houdt, dan klinkt er geen fluit en loopt de wedstrijd door; na twee seconden is het voordeel gespeeld, verliest zijn team de bal eerder, dan volgt de overtreding alsnog met een vrije bal op de plek waar hij viel. Een kaart, een strafschop of een blessure wordt altijd direct gefloten, en in de eigen helft ook. Samen spelen: de regel zit in de wedstrijd zelf en komt via de gewone gebeurtenissen bij iedereen in beeld, zonder nieuwe invoer; wie het spel opende heeft er geen voorrang in. Test: `scripts/voetbalvoordeel_test.mjs`.
- Duiken: onder water staat een ademmeter met de resterende seconden en de diepte in het kaartje onderin (#1689). De meter kleurt niet alleen maar zegt het ook in woorden (adem ruim, adem raakt op, adem bijna op) en verdwijnt aan de oppervlakte. Samen spelen: de adem is van jezelf; een medespeler ziet jouw meter niet en jij de zijne niet. Test: `scripts/duikstatus_test.mjs`.
- Zeilen: het zeil klappert hoorbaar zodra je te dicht tegen de wind in stuurt of de schoot te los laat staan, en het is stil als de schoot goed staat (#1636). Samen spelen: het geluid hoort bij de boot en klinkt bij iedereen in de buurt van die boot; de boot blijft van degene die erin zit. Test: `scripts/zeilbeeld_test.mjs`.
