# 0054 - Claude-API voor ontwikkelcontrole

- **Status:** besloten
- **Datum:** 2026-11-28
- **Spec:** [testing-standards.md](../testing-standards.md), [constitution.md](../constitution.md) (regel 4 en 5 in AGENTS.md)
- **Besloten door:** de eigenaar (28-11-2026)

## Context

De releasegate (ADR 0034) vraagt een AI-code-review van de diff sinds de vorige tag, en de doorspeel- en
speeltesten leveren honderden screenshots op die niemand allemaal bekijkt. Tot nu toe deden agents in een
sessie dat werk, binnen hun eigen limiet. Constitution 5 zegt dat de LiteLLM-sleutel alleen voor de TTS-scripts
is. De eigenaar heeft een eigen Claude-API-sleutel genomen (alleen voor Claude-modellen, ca. 200 dollar tegoed)
en besloot dat die mag worden gebruikt voor ontwikkel- en releasecontrole.

## Besluit

- `scripts/ai/` bevat de enige code die die sleutel gebruikt: `run.mjs` (client), `review_diff.mjs`
  (diffreview met tegenlezing, bewijs voor de releasegate) en `screenshot_scan.mjs` (vision op screenshots).
- De sleutel komt uit `ANTHROPIC_API_KEY`, `CLAUDE_API_KEY` of `ANTHROPIC_KEY` (omgeving of `.env`, zoals de
  TTS-scripts via `GDE_ENV`). Alleen regels met die namen worden gelezen. Scripts melden de NAAM, nooit de
  waarde; foutteksten gaan door een masker; de sleutel zit alleen in de `x-api-key`-header.
- Het spel zelf en de web- en desktopbouw roepen nooit Claude aan; er komt geen netwerkcode in `game/`.
- De TTS-sleutel (sinds 30-12 OpenRouter) blijft alleen voor TTS; deze scripts laden hem niet.
- Een **harde bestedingsgrens** (standaard 120 dollar, `--cap`) over het hele kostenlogboek
  `scripts/ai/ledger.json` (in `.gitignore`, alleen bedragen en tellers). Vóór elke aanroep wordt het
  worst-case bedrag (alle invoer als cache-schrijfprijs, de volledige `max_tokens`) bij de uitgave opgeteld;
  past het niet, dan wordt er niets verstuurd. Lopende batches tellen mee met hun schatting.
- Prijzen staan in `scripts/ai/pricing.mjs`, uit de officiële Anthropic-documentatie (28-11); een model zonder
  prijs wordt geweigerd. Besparing: prompt caching op de gedeelde projectregels, de Batch API (50%), en een
  droge run (`--dry`) die tokens en kosten toont zonder aanroep.
- Antwoorden worden niet bewaard buiten het rapport dat een mens leest; er gaan geen persoonsgegevens in een
  prompt (alleen diff, projectregels en screenshots van het spel zelf).
- De uitkomst is een hulpmiddel: een mens beslist. Bevindingen krijgen een tweede pas die ze probeert te
  weerleggen; een niet-compleet rapport schrijft geen gate-bewijs.

## Afgewezen

- **Claude aanroepen vanuit het spel** (dialogen, NPC's): in strijd met constitution 4 (niets naar externe
  diensten) en met de eigenaar; de tekst en stemmen blijven vast en gecontroleerd.
- **De TTS-gatewaysleutel (LiteLLM) hergebruiken**: een andere sleutel met een ander doel en andere
  afspraken; vermengen maakt het bedrag en de herkomst onduidelijk.
- **Antwoorden of prompts opslaan in een logboek**: kost niets extra's aan inzicht (de kosten volstaan) en
  zou diffs en schermafbeeldingen verspreiden; het rapport is het enige dat blijft.
- **Alleen agents in een sessie laten reviewen**: schaalt niet mee met de diff van een release en hangt aan de
  limiet van de sessie; de API geeft een vaste prijs per diff.
- **Geen grens, alleen op het tegoed vertrouwen**: een lus of een verkeerde `--model` kan het tegoed in één
  run opmaken.

## Gevolgen

- Constitution 5 in AGENTS.md krijgt één zin over deze uitzondering.
- Een release kan de AI-code-review (ADR 0034) uit `scripts/ai/review_diff.mjs` laten komen; de rapporten
  voldoen aan `scripts/release/findings.mjs` en gaan naar `<gate-run>/reviews/`.
- De coördinator draait de scripts; agents doen dat niet zonder opdracht. Gebruik: [scripts/ai/README.md](../../../scripts/ai/README.md).
