# 0068 - Inbreken in woningen: getoond geweld tegen een wakkere bewoner

- **Status:** besloten (eigenaar, 13-12-2026)
- **Datum:** 2026-12-13
- **Spec:** `AGENTS.md` constitution 6, `.specs-fire/standards/constitution.md`, `.specs-fire/standards/mechanica.md`; uitvoering in `game/js/inbraakregels.js` (puur) en `game/js/inbraak.js`; test `scripts/inbraak_test.mjs`; uitleg in `docs/INBREKEN.md`
- **Verwant:** ADR 0069 (geen hostrechten), ADR 0057 (geweld en bloed buiten PvP), ADR 0065 (fietser met letsel naar snelheid), #1401, #60 (18+)

## Context

#1401 (wens eigenaar 28-11): inbreken in woningen, als satire en zonder getoond geweld. Constitution 6 sloot getoond geweld buiten PvP uit, behalve de uitzonderingen van ADR 0057 en 0065. Op 13-12 besloot de eigenaar: sluipen, de deur eerst openmaken (schoppen, schieten of lockpicken; nu loop je zo naar binnen), en een wakkere bewoner mag je neerschieten of slaan, met getoond geweld. Slaat of schiet je hem niet neer, dan belt hij de politie met een hoog gezocht-niveau.

## Besluit

1. Een woning van een ander die op slot zit, is te openen met een schop (F, kans loopt op, lawaai), een schot op het slot (met een vuurwapen in de hand, luid) of lockpicken (E, een timingspel, stil). Een woning die de speler bezit of huurt blijft altijd open en kan nooit worden beroofd.
2. De bewoner is deterministisch uit het pandzaad: of hij thuis is (vaker 's nachts), of hij slaapt, en een kleine buit (3 tot 5 stukken, samen ruim onder de 500 euro). Een echte voetganger, dus te slaan en neer te schieten.
3. Getoond geweld tegen de wakkere bewoner is toegestaan, met dezelfde grenzen als ADR 0057: alleen verzonnen volwassen NPC's (een bewoner is nooit een kind), nooit een echte persoon of naam, met de uitzetter "Geweld en bloed tonen", het spel blijft 18+, geen blijvend verlies (NPC en bloed ruimen op). Een bewoner die neerligt belt niet meer.
4. Ziet een wakkere bewoner je (binnen 11 m, vrije lijn) en grijp je niet in, dan belt hij na ruim een seconde en na vier seconden is de politie gebeld: gezocht-niveau 3 (hoog) en de kaart zegt waarom. Schoppen en schieten maken lawaai: de bewoner wordt eerder wakker, buren horen het soms (overlast bij de politie, een ster alleen met een getuige in de buurt). Sluipen (Control) en een dietrich zijn stil.
5. Berovingen van de speler blijven zoals ze waren: een deel van het geld, zonder getoond geweld. Dit besluit betreft alleen de speler als inbreker.
6. Samen spelen (ADR 0069, geen hostrechten): elke speler kan inbreken, host en gast; het slot en de bewoner zijn gedeelde wereldtoestand (een gast meldt het met het event inbraak, de uitvoering loopt via de host, de stand gaat als MISC_INBRAAK in het EXTRA-bericht naar iedereen) en twee spelers mogen in dezelfde woning zijn. Het gezocht-niveau is per speler: alleen wie inbrak krijgt de politie. De buit en de voortgang zijn van de speler zelf (#429).

## Afgewezen

- **Geen getoond geweld tegen de bewoner (alleen schrikken):** botst met het besluit van de eigenaar en maakt "neerslaan om niet gebeld te worden" betekenisloos.
- **Altijd en overal getoond geweld tegen elke bewoner, ook een slapende zonder reden:** de regel is bewust gekoppeld aan de inbraak; een willekeurige NPC aanvallen valt onder ADR 0057 en het gewone wanted-systeem.
- **Een inbraak zonder bewoner die kan bellen:** haalt de spanning weg; de politie moet een prijs hebben (hoog gezocht-niveau).
- **Buit van echte merken of van een echte persoon:** constitution 2; de buit is generiek (een spaarpot, een horloge).

## Gevolgen

`AGENTS.md` constitution 6 en `constitution.md` noemen de inbraak. Een nieuwe vorm van getoond geweld krijgt eerst een ADR of een regel hier. Een gast inbreken laten doen vraagt een eigen besluit over het gezocht-niveau per speler (`coopgezocht.js`).