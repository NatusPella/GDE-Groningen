# 0058 - Nieuwe versie melden via één JSON-bestand op GitHub

- **Status:** besloten
- **Datum:** 2026-12-01
- **Spec:** `.specs-fire/standards/publicatie.md`; constitution 4 in [AGENTS.md](../../../AGENTS.md); uitvoering in `game/js/updatecheck.js`, `desktop/updatecheck.cjs` en `scripts/update_manifest.mjs`

## Context

De eigenaar wil dat een geïnstalleerde build kan zien dat er een nieuwere versie is en de speler een link geeft om hem te downloaden
(verzoek eigenaar, 01-12). Releases zijn pre-releases, dus de GitHub-API-route `releases/latest` geeft ze niet terug. Constitution 4 staat
alleen goedgekeurde, openbare leesopvragen toe; dit is er één, op verzoek van de eigenaar.

## Besluit

- Een bestand `update/latest.json` op `main` (`schema`, `versie`, `tag`, `datum`, `voorlopig`, `pagina`, `downloads` per platform). Het spel haalt
  `https://raw.githubusercontent.com/NatusPella/GDE-Groningen/main/update/latest.json` op: alleen GET, zonder cookies, referrer of gegevens van
  de speler (ook de eigen versie gaat niet mee), met time-out (8 s), een maximum van 16 kB en in Electron zonder omleiding.
- Eén keer per start, alleen in de desktop-app en de Android-app (de webversie is altijd de nieuwste), niet in de testruns en niet in een
  ontwikkelbouw (versie `dev`). Een uitzetter in Instellingen, Spel, Privacy (`updateControle`, standaard aan).
- Het bestand wordt door `release.sh` gemaakt uit de bijlagen die echt op de release staan (`scripts/update_manifest.mjs`), en door
  `release_builds.mjs` bijgewerkt als de macOS-, Linux- en Android-builds erbij komen. Een link naar een ontbrekend bestand kan zo niet ontstaan;
  zonder eigen bestand opent de knop de releasepagina.
- Het spel gebruikt alleen links die beginnen met `https://github.com/NatusPella/GDE-Groningen/releases/`; al het andere uit het bestand valt weg.
- De speler krijgt één melding per versie (na twee minuten spelen) en een knop onder Over. De speler klikt zelf; het spel downloadt of installeert niets.

## Afgewezen

- **GitHub-API (`/releases/latest`):** negeert pre-releases en heeft een lage limiet zonder token.
- **Zelf installeren of stil bijwerken:** de builds zijn niet ondertekend en de eigenaar wil geen stille installatie.
- **De eigen versie meesturen:** niet nodig; het spel vergelijkt zelf, zodat de bron niets over de speler leert.
- **Alleen de releasepagina:** werkt, maar een rechtstreeks bestand per platform is vriendelijker; de pagina blijft de terugval.

## Godot-port

- Uitvoering in de Godot-port: `godot/src/Gde.Net/Release/ReleaseNotice.cs` en `godot/src/Gde.Game/Release/ReleaseNode.cs`; alleen in een geëxporteerde build met een VERSION-bestand, anders is er geen bron. Test: `ReleaseTests`.
