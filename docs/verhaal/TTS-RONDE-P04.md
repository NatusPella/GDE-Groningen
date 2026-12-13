# TTS-ronde pakket 4 (verhaal 40 uur): wat er ingesproken moet worden

Draaiboek voor de coördinator (#1387). De agent draait zelf geen TTS en gebruikt geen sleutel.

## Opdrachten

1. Verhaalregels (heropnames en nieuwe regels van #1362 en #962):
   - Kosten bekijken: `python scripts/tts_lines.py --jobs scripts/tts_jobs_verhaal_p04.json --dry-run`
   - Inspreken: `python scripts/tts_lines.py --jobs scripts/tts_jobs_verhaal_p04.json --budget <dollar>`
   - 90 regels, dry-run ongeveer 0,06 dollar.
2. Rondvaart (Schipper Lubbert, de oude clip `rondvaart/intro_0.mp3` is verwijderd): `python scripts/tts_sidejobs.py 1`
3. Daarna `node scripts/voice_coverage.mjs --quiet` en `node scripts/build_story_data.mjs`.

## Nog niet in de lijst

- M18.8 en M18.9 (de gang langs de camera's, #962): 14 regels, nu in de jobs-lijst (90 regels totaal).
- De 633 modeldrift-heropnames in `scripts/tts_lines.json` horen niet bij dit pakket.
- Stemkeuzes en proefzinnen: `docs/verhaal/STEMKAARTEN-28-11.md`, `docs/verhaal/TTS-PROEFZINNEN-13-12.md`.
