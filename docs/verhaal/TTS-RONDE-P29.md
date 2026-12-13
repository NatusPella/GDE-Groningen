# TTS-ronde pakket 29 (golf 3): wat er ingesproken of stil gezet moet worden

Draaiboek voor de coördinator. De agent draait zelf geen TTS en gebruikt geen sleutel.

1. Verhaalregels: `python scripts/tts_lines.py --jobs scripts/tts_jobs_verhaal_p29.json --dry-run`, daarna met `--budget <dollar>`. De lijst bevat 133 jobs: 128 gesproken verhaalregels uit `game/storydata/script.json` die nu `textOnly` zijn en in de versie van 76f6b1d1e nog een opname hadden of nog niet bestonden (waaronder M06.0, Tammo: "Een verjaardag."), plus 5 bijbaanjobs met Kiezelweek (fietsdepot, figuranten, verhuisbaas; man en vrouw). Vijf regels wachten nog op een Groningse spreektekst en staan niet in de lijst (zie `scripts/tts_waiting.json`: D1, M09.1, M18.9 x3). Gemaakt met `node scripts/tts_lines_list.mjs` en gefilterd; opnames zijn niet gedraaid.
2. Geen nieuwe opname nodig, maar de tekst is gewijzigd (voor de stille reeks van akte 6):
   - M27.2, Willemien: "Mijn moeder. En Trijntje. Negentienhonderddrieënvijftig. ..." (was "Mijn oma"; Willemien is 67 en haar oma kan in 1953 geen tiener zijn). Akte 6 is nog niet ingesproken, dus niets te heropnemen.
3. Alle nieuwe speltekst van dit pakket is tekst zonder opname: de twaalf zijmissies (`missionsdata_zij2.js`), de aandenkens (`souvenirs.js`) en de vaste-klantpraatjes (`goal.draai`) worden als ondertitel, kaart en melding getoond, zoals de bestaande zijmissies (`voiced: false`). Wil de eigenaar ze ooit ingesproken, dan is dat een aparte opdracht.
4. Leads en doelzinnen van de vier bakstappen (d11x-bak, d15x-eerstebak, d15x-proefdag, h10x-stand) en van de verhuisstap (Kiezelweek) zijn telefoonberichten; als een ervan een opname had, staat die in `voice_coverage` als ontbrekend. `node scripts/voice_coverage.mjs --quiet` meldt na deze ronde 3607 van 3607 voor het nieuwe verhaal, dus geen verlies.
5. Daarna `node scripts/build_story_data.mjs` en `node scripts/spec_check.mjs --write`.
