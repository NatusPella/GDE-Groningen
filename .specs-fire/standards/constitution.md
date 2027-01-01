# Constitutie (FIRE)

> **Dit bestand is een verwijzing, geen tweede bron.**
> De bindende afspraken staan in [AGENTS.md](../../AGENTS.md) (de constitution,
> de werkwijze, testen en code) en in [CONTRIBUTING.md](../../CONTRIBUTING.md).
> Bij twijfel of tegenspraak wint AGENTS.md altijd.

## Wat hier geldt, in het kort

- **Nederlands** is de taal van alles wat een speler ziet of hoort. Code,
  commentaar is Engels; proza (docs, specs, ADR's, changelog, issues, commits) is Nederlands (AGENTS.md).
- **Geen echte merken, bedrijven of personen**; verzonnen namen voor parodieën.
  Echte straten en openbare gebouwen mogen als decor.
- **Satire, geen leed** (constitution 6): berovingen kosten een deel van je geld, zonder getoond geweld. Getoond geweld bestaat alleen in vier gevallen, altijd zonder echte persoon of echt slachtoffer: (a) PvP bij Samen spelen, met bloed en gore, zonder blijvend verlies; (b) buiten PvP voor verzonnen NPC's, achter de instelling "Geweld en bloed tonen", nooit bij kinderen en zonder blijvend verlies (ADR 0057); (c) een fietser die van zijn fiets valt of geslagen wordt, met letsel naar snelheid (ADR 0065); (d) inbreken, met getoond geweld tegen een wakkere bewoner (ADR 0068).
- **Altijd zomer.** Geen winter, sneeuw of natuurijs.
- **Geheimen blijven geheim**: nooit `.env` lezen, printen of committen.
- **Geen persoonsgegevens** in de repo, speltekst of tests; niets naar externe diensten behalve de uitzonderingen 4a tot en met 4k in AGENTS.md: de verbinding van Samen spelen (STUN, brokers), de openbare sessielijst, de twee anonieme tellers, de melding van een nieuwe versie (met de launcher en de Android-knop die een versie ophalen na een klik, ADR 0115), het OPHALEN van openbare gegevens en de ontwikkel-uitzonderingen (geluiden, iconen, 3D-modellen en animatiesets, en bij het BOUWEN van de wereld de kaartgegevens van PDOK, Kadaster en RCE, ADR 0070). Het OPHALEN van openbare gegevens (live bussen en treinen, besluit eigenaar 24-10 en 13-12, ADR 0067) mag alleen als gewone leesopvraag zonder spelergegevens, met een uitzetter in Instellingen en een terugval op de eigen dienstregeling.
- **Geen hostrechten** (constitution 10, ADR 0069): in Samen spelen kan niets alleen de host, ook kicken niet: dat is een stemming van de andere spelers (de gekickte stemt niet mee; cooldown op voorstellen en een tijdelijk sessieverbod). Op een dedicated server houdt de beheerder een uitweg buiten het spel; een uitvoeringsrol (de wereld draaien, live OV ophalen) is geen recht en gaat bij een hostwissel vanzelf over.
- **Saves blijven werken.** Wie de vorm van een save wijzigt, voegt een migratie
  toe in `game/js/savemigrate.js` plus een fixture in `scripts/fixtures/saves/`.
- **Opslagsleutels** heten `gde-*` en staan in `game/js/storagekeys.js`.
- **Git**: agents committen in hun eigen worktree en branch, in kleine commits,
  en pushen, mergen, taggen of releasen nooit. Dat doet de coördinator.
- **Eén bron voor de roadmap**: GitHub-issues. Geen roadmap-markdown in git.

## Git-workflow in dit project

- **Commitstijl**: `<onderwerp>: <wat en waarom>` in het Nederlands, met
  `Refs #n` of `Closes #n` naar het issue. Geen conventional-commit-prefixen.
- **Branch**: per agent een eigen worktree en branch; de coördinator merget na
  de tests. `main` is altijd releasebaar.
- **Review**: geen verplichte pull-request-review (hobbyproject, één eigenaar).
  De reviewersrol is een `reviewer`-subagent op de diff, geen goedkeuringsproces.
