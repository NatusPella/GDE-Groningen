# scripts/ai: Claude-API voor ontwikkelcontrole

Besluit en afgewezen alternatieven: [ADR 0054](../../.specs-fire/standards/adr/0054-claude-api-voor-ontwikkelcontrole.md).
Het spel roept nooit Claude aan; alleen deze scripts, gedraaid door de eigenaar of de coördinator, met de
eigen Claude-sleutel van de eigenaar.

## Sleutel

Uit de omgeving of een `.env` (ook `GDE_ENV=<pad>`), onder een van de namen `ANTHROPIC_API_KEY`,
`CLAUDE_API_KEY`, `ANTHROPIC_KEY`. De scripts lezen alleen regels met die namen, melden de NAAM en nooit de
waarde, en laden de TTS-sleutel (`OPENROUTER_API_KEY`) niet.

```
node scripts/ai/run.mjs --check     # welke sleutelnaam is gevonden (geen aanroep)
node scripts/ai/run.mjs --status    # uitgegeven, grens, lopende batches (geen aanroep)
```

## Kosten en grens

- Harde grens: standaard 120 dollar over het hele logboek `scripts/ai/ledger.json` (niet in git, geen sleutel,
  geen prompts). Wijzig met `--cap=<dollar>`. Er wordt vooraf met het worst-case bedrag gerekend; past het niet,
  dan gaat er niets weg.
- Prijzen in `pricing.mjs` (Fable 5.2 8/40, Opus 5.5 4/20, Sonnet 5.5 2/10, Haiku 5.5 0,10/0,50 dollar per
  miljoen tokens in/uit; batch 50%, cache lezen 0,05 tot 0,025 keer).
- Elk script kent `--dry`: tokens en geschatte kosten, zonder sleutel en zonder aanroep.
- 429/529/5xx: back-off met jitter (retry-after wordt gevolgd), tot 6 pogingen.

## Diffreview

```
node scripts/ai/review_diff.mjs v0.66.0..origin/main --dry
node scripts/ai/review_diff.mjs v0.66.0..origin/main --max-chunks=3          # eerst klein proberen
node scripts/ai/review_diff.mjs v0.66.0..origin/main --gate-dir=<gate-run>/reviews
```

Splitst de diff in chunks van ca. 30k tokens (per bestand en map, nooit midden in een hunk; assets, data, docs
en binair overgeslagen en genoemd), vraagt per chunk een review (Opus 5.5, Batch API) met de constitution, de
coding standards en de gate-checklist als gecachete context, en laat daarna Fable 5.2 elke bevinding proberen
te weerleggen. Opties: `--direct` (geen batch), `--model`, `--verify-model`, `--no-verify`, `--chunk-tokens`,
`--aspects`, `--include`, `--exclude`, `--out-dir`.

Uitvoer: `docs/reviews/AI-REVIEW-<datum>.md` (Nederlands) en `.json`, en alleen als elke chunk volledig is
beoordeeld (en niets is ingekort, en geen `--max-chunks`) per aspect `<gate-dir>/<aspect>.json` in het formaat van
`scripts/release/findings.mjs`. Zonder `--gate-dir` komt dat in `docs/reviews/ai-<datum>/`; kopieer het naar
`<run>/reviews/` of geef die map mee, en draai dan `node scripts/release_gate.mjs --stage=review --finalize`.
Standaard dekt de review correctness, rules, multiplayer, privacy en perf; design, ux, gameplay, cutscenes en
vision blijven aan de andere reviewers.

**Chunk-cache.** Elke beoordeelde chunk gaat met het volledige antwoord van beide rondes en de eindbevindingen naar `scripts/ai/cache/` (staat in .gitignore; nooit een sleutel erin: de cache weigert tekst die op een sleutel lijkt). De sleutel is een hash van de chunktekst, de modellen, beide opdrachten en de projectregels: verandert er iets, dan wordt die chunk opnieuw beoordeeld, de rest komt uit de cache (kosten 0, in het rapport `cached`). `--dry` toont hoeveel chunks de cache al heeft en schat alleen de rest. Opties: `--cache-dir=<map>`, `--no-cache`, `--allow-truncated=<regex>` (een ingekort databestand blokkeert het gate-bewijs niet, het staat in de notitie). Een eerdere run zonder cache vul je met `--cache-import=docs/reviews/AI-REVIEW-<datum>.json` (zelfde bereik en instellingen; neemt alleen chunks over met dezelfde id en bestanden; de ruwe antwoorden zijn dan niet bewaard, de eindbevindingen wel). Let op: wijzigt de diff vroeg in de volgorde, dan schuiven latere chunkgrenzen mee en missen die chunks; de hoeveelheid hits staat in de dry-run.

Let op: de review ziet alleen de diff (geen repo, geen testrun, geen spel). Een mens leest de bevindingen.

## Screenshotscan

```
node scripts/ai/screenshot_scan.mjs .scr/doorspeeltest --dry
node scripts/ai/screenshot_scan.mjs .scr/doorspeeltest
```

Stuurt PNG/WEBP/JPEG (8 per verzoek; verkleind met `sharp` als dat is geïnstalleerd, anders het origineel tot
3,5 MB) naar Haiku 5.5 met de vraag naar zwarte vlakken, camera in een muur, afgesneden of overlappende tekst,
rare personages, kapotte texturen, niet-Nederlandse tekst en een HUD die iets afdekt. Schrijft
`docs/reviews/AI-SCREENSHOTS-<datum>.html` (`--out`) met per verdacht beeld de reden, plus een lijst van beelden
zonder oordeel en overgeslagen beelden: stilte betekent nooit "goed".

## Tests

`node scripts/ai_run_test.mjs`, `node scripts/ai_review_test.mjs`, `node scripts/ai_screenshot_test.mjs`
(nep-fetch en nepsleutel, geen netwerk).
